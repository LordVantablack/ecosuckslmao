/** Putting the app on the home screen. Chrome offers it through an event that comes early, so this is loaded with the app. */
type Offer = Event & { prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }> }
class Install {
  offer = $state.raw<Offer | null>(null)
  /** Already opened from the home screen. */
  readonly inside = matchMedia('(display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone
  /** iPhones and iPads can't be asked, only shown how. Recent iPads say they're Macs. */
  readonly apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  constructor() {
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this.offer = e as Offer })
    addEventListener('appinstalled', () => (this.offer = null))
  }
  async ask() {
    const offer = this.offer
    this.offer = null // it can only be used once
    return (await offer?.prompt())?.outcome === 'accepted'
  }
}
export const install = new Install()
