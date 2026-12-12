import { BROWSER_UA, getText } from '../lib/http.ts'
import { parseRss } from '../lib/rss.ts'
import { canonicalUrl, makeId, stripHtml, toDateOnly, truncate } from '../lib/text.ts'
import type { NewsRecord, Source } from '../types.ts'

const FEEDS = [
  { section: 'finance', url: 'https://www.cnbc.com/id/10000664/device/rss/rss.html' },
  { section: 'business', url: 'https://www.cnbc.com/id/10001147/device/rss/rss.html' },
  { section: 'top-news', url: 'https://www.cnbc.com/id/100003114/device/rss/rss.html' },
]

export const cnbc: Source = {
  id: 'cnbc',
  group: 'media',
  label: 'CNBC',
  async fetch({ onlyOne }) {
    const records: NewsRecord[] = []
    const seen = new Set<string>()

    for (const feed of FEEDS) {
      const xml = await getText(feed.url, {
        ua: BROWSER_UA,
        headers: { Accept: 'application/rss+xml, application/xml;q=0.9, */*;q=0.8' },
      })
      for (const item of parseRss(xml)) {
        const url = canonicalUrl(item.link)
        const publishedAt = toDateOnly(item.pubDate)
        if (!url || !publishedAt || seen.has(url)) continue
        seen.add(url)

        const title = stripHtml(item.title)
        const summary = truncate(stripHtml(item.description), 500)
        records.push({
          id: makeId('cnbc', url),
          source: 'cnbc',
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
