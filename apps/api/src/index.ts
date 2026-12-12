import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { html } from 'hono/html'
import { finishLogin, IolLoginRequired, iolMcp, iolStatus, loginUrl } from './iol-mcp.ts'
import { confirmarOrden, ordenPendiente } from './ordenes.ts'
import { Rechazo, verCanasta } from './canasta.ts'
import { manejarMcp } from './mcp.ts'

const app = new Hono().basePath('/api')

app.get('/health', (c) => c.json({ ok: true }))

app.post('/mcp', (c) => manejarMcp(c.req.raw))
app.on(['GET', 'DELETE'], '/mcp', (c) => c.json({ error: 'Usar POST' }, 405, { Allow: 'POST' }))

app.get('/canasta/:id', (c) => c.json(verCanasta(c.req.param('id'))))

// Vinculación con el MCP de IOL (una vez, desde el navegador)
app.get('/iol/status', async (c) => c.json(await iolStatus()))
app.get('/iol/login', async (c) => {
  const url = await loginUrl()
  return url ? c.redirect(url.href) : c.text('IOL ya está vinculado')
})
app.get('/iol/callback', async (c) => {
  const code = c.req.query('code')
  if (!code) return c.text(`IOL no devolvió code: ${c.req.query('error') ?? ''}`, 400)
  await finishLogin(code, c.req.query('state'))
  return c.text('IOL vinculado. Ya podés cerrar esta pestaña.')
})
app.get('/iol/portfolio', async (c) => c.json(await iolMcp('get_portfolio', { currency: c.req.query('currency') ?? 'ARS' })))

// Enlace de confirmación de una orden preparada (cuenta en modo Automático)
const pagina = (cuerpo: unknown) =>
  html`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Confirmar orden</title>
<body style="font-family:system-ui;max-width:640px;margin:2rem auto;padding:0 1rem">${cuerpo}
<p style="color:#666;font-size:.85rem">Información con fines informativos. No constituye asesoramiento financiero ni recomendación de inversión.</p></body>`

app.get('/ordenes/:id', (c) => {
  const p = ordenPendiente(c.req.param('id'))
  if (!p) return c.html(pagina(html`<h1>La orden no existe o venció</h1>`), 404)
  const o = p.orden
  const costos = p.costos
    ? html`<ul><li>Monto: ${p.costos.amount.currency} ${p.costos.amount.value}</li><li>Comisión: ${p.costos.commission.value}</li>${Object.entries(p.costos.regulatory_fees ?? {}).map(([k, d]) => html`<li>${k}: ${d?.value}</li>`)}</ul>`
    : html`<p>IOL no pudo estimar los costos en este momento.</p>`
  return c.html(
    pagina(html`<h1>${o.side === 'buy' ? 'Comprar' : 'Vender'} ${o.asset} (${o.market})</h1>
<p>${o.type === 'market' ? 'A precio de mercado' : html`Límite ${o.limit_price}`} · ${o.quantity != null ? html`${o.quantity} unidades` : html`monto ${o.amount}`} · plazo ${o.settlement_term.toUpperCase()}</p>
<h2>Costos estimados por IOL</h2>${costos}
${p.citas.length ? html`<h2>Pruebas</h2>${p.citas.map((ci) => html`<blockquote>"${ci.cita}"<br><small>${ci.titulo} · ${ci.fuente}, ${ci.fecha} · <a href="${ci.link}">documento</a></small></blockquote>`)}` : ''}
<form method="post" action="/api/ordenes/${p.id}/confirmar"><button style="font-size:1.1rem;padding:.6rem 1.2rem">Confirmar orden</button></form>
<p><small>Vence ${new Date(p.vence).toLocaleTimeString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })}. Si no confirmás, no se envía nada.</small></p>`),
  )
})
app.post('/ordenes/:id/confirmar', async (c) => {
  const r = await confirmarOrden(c.req.param('id'))
  return c.html(pagina(html`<h1>${r.estado === 'enviada' ? `Orden enviada a IOL (n.º ${r.order_id})` : r.mensaje}</h1>`))
})

app.onError((err, c) => {
  if (err instanceof IolLoginRequired) return c.json({ error: err.message }, 401)
  if (err instanceof Rechazo) return c.json({ error: err.message }, 404)
  console.error(err)
  return c.json({ error: err.message }, 500)
})

const port = Number(process.env.PORT ?? 3001)
serve({ fetch: app.fetch, port }, () => console.log(`api: http://localhost:${port}/api`))
