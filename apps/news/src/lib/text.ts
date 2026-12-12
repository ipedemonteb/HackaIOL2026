import { createHash } from 'node:crypto'
import { load } from 'cheerio'

export function normalizeWhitespace(value: string): string {
  return value
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function stripHtml(value: string): string {
  if (!value) return ''
  const $ = load(value)
  $('script,style').remove()
  return normalizeWhitespace($.root().text())
}

export function htmlToText(html: string): string {
  const $ = load(html)
  $('script,style,noscript,svg,header,footer,ix\\:header,ix\\:hidden').remove()
  $('[style*="display:none"], [style*="display: none"]').remove()
  $('br').replaceWith('\n')
  $('p,div,li,tr,h1,h2,h3,h4,h5,h6').each((_, element) => {
    $(element).append('\n\n')
  })
  return normalizeWhitespace($('body').text() || $.root().text())
}

export function toDateOnly(value: string | undefined | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toISOString().slice(0, 10)
}

export function truncate(value: string, max: number): string {
  if (value.length <= max) return value
  return `${value.slice(0, max).replace(/\s+\S*$/, '')}…`
}

export function canonicalUrl(value: string): string {
  try {
    const url = new URL(value)
    url.hash = ''
    for (const key of [...url.searchParams.keys()]) {
      if (/^utm_/i.test(key) || ['fbclid', 'gclid', 'mc_cid', 'mc_eid'].includes(key)) {
        url.searchParams.delete(key)
      }
    }
    return url.toString()
  } catch {
    return value
  }
}

export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function prismicText(value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.map(prismicText).filter(Boolean).join('\n')
  if (typeof value === 'object') {
    const object = value as Record<string, unknown>
    if (typeof object.text === 'string') return object.text
    return Object.values(object).map(prismicText).filter(Boolean).join('\n')
  }
  return ''
}

export function makeId(source: string, key: string): string {
  return `${source}_${createHash('sha1').update(key).digest('hex').slice(0, 16)}`
}
