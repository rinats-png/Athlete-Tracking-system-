import { expect, test, type Page } from '@playwright/test'
import { PUBLISHED_ERRORS, type PublishedError } from '../src/data/measurementError'
import { runInsights } from '../src/domain/insightEngine'
import { assessPerformance, judgedChange } from '../src/domain/performanceAssessment'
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

/** Ein Eintrag, wie ihn eine freigegebene Quelle hätte; nur für diese Prüfung, nicht im Bestand. */
const EINTRAG: PublishedError = {
  id: 'pruefwert', testSlug: 'vertical_jump_reach', sem: 0.97, review: 'zweitgelesen_mit_auflage', expertReviewed: false, sample: 41, retestDays: [7, 7], minEarlier: 2,
  procedure: { method: 'reach_height', variant: { takeOff: 1 }, bestOf: 2 },
  group: { sex: 'male', ageMin: 16, ageMax: 18, levels: null, disciplineIds: ['rugby'] },
  source: { title: 'Prüfquelle', doi: '10.0000/pruefung', license: 'CC BY 4.0' },
}

test('der nicht freigegebene Messfehler zur Reichhöhe steht nicht im Bestand', () => {
  expect(PUBLISHED_ERRORS.filter((e) => e.testSlug === 'vertical_jump_reach')).toEqual([])
})

test('das gemeinsame Urteil ist dasselbe wie am Ergebnis, mit und ohne Literaturwert', () => {
  const rs = reihe([48, 48, 53])
  const context = { sex: 'male' as const, birthDate: '2009-03-01', disciplineIds: ['rugby'] }
  for (const [published, urteil] of [[[EINTRAG], 'better'], [[], 'unknown_error']] as const) {
    expect(judgedChange(rs, rs[2], context, [...published]).verdict).toBe(urteil)
    expect(assessPerformance(rs, rs[2], { context, published: [...published] }).reliable.verdict ?? 'unknown_error').toBe(urteil)
  }
})

test('Verlauf: Liste und Karte urteilen über denselben Vergleich gleich', async ({ page }) => {
  await oeffnen(page, '/verlauf', reihe([48, 49, 48, 49, 56]))
  await expect(page.getByTestId('history-verdict')).toHaveAttribute('data-verdict', 'improved')
  await expect(page.getByTestId('development-comparison').first()).toHaveAttribute('data-verdict', 'better')
})

test('Bericht: trägt zum Urteil die Grenze wie das Ergebnis', async ({ page }) => {
  await oeffnen(page, '/bericht', reihe([48, 49, 48, 49, 56]))
  await expect(page.getByTestId('judged-limit').first()).toContainText(/\d\s?%/)
  await expect(page.locator('main')).not.toContainText('Messschwankung noch unbekannt')
})

test('Hinweis zur Bestleistung: ohne bekannte Schwankung weder «innerhalb» noch «ausserhalb»', () => {
  const lauf = (werte: number[]) =>
    runInsights({ today: '2026-09-20', results: reihe(werte), profile: { sex: 'male', birthDate: '2009-03-01' }, diary: [], workouts: [], axes: [], assessments: [], observations: [], meals: [], decisions: [], can: () => true } as never, [])
      .active.find((i) => i.ruleId === 'performance_pr')?.whyNow
  expect(lauf([48, 49])).toBe('pr_noise_unknown')
})
