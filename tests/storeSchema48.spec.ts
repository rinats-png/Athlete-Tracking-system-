import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import { emptyData, parseStoredData, CURRENT_SCHEMA_VERSION } from '../src/lib/store/schema'
import { mergeLegacySettings } from '../src/lib/store/legacySettings'
import { gaitEntry, GAIT_ANALYSIS_VERSION, type GaitReport } from '../src/domain/gait'
import { barPathEntry, BAR_PATH_ANALYSIS_VERSION, type BarPathResult } from '../src/domain/barPath'
import { sessionLoad, dayLoad } from '../src/domain/diary'

/**
 * Schema 48: gespeicherte Bewegungsanalysen (nur Kennzahlen, «nicht
 * validiert»), eigene Grenzen am Block und Höchstalter am Athleten (Übernahme
 * vom Gerät), RPE «nicht erfasst» an der Tagebuch-Einheit.
 */

const mkSession = (id: string, day: number) => ({ id, day, weekFrom: 1, weekTo: null, kind: 'open', title: '', note: '', ruleId: null, ruleVersion: null, primaryIntent: 'AEROBIC_BASE', evidenceStrength: null, evidenceSpecificity: null, plannedDurationMin: null, highIntensity: false, blocks: [], retestMetric: '', coachModified: false, coachModificationReason: null, removed: false })
const mkBlock = (id: string, over: Record<string, unknown> = {}) => ({ id, name: '', family: 'hybrid', disciplineId: null, phase: 'BUILD', startDay: '2026-10-05', weeks: 2, retestMetrics: [], templateId: null, assignmentId: null, eventDay: null, sessions: [mkSession('s1', 1)], completions: [], libraryPlanId: null, libraryVersion: null, planVersion: 1, adjustments: [], moves: [], status: 'active', createdAt: '2026-10-01T00:00:00.000Z', updatedAt: '2026-10-01T00:00:00.000Z', ...over })
const day = (sessions: unknown[]) => ({ id: 'd1', day: '2026-10-20', weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions, note: '', createdAt: '2026-10-20T10:00:00.000Z', updatedAt: '2026-10-20T10:00:00.000Z' })

const report: GaitReport = {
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
  path: [{ t: 0, x: 1, y: 2 }],
  velocityLoss: { percent: 29.96, bandPct: 7.2, withinNoise: false },
  pxPerM: 151,
  platePx: 68,
  fps: 59.94,
  axisRatio: 0.97,
  detectedShare: 1,
  scaleRelErr: 0.01,
  noisePx: 0.3,
  hints: [],
} as unknown as BarPathResult

test.describe('Schema 48: Fachlogik', () => {
  test('Migration 47 → 48: neue Felder leer, bestehende RPE bleibt, nichts abgewiesen', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(48)
    const old = emptyData() as any
    old.version = 47
    delete old.athletes[0].motionEntries
    delete old.athletes[0].coachMaxAge
    old.athletes[0].diary = [day([{ id: 'x', kind: 'strength', durationMin: 40, rpe: 6, note: '' }])]
    old.athletes[0].trainingBlocks = [mkBlock('b1')]
    const up = parseStoredData(old)
    expect(up.report.migratedFrom).toBe(47)
    expect(up.report.rejected).toEqual([])
    expect(up.data!.version).toBe(48)
    const a = up.data!.athletes[0]
    expect(a.motionEntries).toEqual([])
    expect(a.coachMaxAge).toEqual({ defaultDays: null, perTest: {} })
    expect(a.diary[0].sessions[0]).toMatchObject({ rpe: 6 })
    expect(a.diary[0].sessions[0].rpeNotRecorded).toBeUndefined()
    expect(a.trainingBlocks[0].ownBounds).toBeUndefined()
    // Ein sehr alter Stand läuft durch die ganze Kette bis 48.
    const ancient = parseStoredData({ ...emptyData(), version: 30 })
    expect(ancient.data!.version).toBe(48)
  })

  test('RPE «nicht erfasst»: null mit Kennzeichen gültig, keine Last; 0 bleibt ungültig', () => {
    const d = emptyData() as any
    d.athletes[0].diary = [day([{ id: 'u', kind: 'strength', durationMin: 50, rpe: null, rpeNotRecorded: true, note: '' }, { id: 'r', kind: 'endurance', durationMin: 30, rpe: 5, note: '' }])]
    const ok = parseStoredData(d)
    expect(ok.report.rejected).toEqual([])
    const sessions = ok.data!.athletes[0].diary[0].sessions
    expect(sessions[0]).toMatchObject({ rpe: null, rpeNotRecorded: true })
    expect(sessionLoad(sessions[0])).toBe(0)
    expect(dayLoad(ok.data!.athletes[0].diary[0])).toBe(150)
    const zero = emptyData() as any
    zero.athletes[0].diary = [day([{ id: 'z', kind: 'strength', durationMin: 50, rpe: 0, note: '' }])]
    // Seit der Rettung je Stelle kostet die 0 nicht mehr den ganzen Tag: Sie wird geleert, gemeldet und aufbewahrt.
    const salvaged = parseStoredData(zero)
    expect(salvaged.data!.athletes[0].diary[0].sessions[0].rpe).toBeNull()
    expect(salvaged.report.repaired).toMatchObject([{ field: 'rpe', value: 0 }])
    expect(salvaged.report.quarantine).toMatchObject([{ kind: 'diary.sessions.rpe', raw: 0 }])
  })

  test('Laufanalyse: Eintrag nur mit Kennzahlen, fest «nicht validiert», mit Fassung; Ausgelassenes bleibt leer', () => {
    const e = gaitEntry(report, { id: 'g1', now: '2026-10-28T09:00:00.000Z', speedKmh: null })
    expect(e).toMatchObject({ kind: 'gait', unvalidated: true, analysisVersion: GAIT_ANALYSIS_VERSION, measuredAt: '2026-10-28T09:00:00.000Z' })
    expect(e.gait).toMatchObject({ frameRate: 119.9, durationS: 8, speedKmh: null, cadence: { value: 172.4, band: 0.6, contacts: 24 }, contactTimeMs: { value: 232, band: 11, n: 10 }, stepLengthM: null })
    expect(e.gait.footStrike).toMatchObject({ value: 6.4, band: 3.2, cls: null, between: ['midfoot', 'rearfoot'] })
    // Keine Punkte, kein Bild, keine Schritte je Kontakt.
    expect(Object.keys(e.gait).sort()).toEqual(['cadence', 'contactTimeMs', 'durationS', 'footStrike', 'frameRate', 'speedKmh', 'stepLengthM', 'warnings'])
    const d = emptyData() as any
    d.athletes[0].motionEntries = [e]
    const parsed = parseStoredData(d)
    expect(parsed.report.rejected).toEqual([])
    expect(parsed.data!.athletes[0].motionEntries[0]).toEqual(e)
    // Ohne Kennzeichen «nicht validiert» kein gültiger Eintrag.
    const bad = emptyData() as any
    bad.athletes[0].motionEntries = [{ ...e, unvalidated: false }]
    expect(parseStoredData(bad).report.rejected.map((r) => r.kind)).toContain('motionEntries')
  })

  test('Hantelweg: Wiederholungen, relatives Tempo, Tempoverlust; m/s nur wenn gezeigt; keine Bahn', () => {
    const ctx = { id: 'h1', now: '2026-10-28T10:00:00.000Z', exerciseId: 'EX_STR_BAR_001_KNIEBEUGE', plateCm: 45 }
    const off = barPathEntry(barResult, { ...ctx, withAbsolute: false })
    expect(off).toMatchObject({ kind: 'bar_path', unvalidated: true, analysisVersion: BAR_PATH_ANALYSIS_VERSION })
    expect(off.barPath).toMatchObject({ reps: 2, relativePct: [100, 70], velocityLoss: { percent: 30, bandPct: 7.2, withinNoise: false }, meanVelocity: [], fps: 59.9, plateCm: 45 })
    expect('path' in off.barPath).toBe(false)
    const on = barPathEntry(barResult, { ...ctx, withAbsolute: true })
    expect(on.barPath.meanVelocity).toEqual([0.86, 0.6])
    const d = emptyData() as any
    d.athletes[0].motionEntries = [on, { ...off, id: 'h2', path: [{ t: 0, x: 1, y: 1 }] }]
    const parsed = parseStoredData(d)
    expect(parsed.report.rejected).toEqual([])
    // Unbekanntes (eine eingeschmuggelte Bahn) fällt beim Lesen weg.
    expect('path' in parsed.data!.athletes[0].motionEntries[1]).toBe(false)
  })

  test('Übernahme vom Gerät: Grenzen an den Block, Höchstalter an jeden Athleten ohne eigenes; Bestand gewinnt', () => {
    const d = emptyData()
    d.athletes[0].trainingBlocks = [mkBlock('b1'), mkBlock('b2', { ownBounds: { 's1:0': { reps: [8, 12] } } })] as any
    d.athletes.push({ ...d.athletes[0], id: 'athlete-2', trainingBlocks: [], coachMaxAge: { defaultDays: 90, perTest: {} } })
    const legacy = {
      ownBounds: { b1: { 's1:0': { sets: [3, 6] } }, b2: { 's1:0': { sets: [2, 4] } }, gone: { 's1:0': { sets: [1, 2] } } },
      coachMaxAge: { defaultDays: 60, perTest: { cooper_12min: 200, 'BÖSE': 5 } },
    }
    const { data, changed } = mergeLegacySettings(d, legacy)
    expect(changed).toBe(true)
    expect(data.athletes[0].trainingBlocks[0].ownBounds).toEqual({ 's1:0': { sets: [3, 6] } })
    expect(data.athletes[0].trainingBlocks[1].ownBounds).toEqual({ 's1:0': { reps: [8, 12] } })
    expect(data.athletes[0].coachMaxAge).toEqual({ defaultDays: 60, perTest: { cooper_12min: 200 } })
    expect(data.athletes[1].coachMaxAge).toEqual({ defaultDays: 90, perTest: {} })
    expect(parseStoredData(data).report.rejected).toEqual([])
    // Ein zweites Mal ändert nichts.
    expect(mergeLegacySettings(data, legacy).changed).toBe(false)
  })
})

test.describe('Schema 48: Gerät und Bildschirm', () => {
  test('alter Stand 47 mit Werten im Gerätespeicher: übernommen, gespeichert, alte Schlüssel entfernt', async ({ page }) => {
    await openDemo(page)
    await page.evaluate((block) => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      data.version = 47
      for (const a of data.athletes) {
        delete a.motionEntries
        delete a.coachMaxAge
      }
      data.athletes[0].trainingBlocks = [block]
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
      localStorage.setItem('kydon.ownBounds.v1', JSON.stringify({ b1: { 's1:0': { sets: [3, 6] } } }))
      localStorage.setItem('kydon.coachMaxAge.v1', JSON.stringify({ defaultDays: 60, perTest: { cooper_12min: 200 } }))
    }, mkBlock('b1'))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { level: 1 }).first().waitFor()
    const after = await page.evaluate(() => ({
      data: JSON.parse(localStorage.getItem('kydon.data.v1') as string),
      bounds: localStorage.getItem('kydon.ownBounds.v1'),
      maxAge: localStorage.getItem('kydon.coachMaxAge.v1'),
    }))
    expect(after.data.version).toBe(48)
    expect(after.data.athletes[0].trainingBlocks[0].ownBounds).toEqual({ 's1:0': { sets: [3, 6] } })
    expect(after.data.athletes[0].coachMaxAge).toEqual({ defaultDays: 60, perTest: { cooper_12min: 200 } })
    expect(after.bounds).toBeNull()
    expect(after.maxAge).toBeNull()
  })

  test('Laufanalyse: gespeicherte Einträge mit Datum, «nicht validiert», Fassung; löschbar; kein Vergleich', async ({ page }) => {
    await openDemo(page)
    const entries = [
      gaitEntry(report, { id: 'g-alt', now: '2026-10-20T09:00:00.000Z', speedKmh: null }),
      gaitEntry({ ...report, cadence: { shown: true, value: 180, band: 0.5, contacts: 30 } }, { id: 'g-neu', now: '2026-10-27T09:00:00.000Z', speedKmh: 12 }),
    ]
    await page.evaluate((list) => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      data.athletes.find((a: { id: string }) => a.id === data.activeAthleteId).motionEntries = list
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    }, entries)
    await page.goto('/training/laufanalyse', { waitUntil: 'domcontentloaded' })
    const list = page.getByTestId('motion-list-gait')
    await expect(list.getByTestId('motion-entry')).toHaveCount(2)
    // Neueste zuerst, nur Werte mit Datum.
    await expect(list.getByTestId('motion-entry').first()).toContainText('180')
    await expect(list.getByTestId('motion-entry-unvalidated').first()).toHaveText('nicht validiert')
    await expect(list).toContainText(`Auswertung ${GAIT_ANALYSIS_VERSION}`)
    await expect(list).not.toContainText(/besser|schlechter|↑|↓/)
    await expect(page.getByTestId('gait-privacy')).toContainText('nur die Kennzahlen')
    await list.getByTestId('motion-entry-delete').first().click()
    await expect(list.getByTestId('motion-entry')).toHaveCount(1)
    const left = await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      return data.athletes.find((a: { id: string }) => a.id === data.activeAthleteId).motionEntries.map((e: { id: string }) => e.id)
    })
    expect(left).toEqual(['g-alt'])
  })
})
