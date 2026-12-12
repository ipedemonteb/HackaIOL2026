import { serve } from '@hono/node-server'
import { Hono } from 'hono'

const app = new Hono().basePath('/api')

app.get('/health', (c) => c.json({ ok: true }))

app.onError((err, c) => {
  console.error(err)
  return c.json({ error: err.message }, 500)
})

const port = Number(process.env.PORT ?? 3001)
serve({ fetch: app.fetch, port }, () => console.log(`api: http://localhost:${port}/api`))
