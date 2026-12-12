// Cliente del MCP de IOL (docs/iol/mcp.md). OAuth con PKCE y registro dinámico.
// Sesión del equipo: login una vez desde /api/iol/login, tokens en data/ (gitignored).
// Sesiones de usuario: "Entrar con IOL" desde la web, tokens solo en memoria.
import { randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import type { OAuthClientProvider } from '@modelcontextprotocol/sdk/client/auth.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import type { OAuthClientInformationMixed, OAuthTokens } from '@modelcontextprotocol/sdk/shared/auth.js'
import { PUBLIC_URL } from './config.ts'

const SERVER = new URL('https://mcp.invertironline.com')
const STORE = resolve(import.meta.dirname, '../../../data/iol-mcp.json')

// El archivo guarda el registro del cliente (compartido por todas las sesiones) y la sesión del equipo
type Archivo = { client?: OAuthClientInformationMixed; tokens?: OAuthTokens; verifier?: string }
type Datos = Pick<Archivo, 'tokens' | 'verifier'>

function load(): Archivo {
  try {
    return JSON.parse(readFileSync(STORE, 'utf8'))
  } catch {
    return {}
  }
}
let archivo = load()
function guardarArchivo(patch: Partial<Archivo>) {
  archivo = { ...archivo, ...patch }
  mkdirSync(dirname(STORE), { recursive: true })
  writeFileSync(STORE, JSON.stringify(archivo), { mode: 0o600 })
}

export class IolLoginRequired extends Error {
  constructor() {
    super('IOL no está vinculado: abrí /api/iol/login')
  }
}

/** state de OAuth → sesión que lo pidió, para saber de quién es el callback */
const pendientes = new Map<string, SesionIol>()

export class SesionIol {
  /** A dónde vuelve el navegador después del login (solo sesiones de usuario) */
  volver = '/'
  private datos: Datos
  private authUrl: URL | undefined
  private client: Client | undefined
  private connecting: Promise<Client> | undefined

  constructor(readonly equipo: boolean) {
    this.datos = equipo ? { tokens: archivo.tokens, verifier: archivo.verifier } : {}
  }

  private guardar(patch: Partial<Datos>) {
    this.datos = { ...this.datos, ...patch }
    if (this.equipo) guardarArchivo(patch)
  }

  private provider: OAuthClientProvider = {
    get redirectUrl() {
      return `${PUBLIC_URL}/api/iol/callback`
    },
    get clientMetadata() {
      return {
        client_name: 'HackaIOL 2026',
        redirect_uris: [`${PUBLIC_URL}/api/iol/callback`],
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
      }
    },
    state: () => {
      const s = randomBytes(16).toString('hex')
      pendientes.set(s, this)
      return s
    },
    clientInformation: () => archivo.client,
    saveClientInformation: (client) => guardarArchivo({ client }),
    tokens: () => this.datos.tokens,
    saveTokens: (tokens) => this.guardar({ tokens }),
    redirectToAuthorization: (url) => void (this.authUrl = url),
    saveCodeVerifier: (verifier) => this.guardar({ verifier }),
    codeVerifier: () => {
      if (!this.datos.verifier) throw new Error('Falta el code verifier: volvé a iniciar el login')
      return this.datos.verifier
    },
    invalidateCredentials: (scope) => {
      if (scope === 'all' || scope === 'client') guardarArchivo({ client: undefined })
      if (scope === 'all' || scope === 'tokens') this.guardar({ tokens: undefined })
      if (scope === 'all' || scope === 'verifier') this.guardar({ verifier: undefined })
    },
  }

  private transport = () => new StreamableHTTPClientTransport(SERVER, { authProvider: this.provider })

  private async connect(): Promise<Client> {
    const c = new Client({ name: 'hackaiol-api', version: '0.1.0' })
    await c.connect(this.transport()) // sin tokens válidos tira UnauthorizedError y deja authUrl
    c.onclose = () => this.client === c && (this.client = undefined)
    return (this.client = c)
  }

  async getClient(): Promise<Client> {
    if (this.client) return this.client
    this.connecting ??= this.connect().finally(() => (this.connecting = undefined))
    return this.connecting.catch((err) => {
      throw err?.name === 'UnauthorizedError' || this.authUrl ? new IolLoginRequired() : err
    })
  }

  /** URL de login de IOL. Si ya hay sesión válida, devuelve undefined. */
  async loginUrl(): Promise<URL | undefined> {
    this.authUrl = undefined
    this.client = undefined
    this.guardar({ tokens: undefined })
    await this.getClient().catch((err) => {
      if (!(err instanceof IolLoginRequired)) throw err
    })
    return this.authUrl
  }

  async terminarLogin(code: string) {
    this.authUrl = undefined
    await this.transport().finishAuth(code)
    await this.getClient()
  }

  /** Identificador de la cuenta de IOL (claim `sub` del token). undefined si no hay login. */
  get usuario(): string | undefined {
    const token = this.datos.tokens?.access_token
    if (!token) return undefined
    try {
      return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).sub ?? undefined
    } catch {
      return undefined
    }
  }

  async llamar<T = unknown>(name: string, args: Record<string, unknown> = {}): Promise<T> {
    const res = await (await this.getClient()).callTool({ name, arguments: args })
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
}

/** Cuenta del equipo: market data pública y el MCP mientras no tenga login por usuario */
export const equipo = new SesionIol(true)

/** Termina un login de OAuth. Devuelve la sesión que lo había pedido. */
export async function finishLogin(code: string, state: string | undefined): Promise<SesionIol> {
  const sesion = state ? pendientes.get(state) : undefined
  if (!sesion) throw new Error('state inválido: volvé a iniciar el login')
  pendientes.delete(state!)
  await sesion.terminarLogin(code)
  return sesion
}

export const loginUrl = () => equipo.loginUrl()

export async function iolTools() {
  return (await (await equipo.getClient()).listTools()).tools
}

export async function iolStatus() {
  try {
    const c = await equipo.getClient()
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
export const iolMcp = <T = unknown>(name: string, args: Record<string, unknown> = {}) => equipo.llamar<T>(name, args)
