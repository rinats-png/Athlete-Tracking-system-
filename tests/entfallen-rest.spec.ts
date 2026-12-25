import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'
import { coveredDimensions } from '../src/domain/assessment'
import type { StoredResult } from '../src/lib/store/localStore'

// Gegenprüfung Korrektur 3, Runde 3 (R3-4, R3-6, R3-7). Fiktive Daten.

type Eintrag = { id: string; testSlug: string; tag: string; values: Record<string, number>; metrics: Record<string, number>; score: number }
async function mit(page: Page, path: string, results: Eintrag[]) {
  await openGuest(page)
  await page.evaluate((list) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    s.athletes[0].results = list.map((r) => ({ ...r, performedAt: `${r.tag}T11:00:00.000Z`, createdAt: `${r.tag}T11:00:00.000Z`, ageYears: 30, sex: 'male', attempts: [] }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  }, results)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.goto(path, { waitUntil: 'domcontentloaded' })
}
const vorTagen = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
const css = (id: string, tag: string, values: Record<string, number>, pace: number): Eintrag => ({ id, testSlug: 'swim_css_test', tag, values, metrics: { css_pace_s_100m: pace }, score: pace })
const gut = [css('c', vorTagen(120), { time400S: 340, time200S: 160 }, 90), css('d', vorTagen(90), { time400S: 330, time200S: 158 }, 86)]
const entfallen = css('a', vorTagen(5), { time400S: 300, time200S: 160 }, 70)

test('R3-4: im Zeitraum liegt nur eine nicht vergleichbare Messung: sie steht da, nicht «keine Messung»', async ({ page }) => {
  await mit(page, '/verlauf', [...gut, css('b', vorTagen(5), { time400S: 340 }, 70)])
  await page.getByRole('button', { name: /^1 Monat|^1 M/ }).or(page.getByRole('radio', { name: /^1 M/ })).first().click()
  const card = page.getByTestId('history-trend')
  await expect(card).not.toContainText('liegt keine Messung')
  await expect(card).toContainText('Pflichtangabe fehlt')
  await expect(card.getByRole('link')).toHaveAttribute('href', '/ergebnis/b')
})

test('R3-6: nur entfallene Ergebnisse decken keine Fähigkeit ab', () => {
  const ohne = { testSlug: 'swim_css_test', score: null, metrics: {} } as unknown as StoredResult
  expect(coveredDimensions([ohne])).toEqual([])
})

test('R3-6: die Testseite nennt das entfallene Ergebnis statt «noch keine Messung»', async ({ page }) => {
  await mit(page, '/tests/swim_css_test/details', [entfallen])
  await expect(page.locator('main')).not.toContainText('noch keine Messung vor')
  await expect(page.getByTestId('history-without-value')).toContainText('früheren Regel')
})

test('R3-6: «Heute» behauptet nicht, es gebe noch keine Messung', async ({ page }) => {
  await mit(page, '/heute', [entfallen])
  await expect(page.getByTestId('today-measure')).toContainText('Nach der ersten Messung mit Wert')
})

test('R3-7: «Deine Entwicklung» zählt auch die Messung ohne Wert', async ({ page }) => {
  await mit(page, '/verlauf', [css('b', vorTagen(150), { time400S: 340 }, 70), css('e', vorTagen(140), { time400S: 300, time200S: 160 }, 70), ...gut])
  await expect(page.getByTestId('development-count')).toContainText('Ohne vergleichbaren Wert, deshalb nicht mitgezählt: 2.')
})

test('320 px: Zeitraumliste, Testseite und Zählung ohne Überlauf, in allen Sprachen', async ({ page }) => {
  // 32 Seitenaufrufe; die Vorgabe von 30 s reicht dafür auf einem ausgelasteten Rechner nicht. Geprüft wird unverändert.
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 320, height: 700 })
  await mit(page, '/verlauf', [...gut, css('b', vorTagen(5), { time400S: 340 }, 70), css('e', vorTagen(6), { time400S: 300, time200S: 160 }, 70)])
  const breit = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  for (const lang of ['de', 'en', 'da', 'es', 'fr', 'nb', 'nl', 'sv']) {
    await page.evaluate((l) => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      s.athletes[0].profile.locale = l
      localStorage.setItem('kydon.data.v1', JSON.stringify(s))
      localStorage.setItem('kydon.locale', l)
    }, lang)
    for (const path of ['/verlauf', '/tests/swim_css_test/details', '/heute', '/analyse']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('html')).toHaveAttribute('lang', new RegExp('^' + lang))
      await expect(page.locator('main h1, main h2').first()).toBeVisible()
      if (path === '/verlauf') await page.getByRole('button', { name: /^1\s?(M|m)/ }).or(page.getByRole('radio', { name: /^1\s?(M|m)/ })).first().click()
      expect(await breit(), `${lang} ${path}`).toBeLessThanOrEqual(0)
    }
  }
})
