const scope = self.registration.scope
const cache = 'ohasu-company-v2:' + scope
const assets = ['manifest.webmanifest', './logo.webp'].map(path => new URL(path, scope).href)
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cache).then(store => store.addAll(assets)))
})
self.addEventListener('fetch', event => {
  if (event.request.method === 'GET' && assets.includes(event.request.url)) {
    event.respondWith(caches.open(cache).then(async store => (await store.match(event.request)) || fetch(event.request)))
  }
})
self.addEventListener('push', event => {
  event.waitUntil(self.registration.showNotification('오늘 하루도 수고하셨습니다', { body: event.data?.text() }))
})
self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil(self.clients.openWindow(scope))
})