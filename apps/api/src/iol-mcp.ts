// Cliente del MCP de IOL (docs/iol/mcp.md). OAuth con PKCE y registro dinámico.
// El login se hace una vez desde el navegador (/api/iol/login); los tokens quedan en data/ (gitignored).
import { randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import type { OAuthClientProvider } from '@modelcontextprotocol/sdk/client/auth.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import type { OAuthClientInformationMixed, OAuthTokens } from '@modelcontextprotocol/sdk/shared/auth.js'

const SERVER = new URL('https://mcp.invertironline.com')
const PUBLIC_URL = process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 3001}`
const STORE = resolve(import.meta.dirname, '../../../data/iol-mcp.json')

type Stored = { client?: OAuthClientInformationMixed; tokens?: OAuthTokens; verifier?: string }

function load(): Stored {
  try {
    return JSON.parse(readFileSync(STORE, 'utf8'))
  } catch {
    return {}
  }
}
let stored = load()
function save(patch: Partial<Stored>) {
  stored = { ...stored, ...patch }
  mkdirSync(dirname(STORE), { recursive: true })
  writeFileSync(STORE, JSON.stringify(stored), { mode: 0o600 })
}

let authUrl: URL | undefined
let authState: string | undefined

const provider: OAuthClientProvider = {
  get redirectUrl() {
    return `${PUBLIC_URL}/api/iol/callback`
  },
  get clientMetadata() {
    return {
      client_name: 'HackaIOL 2026',
      redirect_uris: [this.redirectUrl as string],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    }
  },
  state: () => (authState = randomBytes(16).toString('hex')),
  clientInformation: () => stored.client,
  saveClientInformation: (client) => save({ client }),
  tokens: () => stored.tokens,
  saveTokens: (tokens) => save({ tokens }),
  redirectToAuthorization: (url) => void (authUrl = url),
  saveCodeVerifier: (verifier) => save({ verifier }),
  codeVerifier: () => {
    if (!stored.verifier) throw new Error('Falta el code verifier: volvé a /api/iol/login')
    return stored.verifier
  },
  invalidateCredentials: (scope) => {
    if (scope === 'all') save({ client: undefined, tokens: undefined, verifier: undefined })
    if (scope === 'client') save({ client: undefined })
    if (scope === 'tokens') save({ tokens: undefined })
    if (scope === 'verifier') save({ verifier: undefined })
  },
}

const newTransport = () => new StreamableHTTPClientTransport(SERVER, { authProvider: provider })

let client: Client | undefined
let connecting: Promise<Client> | undefined

async function connect(): Promise<Client> {
  const c = new Client({ name: 'hackaiol-api', version: '0.1.0' })
  await c.connect(newTransport()) // sin tokens válidos tira UnauthorizedError y deja authUrl
  c.onclose = () => client === c && (client = undefined)
  return (client = c)
}

export class IolLoginRequired extends Error {
  constructor() {
    super('IOL no está vinculado: abrí /api/iol/login')
  }
}

async function getClient(): Promise<Client> {
  if (client) return client
  connecting ??= connect().finally(() => (connecting = undefined))
  return connecting.catch((err) => {
    throw err?.name === 'UnauthorizedError' || authUrl ? new IolLoginRequired() : err
  })
}

/** URL de login de IOL. Si ya hay sesión válida, devuelve undefined. */
export async function loginUrl(): Promise<URL | undefined> {
  authUrl = undefined
  client = undefined
  save({ tokens: undefined })
  await getClient().catch((err) => {
    if (!(err instanceof IolLoginRequired)) throw err
  })
  return authUrl
}

export async function finishLogin(code: string, state: string | undefined) {
  if (!authState || state !== authState) throw new Error('state inválido: volvé a /api/iol/login')
  authState = undefined
  authUrl = undefined
  await newTransport().finishAuth(code)
  await getClient()
}

export async function iolTools() {
  return (await (await getClient()).listTools()).tools
}

export async function iolStatus() {
  try {
    const c = await getClient()
    return { connected: true, tools: (await c.listTools()).tools.map((t) => t.name) }
  } catch (err) {
    if (err instanceof IolLoginRequired) return { connected: false, tools: [] }
    throw err
  }
}

/**
 * Llama una tool del MCP de IOL y devuelve su structuredContent (o el texto parseado).
 * Las operativas (place_*, accept_ddjj, etc.) solo se llaman desde flujos con confirmación del usuario.
 */
export async function iolMcp<T = unknown>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const res = await (await getClient()).callTool({ name, arguments: args })
  const text = (res.content as { type: string; text?: string }[] | undefined)
    ?.filter((p) => p.type === 'text')
    .map((p) => p.text)
    .join('\n')
  if (res.isError) throw new Error(`IOL MCP ${name}: ${text ?? 'error'}`)
  if (res.structuredContent) return res.structuredContent as T
  try {
    return JSON.parse(text ?? '') as T
  } catch {
    return text as T
  }
}
