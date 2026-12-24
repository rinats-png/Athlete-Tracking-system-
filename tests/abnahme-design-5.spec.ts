import { expect, test, type Page } from '@playwright/test'
import { resetState } from './helpers'
import { emptyData } from '../src/lib/store/schema'
import { messung } from './trainerDemo'
import { coreStatement, previousVerdictOf, standingOf } from '../src/domain/coreStatement'
import { assessPerformance } from '../src/domain/performanceAssessment'
import { incomparableReason } from '../src/domain/protocolMatch'
import { axisGoal, focusWithoutComparison, goalRows } from '../src/domain/profilBezug'
import { startFocus } from '../src/domain/startFocus'
import type { StoredResult } from '../src/lib/store/localStore'

/**
 * Fachliche Gegenprüfung der Änderungen in src/domain (docs/design/FACHPRUEFUNG-DESIGN.md).
 * Jeder Fall beschreibt einen belegten Mangel und ist rot, solange er besteht. Nur erfundene Daten.
 */

const ctx = { sex: 'male' as const, birthDate: '1995-01-01', disciplineIds: [] }
const sprint = (s: number, tage: number, id: string, abbruch = '') => {
  const r = messung('sprint_30m', { durationSeconds: s }, tage, id)
  r.protocol = { ...r.protocol!, abortReason: abbruch }
  return r
}
const kern = (all: StoredResult[], x: StoredResult) => {
  const a = assessPerformance(all, x, { context: ctx })
  return coreStatement({ assessment: a, goalReached: false, previousVerdict: previousVerdictOf(all, x, a, ctx), notComparable: incomparableReason(x) != null })
}
const reminders = { remindersEnabled: true, reminderIntervalDays: {} }
/** Vier gleichmässige Werte, dann ein belegter Rückschritt. */
const rueckschritt = () => [sprint(4.0, 150, 'a'), sprint(4.01, 120, 'b'), sprint(4.0, 90, 'c'), sprint(4.01, 60, 'd'), sprint(4.8, 30, 'e')]

async function seed(page: Page, results: StoredResult[], route: string) {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1995-01-01' })
  data.athletes[0].results = results
  await page.evaluate((store) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
  }, data)
  await page.goto(route, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main h1').first()).toBeVisible()
}

test.describe('M1: eine abgebrochene Messung ist kein Ausgangswert', () => {
  test('Kernsatz und Stellung', () => {
    const ab = sprint(3.9, 1, 'ab', 'Krampf')
    expect(standingOf([ab], ab)).toBe('notComparable')
    expect(kern([ab], ab)).toEqual({ key: 'notComparable', celebrate: false })
  })

  test('Startseite: nur abgebrochen ist keine «erste Messung»', () => {
    const ab = sprint(3.9, 1, 'ab', 'Krampf')
    const f = startFocus({ assessments: [], results: [ab], due: [], event: null, plannedToday: false, workoutDays: [], goals: {}, context: ctx })
    expect(f.kind).not.toBe('baseline')
  })

  test('Ergebnisbildschirm', async ({ page }) => {
    await seed(page, [sprint(3.9, 1, 'ab', 'Krampf')], '/ergebnis/ab')
    await expect(page.getByTestId('result-core')).toHaveAttribute('data-key', 'notComparable')
  })
})

test('M2: ein abgebrochener Versuch löscht den belegten Rückschritt nicht', async ({ page }) => {
  const all = [...rueckschritt(), sprint(9, 1, 'ab', 'Sturz')]
  expect(focusWithoutComparison(rueckschritt(), {}, null, reminders).regressions).toHaveLength(1)
  expect.soft(focusWithoutComparison(all, {}, null, reminders).regressions).toHaveLength(1)
  await seed(page, all, '/performance')
  await expect(page.getByTestId('fokus-rueckschritt')).not.toContainText('Kein belegter Rückschritt')
})

test('M3: ein erreichtes Ziel verdeckt kein offenes derselben Achse', () => {
  const all = [sprint(5, 90, 'a'), sprint(4, 60, 'b'), messung('sprint_10m', { durationSeconds: 2.2 }, 60, 'c')]
  const rows = goalRows(all, { sprint_30m: 4.2, sprint_10m: 1.8 }, 'football', ctx)
  const axis = rows.find((r) => r.testSlug === 'sprint_10m')!.axisIds[0]
  expect(rows.map((r) => [r.testSlug, r.progress?.reached])).toEqual([['sprint_30m', true], ['sprint_10m', false]])
  // 100 heisst in Netz und Gruppenfuss «erreicht».
  expect(axisGoal(rows, axis).percent).not.toBe(100)
})
