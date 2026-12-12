// Carga la base vectorial (tabla `fragmentos`, Postgres + pgvector) desde la salida del embedder.
// Uso: pnpm --filter api cargar [-- --dry-run]. Reemplaza todo en una transacción: se puede repetir.
// Con --sumar agrega solo lo que falta en la base, sin borrar lo demás: sube mucho menos.
import { descartes, filas, limpias, linksAjenos, type Fila } from './corpus.ts'
import { DIMENSIONES, embeberFragmentos } from './embeddings.ts'
import { base } from './evidencia.ts'
import { instrumentos } from './instrumentos.ts'

const LOTE = 250

if (limpias.some((f) => f.vector && f.vector.length !== DIMENSIONES)) throw new Error(`Hay vectores que no son de ${DIMENSIONES}`)

console.log(`${filas.length} leídos, ${limpias.length} quedan. Descartados:`, descartes)
const porTicker: Record<string, number> = {}
for (const f of limpias) if (f.tipo === 'documento') for (const t of f.tickers) porTicker[t] = (porTicker[t] ?? 0) + 1
console.log('Fragmentos de documentos por ticker:', porTicker)
if (process.argv.includes('--dry-run')) process.exit()

const vectores = await embeberFragmentos(
  instrumentos.map((i) => ({ empresa: i.nombre, fuente: 'Ficha propia', seccion: 'ficha', texto: i.ficha })),
)
let todas: Fila[] = [
  ...limpias,
  ...instrumentos.map((i, n): Fila => ({
    id: `ficha-${i.ticker}`, tickers: [i.ticker], tipo: 'ficha', fuente: 'Ficha propia', seccion: 'ficha',
    fecha: '', link: '', titulo: i.nombre, texto: i.ficha, vector: vectores[n]!,
  })),
]

const sql = base()
const sumar = process.argv.includes('--sumar')
if (sumar) {
  const ids = new Set((await sql<{ id: string }[]>`select id from fragmentos`).map((f) => f.id))
  todas = todas.filter((f) => !ids.has(f.id))
  console.log(`Se suman ${todas.length} a los ${ids.size} que ya están`)
}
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
  if (sumar) await tx`delete from fragmentos where link = any(${linksAjenos}::text[])`
  else await tx`delete from fragmentos`
  for (let i = 0; i < todas.length; i += LOTE) {
    const lote = todas.slice(i, i + LOTE).map((f, n) => ({ ...f, orden: i + n }))
    await tx`
      insert into fragmentos (id, orden, tickers, tipo, fuente, seccion, fecha, link, titulo, texto, vector)
      select id, orden, tickers, tipo, fuente, seccion, fecha, link, titulo, texto, vector::vector
      from jsonb_to_recordset(${tx.json(lote)}) as x(
        id text, orden int, tickers text[], tipo text, fuente text, seccion text, fecha text,
        link text, titulo text, texto text, vector text)
      on conflict (id) do nothing`
  }
})
const [total] = await sql`select count(*)::int as filas, pg_size_pretty(pg_total_relation_size('fragmentos')) as peso from fragmentos`
console.log('Cargado:', total)
await sql.end()
