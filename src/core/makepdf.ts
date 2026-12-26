/** A page that's one picture. Pixels are the picture's size; the page is `wide` points across. */
export interface PicturePage { jpeg: Uint8Array; width: number; height: number; wide: number }

/** Puts JPEGs into a PDF, one per page. The pictures go in as they are, so nothing is lost here. */
export function picturesToPdf(pages: PicturePage[]): Uint8Array {
  const parts: Uint8Array[] = [], at: number[] = []
  let size = 0
  const put = (x: string | Uint8Array) => { const b = typeof x === 'string' ? new TextEncoder().encode(x) : x; parts.push(b); size += b.length }
  const obj = (n: number, body: string) => { at[n] = size; put(`${n} 0 obj\n${body}\nendobj\n`) }
  put('%PDF-1.4\n')
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>')
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`)
  pages.forEach((p, i) => {
    const n = 3 + i * 3, w = p.wide.toFixed(2), h = ((p.wide * p.height) / p.width).toFixed(2)
    const draw = `q ${w} 0 0 ${h} 0 0 cm /P Do Q`
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Contents ${n + 1} 0 R /Resources << /XObject << /P ${n + 2} 0 R >> >> >>`)
    obj(n + 1, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`)
    at[n + 2] = size
    put(`${n + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`)
    put(p.jpeg)
    put('\nendstream\nendobj\n')
  })
  const start = size
  put(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map((a) => `${String(a).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${at.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`)
  const out = new Uint8Array(size)
  let i = 0
  for (const p of parts) { out.set(p, i); i += p.length }
  return out
}
