// Cliente REST de IOL. Endpoints: docs/iol/README.md
const BASE = 'https://api.iolinversiones.com'

type Envelope<T> = { data: T; error: { message: string; code: string } | null }
type Token = { access_token: string; refresh_token: string; expires_in: number }

let session: { token: Token; expiresAt: number } | undefined
let pending: Promise<string> | undefined

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const res = await fetch(BASE + path, { ...init, signal: AbortSignal.timeout(15_000) })
  const body = (await res.json().catch(() => null)) as Envelope<T> | null
  if (!res.ok || !body || body.error) {
    throw new Error(`IOL ${res.status} ${path}: ${body?.error?.message ?? res.statusText}`)
  }
  return body.data
}

async function login(): Promise<string> {
  const post = (payload: object) =>
    request<Token>('/auth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  const withPassword = () => {
    const { IOL_USERNAME: username, IOL_PASSWORD: password } = process.env
    if (!username || !password) throw new Error('Faltan IOL_USERNAME / IOL_PASSWORD en .env')
    return post({ grant_type: 'password', username, password })
  }
  const token = session
    ? await post({ grant_type: 'refresh_token', refresh_token: session.token.refresh_token }).catch(withPassword)
    : await withPassword()
  session = { token, expiresAt: Date.now() + (token.expires_in - 60) * 1000 }
  return token.access_token
}

async function accessToken(): Promise<string> {
  if (session && Date.now() < session.expiresAt) return session.token.access_token
  pending ??= login().finally(() => (pending = undefined))
  return pending
}

/** Usa la cuenta del .env. Ej: iol<Quote>('/broker/market-data/GGAL/quote') */
export async function iol<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  return request<T>(path, {
    method,
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}
