import { expect, test, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { openDemo, stubAuth, stubSession } from '../tests/helpers'

/**
 * R6, Paket L: Einstieg mit Landschaftsfoto und Druck immer hell
 * (docs/redesign.md R6 Punkte 1, 4 und 8). Aufnahmen, keine Prüfung.
 *
 *   SHOTS=design/redesign/r6/l npx playwright test -c playwright.mockups.config.ts mockups/redesign-r6-l.spec.ts --project=phone
 *
 * Einstieg je Hell und Dunkel bei 390 × 844 CSS-Pixeln. Druck: Bericht,
 * Einseiter und Testtag-Blatt als PDF (`page.pdf`, A4) aus beiden
 * App-Modi; ist `pdftoppm` vorhanden, wird Seite 1 zusätzlich als PNG
 * abgelegt, damit der helle Druck aus dem Dunkelmodus sichtbar belegt ist.
 */
const OUT = process.env.SHOTS ?? 'mockups-r6-l'

const ACCOUNT = {
  name: 'Prueflauf',
  email: 'pruef@baseline.test',
  role: 'athlete',
  planId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  dpaAcceptedAt: null,
  dpaVersion: null,
}

async function shot(page: Page, name: string, theme: string) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${OUT}/${theme}-${name}.png`, scale: 'css' })
}

async function gate(page: Page, theme: 'light' | 'dark', opts: { account?: boolean; intro?: boolean } = {}) {
  await page.context().route('**/*.supabase.co/**', (route) => route.abort())
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.evaluate(
    ({ theme, opts, account, session }) => {
      localStorage.clear()
      localStorage.setItem('kydon.theme', theme)
      localStorage.setItem('kydon.locale', 'de')
      localStorage.setItem('kydon.intro', opts.intro ? 'on' : 'off')
      localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }))
      if (opts.account) {
        localStorage.setItem('kydon.account.v1', JSON.stringify(account))
        localStorage.setItem('kydon.auth', JSON.stringify(session))
        localStorage.setItem('kydon.sync.enabled', 'off')
      }
    },
    { theme, opts, account: ACCOUNT, session: stubSession() },
  )
  await page.reload({ waitUntil: 'domcontentloaded' })
}

for (const theme of ['light', 'dark'] as const) {
  test(`R6 L Einstieg ${theme}`, async ({ page }) => {
    page.setDefaultTimeout(20_000)
    mkdirSync(OUT, { recursive: true })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await gate(page, theme)
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await page.locator('[data-state="formed"]').waitFor()
    await shot(page, '01-anmeldung', theme)
    const reg = page.getByRole('tab', { name: 'Konto anlegen' })
    if (await reg.count()) {
      await reg.click()
      await shot(page, '02-registrierung', theme)
    }
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'no-preference' })
    await stubAuth(page)
    await gate(page, theme, { intro: true })
    await page.evaluate(() => sessionStorage.clear())
    await page.locator('[data-state="formed"]').waitFor()
    await page.getByLabel('E-Mail').fill('pruef@baseline.test')
    await page.getByLabel('Passwort').fill('pruefwort')
    await page.getByRole('button', { name: 'Anmelden' }).click()
    await page.getByRole('dialog', { name: 'Einführungssequenz' }).waitFor()
    await page.waitForTimeout(2600)
    await shot(page, '03-intro', theme)
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await gate(page, theme, { account: true })
    await page.getByRole('button', { name: /Eigenen Bestand anlegen/ }).waitFor()
    await shot(page, '04-bestandswahl', theme)
    await page.setViewportSize({ width: 1440, height: 900 })
    await shot(page, '04b-bestandswahl-desktop', theme)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole('button', { name: /Eigenen Bestand anlegen/ }).click()
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await shot(page, '05-onboarding', theme)
  })
}

/** PDF aus der Druckansicht, Seite 1 als PNG, wenn pdftoppm da ist. */
async function pdf(page: Page, name: string, theme: string) {
  await page.emulateMedia({ media: 'print', colorScheme: theme as 'light' | 'dark' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(400)
  const file = `${OUT}/${theme}-druck-${name}.pdf`
  await page.pdf({ path: file, format: 'A4', printBackground: true })
  const pdftoppm = ['/usr/local/bin/pdftoppm', '/usr/bin/pdftoppm'].find((p) => existsSync(p))
  if (pdftoppm) execFileSync(pdftoppm, ['-png', '-r', '60', '-f', '1', '-l', '2', file, `${OUT}/${theme}-druck-${name}`])
  await page.emulateMedia({ media: 'screen', colorScheme: theme as 'light' | 'dark' })
}

async function withTheme(page: Page, theme: string) {
  await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { level: 1 }).first().waitFor()
}

for (const theme of ['light', 'dark'] as const) {
  test(`R6 L Druck aus ${theme}`, async ({ page }) => {
    page.setDefaultTimeout(20_000)
    mkdirSync(OUT, { recursive: true })
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await openDemo(page)
    await page.goto('/bericht', { waitUntil: 'domcontentloaded' })
    await withTheme(page, theme)
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await page.screenshot({ path: `${OUT}/${theme}-bericht-bildschirm.png`, scale: 'css' })
    await pdf(page, 'bericht', theme)
    await page.goto('/einseiter', { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await pdf(page, 'einseiter', theme)

    // Testtag-Blatt eines Trainers (wie kiosk.spec): Demobestand als Kader.
    await page.evaluate(() => {
      const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      const base = store.athletes[0]
      const ids: string[] = [base.id]
      for (const [i, name] of ['Liam', 'Noah', 'Ethan'].entries()) {
        const a = JSON.parse(JSON.stringify(base))
        a.id = `k-${i}`
        a.name = name
        a.results = []
        a.audit = []
        store.athletes.push(a)
        ids.push(a.id)
      }
      store.role = 'coach'
      const today = new Date().toISOString().slice(0, 10)
      store.testDays = [{ id: 'td', title: 'Testtag', plannedOn: today, batterySlug: null, testSlugs: ['standing_broad_jump', 'sprint_30m'], athleteIds: ids, stationMinutes: 20, startTime: '09:00', breakMinutes: 5, conditions: { surface: 'Halle', temperatureC: null, equipment: '' }, createdAt: new Date().toISOString(), completedAt: null }]
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    })
    await page.goto('/trainer/testtag/td', { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await pdf(page, 'testtag', theme)
  })
}
