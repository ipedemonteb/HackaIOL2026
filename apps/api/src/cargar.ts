// Carga la base vectorial (tabla `fragmentos`, Postgres + pgvector) desde la salida del embedder.
// Uso: pnpm --filter api cargar [-- --dry-run]. Reemplaza todo en una transacción: se puede repetir.
import { createReadStream } from 'node:fs'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { DIMENSIONES, embeberFragmentos } from './embeddings.ts'
import { base, type Fragmento } from './evidencia.ts'
import { instrumentos } from './instrumentos.ts'

type Fila = Fragmento & { vector: number[] | null }

const ARCHIVO = resolve(import.meta.dirname, '../../news/data/fragmentos.jsonl')
const LOTE = 250

const filas: Fila[] = []
for await (const linea of createInterface({ input: createReadStream(ARCHIVO), crlfDelay: Infinity })) {
  if (linea.trim()) filas.push(JSON.parse(linea) as Fila)
}

// De los balances quedan el último anual y el último trimestral: los del medio repiten los mismos párrafos
const CIERRE_ANUAL: Record<string, string> = { CRESY: '06-30' }
const periodo = (f: Fila) => f.titulo.match(/Estados Contables (\d{4}-\d{2}-\d{2})$/)?.[1]
const ultimos = new Map<string, { anual: string; cualquiera: string }>()
for (const f of filas) {
  const p = periodo(f)
  if (!p) continue
  const t = f.tickers[0]!
  const u = ultimos.get(t) ?? { anual: '', cualquiera: '' }
  if (p > u.cualquiera) u.cualquiera = p
  if (p.endsWith(CIERRE_ANUAL[t] ?? '12-31') && p > u.anual) u.anual = p
  ultimos.set(t, u)
}
const vigente = (f: Fila) => {
  const p = periodo(f)
  const u = ultimos.get(f.tickers[0]!)
  return !p || p === u?.anual || p === u?.cualquiera
}

/** Tablas de números, firmas y PDFs mal decodificados (sin palabras comunes): no sirven como cita */
const COMUNES = /^(de|la|el|en|y|a|los|las|del|que|por|con|se|the|of|and|to|in|for|is|on|as|our)$/i
const esProsa = ({ texto }: Fila) => {
  const palabras = texto.split(/\s+/)
  return (
    (texto.match(/\d/g)?.length ?? 0) / texto.length < 0.12 &&
    palabras.filter((p) => COMUNES.test(p)).length / palabras.length >= 0.12 &&
    !/firmado a efectos de su identificaci/i.test(texto)
  )
}

const vistos = new Set<string>()
const repetido = (f: Fila) => {
  const clave = `${f.tickers}|${f.texto.toLowerCase().replace(/[\W\d_]+/g, '')}`
  if (vistos.has(clave)) return true
  vistos.add(clave)
  return false
}

const descartes = { viejos: 0, ilegibles: 0, repetidos: 0 }
const limpias = filas
  // Estable: de un texto repetido queda el más nuevo, y cada documento conserva su orden
  .sort((a, b) => b.fecha.localeCompare(a.fecha))
  .filter((f) => {
    if (f.tipo !== 'documento') return true
    if (!vigente(f)) return void descartes.viejos++
    if (!esProsa(f)) return void descartes.ilegibles++
    if (repetido(f)) return void descartes.repetidos++
    return true
  })
  // Las noticias se buscan por ticker y fecha, sin vector
  .map((f): Fila => (f.tipo === 'medio' ? { ...f, vector: null } : f))
if (limpias.some((f) => f.vector && f.vector.length !== DIMENSIONES)) throw new Error(`Hay vectores que no son de ${DIMENSIONES}`)

console.log(`${filas.length} leídos, ${limpias.length} quedan. Descartados:`, descartes)
const porTicker: Record<string, number> = {}
for (const f of limpias) if (f.tipo === 'documento') for (const t of f.tickers) porTicker[t] = (porTicker[t] ?? 0) + 1
console.log('Fragmentos de documentos por ticker:', porTicker)
if (process.argv.includes('--dry-run')) process.exit()

const vectores = await embeberFragmentos(
  instrumentos.map((i) => ({ empresa: i.nombre, fuente: 'Ficha propia', seccion: 'ficha', texto: i.ficha })),
)
const todas: Fila[] = [
  ...limpias,
  ...instrumentos.map((i, n): Fila => ({
    id: `ficha-${i.ticker}`, tickers: [i.ticker], tipo: 'ficha', fuente: 'Ficha propia', seccion: 'ficha',
    fecha: '', link: '', titulo: i.nombre, texto: i.ficha, vector: vectores[n]!,
  })),
]

const sql = base()
await sql.begin(async (tx) => {
  await tx`create extension if not exists vector`
  await tx`
    create table if not exists fragmentos (
      id text primary key, orden int not null, tickers text[] not null, tipo text not null, fuente text not null,
      seccion text not null, fecha text not null, link text not null, titulo text not null, texto text not null,
      vector vector(768)
    )`
  // Sin comprimir ni guardar aparte: la búsqueda lee todos los vectores
  await tx`alter table fragmentos alter column vector set storage plain`
  await tx`create index if not exists fragmentos_tipo_fecha on fragmentos (tipo, fecha desc)`
  await tx`delete from fragmentos`
  for (let i = 0; i < todas.length; i += LOTE) {
    const lote = todas.slice(i, i + LOTE).map((f, n) => ({ ...f, orden: i + n }))
    await tx`
      insert into fragmentos (id, orden, tickers, tipo, fuente, seccion, fecha, link, titulo, texto, vector)
      select id, orden, tickers, tipo, fuente, seccion, fecha, link, titulo, texto, vector::vector
      from jsonb_to_recordset(${tx.json(lote)}) as x(
        id text, orden int, tickers text[], tipo text, fuente text, seccion text, fecha text,
        link text, titulo text, texto text, vector text)`
  }
})
const [total] = await sql`select count(*)::int as filas, pg_size_pretty(pg_total_relation_size('fragmentos')) as peso from fragmentos`
console.log('Cargado:', total)
await sql.end()
