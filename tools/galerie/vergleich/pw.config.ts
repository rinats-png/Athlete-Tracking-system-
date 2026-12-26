/**
 * Lauf für die Vergleichsaufnahmen und den Selbsttest der Layout-Helfer.
 * Baut nichts: mit `KYDON_DIST` wird ein fertiger Bau ausgeliefert.
 */
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from '@playwright/test'

const wurzel = fileURLToPath(new URL('../../..', import.meta.url))
const chromium = '/opt/pw-browsers/chromium'
const port = Number(process.env.KYDON_PORT ?? 4763)
const dist = process.env.KYDON_DIST

export default defineConfig({
  testDir: wurzel,
  testMatch: ['tools/galerie/vergleich/*.aufnahme.ts', 'tests/layoutPruefung.spec.ts'],
  outputDir: process.env.PW_AUS ?? '/tmp/kydon-vergleich-pw',
  reporter: 'list',
  use: { baseURL: `http://127.0.0.1:${port}`, trace: 'off', launchOptions: existsSync(chromium) ? { executablePath: chromium } : {} },
  webServer: dist
    ? { command: `npx vite preview --outDir "${dist}" --port ${port} --strictPort --host 127.0.0.1`, cwd: wurzel, url: `http://127.0.0.1:${port}`, reuseExistingServer: false }
    : undefined,
})
