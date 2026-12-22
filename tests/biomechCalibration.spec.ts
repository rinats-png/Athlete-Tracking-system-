import { expect, test } from '@playwright/test'
import type { Landmark } from '../src/domain/repCounter'
import {
  BIOMECH_FEATURES,
  calibrate,
  calibrationBenefits,
  CALIBRATION_ALGO,
  pushCalibrationFrame,
  startCalibration,
  summarizeCalibration,
  type BiomechView,
  type CalibrationRecordV1,
  type RepFeatures,
} from '../src/domain/biomech'
import { between, standing, type Movement, type Pose } from './motionModelsSynth'
import { BODIES, FRONT, holdFrames, perform, reasonOf, SIDE, truthAt, valueOf, type BodyName, type Cam, type Run } from './biomechSynth'

/**
 * Individuelle Kalibrierung (R12.7): Qualitätsprüfung, Datensatz, Anwendung.
 * Kernaussage: Körperbauten mit verschiedenen Proportionen erhalten
 * vergleichbare RELATIVE Werte gegen den eigenen Umfang — ohne Idealwinkel.
 * Synthetisch (Stufe 3), keine Messdaten.
 */

const ORTHO_SIDE: Cam = { ...SIDE, distance: Infinity }
const ORTHO_FRONT: Cam = { ...FRONT, distance: Infinity }
const STAND: Movement = { pose: () => standing(), anchor: { kind: 'feet' } }
const CREATED = '2026-12-20T10:00:00.000Z'

type Frames = { t: number; lm: Landmark[] }[]

function summaryOf(frames: Frames, aspect: number) {
  let st = startCalibration()
  for (const f of frames) st = pushCalibrationFrame(st, f.t, f.lm, aspect)
  return summarizeCalibration(st)
}

function standCalibration(body: BodyName, cam: Cam, reference: { rule: string; reps: RepFeatures[] } | null = null, extent?: Movement, requireView?: BiomechView) {
  const sum = summaryOf(holdFrames(STAND, BODIES[body], cam, { extent }), cam.aspect)
  return calibrate(sum, reference, { id: `kal-${body}`, createdAt: CREATED, requireView })
}

/** Kniebeuge mit körpereigenem vollem Umfang; `share` = Anteil davon (Pose linear gemischt). */
const squat = (full: { trunk: number; thigh: number; shin: number }, share = 1): Movement => ({
  pose: between(standing(), {
    trunk: full.trunk * share,
    legs: [
      { thigh: full.thigh * share, shin: full.shin * share },
      { thigh: full.thigh * share, shin: full.shin * share },
    ],
    arms: standing().arms,
  } as Pose),
  anchor: { kind: 'feet' },
})

/** Eigener voller Umfang je Körperbau (verschieden — es gibt keinen «richtigen»). */
const FULL: Record<BodyName, { trunk: number; thigh: number; shin: number }> = {
  mittel: { trunk: 40, thigh: 100, shin: -35 },
  langbeinig: { trunk: 50, thigh: 90, shin: -30 },
  kompakt: { trunk: 30, thigh: 110, shin: -40 },
}

test.describe('Qualitätsprüfung', () => {
  test('ruhiger Stand seitlich: keine Probleme, Datensatz mit Segmenten und neutraler Stellung', () => {
    for (const body of Object.keys(BODIES) as BodyName[]) {
      const { record, issues } = standCalibration(body, ORTHO_SIDE)
      expect(issues, body).toEqual([])
      expect(record).not.toBeNull()
      if (!record) continue
      expect(record.v).toBe(1)
      expect(record.algo).toBe(CALIBRATION_ALGO)
      expect(record.view).toBe('side')
      expect(record.createdAt).toBe(CREATED)
      const b = BODIES[body]
      // Segmentverhältnisse gegen die Wahrheit (Oberschenkel, Unterschenkel zur Rumpflänge).
      expect(Math.abs(record.segments.thigh - b.thigh / b.torso), `${body} thigh`).toBeLessThan(0.03)
      expect(Math.abs(record.segments.shank - b.shin / b.torso), `${body} shank`).toBeLessThan(0.03)
      expect(Math.abs(record.neutral.kneeFlex)).toBeLessThan(3)
      expect(record.quality).toBeGreaterThan(0.5)
      expect(record.distance).toBeGreaterThan(0.12)
    }
  })

  test('Probleme werden erkannt und benannt', () => {
    const at = (frames: Frames, cam: Cam, requireView?: BiomechView) => calibrate(summaryOf(frames, cam.aspect), null, { id: 'x', createdAt: CREATED, requireView })
    const b = BODIES.mittel
    expect(at(holdFrames(STAND, b, ORTHO_SIDE, { sway: 0.03 }), ORTHO_SIDE).issues).toContain('notStill')
    expect(at(holdFrames(STAND, b, ORTHO_SIDE, { seconds: 0.5 }), ORTHO_SIDE).issues).toContain('fewFrames')
    expect(at(holdFrames(STAND, b, { ...ORTHO_SIDE, yaw: 35 }), ORTHO_SIDE).issues).toContain('wrongView')
    expect(at(holdFrames(STAND, b, ORTHO_FRONT), ORTHO_FRONT, 'side').issues).toContain('wrongView')
    expect(at(holdFrames(STAND, b, { ...ORTHO_SIDE, fill: 0.3 }), ORTHO_SIDE).issues).toContain('tooFar')
    expect(at(holdFrames(STAND, b, { ...ORTHO_SIDE, fill: 1.15 }), ORTHO_SIDE).issues).toContain('tooClose')
    expect(at(holdFrames(STAND, b, { ...ORTHO_SIDE, offsetX: 0.6 }), ORTHO_SIDE).issues).toContain('tooClose')
    expect(at(holdFrames(STAND, b, ORTHO_SIDE, { visibility: 0.3 }), ORTHO_SIDE).issues).toContain('lowVisibility')
    for (const r of [at(holdFrames(STAND, b, ORTHO_SIDE, { sway: 0.03 }), ORTHO_SIDE), at(holdFrames(STAND, b, ORTHO_SIDE, { visibility: 0.3 }), ORTHO_SIDE)]) expect(r.record).toBeNull()
  })

  test('zu wenige Referenzwiederholungen: Standkalibrierung gilt, ohne Umfang', () => {
    const ref = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE, n: 2 })
    const { record, issues } = standCalibration('mittel', ORTHO_SIDE, { rule: 'back_squat', reps: ref.features })
    expect(issues).toEqual(['fewReps'])
    expect(record).not.toBeNull()
    expect(Object.keys(record?.rom ?? {})).toEqual([])
  })
})

test.describe('Anwendung', () => {
  /** Kalibrierung mit Referenzsatz (voller eigener Umfang), dann Satz mit `share` davon. */
  function calibratedSet(body: BodyName, share: number): { rec: CalibrationRecordV1; run: Run; raw: Run } {
    const full = squat(FULL[body])
    const ref = perform('back_squat', full, { body, cam: ORTHO_SIDE, n: 4 })
    const { record } = standCalibration(body, ORTHO_SIDE, { rule: 'back_squat', reps: ref.features }, full)
    expect(record, body).not.toBeNull()
    const rec = record as CalibrationRecordV1
    const move = squat(FULL[body], share)
    return { rec, run: perform('back_squat', move, { body, cam: ORTHO_SIDE, calibration: rec }), raw: perform('back_squat', move, { body, cam: ORTHO_SIDE }) }
  }

  test('verschiedene Körperbauten: gleiche relative Werte gegen den eigenen Umfang, verschiedene Rohwerte', () => {
    const rel: Record<string, number[]> = { knee_flex_max: [], hip_flex_max: [], count_rom: [] }
    const raw: number[] = []
    for (const body of Object.keys(BODIES) as BodyName[]) {
      const { rec, run } = calibratedSet(body, 0.7)
      expect(rec.rom['back_squat:knee_flex_max']).toBeDefined()
      for (let i = 1; i < run.reps.length - 1; i++) {
        for (const id of Object.keys(rel)) {
          const v = valueOf(run.features[i], `${id}.rel`)
          expect(v, `${body} ${id}.rel (${reasonOf(run.features[i], `${id}.rel`)})`).toBeDefined()
          if (!v) continue
          // Pose linear gemischt: Knie-, Hüftbeugung und Umfang bei 70 % des eigenen Wegs.
          expect(Math.abs(v.value - 0.7), `${body} ${id}.rel = ${v.value} ± ${v.u}`).toBeLessThanOrEqual(v.u + 0.03)
          rel[id].push(v.value)
        }
        raw.push(valueOf(run.features[i], 'knee_flex_max')?.value ?? NaN)
      }
    }
    for (const id of Object.keys(rel)) expect(Math.max(...rel[id]) - Math.min(...rel[id]), id).toBeLessThan(0.06)
    // Rohwerte unterscheiden sich deutlich — darum kein fester Sollwinkel.
    expect(Math.max(...raw) - Math.min(...raw)).toBeGreaterThan(10)
  })

  test('Tiefe relativ: Weg vom Stand zur eigenen Referenztiefe', () => {
    for (const body of Object.keys(BODIES) as BodyName[]) {
      const { run } = calibratedSet(body, 1)
      const v = valueOf(run.features[1], 'depth.rel')
      expect(v, `${body} (${reasonOf(run.features[1], 'depth.rel')})`).toBeDefined()
      expect(Math.abs((v?.value ?? NaN) - 1), `${body} depth.rel = ${v?.value} ± ${v?.u}`).toBeLessThanOrEqual((v?.u ?? 0) + 0.05)
    }
  })

  test('Kalibrierung verändert keine Rohwerte', () => {
    const { run, raw } = calibratedSet('mittel', 0.7)
    for (let i = 0; i < run.features.length; i++)
      for (const f of raw.features[i].features) expect(valueOf(run.features[i], f.id, f.side)?.value, f.id).toBe(f.value)
  })

  test('Tempo relativ zur eigenen Referenzdauer', () => {
    const ref = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE })
    const { record } = standCalibration('mittel', ORTHO_SIDE, { rule: 'back_squat', reps: ref.features }, squat(FULL.mittel))
    const same = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE, calibration: record })
    const slow = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE, calibration: record, take: { t1: 1.5, t2: 1.5 } })
    const a = valueOf(same.features[1], 'rep_s.rel')
    const b = valueOf(slow.features[1], 'rep_s.rel')
    expect(Math.abs((a?.value ?? NaN) - 1)).toBeLessThanOrEqual(a?.u ?? 0)
    expect((b?.value ?? 0) - 1).toBeGreaterThan(b?.u ?? Infinity)
  })

  test('geneigtes Telefon: Beckenlinie gegen den eigenen Stand ausgeglichen', () => {
    // Bild um 4° gedreht (Telefon schief): roh ≈ 4°, gegen den Stand ≈ 0°.
    const rot = (lm: Landmark[]) => {
      const a = (4 * Math.PI) / 180
      return lm.map((p) => {
        const x = (p.x - 0.5) * FRONT.aspect
        const y = p.y - 0.5
        return { ...p, x: 0.5 + (x * Math.cos(a) - y * Math.sin(a)) / FRONT.aspect, y: 0.5 + x * Math.sin(a) + y * Math.cos(a) }
      })
    }
    const half = squat({ trunk: 15, thigh: 55, shin: -20 })
    const sum = summaryOf(holdFrames(STAND, BODIES.mittel, ORTHO_FRONT, { extent: half }).map((f) => ({ ...f, lm: rot(f.lm) })), FRONT.aspect)
    const { record } = calibrate(sum, null, { id: 'f', createdAt: CREATED })
    expect(record?.view).toBe('front')
    const run = perform('back_squat', half, { cam: ORTHO_FRONT, calibration: record, take: { edit: (lm) => rot(lm) } })
    expect(run.reps.length).toBeGreaterThanOrEqual(3)
    for (let i = 1; i < run.reps.length - 1; i++) {
      const raw = valueOf(run.features[i], 'pelvis_tilt')
      const cal = valueOf(run.features[i], 'pelvis_tilt.cal')
      expect(Math.abs(Math.abs(raw?.value ?? 0) - 4)).toBeLessThanOrEqual((raw?.u ?? 0) + 0.3)
      expect(Math.abs(cal?.value ?? NaN)).toBeLessThanOrEqual(cal?.u ?? 0)
    }
  })

  test('Frontkalibrierung macht den Projektionswinkel messbar (eigene Schulterbreite)', () => {
    const half = squat({ trunk: 15, thigh: 50, shin: -20 })
    const { record } = standCalibration('mittel', ORTHO_FRONT, null, half)
    expect(record?.view).toBe('front')
    expect(record?.segments.shoulderWidth).toBeGreaterThan(0.6)
    const mods = { kneeIn: [0.05, 0.01] as [number, number] }
    const without = perform('back_squat', half, { cam: ORTHO_FRONT, mods })
    const run = perform('back_squat', half, { cam: ORTHO_FRONT, mods, calibration: record })
    expect(reasonOf(without.features[1], 'knee_fppa')).toBe('calibration')
    expect(run.reps.length).toBeGreaterThanOrEqual(3)
    for (let i = 1; i < run.reps.length - 1; i++) {
      const truth = truthAt(run, run.reps[i].turnT)
      for (const [side, k] of [['L', 0], ['R', 1]] as const) {
        const v = valueOf(run.features[i], 'knee_fppa', side)
        expect(v, `knee_fppa ${side} (${reasonOf(run.features[i], 'knee_fppa')})`).toBeDefined()
        expect(Math.abs((v?.value ?? NaN) - truth.fppa[k]), `knee_fppa ${side} = ${v?.value} ± ${v?.u}, Wahrheit ${truth.fppa[k].toFixed(1)}`).toBeLessThanOrEqual((v?.u ?? 0) + 0.5)
      }
      const d = valueOf(run.features[i], 'knee_fppa_diff')
      expect(Math.abs((d?.value ?? NaN) - (truth.fppa[1] - truth.fppa[0]))).toBeLessThanOrEqual((d?.u ?? 0) + 0.7)
      // Links deutlich weiter zur Mitte als rechts: Unterschied über dem Messfehler.
      expect(Math.abs(d?.value ?? 0)).toBeGreaterThan(d?.u ?? Infinity)
    }
  })

  test('Frontkalibrierung verkleinert die Ansichtsunsicherheit der Hüftverschiebung', () => {
    const { record } = standCalibration('mittel', ORTHO_FRONT, null, squat(FULL.mittel))
    const a = perform('back_squat', 'back_squat', { cam: ORTHO_FRONT, mods: { hipShift: 0.06 } })
    const b = perform('back_squat', 'back_squat', { cam: ORTHO_FRONT, mods: { hipShift: 0.06 }, calibration: record })
    // Ohne eigene Schulterbreite ist die Drehung zu unsicher: kein Wert (Schwellen nr 40)
    expect(valueOf(a.features[1], 'hip_shift')).toBeUndefined()
    expect(reasonOf(a.features[1], 'hip_shift')).toBe('view')
    const truth = truthAt(b, b.reps[1].turnT).hipLateral - truthAt(b, b.reps[1].startT).hipLateral
    const v = valueOf(b.features[1], 'hip_shift')
    expect(v, reasonOf(b.features[1], 'hip_shift')).toBeDefined()
    expect(Math.abs((v?.value ?? NaN) - truth), `hip_shift = ${v?.value} ± ${v?.u}, Wahrheit ${truth.toFixed(3)}`).toBeLessThanOrEqual((v?.u ?? 0) + 0.004)
  })

  test('Kalibrierung einer anderen Ansicht: Seitenmerkmale ohne abgeleiteten Wert, Grund «calibration»', () => {
    const { record } = standCalibration('mittel', ORTHO_FRONT)
    const run = perform('back_squat', 'back_squat', { cam: ORTHO_SIDE, calibration: record })
    expect(valueOf(run.features[1], 'knee_flex_max')).toBeDefined()
    expect(reasonOf(run.features[1], 'knee_flex_max.rel')).toBe('calibration')
  })

  test('Umfang aus einer anderen Ansicht wird nicht genommen, auch wenn er da ist (R12.18)', () => {
    // Der Fall oben prüft eine Standkalibrierung ohne Umfang — er bestand auch, als der Sammler den Umfang
    // aus jeder Ansicht nahm. Hier trägt die Kalibrierung der anderen Ansicht den Umfang dieser Regel.
    const { rec } = calibratedSet('mittel', 0.7)
    expect(rec.view).toBe('side')
    expect(rec.rom['back_squat:knee_flex_max']).toBeDefined()
    const move = squat(FULL.mittel, 0.7)
    const same = perform('back_squat', move, { body: 'mittel', cam: ORTHO_SIDE, calibration: rec })
    expect(valueOf(same.features[1], 'knee_flex_max.rel')).toBeDefined()
    const other = perform('back_squat', move, { body: 'mittel', cam: ORTHO_SIDE, calibration: { ...rec, view: 'front' } })
    expect(valueOf(other.features[1], 'knee_flex_max')).toBeDefined()
    expect(valueOf(other.features[1], 'knee_flex_max.rel')).toBeUndefined()
    expect(reasonOf(other.features[1], 'knee_flex_max.rel')).toBe('calibration')
  })
})

test('Übersicht: jedes Merkmal mit Kalibrierungsnutzen hat eine Art der Anwendung', () => {
  const list = calibrationBenefits()
  expect(list.length).toBe(BIOMECH_FEATURES.filter((f) => f.needsCalibration !== 'no').length)
  for (const x of list) {
    expect(['range', 'offset', 'tempo', 'view']).toContain(x.kind)
    expect(x.note.length).toBeGreaterThan(10)
  }
})

test('Dauerhafte Ablage (R12.9): je Ansicht gilt die jüngste, Neukalibrierung ersetzt, Löschen je Ansicht', async () => {
  // Früher Arbeitsspeicher (calibrationStore); seit dem Merge mit R12.9 dieselbe Regel über die Schema-Ablage.
  const { keepCalibrations, latestCalibration, CALIBRATION_PER_VIEW } = await import('../src/domain/motionRecord')
  // Eigene Kennungen je Datensatz, wie im Bildschirm (`cal-<Ansicht>-<Zeit>`); der Generator vergibt `kal-<Körper>`.
  const side = { ...(standCalibration('mittel', ORTHO_SIDE).record as CalibrationRecordV1), id: 'cal-side-1', createdAt: '2026-12-01T09:00:00.000Z' }
  const front = { ...(standCalibration('mittel', ORTHO_FRONT).record as CalibrationRecordV1), id: 'cal-front-1', createdAt: '2026-12-01T09:05:00.000Z' }
  expect(side.view).toBe('side')
  expect(front.view).toBe('front')
  let list = keepCalibrations([], side)
  list = keepCalibrations(list, front)
  list = keepCalibrations(list, { ...side, id: 'zweite', createdAt: '2026-12-02T09:00:00.000Z' })
  expect(latestCalibration(list, 'side')?.id).toBe('zweite')
  expect(latestCalibration(list, 'front')?.id).toBe(front.id)
  // Die ältere Seitenaufnahme bleibt für den Vergleich im Bestand, höchstens CALIBRATION_PER_VIEW je Ansicht.
  expect(list.filter((c) => c.view === 'side').map((c) => c.id)).toEqual(['zweite', side.id])
  for (let k = 3; k < 8; k++) list = keepCalibrations(list, { ...side, id: `s${k}`, createdAt: `2026-12-0${k}T09:00:00.000Z` })
  expect(list.filter((c) => c.view === 'side')).toHaveLength(CALIBRATION_PER_VIEW)
  expect(latestCalibration(list, 'side')?.id).toBe('s7')
  // Löschen einer Ansicht (useCalibrations.clear) entfernt alle ihre Datensätze, die andere bleibt.
  const cleared = list.filter((c) => c.view !== 'side')
  expect(latestCalibration(cleared, 'side')).toBeNull()
  expect(latestCalibration(cleared, 'front')?.id).toBe(front.id)
  expect(latestCalibration([], 'front')).toBeNull()
  // Veraltete Fassung (R12.19f, `CALIBRATION_ALGO`): bleibt im Bestand, wird aber nicht mehr angewandt.
  const old = keepCalibrations(cleared, { ...side, id: 'alt', algo: 'kydon-biomech-cal-1', createdAt: '2026-12-09T09:00:00.000Z' })
  expect(old.map((c) => c.id)).toContain('alt')
  expect(latestCalibration(old, 'side')).toBeNull()
  expect(latestCalibration(keepCalibrations(old, { ...side, id: 'neu', createdAt: '2026-12-10T09:00:00.000Z' }), 'side')?.id).toBe('neu')
})
