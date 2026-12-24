import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { emptyData } from '../src/lib/store/schema'
import type { StoredResult } from '../src/lib/store/localStore'
import { baselineComparisons } from '../src/domain/analytics'
import { resetState } from './helpers'
import { messung } from './trainerDemo'

/** Unabhängige Nachprüfung der Behebung 7 (docs/design/NACHPRUEFUNG-BEHEBUNG-7.md). Nur erfundene Daten. */

const sprint = (s: number, tage: number, id: string, abbruch = '', method = '') => {
  const r = messung('sprint_30m', { durationSeconds: s }, tage, id)
  r.protocol = { ...r.protocol!, abortReason: abbruch, ...(method ? { method: method as never } : {}) }
  return r
}
/** Ruhend: alter Rückschritt (30 m), altes offenes Ziel (10 m); dazu aktuelle Sprünge. */
const ruhend = () => [
  ...[4.0, 4.01, 4.0, 4.01, 4.8].map((s, i) => sprint(s, 150 + (4 - i) * 30, `r${i}`)),
  messung('sprint_10m', { durationSeconds: 2.2 }, 160, 'z1'), messung('sprint_10m', { durationSeconds: 2.1 }, 130, 'z2'),
  messung('countermovement_jump', { jumpHeightCm: 33 }, 15, 'c1'), messung('countermovement_jump', { jumpHeightCm: 34 }, 5, 'c2'),
]

async function seed(page: Page, results: StoredResult[], testGoals: Record<string, number> = {}) {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1995-01-01', testGoals })
  data.athletes[0].results = [...results].sort((a, b) => b.performedAt.localeCompare(a.performedAt))
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
  }, data)
}

async function oeffne(page: Page, pfad: string) {
  await page.goto(pfad, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main h1').first()).toBeVisible()
}

test('Abbruch als erster Versuch ist nie Ausgangswert', async ({ page }) => {
  const werte = [sprint(9, 60, 'x', 'Sturz'), sprint(4.3, 30, 'b1'), sprint(4.2, 5, 'b2')]
  expect(baselineComparisons(werte).map((c) => [c.baseline.id, c.current.id])).toEqual([['b1', 'b2']])
  await seed(page, werte)
  await oeffne(page, '/ergebnis/b1')
  await expect(page.getByTestId('result-value-card')).toContainText('Ausgangswert')
  await oeffne(page, '/ergebnis/x')
  await expect(page.getByTestId('result-value-card')).toContainText('kein Ausgangswert')
  for (const pfad of ['/', '/performance', '/analyse', '/uebersicht']) {
    await oeffne(page, pfad)
    expect(await page.locator('main').innerText(), pfad).not.toMatch(/(Vorher|Ausgangswert:?|Bestwert:?)\s*9,0/)
  }
})

test('Bericht und Einseiter nennen ruhendes Ziel und ruhenden Rückschritt', async ({ page }) => {
  await seed(page, ruhend(), { sprint_10m: 1.8 })
  await oeffne(page, '/bericht')
  await expect(page.getByTestId('ruhend-ziel-sprint_10m')).toContainText('zu alt')
  await expect(page.getByTestId('ruhend-rueckschritt-sprint_30m')).toContainText('zu alt')
})

for (const breite of [320, 390, 1440]) {
  for (const thema of ['light', 'dark'] as const) {
    test(`Sicht ${breite} ${thema}: Start, Leistungsprofil, Analyse, Übersicht`, async ({ page }, info) => {
      test.setTimeout(120_000)
      await page.setViewportSize({ width: breite, height: breite > 1000 ? 900 : 800 })
      await seed(page, ruhend(), { sprint_10m: 1.8 })
      await page.evaluate((th) => localStorage.setItem('kydon.theme', th), thema)
      for (const pfad of ['/', '/performance', '/analyse', '/uebersicht']) {
        await oeffne(page, pfad)
        if (pfad === '/') await expect(page.getByTestId('athlete-today')).toContainText('zu alt')
        else {
          await expect(page.getByTestId('ruhend-ziel-sprint_10m')).toContainText('zu alt')
          await expect(page.getByTestId('ruhend-rueckschritt-sprint_30m')).toContainText('zu alt')
          await expect(page.locator('main')).not.toContainText(/Keine offenen Ziele|Kein belegter Rückschritt|Setze bei einem Test ein Ziel/)
        }
        await page.waitForTimeout(1200)
        await page.screenshot({ path: info.outputPath(`${pfad === '/' ? 'start' : pfad.slice(1)}-${breite}-${thema}.png`), fullPage: true })
        expect(await page.evaluate(() => document.documentElement.scrollWidth), pfad).toBeLessThanOrEqual(breite)
        expect((await new AxeBuilder({ page }).include('main').analyze()).violations.map((v) => v.id), pfad).toEqual([])
      }
    })
  }
}

test('056 Reiter «Ziele»: das ruhende Ziel trägt Grund und Datum', async ({ page }) => {
  await seed(page, ruhend(), { sprint_10m: 1.8 })
  await oeffne(page, '/performance')
  await page.getByRole('radio', { name: 'Ziele' }).click()
  await expect(page.getByTestId('bezug-ziel-ruht').first()).toContainText('zu alt')
})

// Befund: im Feld «Wieder zu testen» (Analyse, Übersicht) steht dieselbe Überschrift zweimal.
test.fail('Analyse: «Wieder zu testen» steht im Schwerpunkte-Feld nur einmal als Überschrift', async ({ page }) => {
  await seed(page, ruhend(), { sprint_10m: 1.8 })
  await oeffne(page, '/analyse')
  await expect(page.getByTestId('ruhend-ziel-sprint_10m')).toBeVisible()
  await expect(page.getByTestId('schwerpunkte').getByRole('heading', { name: 'Wieder zu testen' })).toHaveCount(1)
})
