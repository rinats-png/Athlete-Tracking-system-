/**
 * Aktualisierung der installierten App.
 *
 * Ohne diese Datei erreicht ein neuer Build zurückkehrende Nutzer nicht:
 * die von `vite-plugin-pwa` angebotene Registrierung ruft einmal beim Laden
 * `register()` auf und fragt danach nie wieder nach einer neuen Fassung. Der
 * Browser prüft von sich aus nur unzuverlässig — gemessen blieb ein
 * Besucher auch nach drei Reloads auf dem alten Stand, und erst ein
 * ausdrückliches `update()` löste die Installation aus.
 *
 * Für eine App, die offline funktionieren soll, ist das keine Kleinigkeit:
 * der Service Worker liefert die alte Fassung aus dem Cache, und der Nutzer
 * sieht nach einem Deploy weiterhin die Version von gestern, ohne dass ihm
 * irgendetwas auffällt.
 *
 * Drei Anlässe, an denen geprüft wird:
 *   - beim Start
 *   - wenn die Seite wieder in den Vordergrund kommt (eine installierte PWA
 *     wird selten neu geladen, aber häufig wieder geöffnet)
 *   - stündlich, solange sie offen bleibt
 */

/** Abstand der Hintergrundprüfung. Eine Stunde ist selten genug, um nicht zu
 *  stören, und häufig genug, damit eine Korrektur am selben Tag ankommt. */
const CHECK_INTERVAL_MS = 60 * 60 * 1000

/**
 * WANN DIE NEUE FASSUNG ÜBERNOMMEN WIRD (R11.6).
 *
 * Bis R11 lief `autoUpdate`: sobald die neue Fassung bereit war, lud die
 * Seite SOFORT neu — auch mitten in einer Eingabe. Ausgelöst wurde das
 * typischerweise durch die Rückkehr zur App (Prüfung bei `visibilitychange`),
 * also genau dann, wenn jemand zwischen zwei Sätzen kurz die Musik-App
 * offen hatte. Ein halb eingetragenes Testergebnis oder der Satz-Log der
 * laufenden Einheit war danach weg.
 *
 * Jetzt wartet die neue Fassung (`prompt`) und wird beim NÄCHSTEN
 * BILDSCHIRMWECHSEL übernommen. Ein Bildschirmwechsel verwirft den
 * Arbeitsstand des alten Bildschirms ohnehin — ein Neuladen in diesem
 * Moment kostet nichts, was nicht gespeichert ist. Kein Hinweis, kein Knopf:
 * der Nutzer merkt nur, dass er auf dem neuesten Stand ist.
 *
 * MEHRERE FENSTER. Eine Fassung gilt für alle Fenster zugleich. Übernimmt sie
 * eines, lädt nur dieses neu; die anderen merken sich den Wechsel und laden
 * bei ihrem eigenen nächsten Bildschirmwechsel, nie mitten in einer Eingabe.
 */
let registration: ServiceWorkerRegistration | null = null
/** Wann dieses Fenster um die Übernahme gebeten hat. */
let requestedAt = -Infinity
/** Der Browser schiebt die Übernahme auf, solange der alte Worker noch arbeitet, auch
 *  minutenlang. Kommt sie später als hier, tippt womöglich schon wieder jemand. */
const RELOAD_WINDOW_MS = 3000
/** Übernommen, aber nicht in diesem Augenblick bestellt: hier läuft noch der alte Code. */
let outdated = false

export const isWindowOutdated = () => outdated

/** Die bereitliegende Fassung. Ohne steuernden Worker (erster Besuch) gibt es nichts zu ersetzen. */
const waiting = () => (navigator.serviceWorker?.controller ? (registration?.waiting ?? null) : null)

/** Eine bereitliegende Fassung übernehmen. Ohne bereitliegende Fassung: nichts. */
export function applyPendingUpdate(): boolean {
  if (outdated) {
    window.location.reload()
    return true
  }
  const next = typeof navigator === 'undefined' ? null : waiting()
  if (!next) return false
  requestedAt = performance.now()
  next.postMessage({ type: 'SKIP_WAITING' })
  return true
}

/** So lange wartet {@link updateNow} auf das Laden der neuen Fassung und danach auf ihre Übernahme. */
const INSTALL_WAIT_MS = 30_000

/** Ausdrücklich gewünscht: nach einer neuen Fassung fragen, sie abwarten und neu laden. */
export async function updateNow(): Promise<void> {
  try {
    await registration?.update()
    const next = registration?.installing
    if (next?.state === 'installing') {
      await new Promise<void>((done) => {
        next.addEventListener('statechange', () => done())
        window.setTimeout(done, INSTALL_WAIT_MS)
      })
    }
  } catch {
    /* Ohne Netz: neu laden zeigt die bisherige Fassung, verloren geht nichts. */
  }
  if (!applyPendingUpdate()) window.location.reload()
  // Schiebt der Browser die Übernahme auf, lädt sonst niemand neu.
  else window.setTimeout(() => window.location.reload(), RELOAD_WINDOW_MS)
}

export function setupPwaUpdates() {
  // In der Entwicklung und ohne Service Worker gibt es nichts zu registrieren —
  // dann still zurückkehren statt zu werfen.
  if (!import.meta.env.PROD || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return

  let controlled = navigator.serviceWorker.controller != null
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Beim ersten Besuch übernimmt der Worker eine Seite, die schon aktuell ist.
    if (!controlled) controlled = true
    else if (performance.now() - requestedAt < RELOAD_WINDOW_MS) window.location.reload()
    else outdated = true
  })

  const check = () => {
    // Ein Update-Abruf ohne Netz erzeugt nur einen Fehler im Protokoll.
    if (navigator.onLine === false) return
    void registration?.update().catch(() => {
      /* Netzfehler sind hier folgenlos: beim nächsten Anlass erneut. */
    })
  }

  // Das Registrieren selbst fragt schon nach einer neuen Fassung.
  void navigator.serviceWorker.register('/sw.js', { scope: '/' }).then(
    (r) => {
      registration = r
      window.setInterval(check, CHECK_INTERVAL_MS)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
      window.addEventListener('online', check)
    },
    () => {
      /* Ohne Service Worker läuft die App weiter, nur nicht ohne Netz. */
    },
  )
}
