import { getJson } from '../lib/http.ts'
import { makeId, prismicText, toDateOnly, truncate } from '../lib/text.ts'
import type { NewsRecord, Source } from '../types.ts'

const API = 'https://iolwebsite.cdn.prismic.io/api/v2'

interface PrismicApi {
  refs: Array<{ ref: string; isMasterRef: boolean }>
}

interface PrismicPost {
  uid: string
  first_publication_date: string
  tags: string[]
  data: {
    title?: unknown
    excerpt?: unknown
    body?: unknown
    date?: string
    private?: boolean
    category?: { slug?: string }
  }
}

interface PrismicResponse {
  results: PrismicPost[]
}

async function masterRef(): Promise<string> {
  const api = await getJson<PrismicApi>(API)
  const ref = api.refs.find((item) => item.isMasterRef)?.ref
  if (!ref) throw new Error('IOL Prismic: no encontré la referencia master')
  return ref
}

export const iol: Source = {
  id: 'iol',
  group: 'research',
  label: 'IOL Research',
  async fetch({ onlyOne }) {
    const ref = await masterRef()
    const query = encodeURIComponent('[[at(document.tags,["Research"])]]')
    const orderings = encodeURIComponent('[document.first_publication_date desc]')
    const pageSize = onlyOne ? 5 : 100
    const url = `${API}/documents/search?ref=${ref}&q=${query}&pageSize=${pageSize}&orderings=${orderings}`
    const response = await getJson<PrismicResponse>(url)

    const records: NewsRecord[] = []
    for (const post of response.results) {
      if (post.data.private === true || !post.uid) continue
      const title = prismicText(post.data.title).trim() || post.uid
      const summary = truncate(
        prismicText(post.data.excerpt).trim() || prismicText(post.data.body).trim(),
        600,
      )
      const publishedAt = toDateOnly(post.data.date) || toDateOnly(post.first_publication_date)
      if (!publishedAt) continue

      const postUrl = `https://www.invertironline.com/posts/reportes/${encodeURIComponent(post.uid)}`
      records.push({
        id: makeId('iol', postUrl),
        source: 'iol',
        group: 'research',
        kind: 'medio',
        title,
        summary,
        publishedAt,
        url: postUrl,
        externalId: post.uid,
        docType: 'IOL Research',
        tickers: [],
        text: summary,
        raw: {
          tags: post.tags,
          category: post.data.category?.slug,
          private: post.data.private,
        },
        fetchedAt: new Date().toISOString(),
      })

      if (onlyOne) return records
    }

    return records
  },
}
