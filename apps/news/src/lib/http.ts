export const BROWSER_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

const DEFAULT_UA = 'HackaIOL-news/0.1'

interface RequestOptions {
  ua?: string
  headers?: Record<string, string>
  timeoutMs?: number
  retries?: number
  retryStatuses?: number[]
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function request(url: string, init: RequestInit, options: RequestOptions = {}): Promise<Response> {
  const {
    ua = DEFAULT_UA,
    headers: extraHeaders = {},
    timeoutMs = 20_000,
    retries = 2,
    retryStatuses = [],
  } = options
  const headers = new Headers(init.headers)
  for (const [key, value] of Object.entries(extraHeaders)) headers.set(key, value)
  if (!headers.has('User-Agent')) headers.set('User-Agent', ua)
  if (!headers.has('Accept')) headers.set('Accept', '*/*')

  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await fetch(url, {
        ...init,
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (response.ok) return response

      const retryable = response.status === 429 || response.status >= 500 || retryStatuses.includes(response.status)
      if (!retryable || attempt >= retries) {
        throw new Error(`HTTP ${response.status} ${response.statusText} — ${url}`)
      }
    } catch (error) {
      if (attempt >= retries) throw error
    }
    await sleep(700 * (attempt + 1))
  }
}

export async function getText(url: string, options: RequestOptions = {}): Promise<string> {
  const response = await request(url, { method: 'GET' }, options)
  return response.text()
}

export async function getJson<T>(url: string, options: RequestOptions = {}): Promise<T> {
  const response = await request(url, { method: 'GET', headers: { Accept: 'application/json' } }, options)
  return (await response.json()) as T
}

export async function getBuffer(url: string, options: RequestOptions = {}): Promise<Buffer> {
  const response = await request(url, { method: 'GET' }, options)
  return Buffer.from(await response.arrayBuffer())
}

export async function postJson<T>(url: string, body: unknown, options: RequestOptions = {}): Promise<T> {
  const response = await request(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    },
    options,
  )
  return (await response.json()) as T
}

export async function postForm(url: string, data: Record<string, string>, options: RequestOptions = {}): Promise<Response> {
  return request(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(data),
    },
    options,
  )
}
