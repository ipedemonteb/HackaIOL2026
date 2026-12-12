export type Instrumento = {
  ticker: string
  nombre: string
  clase: 'accion' | 'cedear' | 'fondo' | 'bono' | 'licitacion'
  rubros: string[]
  ficha: string
  simbolo: string | null
  mercado: string | null
  cierre: string | null
}

export type Fragmento = {
  id: string
  tickers: string[]
  tipo: 'documento' | 'medio' | 'ficha'
  fuente: string
  seccion: string
  fecha: string
  link: string
  titulo: string
  texto: string
}

export type Cotizacion =
  | {
      simbolo: string
      mercado: string
      precio: number | null
      moneda: string | null
      cierre_anterior: number | null
      variacion_dia_pct: number | null
      maximo: number | null
      minimo: number | null
      volumen: number | null
      mejor_compra: number | null
      mejor_venta: number | null
      hora: string | null
    }
  | { simbolo: string; mercado: string; error: string }

export type Prueba = {
  ticker: string
  nombre: string
  relacion: 'a favor' | 'en contra'
  cita: string
  titulo: string
  fuente: string
  fecha: string
  link: string
  /** La empresa tiene un balance más nuevo que el de la cita */
  posterior?: { aviso: string; titulo: string; link: string }
}

export type Evento = {
  hora: string
  tipo: 'agregada' | 'quitada' | 'editada' | 'rechazada' | 'orden_preparada' | 'orden_enviada' | 'orden_vencida' | 'orden_sin_respuesta'
  ticker: string | null
  detalle: string
}

export type Canasta = {
  id: string
  idea: string | null
  creada: string
  actualizada: string
  pruebas: Prueba[]
  eventos: Evento[]
}

export class ErrorApi extends Error {
  status: number
  constructor(mensaje: string, status: number) {
    super(mensaje)
    this.status = status
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
    ...init,
  })
  let datos: unknown = null
  try {
    datos = await res.json()
  } catch {
    datos = null
  }
  if (!res.ok) {
    const mensaje =
      datos && typeof datos === 'object' && 'error' in datos
        ? String((datos as { error: unknown }).error)
        : `Error ${res.status}`
    throw new ErrorApi(mensaje, res.status)
  }
  return datos as T
}

const cacheGet = new Map<string, { hasta: number; valor: Promise<unknown> }>()

/** GET de datos públicos con caché en memoria: volver a una página no repite los pedidos. */
export function apiCache<T>(path: string, ms = 30_000): Promise<T> {
  const hit = cacheGet.get(path)
  if (hit && hit.hasta > Date.now()) return hit.valor as Promise<T>
  const valor = api<T>(path)
  valor.catch(() => cacheGet.delete(path))
  cacheGet.set(path, { hasta: Date.now() + ms, valor })
  return valor
}

export function entrarConIol() {
  const volver = window.location.pathname + window.location.search
  window.location.href = '/api/auth/login?volver=' + encodeURIComponent(volver)
}

export const CLASE_LABEL: Record<Instrumento['clase'], string> = {
  accion: 'Acción',
  cedear: 'CEDEAR',
  fondo: 'Fondo',
  bono: 'Bono',
  licitacion: 'Licitación',
}

export function fmtNumero(n: number | null | undefined, decimales = 2): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—'
  return n.toLocaleString('es-AR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  })
}

export function fmtPct(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—'
  return `${n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
}

function fechaValida(s: string): Date | null {
  // "2026-11-18" sola: como fecha local (new Date la toma en UTC y en Argentina muestra el día anterior)
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00`) : new Date(s)
  return Number.isNaN(d.getTime()) ? null : d
}

export function fmtFechaHora(s: string | null | undefined): string {
  if (!s) return '—'
  const d = fechaValida(s)
  if (!d) return s
  return d.toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })
}

export function fmtFecha(s: string | null | undefined): string {
  if (!s) return '—'
  const d = fechaValida(s)
  if (!d) return s
  return d.toLocaleDateString('es-AR', { dateStyle: 'medium' })
}

export function recortar(texto: string, max: number): string {
  if (texto.length <= max) return texto
  return texto.slice(0, max).trimEnd() + '…'
}
