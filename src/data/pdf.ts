import { readSheet, type Bit, type Sheet } from '../core/sheet'

const MAX = 10 * 1024 * 1024

/** PDF.js, fetched the first time it's needed. */
export async function loadPdf(): Promise<typeof import('pdfjs-dist')> {
  try {
    const url = new URL('./pdf/pdf.js', document.baseURI).href
    const pdfjs = await import(/* @vite-ignore */ url)
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('./pdf/worker.js', document.baseURI).href
    return pdfjs
  } catch {
    throw new Error('The PDF reader couldn’t load. Check your connection and try again.')
  }
}

/** PDF.js is only fetched when someone imports a sheet. The file never leaves the device. */
export async function openSheet(file: File): Promise<Sheet> {
  if (file.size > MAX) throw new Error('That file is too big to be a performance sheet.')
  const data = new Uint8Array(await file.arrayBuffer())
  if (!String.fromCharCode(...data.slice(0, 1024)).includes('%PDF')) throw new Error("That isn't a PDF. Download the performance sheet from ERP and try again.")
  const task = (await loadPdf()).getDocument({ data, verbosity: 0 })
  try {
    const doc = await task.promise
    const bits: Bit[] = []
    for (let page = 1; page <= Math.min(doc.numPages, 20); page++) {
      const p = await doc.getPage(page)
      const view = p.getViewport({ scale: 1 })
      for (const it of (await p.getTextContent()).items) {
        if (!('str' in it) || !it.str.trim()) continue
        const [x, y] = view.convertToViewportPoint(it.transform[4], it.transform[5])
        bits.push({ text: it.str, x: x!, y: y!, w: it.width, page })
      }
    }
    if (!bits.length) throw new Error('This PDF is a picture, with no text to read. Use the original from ERP.')
    const sheet = readSheet(bits)
    if (!sheet.courses.length) throw new Error('No courses found. Check that this is your ERP performance sheet.')
    return sheet
  } catch (e) {
    if ((e as Error).name === 'PasswordException') throw new Error('This PDF has a password. Save a copy without one and try again.')
    if ((e as Error).name === 'InvalidPDFException') throw new Error('This PDF is damaged. Download it again from ERP.')
    throw e
  } finally {
    void task.destroy()
  }
}
