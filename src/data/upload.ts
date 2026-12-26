import { MAX_FILE, guess, pdfProblem, sketch, termsOf, type Details, type Resource } from '../core/resources'
import { picturesToPdf, type PicturePage } from '../core/makepdf'
import { loadTitles } from './catalog'
import { loadPdf } from './pdf'
import { RemoteError, fileUrl, type FileFacts } from './remote'

/** A PDF that's been checked and is ready to send. */
export interface Ready { name: string; bytes: Uint8Array; facts: FileFacts; guess: Partial<Details>; /** its size before shrinking, if it was shrunk */ was?: number; /** false for a scan, which search can't look inside */ readable: boolean }

const MAX_CHOSEN = 80 * 1024 * 1024
const MAX_PAGES = 400
/** Long side of a page picture. A4 at about 140 dots per inch: small print stays readable. */
const SIDE = 1650
const hex = async (b: Uint8Array) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource))].map((x) => x.toString(16).padStart(2, '0')).join('')

async function toJpeg(c: HTMLCanvasElement): Promise<Uint8Array> {
  const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.6))
  if (!b) throw new Error('This browser couldn’t process that file. Try it on a laptop.')
  return new Uint8Array(await b.arrayBuffer())
}
const canvas = (w: number, h: number) => {
  const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) })
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
  return { c, g }
}

interface Look { pages: number; text: string; /** shrunk copy, for a scan that had room to shrink */ small?: Uint8Array }
/**
 * Opens a PDF the way a reader would. Refuses ones that are locked, damaged, enormous, or carry scripts or other files,
 * and gives up on any that take too long, which is how a PDF built to jam a phone shows itself.
 */
async function look(bytes: Uint8Array, shrink: boolean, tell: (s: string) => void = () => {}): Promise<Look> {
  const pdfjs = await loadPdf()
  const task = pdfjs.getDocument({ data: bytes.slice(), verbosity: 0, maxImageSize: 60_000_000, enableXfa: false })
  let clock = 0, stuck: (e: Error) => void
  const giveUp = new Promise<never>((_, no) => (stuck = no))
  giveUp.catch(() => {})
  const alive = () => { clearTimeout(clock); clock = window.setTimeout(() => stuck(new Error('That PDF takes too long to open, so it can’t be shared.')), 20000) }
  const run = async (): Promise<Look> => {
    const doc = await task.promise
    if (doc.numPages > MAX_PAGES) throw new Error(`That’s over ${MAX_PAGES} pages. Share it as a link instead.`)
    const [files, scripts, action] = await Promise.all([doc.getAttachments(), doc.getJSActions(), doc.getOpenAction()])
    if (files && (files instanceof Map ? files.size : Object.keys(files).length)) throw new Error('That PDF has other files packed inside it, so it can’t be shared.')
    if (scripts || action?.get('action') === 'JavaScript') throw new Error('That PDF runs a script when it’s opened, so it can’t be shared. Print it to a new PDF and try that.')
    let text = ''
    for (let n = 1; n <= doc.numPages && text.length < 400_000; n++) {
      alive()
      const page = await doc.getPage(n)
      for (const it of (await page.getTextContent()).items) if ('str' in it) text += it.str + ' '
      page.cleanup()
    }
    const scan = text.replace(/\s/g, '').length < 60 * doc.numPages
    if (!shrink || !scan || bytes.length < 1e6 || bytes.length / doc.numPages < 250_000) return { pages: doc.numPages, text }
    const out: PicturePage[] = []
    for (let n = 1; n <= doc.numPages; n++) {
      alive()
      tell(`Shrinking page ${n} of ${doc.numPages}`)
      const page = await doc.getPage(n)
      const size = page.getViewport({ scale: 1 })
      const { c, g } = canvas((size.width * SIDE) / Math.max(size.width, size.height), (size.height * SIDE) / Math.max(size.width, size.height))
      await page.render({ canvas: c, canvasContext: g, viewport: page.getViewport({ scale: c.width / size.width }) }).promise
      out.push({ jpeg: await toJpeg(c), width: c.width, height: c.height, wide: size.width })
      c.width = c.height = 0 // phones run out of memory otherwise
      page.cleanup()
    }
    const small = picturesToPdf(out)
    return { pages: doc.numPages, text, ...(small.length < bytes.length * 0.75 ? { small } : {}) }
  }
  alive()
  try { return await Promise.race([run(), giveUp]) } catch (e) {
    if ((e as Error).name === 'PasswordException') throw new Error('This PDF has a password. Save a copy without one and try again.')
    if ((e as Error).name === 'InvalidPDFException') throw new Error('That PDF is damaged. Download it again and retry.')
    throw e
  } finally { clearTimeout(clock); void task.destroy() }
}

/** Photos of a paper become one PDF, a page each. Redrawing them also drops where they were taken. */
async function photos(files: File[], tell: (s: string) => void): Promise<Uint8Array> {
  const pages: PicturePage[] = []
  for (const [i, f] of files.entries()) {
    tell(`Adding photo ${i + 1} of ${files.length}`)
    let img: ImageBitmap
    try { img = await createImageBitmap(f) } catch { throw new Error(`${f.name} isn’t a photo this browser can open.`) }
    const k = Math.min(1, SIDE / Math.max(img.width, img.height))
    const { c, g } = canvas(img.width * k, img.height * k)
    g.drawImage(img, 0, 0, c.width, c.height)
    img.close()
    pages.push({ jpeg: await toJpeg(c), width: c.width, height: c.height, wide: c.width > c.height ? 842 : 595 })
    c.width = c.height = 0
  }
  return picturesToPdf(pages)
}

async function ready(name: string, bytes: Uint8Array, from: string, tell: (s: string) => void): Promise<Ready> {
  tell('Checking it')
  const early = pdfProblem(bytes.length > MAX_FILE ? new Uint8Array([...bytes.subarray(0, 5), ...bytes.subarray(-65557)]) : bytes)
  if (early) throw new Error(early)
  const l = await look(bytes, true, tell)
  const sent = l.small ?? bytes
  const wrong = pdfProblem(sent)
  if (wrong) throw new Error(wrong)
  const names = await loadTitles().catch(() => null)
  const known = (k: string) => !names || names.has(k)
  return {
    name, bytes: sent, readable: l.text.trim().length > 200, ...(l.small ? { was: bytes.length } : {}),
    // The first page says it best, and what someone named the file wins over that.
    guess: { ...guess(l.text.slice(0, 1500), new Date(), known), ...guess(name, new Date(), known) },
    facts: { sha: await hex(sent), from, size: sent.length, pages: l.pages, terms: termsOf(l.text), sketch: sketch(l.text) },
  }
}

export type Picked = { name: string; ready: Ready } | { name: string; error: string }
/** Each PDF is its own upload. All the photos chosen together are one. */
export async function prepareAll(files: File[], tell: (s: string) => void): Promise<Picked[]> {
  const out: Picked[] = []
  const pics = files.filter((f) => f.type.startsWith('image/'))
  const jobs = [...files.filter((f) => !pics.includes(f)).map((f) => [f]), ...(pics.length ? [pics] : [])]
  for (const job of jobs) {
    const name = job.length > 1 ? `${job.length} photos` : job[0]!.name
    const say = (s: string) => tell(jobs.length > 1 ? `${name}: ${s.toLowerCase()}` : s)
    try {
      if (job.reduce((n, f) => n + f.size, 0) > MAX_CHOSEN * (pics === job ? 3 : 1)) throw new Error('That’s too big. Share it as a link instead.')
      const start = pics === job ? '' : await job[0]!.slice(0, 5).text()
      if (start.startsWith('PK\x03\x04') && /\.zip$/i.test(name)) throw new Error('Zip files can’t be shared. Unzip it and choose the PDFs, or paste a link to the folder.')
      if (pics !== job && !start.startsWith('%PDF-')) throw new Error('Only PDFs and photos can be uploaded. Save it as a PDF first.')
      if (pics !== job) { const b = new Uint8Array(await job[0]!.arrayBuffer()); out.push({ name, ready: await ready(name, b, await hex(b), say) }); continue }
      const from = await hex(new TextEncoder().encode((await Promise.all(job.map(async (f) => hex(new Uint8Array(await f.arrayBuffer()))))).join()))
      out.push({ name, ready: await ready(name, await photos(job, say), from, say) })
    } catch (e) { out.push({ name, error: (e as Error).message }) }
  }
  return out
}

/** Runs the same checks on someone else's upload, in case they got round them. For whoever is dealing with a report. */
export async function recheck(r: Resource): Promise<string> {
  let res: Response
  try { res = await fetch(fileUrl(r)) } catch { throw new RemoteError(0, 'You’re offline. Try again when you’re connected.') }
  if (!res.ok) throw new Error('That file couldn’t be opened.')
  const { pages, text } = await look(new Uint8Array(await res.arrayBuffer()), false)
  return `${pages} ${pages === 1 ? 'page' : 'pages'}, no scripts or hidden files${text.trim().length > 200 ? '' : '. It’s a scan, so read it to check what it is'}.`
}
