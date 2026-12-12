// Contrato con IOL, conectado al MCP de IOL (iol-mcp.ts). Acá nunca se envía una orden:
// se valida y el usuario la confirma en un enlace (ordenes.ts).
// Fondos: IOL usa otras tools (get_fci_funds / validate_fci_subscription); por ahora se rechazan.
import { Rechazo, type Prueba } from './canasta.ts'
import { iolMcp } from './iol-mcp.ts'
import type { Instrumento } from './instrumentos.ts'
import { totalCostos, validarOrden } from './ordenes.ts'

export const IOL_DE_PRUEBA: boolean = false

export type Operable = Instrumento & { iol: NonNullable<Instrumento['iol']> }

export type Cotizacion = { moneda: string; precio: number; variacion_dia_pct: number; actualizado: string }

type Quote = {
  trade: { lot_price: { currency: string; value: number }; variation: number; timestamp: string } | null
}

export async function cotizar(i: Operable): Promise<Cotizacion> {
  if (i.clase === 'fondo') throw new Error('Cotización de fondos: falta conectar get_fci_funds')
  const { trade } = await iolMcp<Quote>('get_asset_quote', { symbol: i.iol.simbolo, market: i.iol.mercado, term: 't1' })
  if (!trade) throw new Error(`IOL no tiene operaciones de ${i.iol.simbolo}`)
  return { moneda: trade.lot_price.currency, precio: trade.lot_price.value, variacion_dia_pct: trade.variation, actualizado: trade.timestamp }
}

export type OrdenPreparada = {
  moneda: string
  monto: number
  /** Comisión + cargos que estima IOL. null si no se pudo estimar */
  costos: number | null
  total: number | null
  /** Enlace de un solo uso donde el usuario confirma. null si no se pudo obtener */
  link_confirmacion: string | null
  vence: string
  avisos: string[]
}

/** Compra a precio de mercado por monto. Valida en IOL y devuelve el enlace de confirmación. */
export async function prepararOrden(i: Operable, monto: number, citas: Prueba[] = [], canastaId?: string): Promise<OrdenPreparada> {
  if (i.clase === 'fondo') throw new Rechazo(`${i.nombre} es un fondo: suscribirlo desde acá todavía no está conectado.`)
  const r = await validarOrden(
    {
      asset: i.iol.simbolo,
      market: i.iol.mercado,
      side: 'buy',
      type: 'market',
      settlement_term: 't1',
      quantity: null,
      amount: monto,
      limit_price: null,
      rationale: 'unspecified',
    },
    citas,
    canastaId,
  )
  const costos = totalCostos(r.costos)
  return {
    moneda: r.costos?.amount.currency ?? 'ARS',
    monto,
    costos,
    total: costos == null ? null : monto + costos,
    link_confirmacion: r.link,
    vence: r.vence,
    avisos: r.avisos,
  }
}
