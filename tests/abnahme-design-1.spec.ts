import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'

/** Unabhängige Prüfung der neu gestalteten Ansichten (docs/design/PRUEFUNG-DESIGN-1.md). */

type Fall = [slug: string, tag: string, score: number, extra?: Record<string, unknown>]

/** Demobestand durch genau diese Messungen ersetzen; die Uhr steht fest. */
async function bestand(page: Page, faelle: Fall[]) {
  await page.clock.setFixedTime(new Date('2026-12-23T09:30:00'))
  await openDemo(page)
  await page.evaluate((list) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const athlet = store.athletes[0]
    const vorlagen = athlet.results
    athlet.assessments = []
    athlet.profile.testGoals = {}
    athlet.profile.competition = null
    athlet.results = list.map(([slug, tag, score, extra], i) => ({
      ...structuredClone(vorlagen.find((r: { testSlug: string }) => r.testSlug === slug) ?? vorlagen[0]),
      id: `design-${i}`,
      testSlug: slug,
      performedAt: `${tag}T10:00:00.000Z`,
      score,
      ...extra,
    }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'own')
  }, faelle)
}

async function oeffne(page: Page, pfad: string) {
  await page.goto(pfad, { waitUntil: 'domcontentloaded' })
  await page.locator('h1').first().waitFor()
}

const anderesVerfahren: Fall[] = [
  ['sprint_10m', '2026-06-01', 1.85, { protocol: { method: 'hand' } }],
  ['sprint_10m', '2026-09-01', 1.8, { protocol: { method: 'hand' } }],
  ['sprint_10m', '2026-12-20', 1.7, { protocol: { method: 'timing_gates' } }],
]
const nichtVergleichbar: Fall[] = [
  ['fv_profile_jump', '2026-06-01', 29, { values: {} }],
  ['fv_profile_jump', '2026-09-01', 30, { values: {} }],
  ['fv_profile_jump', '2026-12-20', 31, { values: {} }],
]

for (const [name, faelle, slug] of [
  ['anderes Messverfahren', anderesVerfahren, 'sprint_10m'],
  ['nicht vergleichbare Messung', nichtVergleichbar, 'fv_profile_jump'],
] as const) {
  test(`M1 Start: ${name} – die dritte Messung heisst nicht «Erste Messung»`, async ({ page }) => {
    await bestand(page, faelle)
    await oeffne(page, '/')
    await expect(page.getByTestId(`today-single-${slug}`)).toBeVisible()
    await expect(page.getByTestId(`today-single-${slug}`)).not.toContainText('Erste Messung')
  })

  test(`M2 Leistungsprofil: ${name} – kein «Erste Messung», kein «ab der zweiten»`, async ({ page }) => {
    await bestand(page, faelle)
    await oeffne(page, '/performance')
    await expect(page.getByTestId('perf-trend')).toBeVisible()
    await expect(page.getByTestId('perf-trend')).not.toContainText(/Erste Messung|Ab der zweiten/)
  })
}

const wenigerVersuche: Fall[] = (
  [['2026-02-01', 38, 3], ['2026-04-01', 39.5, 3], ['2026-06-01', 38.6, 3], ['2026-08-01', 39.9, 3], ['2026-10-01', 39, 3], ['2026-12-20', 45, 1]] as const
).map(([tag, wert, k]) => ['countermovement_jump', tag, wert, { attempts: Array.from({ length: k }, (_, i) => ({ value: wert - i * 0.1 })) }])

test('M3 Ergebnis: «bester Wert» bei anderer Zahl von Versuchen nennt diese an der Wertkarte', async ({ page }) => {
  await bestand(page, wenigerVersuche)
  await oeffne(page, '/ergebnis/design-5')
  const karte = page.getByTestId('result-value-card')
  await expect(karte.getByTestId('result-core')).toBeVisible()
  if (/bester Wert/.test(await karte.innerText())) await expect(karte).toContainText(/Versuch/)
})

test('M4 Leistungsprofil: bei anderer Zahl von Versuchen ist nicht die Messschwankung der Grund', async ({ page }) => {
  await bestand(page, wenigerVersuche)
  await oeffne(page, '/performance')
  await expect(page.getByTestId('perf-trend')).toContainText(/Versuch/)
})

test('M5 Start: der Wert einer Messung unter Vorbehalt steht nicht ohne Vorbehalt da', async ({ page }) => {
  await bestand(page, [['fv_profile_jump', '2026-09-01', 31, { values: {} }], ['grip_strength', '2026-12-01', 50]])
  await oeffne(page, '/')
  const karte = page.getByTestId('today-measure')
  await expect(karte).toBeVisible()
  if (/Zuletzt 31/.test(await karte.innerText())) await expect(karte).toContainText(/Vorbehalt/)
})

test('M6 Katalog: das geschlossene Filterblatt bleibt nach «Zurück» geschlossen', async ({ page }) => {
  await openDemo(page)
  await oeffne(page, '/diagnostik')
  await page.getByRole('link', { name: 'Filter' }).click()
  await page.getByTestId('catalog-sheet-apply').click()
  await expect(page.getByTestId('catalog-sheet')).toBeHidden()
  await page.locator('main a[href^="/tests/"]').first().click()
  await page.locator('h1').first().waitFor()
  await page.waitForTimeout(1000)
  await page.goBack()
  await expect(page.getByTestId('catalog-filter-open')).toBeAttached()
  await page.waitForTimeout(1500)
  await expect(page.getByTestId('catalog-sheet')).toBeHidden()
})

test('M9 Ergebnis: Achsenbeschriftungen überdecken sich bei 320 px und 200 % Schrift nicht', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await openDemo(page)
  const id = await page.evaluate(
    () => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results.find((r: { testSlug: string }) => r.testSlug === 'countermovement_jump').id,
  )
  await oeffne(page, `/ergebnis/${id}`)
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  await expect(page.getByTestId('result-value-card')).toBeVisible()
  await page.waitForTimeout(800)
  const treffer = await page.getByTestId('result-value-card').evaluate((karte) => {
    const boxen = [...karte.querySelectorAll('svg text')].map((t) => [t.textContent, t.getBoundingClientRect()] as const).filter(([, r]) => r.width > 0)
    return boxen.flatMap(([a, r], i) =>
      boxen.slice(i + 1).filter(([, s]) => r.left < s.right - 1 && s.left < r.right - 1 && r.top < s.bottom - 1 && s.top < r.bottom - 1).map(([b]) => `${a} / ${b}`),
    )
  })
  expect(treffer).toEqual([])
})
