const cache = 'ohasu-company-v1'
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cache).then(store => store.addAll(['/manifest.webmanifest', '/logo.webp'])))
})
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (url.origin === location.origin && ['/manifest.webmanifest', '/logo.webp'].includes(url.pathname)) {
    event.respondWith(caches.open(cache).then(async store => (await store.match(event.request)) || fetch(event.request)))
  }
})
self.addEventListener('push', event => {
  event.waitUntil(self.registration.showNotification('오늘 하루도 수고하셨습니다', { body: event.data?.text() }))
})
self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil(self.clients.openWindow('/'))
})