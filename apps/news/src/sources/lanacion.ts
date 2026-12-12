import { getText } from '../lib/http.ts'
import { parseRss } from '../lib/rss.ts'
import { canonicalUrl, makeId, stripHtml, toDateOnly, truncate } from '../lib/text.ts'
import type { NewsRecord, Source } from '../types.ts'

const FEEDS = [
  {
    section: 'economia',
    url: 'https://www.lanacion.com.ar/arc/outboundfeeds/rss/category/economia/?outputType=xml',
  },
  {
    section: 'portada',
    url: 'https://www.lanacion.com.ar/arc/outboundfeeds/rss/?outputType=xml',
  },
]

export const lanacion: Source = {
  id: 'lanacion',
  group: 'media',
  label: 'La Nación',
  async fetch({ onlyOne }) {
    const records: NewsRecord[] = []
    const seen = new Set<string>()

    for (const feed of FEEDS) {
      const xml = await getText(feed.url)
      for (const item of parseRss(xml)) {
        const url = canonicalUrl(item.link)
        const publishedAt = toDateOnly(item.pubDate)
        if (!url || !publishedAt || seen.has(url)) continue
        seen.add(url)

        const title = stripHtml(item.title)
        // La Nación manda content:encoded con la nota completa. Solo usamos description.
        const summary = truncate(stripHtml(item.description), 500)
        records.push({
          id: makeId('lanacion', url),
          source: 'lanacion',
          group: 'media',
          kind: 'medio',
          title,
          summary,
          publishedAt,
          url,
          externalId: item.guid || url,
          docType: 'RSS',
          tickers: [],
          text: summary,
          raw: { feed: feed.section, guid: item.guid },
          fetchedAt: new Date().toISOString(),
        })

        if (onlyOne) return records
      }
    }

    return records
  },
}
