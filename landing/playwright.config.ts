import { defineConfig, devices } from '@playwright/test'
import { existsSync } from 'node:fs'

/**
 * Prüfungen gegen den gebauten Produktionsstand (landing/dist), nicht gegen den
 * Entwicklungsserver. `npm test` baut zuerst neu.
 *
 * Chromium: vorinstalliert unter /opt/pw-browsers. Über KYDON_CHROMIUM lässt sich
 * ein anderer Pfad angeben. Firefox und WebKit kommen aus `npx playwright install`.
 */
const chromium = process.env.KYDON_CHROMIUM || '/opt/pw-browsers/chromium'
const PORT = Number(process.env.KYDON_PREVIEW_PORT || 4300)

export default defineConfig({
  testDir: './tests',
  testMatch: /.*\.spec\.ts/,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60_000,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}/`,
    trace: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: existsSync(chromium) ? { executablePath: chromium, args: ['--no-sandbox'] } : {},
      },
    },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
