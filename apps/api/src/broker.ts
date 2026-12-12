// Contrato con IOL. Acá nunca se envía una orden: la confirma el usuario en el link de IOL.
// Para conectarlo, reescribir las dos funciones y poner IOL_DE_PRUEBA en false.
// Las dos reciben el instrumento entero porque en IOL un fondo usa otras tools que una acción
// (get_fci_funds / validate_fci_subscription en vez de get_asset_quote / validate_order).
import type { Instrumento } from './instrumentos.ts'

export const IOL_DE_PRUEBA: boolean = true

export type Operable = Instrumento & { iol: NonNullable<Instrumento['iol']> }

export type Cotizacion = { moneda: string; precio: number; variacion_dia_pct: number; actualizado: string }

export async function cotizar(_instrumento: Operable): Promise<Cotizacion> {
  return { moneda: 'ARS', precio: 12_500, variacion_dia_pct: 1.2, actualizado: new Date().toISOString() }
}

export type OrdenPreparada = {
  moneda: string
  monto: number
  costos: number
  total: number
  /** Enlace de un solo uso de IOL. null si no se pudo obtener */
  link_confirmacion: string | null
}

/** Valida una compra y pide el link de confirmación. POR VERIFICAR: qué tool de IOL devuelve ese link. */
export async function prepararOrden(instrumento: Operable, monto: number): Promise<OrdenPreparada> {
  const costos = Math.round(monto * 0.01 * 100) / 100 // 1% inventado
  return {
    moneda: 'ARS', monto, costos, total: monto + costos,
    link_confirmacion: `https://example.com/confirmacion-simulada/${instrumento.iol.simbolo}`,
  }
}
