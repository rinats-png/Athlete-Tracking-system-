import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

/**
 * Prüfungen gegen einen ECHTEN lokalen Supabase-Stack (docs/sprint/ABGLEICH-REAL.md).
 *
 * Eigene Konfiguration mit eigener Endung (`*.real.ts`): der gewöhnliche Prüflauf
 * nimmt diese Fälle nicht mit, denn ohne Stack gibt es nichts zu prüfen.
 *
 * Ein Arbeiter, ein Browserprozess. Der Browser löst keinen Namen auf ausser
 * 127.0.0.1: selbst eine übersehene Adresse käme nicht nach draussen.
 */
const chromium = '/opt/pw-browsers/chromium'

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.real\.ts$/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // Grosszügig: je Fall mehrere Geräte und echte Anmeldungen, oft auf einem ausgelasteten Rechner.
  timeout: 480_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  outputDir: process.env.REAL_OUT ? `${process.env.REAL_OUT}/playwright` : undefined,
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 412, height: 915 },
    // Ein Knopf, den es nicht gibt, soll nicht erst nach acht Minuten auffallen.
    actionTimeout: 60_000,
    launchOptions: {
      ...(existsSync(chromium) ? { executablePath: chromium } : {}),
      args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', '--no-proxy-server'],
    },
  },
})
