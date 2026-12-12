// Lo que entra a la base: la salida del embedder, sin balances viejos, tablas ni repetidos.
// Lo usan cargar.ts y evaluar.ts, así se mide exactamente lo que se carga.
import { createReadStream, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { matchTickers } from '../../news/src/companies.ts'
import { periodoDe, type Fragmento } from './evidencia.ts'

export type Fila = Fragmento & { vector: number[] | null }

// Primera tanda y, si existe, la que genera `pnpm --filter news vector`. Si un link está en las dos, vale la segunda
const DATOS = resolve(import.meta.dirname, '../../news/data')
const ARCHIVOS = ['fragmentos.jsonl', 'vector/fragmentos.jsonl'].map((a) => resolve(DATOS, a)).filter((a) => existsSync(a))

/** Los publicó otra empresa y solo nombran a Galicia o Supervielle: no son prueba de ellas */
const AJENOS = /2CC062F4-EF0E-4CF8-AA6C-EC3B49D81B8C/i
const esAjeno = (f: Fila) => AJENOS.test(f.link) || (f.fuente === 'CNV' && /VITALCAN/i.test(f.titulo))

export const filas: Fila[] = []
/** Para sacarlos también de la base al cargar con --sumar */
export const linksAjenos: string[] = []
for (const archivo of ARCHIVOS) {
  const tanda: Fila[] = []
  for await (const linea of createInterface({ input: createReadStream(archivo), crlfDelay: Infinity })) {
    if (linea.trim()) tanda.push(JSON.parse(linea) as Fila)
  }
  const links = new Set(tanda.map((f) => f.link))
  const previas = filas.filter((f) => !links.has(f.link))
  filas.length = 0
  for (const f of previas) filas.push(f)
  for (const f of tanda) {
    if (esAjeno(f)) linksAjenos.push(f.link)
    else filas.push(f)
  }
}
// Las noticias se reasignan con la lista actual de empresas
for (const f of filas) if (f.tipo === 'medio') f.tickers = matchTickers(f.titulo, f.texto)

// Los balances de la SEC no dicen de qué período son: se deduce y se agrega al título, como en los de BYMA.
// El período es la fecha que más nombran. Un 6-K puede ser otra cosa: solo es balance si la repite mucho.
const MESES = 'january february march april may june july august september october november december'.split(' ')
const MINIMO_MENCIONES = 15
const porLink = new Map<string, Fila[]>()
for (const f of filas) if (/^(10-K|20-F|10-Q|6-K)$/.test(f.fuente)) porLink.set(f.link, [...(porLink.get(f.link) ?? []), f])
for (const doc of porLink.values()) {
  if (periodoDe(doc[0]!.titulo)) continue
  const { fuente, fecha } = doc[0]!
  const menciones = new Map<string, number>()
  for (const [, mes, dia, anio] of doc.map((f) => f.texto).join(' ').matchAll(/\b([a-z]+) (\d{1,2}), (20\d\d)\b/gi)) {
    const m = MESES.indexOf(mes!.toLowerCase()) + 1
    const d = `${anio}-${String(m).padStart(2, '0')}-${dia!.padStart(2, '0')}`
    if (m && d < fecha) menciones.set(d, (menciones.get(d) ?? 0) + 1)
  }
  const [periodo, veces] = [...menciones].sort((a, b) => b[1] - a[1])[0] ?? ['', 0]
  if (periodo && (fuente !== '6-K' || veces >= MINIMO_MENCIONES)) for (const f of doc) f.titulo += ` - Estados Contables ${periodo}`
}

// De los balances quedan el último anual y el último trimestral: los del medio repiten los mismos párrafos
const CIERRE_ANUAL: Record<string, string> = { CRESY: '06-30', IRS: '06-30' }
const esAnual = (f: Fila, p: string) => /^(10-K|20-F)$/.test(f.fuente) || (f.fuente !== '10-Q' && p.endsWith(CIERRE_ANUAL[f.tickers[0]!] ?? '12-31'))
const ultimos = new Map<string, { anual: string; cualquiera: string }>()
for (const f of filas) {
  const p = periodoDe(f.titulo)
  if (!p) continue
  const t = f.tickers[0]!
  const u = ultimos.get(t) ?? { anual: '', cualquiera: '' }
  if (p > u.cualquiera) u.cualquiera = p
  if (esAnual(f, p) && p > u.anual) u.anual = p
  ultimos.set(t, u)
}
const vigente = (f: Fila) => {
  const p = periodoDe(f.titulo)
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

export const descartes = { viejos: 0, ilegibles: 0, repetidos: 0 }
export const limpias = filas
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
