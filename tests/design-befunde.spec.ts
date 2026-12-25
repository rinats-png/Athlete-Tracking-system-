import { expect, test, type Page } from '@playwright/test'
import { resetState, openComparisons } from './helpers'
import { emptyData } from '../src/lib/store/schema'
import type { StoredResult } from '../src/lib/store/localStore'

/** Gestaltung nach der Gegenprüfung: Ergebnis, Verlauf, Einseiter, Erinnerungen. Fiktive Daten. */
const at = (i: number) => new Date(Date.UTC(2026, 0, 1 + i * 30, 10)).toISOString()
const series = (slug: string, values: number[], over: Record<string, unknown> = {}) =>
  values.map((score, i) => ({
    id: `${slug}-${i}`, testSlug: slug, performedAt: at(i), values: {}, metrics: {}, score,
    bodyWeightKg: 75, ageYears: null, sex: null, assessmentId: null, attempts: [], attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, photo: null, createdAt: at(i), ...over,
  }) as unknown as StoredResult)
const JUMP = 'countermovement_jump'
const GRUND = 'Für dieses Ergebnis liegt kein auswertbarer Wert vor.'
// Griffkraft hat erst mit der Haltung (sitzend) eine Vergleichsgruppe.
const GRIP = { metrics: { gripKg: 52 }, values: { posture: 1 } }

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

test('Einseiter 320: Testnamen stehen in Wörtern, nicht Buchstabe unter Buchstabe', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await open(page, '/einseiter', [...series(JUMP, [40, 42]), ...series('cooper_12min', [2800, 2900])])
  const cell = page.getByRole('cell', { name: 'Countermovement Jump' }).first()
  const box = (await cell.boundingBox())!
  expect(box.width).toBeGreaterThan(150)
  expect(box.height).toBeLessThan(60)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})

test('Messschwankung: Verlauf und Ergebnis nennen dieselbe Zahl, mit Komma', async ({ page }) => {
  const results = series(JUMP, [40, 41, 40, 41, 52])
  await open(page, `/ergebnis/${JUMP}-4`, results)
  const onResult = (await card(page).innerText()).match(/±([\d,.]+)\s%/)![1]
  expect(onResult).toContain(',')
  await page.goto('/verlauf')
  await expect(page.getByTestId('history-trend').locator('.deep-card')).toContainText(`±${onResult}`)
})

test('Älteres Ergebnis: die Wertkarte zeigt keine späteren Messungen', async ({ page }) => {
  await open(page, `/ergebnis/${JUMP}-1`, series(JUMP, [40, 41, 42]))
  await expect(card(page)).toContainText('31. Jan. 2026')
  await expect(card(page)).not.toContainText('02. März 2026')
})

test('Kein Urteil aus einem Literaturwert, solange die App die Ausführung nicht erfasst: Ergebnis und Verlauf sagen dasselbe', async ({ page }) => {
  await open(page, '/ergebnis/ift_30_15-2', series('ift_30_15', [18, 18, 19.5]), { birthDate: '2006-06-01', disciplineId: 'football' })
  await expect(card(page)).toContainText('noch unbekannt')
  await expect(card(page)).not.toContainText(/Literaturwert|Besser/)
  await page.goto('/verlauf')
  const deep = page.getByTestId('history-trend').locator('.deep-card')
  await expect(deep).toContainText('noch unbekannt')
  await expect(deep).not.toContainText('Literaturwert')
})

test('Etikett nennt seinen Bezug, das Urteil auf /performance den seinen', async ({ page }) => {
  await open(page, `/ergebnis/${JUMP}-4`, series(JUMP, [40, 41, 40, 41, 52]))
  await expect(card(page)).toContainText('zuletzt')
  await page.goto('/verlauf')
  await expect(page.getByTestId('history-trend').locator('.deep-card')).toContainText('seit der ersten')
  await page.goto('/performance')
  await expect(page.getByTestId('perf-trend')).toContainText('zum Mittel der 4 davor')
  await expect(page.getByTestId('perf-trend-diff')).toContainText('zuletzt')
  await expect(page.getByTestId('perf-trend')).toContainText('Mehr ist besser')
})

test('Etikett rundet wie der Vergleichsblock', async ({ page }) => {
  await open(page, `/ergebnis/${JUMP}-1`, series(JUMP, [40, 41.3]))
  await expect(page.getByTestId('self-comparison')).toContainText('+1,3 cm')
  await expect(card(page)).toContainText('+1,3 cm')
})

test('Ein einziger Verlauf am Ergebnis, mit Achsenwerten', async ({ page }) => {
  await open(page, `/ergebnis/${JUMP}-4`, series(JUMP, [40, 41, 40, 41, 52]))
  await openComparisons(page)
  await expect(page.getByTestId('development')).toBeVisible()
  await expect(page.locator('main svg[role="img"]:has(polygon), main .deep-card svg:has(polyline)')).toHaveCount(1)
  await expect(card(page).locator('svg text').first()).toBeVisible()
})

test('Vorbehalte stehen direkt unter der Wertkarte, in jeder Ansicht; ohne Einstufung steht der Grund genau einmal da', async ({ page }) => {
  await open(page, '/ergebnis/cooper_12min-0', series('cooper_12min', [2800]), { birthDate: null })
  const note = page.getByTestId('result-quality')
  for (const view of ['Entwicklung', 'Ziele', 'Vergleich']) {
    await page.getByRole('radio', { name: view }).click()
    await expect(note).toBeVisible()
    // Die Reiter stehen oben, der Vorbehalt vor allem Weiteren. Beim Reiterwechsel wird neu gezeichnet: warten.
    await expect(async () => {
      const [n, views] = [await note.boundingBox(), await page.getByRole('radiogroup', { name: 'Ansicht' }).first().boundingBox()]
      expect(n!.y).toBeGreaterThan(views!.y)
    }).toPass()
  }
  // Ohne Vergleichsgruppe gibt es keine Stufenskala; der Grund ist ohne Aufklappen zu lesen.
  await page.getByRole('radio', { name: 'Entwicklung' }).click()
  await expect(page.getByTestId('result-views').getByText(GRUND)).toHaveCount(1)
  await expect(page.locator('main').getByText(GRUND)).toBeVisible()
})

test('Altersgruppe: die Spanne der Quelle steht da', async ({ page }) => {
  await open(page, '/ergebnis/grip_strength-0', series('grip_strength', [52], GRIP))
  await page.getByRole('radio', { name: 'Vergleich' }).click()
  await page.getByRole('radio', { name: 'Altersgruppe' }).click()
  await expect(page.getByTestId('age-range')).toHaveText(/\d+.*Jahre|keine Altersspanne/)
})

test('Fokus folgt nach der Referenzkarte auf den Umschalter', async ({ page }) => {
  await open(page, '/ergebnis/grip_strength-1', series('grip_strength', [50, 52], GRIP))
  await page.locator('button:has([data-testid="result-standing"])').click()
  await expect(page.locator('[role="radio"][aria-checked="true"]').first()).toBeFocused()
})

test('Sekundenwerte als Zeit: keine Einheit «s» daneben, Überschriften ohne Sprung', async ({ page }) => {
  await open(page, '/verlauf', series('grip_hang_time', [62, 71, 78]))
  await expect(page.getByTestId('history-trend').locator('.deep-card')).not.toContainText(/(^|\n)s ·/)
  await page.goto('/ergebnis/grip_hang_time-2')
  await openComparisons(page)
  await expect(page.getByTestId('development')).toBeVisible()
  const levels = await page.locator('main :is(h1,h2,h3,h4)').evaluateAll((els) => els.map((e) => Number(e.tagName[1])))
  for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1)
})

test('Erinnerungen nl 320: kein Querlauf', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await open(page, '/verlauf/erinnerungen', [...series(JUMP, [40]), ...series('cooper_12min', [2800]), ...series('back_squat_1rm', [140])])
  await page.evaluate(() => localStorage.setItem('kydon.locale', 'nl'))
  await page.reload()
  await expect(page.locator('main h1').first()).toBeVisible()
  expect(await page.evaluate(() => Math.max(...[...document.querySelectorAll('main *')].filter((e) => !e.closest('[class*=overflow-x]')).map((e) => e.getBoundingClientRect().right)) - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})

test('Breit: die Verlaufslinie auf /performance bleibt flach', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, '/performance', series(JUMP, [40, 41, 44]))
  expect((await page.getByTestId('perf-trend').locator('svg:has(polyline)').boundingBox())!.height).toBeLessThanOrEqual(160)
})

test('Kalender 320: jeder Tag ist mindestens 44 px breit', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await open(page, '/verlauf/kalender', series(JUMP, [40]))
  expect((await page.locator('button[aria-pressed]').first().boundingBox())!.width).toBeGreaterThanOrEqual(44)
})

/** Nur Text vergrößern: jede berechnete Schriftgröße verdoppeln, auch die in px gesetzten. */
for (const url of [`/ergebnis/${JUMP}-4`, '/performance', '/analyse', '/verlauf']) {
  test(`Text auf 200 % bei 390: kein Querlauf auf ${url}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page, url, series(JUMP, [40, 41, 40, 41, 52]), { disciplineId: 'judo' })
    await page.waitForLoadState('networkidle')
    await page.evaluate(() => {
      const sizes = [...document.querySelectorAll<HTMLElement>('body *')].filter((e) => e.style).map((e) => [e, parseFloat(getComputedStyle(e).fontSize)] as const)
      for (const [e, s] of sizes) e.style.setProperty('font-size', `${s * 2}px`, 'important')
    })
    await page.waitForTimeout(300)
    const over = await page.evaluate(() => {
      const w = document.documentElement.clientWidth
      return { page: document.documentElement.scrollWidth - w, who: [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > w + 1 && !e.closest('[class*=overflow-x]') && ![...e.children].some((c) => c.getBoundingClientRect().right > w + 1)).slice(0, 5).map((e) => `${e.tagName} ${String((e as HTMLElement).className).slice(0, 80)} «${e.textContent?.slice(0, 30)}»`) }
    })
    expect(over.page, over.who.join(' | ')).toBeLessThanOrEqual(0)
  })
}

test('Einseiter nennt, womit die Achsen gezählt sind', async ({ page }) => {
  await open(page, '/einseiter', series(JUMP, [30, 32]))
  await expect(page.getByTestId('onepager-basis')).toContainText('Bestleistung')
})

test('Bericht: die Vergleichsgruppe bricht um, die Spalte Qualität bleibt auf dem Blatt', async ({ page }) => {
  await open(page, '/bericht', series(JUMP, [30, 32]))
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.report-table .num > span').first()).toHaveCSS('white-space', 'normal')
})
