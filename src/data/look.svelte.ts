/** Light, dark, or whatever the phone is set to. Kept on this device only. index.html applies it before anything is drawn. */
export type Look = 'auto' | 'light' | 'dark'

const read = (): Look => {
  try { const v = localStorage.getItem('look'); return v === 'light' || v === 'dark' ? v : 'auto' } catch { return 'auto' }
}
let value = $state<Look>(read())

/** The colours around the app: scrollbars and fields, and the strip behind the phone's clock. */
function apply() {
  const root = document.documentElement
  // The build turns light-dark() into rules that follow tokens.css, so the attribute does the work. The style is for the opening, which is drawn first.
  if (value === 'auto') delete root.dataset.theme
  else root.dataset.theme = value
  root.style.colorScheme = value === 'auto' ? '' : value
  for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]')) {
    m.content = (value === 'auto' ? m.media.includes('dark') : value === 'dark') ? '#0f0f0f' : '#ffffff'
  }
}
apply()

export const look = {
  get value() { return value },
  set(v: Look) {
    value = v
    try { if (v === 'auto') localStorage.removeItem('look'); else localStorage.setItem('look', v) } catch { /* it lasts until the app closes */ }
    apply()
  },
}
