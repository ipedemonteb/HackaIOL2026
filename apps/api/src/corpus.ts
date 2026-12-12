// Lo que entra a la base: la salida del embedder, sin balances viejos, tablas ni repetidos.
// Lo usan cargar.ts y evaluar.ts, así se mide exactamente lo que se carga.
import { createReadStream } from 'node:fs'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline'
import type { Fragmento } from './evidencia.ts'

export type Fila = Fragmento & { vector: number[] | null }

const ARCHIVO = resolve(import.meta.dirname, '../../news/data/fragmentos.jsonl')

export const filas: Fila[] = []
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
