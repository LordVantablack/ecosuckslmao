const MAX_PDF = 10 * 1024 * 1024
/**
 * Photos are redrawn smaller: quicker to open, less space, and it drops hidden
 * details such as where the photo was taken. PDFs are kept as they are.
 */
export async function prepare(f: File): Promise<{ name: string; blob: Blob }> {
  if (f.type === 'application/pdf') {
    if (f.size > MAX_PDF) throw new Error('That PDF is over 10 MB. Add a link to it instead.')
    return { name: f.name, blob: new Blob([f], { type: 'application/pdf' }) }
  }
  let img: ImageBitmap
  try { img = await createImageBitmap(f) } catch { throw new Error('That file isn’t a photo or PDF this browser can open.') }
  const k = Math.min(1, 1800 / Math.max(img.width, img.height))
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) })
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
  g.drawImage(img, 0, 0, c.width, c.height)
  img.close()
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.85))
  if (!blob) throw new Error('That photo couldn’t be saved. Try a screenshot of it.')
  return { name: f.name, blob }
}
