import { expect, test, type Page } from '@playwright/test'
import { resetState } from './helpers'
import { emptyData } from '../src/lib/store/schema'
import type { StoredResult } from '../src/lib/store/localStore'

/** Reste der dritten Nachprüfung: Druck in acht Sprachen, Bezug jeder Veränderung, grosse Schrift. Fiktive Daten. */
const DAY = 86_400_000
/** Die letzte Messung liegt zwei Tage zurück, damit auch der Wochenrückblick sie kennt. */
const series = (slug: string, values: number[]) =>
  values.map((score, i) => {
    const at = new Date(Date.now() - ((values.length - 1 - i) * 30 + 2) * DAY).toISOString()
    return {
      id: `${slug}-${i}`, testSlug: slug, performedAt: at, values: {}, metrics: {}, score,
      bodyWeightKg: 75, ageYears: 20, sex: 'male', assessmentId: null, attempts: [], attemptSelection: null,
      protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
      context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, photo: null, createdAt: at,
    } as unknown as StoredResult
  })
const SIX = () => [
  ...series('grip_strength', [52, 53, 52, 54, 58.5]),
  ...series('beep_test_20m', [9, 9.5, 9, 9.5, 10.5]),
  ...series('ift_30_15', [18, 18, 19.5]),
  ...series('row_2000m', [450, 447, 445, 449, 430]),
  ...series('countermovement_jump', [40, 40, 40, 40, 42]),
  ...series('five_bound_test', [12.1, 12.25, 12.2, 12.3, 12.45]),
]
const EIGHT = () => [...SIX(), ...series('sprint_10m', [1.84, 1.82, 1.85, 1.83, 1.7]), ...series('special_judo_fitness_test', [15, 14, 14, 13, 12])]
const LOCALES = ['de', 'en', 'fr', 'es', 'nl', 'sv', 'nb', 'da']

async function open(page: Page, url: string, results: StoredResult[], locale = 'de') {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2025-01-01T00:00:00.000Z', sex: 'male', birthDate: '2006-06-01', disciplineId: 'football', performanceLevel: 'elite' })
  data.athletes[0].results = results
  await page.evaluate(([store, lang]) => {
    localStorage.setItem('kydon.data.v1', store)
    localStorage.setItem('kydon.mode', 'guest')
    localStorage.setItem('kydon.locale', lang)
  }, [JSON.stringify(data), locale])
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main h1').first()).toBeVisible()
}
const pages = async (page: Page) => ((await page.pdf({ format: 'A4', preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length
const smallestPrintFont = async (page: Page) => {
  await page.emulateMedia({ media: 'print' })
  return page.evaluate(() => Math.min(...[...document.querySelectorAll('.report-sheet *, .report-table *')].filter((e) => e.childElementCount === 0 && e.textContent?.trim() && (e as HTMLElement).offsetParent).map((e) => parseFloat(getComputedStyle(e).fontSize))))
}

for (const locale of LOCALES) {
  test(`Druck ${locale}: Einseiter mit acht Tests eine Seite`, async ({ page }) => {
    await open(page, '/einseiter', EIGHT(), locale)
    await expect(page.locator('.report-sheet')).toBeVisible()
    expect(await smallestPrintFont(page)).toBeGreaterThanOrEqual(10)
    await expect(page.locator('.report-sheet section').last().locator('tbody tr')).toHaveCount(8)
    expect(await pages(page)).toBe(1)
  })
  test(`Druck ${locale}: Bericht mit sechs Tests höchstens fünf Seiten`, async ({ page }) => {
    await open(page, '/bericht', SIX(), locale)
    await expect(page.locator('.report-table').first()).toBeVisible()
    expect(await smallestPrintFont(page)).toBeGreaterThanOrEqual(10)
    expect(await pages(page)).toBeLessThanOrEqual(5)
  })
}

const AGAINST = /zum Mittel der 4 davor|zur letzten Messung/

test('Bezug: Markierungen der Analyse nennen, wogegen sie rechnen', async ({ page }) => {
  await open(page, '/analyse', SIX())
  const flag = page.locator('li', { hasText: 'über deiner üblichen Schwankung' }).first()
  await expect(flag).toContainText(AGAINST)
})
test('Bezug: Einseiter', async ({ page }) => {
  await open(page, '/einseiter', SIX())
  await expect(page.locator('.report-sheet section').last().locator('tbody tr').first().locator('td').last()).toContainText(AGAINST)
})
// Die Startzeile nennt seit der Designprüfung 001 keinen Betrag mehr; wo er steht, steht der Bezug dabei.
test('Bezug: Start nennt ihn zusammen mit dem Betrag', async ({ page }) => {
  await open(page, '/', SIX())
  await page.getByTestId('change-grip_strength-toggle').click()
  await expect(page.getByTestId('change-base-grip_strength')).toBeVisible()
  await expect(page.getByTestId('change-base-grip_strength')).toHaveText(AGAINST)
})
test('Bezug: Wochenrückblick', async ({ page }) => {
  await open(page, '/woche', SIX())
  await expect(page.getByTestId('week-win')).toContainText(AGAINST)
})

for (const url of ['/bericht', '/analyse']) {
  test(`Zwei Fragen sind als zwei beschriftet: ${url}`, async ({ page }) => {
    await open(page, url, SIX())
    await expect(page.getByRole('columnheader', { name: 'Letzte gegen erste' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: 'Verlauf aller Messungen' })).toBeVisible()
  })
}

/** Nur Text vergrößern: jede berechnete Schriftgröße verdoppeln. */
const doubleText = async (page: Page) => {
  await page.evaluate(() => {
    const sizes = [...document.querySelectorAll<HTMLElement>('body *')].filter((e) => e.style).map((e) => [e, parseFloat(getComputedStyle(e).fontSize)] as const)
    for (const [e, s] of sizes) e.style.setProperty('font-size', `${s * 2}px`, 'important')
  })
  await page.waitForTimeout(300)
}
for (const url of ['/performance', '/analyse', '/bericht']) {
  test(`Doppelte Schrift fr 320: kein Querlauf auf ${url}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 })
    await open(page, url, SIX(), 'fr')
    await doubleText(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  })
}

test('Versalzeilen trennen mit Trennstrich', async ({ page }) => {
  await open(page, '/performance', SIX())
  expect(await page.locator('.eyebrow').first().evaluate((e) => getComputedStyle(e).hyphens)).toBe('auto')
})

for (const width of [768, 1440]) {
  test(`Start ${width}: kein Wort getrennt, solange Platz ist`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await open(page, '/', series('grip_strength', [52, 53, 52, 54, 58.5]))
    const lines = await page.evaluate(() => {
      const walk = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT)
      const split: string[] = []
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        for (const m of (n.textContent ?? '').matchAll(/Handdynamometer/g)) {
          const r = document.createRange()
          r.setStart(n, m.index)
          r.setEnd(n, m.index + m[0].length)
          if (new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size > 1) split.push(n.parentElement!.className)
        }
      }
      return split
    })
    expect(lines).toEqual([])
  })
}

test('Fragen: Datum und Zahlen in der Schreibweise der Sprache', async ({ page }) => {
  await open(page, '/fragen', series('ift_30_15', [18, 18, 19.5]))
  await page.getByTestId('ask-q-development').click()
  const answer = page.getByTestId('ask-answer')
  await expect(answer).toContainText('19,5')
  await expect(answer).not.toContainText(/\d{4}-\d{2}-\d{2}|19\.5/)
})
