// Órdenes contra IOL. Nada se ejecuta sin que el usuario confirme en el enlace:
// el de IOL si la cuenta está en "Confirmar operaciones", o el nuestro si está en "Automático".
import { randomUUID } from 'node:crypto'
import { guardar, leerTodos } from './almacen.ts'
import { anotar, Rechazo, verCanasta, type Prueba } from './canasta.ts'
import { PUBLIC_URL } from './config.ts'
import { iol } from './iol.ts'
import { IolLoginRequired, iolMcp, sesionActual, type SesionIol } from './iol-mcp.ts'

const VENCE_MS = 5 * 60_000

export type Mercado = 'BCBA' | 'NYSE' | 'NASDAQ' | 'AMEX'

export type OrdenIol = {
  asset: string
  market: Mercado
  side: 'buy' | 'sell'
  type: 'market' | 'limit'
  settlement_term: 't0' | 't1'
  quantity: number | null
  amount: number | null
  limit_price: number | null
  rationale: string
}

type Validacion =
  | { status: 'validated'; validation_id: string; warnings: string[] }
  | { status: 'requires_confirmation'; confirmation_url: string; expires_at: string; warnings: string[] }
  | { status: 'rejected'; messages: { code: string | null; message: string | null }[] }
  | { status: 'requires_ddjj'; message: string }

type Costos = { amount: Dinero; commission: Dinero; regulatory_fees: Record<string, Dinero> }
/** El MCP de IOL no informa costos: se calculan por REST con la cuenta del .env */
export const AVISO_COSTOS = 'Costos estimados con una cuenta de referencia: la comisión de tu cuenta puede ser distinta.'
type Dinero = { currency: string; value: number }

export type Pendiente = {
  id: string; validationId: string; orden: OrdenIol; citas: Prueba[]; vence: number; costos: Costos; sesion: SesionIol
  canastaId?: string
}
const pendientes = new Map<string, Pendiente>()

/** Costos de IOL por REST (necesita IOL_USERNAME/IOL_PASSWORD). Sin costos no hay enlace: no se inventan. */
async function estimarCostos(o: OrdenIol): Promise<Costos> {
  const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' })
  const pedir = () => iol<Costos>('/broker/orders/estimate', 'POST', {
    symbol: o.asset,
    market_id: o.market,
    side: o.side,
    order_type: o.type,
    settlement_term: o.settlement_term.toUpperCase(),
    due_date: hoy,
    ...(o.quantity != null && { quantity: o.quantity }),
    ...(o.amount != null && { notional: o.amount }),
    ...(o.limit_price != null && { limit_price: o.limit_price }),
  })
  return pedir().catch(pedir).catch((err) => {
    console.error('Costos no disponibles:', (err as Error).message)
    throw new Rechazo('IOL no pudo calcular los costos en este momento. Sin costos a la vista no se prepara la orden: probá de nuevo en un rato.')
  })
}

/** Total de costos (comisión + cargos), en la moneda de la comisión. */
export function totalCostos(c: Costos): number {
  const cargos = Object.values(c.regulatory_fees ?? {}).reduce((s, d) => s + (d?.value ?? 0), 0)
  return Math.round((c.commission.value + cargos) * 100) / 100
}

/** Valida en IOL (no ejecuta) y devuelve el enlace donde el usuario confirma. */
export async function validarOrden(orden: OrdenIol, citas: Prueba[], canastaId?: string) {
  const { result: v } = await iolMcp<{ result: Validacion }>('validate_order', orden)
  if (v.status === 'rejected') throw new Rechazo(`IOL rechazó la orden: ${v.messages.map((m) => m.message ?? m.code).join(' ')}`)
  if (v.status === 'requires_ddjj')
    throw new Rechazo('IOL pide una declaración jurada para esta operación. El usuario tiene que leerla y aceptarla; nosotros no la aceptamos por él.')
  const costos = await estimarCostos(orden)
  const avisos = [...v.warnings, AVISO_COSTOS]
  if (v.status === 'requires_confirmation') return { link: v.confirmation_url, vence: v.expires_at, costos, avisos }

  const id = randomUUID()
  const vence = Date.now() + VENCE_MS
  const p: Pendiente = { id, validationId: v.validation_id, orden, citas, vence, costos, sesion: sesionActual(), canastaId }
  pendientes.set(id, p)
  // Si nadie la confirmó a tiempo, queda anotado en la canasta
  setTimeout(() => {
    if (pendientes.get(id) !== p) return
    pendientes.delete(id)
    enCanasta(p, { tipo: 'orden_vencida', ticker: tickerDe(p), detalle: `${operacion(p)}: venció el enlace sin que la confirmes. No se envió nada a IOL.` })
  }, VENCE_MS).unref()
  return { link: `${PUBLIC_URL}/api/ordenes/${id}`, vence: new Date(vence).toISOString(), costos, avisos }
}

// En la bitácora de la canasta de donde salió, con el ticker de sus citas
function enCanasta(p: Pendiente, evento: Parameters<typeof anotar>[1]) {
  if (!p.canastaId) return
  try {
    anotar(verCanasta(p.canastaId), evento)
  } catch (err) {
    console.error('No se pudo anotar en la canasta:', (err as Error).message)
  }
}
const tickerDe = (p: Pendiente) => p.citas[0]?.ticker ?? p.orden.asset
const operacion = (p: Pendiente) =>
  `${p.orden.side === 'buy' ? 'Compra' : 'Venta'}${p.orden.amount != null ? ` por ${p.costos.amount.currency} ${p.orden.amount.toLocaleString('es-AR')}` : ''}`

export function ordenPendiente(id: string) {
  const p = pendientes.get(id)
  if (p && p.vence < Date.now()) pendientes.delete(id)
  return pendientes.get(id)
}

/** Al sacar algo de la canasta, sus enlaces nuestros sin confirmar dejan de valer. Los de IOL vencen solos. */
export function cancelarPendientes(canastaId: string, ticker?: string) {
  for (const p of pendientes.values()) {
    if (p.canastaId === canastaId && (!ticker || p.citas[0]?.ticker === ticker)) pendientes.delete(p.id)
  }
}

/** Solo desde el enlace de confirmación: el usuario tocó "Confirmar". */
export async function confirmarOrden(id: string) {
  const p = ordenPendiente(id)
  if (!p) return { estado: 'vencida' as const, mensaje: 'La orden no existe o venció. Pedile a tu IA que la vuelva a preparar.' }
  pendientes.delete(id) // un solo uso
  const ticker = tickerDe(p)
  let result: Enviada
  try {
    ;({ result } = await p.sesion.llamar<{ result: Enviada }>('place_order', { validation_id: p.validationId, ...p.orden }))
  } catch (err) {
    console.error('Falló place_order:', (err as Error).message)
    // Sin sesión IOL no recibió nada. Con cualquier otro error no se sabe: no hay que invitar a repetir la compra
    const mensaje = err instanceof IolLoginRequired
      ? 'La orden no se envió: la sesión de IOL de tu IA venció. Volvé a conectarla y pedile que la prepare de nuevo.'
      : 'IOL no confirmó si recibió la orden. Antes de volver a intentar, fijate en IOL si figura entre tus órdenes.'
    enCanasta(p, { tipo: err instanceof IolLoginRequired ? 'rechazada' : 'orden_sin_respuesta', ticker, detalle: `${operacion(p)}: ${mensaje}` })
    return { estado: 'fallida' as const, mensaje }
  }
  if (result.status === 'rejected') {
    const mensaje = `IOL rechazó la orden: ${result.messages.map((m) => m.message).join(' ')}`
    enCanasta(p, { tipo: 'rechazada', ticker, detalle: `Al confirmar: ${mensaje}` })
    return { estado: 'rechazada' as const, mensaje }
  }
  const fila: Confirmada = {
    usuario: p.sesion.usuario, order_id: result.order_id, fecha: new Date().toISOString(), orden: p.orden, citas: p.citas,
    canasta_id: p.canastaId,
  }
  guardar(`orden:${result.order_id}`, fila)
  enCanasta(p, {
    tipo: 'orden_enviada',
    ticker,
    detalle: `${operacion(p)} confirmada por el usuario y enviada a IOL (orden n.º ${result.order_id}).`,
  })
  return { estado: 'enviada' as const, order_id: result.order_id }
}

type Enviada = { status: 'placed'; order_id: string } | { status: 'rejected'; messages: { message: string | null }[] }

type Confirmada = { usuario?: string; order_id: string; fecha: string; orden: OrdenIol; citas: Prueba[]; canasta_id?: string }

/** order_id → canasta de donde salió, para las órdenes que confirmó el usuario desde nuestro enlace */
export const origenDeOrdenes = (usuario: string) =>
  new Map(leerTodos<Confirmada>('orden:').filter((f) => f.usuario === usuario).map((f) => [String(f.order_id), f.canasta_id ?? null]))

/** Órdenes del usuario confirmadas desde nuestro enlace, con las citas que las respaldaron y su estado en IOL. */
export async function misOrdenes() {
  const yo = sesionActual().usuario
  const filas = leerTodos<Confirmada>('orden:')
    .filter((f) => f.usuario === yo)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
  return Promise.all(
    filas.map(async ({ usuario: _, ...f }) => ({
      ...f,
      estado_iol: await iolMcp('get_order_status', { order_id: Number(f.order_id) }).catch((e) => ({ error: (e as Error).message })),
    })),
  )
}
