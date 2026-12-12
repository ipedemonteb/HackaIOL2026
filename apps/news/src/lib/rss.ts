import { XMLParser } from 'fast-xml-parser'

const parser = new XMLParser({
  ignoreAttributes: false,
  trimValues: true,
  parseTagValue: false,
})

export interface RssItem {
  title: string
  link: string
  description: string
  pubDate: string
  guid: string
  raw: Record<string, unknown>
}

function asText(value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  if (Array.isArray(value)) return value.map(asText).filter(Boolean).join(' ')
  if (typeof value === 'object') {
    const object = value as Record<string, unknown>
    if (typeof object['#text'] === 'string') return object['#text']
    if (typeof object.__cdata === 'string') return object.__cdata
  }
  return ''
}

export function parseRss(xml: string): RssItem[] {
  const document = parser.parse(xml) as Record<string, any>
  const channel = document?.rss?.channel ?? document?.feed
  if (!channel) return []
  const rawItems = channel.item ?? channel.entry ?? []
  const items = Array.isArray(rawItems) ? rawItems : [rawItems]
  return items.map((item: Record<string, any>) => ({
    title: asText(item.title),
    link: asText(item.link) || asText(item.id),
    description: asText(item.description) || asText(item.summary),
    pubDate: asText(item.pubDate) || asText(item.updated) || asText(item.published),
    guid: asText(item.guid) || asText(item.id) || asText(item.link),
    raw: { categories: item.category, guid: item.guid },
  }))
}
