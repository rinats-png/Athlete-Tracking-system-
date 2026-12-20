import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { TFunction } from 'i18next'
import { CAMERA_EXERCISES, type CameraExercise } from '../src/data/cameraExercises'
import { counterQuality, finishCounter, startCounter, stepCounter, type CounterState } from '../src/domain/repCounter'
import { romUncertainty } from '../src/domain/feedback/observe'
import { tempoBandsFor } from '../src/domain/repTempo'
import { compareToReference, evaluateReference, finishReferenceRecording, keepReferences, referenceFor, REFERENCE_LIMITS, REFERENCE_MAX, type ReferenceRepsV1 } from '../src/domain/referenceReps'
import { currentReferences, REFERENCE_ALGO } from '../src/domain/referenceRecord'
import { DEFAULT_SETTINGS, finishFeedback, inputFromCounter } from '../src/domain/feedback'
import { calibrate, collectNewReps, pushBiomechFrame, pushCalibrationFrame, startBiomech, startCalibration, summarizeCalibration, type RepFeatures } from '../src/domain/biomech'
import { attemptText, referenceLineText, referenceSummaryLines } from '../src/features/workout/feedback/hintText'
import { emptyData, parseStoredData } from '../src/lib/store/schema'
import { APP_LOCALES as LOCALES, type AppLocale } from '../src/i18n/locales'
import { MOVES, SIDE } from './motionModelsSynth'
import { frames, type Cycle } from './repSynth'

/**
 * Referenzwiederholungen der Kalibrierung (R12.19c, docs/r12/tempo.md §7):
 * rein, ohne Browser. Künstliche Figur durch den Zähler der App, daraus
 * Versuche mit Grund, Referenz, Vergleich im Satz und Ablage. Synthetisch:
 * belegt Rechnung und Ablauf, nicht die Erkennung echter Aufnahmen.
 */

const rule = (id: string) => CAMERA_EXERCISES.find((e) => e.id === id) as CameraExercise
const MODEL = 'pose_landmarker_lite/59929e1d'
const AT = '2026-12-20T10:00:00.000Z'

function counted(id: string, move: keyof typeof MOVES, cycles: Cycle[], seed = 3, noise = 0.002): CounterState {
  let s = startCounter(rule(id))
  for (const f of frames(move, cycles, { fps: 30, noise, seed }, SIDE)) s = stepCounter(s, f.t, f.lm, SIDE.aspect)
  return finishCounter(s)
}
const same = (n: number, c: Cycle = { t1: 1.4, t2: 0.9 }): Cycle[] => Array.from({ length: n }, () => ({ ...c }))

function reference(cycles: Cycle[], o: { id?: string; model?: string | null; seed?: number } = {}): ReferenceRepsV1 {
  const done = counted('back_squat', 'back_squat', cycles, o.seed ?? 3)
  const r = finishReferenceRecording({ done, view: 'side', model: o.model === undefined ? MODEL : o.model, id: o.id ?? 'ref-1', createdAt: AT })
  if (!r.reference) throw new Error(`keine Referenz: ${JSON.stringify(r.evaluation.attempts.map((a) => a.reason))}`)
  return r.reference
}

/** Texte aus der Sprachdatei, Platzhalter gefüllt — wie i18next, ohne Browser. */
function tOf(lang: AppLocale): TFunction {
  const data = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf-8'))
  return ((key: string, o: Record<string, unknown> = {}) => {
    const v = key.split('.').reduce<unknown>((d, k) => (d as Record<string, unknown> | undefined)?.[k], data)
    if (typeof v !== 'string') throw new Error(`${lang}: ${key} fehlt`)
    return v.replace(/\{\{(\w+)\}\}/g, (_, n: string) => String(o[n]))
  }) as unknown as TFunction
}
const readSigned = (s: string): number => Number(s.replace('−', '-').replace(',', '.'))

test.describe('Referenzwiederholungen: Aufnahme und Auswahl', () => {
  test('fünf gleiche Wiederholungen: alle verwendet; Umfang, Verlauf und Dauer mit Unsicherheit', () => {
    const done = counted('back_squat', 'back_squat', same(5))
    const { evaluation, reference: ref } = finishReferenceRecording({ done, view: 'side', model: MODEL, id: 'r', createdAt: AT })
    expect(evaluation.attempts).toHaveLength(5)
    expect(evaluation.attempts.every((a) => a.ok)).toBe(true)
    expect(ref).not.toBeNull()
    const r = ref as ReferenceRepsV1
    const roms = done.reps.reps.map((x) => x.romDeg)
    expect(r.n).toBe(5)
    expect(r.rejected).toBe(0)
    expect(r.rom.mean).toBeCloseTo(roms.reduce((a, b) => a + b, 0) / roms.length, 1)
    // Unsicherheit: mindestens der Einzelfehler, mindestens die halbe Spannweite.
    const u = romUncertainty(counterQuality(done).noiseDeg) as number
    expect(r.rom.u).toBeGreaterThanOrEqual(Math.round(u * 10) / 10 - 0.05)
    expect(r.rom.u).toBeGreaterThanOrEqual((Math.max(...roms) - Math.min(...roms)) / 2 - 0.05)
    // Verlauf: Ausgangswert über dem Umkehrwert (Beugen zuerst), erster Weg etwa 1,4 von 2,3 s.
    expect(r.top.mean).toBeGreaterThan(r.bottom.mean)
    expect(r.firstShare!.mean).toBeGreaterThan(0.5)
    expect(r.firstShare!.mean).toBeLessThan(0.7)
    // Dauer wie vom Zähler gemessen (Beginn und Zählung an seinen Schwellen, darum kürzer als die 2,3 s der Figur).
    const tot = done.reps.reps.map((x) => x.phase1S + x.upS)
    expect(r.totalS!.mean).toBeCloseTo(tot.reduce((a, b) => a + b, 0) / tot.length, 1)
    expect(r.totalS!.mean).toBeGreaterThan(1.7)
    expect(r.totalS!.mean).toBeLessThan(2.4)
    expect(r.eccentricS!.mean).toBeGreaterThan(r.concentricS!.mean)
    expect(r.unit).toBe('deg')
    expect([r.rule, r.view, r.model]).toEqual(['back_squat', 'side', MODEL])
  })

  test('unbrauchbare Versuche mit Grund: Teilwiederholung, abweichende Dauer, falsche Ansicht, nicht gezählt', () => {
    const done = counted('back_squat', 'back_squat', [{ t1: 1.4, t2: 0.9 }, { t1: 1.4, t2: 0.9, depth: 0.55 }, { t1: 1.4, t2: 0.9 }, { t1: 3.4, t2: 2.2 }, { t1: 1.4, t2: 0.9 }, { t1: 1.4, t2: 0.9 }])
    const reps = done.reps.reps
    expect(reps).toHaveLength(6)
    // Falsche Ansicht in der fünften Wiederholung (Schätzung je Bild).
    const views = reps.flatMap((r, i) => Array.from({ length: 10 }, (_, k) => ({ t: r.startT + ((r.endT - r.startT) * k) / 9, view: i === 4 ? ('front' as const) : ('side' as const) })))
    // Ein nicht gezählter Zyklus vor allen anderen (Bewegungsmodell).
    const skipped = [{ startT: reps[0].startT - 3, turnT: reps[0].startT - 2.5, endT: reps[0].startT - 2, romDeg: 40, assessment: { verdict: 'rejected' as const, reason: 'sequence' as const, requirements: [], sequence: null, quality: { visibility: 0.9, gaps: 0 } as never, fulfilment: null } }]
    const ev = evaluateReference({ reps, skipped, views, view: 'side' })
    expect(ev.attempts.map((a) => a.reason)).toEqual(['notCounted', null, 'romOutlier', null, 'tempoOutlier', 'wrongView', null])
    expect(ev.usable).toHaveLength(3)
    expect(ev.enough).toBe(true)
    // Jeder Grund hat einen Text in allen Sprachen, der verworfene nennt seinen Grund.
    for (const lang of LOCALES) {
      const t = tOf(lang)
      for (const a of ev.attempts) {
        const s = attemptText(a, t, REFERENCE_LIMITS.maxReps)
        expect(s).toContain(String(a.n))
        if (!a.ok) expect(s.length).toBeGreaterThan(String(a.n).length + 10)
      }
    }
  })

  test('Lücke in der Erkennung: Dauer nicht belastbar, Versuch verworfen', () => {
    const done = counted('back_squat', 'back_squat', [...same(3), { t1: 1.4, t2: 0.9, gapS: 0.4 }, ...same(1)])
    const ev = evaluateReference({ reps: done.reps.reps, skipped: done.reps.skipped })
    const untimed = ev.attempts.filter((a) => a.reason === 'untimed')
    expect(untimed.length).toBeGreaterThanOrEqual(1)
    expect(ev.usable.every((r) => r.timed)).toBe(true)
  })

  test('zu wenige brauchbare: keine Referenz; mehr als fünf: der Rest «nicht nötig»', () => {
    const few = counted('back_squat', 'back_squat', same(2))
    const r1 = finishReferenceRecording({ done: few, view: 'side', model: MODEL, id: 'x', createdAt: AT })
    expect(r1.evaluation.enough).toBe(false)
    expect(r1.reference).toBeNull()
    const many = counted('back_squat', 'back_squat', same(7))
    const r2 = finishReferenceRecording({ done: many, view: 'side', model: MODEL, id: 'y', createdAt: AT })
    expect(r2.evaluation.usable).toHaveLength(REFERENCE_LIMITS.maxReps)
    expect(r2.evaluation.attempts.filter((a) => a.reason === 'extra')).toHaveLength(2)
    expect(r2.reference!.rejected).toBe(0)
  })
})

test.describe('Referenzwiederholungen: Ablage getrennt nach Übung, Ansicht und Modell', () => {
  const ref = (id: string, o: Partial<ReferenceRepsV1>, at: string): ReferenceRepsV1 => ({ v: 1, id, createdAt: at, algo: REFERENCE_ALGO, rule: 'back_squat', view: 'side', model: MODEL, unit: 'deg', n: 3, rejected: 0, roms: [90, 91, 92], rom: { mean: 91, u: 1 }, top: { mean: 170, u: 0.5 }, bottom: { mean: 79, u: 0.5 }, firstShare: { mean: 0.6, u: 0.03 }, concentricS: { mean: 0.9, u: 0.05 }, eccentricS: { mean: 1.4, u: 0.05 }, totalS: { mean: 2.3, u: 0.07 }, fps: 30, noise: 0.4, ...o })

  test('je Schlüssel nur die jüngste, Auswahl genau passend, ohne Modell keine', () => {
    let list: ReferenceRepsV1[] = []
    list = keepReferences(list, ref('a', {}, '2026-12-01T10:00:00.000Z'))
    list = keepReferences(list, ref('b', {}, '2026-12-02T10:00:00.000Z'))
    list = keepReferences(list, ref('c', { view: 'front' }, '2026-12-03T10:00:00.000Z'))
    list = keepReferences(list, ref('d', { model: 'pose_landmarker_full/4eaa5eb7' }, '2026-12-04T10:00:00.000Z'))
    list = keepReferences(list, ref('e', { rule: 'front_squat' }, '2026-12-05T10:00:00.000Z'))
    expect(list.map((r) => r.id)).toEqual(['e', 'd', 'c', 'b'])
    expect(referenceFor(list, 'back_squat', 'side', MODEL)!.id).toBe('b')
    expect(referenceFor(list, 'back_squat', 'front', MODEL)!.id).toBe('c')
    expect(referenceFor(list, 'back_squat', 'side', 'pose_landmarker_full/4eaa5eb7')!.id).toBe('d')
    expect(referenceFor(list, 'back_squat', 'oblique', MODEL)).toBeNull()
    expect(referenceFor(list, 'back_squat', 'side', null)).toBeNull()
    expect(referenceFor(list, 'deadlift', 'side', MODEL)).toBeNull()
    // Veraltete Fassung (R12.19f): bleibt im Bestand, wird aber weder gezeigt noch angewandt; eine neue ersetzt sie.
    const old = keepReferences(list, ref('alt', { rule: 'deadlift', algo: 'kydon-refreps-1' }, '2026-12-06T10:00:00.000Z'))
    expect(old.map((r) => r.id)).toContain('alt')
    expect(referenceFor(old, 'deadlift', 'side', MODEL)).toBeNull()
    expect(currentReferences(old).map((r) => r.id)).toEqual(['e', 'd', 'c', 'b'])
    const renewed = keepReferences(old, ref('neu', { rule: 'deadlift' }, '2026-12-07T10:00:00.000Z'))
    expect(renewed.map((r) => r.id)).not.toContain('alt')
    expect(referenceFor(renewed, 'deadlift', 'side', MODEL)!.id).toBe('neu')
    let many: ReferenceRepsV1[] = []
    for (let i = 0; i < REFERENCE_MAX + 5; i++) many = keepReferences(many, ref(`r${i}`, { rule: `rule_${i}` }, `2026-11-${String((i % 28) + 1).padStart(2, '0')}T10:00:00.000Z`))
    expect(many).toHaveLength(REFERENCE_MAX)
  })

  test('Bestand (Version 49): gültig, ohne Feld leer, ungültiger Eintrag einzeln abgewiesen', () => {
    const list = [ref('a', {}, '2026-12-01T10:00:00.000Z'), ref('c', { view: 'front', concentricS: null, eccentricS: null, firstShare: null }, '2026-12-03T10:00:00.000Z')]
    const d = emptyData() as any
    d.athletes[0].referenceReps = list
    const ok = parseStoredData(d)
    expect(ok.report.rejected).toEqual([])
    expect(ok.data!.athletes[0].referenceReps).toEqual(list)
    delete d.athletes[0].referenceReps
    expect(parseStoredData(d).data!.athletes[0].referenceReps).toEqual([])
    d.athletes[0].referenceReps = [...list, { ...ref('bad', {}, '2026-12-04T10:00:00.000Z'), view: 'oblique' }]
    const bad = parseStoredData(d)
    expect(bad.report.rejected.map((r) => r.kind)).toContain('referenceReps')
    expect(bad.data!.athletes[0].referenceReps).toHaveLength(2)
  })
})

test.describe('Referenzwiederholungen im Satz: Zähler und Rückmeldung', () => {
  const ref = reference(same(5))

  test('gleicher Umfang: im Bereich der Referenz; flacher: kleiner, über dem Messfehler, mit Vorzeichen', () => {
    const sameSet = counted('back_squat', 'back_squat', same(4), 11)
    const c1 = compareToReference(sameSet.reps.reps, ref, { rule: sameSet.rule, noise: counterQuality(sameSet).noiseDeg, bands: tempoBandsFor(sameSet) })!
    expect(c1.rom!.dir).toBe('within')
    const flat = counted('back_squat', 'back_squat', same(4, { t1: 1.4, t2: 0.9, depth: 0.8 }), 11)
    const c2 = compareToReference(flat.reps.reps, ref, { rule: flat.rule, noise: counterQuality(flat).noiseDeg, bands: tempoBandsFor(flat) })!
    expect(c2.rom!.dir).toBe('down')
    expect(c2.rom!.delta).toBeLessThan(-c2.rom!.u)
    // Angezeigte Zahl = gerechnete Zahl, mit Vorzeichen, in allen Sprachen.
    for (const lang of LOCALES) {
      const t = tOf(lang)
      const line = referenceLineText(compareToReference([flat.reps.reps.at(-1)!], ref, { rule: flat.rule, noise: counterQuality(flat).noiseDeg, bands: null }), t, lang, 'deg') as string
      const m = line.match(/([−+-]?\d+(?:[.,]\d)?)°/)
      expect(m, `${lang}: ${line}`).not.toBeNull()
      const live = compareToReference([flat.reps.reps.at(-1)!], ref, { rule: flat.rule, noise: counterQuality(flat).noiseDeg, bands: null })!
      expect(readSigned(m![1])).toBeCloseTo(live.rom!.delta, 1)
      expect(m![1]).toMatch(/^[−-]/)
    }
  })

  test('langsamere Hebephase: Dauer gegen die Referenz länger, Prozent mit Vorzeichen', () => {
    const slow = counted('back_squat', 'back_squat', same(4, { t1: 1.4, t2: 1.8 }), 13)
    const c = compareToReference(slow.reps.reps, ref, { rule: slow.rule, noise: counterQuality(slow).noiseDeg, bands: tempoBandsFor(slow) })!
    expect(c.tempo!.metric).toBe('concentricS')
    expect(c.tempo!.dir).toBe('up')
    expect(c.tempo!.deltaPct).toBeGreaterThan(c.tempo!.uPct)
    for (const lang of LOCALES) {
      const lines = referenceSummaryLines(c, tOf(lang), lang, 'deg')
      const tempo = lines.find((l) => l.id === 'tempo')!.text
      expect(tempo, lang).toContain(`+${c.tempo!.deltaPct}`)
    }
  })

  test('Rückmeldung nach dem Satz nutzt die Referenz: dieselbe Rechnung wie im Vergleich', () => {
    const flat = counted('back_squat', 'back_squat', same(4, { t1: 1.4, t2: 0.9, depth: 0.8 }), 11)
    const bands = tempoBandsFor(flat)
    const s = finishFeedback({ ...inputFromCounter(flat, null), tempoBands: bands, reference: ref, criteria: [] }, { mode: 'live', settings: DEFAULT_SETTINGS })
    expect(s.reference).toEqual(compareToReference(flat.reps.reps, ref, { rule: flat.rule, noise: counterQuality(flat).noiseDeg, bands }))
    expect(s.reference!.rom!.dir).toBe('down')
    // Ohne Referenz kein Vergleich.
    expect(finishFeedback({ ...inputFromCounter(flat, null), tempoBands: bands, criteria: [] }, { mode: 'live', settings: DEFAULT_SETTINGS }).reference).toBeNull()
  })

  test('Referenzwiederholungen füllen den Umfang der Kalibrierung (Merkmale *.rel im Satz)', () => {
    // Stehen, dann fünf Wiederholungen: wie der Kalibrierbildschirm.
    const fr = frames('back_squat', same(5), { fps: 30, noise: 0.002, seed: 5 }, SIDE)
    let cal = startCalibration()
    for (let t = 0; t < 4; t += 1 / 30) cal = pushCalibrationFrame(cal, t, fr[0].lm, SIDE.aspect)
    const sum = summarizeCalibration(cal)
    let s = startCounter(rule('back_squat'))
    let bio = startBiomech(rule('back_squat'), null)
    const feats: RepFeatures[] = []
    for (const f of fr) {
      s = stepCounter(s, 10 + f.t, f.lm, SIDE.aspect)
      bio = pushBiomechFrame(bio, 10 + f.t, f.lm, null, SIDE.aspect)
      const got = collectNewReps(bio, s.reps.reps)
      bio = got.state
      feats.push(...got.features)
    }
    const done = finishCounter(s)
    feats.push(...collectNewReps(bio, done.reps.reps).features)
    const res = finishReferenceRecording({ done, view: 'side', model: MODEL, id: 'r', createdAt: AT })
    const used = new Set(res.evaluation.usable.map((r) => r.index))
    const stand = calibrate(sum, null, { id: 'c', createdAt: AT, requireView: 'side' })
    const withRef = calibrate(sum, { rule: 'back_squat', reps: feats.filter((f) => used.has(f.rep)) }, { id: 'c', createdAt: AT, requireView: 'side' })
    expect(stand.record).not.toBeNull()
    expect(Object.keys(stand.record!.rom)).toHaveLength(0)
    expect(Object.keys(withRef.record!.rom).length).toBeGreaterThan(0)
    expect(withRef.issues).not.toContain('fewReps')
  })
})
