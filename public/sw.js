// Minimal service worker — lets browsers treat the site as an installable app.
// No caching here on purpose: prices & stock must always be fresh.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch {}
  const title = data.title || 'New order asheche!'
  const options = {
    body: data.body || 'Nutan order pawa geche',
    icon: '/admin-icon-192.png',
    badge: '/admin-icon-192.png',
    tag: data.tag || 'new-order',
    vibrate: [300, 150, 300, 150, 500],
    requireInteraction: true,
    data: { url: data.url || '/admin/orders' },
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = event.notification?.data?.url || '/admin/orders'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => client.url && new URL(client.url).pathname.startsWith('/admin'))
      if (existing) {
        existing.focus()
        return existing.navigate(target)
      }
      return self.clients.openWindow(target)
    })
  )
})
