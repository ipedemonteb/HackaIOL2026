// Cliente del MCP de IOL (docs/iol/mcp.md). OAuth con PKCE y registro dinámico.
// Sesión del equipo: login una vez desde /api/iol/login, para la market data pública.
// Sesiones de usuario: una por cada login, desde la web o desde su IA (oauth.ts). Se guardan en almacen.ts.
import { AsyncLocalStorage } from 'node:async_hooks'
import { createHash, randomBytes } from 'node:crypto'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { UnauthorizedError, type OAuthClientProvider } from '@modelcontextprotocol/sdk/client/auth.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import type { OAuthClientInformationMixed, OAuthTokens } from '@modelcontextprotocol/sdk/shared/auth.js'
import { borrar, guardar, leer } from './almacen.ts'
import { PUBLIC_URL } from './config.ts'

const SERVER = new URL('https://mcp.invertironline.com')
const REGISTRO = 'iol:cliente' // nuestro registro en IOL, compartido por todas las sesiones

const EQUIPO = 'iol:equipo'

type Datos = { tokens?: OAuthTokens; verifier?: string; renovado?: number }

export class IolLoginRequired extends Error {
  constructor() {
    super('La sesión de IOL no está iniciada o venció. Volvé a entrar con IOL.')
  }
}

/** state de OAuth → sesión que lo pidió, para saber de quién es el callback */
const pendientes = new Map<string, SesionIol>()

export class SesionIol {
  /** A dónde vuelve el navegador después del login (solo sesiones de usuario) */
  alTerminar = () => '/'
  private datos: Datos
  private authUrl: URL | undefined
  private client: Client | undefined
  private connecting: Promise<Client> | undefined

  constructor(private readonly clave: string) {
    this.datos = leer<Datos>(clave) ?? {}
  }

  get equipo() {
    return this.clave === EQUIPO
  }

  private guardar(patch: Partial<Datos>) {
    this.datos = { ...this.datos, ...patch }
    if (this.datos.tokens) guardar(this.clave, this.datos)
    else borrar(this.clave)
  }

  cerrar() {
    this.client = undefined
    this.guardar({ tokens: undefined, verifier: undefined })
  }

  private provider: OAuthClientProvider = {
    get redirectUrl() {
      return `${PUBLIC_URL}/api/iol/callback`
    },
    get clientMetadata() {
      return {
        client_name: 'Raglaton',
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
    clientInformation: () => leer<OAuthClientInformationMixed>(REGISTRO),
    saveClientInformation: (client) => guardar(REGISTRO, client),
    tokens: () => this.datos.tokens,
    saveTokens: (tokens) => this.guardar({ tokens, renovado: Date.now() }),
    redirectToAuthorization: (url) => void (this.authUrl = url),
    saveCodeVerifier: (verifier) => this.guardar({ verifier }),
    codeVerifier: () => {
      if (!this.datos.verifier) throw new Error('Falta el code verifier: volvé a iniciar el login')
      return this.datos.verifier
    },
    invalidateCredentials: (scope) => {
      // El registro es compartido: borrarlo deslogueaba a todos por el error de una sola sesión.
      // Si otro pedido acaba de renovar los tokens, el rechazo era del refresh viejo: no se borran.
      const recien = Date.now() - (this.datos.renovado ?? 0) < 30_000
      if (scope !== 'verifier' && !recien) this.guardar({ tokens: undefined })
      if (scope === 'all' || scope === 'verifier') this.guardar({ verifier: undefined })
    },
  }

  private transport = () => new StreamableHTTPClientTransport(SERVER, { authProvider: this.provider })

  private async connect(): Promise<Client> {
    this.authUrl = undefined // si no, un error de red viejo se confundía con "sesión vencida"
    const c = new Client({ name: 'raglaton', version: '0.1.0' })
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

  get vinculada() {
    return this.datos.tokens !== undefined
  }

  /** Identificador de la cuenta de IOL (claim `sub` del token). undefined si no hay login. */
  get usuario(): string | undefined {
    const token = this.datos.tokens?.access_token
    if (!token) return undefined
    try {
      const { sub } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
      if (sub) return String(sub)
    } catch {}
    return this.clave // sin `sub` no se puede saber que dos logins son de la misma persona
  }

  async llamar<T = unknown>(name: string, args: Record<string, unknown> = {}): Promise<T> {
    const res = await (await this.getClient()).callTool({ name, arguments: args }).catch((err) => {
      throw err instanceof UnauthorizedError ? new IolLoginRequired() : err
    })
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

/** Cuenta del equipo: market data pública de la web, y el MCP si se conecta con ?clave= */
export const equipo = new SesionIol(EQUIPO)

// ---- Sesiones de usuario. El token lo tiene solo su dueño (cookie o IA); guardamos el hash. ----
const sesiones = new Map<string, SesionIol>()
const claveDe = (token: string) => `sesion:${createHash('sha256').update(token).digest('hex')}`

export function nuevaSesion(prefijo = ''): { token: string; sesion: SesionIol } {
  const token = prefijo + randomBytes(32).toString('base64url')
  const sesion = new SesionIol(claveDe(token))
  sesiones.set(claveDe(token), sesion)
  return { token, sesion }
}

export function sesionDeToken(token: string | undefined): SesionIol | undefined {
  if (!token) return undefined
  const clave = claveDe(token)
  let sesion = sesiones.get(clave)
  if (!sesion && leer(clave)) sesiones.set(clave, (sesion = new SesionIol(clave)))
  return sesion
}

/** Todo lo que corre adentro de `conSesion` usa la cuenta de esa persona. Afuera, la del equipo. */
const actual = new AsyncLocalStorage<SesionIol>()
export const conSesion = <T>(sesion: SesionIol, fn: () => T): T => actual.run(sesion, fn)
export const sesionActual = () => actual.getStore() ?? equipo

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
export const iolMcp = <T = unknown>(name: string, args: Record<string, unknown> = {}) => sesionActual().llamar<T>(name, args)
