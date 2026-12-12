// Tools de mercado sobre cualquier activo que opere IOL (acciones, CEDEARs, bonos, ONs, letras, ETFs),
// estén o no en la lista de instrumentos. Solo lectura.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { iolMcp, sesionActual } from './iol-mcp.ts'
import { type Mercado, misOrdenes } from './ordenes.ts'

const AVISO = 'Información con fines informativos. No constituye asesoramiento financiero ni recomendación de inversión.'
const NO_RECOMENDAR = 'No presentes el resultado como recomendación: no digas qué comprar, vender o mantener, cuánto poner ni qué va a rendir.'

// ADR (ticker de EE.UU.) → especie local en BCBA. El resto de los símbolos pasa tal cual.
const ADR_A_BCBA: Record<string, string> = {
  YPF: 'YPFD', PAM: 'PAMP', GGAL: 'GGAL', BMA: 'BMA', SUPV: 'SUPV', BBAR: 'BBAR', TEO: 'TECO2',
  TGS: 'TGSU2', CEPU: 'CEPU', EDN: 'EDN', LOMA: 'LOMA', CRESY: 'CRES', IRS: 'IRSA',
}
const simboloIol = (s: string, m: Mercado) => (m === 'BCBA' ? (ADR_A_BCBA[s.toUpperCase()] ?? s.toUpperCase()) : s.toUpperCase())

const mercado = z.enum(['BCBA', 'NYSE', 'NASDAQ', 'AMEX']).default('BCBA')
const simbolos = z
  .array(z.string().min(1))
  .min(1)
  .max(20)
  .describe('Símbolos de IOL de cualquier tipo: acciones, CEDEARs, bonos, ONs, letras, ETFs (ej. YPFD, NVDA, GD30, AL30D). Un ADR como YPF se pasa a su especie local.')

const responder = (data: object) => ({ content: [{ type: 'text' as const, text: JSON.stringify({ ...data, aviso: AVISO }) }] })

type Quote = {
  trade: {
    lot_price: { currency: string; value: number }
    previous_close_lot_price: { value: number }
    variation: number
    maximum: { value: number }
    minimum: { value: number }
    total_nominal_volume: number
    timestamp: string
  } | null
  bids?: { price: number }[]
  asks?: { price: number }[]
}

export async function cotizar(pedido: string, m: Mercado) {
  const simbolo = simboloIol(pedido, m)
  try {
    const q = await iolMcp<Quote>('get_asset_quote', { symbol: simbolo, market: m, term: 't1' })
    const t = q.trade
    return {
      simbolo,
      mercado: m,
      precio: t?.lot_price.value ?? null,
      moneda: t?.lot_price.currency ?? null,
      cierre_anterior: t?.previous_close_lot_price.value ?? null,
      variacion_dia_pct: t?.variation ?? null,
      maximo: t?.maximum.value ?? null,
      minimo: t?.minimum.value ?? null,
      volumen: t?.total_nominal_volume ?? null,
      mejor_compra: q.bids?.[0]?.price ?? null,
      mejor_venta: q.asks?.[0]?.price ?? null,
      hora: t?.timestamp ?? null,
    }
  } catch (err) {
    return { simbolo, mercado: m, error: (err as Error).message }
  }
}

// Última foto por usuario y símbolo, para "qué se movió desde la vez anterior".
const ultimaFoto = new Map<string, { precio: number; hora: string }>()

export function registrarMercado(server: McpServer) {
  server.registerTool(
    'cotizar_lista',
    {
      title: 'Cotizar varios activos',
      description: `Precio, variación del día y mejores puntas de varios activos a la vez, desde IOL. ${NO_RECOMENDAR}`,
      inputSchema: { simbolos, mercado },
      annotations: { readOnlyHint: true },
    },
    async ({ simbolos, mercado }) => responder({ cotizaciones: await Promise.all(simbolos.map((s) => cotizar(s, mercado))) }),
  )

  server.registerTool(
    'movimientos_del_mercado',
    {
      title: 'Qué se movió',
      description: `Cuánto se movió cada activo desde la consulta anterior de esta tool y en el día. Ordenado por tamaño del movimiento desde la consulta anterior (no es un ranking de inversión). ${NO_RECOMENDAR}`,
      inputSchema: { simbolos, mercado },
      annotations: { readOnlyHint: true },
    },
    async ({ simbolos, mercado }) => {
      const yo = sesionActual().usuario ?? ''
      const filas = (await Promise.all(simbolos.map((s) => cotizar(s, mercado)))).map((c) => {
        if (!('precio' in c) || c.precio == null) return { ...c, desde_consulta_anterior_pct: null }
        const antes = ultimaFoto.get(`${yo}|${c.simbolo}`)
        ultimaFoto.set(`${yo}|${c.simbolo}`, { precio: c.precio, hora: c.hora ?? new Date().toISOString() })
        return {
          ...c,
          desde_consulta_anterior_pct: antes ? +(((c.precio - antes.precio) / antes.precio) * 100).toFixed(2) : null,
          consulta_anterior: antes?.hora ?? null,
        }
      })
      const mov = (f: { desde_consulta_anterior_pct: number | null }) => Math.abs(f.desde_consulta_anterior_pct ?? 0)
      return responder({ orden: 'Por tamaño del movimiento desde la consulta anterior.', movimientos: filas.sort((a, b) => mov(b) - mov(a)) })
    },
  )

  server.registerTool(
    'mis_ordenes',
    {
      title: 'Mis órdenes y sus pruebas',
      description: 'Órdenes confirmadas desde nuestro enlace, con las citas que las respaldaron y su estado actual en IOL.',
      annotations: { readOnlyHint: true },
    },
    async () => responder({ ordenes: await misOrdenes() }),
  )
}
