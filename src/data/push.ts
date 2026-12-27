import type { CgDb } from './db'
import { call } from './remote'

/** What a notifications switch should show. `install`: on iPhone it only works from the Home Screen. */
export type PushState = 'unsupported' | 'install' | 'blocked' | 'off' | 'on'

const iphone = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true

export async function pushState(): Promise<PushState> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return iphone() && !installed() ? 'install' : 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  const reg = await navigator.serviceWorker.getRegistration()
  return Notification.permission === 'granted' && (await reg?.pushManager.getSubscription()) ? 'on' : 'off'
}

/** The server has to know your courses to notify you about them, so only call this once the student agrees. Must run from a tap. */
export async function turnOn(key: string, courses: string[], alerts: number[]): Promise<PushState> {
  if ((await Notification.requestPermission()) !== 'granted') return pushState()
  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  // One made with an older server key would never receive anything.
  if (sub && toText(sub.options.applicationServerKey) !== key) { await sub.unsubscribe(); sub = null }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  await call('PUT', 'push', { sub: sub.toJSON(), courses, alerts })
  return 'on'
}

/** Call when the app opens and when courses or alert times change. Browsers sometimes replace the address we send to. */
export async function refresh(db: CgDb, key: string, courses: string[], alerts: number[]): Promise<void> {
  if ((await pushState()) !== 'on') return
  // Sent only when something changed, or once a week. Every send rewrites the list, and the free plan limits writes.
  const at = (await (await navigator.serviceWorker.ready).pushManager.getSubscription())?.endpoint
  const now = JSON.stringify([key, at, courses, alerts])
  const last = (await db.settings.get('pushSent'))?.value as { what: string; at: number } | undefined
  if (last?.what === now && Date.now() - last.at < 7 * 86400000) return
  await turnOn(key, courses, alerts)
  await db.settings.put({ key: 'pushSent', value: { what: now, at: Date.now() } })
}

export async function turnOff(): Promise<void> {
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
  if (!sub) return
  await sub.unsubscribe()
  await call('DELETE', 'push', { endpoint: sub.endpoint })
}

const toText = (b: ArrayBuffer | null) => (b ? btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : '')
