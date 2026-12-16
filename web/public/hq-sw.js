/*
 * Flamingo HQ alerts: the service worker behind "Turn on alerts on this
 * device" on /admin/hq/inbox. Registered with scope /admin/hq/, it only shows
 * pushes (lib/hqPush.ts) and opens the inbox when one is tapped. It caches
 * nothing and never touches a request.
 */

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let msg = {}
  try {
    msg = event.data ? event.data.json() : {}
  } catch {
    msg = { title: 'Flamingo HQ', body: event.data ? event.data.text() : '' }
  }
  const title = msg.title || 'Flamingo HQ'
  event.waitUntil(
    self.registration.showNotification(title, {
      body: msg.body || 'Something is waiting for you.',
      tag: msg.tag || undefined,
      icon: '/uploads/flamingo-city-favicon-180.png',
      badge: '/uploads/flamingo-city-favicon-48.png',
      data: { url: msg.url || '/admin/hq/inbox' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL((event.notification.data && event.notification.data.url) || '/admin/hq/inbox', self.location.origin)
  // Only ever this site's own pages.
  if (target.origin !== self.location.origin) return
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (new URL(client.url).pathname.startsWith('/admin/hq') && 'focus' in client) {
          return client.navigate(target.href).then((c) => (c || client).focus())
        }
      }
      return self.clients.openWindow(target.href)
    }),
  )
})
