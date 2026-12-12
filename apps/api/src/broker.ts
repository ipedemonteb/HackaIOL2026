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
  /** Comisión + cargos que estima IOL */
  costos: number
  total: number
  /** Enlace de un solo uso donde el usuario confirma. null si no se pudo obtener */
  link_confirmacion: string | null
  vence: string
  avisos: string[]
}

export type Moneda = 'ARS' | 'USD'

/** En BYMA la especie en dólares (MEP) es la misma con una D al final (GD30 → GD30D, AAPL → AAPLD). Se confirma con la cotización. */
async function especie(i: Operable, moneda: Moneda): Promise<string> {
  const { simbolo, mercado } = i.iol
  if (mercado !== 'BCBA') {
    if (moneda === 'ARS') throw new Rechazo(`${i.nombre} opera en ${mercado}, solo en dólares.`)
    return simbolo
  }
  if (moneda === 'ARS') return simbolo
  const enDolares = `${simbolo}D`
  const { trade } = await iolMcp<Quote>('get_asset_quote', { symbol: enDolares, market: mercado, term: 't1' }).catch(() => ({ trade: null }))
  if (trade?.lot_price.currency !== 'USD') throw new Rechazo(`${i.nombre} no cotiza en dólares en IOL. Se puede comprar en pesos.`)
  return enDolares
}

/** Compra a precio de mercado por monto, en pesos o dólares. Valida en IOL y devuelve el enlace de confirmación. */
export async function prepararOrden(i: Operable, monto: number, moneda: Moneda, citas: Prueba[] = [], canastaId?: string): Promise<OrdenPreparada & { simbolo: string }> {
  if (i.clase === 'fondo') throw new Rechazo(`${i.nombre} es un fondo: suscribirlo desde acá todavía no está conectado.`)
  const simbolo = await especie(i, moneda)
  const r = await validarOrden(
    {
      asset: simbolo,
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
    simbolo,
    moneda: r.costos.amount.currency,
    monto,
    costos,
    total: monto + costos,
    link_confirmacion: r.link,
    vence: r.vence,
    avisos: r.avisos,
  }
}
