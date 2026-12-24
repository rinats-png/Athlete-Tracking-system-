import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'

/** Unabhängige Nachprüfung der neu gestalteten Ansichten (docs/design/NACHPRUEFUNG-DESIGN-1.md). */

type Fall = [slug: string, zeit: string, score: number, extra?: Record<string, unknown>]

const ABBRUCH = { version: '1.0', method: 'direct_1rm', tester: '', deviation: '', abortReason: 'Wade gezogen', invalidAttempts: [] }

/** Demobestand durch genau diese Messungen ersetzen; die Uhr steht fest. Reihenfolge wie beim Speichern. */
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
    athlet.results = list.map(([slug, zeit, score, extra], i) => ({
      ...structuredClone(vorlagen.find((r: { testSlug: string }) => r.testSlug === slug) ?? vorlagen[0]),
      id: `nach-${i}`,
      testSlug: slug,
      performedAt: zeit,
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

// Jede Messung eines Tages wird mit 12:00 Uhr gespeichert (TestRunScreen): zwei heutige haben dieselbe Zeit.
const zweiHeute: Fall[] = [
  ['countermovement_jump', '2026-12-23T12:00:00.000Z', 38],
  ['countermovement_jump', '2026-12-23T12:00:00.000Z', 40],
]

test('N1 Start: von zwei heutigen Messungen steht die zuletzt erfasste, nicht die erste als «Erste Messung»', async ({ page }) => {
  await bestand(page, zweiHeute)
  await oeffne(page, '/')
  await expect(page.getByTestId('today-changes')).toContainText('40 cm')
})

test('N1 Ergebnis: die zweite heutige Messung ist nicht noch einmal der Ausgangswert', async ({ page }) => {
  await bestand(page, zweiHeute)
  await oeffne(page, '/ergebnis/nach-1')
  await expect(page.getByTestId('result-core')).toBeVisible()
  await expect(page.getByTestId('result-value-card')).not.toContainText('Ausgangswert')
})

const nurAbbruch: Fall[] = [['back_squat_1rm', '2026-12-23T12:00:00.000Z', 22, { protocol: ABBRUCH }]]

test('N2 Ergebnis: ein abgebrochener Versuch wird nicht als Ausgangswert gefeiert', async ({ page }) => {
  await bestand(page, nurAbbruch)
  await oeffne(page, '/ergebnis/nach-0')
  await expect(page.getByTestId('result-value-card')).toBeVisible()
  await expect(page.getByTestId('result-value-card')).not.toContainText('persönlicher Ausgangswert')
})

test('N2 Start: ein abgebrochener Versuch ist kein «Start gemacht»', async ({ page }) => {
  await bestand(page, nurAbbruch)
  await oeffne(page, '/')
  await expect(page.getByTestId('athlete-today')).toBeVisible()
  await expect(page.getByTestId('athlete-today')).not.toContainText(/Dein Start ist gemacht|Erste Messung, Ausgangswert/)
})

test('N2 Testvorbereitung: «Dein letzter Wert» nennt den Abbruch', async ({ page }) => {
  await bestand(page, nurAbbruch)
  await oeffne(page, '/tests/back_squat_1rm/details')
  await expect(page.getByTestId('test-last')).toContainText('22')
  await expect(page.getByTestId('test-last')).toContainText(/abgebrochen|Abbruch/i)
})

test('N3 Testvorbereitung: die Kennzeile nennt keinen Bereich doppelt', async ({ page }) => {
  await openDemo(page)
  await oeffne(page, '/tests/loaded_march/details')
  const zeile = (await page.locator('h1').locator('xpath=preceding-sibling::*[1]').textContent()) ?? ''
  const teile = zeile.split('/').map((s) => s.trim().toLowerCase())
  expect(teile).toEqual([...new Set(teile)])
})

test('M14 Leistungsprofil: eine hervorgehobene Hauptaktion', async ({ page }) => {
  await openDemo(page)
  await oeffne(page, '/performance')
  await expect(page.getByTestId('perf-trend')).toBeVisible()
  await expect(page.locator('main .k-action, main [class*="var(--k-action)"]').first()).toBeVisible()
})
