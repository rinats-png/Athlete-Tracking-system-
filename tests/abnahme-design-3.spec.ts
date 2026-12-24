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

// Neue Messungen desselben Tages bekommen einen späteren Zeitpunkt (tests/gleicher-tag.spec.ts).
// Das nachträgliche Ändern des Messtags behält dagegen die Uhrzeit: beide stehen dann auf 12:00.
test('N1 Datum ändern auf einen belegten Tag: nur eine der beiden Messungen ist der Ausgangswert', async ({ page }) => {
  await bestand(page, [
    ['countermovement_jump', '2026-12-23T11:00:00.000Z', 40],
    ['countermovement_jump', '2026-12-22T11:00:00.000Z', 38],
  ])
  await oeffne(page, '/ergebnis/nach-0')
  await page.getByRole('button', { name: 'Wert korrigieren' }).click()
  await page.getByLabel('Messtag').fill('2026-12-22')
  await page.getByRole('button', { name: 'Korrektur speichern' }).click()
  await expect(page.getByText('Gespeichert.').first()).toBeVisible()
  let ausgangswerte = 0
  for (const id of ['nach-0', 'nach-1']) {
    await oeffne(page, `/ergebnis/${id}`)
    const karte = page.getByTestId('result-value-card')
    await expect(karte).toBeVisible()
    if ((await karte.textContent())!.includes('Ausgangswert')) ausgangswerte++
  }
  expect(ausgangswerte).toBe(1)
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

test('N5 Testvorbereitung: der Abbruchsatz eines früheren Versuchs steht nicht bezugslos unter dem gültigen Wert', async ({ page }) => {
  await bestand(page, [
    ['back_squat_1rm', '2026-12-22T11:00:00.000Z', 30, { protocol: ABBRUCH }],
    ['back_squat_1rm', '2026-12-20T11:00:00.000Z', 100, { protocol: { ...ABBRUCH, abortReason: '' } }],
  ])
  await oeffne(page, '/tests/back_squat_1rm/details')
  await expect(page.getByTestId('test-last')).toContainText('100')
  await expect(page.getByTestId('test-last').getByText('Der Versuch wurde abgebrochen.', { exact: true })).toHaveCount(0)
})
