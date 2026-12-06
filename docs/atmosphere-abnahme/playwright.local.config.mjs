import { defineConfig, devices } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const port = Number(process.env.KYDON_QA_PORT ?? 4479)
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Ungültiger lokaler Prüfport')
const baseURL = `http://127.0.0.1:${port}`
const repo = fileURLToPath(new URL('../..', import.meta.url))

export default defineConfig({
  testDir: '../../tests',
  outputDir: process.env.KYDON_QA_RESULTS ?? '/tmp/kydon-atmosphere-review',
  timeout: 45_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  workers: 2,
  use: {
    baseURL, locale: 'de-DE', reducedMotion: 'reduce', serviceWorkers: 'allow', trace: 'off',
  },
  projects: [{
    name: 'chromium-phone',
    use: {
      ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true,
      launchOptions: {
        proxy: { server: 'http://127.0.0.1:1', bypass: '127.0.0.1,localhost' },
        ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
      },
    },
  }],
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`,
    cwd: repo,
    url: baseURL,
    reuseExistingServer: false,
  },
})
