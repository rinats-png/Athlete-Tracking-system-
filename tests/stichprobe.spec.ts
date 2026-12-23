import { expect, test } from '@playwright/test'
import { compareOnTest } from '../src/domain/groupCompare'
import { dueTests, overdueTests } from '../src/domain/reminders'
import { nextAssessment } from '../src/domain/insights'
import { retestFor } from '../src/domain/outlook'
import { monthCalendar } from '../src/domain/calendar'
import { buildIcs } from '../src/lib/export/ics'
import { formatDate } from '../src/lib/format'
import { emptyData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredResult } from '../src/lib/store/localStore'
import { openGuest } from './helpers'

/**
 * Befunde S-4 und S-5 der Rechenwege-Stichprobe (docs/sprint/STICHPROBE-RECHENWEGE.md).
 * Sollwerte stehen von Hand da, nie aus einer Funktion der App.
 */

function withTz<T>(tz: string, f: () => T): T {
  const before = process.env.TZ
  process.env.TZ = tz
  try {
    return f()
  } finally {
    if (before === undefined) delete process.env.TZ
    else process.env.TZ = before
  }
}

const result = (testSlug: string, performedAt: string, score: number): StoredResult =>
  ({
    id: `${testSlug}-${performedAt}-${score}`, testSlug, performedAt, createdAt: performedAt, values: {}, metrics: {}, score,
    bodyWeightKg: null, ageYears: null, sex: null, assessmentId: null, attempts: [], attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] }, photo: null,
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
  }) as StoredResult
const athlete = (id: string, results: StoredResult[]): StoredAthlete => {
  const d = emptyData()
  return { ...d.athletes[0], id, results, profile: { ...d.athletes[0].profile, displayName: id } } as StoredAthlete
}
const team = (slug: string, values: number[]) => values.map((v, i) => athlete(`p${i}`, [result(slug, '2026-06-01T10:00:00.000Z', v)]))
const ranking = (slug: string, values: number[]) => compareOnTest(slug, team(slug, values))!.entries.map((e) => [e.value, e.rank, e.shareOfBest])

test.describe('S-4 Anteil am besten Wert nur mit echtem Nullpunkt', () => {
  test('Index, Stufe und Punkte: kein Anteil, Ränge bleiben', () => {
    expect(ranking('ruffier_dickson_test', [2, -1, 8])).toEqual([[-1, 1, null], [2, 2, null], [8, 3, null]])
    expect(ranking('ruffier_dickson_test', [5, 0])).toEqual([[0, 1, null], [5, 2, null]])
    expect(ranking('beep_test_20m', [6, 12])).toEqual([[12, 1, null], [6, 2, null]])
    expect(ranking('hr_recovery_60s', [30, 40])).toEqual([[40, 1, null], [30, 2, null]])
  })

  test('mit echtem Nullpunkt bleibt der Anteil, in beide Richtungen', () => {
    expect(ranking('plank_hold', [60, 120])).toEqual([[120, 1, 100], [60, 2, 50]])
    expect(ranking('sprint_10m', [2.5, 2])).toEqual([[2, 1, 100], [2.5, 2, 80]])
  })

  test('ein Wert von null: für die ganze Gruppe kein Anteil', () => {
    expect(ranking('pull_up_max_reps', [0, 10])).toEqual([[10, 1, null], [0, 2, null]])
    expect(ranking('pull_up_max_reps', [0, 0])).toEqual([[0, 1, null], [0, 1, null]])
  })
})

const CASES = [
  // Zone, Messung (Ortszeit), Zeitstempel, Abstand, Tag der Messung, Termin
  { tz: 'America/Los_Angeles', at: '2026-06-02T03:00:00.000Z', days: 14, on: '2026-06-01', due: '2026-06-15' }, // 1. Juni 20:00
  { tz: 'Pacific/Auckland', at: '2026-06-01T20:00:00.000Z', days: 14, on: '2026-06-02', due: '2026-06-16' }, // 2. Juni 8:00
  { tz: 'Pacific/Auckland', at: '2026-01-14T23:00:00.000Z', days: 7, on: '2026-01-15', due: '2026-01-22' }, // 15. Januar 12:00, Sommerzeit
  { tz: 'Europe/Berlin', at: '2026-03-20T22:30:00.000Z', days: 14, on: '2026-03-20', due: '2026-04-03' }, // 20. März 23:30, Umstellung am 29. März
  { tz: 'Europe/Berlin', at: '2026-10-19T22:30:00.000Z', days: 14, on: '2026-10-20', due: '2026-11-03' }, // 20. Oktober 0:30, Umstellung am 25. Oktober
  { tz: 'America/Los_Angeles', at: '2026-10-26T07:15:00.000Z', days: 14, on: '2026-10-26', due: '2026-11-09' }, // 26. Oktober 0:15, Umstellung am 1. November
]
const SLUG = 'plank_hold'
const settings = (days: number) => ({ remindersEnabled: true, reminderIntervalDays: { [SLUG]: days } })

for (const c of CASES) {
  test(`S-5 ${c.tz}, gemessen am ${c.on}: überall derselbe Termin ${c.due}`, () => {
    withTz(c.tz, () => {
      const r = result(SLUG, c.at, 60)
      const s = settings(c.days)
      const [y, m, d] = c.due.split('-').map(Number)
      const dawn = new Date(y, m - 1, d, 0, 5)
      const eve = new Date(y, m - 1, d - 1, 23, 55)
      // Erinnerung (daraus auch der Push-Termin und der Bericht)
      expect(dueTests([r], s, dawn)[0]).toMatchObject({ dueOn: c.due, overdueDays: 0 })
      expect(dueTests([r], s, eve)[0]).toMatchObject({ dueOn: c.due, overdueDays: -1 })
      expect(overdueTests([r], s, eve)).toEqual([])
      expect(overdueTests([r], s, dawn)).toHaveLength(1)
      // Ergebnisseite
      expect(retestFor([r], r, s, dawn)).toMatchObject({ dueDay: c.due, due: true })
      // Kalender
      const day = monthCalendar(y, m, [r], [], s, eve).weeks.flat().find((x) => x.due.length > 0)
      expect(day?.date).toBe(c.due)
      // Kalenderdatei
      const ics = buildIcs(dueTests([r], s, eve), 'de', eve).replace(/\r\n /g, '')
      expect(ics).toContain(`DTSTART;VALUE=DATE:${c.due.replace(/-/g, '')}`)
      expect(ics).toContain(`Zuletzt gemessen am ${c.on}.`)
      // Vorschlag im Gesamtbild und Bericht
      expect(nextAssessment([], [r], eve, c.days)).toMatchObject({ date: c.due, basis: 'last_result', overdue: false })
      // Angezeigt wird genau dieser Tag
      expect(formatDate(c.due, 'de')).toBe(formatDate(`${c.due}T12:00:00`, 'de'))
    })
  })
}

test.describe('S-5 in der Oberfläche', () => {
  test.use({ timezoneId: 'America/Los_Angeles' })
  test('Los Angeles: der Termin der Erinnerung ist der 15. Juni', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-06-05T18:00:00.000Z'))
    await openGuest(page)
    await page.evaluate((r) => {
      const key = Object.keys(localStorage).find((k) => localStorage.getItem(k)?.includes('"athletes"'))!
      const s = JSON.parse(localStorage.getItem(key)!)
      s.athletes[0].results = [r]
      s.athletes[0].profile.remindersEnabled = true
      s.athletes[0].profile.reminderIntervalDays = { plank_hold: 14 }
      localStorage.setItem(key, JSON.stringify(s))
    }, result(SLUG, '2026-06-02T03:00:00.000Z', 60))
    await page.goto('/verlauf/erinnerungen')
    await expect(page.locator('main')).toContainText('15. Juni 2026')
    await expect(page.locator('main')).not.toContainText('14. Juni 2026')
  })
})

test('S-4 in der Oberfläche: bei Stufen fehlt die Spalte «% des besten Werts», beim Sprung steht sie', async ({ page }) => {
  await openGuest(page)
  await page.evaluate((sets) => {
    const key = Object.keys(localStorage).find((k) => localStorage.getItem(k)?.includes('"athletes"'))!
    const s = JSON.parse(localStorage.getItem(key)!)
    const first = s.athletes[0]
    // Die eigene Person zählt beim Trainer nicht zur Gruppe.
    s.athletes = [first, ...sets.map((results, i) => ({ ...first, id: `person-${i}`, name: `Person ${i + 1}`, isSelf: false, results, profile: { ...first.profile } }))]
    s.role = 'coach'
    localStorage.setItem(key, JSON.stringify(s))
  }, [6, 12].map((v) => [result('beep_test_20m', '2026-06-01T10:00:00.000Z', v), result('standing_broad_jump', '2026-06-01T10:00:00.000Z', v / 5)]))
  await page.goto('/trainer/vergleich')
  const table = (name: string) => page.getByRole('group', { name }).getByRole('table')
  await expect(table('Standweitsprung')).toContainText('% des besten Werts')
  await expect(table('Standweitsprung')).toContainText('50')
  const beep = page.getByRole('table').filter({ hasNotText: '% des besten Werts' }).filter({ hasText: 'Rang' })
  await expect(beep).toHaveCount(1)
  await expect(beep).toContainText('12')
  await expect(beep).not.toContainText(/null|NaN/)
})
