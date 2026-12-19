import { expect, test, type Page } from '@playwright/test'
import { openDemo, stubAuth, stubSession } from '../tests/helpers'

/**
 * Vergleichszustände Gruppe D des Redesigns (docs/redesign.md): Einstieg,
 * Konto, Profil, Tarife, Suche, Mehr, Neuerungen, Einwilligungen, Admin und
 * Rechtstexte — je Hell und Dunkel bei 390 × 844 CSS-Pixeln (`scale: 'css'`).
 * Keine Prüfung; Bilder zum Abgleich mit den Referenzen 63461/63462.
 *
 * Aufruf: SHOTS=<ordner> npx playwright test -c playwright.mockups.config.ts mockups/redesign-d.spec.ts --project=phone
 */
const OUT = process.env.SHOTS ?? 'mockups-redesign-d'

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

/** Leeres Gerät mit gewähltem Modus; optional mit Konto und Sitzung. */
async function gate(page: Page, theme: 'light' | 'dark', opts: { account?: boolean; intro?: boolean; consent?: boolean } = {}) {
  await page.context().route('**/*.supabase.co/**', (route) => route.abort())
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.evaluate(
    ({ theme, opts, account, session }) => {
      localStorage.clear()
      localStorage.setItem('kydon.theme', theme)
      localStorage.setItem('kydon.locale', 'de')
      localStorage.setItem('kydon.intro', opts.intro ? 'on' : 'off')
      if (!opts.consent) localStorage.setItem('kydon.analytics.consent.v1', JSON.stringify({ state: 'denied', at: '2026-01-01T00:00:00.000Z' }))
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

async function setTheme(page: Page, theme: 'light' | 'dark') {
  await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
}

for (const theme of ['light', 'dark'] as const) {
  test(`Gruppe D Einstieg ${theme}`, async ({ page }) => {
    page.setDefaultTimeout(20_000)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    // Anmeldung (Tor ohne Konto)
    await gate(page, theme)
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await shot(page, '01-anmeldung', theme)
    await page.locator('[data-state="formed"]').waitFor()
    const reg = page.getByRole('tab', { name: 'Konto anlegen' })
    if (await reg.count()) {
      await reg.click()
      await shot(page, '02-registrierung', theme)
    }
    // Intro-Sequenz — mit Bewegung, sonst endet sie sofort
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
    // Bestandswahl
    await gate(page, theme, { account: true })
    await page.getByRole('button', { name: /Eigenen Bestand anlegen/ }).waitFor()
    await shot(page, '04-bestandswahl', theme)
    await page.setViewportSize({ width: 1440, height: 900 })
    await shot(page, '04b-bestandswahl-desktop', theme)
    await page.setViewportSize({ width: 390, height: 844 })
    // Einstieg (Onboarding)
    await page.getByRole('button', { name: /Eigenen Bestand anlegen/ }).click()
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await shot(page, '05-onboarding', theme)
    // Analyse-Einwilligung im Demobestand
    await gate(page, theme, { account: true, consent: true })
    await page.getByRole('button', { name: /Demo ansehen/ }).click()
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await page.evaluate(() => localStorage.setItem('kydon.whatsnew.seen', 'x'))
    await shot(page, '06-einwilligung', theme)
  })

  test(`Gruppe D App ${theme}`, async ({ page }) => {
    page.setDefaultTimeout(20_000)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await openDemo(page)
    await setTheme(page, theme)
    // Neuerungen
    await page.evaluate(() => localStorage.removeItem('kydon.whatsnew.seen'))
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('whats-new').waitFor()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await shot(page, '10-neuerungen', theme)
    await page.keyboard.press('Escape')
    const views: [string, string][] = [
      ['/profil', '11-profil'],
      ['/profil/import', '13-import'],
      ['/preise', '14-preise'],
      ['/mehr', '16-mehr'],
      ['/suche', '17-suche'],
      ['/impressum', '19-impressum'],
      ['/datenschutz', '20-datenschutz'],
      ['/nutzungsbedingungen', '20b-nutzungsbedingungen'],
      ['/auftragsverarbeitung', '20c-auftragsverarbeitung'],
    ]
    for (const [path, name] of views) {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await page.getByRole('heading', { level: 1 }).first().waitFor()
      await shot(page, name, theme)
      if (path === '/profil') {
        await page.evaluate(() => window.scrollTo(0, 900))
        await shot(page, '12-profil-einstellungen', theme)
      }
      if (path === '/preise') {
        await page.evaluate(() => window.scrollTo(0, 800))
        await shot(page, '15-preise-tarife', theme)
      }
      if (path === '/suche') {
        await page.getByRole('searchbox').first().fill('sprung')
        await page.waitForTimeout(300)
        await shot(page, '18-suche-treffer', theme)
      }
    }
  })

  test(`Gruppe D Admin ${theme}`, async ({ page }) => {
    page.setDefaultTimeout(20_000)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await stubAuth(page)
    await page.route('**/rest/v1/rpc/is_analytics_admin', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: 'true' }),
    )
    await page.addInitScript((s) => localStorage.setItem('kydon.auth', JSON.stringify(s)), stubSession('info@kydon.app'))
    await openDemo(page)
    await setTheme(page, theme)
    await page.goto('/admin/analytics', { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    await shot(page, '21-admin', theme)
  })
}
