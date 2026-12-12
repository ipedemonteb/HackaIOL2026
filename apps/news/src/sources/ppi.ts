import { load } from 'cheerio'
import { BROWSER_UA, getText } from '../lib/http.ts'
import { makeId, stripHtml, toDateOnly, truncate } from '../lib/text.ts'
import type { NewsRecord, Source } from '../types.ts'

const INDEX = 'https://www.portfoliopersonal.com/research/informes'

interface PpiItem {
  id: number
  nombre: string
  titulo: string
  bajada: string
  fecha: string
  acceso: number
  adjunto?: string
}

interface PpiPage {
  top3?: PpiItem[]
  destacadaDerecha?: PpiItem[]
  destacadaIzquierda?: PpiItem[]
  rest?: PpiItem[]
}

function nextData(html: string): PpiPage {
  const $ = load(html)
  const raw = $('#__NEXT_DATA__').text()
  if (!raw) throw new Error('PPI: no encontré __NEXT_DATA__')
  const parsed = JSON.parse(raw) as { props?: { pageProps?: PpiPage } }
  return parsed.props?.pageProps ?? {}
}

function normalizeUrl(value: string): string {
  return value.startsWith('http') ? value : `https://www.portfoliopersonal.com${value}`
}

export const ppi: Source = {
  id: 'ppi',
  group: 'research',
  label: 'PPI Research',
  async fetch({ onlyOne }) {
    const html = await getText(INDEX, { ua: BROWSER_UA })
    const page = nextData(html)
    const items = [
      ...(page.top3 ?? []),
      ...(page.destacadaDerecha ?? []),
      ...(page.destacadaIzquierda ?? []),
      ...(page.rest ?? []),
    ]
    const seen = new Set<number>()
    const records: NewsRecord[] = []

    for (const item of items) {
      if (seen.has(item.id) || item.acceso !== 1 || !item.nombre || !item.titulo) continue
      seen.add(item.id)
      const publishedAt = toDateOnly(item.fecha)
      if (!publishedAt) continue

      const detailUrl = `${INDEX}/${encodeURIComponent(item.nombre)}`
      let pdfUrl = item.adjunto ? normalizeUrl(item.adjunto) : ''
      if (!pdfUrl) {
        try {
          const detail = await getText(detailUrl, { ua: BROWSER_UA })
          pdfUrl = detail.match(/https:\/\/cdn1\.portfoliopersonal\.com\/Attachs\/\d+\.pdf/)?.[0] ?? ''
        } catch {
          // Si falla el detalle guardamos igual el link a la página del informe.
        }
      }

      const title = stripHtml(item.titulo)
      const summary = truncate(stripHtml(item.bajada), 600)
      const url = pdfUrl || detailUrl
      records.push({
        id: makeId('ppi', String(item.id)),
        source: 'ppi',
        group: 'research',
        kind: 'medio',
        title,
        summary,
        publishedAt,
        url,
        externalId: String(item.id),
        docType: 'PPI Research',
        tickers: [],
        text: summary,
        raw: {
          id: item.id,
          nombre: item.nombre,
          acceso: item.acceso,
          detailUrl,
          pdfUrl: pdfUrl || undefined,
        },
        fetchedAt: new Date().toISOString(),
      })

      if (onlyOne) return records
    }

    return records
  },
}
