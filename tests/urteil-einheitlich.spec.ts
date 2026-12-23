import { expect, test, type Page } from '@playwright/test'
import { runInsights } from '../src/domain/insightEngine'
import type { StoredResult } from '../src/lib/store/localStore'
import { emptyData } from '../src/lib/store/schema'
import { resetState } from './helpers'

/** Derselbe Vergleich heisst in Verlauf, Ergebnis, Bericht und Hinweisen dasselbe. Erfundene Messungen. */
const reihe = (werte: number[]) =>
  werte.map((v, i) => ({
    id: `u${i}`, testSlug: 'vertical_jump_reach', performedAt: new Date(Date.UTC(2026, 8, 1 + i * 14, 9)).toISOString(), createdAt: '2026-09-01T09:00:00.000Z',
    values: { jumpHeightCm: v, takeOff: 1 }, metrics: {}, score: v, bodyWeightKg: 80, ageYears: null, sex: null, assessmentId: null, photo: null,
    attempts: [{ jumpHeightCm: v - 1 }, { jumpHeightCm: v }, { jumpHeightCm: v - 2 }], attemptSelection: 'best',
    protocol: { version: null, method: 'reach_height', tester: 'A', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: 'Kreide an der Wand', trainingStatus: '' },
  })) as unknown as StoredResult[]

async function oeffnen(page: Page, pfad: string, rs: StoredResult[]) {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '2009-03-01', disciplineId: 'rugby' })
  data.athletes[0].results = rs
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
    localStorage.setItem('kydon.locale', 'de')
  }, data)
  await page.goto(pfad, { waitUntil: 'domcontentloaded' })
}

test('Verlauf: Liste und Karte urteilen über denselben Vergleich gleich', async ({ page }) => {
  await oeffnen(page, '/verlauf', reihe([48, 48, 53]))
  await expect(page.getByTestId('history-verdict')).toHaveAttribute('data-verdict', 'improved')
  await expect(page.getByTestId('development-comparison').first()).toHaveAttribute('data-verdict', 'better')
})

test('Bericht: trägt Urteil, Grenze und Herkunft wie das Ergebnis', async ({ page }) => {
  await oeffnen(page, '/bericht', reihe([48, 48, 53]))
  const grenze = page.getByTestId('judged-limit').first()
  await expect(grenze).toContainText(/5,6\s?%/)
  await expect(grenze.getByRole('link')).toHaveAttribute('href', /v33i1a12220/)
  await expect(page.locator('main')).not.toContainText('Messschwankung noch unbekannt')
})

test('Hinweis zur Bestleistung: ohne bekannte Schwankung weder «innerhalb» noch «ausserhalb»', () => {
  const lauf = (werte: number[]) =>
    runInsights({ today: '2026-09-20', results: reihe(werte), profile: { sex: 'male', birthDate: '2009-03-01' }, diary: [], workouts: [], axes: [], assessments: [], observations: [], meals: [], decisions: [], can: () => true } as never, [])
      .active.find((i) => i.ruleId === 'performance_pr')?.whyNow
  expect(lauf([48, 49])).toBe('pr_noise_unknown')
})
