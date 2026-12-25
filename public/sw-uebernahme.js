/*
 * Ablösung der bis R11 ausgelieferten App (Fremdprüfung V1).
 *
 * Jene Fassung erwartet, dass sich ein neuer Service Worker selbst aktiviert, und
 * lädt dann neu. Seither wartet die neue Fassung auf den nächsten Bildschirmwechsel
 * (src/lib/pwaUpdate.ts); darum bittet nur die neue App. Ohne diese Datei bliebe ein
 * offenes altes Fenster alt, bis alle Fenster geschlossen sind.
 *
 * Die erste wartende Fassung übernimmt deshalb sofort und hinterlässt einen Vermerk.
 * Steht er, wartet jede weitere Fassung wie vorgesehen.
 */
const VERMERK = 'kydon-wartende-fassung'

self.addEventListener('install', (event) => {
  if (!self.registration.active) return
  event.waitUntil(self.caches.has(VERMERK).then((da) => (da ? undefined : self.skipWaiting())))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.caches.open(VERMERK))
})
