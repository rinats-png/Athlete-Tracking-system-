import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'

/**
 * Unabhängige Abnahme: Warnhinweis zum Format 60/60, 8 Sprachen, keine Sperre.
 * Geprüft wird auch, ob man ihn sieht, bevor man startet, und ob er zum gewählten Format gehört.
 */
const SPRACHEN = ['de', 'en', 'fr', 'es', 'nl', 'sv', 'da', 'nb']
/** Je Sprache: Gewöhnung, Aufwärmen, Fieber, Herz, Schwangerschaft, ärztlich, Schwindel, Schmerz. Eigene Wortliste. */
const TEILE: Record<string, RegExp[]> = {
  de: [/gewohnt/, /aufgewärmt/, /Fieber/, /Herz/, /Schwanger/, /ärztlich/, /Schwindel/, /Schmerz/],
  en: [/used to/, /warmed up/, /fever/, /heart/, /pregnan/, /medical/, /dizzy/, /pain/],
  fr: [/habitude/, /échauff/, /fièvre/, /cardiaque/, /grossesse/, /médical/, /vertige/, /douleur/],
  es: [/ya entrenas/, /calentado/, /fiebre/, /cardíaca/, /embarazo/, /médic/, /mareo/, /dolor/],
  nl: [/gewend/, /opgewarmd/, /koorts/, /hart/, /zwanger/, /arts/, /duizelig/, /pijn/],
  sv: [/van vid/, /uppvärmd/, /feber/, /hjärt/, /graviditet/, /läkare/, /yrsel/, /smärta/],
  da: [/vant til/, /varmet/, /feber/, /hjerte/, /graviditet/, /læge/, /svimmel/, /smerter/],
  nb: [/vant til/, /varmet/, /feber/, /hjerte/, /graviditet/, /lege/, /svimmel/, /smerter/],
}
const hinweis = (page: Page) => page.getByTestId('clock-format-caution')
const sprache = (page: Page, l: string) => page.evaluate((x) => localStorage.setItem('kydon.locale', x), l)

for (const thema of ['light', 'dark'] as const)
  test(`8 Sprachen, 320 px, ${thema}: vollständig, ohne Überlauf, axe sauber, Start frei`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 320, height: 640 })
    await page.emulateMedia({ colorScheme: thema })
    await openDemo(page)
    for (const l of SPRACHEN) {
      await sprache(page, l)
      await page.goto('/plan/uhr?format=max_60_60')
      await expect(page.locator('html')).toHaveAttribute('lang', l)
      for (const t of TEILE[l]) await expect(hinweis(page), l).toContainText(new RegExp(t.source, 'i'))
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), l).toBeLessThanOrEqual(0)
      await expect(page.getByTestId('clock-start'), l).toBeEnabled()
      expect((await new AxeBuilder({ page }).include('[data-testid="clock-format-caution"]').analyze()).violations.map((v) => v.id), l).toEqual([])
    }
  })

test('Der Hinweis steht vor dem Startknopf in der Lesereihenfolge', async ({ page }) => {
  await openDemo(page)
  await page.goto('/plan/uhr?format=max_60_60')
  await expect(hinweis(page)).toBeVisible()
  expect(await page.evaluate(() => {
    const q = (id: string) => document.querySelector(`[data-testid="${id}"]`)!
    return Boolean(q('clock-format-caution').compareDocumentPosition(q('clock-start')) & Node.DOCUMENT_POSITION_FOLLOWING)
  })).toBe(true)
})

test('Jedes andere Format bleibt ohne Hinweis, 60/60 bekommt ihn bei jeder Rückkehr', async ({ page }) => {
  await openDemo(page)
  await page.goto('/plan/uhr')
  await page.getByTestId('clock-more').click()
  const alle = await page.locator('[data-testid^="clock-preset-"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.testid!))
  expect(alle).toContain('clock-preset-max_60_60')
  expect(alle.length).toBeGreaterThan(8)
  for (const id of alle) {
    await page.getByTestId(id).click()
    await expect(hinweis(page), id).toHaveCount(id === 'clock-preset-max_60_60' ? 1 : 0)
  }
  await page.getByTestId('clock-preset-max_60_60').click()
  await expect(hinweis(page)).toBeVisible()
})

test('Ohne Netz: Hinweis da, Start läuft an', async ({ page, context }) => {
  await openDemo(page)
  await page.goto('/plan/uhr?format=max_60_60')
  await page.evaluate(async () => { await navigator.serviceWorker?.ready })
  await page.waitForTimeout(3000)
  await context.setOffline(true)
  await page.reload()
  await expect(hinweis(page)).toBeVisible()
  await page.getByTestId('clock-start').click()
  await expect(page.getByTestId('clock-run')).toBeVisible()
})
