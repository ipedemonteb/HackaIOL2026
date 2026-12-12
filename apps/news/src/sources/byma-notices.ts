import { matchTickers } from '../companies.ts'
import {
  BYMA_HEADERS,
  bymaDate,
  bymaPdfUrl,
  bymaPost,
  type BymaAdsResponse,
} from '../lib/byma.ts'
import { BROWSER_UA, getBuffer } from '../lib/http.ts'
import { pdfToText } from '../lib/pdf.ts'
import { knownExternalIds, saveRaw } from '../lib/store.ts'
import { makeId, stripHtml } from '../lib/text.ts'
import type { NewsRecord, Source } from '../types.ts'

export const bymaNotices: Source = {
  id: 'byma-notices',
  group: 'media',
  label: 'BYMA Avisos',
  async fetch({ onlyOne }) {
    const response = await bymaPost<BymaAdsResponse>(
      'bnown/byma-ads',
      'notices-and-events',
      { 'Content-Type': 'application/json' },
    )
    const records: NewsRecord[] = []
    const seen = await knownExternalIds('byma-notices')

    for (const item of response.data ?? []) {
      const publishedAt = bymaDate(item.fecha)
      if (!publishedAt || !item.descarga || !item.referencia) continue
      if (!onlyOne && seen.has(String(item.descarga))) continue

      const id = makeId('byma-notices', String(item.descarga))
      const url = bymaPdfUrl(item.descarga)
      const title = stripHtml(item.referencia)
      const summary = `${item.emisor}: ${item.referencia}`
      let text = summary
      let textSource: 'pdf' | 'summary' = 'summary'
      let rawPath: string | undefined
      let pdfError: string | undefined

      try {
        const buffer = await getBuffer(url, {
          ua: BROWSER_UA,
          headers: { ...BYMA_HEADERS, Accept: 'application/pdf,application/octet-stream,*/*' },
          timeoutMs: 30_000,
          retries: 6,
        })
        const extracted = await pdfToText(new Uint8Array(buffer))
        if (extracted.length > 50) {
          text = extracted
          textSource = 'pdf'
          rawPath = await saveRaw('byma-notices', id, 'pdf', buffer)
        }
      } catch (error) {
        pdfError = error instanceof Error ? error.message : String(error)
      }

      records.push({
        id,
        source: 'byma-notices',
        group: 'media',
        kind: 'medio',
        title,
        summary,
        publishedAt,
        url,
        externalId: String(item.descarga),
        docType: 'BYMA Aviso',
        tickers: matchTickers(item.emisor, item.referencia, item.simbolo ?? ''),
        company: item.emisor,
        text,
        raw: {
          ...item,
          textSource,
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
