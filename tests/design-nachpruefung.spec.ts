import { expect, test, type Page } from '@playwright/test'
import { resetState, openComparisons } from './helpers'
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
/** Seitenzahl des Ausdrucks. */
const pages = async (page: Page) => ((await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length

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

test('Kein Literaturwert ohne erfasste Ausführung: am Ergebnis und überall sonst dasselbe, kein Urteil', async ({ page }) => {
  await open(page, '/ergebnis/ift_30_15-2', IFT(), IFT_PROFILE)
  await openComparisons(page)
  await expect(page.getByTestId('development-comparison')).toHaveAttribute('data-verdict', 'unknown_error')
  await expect(page.getByTestId('development-literature')).toHaveCount(0)
  await expect(page.locator('main')).not.toContainText(/Literaturwert|stammt aus einer Studie|· Besser|: Besser/)

  await page.goto('/performance')
  const trend = page.getByTestId('perf-trend')
  await expect(trend).toContainText('noch unbekannt')
  await expect(trend).not.toContainText(/Besser|Literaturwert|Studie/)
  await page.goto('/verlauf')
  const history = page.getByTestId('history-trend')
  await expect(history.getByTestId('history-verdict')).toHaveAttribute('data-verdict', 'noVerdict')
  // «Nächste Messung» sagt «KYDON-Vorgabe …, nicht aus einer Studie»: das ist keine Literaturangabe zur Schwankung.
  await expect(history).not.toContainText(/Literaturwert|stammt aus einer Studie/)
  await expect(history.getByTestId('history-error')).not.toContainText('Studie')
  for (const url of ['/', '/hinweise', '/fragen', '/einseiter', '/bericht', '/analyse/vergleich']) {
    await page.goto(url)
    await expect(page.locator('h1').first()).toBeVisible()
    await page.waitForLoadState('networkidle')
    await expect(page.locator('main')).not.toContainText(/Literaturwert|aus einer Studie|Quelle unter «Deine Entwicklung»/)
    await expect(page.locator('main')).not.toContainText(/· Besser|: Besser|Verbessert/)
  }
  await page.goto('/einseiter')
  await expect(page.locator('.report-sheet')).toContainText('noch unbekannt')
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
  // Reihenfolge Entwurf 007: Wert, seit der letzten Messung, Deutung, nächster Schritt, alle Vergleiche.
  const y = async (id: string) => (await page.getByTestId(id).boundingBox())!.y
  expect(await y('result-since')).toBeGreaterThan(await y('result-value-card'))
  expect(await y('result-meaning')).toBeGreaterThan(await y('result-since'))
  expect(retest.y).toBeGreaterThan(await y('result-meaning'))
  expect(await y('result-development')).toBeGreaterThan(retest.y)
})

test('Ergebnis mit Vergleichsgruppe, erste Messung: Wert, nächster Schritt, Vergleich, alle Vergleiche', async ({ page }) => {
  await open(page, '/ergebnis/grip_strength-0', series('grip_strength', [52], { metrics: { gripKg: 52 }, values: { posture: 1 } }))
  const y = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!.y
  const retest = await y(page.getByRole('heading', { name: 'Erneut messen' }))
  const standing = await y(page.getByTestId('result-standing'))
  expect(await y(card(page))).toBeLessThan(retest)
  expect(retest).toBeLessThan(standing)
  expect(standing).toBeLessThan(await y(page.getByTestId('result-development')))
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
  expect(await pages(page)).toBe(1)
})

/** Sechs Tests mit langen Gruppennamen (Fussball, Elite): der Fall der Nachprüfung. */
const SIX = () => [
  ...series('grip_strength', [52, 53, 52, 54, 58.5]),
  ...series('beep_test_20m', [9, 9.5, 9, 9.5, 10.5]),
  ...series('ift_30_15', [18, 18, 19.5]),
  ...series('row_2000m', [450, 447, 445, 449, 430]),
  ...series(JUMP, [40, 40, 40, 40, 42]),
  ...series('standing_broad_jump', [2.4, 2.42, 2.41, 2.43, 2.55]),
]
for (const [url, most] of [['/einseiter', 1], ['/bericht', 5]] as const) {
  test(`Druck mit sechs Tests: ${url} auf höchstens ${most} Seite(n)`, async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 900 })
    await open(page, url, SIX(), { birthDate: '2006-06-01', disciplineId: 'football', performanceLevel: 'elite' })
    await page.waitForLoadState('networkidle')
    await page.emulateMedia({ media: 'print' })
    expect(await pages(page)).toBeLessThanOrEqual(most)
  })
}

test('Weiten ab 10 m behalten ihre Nachkommastellen', async ({ page }) => {
  await open(page, '/ergebnis/five_bound_test-1', series('five_bound_test', [12.3, 12.45]))
  await expect(card(page)).toContainText('12,45')
  await expect(card(page)).toContainText('+0,15')
  await open(page, '/ergebnis/five_bound_test-1', series('five_bound_test', [12.3, 12.45]), { unitSystem: 'imperial' })
  await expect(card(page)).toContainText(/40,85\sft/)
  await expect(card(page)).toContainText(/\+0,49\sft/)
  await expect(card(page)).not.toContainText(/\smi\b/)
})

test('Zollsystem: Ergebnis, Vergleichsblock und /performance einheitlich in lb', async ({ page }) => {
  await open(page, '/ergebnis/grip_strength-4', series('grip_strength', [52, 53, 52, 54, 58.5]), { unitSystem: 'imperial' })
  await expect(card(page)).toContainText(/129(,0)?\slb/)
  for (const id of ['result-value-card', 'development']) await expect(page.getByTestId(id)).not.toContainText(/\bkg\b/)
  const ticks = (await card(page).locator('svg[role=img] text[text-anchor=end]').allTextContents()).filter((v) => /^\d+([,.]\d+)?$/.test(v))
  expect(Math.min(...ticks.map((v) => Number(v.replace(',', '.'))))).toBeGreaterThan(100)
  await page.goto('/performance')
  await expect(page.getByTestId('perf-trend')).toContainText(/129(,0)?\slb/)
  await expect(page.getByTestId('perf-trend')).not.toContainText(/\bkg\b/)
})

test('Ab 30 Messungen ein Band statt Einzelbalken, markiert nur der letzte Punkt', async ({ page }) => {
  await open(page, `/ergebnis/${JUMP}-39`, series(JUMP, Array.from({ length: 40 }, (_, i) => 40 + (i % 3))).map((r, i) => ({ ...r, performedAt: new Date(Date.UTC(2024, 0, 1 + i * 14, 10)).toISOString() })))
  const chart = card(page).locator('svg[role=img]')
  await expect(chart.getByTestId('error-band')).toHaveCount(1)
  await expect(chart.locator('circle')).toHaveCount(1)
  await expect(chart.locator('line[stroke-width="8"]')).toHaveCount(0)
})

for (const [url, width, locale] of [['/verlauf/werte', 390, 'de'], ['/verlauf/werte', 390, 'es'], ['/analyse', 390, 'nl'], ['/verlauf/erinnerungen', 320, 'de'], ['/verlauf', 320, 'fr'], ['/ergebnis/cooper_12min-4', 320, 'nl']] as const) {
  test(`Text auf 200 %: ${url} ${width} ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await open(page, url, [...SIX(), ...series('cooper_12min', [2800, 2850, 2900, 2950, 3010])], { birthDate: '2006-06-01', disciplineId: 'football' })
    await page.evaluate((l) => localStorage.setItem('kydon.locale', l), locale)
    await page.reload()
    await expect(page.locator('main h1').first()).toBeVisible()
    await page.waitForLoadState('networkidle')
    await doubleText(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    expect((await broken(page)).filter((b) => !b.startsWith('getrennt'))).toEqual([])
  })
}

test('Umschaltertasten sind mindestens 44 px breit', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await open(page, '/verlauf', series(JUMP, [40, 41, 42]))
  await expect(page.getByTestId('history-trend')).toBeVisible()
  const widths = await page.locator('main [role=radio]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width))
  expect(widths.length).toBeGreaterThan(4)
  expect(Math.min(...widths)).toBeGreaterThanOrEqual(44)
})
