import { expect, test, type Page } from '@playwright/test'
import { openDemo } from '../tests/helpers'

/**
 * Redesign Gruppe C (docs/redesign.md, R4): Ernährung, Fuel, Gesundheit, HRV,
 * Belastung, Tagebuch, Beobachtung, Cockpit, Hinweise, Fragen, Brief und der
 * professionelle Trainerbereich — je in Hell und Dunkel, 390 × 844 CSS-Pixel
 * (`scale: 'css'`), ganze Seite. Keine Prüfung; Bilder zum Abgleich mit den
 * Referenzen 63461/63462.
 *
 * Aufruf: SHOTS=<ordner> npx playwright test -c playwright.mockups.config.ts mockups/redesign-c.spec.ts --project=phone
 */
const OUT = process.env.SHOTS ?? 'mockups-redesign-c'

const ATHLETE = [
  ['ernaehrung', '/ernaehrung'],
  ['fuel', '/fuel'],
  ['gesundheit', '/gesundheit'],
  ['hrv', '/hrv-messung'],
  ['belastung', '/belastung'],
  ['peakweek', '/peakweek'],
  ['tagebuch', '/tagebuch'],
  ['beobachtung', '/beobachtung'],
  ['cockpit', '/cockpit'],
  ['hinweise', '/hinweise'],
  ['fragen', '/fragen'],
  ['brief', '/brief'],
  ['freigaben', '/freigaben'],
] as const

const COACH = [
  ['trainer-start', '/'],
  ['trainer', '/trainer'],
  ['team', '/trainer/team'],
  ['gruppentest', '/trainer/gruppentest'],
  ['kiosk', '/trainer/kiosk'],
  ['testtag', '/trainer/testtag'],
  ['vergleich', '/trainer/vergleich'],
  ['wochenbericht', '/trainer/wochenbericht'],
  ['gruppenbericht', '/trainer/gruppenbericht'],
  ['heatmap', '/trainer/heatmap'],
  ['nachweis', '/trainer/nachweis'],
] as const

async function setTheme(page: Page, theme: 'light' | 'dark') {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
  await page.evaluate((t) => localStorage.setItem('kydon.theme', t), theme)
}

/** Trainerrolle wie in tests/coachToday.spec.ts (asCoach): vier weitere Athleten, zwei ohne Ergebnisse. */
async function asCoach(page: Page) {
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const base = store.athletes[0]
    for (const [i, name] of ['Liam', 'Noah', 'Ethan', 'Mason'].entries()) {
      const twin = JSON.parse(JSON.stringify(base))
      twin.id = `a-${i}`
      twin.name = name
      if (i >= 2) twin.results = []
      store.athletes.push(twin)
    }
    store.role = 'coach'
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
}

async function shot(page: Page, name: string, theme: string, path: string) {
  await page.goto(path, { waitUntil: 'domcontentloaded' })
  await page.locator('main, [data-testid="kiosk"]').first().waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${OUT}/${theme}-${name}.png`, scale: 'css', fullPage: true })
}

for (const theme of ['light', 'dark'] as const) {
  test(`Gruppe C Athlet ${theme}`, async ({ page }) => {
    page.setDefaultTimeout(20_000)
    await page.setViewportSize({ width: 390, height: 844 })
    await openDemo(page)
    await setTheme(page, theme)
    for (const [name, path] of ATHLETE) await shot(page, name, theme, path)
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
  })

  test(`Gruppe C Trainer ${theme}`, async ({ page }) => {
    page.setDefaultTimeout(20_000)
    await page.setViewportSize({ width: 390, height: 844 })
    await openDemo(page)
    await asCoach(page)
    await setTheme(page, theme)
    for (const [name, path] of COACH) await shot(page, name, theme, path)
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
  })
}
