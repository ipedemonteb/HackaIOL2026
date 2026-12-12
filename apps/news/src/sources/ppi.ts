import { load } from 'cheerio'
import { BROWSER_UA, getBuffer, getText } from '../lib/http.ts'
import { pdfToText } from '../lib/pdf.ts'
import { makeId, normalizeWhitespace, stripHtml, toDateOnly, truncate } from '../lib/text.ts'
import { saveRaw } from '../lib/store.ts'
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

function articleText(html: string): string {
  if (!html) return ''
  const $ = load(html)
  const container = $('div.font-body-lg.font-regular').first()
  if (!container.length) return ''
  const paragraphs = container
    .find('p')
    .toArray()
    .map((paragraph) => $(paragraph).text().replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  return normalizeWhitespace(paragraphs.length > 0 ? paragraphs.join('\n\n') : container.text())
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
      let detailHtml = ''
      try {
        detailHtml = await getText(detailUrl, { ua: BROWSER_UA })
      } catch {
        // Si falla el detalle guardamos igual el link a la página del informe.
      }

      let pdfUrl = item.adjunto ? normalizeUrl(item.adjunto) : ''
      if (!pdfUrl && detailHtml) {
        pdfUrl = detailHtml.match(/https:\/\/cdn1\.portfoliopersonal\.com\/Attachs\/\d+\.pdf/)?.[0] ?? ''
      }

      const id = makeId('ppi', String(item.id))
      const title = stripHtml(item.titulo)
      const summary = truncate(stripHtml(item.bajada), 600)
      const url = pdfUrl || detailUrl
      const htmlText = articleText(detailHtml)
      let text = htmlText || summary
      let textSource: 'html' | 'pdf' | 'summary' = htmlText ? 'html' : 'summary'
      let rawPath: string | undefined
      let pdfError: string | undefined

      if (!htmlText && pdfUrl) {
        try {
          const buffer = await getBuffer(pdfUrl, { ua: BROWSER_UA, timeoutMs: 60_000, retries: 3 })
          const extracted = await pdfToText(new Uint8Array(buffer))
          if (extracted.length > 50) {
            text = extracted
            textSource = 'pdf'
            rawPath = await saveRaw('ppi', id, 'pdf', buffer)
          }
        } catch (error) {
          pdfError = error instanceof Error ? error.message : String(error)
        }
      }

      records.push({
        id,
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
        text,
        raw: {
          id: item.id,
          nombre: item.nombre,
          acceso: item.acceso,
          detailUrl,
          pdfUrl: pdfUrl || undefined,
          textSource,
          articleChars: htmlText.length,
          pdfError,
        },
        rawPath,
        fetchedAt: new Date().toISOString(),
      })

      if (onlyOne) return records
    }

    return records
  },
}
