export type SourceId = 'ambito' | 'lanacion' | 'cnbc' | 'byma-notices' | 'iol' | 'ppi' | 'cnv' | 'byma' | 'sec'
export type SourceGroup = 'media' | 'research' | 'official'
export type NewsKind = 'medio' | 'documento'

export interface NewsRecord {
  id: string
  source: SourceId
  group: SourceGroup
  kind: NewsKind
  title: string
  summary: string
  publishedAt: string
  url: string
  externalId: string
  docType?: string
  tickers: string[]
  company?: string
  text: string
  /** Partes útiles de un 10-K, 20-F o 10-Q. Si están, se cortan estas en vez de `text` */
  secciones?: { nombre: 'negocio' | 'riesgos' | 'resultados'; texto: string }[]
  raw?: Record<string, unknown>
  rawPath?: string
  fetchedAt: string
}

export interface SourceContext {
  onlyOne: boolean
}

export interface Source {
  id: SourceId
  group: SourceGroup
  label: string
  fetch(context: SourceContext): Promise<NewsRecord[]>
}
