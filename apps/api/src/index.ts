import { resolve } from 'node:path'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono, type Context } from 'hono'
import { basicAuth } from 'hono/basic-auth'
import { compress } from 'hono/compress'
import { html } from 'hono/html'
import { HTTPException } from 'hono/http-exception'
import { claveValida, PUBLIC_URL } from './config.ts'
import { equipo, finishLogin, IolLoginRequired, iolMcp, iolStatus, loginUrl, sesionDeToken } from './iol-mcp.ts'
import { AVISO_COSTOS, confirmarOrden, ordenPendiente, type Pendiente } from './ordenes.ts'
import { Rechazo } from './canasta.ts'
import { manejarMcp } from './mcp.ts'
import { empezoAca, irAlLogin, PREFIJO_WEB, sesionDe } from './navegador.ts'
import { METADATA, oauth } from './oauth.ts'
import { web } from './web.ts'

const app = new Hono().basePath('/api')

app.get('/health', (c) => c.json({ ok: true }))

// Cada persona usa su cuenta de IOL: sin login respondemos 401 y su IA abre el login (oauth.ts).
// Con ?clave= (o en local, sin TEAM_KEY) se usa la cuenta del equipo.
app.post('/mcp', async (c) => {
  const token = c.req.header('authorization')?.match(/^Bearer (.+)$/i)?.[1]
  const sesion = token ? (token.startsWith(PREFIJO_WEB) ? undefined : sesionDeToken(token)) : claveValida(c.req.query('clave')) ? equipo : undefined
  if (!sesion || (token && !sesion.vinculada)) {
    return c.json({ error: 'Entrá con tu cuenta de IOL.' }, 401, { 'WWW-Authenticate': `Bearer resource_metadata="${METADATA}"` })
  }
  return manejarMcp(c.req.raw, sesion)
})
app.on(['GET', 'DELETE'], '/mcp', (c) => c.json({ error: 'Usar POST' }, 405, { Allow: 'POST' }))

// Rutas de la web: públicas y las de cada usuario logueado con IOL
app.route('/', web)

// El navegador pide usuario (cualquiera) y contraseña (TEAM_KEY)
const conClave = basicAuth({ verifyUser: (_usuario, clave) => claveValida(clave) })

// Vinculación con el MCP de IOL (una vez, desde el navegador)
app.get('/iol/status', async (c) => c.json(await iolStatus()))
app.get('/iol/login', conClave, async (c) => {
  const url = await loginUrl()
  return url ? irAlLogin(c, url) : c.text('IOL ya está vinculado')
})
app.get('/iol/callback', async (c) => {
  const code = c.req.query('code')
  if (!code) return c.text(`IOL no devolvió code: ${c.req.query('error') ?? ''}`, 400)
  if (!empezoAca(c, c.req.query('state'))) return c.text('Este login no empezó en este navegador, o tardó demasiado. Volvé a iniciarlo.', 400)
  // Callback único: sirve para la cuenta del equipo y para el login de cada usuario, en la web o en su IA
  const sesion = await finishLogin(code, c.req.query('state'))
  if (sesion.equipo) return c.text('IOL vinculado. Ya podés cerrar esta pestaña.')
  return c.redirect(sesion.alTerminar())
})
app.get('/iol/portfolio', conClave, async (c) => c.json(await iolMcp('get_portfolio', { currency: c.req.query('currency') ?? 'ARS' })))

// Enlace de confirmación de una orden preparada (cuenta en modo Automático).
// Pide entrar en la web con la misma cuenta: el enlace lo ve la IA y solo no alcanza para confirmar.
const pagina = (cuerpo: unknown) =>
  html`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Confirmar orden</title>
<body style="font-family:system-ui;max-width:640px;margin:2rem auto;padding:0 1rem">${cuerpo}
<p style="color:#666;font-size:.85rem">Información con fines informativos. No constituye asesoramiento financiero ni recomendación de inversión.</p></body>`

const esSuya = (c: Context, p: Pendiente) => {
  const usuario = sesionDe(c)?.usuario
  return !!usuario && usuario === p.sesion.usuario
}
const deOtraCuenta = html`<h1>Esta orden es de otra cuenta</h1><p>Entrá en la web con la cuenta de IOL que usa tu IA y volvé a abrir el enlace.</p>`

app.get('/ordenes/:id', (c) => {
  const p = ordenPendiente(c.req.param('id'))
  if (!p) return c.html(pagina(html`<h1>La orden no existe o venció</h1>`), 404)
  if (!sesionDe(c)?.usuario) return c.redirect(`/api/auth/login?volver=/api/ordenes/${p.id}`)
  if (!esSuya(c, p)) return c.html(pagina(deOtraCuenta), 403)
  const o = p.orden
  const costos = html`<ul><li>Monto: ${p.costos.amount.currency} ${p.costos.amount.value}</li><li>Comisión: ${p.costos.commission.value}</li>${Object.entries(p.costos.regulatory_fees ?? {}).map(([k, d]) => html`<li>${k}: ${d?.value}</li>`)}</ul><p><small>${AVISO_COSTOS}</small></p>`
  return c.html(
    pagina(html`<h1>${o.side === 'buy' ? 'Comprar' : 'Vender'} ${o.asset} (${o.market})</h1>
<p>${o.type === 'market' ? 'A precio de mercado' : html`Límite ${o.limit_price}`} · ${o.quantity != null ? html`${o.quantity} unidades` : html`monto ${p.costos.amount.currency} ${o.amount}`} · plazo ${o.settlement_term.toUpperCase()}</p>
<h2>Costos estimados por IOL</h2>${costos}
${p.citas.length ? html`<h2>Pruebas</h2>${p.citas.map((ci) => html`<blockquote>"${ci.cita}"<br><small>${ci.titulo} · ${ci.fuente}, ${ci.fecha} · <a href="${ci.link}">documento</a></small>${ci.posterior ? html`<br><small>⚠️ ${ci.posterior.aviso} <a href="${ci.posterior.link}">Ver el posterior</a></small>` : ''}</blockquote>`)}` : ''}
<form method="post" action="/api/ordenes/${p.id}/confirmar" onsubmit="this.querySelector('button').disabled=true"><button style="font-size:1.1rem;padding:.6rem 1.2rem">Confirmar orden</button></form>
<p><small>Vence ${new Date(p.vence).toLocaleTimeString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })}. Si no confirmás, no se envía nada.</small></p>`),
  )
})
app.post('/ordenes/:id/confirmar', async (c) => {
  const p = ordenPendiente(c.req.param('id'))
  if (p && !esSuya(c, p)) return c.html(pagina(deOtraCuenta), 403)
  const r = await confirmarOrden(c.req.param('id'))
  return c.html(pagina(html`<h1>${r.estado === 'enviada' ? `Orden enviada a IOL (n.º ${r.order_id})` : r.mensaje}</h1>`))
})

app.onError((err, c) => {
  if (err instanceof HTTPException) return err.getResponse()
  if (err instanceof IolLoginRequired) return c.json({ error: err.message }, 401)
  if (err instanceof Rechazo) return c.json({ error: err.message }, 404)
  console.error(err)
  return c.json({ error: err.message }, 500)
})

// En el deploy la API también sirve la web compilada (en local la sirve Vite)
const WEB = resolve(import.meta.dirname, '../../web/dist')
const servidor = new Hono()
servidor.use(compress())
// Los assets de Vite llevan hash en el nombre: se pueden cachear para siempre
servidor.use('/assets/*', async (c, next) => {
  await next()
  if (c.res.ok) c.header('Cache-Control', 'public, max-age=31536000, immutable')
})
servidor.route('/', app)
servidor.route('/', oauth)
servidor.all('/api/*', (c) => c.json({ error: 'No existe' }, 404))
servidor.use(serveStatic({ root: WEB }))
servidor.get('*', serveStatic({ root: WEB, path: 'index.html' }))

const port = Number(process.env.PORT || 3001)
serve({ fetch: servidor.fetch, port }, () => console.log(`api: ${PUBLIC_URL}/api`))
