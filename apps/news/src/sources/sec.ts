import { companies } from '../companies.ts'
import { getBuffer, getJson, getText, sleep } from '../lib/http.ts'
import { pdfToText } from '../lib/pdf.ts'
import { htmlToText, makeId } from '../lib/text.ts'
import { saveRaw } from '../lib/store.ts'
import type { NewsRecord, Source } from '../types.ts'

const TICKERS_URL = 'https://www.sec.gov/files/company_tickers.json'
const FORMS = new Set(['10-K', '20-F', '10-Q', '8-K', '6-K'])
const DAYS = 180
const MAX_PER_COMPANY = 5

interface SecTicker {
  cik_str: number
  ticker: string
  title: string
}

interface Submissions {
  name: string
  filings: {
    recent: {
      accessionNumber: string[]
      filingDate: string[]
      form: string[]
      primaryDocument: string[]
      primaryDocDescription: string[]
    }
  }
}

interface FilingIndex {
  directory: {
    item: Array<{ name: string; type: string; size: string }>
  }
}

let lastRequest = 0

function secUserAgent(): string {
  const contact = process.env.SEC_CONTACT?.trim()
  if (!contact) {
    throw new Error('Falta SEC_CONTACT en .env. Formato: "HackaIOL/0.1 tu@email"')
  }
  return contact.includes('/') ? contact : `HackaIOL-news/0.1 ${contact}`
}

async function secPause(): Promise<void> {
  const wait = 130 - (Date.now() - lastRequest)
  if (wait > 0) await sleep(wait)
  lastRequest = Date.now()
}

async function secJson<T>(url: string): Promise<T> {
  await secPause()
  return getJson<T>(url, { headers: { 'User-Agent': secUserAgent() } })
}

async function secText(url: string): Promise<string> {
  await secPause()
  return getText(url, { headers: { 'User-Agent': secUserAgent() } })
}

async function secBuffer(url: string): Promise<Buffer> {
  await secPause()
  return getBuffer(url, { headers: { 'User-Agent': secUserAgent() } })
}

async function tickerMap(): Promise<Map<string, SecTicker>> {
  const data = await secJson<Record<string, SecTicker>>(TICKERS_URL)
  return new Map(Object.values(data).map((entry) => [entry.ticker.toUpperCase(), entry]))
}

function chooseDocument(items: FilingIndex['directory']['item'], form: string, primary: string) {
  const candidates = items.filter((item) => /\.(html?|pdf)$/i.test(item.name))
  if (form === '8-K' || form === '6-K') {
    const exhibit = candidates.find(
      (item) => /^EX-99/i.test(item.type) || /ex[-_]?99|exhibit[-_]?99/i.test(item.name),
    )
    if (exhibit) return exhibit
  }
  return candidates.find((item) => item.name === primary) ?? candidates[0]
}

async function fetchFiling(
  company: (typeof companies)[number],
  cik: string,
  accession: string,
  form: string,
  filingDate: string,
  primaryDocument: string,
): Promise<NewsRecord | undefined> {
  const accessionPath = accession.replace(/-/g, '')
  const index = await secJson<FilingIndex>(
    `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${accessionPath}/index.json`,
  )
  const document = chooseDocument(index.directory.item, form, primaryDocument)
  if (!document) return undefined

  const documentUrl = `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${accessionPath}/${document.name}`
  const buffer = await secBuffer(documentUrl)
  const extension = document.name.split('.').pop()?.toLowerCase() ?? 'bin'
  const text = extension === 'pdf'
    ? await pdfToText(new Uint8Array(buffer))
    : htmlToText(buffer.toString('utf8'))
  if (!text) return undefined

  const id = makeId('sec', documentUrl)
  const rawPath = await saveRaw('sec', id, extension, buffer)
  return {
    id,
    source: 'sec',
    group: 'official',
    kind: 'documento',
    title: `${company.name} - ${form} ${filingDate}`,
    summary: `${form} presentado ante la SEC el ${filingDate}.`,
    publishedAt: filingDate,
    url: documentUrl,
    externalId: `${accession}:${document.name}`,
    docType: form,
    tickers: [company.ticker],
    company: company.name,
    text,
    raw: {
      accession,
      form,
      filingDate,
      primaryDocument,
      document: document.name,
      documentType: document.type,
    },
    rawPath,
    fetchedAt: new Date().toISOString(),
  }
}

export const sec: Source = {
  id: 'sec',
  group: 'official',
  label: 'SEC EDGAR',
  async fetch({ onlyOne }) {
    const tickers = await tickerMap()
    const cutoff = new Date(Date.now() - DAYS * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const records: NewsRecord[] = []

    for (const company of companies) {
      const entry = tickers.get(company.ticker.toUpperCase())
      if (!entry) {
        console.warn(`[sec] ${company.ticker} no está en company_tickers.json`)
        continue
      }
      const cik = String(entry.cik_str).padStart(10, '0')
      const submissions = await secJson<Submissions>(`https://data.sec.gov/submissions/CIK${cik}.json`)
      const recent = submissions.filings.recent
      let count = 0

      for (let index = 0; index < recent.form.length; index += 1) {
        const form = recent.form[index]
        const filingDate = recent.filingDate[index]
        if (!FORMS.has(form) || filingDate < cutoff) continue

        try {
          const record = await fetchFiling(
            company,
            cik,
            recent.accessionNumber[index],
            form,
            filingDate,
            recent.primaryDocument[index],
          )
          if (!record) continue
          records.push(record)
          count += 1
          if (onlyOne) return records
          if (count >= MAX_PER_COMPANY) break
        } catch (error) {
          console.warn(
            `[sec] ${company.ticker} ${form} ${filingDate}: ${error instanceof Error ? error.message : String(error)}`,
          )
        }
      }
    }

    return records
  },
}
