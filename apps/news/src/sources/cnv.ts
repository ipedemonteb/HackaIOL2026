import { load } from 'cheerio'
import { matchTickers } from '../companies.ts'
import { BROWSER_UA, getJson, getText, postForm, sleep } from '../lib/http.ts'
import { pdfToText } from '../lib/pdf.ts'
import { makeId } from '../lib/text.ts'
import { saveRaw } from '../lib/store.ts'
import type { NewsRecord, Source } from '../types.ts'

const PAGE = 'https://www.cnv.gov.ar/SitioWeb/HechosRelevantes'
const EXCLUDED = /CEDEAR|CALIFICACI[OÓ]N/i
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

interface CnvRow {
  date: string
  entity: string
  description: string
  documentNumber: string
  presentationUrl: string
}

interface CnvAttachment {
  filename: string
  guid: string
}

function parseDate(value: string): string {
  const match = value.match(/(\d{1,2})\s+([a-záéíóú]{3})\.?\s+(\d{4})/i)
  if (!match) return ''
  const month = MONTHS[match[2].toLowerCase()]
  if (!month) return ''
  return `${match[3]}-${month}-${match[1].padStart(2, '0')}`
}

function parseRows(html: string): CnvRow[] {
  const $ = load(html)
  const table = $('table')
    .filter((_, element) => $(element).find('th').text().includes('ENTIDAD'))
    .first()
  if (!table.length) throw new Error('CNV: no encontré la tabla de Hechos Relevantes')

  return table
    .find('tbody tr')
    .toArray()
    .flatMap((row) => {
      const cells = $(row).find('td')
      const href = cells.find('a[href*="aif2.cnv.gov.ar"]').attr('href')
      if (!href) return []
      const date = cells.eq(0).text().trim()
      const entity = cells.eq(1).text().trim()
      const description = cells.eq(2).text().trim()
      const documentNumber = cells.eq(3).text().trim()
      if (!date || !entity || !description) return []
      return [
        {
          date,
          entity,
          description,
          documentNumber,
          presentationUrl: new URL(href, 'https://aif2.cnv.gov.ar').toString(),
        },
      ]
    })
}

function findAttachment(html: string): CnvAttachment | undefined {
  const forward = /"nombreArchivo"\s*:\s*"([^"]+?\.pdf)"[^}]*?"guid"\s*:\s*"([^"]+)"/i.exec(html)
  if (forward) return { filename: forward[1], guid: forward[2] }

  const reverse = /"guid"\s*:\s*"([^"]+)"[^}]*?"nombreArchivo"\s*:\s*"([^"]+?\.pdf)"/i.exec(html)
  if (reverse) return { filename: reverse[2], guid: reverse[1] }

  return undefined
}

async function downloadPdf(guid: string): Promise<Buffer> {
  const key = await getJson<{ valetKeyData?: string }>(
    `https://aif2.cnv.gov.ar/api/ValetKeyProvider/GetPublicValetKey/${guid}?operation=DownloadBlob`,
    { ua: BROWSER_UA },
  )
  if (!key.valetKeyData) throw new Error('CNV: no obtuve ValetKey para el PDF')
  const response = await postForm(
    `https://blob.cnv.gov.ar/BlobWebService.svc/DownloadBlob/${guid}`,
    { ValetKey: key.valetKeyData },
    { ua: BROWSER_UA, timeoutMs: 40_000 },
  )
  return Buffer.from(await response.arrayBuffer())
}

export const cnv: Source = {
  id: 'cnv',
  group: 'official',
  label: 'CNV Hechos Relevantes',
  async fetch({ onlyOne }) {
    const html = await getText(PAGE, { ua: BROWSER_UA })
    const candidates = parseRows(html)
      .filter((row) => !EXCLUDED.test(row.description))
      // Solo por la entidad: la descripción puede nombrar a otra empresa (un banco acreedor, por ejemplo)
      .map((row) => ({ row, tickers: matchTickers(row.entity) }))
    const preferred = candidates.find((candidate) => candidate.tickers.length > 0) ?? candidates[0]
    const selected = onlyOne
      ? preferred
        ? [preferred]
        : []
      : candidates.filter((candidate) => candidate.tickers.length > 0)
    const records: NewsRecord[] = []
    const seen = new Set<string>()

    for (const candidate of selected) {
      const { row, tickers } = candidate
      if (seen.has(row.presentationUrl)) continue
      seen.add(row.presentationUrl)

      const publishedAt = parseDate(row.date)
      if (!publishedAt) continue

      const id = makeId('cnv', row.presentationUrl)
      const title = row.description
      const summary = `${row.entity}: ${row.description}`
      let text = summary
      let rawPath: string | undefined
      let pdfFilename: string | undefined
      let pdfError: string | undefined
      let textSource: 'pdf' | 'listing' = 'listing'

      try {
        const presentation = await getText(row.presentationUrl, { ua: BROWSER_UA })
        const attachment = findAttachment(presentation)
        if (attachment) {
          pdfFilename = attachment.filename
          const buffer = await downloadPdf(attachment.guid)
          rawPath = await saveRaw('cnv', id, 'pdf', buffer)
          try {
            const extracted = await pdfToText(new Uint8Array(buffer))
            if (extracted.length > 50) {
              text = extracted
              textSource = 'pdf'
            }
          } catch (error) {
            pdfError = error instanceof Error ? error.message : String(error)
          }
        }
      } catch (error) {
        pdfError = error instanceof Error ? error.message : String(error)
      }

      records.push({
        id,
        source: 'cnv',
        group: 'official',
        kind: 'documento',
        title,
        summary,
        publishedAt,
        url: row.presentationUrl,
        externalId: row.documentNumber || row.presentationUrl,
        docType: 'CNV Hecho Relevante',
        tickers,
        company: row.entity,
        text,
        raw: {
          entity: row.entity,
          documentNumber: row.documentNumber,
          description: row.description,
          presentationUrl: row.presentationUrl,
          pdf: pdfFilename,
          pdfError,
          textSource,
        },
        rawPath,
        fetchedAt: new Date().toISOString(),
      })

      if (onlyOne) return records
      await sleep(250)
    }

    return records
  },
}
