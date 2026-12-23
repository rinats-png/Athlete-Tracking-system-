import { existsSync, readFileSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

/**
 * In manchen Umgebungen liegt Chromium bereits vorinstalliert an fester
 * Stelle und `playwright install` ist gesperrt. Ist der Pfad vorhanden, wird
 * er benutzt; sonst gelten die von Playwright verwalteten Browser.
 */
const preinstalledChromium = '/opt/pw-browsers/chromium'
const launchOptions = existsSync(preinstalledChromium)
  ? { executablePath: preinstalledChromium }
  : {}

/**
 * Prüfbau in einem eigenen Verzeichnis und auf eigenem Port (R12.0).
 *
 * Mehrere Prüfläufe (Teilagenten, Worktrees) dürfen sich nicht denselben
 * Port oder dasselbe `dist` teilen: sonst prüft ein Lauf den Bau eines
 * anderen. Mit `KYDON_DIST` (fertig gebaut über `scripts/pruefbau.sh`) und
 * `KYDON_PORT` wird genau dieses Verzeichnis ausgeliefert — ohne neuen Bau,
 * mit festem Port (`--strictPort`) und ohne einen fremden Server
 * wiederzuverwenden. Ohne die Variablen gilt der bisherige Ablauf.
 */
export const PRUEF_PORT = Number(process.env.KYDON_PORT ?? 4173)
export const PRUEF_DIST = process.env.KYDON_DIST ?? 'dist'
const eigenerBau = !!process.env.KYDON_DIST
/**
 * Schalter des geprüften Baus übernehmen (`scripts/pruefbau.sh` legt `<KYDON_DIST>.env` ab).
 * Prüffälle, die nach `VITE_TRAINING_PLAN` u. a. fragen, sehen so denselben Stand wie der
 * Bau. Fehlt die Datei, bricht der Lauf ab — ein Bau ohne bekannte Schalter wird nicht geprüft.
 * Ausdrücklich gesetzte Umgebungsvariablen haben Vorrang.
 */
if (eigenerBau) {
  const datei = `${PRUEF_DIST.replace(/\/+$/, '')}.env`
  if (!existsSync(datei)) throw new Error(`${datei} fehlt — bitte mit scripts/pruefbau.sh bauen`)
  for (const zeile of readFileSync(datei, 'utf8').split('\n')) {
    const m = /^(VITE_[A-Z_]+)=(.*)$/.exec(zeile.trim())
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2]
  }
}
/**
 * `KYDON_NO_SERVER=1`: kein Webserver, kein Bau. Nur für Prüffälle, die keine
 * Seite öffnen (reine Fachlogik) — so bremsen sie parallele Arbeit nicht aus.
 * Ein Prüffall mit Seite scheitert dann sichtbar an der Verbindung.
 */
const ohneServer = process.env.KYDON_NO_SERVER === '1'
/**
 * Ohne Server zeigt die Adresse auf Port 9 («discard»). Chromium lehnt ihn als
 * gesperrten Port ab (`net::ERR_UNSAFE_PORT`), ein Seiten-Prüffall scheitert also
 * sofort und sichtbar. Sonst prüfte er still gegen einen fremden Server, der zufällig
 * auf 4173 läuft (R12.10).
 */
const pruefAdresse = ohneServer ? 'http://127.0.0.1:9' : `http://127.0.0.1:${PRUEF_PORT}`

/**
 * End-to-End-Konfiguration.
 *
 * Getestet wird gegen den Produktionsbuild, nicht gegen den Dev-Server: nur
 * dort greifen Code-Splitting, Service Worker und die tatsächlich
 * ausgelieferten Assets. Ein Fehler, der nur im Build auftritt, wäre sonst
 * unsichtbar.
 */
export default defineConfig({
  testDir: './tests',
  // Prüfung unter Auslieferungsbedingungen (R12.19h): braucht den Server mit _headers,
  // eigene Konfiguration playwright.auslieferung.config.ts.
  testIgnore: /auslieferung.*\.spec\.ts$/,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: pruefAdresse,
    locale: 'de-DE',
    trace: 'on-first-retry',
    launchOptions,
  },
  projects: [
    /**
     * Geräteprofile.
     *
     * Bewusst zwei Telefonprofile:
     *
     * `phone` benutzt eine Telefongrösse mit Touch, aber ohne Chromiums
     * Mobil-Emulation. Dort stimmen Layout- und sichtbarer Viewport überein —
     * die richtige Grundlage für Abläufe und Trefferflächen, weil Klicks
     * sonst an einem Emulationsartefakt scheitern statt an einem Fehler.
     *
     * `phone-split-viewport` benutzt das volle Pixel-7-Profil, in dem beide
     * Viewports um mehrere hundert Pixel auseinanderfallen. Genau dort
     * rutschte die Navigationsleiste unter den Bildschirmrand, deshalb läuft
     * die Navigationsprüfung ausdrücklich auch dagegen.
     */
    {
      name: 'phone',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 412, height: 915 },
        deviceScaleFactor: 2,
        hasTouch: true,
        isMobile: false,
      },
    },
    {
      name: 'phone-split-viewport',
      testMatch: /navigation\.spec\.ts/,
      use: { ...devices['Pixel 7'] },
    },
    {
      name: 'phone-landscape',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 915, height: 412 },
        deviceScaleFactor: 2,
        hasTouch: true,
        isMobile: false,
      },
    },
    {
      name: 'tablet',
      use: { ...devices['Desktop Chrome'], viewport: { width: 820, height: 1180 }, hasTouch: true },
    },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    /**
     * Firefox und WebKit für die Abnahme (O6). In der Cloud-Umgebung nicht installiert;
     * sie laufen über `.github/workflows/browser-abnahme.yml`. Telefongrösse wie bei `phone`.
     * Der feste Chromium-Pfad darf hier nicht greifen. Nur mit `KYDON_ALLE_BROWSER=1`,
     * sonst scheiterte `npm test` überall, wo die beiden Browser fehlen.
     */
    ...(process.env.KYDON_ALLE_BROWSER === '1' ? (['firefox', 'webkit'] as const) : []).map((name) => ({
      name,
      use: {
        ...devices[name === 'firefox' ? 'Desktop Firefox' : 'Desktop Safari'],
        viewport: { width: 412, height: 915 },
        hasTouch: true,
        launchOptions: {},
        // Klärung: in WebKit erreicht `page.route` womöglich nichts, was eine vom Service Worker gesteuerte Seite abruft.
        ...(process.env.KYDON_OHNE_SW === '1' ? { serviceWorkers: 'block' as const } : {}),
      },
    })),
  ],
  webServer: ohneServer
    ? undefined
    : eigenerBau
    ? {
        command: `npx vite preview --outDir ${PRUEF_DIST} --port ${PRUEF_PORT} --host 127.0.0.1 --strictPort`,
        url: `http://127.0.0.1:${PRUEF_PORT}`,
        reuseExistingServer: false,
        timeout: 180_000,
      }
    : {
        command: `npm run build && npm run preview -- --port ${PRUEF_PORT} --host 127.0.0.1`,
        url: `http://127.0.0.1:${PRUEF_PORT}`,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      },
})
