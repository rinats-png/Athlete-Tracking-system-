import { existsSync, readFileSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

/**
 * Prüfung unter Auslieferungsbedingungen (R12.19h).
 *
 *   scripts/auslieferungspruefung.sh            # baut und prüft (Prüfbau und Betriebsbau)
 *   KYDON_DIST=<Bau> npx playwright test -c playwright.auslieferung.config.ts --workers=1
 *
 * Anders als playwright.config.ts (vite preview) liefert hier
 * scripts/auslieferungsServer.mjs den Bau aus: mit den Kopfzeilen aus
 * `_headers` (CSP, Permissions-Policy, Cache) und den Regeln aus `_redirects`,
 * wie Netlify. Nur die Dateien `tests/auslieferung*.spec.ts`; die übrigen
 * Prüffälle laufen weiter gegen vite preview.
 *
 * Fremde Herkünfte sind im Browser gesperrt: `--host-resolver-rules` lässt
 * keinen Namen außer 127.0.0.1 auflösen, `--no-proxy-server` verhindert den
 * Umweg über einen Proxy. Das produktive Supabase-Projekt ist so unerreichbar,
 * ohne dass eine Abfangregel den HTTP-Zwischenspeicher abschaltet.
 */
const PORT = Number(process.env.KYDON_AUSLIEFERUNG_PORT ?? 4340)
const DIST = process.env.KYDON_DIST ?? 'dist'
const schalterDatei = `${DIST.replace(/\/+$/, '')}.env`
// Schalter des Baus übernehmen (scripts/pruefbau.sh bzw. scripts/auslieferungspruefung.sh legen sie ab).
if (!existsSync(schalterDatei)) throw new Error(`${schalterDatei} fehlt — bitte mit scripts/pruefbau.sh oder scripts/auslieferungspruefung.sh bauen`)
for (const zeile of readFileSync(schalterDatei, 'utf8').split('\n')) {
  const m = /^(VITE_[A-Z_]+)=(.*)$/.exec(zeile.trim())
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2]
}

const preinstalled = '/opt/pw-browsers/chromium'

export default defineConfig({
  testDir: './tests',
  testMatch: /auslieferung.*\.spec\.ts$/,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  outputDir: `test-results/auslieferung-${PORT}`,
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    serviceWorkers: 'allow',
    acceptDownloads: true,
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: false,
    launchOptions: {
      ...(existsSync(preinstalled) ? { executablePath: preinstalled } : {}),
      args: [
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
        '--no-proxy-server',
        // Künstliche Kamera und künstliches Mikrofon, Zustimmung ohne Dialog.
        // Ob die App sie bekommt, entscheidet trotzdem die Permissions-Policy.
        '--use-fake-device-for-media-stream',
        '--use-fake-ui-for-media-stream',
      ],
    },
  },
  projects: [{ name: 'auslieferung' }],
  webServer: {
    command: `node scripts/auslieferungsServer.mjs --dir ${DIST} --port ${PORT} --host 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}/index.html`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
})
