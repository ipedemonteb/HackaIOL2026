import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { normalizeWhitespace } from './text.ts'

export async function pdfToText(data: Uint8Array): Promise<string> {
  const document = await getDocument({
    data,
    useWorkerFetch: false,
    isEvalSupported: false,
    disableFontFace: true,
    verbosity: 0,
  }).promise

  const pages: string[] = []
  try {
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber)
      const content = await page.getTextContent()
      let text = ''
      for (const item of content.items) {
        if (!('str' in item)) continue
        text += item.str
        text += item.hasEOL ? '\n' : ' '
      }
      pages.push(text)
    }
  } finally {
    await document.destroy()
  }

  return normalizeWhitespace(pages.join('\n\n'))
}
