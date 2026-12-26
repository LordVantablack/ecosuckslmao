// Loaded by the service worker. Shows notifications while the app is closed.
self.addEventListener('push', (event) => {
  let n
  try { n = event.data.json() } catch { n = { title: 'ecosuckslmao', body: 'Something changed in your evals.' } }
  // iPhones turn notifications off for sites that receive one and show nothing.
  event.waitUntil(self.registration.showNotification(n.title, { body: n.body, tag: n.tag, renotify: !!n.tag, icon: 'icon-192.png', data: { url: n.url || '/' } }))
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data.url, self.location.origin).href
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window' })
    if (!open) return self.clients.openWindow(url)
    await open.focus()
    open.postMessage({ type: 'open', url })
  })())
})
