import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

/** Kernprüfungen ohne die App: kein Bau, kein Server ausser dem eigenen auf 127.0.0.1. Der gewöhnliche Lauf nimmt sie nicht mit. */
const chromium = '/opt/pw-browsers/chromium'
export default defineConfig({
  testDir: '.',
  testMatch: /.*\.kern\.ts$/,
  reporter: 'list',
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', launchOptions: existsSync(chromium) ? { executablePath: chromium } : {} } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
})
