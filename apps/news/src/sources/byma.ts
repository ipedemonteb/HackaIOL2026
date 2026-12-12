import { load } from 'cheerio'
import { companies } from '../companies.ts'
import {
  BYMA_HEADERS,
  bymaDate,
  bymaPdfUrl,
  bymaPost,
  type BymaBalance,
  type BymaBalancesResponse,
} from '../lib/byma.ts'
import { downloadCnvPdf, findCnvBalanceAttachment } from '../lib/cnv.ts'
import { BROWSER_UA, getBuffer, getText, sleep } from '../lib/http.ts'
import { pdfToText } from '../lib/pdf.ts'
import { knownExternalIds, saveRaw } from '../lib/store.ts'
import { makeId } from '../lib/text.ts'
import type { NewsRecord, Source } from '../types.ts'

const CNV_EMPRESA = 'https://www.cnv.gov.ar/SitioWeb/Empresas/Empresa'
const MONTHS: Record<string, string> = {
  ene: '01',
  feb: '02',
  mar: '03',
  abr: '04',
  may: '05',
  jun: '06',
  jul: '07',
  ago: '08',
  sep: '09',
  oct: '10',
  nov: '11',
  dic: '12',
}

interface CnvBalanceRow {
  filingDate: string
  periodEnd: string
  periodicity: string
  balanceType: string
  presentationUrl: string
}

interface Candidate {
  origin: 'byma' | 'cnv'
  periodEnd: string
  filingDate: string
  periodicity?: string
  balanceType?: string
  byma?: BymaBalance
  cnv?: CnvBalanceRow
}

function parseSpanishDate(value: string): string {
  const match = value.match(/(\d{1,2})\s+([a-záéíóú]{3})\.?\s+(\d{4})/i)
  if (!match) return ''
  const month = MONTHS[match[2].toLowerCase()]
  if (!month) return ''
  return `${match[3]}-${month}-${match[1].padStart(2, '0')}`
}

function cnvDate(value: Date): string {
  return `${String(value.getDate()).padStart(2, '0')}/${String(value.getMonth() + 1).padStart(2, '0')}/${value.getFullYear()}`
}

function parseCnvBalances(html: string): CnvBalanceRow[] {
  const $ = load(html)
  const heading = $('h4')
    .filter((_, element) => $(element).text().trim().toLowerCase() === 'estados contables')
    .first()
  const panel = heading.length > 0 ? heading.parents('.panel').first() : $('#container-res')

  return panel
    .find('tbody tr')
    .toArray()
    .flatMap((row) => {
      const cells = $(row).find('td')
      if (cells.length < 5) return []
      const description = cells.eq(2).text().replace(/\s+/g, ' ').trim()
      const href = $(row).find('a[href*="/presentations/publicview/"]').attr('href')
      const period = description.match(/FECHA CIERRE:\s*(\d{4}-\d{2}-\d{2})/i)
      const filingDate = parseSpanishDate(cells.eq(0).text())
      if (!href || !period || !filingDate) return []
      return [
        {
          filingDate,
          periodEnd: period[1],
          periodicity: description.match(/PERIODICIDAD:\s*([^-]+)/i)?.[1]?.trim() ?? '',
          balanceType: description.match(/TIPO BALANCE:\s*(INDIVIDUAL|CONSOLIDADO)/i)?.[1]?.toUpperCase() ?? '',
          presentationUrl: new URL(href, 'https://aif2.cnv.gov.ar').toString(),
        },
      ]
    })
}

function selectLastFour(rows: CnvBalanceRow[]): CnvBalanceRow[] {
  const byPeriod = new Map<string, CnvBalanceRow>()
  for (const row of rows) {
    const previous = byPeriod.get(row.periodEnd)
    if (!previous || (previous.balanceType !== 'CONSOLIDADO' && row.balanceType === 'CONSOLIDADO')) {
      byPeriod.set(row.periodEnd, row)
    }
  }
  return [...byPeriod.values()].sort((a, b) => b.periodEnd.localeCompare(a.periodEnd)).slice(0, 4)
}

async function fetchCnvRows(cuit: string): Promise<CnvBalanceRow[]> {
  const end = new Date()
  const start = new Date(end.getTime() - 2 * 365 * 24 * 60 * 60 * 1000)
  const url = `${CNV_EMPRESA}/${cuit}?formType=INFOFI&fdesde=${cnvDate(start)}&fhasta=${cnvDate(end)}`
  const html = await getText(url, { ua: BROWSER_UA, retries: 3, timeoutMs: 30_000 })
  return selectLastFour(parseCnvBalances(html))
}

async function fetchBymaLatest(company: (typeof companies)[number]): Promise<BymaBalance | undefined> {
  if (!company.bymaSymbol) return undefined
  const response = await bymaPost<BymaBalancesResponse>(
    'bnown/seriesHistoricas/balances',
    'technical-details',
    { symbol: company.bymaSymbol, 'Content-Type': 'application/json' },
  )
  return response.data?.[0]
}

async function downloadBymaBalance(statement: BymaBalance): Promise<{ buffer: Buffer; filename: string; url: string }> {
  const url = bymaPdfUrl(statement.archivo)
  let lastError: unknown

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      const buffer = await getBuffer(url, {
        ua: BROWSER_UA,
        headers: { ...BYMA_HEADERS, Accept: 'application/pdf,application/octet-stream,*/*' },
        timeoutMs: 30_000,
        retries: 0,
      })
      return { buffer, filename: `${statement.archivo}.pdf`, url }
    } catch (error) {
      lastError = error
      await sleep(2_000 * attempt)
    }
  }

  throw lastError
}

async function downloadCnvBalance(
  row: CnvBalanceRow,
): Promise<{ buffer: Buffer; filename: string; url: string; pdfGuid: string }> {
  const html = await getText(row.presentationUrl, { ua: BROWSER_UA, retries: 3, timeoutMs: 30_000 })
  const attachment = findCnvBalanceAttachment(html)
  if (!attachment) throw new Error('CNV: no encontré el PDF ABEstadoContable')
  const buffer = await downloadCnvPdf(attachment.guid)
  return { buffer, filename: attachment.filename, url: row.presentationUrl, pdfGuid: attachment.guid }
}

async function buildRecord(
  company: (typeof companies)[number],
  candidate: Candidate,
  buffer: Buffer,
  filename: string,
  url: string,
  extra: Record<string, unknown>,
): Promise<NewsRecord> {
  const text = await pdfToText(new Uint8Array(buffer))
  if (text.length < 100) throw new Error('PDF sin texto extraíble')

  const id = makeId('byma', `${company.cuit}:${candidate.periodEnd}`)
  const rawPath = await saveRaw('byma', id, 'pdf', buffer)
  return {
    id,
    source: 'byma',
    group: 'official',
    kind: 'documento',
    title: `${company.name} - Estados Contables ${candidate.periodEnd}`,
    summary: `${company.name}: estados contables al ${candidate.periodEnd}, presentados el ${candidate.filingDate}.`,
    publishedAt: candidate.filingDate,
    url,
    externalId: `${company.cuit}:${candidate.periodEnd}`,
    docType: 'Estados Contables',
    tickers: [company.ticker],
    company: company.name,
    text,
    raw: {
      origin: candidate.origin,
      cuit: company.cuit,
      bymaSymbol: company.bymaSymbol,
      periodEnd: candidate.periodEnd,
      filingDate: candidate.filingDate,
      periodicity: candidate.periodicity,
      balanceType: candidate.balanceType,
      pdfFilename: filename,
      sourceUrl: url,
      ...extra,
    },
    rawPath,
    fetchedAt: new Date().toISOString(),
  }
}

export const byma: Source = {
  id: 'byma',
  group: 'official',
  label: 'BYMA Estados Contables',
  async fetch({ onlyOne }) {
    const records: NewsRecord[] = []
    const seen = await knownExternalIds('byma')

    for (const company of companies) {
      if (!company.cuit || !company.bymaSymbol) continue

      let bymaLatest: BymaBalance | undefined
      try {
        bymaLatest = await fetchBymaLatest(company)
      } catch (error) {
        console.warn(
          `[byma] ${company.ticker}: ${error instanceof Error ? error.message : String(error)}`,
        )
      }

      let cnvRows: CnvBalanceRow[] = []
      try {
        cnvRows = await fetchCnvRows(company.cuit)
      } catch (error) {
        console.warn(
          `[byma] ${company.ticker} CNV: ${error instanceof Error ? error.message : String(error)}`,
        )
      }

      const candidates = new Map<string, Candidate>()
      if (bymaLatest) {
        const periodEnd = bymaDate(bymaLatest.balancesFechaEstadoContable)
        if (periodEnd) {
          candidates.set(periodEnd, {
            origin: 'byma',
            periodEnd,
            filingDate: bymaDate(bymaLatest.balancesFechaPresentacion),
            byma: bymaLatest,
          })
        }
      }

      for (const row of cnvRows) {
        const existing = candidates.get(row.periodEnd)
        if (existing) {
          existing.cnv = row
          existing.periodicity ??= row.periodicity
          existing.balanceType ??= row.balanceType
        } else {
          candidates.set(row.periodEnd, {
            origin: 'cnv',
            periodEnd: row.periodEnd,
            filingDate: row.filingDate,
            periodicity: row.periodicity,
            balanceType: row.balanceType,
            cnv: row,
          })
        }
      }

      const selected = [...candidates.values()]
        .sort((a, b) => b.periodEnd.localeCompare(a.periodEnd))
        .slice(0, 4)

      for (const candidate of selected) {
        if (!onlyOne && seen.has(`${company.cuit}:${candidate.periodEnd}`)) continue
        try {
          let downloaded: { buffer: Buffer; filename: string; url: string; extra: Record<string, unknown> }
          if (candidate.origin === 'byma' && candidate.byma) {
            const bymaFile = await downloadBymaBalance(candidate.byma)
            downloaded = {
              ...bymaFile,
              extra: { archivo: candidate.byma.archivo, bolsarUrl: candidate.byma.balancesArchivo },
            }
          } else if (candidate.cnv) {
            const cnvFile = await downloadCnvBalance(candidate.cnv)
            downloaded = {
              ...cnvFile,
              extra: { presentationUrl: candidate.cnv.presentationUrl, pdfGuid: cnvFile.pdfGuid },
            }
          } else {
            continue
          }

          const record = await buildRecord(
            company,
            candidate,
            downloaded.buffer,
            downloaded.filename,
            downloaded.url,
            downloaded.extra,
          )
          records.push(record)
          if (onlyOne) return records
        } catch (error) {
          console.warn(
            `[byma] ${company.ticker} ${candidate.periodEnd}: ${error instanceof Error ? error.message : String(error)}`,
          )
          if (candidate.origin === 'byma' && candidate.cnv) {
            try {
              const cnvFile = await downloadCnvBalance(candidate.cnv)
              const record = await buildRecord(
                company,
                { ...candidate, origin: 'cnv' },
                cnvFile.buffer,
                cnvFile.filename,
                cnvFile.url,
                { presentationUrl: candidate.cnv.presentationUrl, pdfGuid: cnvFile.pdfGuid },
              )
              records.push(record)
              if (onlyOne) return records
            } catch (fallbackError) {
              console.warn(
                `[byma] ${company.ticker} ${candidate.periodEnd} CNV: ${fallbackError instanceof Error ? fallbackError.message : String(fallbackError)}`,
              )
            }
          }
        }
      }

      await sleep(500)
    }

    return records
  },
}
