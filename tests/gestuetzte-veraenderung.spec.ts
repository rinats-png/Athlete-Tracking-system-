import { expect, test } from '@playwright/test'
import { baselineComparisons } from '../src/domain/analyticsCompare'
import { coachProof } from '../src/domain/coachProof'
import { mondayBrief } from '../src/domain/mondayBrief'
import { assessPerformance } from '../src/domain/performanceAssessment'
import { changeCounts, recentChanges } from '../src/domain/performanceView'
import { ratingContextOf } from '../src/domain/referenceSelection'
import { goalProgress } from '../src/domain/testGoal'
import { yearReview } from '../src/domain/yearReview'
import { emptyData } from '../src/lib/store/schema'
import type { StoredData, StoredResult } from '../src/lib/store/localStore'
import { messung, openStore } from './trainerDemo'

/**
 * VER-2: Eine Veränderung, die die Wiederholung stützt, darf danach nicht als
 * «innerhalb der Schwankung» erscheinen (docs/sprint/GESTUETZTE-VERAENDERUNG.md).
 * Die Fälle sind absichtlich rot, bis über die Regel entschieden ist.
 */

const HEUTE = new Date('2026-06-15T12:00:00.000Z')
const VORHER = [2700, 2710, 2690, 2705, 2695]
const reihe = (werte: number[]): StoredResult[] =>
  werte.map((v, i) => {
    const at = new Date(HEUTE.getTime() - (1 + (werte.length - 1 - i) * 10) * 86_400_000).toISOString()
    return { ...messung('cooper_12min', { distanceM: v }, 0, `c-${i}`), performedAt: at, createdAt: at }
  })
const ZWEITE = [...VORHER, 2200, 2190]
const DRITTE = [...ZWEITE, 2195]
const athlet = (results: StoredResult[]) => ({ ...emptyData().athletes[0], results })
const bestand = (results: StoredResult[]): StoredData => {
  const d = emptyData()
  d.athletes[0].results = results
  d.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  return d
}
const woche = (results: StoredResult[]) =>
  mondayBrief({ athlete: { profile: emptyData().athletes[0].profile, results, workouts: [], diary: [] }, reminders: { remindersEnabled: false, reminderIntervalDays: {} } }, HEUTE).facts.map((f) => f.key)

test('Ausgangslage: die Bewertung kennt die Stützung schon', () => {
  const context = ratingContextOf(emptyData().athletes[0].profile)
  const a = assessPerformance(reihe(ZWEITE), reihe(ZWEITE).at(-1)!, { context })
  expect(a.previousConfirmation).toBe('confirmed')
  expect(a.trend?.label).toBe('declining')
})

for (const [name, werte] of [['zweite', ZWEITE], ['dritte', DRITTE]] as const) {
  test.describe(`${name} Messung auf dem neuen Niveau`, () => {
    test('Wochenbericht und Montagsbrief sagen nicht «innerhalb der Schwankung»', () => {
      expect(woche(reihe(werte))).not.toContain('allWithin')
    })
    test('Letzte Veränderungen und ihre Zählung nennen den Rückgang', () => {
      expect(changeCounts(recentChanges(reihe(werte)))).toMatchObject({ worse: 1 })
    })
    test('Jahresrückblick und Trainernachweis zählen den Rückgang', () => {
      expect(yearReview(reihe(werte), [], 2026).situations).toMatchObject({ drop: 1, within: 0 })
      expect(coachProof([athlet(reihe(werte))], HEUTE)).toMatchObject({ totalDrops: 1, totalWithinNoise: 0 })
    })
    test('Vergleich mit dem Anfang und Ziel nennen den Rückgang', () => {
      expect(baselineComparisons(reihe(werte))[0]).toMatchObject({ judged: { verdict: 'worse' } })
      expect(goalProgress(reihe(werte), 'cooper_12min', 3000)?.sinceStart).toBe('worse')
    })
    test('Woche und Jahr am Bildschirm verneinen die Veränderung nicht', async ({ page }) => {
      await page.clock.setFixedTime(HEUTE)
      await openStore(page, bestand(reihe(werte)))
      await page.goto('/woche')
      await expect(page.locator('main')).toContainText('Veränderung der Woche')
      await expect.soft(page.locator('main')).not.toContainText(/Kein beurteilter Test hat sich/)
      await page.goto('/analyse/jahr')
      await expect(page.getByTestId('year-development')).toBeVisible()
      await expect.soft(page.getByTestId('year-development')).not.toContainText(/innerhalb|keine Veränderung über/i)
    })
  })
}

test('Gegenprobe: zurück auf dem alten Niveau bleibt «innerhalb»', () => {
  const r = reihe([...VORHER, 2200, 2700])
  expect(woche(r)).toContain('allWithin')
  expect(yearReview(r, [], 2026).situations).toMatchObject({ within: 1, drop: 0 })
})
