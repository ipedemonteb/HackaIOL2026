// Login del MCP: la IA del usuario nos pide permiso por OAuth y nosotros la mandamos al login de IOL.
// El token que le damos identifica la sesión de IOL de esa persona (iol-mcp.ts).
import { createHash, randomBytes } from 'node:crypto'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { cifrar, descifrar } from './almacen.ts'
import { PUBLIC_URL } from './config.ts'
import { nuevaSesion } from './iol-mcp.ts'
import { irAlLogin } from './navegador.ts'

export const RECURSO = `${PUBLIC_URL}/api/mcp`
export const METADATA = `${PUBLIC_URL}/.well-known/oauth-protected-resource/api/mcp`

// A dónde puede volver el login. Sin esta lista, cualquiera podría registrarse y quedarse con el acceso.
const IAS = ['claude.ai', 'claude.com', 'chatgpt.com', 'vscode.dev']
function retornoValido(uri: unknown): uri is string {
  if (typeof uri !== 'string' || !URL.canParse(uri)) return false
  const u = new URL(uri)
  if (u.protocol === 'cursor:') return true
  if (u.protocol === 'http:') return ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)
  return u.protocol === 'https:' && IAS.includes(u.hostname)
}

/** En las IAs de escritorio el puerto local cambia en cada login (RFC 8252) */
const sinPuerto = (uri: string) => {
  const u = new URL(uri)
  if (u.protocol === 'http:') u.port = ''
  return u.href
}

type Codigo = { token: string; cliente: string; retorno: string; desafio: string; vence: number }
const codigos = new Map<string, Codigo>()

export const oauth = new Hono()
oauth.use('/.well-known/*', cors())
oauth.use('/oauth/*', cors())

const recurso = { resource: RECURSO, authorization_servers: [PUBLIC_URL], bearer_methods_supported: ['header'] }
oauth.get('/.well-known/oauth-protected-resource', (c) => c.json(recurso))
oauth.get('/.well-known/oauth-protected-resource/api/mcp', (c) => c.json(recurso))
oauth.get('/.well-known/oauth-authorization-server', (c) =>
  c.json({
    issuer: PUBLIC_URL,
    authorization_endpoint: `${PUBLIC_URL}/oauth/authorize`,
    token_endpoint: `${PUBLIC_URL}/oauth/token`,
    registration_endpoint: `${PUBLIC_URL}/oauth/register`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
  }),
)

// El client_id lleva adentro sus direcciones de retorno, cifradas: no hay registro que guardar
oauth.post('/oauth/register', async (c) => {
  const { redirect_uris, client_name } = (await c.req.json().catch(() => ({}))) as { redirect_uris?: unknown; client_name?: string }
  if (!Array.isArray(redirect_uris) || !redirect_uris.length || !redirect_uris.every(retornoValido)) {
    return c.json({ error: 'invalid_redirect_uri', error_description: 'Esa IA no está habilitada para conectarse.' }, 400)
  }
  return c.json(
    {
      client_id: cifrar({ retornos: redirect_uris }),
      client_name,
      redirect_uris,
      grant_types: ['authorization_code'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    },
    201,
  )
})

oauth.get('/oauth/authorize', async (c) => {
  const q = c.req.query()
  const { client_id = '', code_challenge, state } = q
  const cliente = descifrar<{ retornos: string[] }>(client_id)
  const retorno = q.redirect_uri
  if (!cliente?.retornos || !retornoValido(retorno) || !cliente.retornos.some((r) => sinPuerto(r) === sinPuerto(retorno))) {
    return c.text('Conexión inválida: quitá el conector de tu IA y volvé a agregarlo.', 400)
  }
  if (q.response_type !== 'code' || !code_challenge || q.code_challenge_method !== 'S256') {
    return c.text('Tu IA tiene que usar OAuth con PKCE (S256).', 400)
  }
  const { token, sesion } = nuevaSesion()
  sesion.alTerminar = () => {
    const codigo = randomBytes(32).toString('base64url')
    codigos.set(codigo, { token, cliente: client_id, retorno, desafio: code_challenge, vence: Date.now() + 5 * 60_000 })
    const destino = new URL(retorno)
    destino.searchParams.set('code', codigo)
    if (state) destino.searchParams.set('state', state)
    return destino.href
  }
  const url = await sesion.loginUrl()
  return url ? irAlLogin(c, url) : c.text('IOL no respondió el login. Probá de nuevo.', 502)
})

oauth.post('/oauth/token', async (c) => {
  const b = await c.req.parseBody()
  if (b.grant_type !== 'authorization_code') return c.json({ error: 'unsupported_grant_type' }, 400)
  const codigo = codigos.get(String(b.code))
  codigos.delete(String(b.code)) // un solo uso
  const desafio = createHash('sha256').update(String(b.code_verifier)).digest('base64url')
  if (
    !codigo || codigo.vence < Date.now() || codigo.desafio !== desafio ||
    codigo.cliente !== b.client_id || codigo.retorno !== b.redirect_uri
  ) {
    return c.json({ error: 'invalid_grant' }, 400)
  }
  c.header('Cache-Control', 'no-store')
  // Sin vencimiento propio: cuando vence la sesión de IOL, /api/mcp responde 401 y la IA vuelve a pedir login
  return c.json({ access_token: codigo.token, token_type: 'Bearer' })
})
