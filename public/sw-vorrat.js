/*
 * Was der Service Worker nie in den Vorrat nimmt: eine HTML-Seite an der Stelle einer anderen Datei.
 *
 * Fehlt auf dem Server ein Teil der neuen Fassung (zwei Auslieferungen kurz nacheinander), oder schiebt
 * ein WLAN seine Anmeldeseite dazwischen, kommt HTML mit Status 200. Workbox prüft den Inhalt nicht: Es
 * lag dann unter dem Namen des Startpakets, und die App blieb leer, auch nachdem die Datei wieder da war.
 *
 * Jetzt gilt es als fehlend. Die Einrichtung scheitert, die bisherige Fassung läuft weiter, und beim
 * nächsten Anlass wird neu geholt. Muss vor Workbox laufen (`importScripts` in vite.config.ts).
 */
const HTML = /text\/html/i
const pfadVon = (anfrage) => new URL(typeof anfrage === 'string' ? anfrage : anfrage.url ?? String(anfrage), self.location.href).pathname
const istTeil = (pfad) => pfad.startsWith('/assets/') || /\.(js|css|svg|png|webp|woff2|webmanifest)$/.test(pfad)
const istFalsch = (anfrage, antwort) => istTeil(pfadVon(anfrage)) && HTML.test(antwort.headers.get('content-type') ?? '')
/** Auch «gibt es nicht»: Die Datei kann inzwischen da sein. */
const istSchlecht = (anfrage, antwort) => istFalsch(anfrage, antwort) || (!antwort.ok && antwort.type !== 'opaqueredirect' && istTeil(pfadVon(anfrage)))

const holen = self.fetch.bind(self)
self.fetch = async (anfrage, optionen) => {
  const antwort = await holen(anfrage, optionen)
  if (new URL(antwort.url || self.location.href).origin !== self.location.origin || !istSchlecht(anfrage, antwort)) return antwort
  // Unter /assets/ ist jede Antwort ein Jahr haltbar, auch ein 404: Die schlechte steckt womöglich im Zwischenspeicher des Browsers.
  const neu = await holen(anfrage, { ...optionen, cache: 'reload' })
  return istFalsch(anfrage, neu) ? new Response(null, { status: 404, statusText: 'Startseite statt Datei' }) : neu
}

/** Was eine frühere Fassung schon falsch abgelegt hat, gilt als nicht vorhanden und wird durch die richtige Datei ersetzt. */
const finden = self.caches.match.bind(self.caches)
self.caches.match = async (anfrage, optionen) => {
  const antwort = await finden(anfrage, optionen)
  if (!antwort || !istFalsch(anfrage, antwort)) return antwort
  const neu = await self.fetch(pfadVon(anfrage)).catch(() => null)
  if (!neu?.ok) return undefined
  if (optionen?.cacheName) await self.caches.open(optionen.cacheName).then((vorrat) => vorrat.put(anfrage, neu.clone())).catch(() => {})
  return neu
}

/** Liegt so etwas im Vorrat, kann die laufende Fassung leer sein und bäte nie um die Übernahme: dann ohne zu warten. */
async function vorratIstFalsch() {
  for (const name of await self.caches.keys()) {
    if (!name.includes('precache')) continue
    const vorrat = await self.caches.open(name)
    for (const anfrage of await vorrat.keys()) {
      const antwort = await vorrat.match(anfrage)
      if (antwort && istFalsch(anfrage, antwort)) return true
    }
  }
  return false
}
self.addEventListener('install', (event) => {
  if (self.registration.active) event.waitUntil(vorratIstFalsch().then((falsch) => (falsch ? self.skipWaiting() : undefined)))
})
