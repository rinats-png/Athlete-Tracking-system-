import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import { buildDemoData } from '../src/data/demoSeed'
import { CURRENT_SCHEMA_VERSION, emptyData, parseStoredData } from '../src/lib/store/schema'
import { exportData, type StoredData, type StoredWorkout } from '../src/lib/store/localStore'
import { stripSeries } from '../src/lib/supabase/series'
import { reconcileSeries } from '../src/domain/syncSeries'
import { reportedSets } from '../src/domain/assignmentReport'
import { gaitEntry, type GaitReport } from '../src/domain/gait'
import { barPathEntry, type BarPathResult } from '../src/domain/barPath'
import { fromCounterSummary, POSE_MODEL_LIVE, withBarPathDetail, type MotionSetSummaryV1 } from '../src/domain/motionRecord'
import type { CounterSummary, Rep } from '../src/domain/repCounter'

/**
 * Schema 49 (R12.9): Bewegungsdaten am Trainingssatz, Kalibrierungen,
 * Sprung als Bewegungsanalyse, erweiterte Lauf-/Hantelzusammenfassung. Alles
 * optional: ein Bestand von 48 lädt unverändert.
 */

const deep = <T>(v: T): T => JSON.parse(JSON.stringify(v))

const gaitReport: GaitReport = {
  frameRate: 119.88,
  duration: 8.04,
  cadence: { shown: true, value: 172.44, band: 0.61, contacts: 24 },
  contactTime: { shown: true, valueMs: 231.6, bandMs: 11.2, n: 10 },
  footStrike: { shown: true, angle: 6.43, band: 3.18, stepBand: 7.3, n: 10, cls: null, between: ['midfoot', 'rearfoot'] },
  stepLength: { shown: false, reason: 'no_speed' },
  warnings: ['short'],
  nearSide: 'L',
}
const barResult = {
  reps: [
    { index: 1, startS: 1, endS: 1.7, travelM: 0.6, meanVelocity: 0.857, peakVelocity: 1.2, lateralSpanCm: 2, lateralMaxCm: 1, relativePct: 100, errRel95: 0.06 },
    { index: 2, startS: 3, endS: 4, travelM: 0.6, meanVelocity: 0.6, peakVelocity: 0.9, lateralSpanCm: 2, lateralMaxCm: 1, relativePct: 70.04, errRel95: 0.06 },
  ],
  velocityLoss: { percent: 29.96, bandPct: 7.2, withinNoise: false },
  fps: 59.94,
} as unknown as BarPathResult

/** Ein echter Bestand von Version 48: der Demobestand ohne die Felder von 49, mit gespeicherten Analysen von 48. */
function storeOf48(): any {
  const old = deep(buildDemoData()) as any
  old.version = 48
  for (const a of old.athletes) delete a.calibrations
  old.athletes[0].motionEntries = [
    gaitEntry(gaitReport, { id: 'g48', now: '2026-10-28T09:00:00.000Z', speedKmh: 12 }),
    barPathEntry(barResult, { id: 'b48', now: '2026-10-28T10:00:00.000Z', exerciseId: 'EX_STR_BAR_001_KNIEBEUGE', plateCm: 45, withAbsolute: true }),
  ]
  return old
}

function rep(i: number, rom = 120): Rep {
  return {
    index: i, bottomDeg: 50, topDeg: 50 + rom, romDeg: rom, phase1S: 1.2, upS: 0.8, eccentricS: 1.2, concentricS: 0.8, speed: 150 - i, timed: true,
    angles: { hip: { min: 55, max: 172 } }, features: { depthReached: true }, startT: i * 3, turnT: i * 3 + 1.2, endT: i * 3 + 2, phases: [],
    assessment: { verdict: 'counted', reason: null, requirements: [], sequence: null, quality: { frames: 60, visibility: 0.93, view: 'side', viewShare: 0.97 }, fulfilment: 1 },
  }
}
const summary = (reps: Rep[]): CounterSummary => ({ ruleId: 'back_squat', unit: 'deg', model: { stage: 3, suitability: 'suitable' }, reps, skipped: [], unassessable: {}, rejected: {}, quality: { fps: 30, noiseDeg: 0.4 } })
const motion = (id: string, at: string, rom = 120): MotionSetSummaryV1 => fromCounterSummary(summary(Array.from({ length: 6 }, (_, k) => rep(k + 1, rom + (k % 2 ? 0.3 : -0.3)))), { id, at, model: POSE_MODEL_LIVE, loss: null, adjust: 0, setup: true })
const workoutWith = (id: string, day: string, m: MotionSetSummaryV1 | null, weightKg = 100): StoredWorkout => ({
  id, day, title: 'Kniebeuge', durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: `${day}T10:00:00.000Z`, updatedAt: `${day}T10:00:00.000Z`,
  exercises: [{ id: `${id}-e`, exerciseKey: 'back_squat', customName: '', sets: [{ id: `${id}-s1`, weightKg, reps: 6, rir: 2, ...(m ? { motion: m } : {}) }, { id: `${id}-s2`, weightKg, reps: 6, rir: 1 }] }],
})

test.describe('Schema 49: Fachlogik', () => {
  test('Migration 48 → 49 mit echtem Altbestand: alles bleibt, Kalibrierungen leer, nichts abgewiesen', () => {
    expect(CURRENT_SCHEMA_VERSION).toBeGreaterThanOrEqual(50)
    const old = storeOf48()
    const before = deep(old)
    const up = parseStoredData(old)
    expect(up.report.migratedFrom).toBe(48)
    expect(up.report.rejected).toEqual([])
    expect(up.data!.version).toBe(CURRENT_SCHEMA_VERSION)
    // Die Eingabe bleibt unberührt (die Migration arbeitet auf Kopien).
    expect(old).toEqual(before)
    for (const [k, a] of up.data!.athletes.entries()) {
      expect(a.calibrations).toEqual([])
      const was = before.athletes[k]
      // Trainings, Sätze, Analysen, Tagebuch: Feld für Feld wie vorher.
      expect(a.workouts).toEqual(was.workouts)
      expect(a.motionEntries).toEqual(was.motionEntries)
      expect(a.diary).toEqual(was.diary)
      expect(a.trainingBlocks).toEqual(was.trainingBlocks)
      expect(a.results).toEqual(was.results)
      expect({ ...a, calibrations: undefined }).toEqual({ ...was, calibrations: undefined })
    }
    expect(up.data!.athletes[0].workouts.length).toBeGreaterThan(0)
    expect(up.data!.athletes[0].workouts.every((w) => w.exercises.every((e) => e.sets.every((s) => !('motion' in s))))).toBe(true)
    // Ein sehr alter Stand läuft durch die ganze Kette bis 49.
    expect(parseStoredData({ ...emptyData(), version: 30 }).data!.version).toBe(CURRENT_SCHEMA_VERSION)
  })

  test('Sätze ohne Bewegungsdaten bleiben gültig; beschädigte Bewegungsdaten kommen in die Quarantäne, das Training bleibt', () => {
    const d = emptyData() as any
    const good = motion('ok', '2026-12-01T10:00:00.000Z')
    d.athletes[0].workouts = [
      workoutWith('w-plain', '2026-11-30', null),
      workoutWith('w-good', '2026-12-01', good),
      workoutWith('w-bad', '2026-12-02', { ...good, id: 'bad', v: 2 } as unknown as MotionSetSummaryV1),
      workoutWith('w-zero', '2026-12-03', { ...good, id: 'neg', reps: [{ ...good.reps[0], d: -1 }] } as MotionSetSummaryV1),
    ]
    const parsed = parseStoredData(d)
    const ws = parsed.data!.athletes[0].workouts
    expect(ws.map((w) => w.id)).toEqual(['w-plain', 'w-good', 'w-bad', 'w-zero'])
    expect(ws[1].exercises[0].sets[0].motion).toEqual(good)
    expect('motion' in ws[2].exercises[0].sets[0]).toBe(false)
    expect('motion' in ws[3].exercises[0].sets[0]).toBe(false)
    // Satz und Training sind erhalten, nur die Zusammenfassung fehlt — mit Rohwert im Bericht.
    expect(ws[2].exercises[0].sets[0]).toMatchObject({ weightKg: 100, reps: 6, rir: 2 })
    expect(parsed.report.quarantine.map((q) => [q.kind, q.id])).toEqual([
      ['workout.motion', 'athlete-1/w-bad/w-bad-s1'],
      ['workout.motion', 'athlete-1/w-zero/w-zero-s1'],
    ])
    expect((parsed.report.quarantine[0].raw as { id: string }).id).toBe('bad')
  })

  test('Export und erneutes Lesen: Bewegungsdaten, Kalibrierungen und Sprung bleiben vollständig', () => {
    const d = parseStoredData(storeOf48()).data as StoredData
    d.athletes[0].workouts = [...d.athletes[0].workouts, workoutWith('cam', '2026-12-01', motion('cam-m', '2026-12-01T10:00:00.000Z'))]
    d.athletes[0].calibrations = [{ v: 1, id: 'c1', createdAt: '2026-12-01T09:00:00.000Z', algo: '1.0.0', view: 'side', distance: null, segments: { thigh: 1 }, neutral: {}, rom: {}, sideDiff: {}, tempo: { back_squat: 2 }, quality: 0.8 }]
    d.athletes[0].motionEntries = [...d.athletes[0].motionEntries, { id: 'j', kind: 'jump', measuredAt: '2026-12-01T11:00:00.000Z', unvalidated: true, analysisVersion: '0.1.0', createdAt: '2026-12-01T11:00:00.000Z', jump: { test: 'sj', realFps: 240, slowFactor: 1, manual: true, timebase: 'unchecked', dropHeightCm: null, reps: [], distanceCm: null, jumpSide: null, warnings: [] } }]
    const file = JSON.parse(exportData(d, 'test'))
    expect(file.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
    const again = parseStoredData(file.data)
    expect(again.report.rejected).toEqual([])
    expect(again.data).toEqual(d)
  })

  test('Abgleich: Bewegungsdaten fahren mit der Trainingszeile, Kalibrierungen im Dokument; der Coach-Bericht nimmt sie nicht mit', () => {
    const a = { ...emptyData().athletes[0], workouts: [workoutWith('cam', '2026-12-01', motion('cam-m', '2026-12-01T10:00:00.000Z'))], calibrations: [] }
    const row = reconcileSeries(a, [], {}, [], { full: true, purgedThrough: 0 }).pushes.find((r) => r.area === 'workouts')!
    expect((row.value as unknown as StoredWorkout).exercises[0].sets[0].motion?.id).toBe('cam-m')
    expect(JSON.stringify(row.value).length).toBeLessThan(256 * 1024)
    expect(stripSeries(a).calibrations).toEqual([])
    expect('calibrations' in stripSeries(a)).toBe(true)
    // Der Bericht an den Coach bildet die Sätze Feld für Feld ab: keine Bewegungsdaten.
    const sent = reportedSets([{ part: 0, exerciseId: 'EX_STR_BAR_001_KNIEBEUGE', name: 'Kniebeuge', set: 1, reps: 6, weightKg: 100, rir: null, rpe: null, durationS: null, distanceM: null, motion: motion('x', '2026-12-01T10:00:00.000Z') } as never])
    expect(JSON.stringify(sent)).not.toContain('motion')
  })
})

test.describe('Schema 49: Gerät und Bildschirm', () => {
  test('Gespeicherte Zusätze erscheinen in der Liste (R12.19f): Lauf mit Perspektive und Umgebung, Hantel mit Last', async ({ page }) => {
    await openDemo(page)
    const g = gaitEntry(gaitReport, { id: 'g49', now: '2026-12-01T09:00:00.000Z', speedKmh: 12 })
    const gait = { ...g, gait: { ...g.gait, pro: { view: 'side', setting: 'treadmill', fps: 120, metrics: [], sides: null, sections: [] } } }
    const bar = withBarPathDetail(barPathEntry(barResult, { id: 'b49', now: '2026-12-01T10:00:00.000Z', exerciseId: 'EX_STR_BAR_001_KNIEBEUGE', plateCm: 45, withAbsolute: true }), barResult, { loadKg: 82.5, stage: 3, withAbsolute: true })
    await page.evaluate((list) => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      data.athletes.find((a: { id: string }) => a.id === data.activeAthleteId).motionEntries = list
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    }, [gait, bar])
    await page.goto('/training/laufanalyse', { waitUntil: 'domcontentloaded' })
    const runs = page.getByTestId('motion-list-gait')
    await expect(runs.getByTestId('motion-entry')).toHaveCount(1)
    await expect(runs).toContainText('Perspektive: seitlich')
    await expect(runs).toContainText('Laufband')
    await page.goto('/plan/hantelweg', { waitUntil: 'domcontentloaded' })
    const bars = page.getByTestId('motion-list-bar_path')
    await expect(bars.getByTestId('motion-entry')).toHaveCount(1)
    await expect(bars).toContainText('Last 82,5 kg')
  })

  test('Stand 48 im Gerät: geladen, gemeldet, beim nächsten Schreiben als 49 gespeichert, Trainings unverändert', async ({ page }) => {
    await openDemo(page)
    const entries = storeOf48().athletes[0].motionEntries
    const before = await page.evaluate((list) => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      data.version = 48
      for (const a of data.athletes) delete a.calibrations
      const active = data.athletes.find((a: { id: string }) => a.id === data.activeAthleteId)
      active.motionEntries = list
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
      return active.workouts
    }, entries)
    await page.goto('/training/laufanalyse', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Deine Daten stammen aus einer älteren Version (Stand 48)')).toBeVisible()
    // Der Laufeintrag von 48 erscheint unverändert.
    const list = page.getByTestId('motion-list-gait')
    await expect(list.getByTestId('motion-entry')).toHaveCount(1)
    await expect(list).toContainText('172')
    // Geschrieben wird beim nächsten Speichern, nicht schon beim Laden.
    await list.getByTestId('motion-entry-delete').first().click()
    await expect(list.getByTestId('motion-entry')).toHaveCount(0)
    const after = await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      return { version: data.version, active: data.athletes.find((a: { id: string }) => a.id === data.activeAthleteId) }
    })
    expect(after.version).toBe(CURRENT_SCHEMA_VERSION)
    expect(after.active.calibrations).toEqual([])
    expect(after.active.workouts).toEqual(before)
    expect(after.active.motionEntries.map((e: { id: string }) => e.id)).toEqual(['b48'])
  })

  test('Trainingslog: Bewegung aus der Kamera je Übung mit Band, Zahl der Sätze und Einordnung gegen den Messfehler', async ({ page }) => {
    await openDemo(page)
    // Sieben ruhige Sätze, dann ein deutlicher Sprung: der typische Fehler kommt aus der Reihe selbst.
    const roms = [120, 120.4, 119.8, 120.2, 120, 119.9, 120.3, 140]
    const cam = roms.map((rom, i) => workoutWith(`cam${i}`, `2026-12-0${i + 1}`, motion(`cam-m${i}`, `2026-12-0${i + 1}T10:00:00.000Z`, rom)))
    await page.evaluate((list) => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      const a = data.athletes.find((x: { id: string }) => x.id === data.activeAthleteId)
      a.workouts = [...a.workouts, ...list]
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    }, cam)
    await page.goto('/training')
    const panel = page.getByTestId('motion-trend')
    await expect(panel).toBeVisible()
    const row = panel.getByTestId('motion-trend-row')
    await expect(row).toHaveCount(1)
    await expect(row).toContainText('Kamerasätze: 8')
    await expect(row).toContainText('Umfang: 140 ±')
    await expect(row).toContainText('höher als im vergleichbaren Satz davor: +16,4 %')
    // Die Dauer blieb gleich: kein Ausschlag.
    await expect(row).toContainText('Dauer je Wiederholung: 2,00')
    await expect(row).not.toContainText('niedriger')
    // Kein Urteil, keine Empfehlung.
    await expect(panel).not.toContainText(/besser|schlechter|empfehl/i)
  })
})
