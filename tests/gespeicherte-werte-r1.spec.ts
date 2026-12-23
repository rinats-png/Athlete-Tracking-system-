import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'
import { droppedKeys, underCurrentRules } from '../src/domain/storedRules'
import { incomparableReason } from '../src/domain/protocolMatch'
import { assessQuality } from '../src/domain/dataQuality'
import { swimCssIssue } from '../src/domain/entryHints'
import type { StoredResult } from '../src/lib/store/localStore'

// Gegenprüfung R1 (B2–B6).

const erg = (testSlug: string, values: Record<string, number>, metrics: Record<string, number>, score: number) =>
  ({ id: 'r', testSlug, values, metrics, score, ageYears: 30, sex: 'male', bodyWeightKg: 75, performedAt: '2026-05-01T10:00:00Z', attempts: [] }) as unknown as StoredResult

test('B2: fehlt eine Pflichteingabe, bleibt die Zahl sichtbar, aber ohne Vergleich', () => {
  const r = erg('swim_css_test', { time400S: 340 }, { css_pace_s_100m: 70 }, 70)
  expect(underCurrentRules(r).score).toBe(70)
  expect(incomparableReason(r)).toBe('quality.unverifiable')
  expect(assessQuality(r)).toMatchObject({ status: 'incomplete' })
  expect(assessQuality(r).reasons).toContain('quality.unverifiable')
  expect(incomparableReason(erg('swim_css_test', { time400S: 340, time200S: 160 }, { css_pace_s_100m: 90 }, 90))).toBeNull()
})

test('B3: Sprungprofil ohne gespeichertes Körpergewicht bleibt unangetastet', () => {
  const r = { ...erg('fv_profile_jump', { pushOffCm: 40, sjHeight0Cm: 45, load1Kg: 20, sjHeight1Cm: 40, load2Kg: 40, sjHeight2Cm: 34 }, { pmax_w_per_kg_fv: 25.7 }, 25.7), bodyWeightKg: null }
  expect(underCurrentRules(r)).toBe(r)
})

test('B4: Cooper unter der Nullstelle nennt die entfallene Kennzahl', () => {
  const sicht = underCurrentRules(erg('cooper_12min', { distanceM: 400 }, { vo2max_ml_kg_min: 1.5 }, 400))
  expect(droppedKeys(sicht)).toEqual(['vo2max_ml_kg_min'])
})

test('B5: genau 3,5-fache Zeit ist noch gültig', () => {
  for (const t200 of [80, 86, 97, 101, 105, 123, 157, 193, 210, 301, 386, 387, 420]) expect(swimCssIssue(3.5 * t200, t200), String(t200)).toBeNull()
})

test('B6: Ermüdung aus unmöglichen Eingaben entfällt, ohne erste 30 s bleibt alles', () => {
  const alt = erg('jjapt', { reps: 20, repsFirst30: 30 }, { fatigue_index_percent: 100 }, 20)
  expect(underCurrentRules(alt).metrics.fatigue_index_percent).toBeUndefined()
  expect(underCurrentRules(alt).score).toBe(20)
  const ohne = erg('jjapt', { reps: 20 }, { fatigue_index_percent: 40 }, 20)
  expect(underCurrentRules(ohne)).toBe(ohne)
})

test('Critical Speed mit negativem D′ entfällt', () => {
  const sicht = underCurrentRules(erg('critical_speed_run', { run1DistanceM: 1000, run1Seconds: 300, run2DistanceM: 3000, run2Seconds: 600 }, { critical_speed_m_s: 6.667, d_prime_m: -1000 }, 6.667))
  expect(sicht.score).toBeNull()
})

test('B1: entfallene Ergebnisse stehen mit Grund in der Liste und unter der Kurve', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    s.athletes[0].results = [['2026-10-01', 340, 160, 90], ['2026-11-01', 330, 158, 86], ['2026-12-01', 300, 160, 70]].map(([d, t400, t200, pace], i) => ({
      id: `r${i}`, testSlug: 'swim_css_test', performedAt: `${d}T11:00:00.000Z`, values: { time400S: t400, time200S: t200 }, metrics: { css_pace_s_100m: pace },
      score: pace, ageYears: 30, sex: 'male', attempts: [], createdAt: `${d}T11:00:00.000Z`,
    }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.goto('/verlauf/werte', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('history-without-value').locator('li')).toHaveCount(1)
  await expect(page.getByTestId('history-without-value')).toContainText('früheren Regel')
  await expect(page.getByTestId('history-dropped')).toBeVisible()
})
