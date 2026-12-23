/*
 * Push-Nachrichten im Service Worker.
 *
 * Die Nachricht kommt verschlüsselt vom Push-Dienst des Browsers und wird
 * hier nur angezeigt. Ein Tipp darauf öffnet die App an der mitgeschickten
 * Stelle — oder holt ein schon offenes Fenster nach vorn.
 */
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  const title = typeof data.title === 'string' && data.title ? data.title : 'KYDON'
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof data.body === 'string' ? data.body : '',
      tag: typeof data.tag === 'string' ? data.tag : 'kydon',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      // Nur ein Pfad der eigenen Seite. «//fremd.example» beginnt auch mit
      // «/», ist aber eine Adresse auf einem fremden Rechner.
      data: { url: typeof data.url === 'string' && /^\/(?![\/\\])/.test(data.url) ? data.url : '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if ('focus' in client) {
          client.navigate(url).catch(() => undefined)
          return client.focus()
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})
