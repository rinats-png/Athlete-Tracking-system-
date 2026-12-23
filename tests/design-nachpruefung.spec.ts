import { expect, test, type Page } from '@playwright/test'
import { resetState } from './helpers'
import { emptyData } from '../src/lib/store/schema'
import type { StoredResult } from '../src/lib/store/localStore'

/** Gestaltung nach der zweiten Nachprüfung. Fiktive Daten. */
const at = (i: number) => new Date(Date.UTC(2026, 0, 1 + i * 30, 10)).toISOString()
const series = (slug: string, values: number[], over: Record<string, unknown> = {}) =>
  values.map((score, i) => ({
    id: `${slug}-${i}`, testSlug: slug, performedAt: at(i), values: {}, metrics: {}, score,
    bodyWeightKg: 75, ageYears: null, sex: null, assessmentId: null, attempts: [], attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, photo: null, createdAt: at(i), ...over,
  }) as unknown as StoredResult)
const JUMP = 'countermovement_jump'

async function open(page: Page, url: string, results: StoredResult[], profile: Record<string, unknown> = {}) {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: at(0), sex: 'male', birthDate: '1998-01-01' }, profile)
  data.athletes[0].results = results
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
  }, data)
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main h1').first()).toBeVisible()
}
const card = (page: Page) => page.getByTestId('result-value-card')

const IFT = () => series('ift_30_15', [18, 18, 19.5])
const IFT_PROFILE = { birthDate: '2006-06-01', disciplineId: 'football' }
/** Nur Text vergrößern: jede berechnete Schriftgröße verdoppeln, auch die in px gesetzten. */
const doubleText = async (page: Page) => {
  await page.evaluate(() => {
    const sizes = [...document.querySelectorAll<HTMLElement>('body *')].filter((e) => e.style).map((e) => [e, parseFloat(getComputedStyle(e).fontSize)] as const)
    for (const [e, s] of sizes) e.style.setProperty('font-size', `${s * 2}px`, 'important')
  })
  await page.waitForTimeout(300)
}

test('H1: auch ohne Prozent nennt die Karte die eigene Schwankung in der Testeinheit', async ({ page }) => {
  await open(page, '/ergebnis/beep_test_20m-4', series('beep_test_20m', [9, 9.5, 9, 9.5, 10.5]))
  await expect(card(page)).toContainText(/Messschwankung ±[\d,]+\sLevel/)
  await page.goto('/performance')
  await expect(page.getByTestId('perf-trend')).toContainText(/Messschwankung ±[\d,]+\sLevel/)
  await page.goto('/verlauf')
  await expect(page.getByTestId('history-trend').locator('.deep-card')).toContainText(/Messschwankung ±[\d,]+\sLevel/)
})

test('M3: gleiche Werte ergeben keine «±0,0 %», sondern den Ableseschritt', async ({ page }) => {
  await open(page, `/ergebnis/${JUMP}-4`, series(JUMP, [40, 40, 40, 40, 40]))
  await expect(card(page)).toContainText('Ableseschritt')
  await expect(card(page)).not.toContainText('±0,0')
})

test('M1: 19,5 km/h wird nicht zu 20 gerundet', async ({ page }) => {
  await open(page, '/ergebnis/ift_30_15-2', IFT(), IFT_PROFILE)
  await expect(card(page)).toContainText('19,5')
})

test('M2: Einseiter und Bericht urteilen mit demselben Literaturwert wie das Ergebnis', async ({ page }) => {
  await open(page, '/einseiter', IFT(), IFT_PROFILE)
  const sheet = page.locator('.report-sheet')
  await expect(sheet).toContainText('Literaturwert')
  await expect(sheet).not.toContainText('noch unbekannt')
  await page.goto('/bericht')
  const table = page.locator('.report-table').filter({ hasText: 'Erste' })
  await expect(table).toContainText('Literaturwert')
  await expect(table).not.toContainText('noch unbekannt')
})

test('M4: im Zollsystem steht die Achse in der Einheit des Werts', async ({ page }) => {
  await open(page, '/verlauf', series('grip_strength', [60, 62]), { unitSystem: 'imperial' })
  const deep = page.getByTestId('history-trend').locator('.deep-card')
  await expect(deep).toContainText('lb')
  await expect(deep).not.toContainText('kg ·')
  await expect(deep.locator('svg[role=img]')).toBeVisible()
  const numbers = (await deep.locator('svg[role=img] text[text-anchor=end]').allTextContents()).filter((v) => /^\d+([,.]\d+)?$/.test(v)).map((v) => Number(v.replace(',', '.')))
  expect(numbers.length).toBeGreaterThan(0)
  expect(Math.min(...numbers)).toBeGreaterThan(100)
})

/** Kein Wort eines Umschalters steht auf zwei Zeilen, und keiner ragt aus seiner Bahn. */
const broken = (page: Page) =>
  page.evaluate(() => {
    const bad: string[] = []
    for (const radio of document.querySelectorAll<HTMLElement>('main [role="radio"]')) {
      const node = [...radio.childNodes].find((n) => n.nodeType === Node.TEXT_NODE)
      if (!node) continue
      for (const m of (node.textContent ?? '').matchAll(/\S+/g)) {
        const range = document.createRange()
        range.setStart(node, m.index)
        range.setEnd(node, m.index + m[0].length)
        if (range.getClientRects().length > 1) bad.push(`getrennt ${m[0]}`)
      }
      const track = radio.parentElement!.getBoundingClientRect()
      const box = radio.getBoundingClientRect()
      if (box.bottom > track.bottom + 1 || box.right > track.right + 1) bad.push(`ragt ${radio.textContent}`)
      if (radio.scrollWidth > radio.clientWidth + 1) bad.push(`eng ${radio.textContent}`)
    }
    return bad
  })

for (const [locale, width] of [['de', 768], ['de', 1024], ['de', 1440], ['nl', 390], ['nl', 320], ['fr', 320]] as const) {
  test(`H2: Umschalter ${locale} ${width} ohne getrennte Wörter`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await open(page, `/ergebnis/${JUMP}-4`, series(JUMP, [40, 41, 40, 41, 52]))
    await page.evaluate((l) => localStorage.setItem('kydon.locale', l), locale)
    await page.reload()
    await expect(page.getByTestId('result-views')).toBeVisible()
    expect(await broken(page)).toEqual([])
    await page.goto('/verlauf')
    await expect(page.getByTestId('history-trend')).toBeVisible()
    expect(await broken(page)).toEqual([])
  })
}

const MIX = () => [
  ...series('grip_strength', [52, 53, 52, 54, 58.5]),
  ...series('cooper_12min', [2800, 2850, 2900, 2950, 3010]),
  ...series('special_judo_fitness_test', [15, 14, 14, 13, 12]),
  ...series(JUMP, [39.4, 40, 41, 41.2, 42]),
]
for (const url of ['/ergebnis/grip_strength-4', '/ergebnis/special_judo_fitness_test-4', '/analyse', '/verlauf', '/performance']) {
  test(`H3: Text auf 200 % bei 390, mehrere Tests: ${url}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page, url, MIX(), { disciplineId: 'judo' })
    await page.waitForLoadState('networkidle')
    await doubleText(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    expect((await broken(page)).filter((b) => b.startsWith('ragt'))).toEqual([])
  })
}

test('Achsmarken zeigen verschiedene Zahlen', async ({ page }) => {
  await open(page, `/ergebnis/${JUMP}-2`, series(JUMP, [46.6, 46.7, 46.8]))
  const ticks = await card(page).locator('svg[role=img] text[text-anchor=end][x="40"]').allTextContents()
  expect(ticks.length).toBe(3)
  expect(new Set(ticks).size).toBe(3)
})

test('Performance: «noch unbekannt» nur einmal; Einseiter-Kopf über den Werten; Journey lesbar', async ({ page }) => {
  await open(page, '/performance', series(JUMP, [40, 41]))
  expect((await page.getByTestId('perf-trend').innerText()).match(/noch unbekannt/g)).toHaveLength(1)
  await page.goto('/einseiter')
  await expect(page.getByRole('columnheader', { name: 'Veränderung' })).toHaveCSS('text-align', 'right')
  await page.goto('/verlauf')
  await expect(page.locator('.journey-node').first()).toBeVisible()
  const sizes = await page.locator('.journey-node span.block').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)))
  expect(sizes.length).toBeGreaterThan(0)
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(11)
})

test('Ergebnis: Messdatum im Kopf, «Erneut messen» als dritte Karte', async ({ page }) => {
  await open(page, `/ergebnis/${JUMP}-4`, series(JUMP, [40, 41, 40, 41, 52]))
  await expect(page.locator('header').filter({ has: page.locator('h1') })).toContainText('01. Mai 2026')
  const retest = (await page.getByRole('heading', { name: 'Erneut messen' }).boundingBox())!
  const development = (await page.getByTestId('development').boundingBox())!
  expect(retest.y).toBeGreaterThan((await card(page).boundingBox())!.y)
  expect(retest.y).toBeLessThan(development.y)
})

test('Einseiter passt mit mehreren Tests auf eine A4-Seite', async ({ page }) => {
  const eight = [
    ...MIX(),
    ...series('grip_hang_time', [55, 62]), ...series('shuttle_5_10_5', [5, 4.9]), ...series('gi_grip_hang', [44, 50]), ...series('sprint_10m', [1.84, 1.8]),
  ]
  await open(page, '/einseiter', eight, { disciplineId: 'judo' })
  await expect(page.locator('.report-sheet')).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  expect(await page.evaluate(() => Math.min(...[...document.querySelectorAll('.report-sheet *')].filter((e) => e.childElementCount === 0 && e.textContent?.trim()).map((e) => parseFloat(getComputedStyle(e).fontSize))))).toBeGreaterThanOrEqual(12)
  const pdf = await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true })
  expect((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(1)
})
