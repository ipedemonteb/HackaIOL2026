import { BROWSER_UA, getJson, postForm } from './http.ts'

export interface CnvAttachment {
  filename: string
  guid: string
}

export function findCnvAttachment(html: string): CnvAttachment | undefined {
  const forward = /"nombreArchivo"\s*:\s*"([^"]+?\.pdf)"[^}]*?"guid"\s*:\s*"([^"]+)"/i.exec(html)
  if (forward) return { filename: forward[1], guid: forward[2] }

  const reverse = /"guid"\s*:\s*"([^"]+)"[^}]*?"nombreArchivo"\s*:\s*"([^"]+?\.pdf)"/i.exec(html)
  if (reverse) return { filename: reverse[2], guid: reverse[1] }

  return undefined
}

export function findCnvBalanceAttachment(html: string): CnvAttachment | undefined {
  const property = /<propiedad id="ABEstadoContable"[^>]*>([\s\S]*?)<\/propiedad>/i.exec(html)
  if (property) {
    try {
      const attachments = JSON.parse(property[1]) as Array<{ nombreArchivo?: string; guid?: string }>
      const pdf = attachments.find(
        (attachment) => attachment.guid && attachment.nombreArchivo?.toLowerCase().endsWith('.pdf'),
      )
      if (pdf?.guid && pdf.nombreArchivo) return { filename: pdf.nombreArchivo, guid: pdf.guid }
    } catch {
      // Si el JSON no parsea, seguimos con la búsqueda genérica.
    }
  }
  return findCnvAttachment(html)
}

export async function downloadCnvPdf(guid: string): Promise<Buffer> {
  const key = await getJson<{ valetKeyData?: string }>(
    `https://aif2.cnv.gov.ar/api/ValetKeyProvider/GetPublicValetKey/${guid}?operation=DownloadBlob`,
    { ua: BROWSER_UA, retries: 4 },
  )
  if (!key.valetKeyData) throw new Error('CNV: no obtuve ValetKey para el PDF')
  const response = await postForm(
    `https://blob.cnv.gov.ar/BlobWebService.svc/DownloadBlob/${guid}`,
    { ValetKey: key.valetKeyData },
    { ua: BROWSER_UA, timeoutMs: 60_000, retries: 4 },
  )
  return Buffer.from(await response.arrayBuffer())
}
