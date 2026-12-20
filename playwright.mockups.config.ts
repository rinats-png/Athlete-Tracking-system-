import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

const PRUEF_PORT = Number(process.env.KYDON_PORT ?? 4173)
const PRUEF_DIST = process.env.KYDON_DIST ?? 'dist'

/**
 * Eigene Konfiguration für die Mockup-Aufnahmen.
 *
 * Bewusst getrennt von `playwright.config.ts`: die Aufnahmen sind keine
 * Prüfung. Sie liefen sonst in allen fünf Geräteprofilen mit und würden
 * jeden Testlauf um Minuten verlängern. Zwei Profile genügen — Telefon und
 * Schreibtisch —, weil die App dazwischen ihr Layout wechselt.
 */
const preinstalledChromium = '/opt/pw-browsers/chromium'
const launchOptions = existsSync(preinstalledChromium)
  ? { executablePath: preinstalledChromium }
  : {}

export default defineConfig({
  testDir: './mockups',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  timeout: 900_000,
  expect: { timeout: 20_000 },
  use: {
    baseURL: `http://127.0.0.1:${PRUEF_PORT}`,
    locale: 'de-DE',
    launchOptions,
  },
  projects: [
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
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
    },
  ],
  // Eigener Bau und Port wie in `playwright.config.ts` (KYDON_DIST, KYDON_PORT).
  webServer: process.env.KYDON_DIST
    ? {
        command: `npx vite preview --outDir ${PRUEF_DIST} --port ${PRUEF_PORT} --host 127.0.0.1 --strictPort`,
        url: `http://127.0.0.1:${PRUEF_PORT}`,
        reuseExistingServer: false,
        timeout: 180_000,
      }
    : {
        command: `npm run build && npm run preview -- --port ${PRUEF_PORT} --host 127.0.0.1`,
        url: `http://127.0.0.1:${PRUEF_PORT}`,
        reuseExistingServer: true,
        timeout: 180_000,
      },
})
