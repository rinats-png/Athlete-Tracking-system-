import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { beobachte, erwarteSauber, oeffne, ORIGIN, sammle, swAktiv } from './auslieferungHelfer'

/**
 * R12.19h: Prüfung unter Auslieferungsbedingungen — Grundlagen.
 *
 * Läuft nur mit `playwright.auslieferung.config.ts`: der Bau wird mit den
 * Kopfzeilen aus `_headers` ausgeliefert (scripts/auslieferungsServer.mjs).
 * Jeder CSP- oder Permissions-Policy-Verstoß lässt den Fall scheitern.
 *
 * Anlass: Lauf-, Hantel- und Sprunganalyse öffneten im Betrieb kein Video,
 * obwohl alle Prüffälle bestanden — vite preview liefert `_headers` nicht aus
 * (R12.16 T2-3).
 */

const headersDatei = readFileSync('public/_headers', 'utf8')
const kopf = (name: string) => headersDatei.match(new RegExp(`^\\s+${name}: (.+)$`, 'm'))?.[1].trim()

test.describe('Kopfzeilen kommen so an, wie _headers sie vorgibt', () => {
  test('Dokument, Rückfallpfad, Assets, Service Worker, Modell, WebAssembly', async ({ request }) => {
    const doc = await request.get('/')
    expect(doc.headers()['content-security-policy']).toBe(kopf('Content-Security-Policy'))
    expect(doc.headers()['permissions-policy']).toBe(kopf('Permissions-Policy'))
    expect(doc.headers()['cross-origin-opener-policy']).toBe('same-origin')
    expect(doc.headers()['x-frame-options']).toBe('DENY')
    // SPA-Rückfall: eine tiefe Route bekommt index.html mit denselben Kopfzeilen.
    const tief = await request.get('/plan/hantelweg')
    expect(tief.status()).toBe(200)
    expect(tief.headers()['content-type']).toContain('text/html')
    expect(tief.headers()['content-security-policy']).toBe(kopf('Content-Security-Policy'))
    const html = await doc.text()
    const asset = html.match(/\/assets\/[^"]+\.js/)?.[0]
    expect(asset, 'Einstiegsskript im Dokument').toBeTruthy()
    const a = await request.get(asset!)
    expect(a.headers()['cache-control']).toBe('public, max-age=31536000, immutable')
    expect(a.headers()['content-type']).toContain('javascript')
    expect((await request.get('/sw.js')).headers()['cache-control']).toBe('public, max-age=0, must-revalidate')
    const wasm = await request.get('/mediapipe/vision_wasm_internal.wasm')
    expect(wasm.status()).toBe(200)
    // Ohne application/wasm fiele die Bibliothek auf das langsamere Übersetzen ohne Strom zurück.
    expect(wasm.headers()['content-type']).toBe('application/wasm')
    // Fehlt eine Datei, antwortet die SPA-Regel mit index.html und 200 — deshalb Typ und Größe, nicht nur der Status.
    for (const m of ['lite', 'full']) {
      const r = await request.get(`/models/pose_landmarker_${m}.task`)
      expect(r.status()).toBe(200)
      expect(r.headers()['content-type'], `Modell ${m}`).not.toContain('text/html')
      expect((await r.body()).length, `Modell ${m}`).toBeGreaterThan(1_000_000)
    }
    const js = await request.get('/mediapipe/vision_wasm_internal.js')
    expect(js.headers()['content-type']).toContain('javascript')
    expect((await wasm.body()).length).toBeGreaterThan(1_000_000)
  })

  test('die Inhaltsrichtlinie greift wirklich: ein eingeschleustes Inline-Skript läuft nicht und wird gemeldet', async ({ page, context }) => {
    // Gegenprobe zur Messkette: ohne diesen Fall wüsste niemand, ob «kein Verstoß»
    // heißt, dass alles erlaubt ist — oder dass gar keine Richtlinie ankam.
    const p = await beobachte(context, page)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const lief = await page.evaluate(async () => {
      const w = window as unknown as { __inline?: boolean }
      const s = document.createElement('script')
      s.textContent = 'window.__inline = true'
      document.body.appendChild(s)
      await new Promise((r) => setTimeout(r, 200))
      return !!w.__inline
    })
    expect(lief).toBe(false)
    await sammle(page, p)
    expect(p.csp.join('\n')).toContain('script-src')
  })
})

/**
 * Jede Route ohne Platzhalter aus src/App.tsx, dazu einige mit Platzhalter. Neue
 * Bildschirme sind so ohne Zutun dabei.
 */
function routen(): string[] {
  const app = readFileSync('src/App.tsx', 'utf8')
  const pfade = [...app.matchAll(/path: '([^']*)'/g)].map((m) => m[1]).filter((p) => !p.includes(':') && p !== '*')
  const mitPlatzhalter = ['tests/standing_broad_jump', 'plan/uebungen/EX_STR_BAR_001_KNIEBEUGE', 'diagnostik/bereich/kraft']
  return [...new Set([...pfade, ...mitPlatzhalter])].map((p) => (p.startsWith('/') ? p : `/${p}`))
}

test('Start und Navigation durch alle Bildschirme ohne CSP- oder Permissions-Policy-Verstoß (Demo-Bestand)', async ({ page, context }) => {
  test.setTimeout(600_000)
  const p = await beobachte(context, page)
  await oeffne(page, { demo: true })
  const liste = routen()
  expect(liste.length).toBeGreaterThan(60)
  const ohneSeite: string[] = []
  for (const r of liste) {
    await page.goto(r, { waitUntil: 'domcontentloaded' })
    // Nachgeladene Teilpakete, Bilder und Schriften: erst wenn das Netz ruht, ist alles geladen.
    await page.waitForLoadState('networkidle').catch(() => {})
    if ((await page.locator('#root').innerText()).trim().length === 0) ohneSeite.push(r)
    await sammle(page, p)
    if (p.csp.length) break
  }
  expect(ohneSeite, 'Bildschirme ohne Inhalt').toEqual([])
  expect(p.fehler, 'Fehler der Seite').toEqual([])
  // Der Abgleich ist aus, die Anmeldung ein Stub: das Konto prüft die App trotzdem einmal
  // beim Dienst nach. Erlaubt ist nur das eigene Projekt — und auch das scheitert am Namensauflöser.
  await erwarteSauber(page, p, [/^\w+ https:\/\/bsbionvnsvqghaqijmpl\.supabase\.co\//])
})

test('Permissions-Policy: Kamera, Mikrofon, Standort und Bluetooth für die eigene Seite; Bewegungssensoren, Zahlung und USB gesperrt', async ({ page, context }) => {
  const p = await beobachte(context, page)
  await oeffne(page)
  const erlaubt = await page.evaluate(() => {
    const d = document as unknown as { featurePolicy?: { allowsFeature(f: string): boolean }; permissionsPolicy?: { allowsFeature(f: string): boolean } }
    const pol = d.permissionsPolicy ?? d.featurePolicy
    if (!pol) return null
    // null: dieser Browser kennt die Funktion nicht (z. B. Bluetooth im Chromium ohne Adapter).
    const bekannt = (pol as unknown as { features(): string[] }).features()
    const out: Record<string, boolean | null> = {}
    for (const f of ['camera', 'microphone', 'geolocation', 'bluetooth', 'screen-wake-lock', 'clipboard-write', 'fullscreen', 'accelerometer', 'gyroscope', 'payment', 'usb']) out[f] = bekannt.includes(f) ? pol.allowsFeature(f) : null
    return out
  })
  expect(erlaubt, 'der Browser kennt document.featurePolicy').not.toBeNull()
  // Gebraucht: Kamera (Zähler, Prüfmodus, Kalibrierung), Mikrofon (Schlagzähler), Standort (Lauf),
  // Bluetooth (Brustgurt), Wake Lock (Bildschirm bleibt an), Zwischenablage (Teilen-Texte).
  expect(erlaubt).toMatchObject({ camera: true, microphone: true, geolocation: true, 'screen-wake-lock': true, 'clipboard-write': true, fullscreen: true })
  // Bluetooth kennt nicht jeder Prüfbrowser; dann gilt die Kopfzeile selbst.
  if (erlaubt!.bluetooth === null) expect(kopf('Permissions-Policy')).toContain('bluetooth=(self)')
  else expect(erlaubt!.bluetooth).toBe(true)
  // Nicht gebraucht (kein DeviceMotion, kein PaymentRequest, kein WebUSB im Code): gesperrt.
  expect(erlaubt).toMatchObject({ accelerometer: false, gyroscope: false, payment: false, usb: false })
  // Ein Bildrahmen fremder Herkunft bekäme ohnehin nichts: Einbetten ist verboten (frame-ancestors, X-Frame-Options).
  await erwarteSauber(page, p, [/supabase\.co/])
})

test('Service Worker, Offline-Start und Messen ohne Netz (harte Regel 3)', async ({ page, context }) => {
  test.setTimeout(240_000)
  const p = await beobachte(context, page)
  await oeffne(page)
  await swAktiv(page)
  // Der Service Worker läuft mit derselben Richtlinie (Kopfzeilen von /sw.js).
  const reg = await page.evaluate(async () => {
    const r = await navigator.serviceWorker.getRegistration()
    return { scope: r?.scope, script: r?.active?.scriptURL }
  })
  expect(reg.scope).toBe(`${ORIGIN}/`)
  expect(reg.script).toBe(`${ORIGIN}/sw.js`)
  // Vorab-Zwischenspeicher gefüllt: Einstieg, alle Teilpakete.
  await expect.poll(() => page.evaluate(async () => {
    const namen = await caches.keys()
    let n = 0
    for (const name of namen.filter((x) => x.includes('precache'))) n += (await (await caches.open(name)).keys()).length
    return n
  }), { timeout: 60_000 }).toBeGreaterThan(50)

  await context.setOffline(true)
  try {
    const nav = page.waitForResponse((r) => r.request().isNavigationRequest())
    await page.reload({ waitUntil: 'domcontentloaded' })
    // Offline kommt das Dokument aus dem Vorab-Zwischenspeicher — mit den Kopfzeilen, die beim
    // Ablegen galten. Ohne sie liefe die App offline ohne Inhaltsrichtlinie und Permissions-Policy.
    const antwort = await nav
    expect(antwort.fromServiceWorker()).toBe(true)
    expect(antwort.headers()['content-security-policy']).toBe(kopf('Content-Security-Policy'))
    expect(antwort.headers()['permissions-policy']).toBe(kopf('Permissions-Policy'))
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 30_000 })
    // Ein vorher NIE geöffneter Bildschirm (nachgeladenes Teilpaket) offline.
    await page.goto('/tests/standing_broad_jump', { waitUntil: 'domcontentloaded' })
    const feld = page.getByLabel(/Sprungweite|Weite|Distanz/).first()
    await expect(feld).toBeVisible({ timeout: 30_000 })
    await feld.fill('2.31')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')
    await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.data.v1') ?? ''), { timeout: 15_000 }).toMatch(/2\.31/)
    // Auch nach dem Neuladen ohne Netz ist der Wert da (Rendering aus dem Vorab-Zwischenspeicher, Bestand vom Gerät).
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 30_000 })
  } finally {
    await context.setOffline(false)
  }
  // Offline-Fehlschläge zum eigenen Projekt sind erwartet; Verstöße nicht.
  await erwarteSauber(page, p, [/supabase\.co/])
})

test('Fehlende Assets: der SPA-Rückfall liefert index.html — wie im Betrieb, mit langer Cache-Dauer', async ({ request }) => {
  // Dokumentiert das Verhalten der Auslieferung (Befund in docs/r12/auslieferungspruefung.md):
  // ein nach einer neuen Fassung entferntes Teilpaket kommt als HTML zurück, nicht als 404.
  // Der Browser weist es als Modul ab (nosniff, text/html). Ändert sich das an _redirects,
  // muss dieser Fall nachgezogen werden.
  const r = await request.get('/assets/gibt-es-nicht-123.js')
  expect(r.status()).toBe(200)
  expect(r.headers()['content-type']).toContain('text/html')
  expect(r.headers()['cache-control']).toBe('public, max-age=31536000, immutable')
})
