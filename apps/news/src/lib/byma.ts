import { BROWSER_UA, postJson } from './http.ts'

export const BYMA_BASE = 'https://open.bymadata.com.ar/vanoms-be-core/rest/api/bymadata/free'

export const BYMA_HEADERS = {
  Origin: 'https://open.bymadata.com.ar',
  Referer: 'https://open.bymadata.com.ar/',
}

export async function bymaPost<T>(path: string, section: string, body: unknown): Promise<T> {
  return postJson<T>(`${BYMA_BASE}/${path}`, body, {
    ua: BROWSER_UA,
    headers: { ...BYMA_HEADERS, Options: section },
    retries: 7,
    retryStatuses: [400, 408],
    timeoutMs: 30_000,
  })
}

export function bymaDate(value: string): string {
  return value.slice(0, 10)
}

export function bymaPdfUrl(id: string | number): string {
  return `${BYMA_BASE}/sba/download/${id}`
}

export interface BymaBalance {
  archivo: number | string
  balancesFechaEstadoContable: string
  balancesFechaPresentacion: string
  balancesArchivo?: string
  tipoArchivo?: string
}

export interface BymaBalancesResponse {
  data?: BymaBalance[]
}

export interface BymaAd {
  simbolo?: string
  fecha: string
  tipoArchivo?: string
  descarga: number | string
  referencia: string
  emisor: string
}

export interface BymaAdsResponse {
  data?: BymaAd[]
}
