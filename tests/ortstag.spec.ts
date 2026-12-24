import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'
import { answer } from '../src/domain/askKydon'
import { newcomerSignals } from '../src/domain/availability'
import { metricSeries } from '../src/domain/cockpit'
import { eurReadout } from '../src/domain/combinedMetrics'
import * as diary from '../src/domain/diary'
import { groupStats } from '../src/domain/groupStats'
import { EMPTY_QUERY, queryHistory } from '../src/domain/historyQuery'
import { INSIGHT_RULES, runInsights } from '../src/domain/insightEngine'
import { nextAssessment } from '../src/domain/insights'
import { journey } from '../src/domain/journey'
import { doneOnDay } from '../src/domain/kiosk'
import { combatBreakdown } from '../src/domain/raceSim'
import { readinessContext } from '../src/domain/readinessContext'
import { dueTests } from '../src/domain/reminders'
import { timeTrialOf } from '../src/domain/targetPace'
import { stationState } from '../src/domain/testDay'
import { blockReport } from '../src/domain/trainingBlock'
import { buildIcs } from '../src/lib/export/ics'
import { formatDate } from '../src/lib/format'
import { bodyWeightAt } from '../src/lib/store/localStore'

/**
 * Tageszuordnung nach dem Ortstag (M-D73 und dieselbe Bauart an anderen Stellen).
 * Messungen werden als Ortsmittag gespeichert; in Neuseeland (UTC+13) liegt der auf dem
 * UTC-Vortag. Jeder Fall prüft eine Stelle, die früher `slice(0, 10)` nahm.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any

const DAY = '2026-01-15'
/** Zeitzone je Fall (Node liest TZ bei jeder Datumsrechnung neu). */
let old: string | undefined
test.beforeEach(() => {
  old = process.env.TZ
  process.env.TZ = 'Pacific/Auckland'
})
test.afterEach(() => {
  if (old == null) delete process.env.TZ
  else process.env.TZ = old
})

const noon = (day = DAY) => new Date(`${day}T12:00:00`).toISOString()
const res = (testSlug: string, o: Any = {}) => ({ id: `${testSlug}-${o.performedAt ?? noon()}`, testSlug, performedAt: noon(), createdAt: noon(), values: {}, metrics: {}, score: 2, protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] }, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, photo: null, note: '', attempts: [], ...o }) as Any
const jump = (o: Any = {}) => res('standing_broad_jump', o)
const athlete = (results: Any[]) => ({ id: 'a', name: 'A', results, profile: { disciplineId: null, sex: 'male', birthDate: '1995-01-01' }, biometrics: [], workouts: [], diary: [] }) as Any

test('Ausgangslage: der Ortsmittag liegt in UTC auf dem Vortag', () => {
  expect(noon().slice(0, 10)).toBe('2026-01-14')
})

test('Tag umlegen: gleicher Tag bleibt unverändert, neuer Tag behält die Ortsuhrzeit', () => {
  expect(diary.resultDay(noon())).toBe(DAY)
  expect(diary.resultDay(DAY)).toBe(DAY)
  expect(diary.moveToDay(noon(), DAY)).toBe(noon())
  expect(diary.moveToDay(noon(), '2026-01-10')).toBe(noon('2026-01-10'))
})

test('Kiosk und Gruppentest: heute Gemessene gelten als erfasst', () => {
  expect([...doneOnDay([athlete([jump()])], 'standing_broad_jump', DAY)]).toEqual(['a'])
})

test('Testtag: Station ist gemessen', () => {
  expect(stationState({ plannedOn: DAY, skipped: [] }, athlete([jump()]), 'standing_broad_jump')).toBe('measured')
})

test('Gruppenauswertung zählt die Messung des Tages', () => {
  expect(groupStats([athlete([jump()])], 'standing_broad_jump', DAY).measured).toBe(1)
})

test('Weg: Startknoten am Messtag', () => {
  expect(journey([jump()], [])[0].on).toBe(DAY)
})

test('Nächster Termin rechnet ab dem Messtag', () => {
  expect(nextAssessment([], [jump()], new Date(noon()), 10).date).toBe('2026-01-25')
})

test('Entscheidungsverlauf: Punkt am Messtag', () => {
  expect(metricSeries({ kind: 'test', key: 'standing_broad_jump' } as Any, [], [], [jump()])[0].day).toBe(DAY)
})

test('CMJ und SJ desselben Ortstags zählen zusammen', () => {
  const early = new Date(`${DAY}T09:00:00`).toISOString()
  const late = new Date(`${DAY}T15:00:00`).toISOString()
  const r = (slug: string, performedAt: string, cm: number) => res(slug, { performedAt, metrics: { jumpHeightCm: cm }, protocol: { version: null, method: 'force_plate', tester: '', deviation: '', abortReason: '', invalidAttempts: [] } })
  expect(eurReadout([r('countermovement_jump', early, 40), r('squat_jump', late, 36)])).not.toBeNull()
})

test('Lauftest für das Zieltempo trägt den Messtag', () => {
  expect(timeTrialOf(res('run_5k', { values: { durationSeconds: 1300 } }))?.day).toBe(DAY)
})

test('Blockbericht: Messung am ersten Tag des Nachmessfensters zählt', () => {
  const block = { startDay: '2026-01-08', weeks: 2, sessions: [], completions: [], retestMetrics: ['standing_broad_jump'], status: 'closed', rotation: null, moves: [] } as Any
  expect(blockReport(block, [jump()], '2026-03-01').metrics[0].status).toBe('measured')
})

test('Verlauf: Zeitraum eines Tages findet die Messung dieses Tages', () => {
  expect(queryHistory({ results: [jump()] } as Any, { ...EMPTY_QUERY, from: DAY, to: DAY }, 'de')).toHaveLength(1)
})

test('Wettkampfauswertung trägt den Messtag', () => {
  const r = res('combat_rounds', { values: { round1Actions: 30, round2Actions: 28, round3Actions: 26 } })
  expect(combatBreakdown([r])?.day).toBe(DAY)
})

test('Neuzugang: Tag der ersten Messung', () => {
  expect(newcomerSignals([athlete([jump()])], new Date(noon()))[0]).toMatchObject({ firstOn: DAY, daysSinceFirst: 0 })
})

test('Bereitschaft: Puls von heute früh zählt heute', () => {
  const out = readinessContext([], [{ key: 'resting_hr_bpm', observedAt: noon(), value: 52 }] as Any, DAY)
  expect(out.components.find((c: Any) => c.key === 'restingHr')).toMatchObject({ currentDay: DAY })
})

test('Frage an KYDON nennt den Messtag', () => {
  const a = answer('development', { athlete: athlete([jump()]), reminders: { remindersEnabled: false, reminderIntervalDays: {} }, testSlug: 'standing_broad_jump' } as Any, new Date(noon()))
  expect(a.facts.find((f) => f.key === 'single')?.params.day).toBe(DAY)
})

test('Hinweise: Beleg trägt den Messtag', () => {
  const rule = INSIGHT_RULES.find((r) => r.id === 'performance_pr')!
  const series = ['2025-11-01', '2025-12-01', DAY].map((d, i) => jump({ performedAt: noon(d), score: 200 + i * 15, values: { distanceCm: 200 + i * 15 }, bodyWeightKg: 80, ageYears: 30 }))
  const run = runInsights({ today: DAY, results: series, profile: { sex: 'male', birthDate: '1995-01-01' }, can: () => true } as Any, [], [rule])
  expect(JSON.stringify(run)).toContain(`"day":"${DAY}"`)
})

test('Erinnerung und Kalenderdatei nennen Ortstage', () => {
  const due = dueTests([jump()], { remindersEnabled: true, reminderIntervalDays: { standing_broad_jump: 10 } }, new Date(noon()))
  expect(due[0].dueOn).toBe('2026-01-25')
  expect(buildIcs(due, 'de', new Date(noon())).replace(/\r\n /g, '')).toContain(`Zuletzt gemessen am ${DAY}`)
})

test('Körpergewicht: der Eintrag vom Messtag gilt', () => {
  const data = { biometrics: [{ measuredOn: DAY, bodyWeightKg: 80 }, { measuredOn: '2026-01-01', bodyWeightKg: 70 }] } as Any
  expect(bodyWeightAt(data, noon())).toBe(80)
})

test('Tagesangaben erscheinen als dieser Tag, nicht als Folgetag (12 Uhr UTC ist ab UTC+12 morgen)', () => {
  expect(formatDate(`${DAY}T12:00:00Z`, 'de')).toBe('15. Jan. 2026')
  expect(formatDate(`${DAY}T12:00:00.000Z`, 'de')).toBe('15. Jan. 2026')
  // Ein echter Zeitpunkt bleibt beim Ortstag.
  expect(formatDate(noon(), 'de')).toBe('15. Jan. 2026')
  process.env.TZ = 'America/New_York'
  expect(formatDate(DAY, 'de')).toBe('15. Jan. 2026')
})

test.describe('Bildschirm in Neuseeland', () => {
  test.use({ timezoneId: 'Pacific/Auckland' })

  test('Wert korrigieren zeigt den Messtag und lässt den Zeitpunkt stehen', async ({ page }) => {
    const at = '2026-01-14T23:00:00.000Z' // 15.01., 12 Uhr Ortszeit
    await openGuest(page)
    await page.evaluate((at) => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      s.athletes[0].results = [{ id: 'p0', testSlug: 'plank_hold', performedAt: at, createdAt: at, values: { durationSeconds: 90 }, metrics: {}, score: 90 }]
      localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    }, at)
    await page.goto('/ergebnis/p0', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Wert korrigieren' }).click()
    await expect(page.getByLabel('Messtag')).toHaveValue(DAY)
    await page.getByRole('button', { name: 'Korrektur speichern' }).click()
    await expect(page.getByText('Gespeichert.')).toBeVisible()
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results[0].performedAt)).toBe(at)
  })

  test('Vorschau beim Nachtragen nimmt das Gewicht des Messtags, nicht das vom Folgetag', async ({ page }) => {
    await openGuest(page)
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      s.athletes[0].biometrics = [
        { id: 'w2', measuredOn: '2026-01-16', bodyWeightKg: 100, bodyFatPercent: null, createdAt: '2026-01-16T00:00:00.000Z' },
        { id: 'w1', measuredOn: '2026-01-10', bodyWeightKg: 80, bodyFatPercent: null, createdAt: '2026-01-10T00:00:00.000Z' },
      ]
      localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    })
    await page.goto('/tests/back_squat_1rm', { waitUntil: 'domcontentloaded' })
    await page.locator('#messdatum').fill(DAY)
    await page.getByLabel(/^Gewicht/).fill('120')
    await page.getByLabel(/^Wiederholungen/).fill('1')
    await expect(page.locator('li:has(span.readout)', { hasText: 'Relativkraft' })).toContainText(/1,50?\s*kg\/kg/)
  })
})
