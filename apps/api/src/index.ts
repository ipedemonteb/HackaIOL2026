import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { Rechazo, verCanasta } from './canasta.ts'
import { manejarMcp } from './mcp.ts'

const app = new Hono().basePath('/api')

app.get('/health', (c) => c.json({ ok: true }))

app.post('/mcp', (c) => manejarMcp(c.req.raw))
app.on(['GET', 'DELETE'], '/mcp', (c) => c.json({ error: 'Usar POST' }, 405, { Allow: 'POST' }))

app.get('/canasta/:id', (c) => c.json(verCanasta(c.req.param('id'))))

app.onError((err, c) => {
  if (err instanceof Rechazo) return c.json({ error: err.message }, 404)
  console.error(err)
  return c.json({ error: err.message }, 500)
})

const port = Number(process.env.PORT ?? 3001)
serve({ fetch: app.fetch, port }, () => console.log(`api: http://localhost:${port}/api`))
