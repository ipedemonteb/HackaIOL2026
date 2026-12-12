import { getText } from '../lib/http.ts'
import { parseRss } from '../lib/rss.ts'
import { canonicalUrl, makeId, stripHtml, toDateOnly, truncate } from '../lib/text.ts'
import type { NewsRecord, Source } from '../types.ts'

const FEEDS = [
  { section: 'finanzas', url: 'https://www.ambito.com/rss/pages/finanzas.xml' },
  { section: 'economia', url: 'https://www.ambito.com/rss/pages/economia.xml' },
  { section: 'negocios', url: 'https://www.ambito.com/rss/pages/negocios.xml' },
  { section: 'ultimas-noticias', url: 'https://www.ambito.com/rss/pages/ultimas-noticias.xml' },
]

export const ambito: Source = {
  id: 'ambito',
  group: 'media',
  label: 'Ámbito',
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
        const summary = truncate(stripHtml(item.description), 500)
        records.push({
          id: makeId('ambito', url),
          source: 'ambito',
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
