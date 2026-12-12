// Rutas que usa la web. Públicas: lo nuestro + market data con la cuenta del equipo.
// Privadas: lo de cada usuario, con su propia sesión de IOL ("Entrar con IOL").
import { Hono, type Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { Ajena, canastaDe, canastasDe, Rechazo, type Canasta } from './canasta.ts'
import { buscar, conPosterior, DATOS_DE_PRUEBA, novedades, type Fragmento } from './evidencia.ts'
import { buscarInstrumento, vigentes, type Instrumento } from './instrumentos.ts'
import { conSesion, equipo, IolLoginRequired, iolMcp, iolStatus, nuevaSesion, sesionDeToken, type SesionIol } from './iol-mcp.ts'
import { PUBLIC_URL, WEB_URL } from './config.ts'
import { combinar } from './mcp.ts'
import { cotizar } from './mercado.ts'
import { origenDeOrdenes, type Mercado } from './ordenes.ts'

const MERCADOS = ['BCBA', 'NYSE', 'NASDAQ', 'AMEX'] as const
const SEGURA = PUBLIC_URL.startsWith('https://')

class NoLogueado extends Error {
  constructor() {
    super('Necesitás entrar con IOL.')
  }
}

const sesionDe = (c: Context): SesionIol | undefined => sesionDeToken(getCookie(c, 'sid'))

function usuario(c: Context): { sesion: SesionIol; usuario: string } {
  const sesion = sesionDe(c)
  const u = sesion?.usuario
  if (!sesion || !u) throw new NoLogueado()
  return { sesion, usuario: u }
}

// ---- Market data pública, con caché para no castigar la cuenta del equipo ----
const cache = new Map<string, { hasta: number; valor: Promise<Awaited<ReturnType<typeof cotizar>>> }>()
function cotizarConCache(simbolo: string, mercado: Mercado) {
  const clave = `${simbolo.toUpperCase()}|${mercado}`
  const hit = cache.get(clave)
  if (hit && hit.hasta > Date.now()) return hit.valor
  const valor = cotizar(simbolo, mercado)
  cache.set(clave, { hasta: Date.now() + 30_000, valor })
  return valor
}

const instrumento = (i: Instrumento) => ({
  ticker: i.ticker, nombre: i.nombre, clase: i.clase, rubros: i.rubros, ficha: i.ficha,
  simbolo: i.iol?.simbolo ?? null, mercado: i.iol?.mercado ?? null, cierre: i.cierre ?? null,
})
const fragmento = ({ id, tickers, tipo, fuente, seccion, fecha, link, titulo, texto }: Fragmento) =>
  ({ id, tickers, tipo, fuente, seccion, fecha, link, titulo, texto })
const canasta = ({ dueno: _, ...c }: Canasta) => c

export const web = new Hono()

// Market data: con la cuenta del equipo; si no está vinculada, con la de quien está logueado.
for (const ruta of ['/cotizaciones', '/historico']) {
  web.use(ruta, async (c, next) => {
    const propia = sesionDe(c)
    return !equipo.vinculada && propia?.vinculada ? conSesion(propia, next) : next()
  })
}

web.get('/estado', async (c) => c.json({ datos_de_prueba: DATOS_DE_PRUEBA, iol_equipo: (await iolStatus()).connected }))

web.get('/instrumentos', (c) => {
  const lista = vigentes()
  return c.json({ rubros: [...new Set(lista.flatMap((i) => i.rubros))], instrumentos: lista.map(instrumento) })
})

web.get('/instrumentos/:ticker', async (c) => {
  const i = buscarInstrumento(c.req.param('ticker'))
  if (!i) return c.json({ error: 'Ese activo no está cargado.' }, 404)
  // La cotización va aparte (/cotizaciones): así la página no espera a IOL para mostrar los documentos
  const filtro = { tickers: [i.ticker] }
  const [documentos, medios] = await Promise.all([novedades('documento', filtro, 10), novedades('medio', filtro, 10)])
  return c.json({ instrumento: instrumento(i), documentos: documentos.map(fragmento), medios: medios.map(fragmento) })
})

web.get('/buscar', async (c) => {
  const q = c.req.query('q')?.trim()
  if (!q || q.length < 3) return c.json({ resultados: [] })
  const tickers = vigentes().map((i) => i.ticker)
  const [fichas, documentos] = await Promise.all([
    buscar('ficha', [q], { tickers }, 1),
    buscar('documento', [q], { tickers }),
  ])
  const resultados = combinar(documentos, fichas)
    .filter((t) => tickers.includes(t))
    .slice(0, 10)
    .map((t) => ({
      instrumento: instrumento(buscarInstrumento(t)!),
      documentos: documentos.filter((f) => f.tickers.includes(t)).map(fragmento),
    }))
  return c.json({ resultados })
})

web.get('/novedades', async (c) => {
  const tipo = c.req.query('tipo') === 'medio' ? 'medio' : 'documento'
  const ticker = c.req.query('ticker')
  const rubro = c.req.query('rubro')
  const tickers = ticker
    ? [ticker.toUpperCase()]
    : rubro ? vigentes().filter((i) => (i.rubros as string[]).includes(rubro)).map((i) => i.ticker) : undefined
  return c.json({ novedades: (await novedades(tipo, { tickers }, 20)).map(fragmento) })
})

web.get('/cotizaciones', async (c) => {
  const simbolos = [...new Set((c.req.query('simbolos') ?? '').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean))]
  if (!simbolos.length || simbolos.length > 20) return c.json({ error: 'Pasá entre 1 y 20 símbolos separados por coma.' }, 400)
  const pedido = c.req.query('mercado') ?? 'BCBA'
  const mercado: Mercado = (MERCADOS as readonly string[]).includes(pedido) ? (pedido as Mercado) : 'BCBA'
  return c.json({ cotizaciones: await Promise.all(simbolos.map((s) => cotizarConCache(s, mercado))) })
})

// Precio histórico diario (cierre y volumen) de cualquier símbolo, con caché de 5 minutos.
type Barra = { date: string; close: number; volume: number }
const historicos = new Map<string, { hasta: number; valor: Promise<{ fecha: string; cierre: number; volumen: number }[]> }>()
const isoDia = (d: Date) => d.toISOString().slice(0, 10)

web.get('/historico', async (c) => {
  const simbolo = c.req.query('simbolo')?.trim().toUpperCase()
  if (!simbolo) return c.json({ error: 'Falta el símbolo.' }, 400)
  const pedido = c.req.query('mercado') ?? 'BCBA'
  const mercado: Mercado = (MERCADOS as readonly string[]).includes(pedido) ? (pedido as Mercado) : 'BCBA'
  const dias = [30, 90, 365].includes(Number(c.req.query('dias'))) ? Number(c.req.query('dias')) : 90
  const clave = `${simbolo}|${mercado}|${dias}`
  let hit = historicos.get(clave)
  if (!hit || hit.hasta < Date.now()) {
    const hasta = new Date()
    const desde = new Date(hasta.getTime() - dias * 86_400_000)
    const valor = iolMcp<{ bars?: Barra[] }>('get_price_history', {
      symbol: simbolo, market: mercado, from_date: isoDia(desde), to_date: isoDia(hasta),
    }).then((r) => (r.bars ?? []).map((b) => ({ fecha: b.date, cierre: b.close, volumen: b.volume })))
    valor.catch(() => historicos.delete(clave))
    hit = { hasta: Date.now() + 300_000, valor }
    historicos.set(clave, hit)
  }
  return c.json({ simbolo, mercado, barras: await hit.valor })
})

// ---- Login con la cuenta de IOL de cada usuario ----
web.get('/auth/yo', (c) => c.json({ logueado: !!sesionDe(c)?.usuario }))

web.get('/auth/login', async (c) => {
  const pedido = c.req.query('volver') ?? '/'
  const volver = pedido.startsWith('/') && !pedido.startsWith('//') ? pedido : '/'
  let sesion = sesionDe(c)
  if (!sesion) {
    const nueva = nuevaSesion()
    sesion = nueva.sesion
    setCookie(c, 'sid', nueva.token, { httpOnly: true, sameSite: 'Lax', secure: SEGURA, path: '/', maxAge: 60 * 60 * 24 * 7 })
  }
  sesion.alTerminar = () => `${WEB_URL}${volver}`
  const url = sesion.usuario ? undefined : await sesion.loginUrl()
  return c.redirect(url ? url.href : `${WEB_URL}${volver}`)
})

web.post('/auth/salir', (c) => {
  sesionDe(c)?.cerrar()
  deleteCookie(c, 'sid', { path: '/' })
  return c.json({ ok: true })
})

// ---- Privado ----
web.get('/canastas', (c) => {
  const { usuario: u } = usuario(c)
  return c.json({
    canastas: canastasDe(u).map(({ id, idea, creada, actualizada, pruebas, eventos }) => ({
      id, idea, creada, actualizada,
      pruebas: pruebas.length,
      a_favor: pruebas.filter((p) => p.relacion === 'a favor').length,
      tickers: [...new Set(pruebas.map((p) => p.ticker))],
      ordenes: eventos.filter((e) => e.tipo === 'orden_preparada').length,
    })),
  })
})

web.get('/canasta/:id', async (c) => {
  const { pruebas, ...resto } = canasta(canastaDe(c.req.param('id'), usuario(c).usuario))
  // Si la base de documentos no responde, la canasta se ve igual, sin el aviso
  const conAviso = await conPosterior(pruebas).catch((err) => (console.error('Sin aviso de balance posterior:', err), pruebas))
  return c.json({ ...resto, pruebas: conAviso })
})

web.get('/cartera', async (c) => {
  const { sesion } = usuario(c)
  const currency = c.req.query('moneda') === 'USD_MEP' ? 'USD_MEP' : 'ARS'
  return c.json(await sesion.llamar('get_portfolio', { currency }))
})

// Compras y ventas de get_activities: la orden trae qué y cuándo; su movimiento, lo ejecutado
type Operacion = {
  transaction_id: number; order_date: string; type: string; status: string; symbol: string; description: string
  market: string; currency: string; quantity: number; price: number; amount: number
}
type Movimiento = { movement_account_id: number; asset_quantity: number; asset_price: number; amount: number; settlement_date: string }

web.get('/historial', async (c) => {
  const { sesion, usuario: u } = usuario(c)
  const dias = [30, 90, 365].includes(Number(c.req.query('dias'))) ? Number(c.req.query('dias')) : 30
  const hoy = new Date()
  const r = await sesion.llamar<{ operations?: Operacion[]; movements?: Movimiento[] }>('get_activities', {
    start_date: isoDia(new Date(hoy.getTime() - dias * 86_400_000)), end_date: isoDia(hoy),
  })
  const movs = new Map((r.movements ?? []).map((m) => [m.movement_account_id, m]))
  const deCanasta = origenDeOrdenes(u)
  const ideas = new Map(canastasDe(u).map((k) => [k.id, k.idea]))
  const operaciones = (r.operations ?? [])
    .map((o) => {
      const m = movs.get(o.transaction_id)
      const canastaId = deCanasta.get(String(o.transaction_id)) ?? ''
      return {
        id: o.transaction_id, fecha: o.order_date, tipo: o.type, estado: o.status,
        simbolo: o.symbol, descripcion: o.description, mercado: o.market, moneda: o.currency,
        // Las órdenes por monto vienen con cantidad y precio 0: lo real está en el movimiento
        cantidad: m?.asset_quantity || o.quantity || null,
        precio: m?.asset_price || o.price || null,
        monto: m ? Math.abs(m.amount) : o.amount || null,
        liquidacion: m?.settlement_date ?? null,
        // Manual: hecha en IOL o por la IA sin pasar por el enlace de una canasta
        origen: deCanasta.has(String(o.transaction_id)) ? ('canasta' as const) : ('manual' as const),
        // Si la canasta se eliminó, no hay a dónde linkear
        canasta_id: ideas.has(canastaId) ? canastaId : null,
        canasta_idea: ideas.get(canastaId) ?? null,
      }
    })
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
  return c.json({ dias, operaciones })
})

web.onError((err, c) => {
  if (err instanceof NoLogueado) return c.json({ error: err.message }, 401)
  if (err instanceof IolLoginRequired) {
    // En rutas públicas falta la cuenta del equipo, no es la sesión de quien mira
    const privada = ['/api/cartera', '/api/canasta', '/api/historial'].some((r) => c.req.path.startsWith(r))
    return privada
      ? c.json({ error: 'Tu sesión de IOL venció. Volvé a entrar.' }, 401)
      : c.json({ error: 'Precios de IOL no disponibles: la cuenta del equipo no está vinculada.' }, 503)
  }
  if (err instanceof Ajena) return c.json({ error: err.message }, 403)
  if (err instanceof Rechazo) return c.json({ error: err.message }, 404)
  console.error(err)
  return c.json({ error: 'Error interno. Probá de nuevo.' }, 500)
})
