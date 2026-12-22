import { expect, test, type Page } from '@playwright/test'
import { openFirstRun, readDict } from './helpers'
import { APP_LOCALES } from '../src/i18n/locales'
import { DISCIPLINES } from '../src/data/sportProfiles'
import { searchSports } from '../src/domain/search'

/**
 * Regression: die Fusszeile des Einstiegs lief bei schmalen Telefonen aus dem
 * Fenster, «Weiter» war nur halb zu treffen. Und die Sportsuche fand
 * Alltagswörter nicht.
 */

const WIDTHS = [320, 360, 375, 390, 412, 430]

/** Jeder Knopf der Fusszeile liegt ganz im Fenster und ist mindestens 44 px hoch. */
async function footerFits(page: Page, width: number) {
  const buttons = await page.locator('footer button').all()
  expect(buttons.length).toBeGreaterThan(0)
  for (const button of buttons) {
    const box = (await button.boundingBox())!
    expect(box.x, `${width}px links`).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width, `${width}px rechts`).toBeLessThanOrEqual(width)
    expect(box.y + box.height, `${width}px unten`).toBeLessThanOrEqual(800)
    expect(box.height).toBeGreaterThanOrEqual(44)
  }
}

for (const lang of APP_LOCALES) {
  test(`Fusszeile im Einstieg passt in jede Breite (${lang})`, async ({ page }) => {
    const dict = readDict(lang)
    await openFirstRun(page)
    await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
    await page.reload({ waitUntil: 'domcontentloaded' })
    const next = page.getByRole('button', { name: dict.onboarding.next })
    const check = async () => {
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 800 })
        await expect(next).toBeVisible()
        await footerFits(page, width)
      }
    }
    await check() // Was KYDON ist
    await next.click()
    await check() // Person
    await page.getByRole('radio', { name: dict.profile.male, exact: true }).click()
    await page.getByLabel(dict.profile.birthDate).fill('1996-04-12')
    await next.click()
    await page.getByRole('button', { name: new RegExp(`^${dict.onboarding.way.options.check.label}`) }).click()
    await check() // Material und Zeit
  })
}

const top = (query: string) => searchSports(DISCIPLINES, query).slice(0, 3)
const categories = (query: string) => top(query).map((d) => d.categoryId)

test.describe('Sportsuche', () => {
  for (const [query, category] of [
    ['Lauf', 'running'], ['Laufen', 'running'], ['swim', 'swimming'], ['swimming', 'swimming'],
    ['Schwimmen', 'swimming'], ['Radsport', 'cycling'], ['Rad', 'cycling'], ['cycling', 'cycling'],
  ] as const) {
    test(`«${query}» bringt ${category} nach vorn`, () => {
      expect(categories(query)).toEqual([category, category, category])
    })
  }

  test('einzelne Begriffe', () => {
    expect(top('5-km-Lauf')[0]?.id).toBe('run_5k_discipline')
    expect(top('Freistil')[0]?.id).toBe('freestyle')
    expect(top('Freistilringen').map((d) => d.id)).toEqual(['wrestling'])
    expect(searchSports(DISCIPLINES, 'swim').map((d) => d.id)).not.toContain('wrestling')
    expect(top('Straßenrennen')[0]?.id).toBe('road_race')
    expect(top('Strassenrennen')[0]?.id).toBe('road_race')
    expect(top('Fußball')[0]?.id).toBe('football')
    expect(top('Fussball')[0]?.id).toBe('football')
  })
})
