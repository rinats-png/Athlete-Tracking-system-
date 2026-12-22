import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { CAMERA_EXERCISES, IPF_SQUAT_DEPTH, type CameraExercise, type TechniqueCriterion } from '../src/data/cameraExercises'
import { cameraVelocityLoss, finishCounter, startCounter, stepCounter, type CameraVelocityLoss, type CounterState, type Landmark, type Rep, type SkippedCycle } from '../src/domain/repCounter'
import type { CycleAssessment, UnassessableReason } from '../src/domain/motionModels/types'
import {
  CONFIRM_REPS,
  DEFAULT_SETTINGS,
  HINT_CATALOG,
  LOAD_CLASS,
  MAX_IN_SET,
  MIN_GAP_S,
  MIN_OBSERVATION_QUALITY,
  compareWithHistory,
  detectHints,
  finishFeedback,
  inputFromCounter,
  planHints,
  readObservations,
  readRepFeatures,
  setStrain,
  specFor,
  startFeedback,
  startPlan,
  stepFeedback,
  type DetectInput,
  type HintCandidate,
  type PastSet,
  type PlanContext,
  type PlannedHint,
} from '../src/domain/feedback'
import { MIN_OBSERVATION_QUALITY as QUALITY_LEAF } from '../src/domain/feedback/quality'
import { MIN_MEAN_VISIBILITY } from '../src/domain/motionModels/evaluate'
import { BODIES, filmed, MOVES, takeFrames, type Camera } from './motionModelsSynth'

/**
 * Technikfeedback-Engine (R12.8, docs/r12/technikfeedback.md): rein, ohne
 * Browser. Wiederholungen werden von Hand gebaut (Zahlen bekannt), dazu ein
 * Durchlauf mit der räumlichen Figur aus `motionModelsSynth.ts` durch Zähler
 * und Engine. Synthetisch: belegt die Logik, nicht die Erkennung echter
 * Aufnahmen.
 */

const rule = (id: string) => CAMERA_EXERCISES.find((e) => e.id === id) as CameraExercise
const quality = (q: number) => ({ frames: 30, visibility: q, view: 'side' as const, viewShare: 1 })
const counted = (q: number): CycleAssessment => ({ verdict: 'counted', reason: null, requirements: [], sequence: null, quality: quality(q), fulfilment: 1 })
const notAssessable = (reason: UnassessableReason, q = 0.4): CycleAssessment => ({ verdict: 'unassessable', reason, requirements: [], sequence: null, quality: quality(q), fulfilment: null })

/** Wiederholung i (ab 1), alle 3 s, mit Umfang, Tempo und Messqualität. */
function rep(i: number, o: { rom?: number; speed?: number; q?: number | null; timed?: boolean; features?: Rep['features'] } = {}): Rep {
  const startT = i * 3
  const rom = o.rom ?? 90
  return {
    index: i,
    bottomDeg: 170 - rom,
    topDeg: 170,
    romDeg: rom,
    phase1S: 1,
    upS: 1,
    eccentricS: 1,
    concentricS: 1,
    speed: o.speed ?? 90,
    timed: o.timed ?? true,
    angles: {},
    features: o.features ?? {},
    startT,
    turnT: startT + 1,
    endT: startT + 2,
    phases: [
      { kind: 'eccentric', startT, endT: startT + 1 },
      { kind: 'concentric', startT: startT + 1, endT: startT + 2 },
    ],
    assessment: o.q === null ? null : counted(o.q ?? 0.9),
  }
}
const reps = (roms: number[], o: Parameters<typeof rep>[1] = {}) => roms.map((rom, i) => rep(i + 1, { ...o, rom }))
const skip = (endT: number, a: CycleAssessment): SkippedCycle => ({ startT: endT - 2, turnT: endT - 1, endT, romDeg: 40, assessment: a })

/** Rauschen 1 → Unsicherheit je Wiederholung 2, Referenz mindestens 2, Abweichung über 4 ist über dem Messfehler. */
const input = (r: string, rs: Rep[], o: Partial<DetectInput> = {}): DetectInput => ({ rule: rule(r), reps: rs, skipped: [], noise: 1, velocityLoss: null, ...o })
const ctx = (o: Partial<PlanContext> = {}): PlanContext => ({ t: 20, moment: 'inSet', strain: 'normal', mode: 'live', settings: DEFAULT_SETTINGS, ...o })
const cand = (id: HintCandidate['id'], o: Partial<HintCandidate> = {}): HintCandidate => ({ id, confirmations: 3, quality: 0.9, beyondError: true, uncertain: false, reps: [3, 4, 5], at: 15, points: [], params: {}, ...o })
const ids = (hs: readonly { id: string }[]) => hs.map((h) => h.id)
const reasonOf = (held: readonly { id: string; reason: string }[], id: string) => held.find((h) => h.id === id)?.reason ?? null

test.describe('Katalog', () => {
  test('Mindestqualität der Beobachtungen = Sichtbarkeitsgrenze der Bewegungsmodelle (Blattdatei für den Start, R12.16)', () => {
    expect(QUALITY_LEAF).toBe(MIN_MEAN_VISIBILITY)
    expect(MIN_OBSERVATION_QUALITY).toBe(QUALITY_LEAF)
  })

  test('jeder Hinweis hat alle Angaben; Beobachtungen nur über dem Messfehler und mit Mindestqualität', () => {
    const seen = new Set<string>()
    for (const h of HINT_CATALOG) {
      expect(seen.has(h.id), h.id).toBe(false)
      seen.add(h.id)
      expect(h.trigger.length, h.id).toBeGreaterThan(10)
      expect(h.why.length, h.id).toBeGreaterThan(10)
      expect(h.channels.length, h.id).toBeGreaterThan(0)
      expect(h.moments.length, h.id).toBeGreaterThan(0)
      expect(h.cooldownS, h.id).toBeGreaterThan(0)
      expect(h.group, h.id).toBeTruthy()
      expect(h.stage, h.id).toBeGreaterThanOrEqual(0)
      expect(h.stage, h.id).toBeLessThanOrEqual(6)
      if (h.kind === 'capture') {
        expect(h.minQuality, h.id).toBe(0)
        expect(h.beyondError, h.id).toBe(false)
      }
      if (h.kind === 'observation') {
        expect(h.minQuality, h.id).toBeGreaterThanOrEqual(MIN_OBSERVATION_QUALITY)
        expect(h.beyondError, h.id).toBe(true)
        expect('reps' in h.confirm && h.confirm.reps >= CONFIRM_REPS, h.id).toBe(true)
      }
      // Kein fachliches Urteil im festen Katalog: die kommen nur aus Kriterien mit Quelle.
      expect(h.kind, h.id).not.toBe('technique')
    }
  })

  test('Technikurteil nur aus einem Kriterium mit Quelle; Prüfstatus wird mitgeführt', () => {
    expect(specFor('tech.ipf_squat_depth')).toBeNull()
    const s = specFor('tech.ipf_squat_depth', [IPF_SQUAT_DEPTH])
    expect(s?.kind).toBe('technique')
    expect(s?.review).toEqual({ state: 'unreviewed' })
    expect(s?.trigger).toContain('ipf_technical_rules')
  })

  test('Ton und Sprache sind von Haus aus aus, das Bild an', () => {
    expect(DEFAULT_SETTINGS).toEqual({ visual: true, tone: false, speech: false })
  })
})

test.describe('Belastung', () => {
  test('jede Zählregel hat eine Belastungsklasse; freie Last und Sprünge gelten als schwer', () => {
    for (const r of CAMERA_EXERCISES) expect(LOAD_CLASS[r.id], r.id).toBeTruthy()
    expect(setStrain({ ruleId: 'back_squat' })).toBe('heavy')
    expect(setStrain({ ruleId: 'deadlift' })).toBe('heavy')
    expect(setStrain({ ruleId: 'squat_jump' })).toBe('heavy')
    expect(setStrain({ ruleId: 'lat_pulldown' })).toBe('normal')
    expect(setStrain({ ruleId: 'push_up' })).toBe('normal')
    // Körpergewicht mit Zusatzlast: schwer. Unbekannte Regel: im Zweifel schwer.
    expect(setStrain({ ruleId: 'dip', weightKg: 10 })).toBe('heavy')
    expect(setStrain({ ruleId: 'unbekannt' })).toBe('heavy')
    // Herabstufen geht nicht.
    expect(setStrain({ ruleId: 'back_squat', heavy: false })).toBe('heavy')
  })
})

test.describe('Erkennen', () => {
  test('Umfang kleiner als am Satzbeginn: erst nach zwei Wiederholungen in Folge über dem Messfehler', () => {
    // Referenz 90 (Wdh 1–2), Unsicherheit 2 + 2 = 4.
    const one = detectHints(input('push_up', reps([90, 90, 89, 80])))
    expect(one.rom.reference).toEqual({ reps: [1, 2], value: 90, u: 2 })
    const c1 = one.candidates.find((c) => c.id === 'obs.romReduced')
    expect(c1?.confirmations).toBe(1)
    expect(reasonOf(planHints(startPlan(), one.candidates, ctx()).held, 'obs.romReduced')).toBe('unconfirmed')

    const two = detectHints(input('push_up', reps([90, 90, 89, 80, 79])))
    const c2 = two.candidates.find((c) => c.id === 'obs.romReduced')
    expect(c2).toMatchObject({ confirmations: 2, beyondError: true, uncertain: false, reps: [4, 5], params: { delta: -11, u: 4, n: 2 } })
    expect(c2?.points).toEqual(['shoulder', 'elbow', 'wrist'])
    const r = planHints(startPlan(), two.candidates, ctx())
    expect(ids(r.emit)).toEqual(['obs.romReduced'])
    expect(r.emit[0].channels).toEqual(['visual'])
  })

  test('eine Wiederholung ohne Abweichung beendet die Bestätigung', () => {
    const d = detectHints(input('push_up', reps([90, 90, 80, 79, 90])))
    expect(d.candidates.find((c) => c.id.startsWith('obs.rom'))).toBeUndefined()
  })

  test('im Messfehler kein Hinweis', () => {
    const d = detectHints(input('push_up', reps([90, 90, 87, 87, 86])))
    expect(d.rom.obs.every((o) => !o.beyondError)).toBe(true)
    expect(d.candidates.filter((c) => c.id.startsWith('obs.'))).toEqual([])
    // Streuen schon die ersten zwei, wächst die Unsicherheit der Referenz mit.
    const wide = detectHints(input('push_up', reps([100, 80, 84, 84, 84])))
    expect(wide.rom.reference?.u).toBe(10)
    expect(wide.candidates.filter((c) => c.id.startsWith('obs.'))).toEqual([])
  })

  test('ohne bekanntes Rauschen keine Beobachtung des Umfangs', () => {
    const d = detectHints(input('push_up', reps([90, 90, 70, 70]), { noise: null }))
    expect(d.rom.obs).toEqual([])
    expect(d.candidates).toEqual([])
  })

  test('knapp über dem Messfehler: als unsicher gekennzeichnet', () => {
    const d = detectHints(input('push_up', reps([90, 90, 84, 84])))
    expect(d.candidates.find((c) => c.id === 'obs.romReduced')).toMatchObject({ uncertain: true, confirmations: 2 })
  })

  test('unter der Mindestqualität keine Beobachtung', () => {
    const d = detectHints(input('push_up', reps([90, 90, 80, 79], { q: 0.5 })))
    expect(d.rom.reference).toBeNull()
    expect(d.candidates).toEqual([])
    // Ohne Bewegungsmodell (keine Qualität): ebenfalls nicht.
    expect(detectHints(input('push_up', reps([90, 90, 80, 79], { q: null }))).candidates).toEqual([])
  })

  test('Tempo deutlich langsamer: gegen das Fehlerband des Bestands', () => {
    const loss: CameraVelocityLoss = { percent: 22, bandPct: 6, withinNoise: false }
    const rs = [100, 98, 95, 80, 78].map((speed, i) => rep(i + 1, { speed }))
    const d = detectHints(input('push_up', rs, { velocityLoss: loss }))
    expect(d.tempo.best).toBe(100)
    const c = d.candidates.find((x) => x.id === 'obs.tempoSlower')
    expect(c).toMatchObject({ confirmations: 2, reps: [4, 5], params: { percent: 22, band: 6, n: 2 }, uncertain: false })
    // Ohne Fehlerband keine Aussage.
    expect(detectHints(input('push_up', rs, { velocityLoss: { percent: 22, bandPct: null, withinNoise: false } })).candidates).toEqual([])
    // Im Fehlerband keine Aussage.
    expect(detectHints(input('push_up', rs, { velocityLoss: { percent: 22, bandPct: 25, withinNoise: true } })).candidates).toEqual([])
  })

  test('Aufnahme: Ansicht, Sichtbarkeit mit Körperteilen, zu wenige Bilder, Licht', () => {
    const rs = reps([90, 90])
    const view = detectHints(input('back_squat', rs, { skipped: [skip(10, notAssessable('view')), skip(13, notAssessable('view'))] }))
    expect(view.candidates.find((c) => c.id === 'capture.viewSide')?.confirmations).toBe(2)

    // Ohne nicht messbares Merkmal: die Punkte des Zählwinkels (Knie: Hüfte, Knie, Füße).
    const vis = detectHints(input('back_squat', [...rs, rep(3, { timed: false })], { skipped: [skip(9.5, notAssessable('lowVisibility'))] }))
    const v = vis.candidates.find((c) => c.id === 'capture.visibility')
    expect(v?.confirmations).toBe(2)
    expect(v?.params.parts).toEqual(['hip', 'knee', 'ankle'])
    // Verdeckt mit nicht messbarem Merkmal: dessen Punkte (Rumpf: Schultern, Hüfte).
    const occluded: CycleAssessment = { ...notAssessable('occluded'), requirements: [{ id: 'trunkUpright', signal: 'trunk', take: 'max', op: 'atMost', bound: 45, value: null, met: null }] }
    const occ = detectHints(input('back_squat', rs, { skipped: [skip(10, occluded), skip(13, occluded)] }))
    expect(occ.candidates.find((c) => c.id === 'capture.visibility')?.params.parts).toEqual(['shoulder', 'hip'])

    const few = detectHints(input('push_up', rs, { skipped: [skip(10, notAssessable('fewFrames')), skip(13, notAssessable('fewFrames'))] }))
    expect(few.candidates.find((c) => c.id === 'capture.fewFrames')?.confirmations).toBe(2)

    // Licht: Sekunden ohne Unterbrechung; erst ab zwei Sekunden.
    const dark1 = detectHints(input('push_up', rs, { lowLightS: 1, t: 30 }))
    expect(reasonOf(planHints(startPlan(), dark1.candidates, ctx({ t: 30 })).held, 'capture.light')).toBe('unconfirmed')
    const dark2 = detectHints(input('push_up', rs, { lowLightS: 2.5, t: 30 }))
    expect(ids(planHints(startPlan(), dark2.candidates, ctx({ t: 30 })).emit)).toEqual(['capture.light'])
  })

  test('Seiten: Merkmale links und rechts (R12.6), gegen den Vertrag geprüft', () => {
    const f = (rep: number, l: number, r: number) => ({
      rep,
      features: [
        { id: 'knee.flexMax', value: l, unit: 'deg', u: 2, quality: 0.9, side: 'L' },
        { id: 'knee.flexMax', value: r, unit: 'deg', u: 2, quality: 0.9, side: 'R' },
      ],
      unavailable: [],
    })
    const rf = [f(1, 100, 101), f(2, 100, 110), f(3, 100, 111)]
    const d = detectHints(input('back_squat', reps([90, 90, 90]), { repFeatures: rf }))
    expect(d.sides.map((s) => s.beyondError)).toEqual([false, true, true])
    expect(d.candidates.find((c) => c.id === 'obs.sideDiff')).toMatchObject({ confirmations: 2, reps: [2, 3], params: { feature: 'knee.flexMax' } })
    // Eine Seite unter der Mindestqualität: kein Vergleich.
    const low = rf.map((r) => ({ ...r, features: r.features.map((x) => (x.side === 'L' ? { ...x, quality: 0.3 } : x)) }))
    expect(detectHints(input('back_squat', reps([90, 90, 90]), { repFeatures: low })).candidates).toEqual([])
  })

  test('Merkmale der Familie «rom» (R12.6) und fremde Beobachtungen', () => {
    const rf = [100, 100, 90, 89].map((v, i) => ({ rep: i + 1, features: [{ id: 'hip.rom', value: v, unit: 'deg', u: 1, quality: 0.8 }], unavailable: [] }))
    const d = detectHints(input('push_up', reps([90, 90, 90, 90]), { repFeatures: rf, families: { 'hip.rom': 'rom' } }))
    expect(d.candidates.find((c) => c.id === 'obs.romReduced')).toMatchObject({ confirmations: 2, params: { feature: 'hip.rom' } })
    // Ohne Familie: kein Hinweis aus dem Merkmal.
    expect(detectHints(input('push_up', reps([90, 90, 90, 90]), { repFeatures: rf })).candidates).toEqual([])
    // Fremde Beobachtung ohne Qualitätsangabe: erkannt, aber die Planung hält sie zurück.
    const ext = detectHints(input('push_up', reps([90, 90, 90, 90]), { observations: [{ featureId: 'x.rom', reference: 'setStart', delta: -8, beyondError: true, reps: [3, 4] }], families: { 'x.rom': 'rom' } }))
    const c = ext.candidates.find((x) => x.id === 'obs.romReduced')
    expect(c?.quality).toBeNull()
    expect(reasonOf(planHints(startPlan(), ext.candidates, ctx()).held, 'obs.romReduced')).toBe('quality')
  })

  test('nie «kleiner» und «größer» zugleich: die stärkere Belegung entscheidet', () => {
    const rf = [100, 100, 110, 111, 112].map((v, i) => ({ rep: i + 1, features: [{ id: 'hip.rom', value: v, unit: 'deg', u: 1, quality: 0.8 }], unavailable: [] }))
    const d = detectHints(input('push_up', reps([90, 90, 80, 79]), { repFeatures: rf, families: { 'hip.rom': 'rom' } }))
    const rom = d.candidates.filter((c) => c.id === 'obs.romReduced' || c.id === 'obs.romIncreased')
    expect(rom).toHaveLength(1)
    expect(rom[0].id).toBe('obs.romIncreased')
  })

  test('Vertrag: ungültige Eingänge werden einzeln verworfen und gezählt', () => {
    const r = readRepFeatures([
      { rep: 1, features: [{ id: 'a', value: 1, unit: 'deg', u: 1, quality: 0.9 }, { id: 'b', value: Number.NaN, unit: 'deg', u: 1, quality: 0.9 }, { id: 'c', value: 1, unit: 'mm', u: 1, quality: 0.9 }], unavailable: [{ id: 'd', reason: 'view' }, { id: 'e', reason: 'nebel' }] },
      { rep: 0, features: [], unavailable: [] },
      'kaputt',
    ])
    expect(r.ok).toHaveLength(1)
    expect(r.ok[0].features.map((f) => f.id)).toEqual(['a'])
    expect(r.ok[0].unavailable.map((f) => f.id)).toEqual(['d'])
    expect(r.issues.map((i) => i.problem).sort()).toEqual(['notObject', 'reason', 'rep', 'unit', 'value'])
    expect(readRepFeatures({}).issues[0].problem).toBe('notArray')
    expect(readRepFeatures(undefined)).toEqual({ ok: [], issues: [] })
    const o = readObservations([{ featureId: 'x', reference: 'gestern', delta: 1, beyondError: true, reps: [1] }, { featureId: 'y', reference: 'setStart', delta: 1, beyondError: 'ja', reps: [1] }, { featureId: 'z', reference: 'setStart', delta: 1, beyondError: true, reps: [1.5] }])
    expect(o.ok).toEqual([])
    expect(o.issues.map((i) => i.problem)).toEqual(['reference', 'beyondError', 'reps'])
    const d = detectHints(input('push_up', reps([90, 90]), { repFeatures: [{ rep: 1, features: [{ id: 'q', value: 1, unit: 'deg', u: -1, quality: 0.9 }], unavailable: [] }] }))
    expect(d.issues).toHaveLength(1)
  })

  test('Technikurteil: Merkmal in Folge nicht erreicht, immer als Schätzung', () => {
    const rs = [true, false, false].map((depth, i) => rep(i + 1, { features: { depthReached: depth } }))
    const d = detectHints(input('back_squat', rs, { criteria: [IPF_SQUAT_DEPTH] }))
    const c = d.candidates.find((x) => x.id === 'tech.ipf_squat_depth')
    expect(c).toMatchObject({ confirmations: 2, uncertain: true, reps: [2, 3], params: { criterion: 'ipf_squat_depth' } })
    expect(c?.points).toEqual(['hip', 'knee'])
    // Ohne übergebenes Kriterium kein Urteil.
    expect(detectHints(input('back_squat', rs)).candidates.find((x) => x.id.startsWith('tech.'))).toBeUndefined()
  })
})

test.describe('Planen', () => {
  test('gleiche Eingabe, gleiche Ausgabe — auch bei anderer Reihenfolge der Kandidaten', () => {
    const cs = [cand('obs.tempoSlower'), cand('capture.visibility', { beyondError: null, quality: null }), cand('obs.romReduced'), cand('obs.sideDiff')]
    const a = planHints(startPlan(), cs, ctx({ moment: 'rest' }))
    const b = planHints(startPlan(), [...cs].reverse(), ctx({ moment: 'rest' }))
    expect(b).toEqual(a)
    expect(planHints(startPlan(), cs, ctx({ moment: 'rest' }))).toEqual(a)
    const s1 = startFeedback()
    const inp = input('push_up', reps([90, 90, 80, 79]))
    expect(stepFeedback(s1, inp, ctx())).toEqual(stepFeedback(s1, inp, ctx()))
  })

  test('Ruhezeit: derselbe Hinweis nicht vor Ablauf; Beobachtungen nur einmal je Satz', () => {
    const vis = cand('capture.visibility', { beyondError: null, quality: null })
    let s = startPlan()
    let r = planHints(s, [vis], ctx({ t: 10 }))
    expect(ids(r.emit)).toEqual(['capture.visibility'])
    s = r.state
    r = planHints(s, [vis], ctx({ t: 25 }))
    expect(reasonOf(r.held, 'capture.visibility')).toBe('cooldown')
    r = planHints(r.state, [vis], ctx({ t: 31 }))
    expect(ids(r.emit)).toEqual(['capture.visibility'])

    let p = planHints(startPlan(), [cand('obs.romReduced')], ctx({ t: 10 }))
    expect(ids(p.emit)).toEqual(['obs.romReduced'])
    p = planHints(p.state, [cand('obs.romReduced')], ctx({ t: 500 }))
    expect(reasonOf(p.held, 'obs.romReduced')).toBe('cooldown')
  })

  test('Konflikt: je Gruppe einer, nie «kleiner» und dann «größer»', () => {
    const r = planHints(startPlan(), [cand('obs.romIncreased'), cand('obs.romReduced')], ctx({ moment: 'rest' }))
    expect(ids(r.emit)).toEqual(['obs.romReduced'])
    expect(reasonOf(r.held, 'obs.romIncreased')).toBe('conflict')
    // Später in der Pause: die andere Richtung derselben Gruppe bleibt gesperrt.
    const later = planHints(r.state, [cand('obs.romIncreased')], ctx({ moment: 'rest', t: 200 }))
    expect(reasonOf(later.held, 'obs.romIncreased')).toBe('conflict')
    // Ansicht seitlich und frontal: dieselbe Gruppe.
    const v = planHints(startPlan(), [cand('capture.viewSide', { beyondError: null }), cand('capture.viewFront', { beyondError: null })], ctx({ moment: 'afterSet' }))
    expect(v.emit).toHaveLength(1)
  })

  test('Aufnahme zuerst: liegt im Satz ein Aufnahmeproblem an, schweigen Beobachtungen', () => {
    const r = planHints(startPlan(), [cand('obs.romReduced'), cand('capture.visibility', { beyondError: null, quality: null })], ctx())
    expect(ids(r.emit)).toEqual(['capture.visibility'])
    expect(reasonOf(r.held, 'obs.romReduced')).toBe('captureFirst')
  })

  test('Mindestqualität und Messfehler in der Planung', () => {
    const r = planHints(startPlan(), [cand('obs.romReduced', { quality: 0.55 }), cand('obs.tempoSlower', { beyondError: false })], ctx())
    expect(r.emit).toEqual([])
    expect(reasonOf(r.held, 'obs.romReduced')).toBe('quality')
    expect(reasonOf(r.held, 'obs.tempoSlower')).toBe('withinError')
  })

  test('Abstand und Grenze im Satz', () => {
    const light = cand('capture.light', { confirmations: 3, beyondError: null, quality: null })
    const vis = cand('capture.visibility', { beyondError: null, quality: null })
    const few = cand('capture.fewFrames', { beyondError: null, quality: null })
    let r = planHints(startPlan(), [light, vis], ctx({ t: 0 }))
    expect(ids(r.emit)).toEqual(['capture.light'])
    expect(reasonOf(r.held, 'capture.visibility')).toBe('gap')
    r = planHints(r.state, [vis], ctx({ t: MIN_GAP_S - 1 }))
    expect(reasonOf(r.held, 'capture.visibility')).toBe('gap')
    r = planHints(r.state, [vis], ctx({ t: MIN_GAP_S }))
    expect(ids(r.emit)).toEqual(['capture.visibility'])
    expect(r.state.inSetCount).toBe(MAX_IN_SET)
    r = planHints(r.state, [few], ctx({ t: 3 * MIN_GAP_S }))
    expect(reasonOf(r.held, 'capture.fewFrames')).toBe('limit')
    // In der Pause gilt die Grenze des Satzes nicht.
    expect(ids(planHints(r.state, [few], ctx({ t: 4 * MIN_GAP_S, moment: 'rest' })).emit)).toEqual(['capture.fewFrames'])
  })

  test('Kanäle: nur eingeschaltete; nichts eingeschaltet → nichts im Satz, die Zusammenfassung bleibt', () => {
    const c = [cand('capture.visibility', { beyondError: null, quality: null })]
    expect(planHints(startPlan(), c, ctx({ settings: { visual: true, tone: true, speech: true } })).emit[0].channels).toEqual(['visual', 'tone', 'speech'])
    const off = planHints(startPlan(), c, ctx({ settings: { visual: false, tone: false, speech: false } }))
    expect(reasonOf(off.held, 'capture.visibility')).toBe('noChannel')
    const after = planHints(startPlan(), c, ctx({ moment: 'afterSet', settings: { visual: false, tone: true, speech: true } }))
    expect(after.emit[0].channels).toEqual(['visual'])
  })

  test('schwere Übung: im Satz nur Aufnahmehinweise, alles andere in Pause und Zusammenfassung', () => {
    const strain = setStrain({ ruleId: 'back_squat' })
    const inp = input('back_squat', reps([90, 90, 80, 79]))
    const d = detectHints(inp)
    expect(ids(d.candidates)).toEqual(['obs.romReduced'])
    const inSet = planHints(startPlan(), d.candidates, ctx({ strain }))
    expect(inSet.emit).toEqual([])
    expect(reasonOf(inSet.held, 'obs.romReduced')).toBe('heavy')
    // Aufnahmeproblem: auch bei schwerer Übung im Satz.
    const cap = planHints(startPlan(), [...d.candidates, cand('capture.visibility', { beyondError: null, quality: null })], ctx({ strain }))
    expect(ids(cap.emit)).toEqual(['capture.visibility'])
    expect(ids(planHints(startPlan(), d.candidates, ctx({ strain, moment: 'rest' })).emit)).toEqual(['obs.romReduced'])
    const sum = finishFeedback(inp, { mode: 'live', settings: DEFAULT_SETTINGS })
    expect(ids(sum.hints)).toEqual(['obs.romReduced'])
  })

  test('ungeprüftes Technikurteil nur im Vorschaubau; geprüft auch live', () => {
    const rs = [false, false].map((depth, i) => rep(i + 1, { features: { depthReached: depth } }))
    const inp = input('back_squat', rs, { criteria: [IPF_SQUAT_DEPTH] })
    const c = detectHints(inp).candidates
    const rest = (mode: PlanContext['mode']) => planHints(startPlan(), c, ctx({ moment: 'rest', mode, criteria: [IPF_SQUAT_DEPTH] }))
    expect(reasonOf(rest('live').held, 'tech.ipf_squat_depth')).toBe('unreviewed')
    expect(reasonOf(rest('off').held, 'tech.ipf_squat_depth')).toBe('unreviewed')
    const pv = rest('preview').emit.find((h) => h.id === 'tech.ipf_squat_depth') as PlannedHint
    expect(pv.unreviewed).toBe(true)
    expect(pv.uncertain).toBe(true)
    const reviewed: TechniqueCriterion = { ...IPF_SQUAT_DEPTH, review: { state: 'reviewed', reviewer: 'Prüffall', reviewedOn: '2026-12-20', note: 'nur Prüffall' } }
    const cr = detectHints({ ...inp, criteria: [reviewed] }).candidates
    const live = planHints(startPlan(), cr, ctx({ moment: 'rest', mode: 'live', criteria: [reviewed] }))
    expect(live.emit.find((h) => h.id === 'tech.ipf_squat_depth')?.unreviewed).toBe(false)
    // Zusammenfassung im Live-Bau: das ungeprüfte Urteil fehlt.
    expect(ids(finishFeedback(inp, { mode: 'live', settings: DEFAULT_SETTINGS }).hints)).not.toContain('tech.ipf_squat_depth')
    expect(ids(finishFeedback(inp, { mode: 'preview', settings: DEFAULT_SETTINGS }).hints)).toContain('tech.ipf_squat_depth')
  })
})

test.describe('Zusammenfassung und frühere Einheiten', () => {
  test('Wiederholungen im Vergleich mit Fehlerband', () => {
    const rs = [rep(1, { rom: 90, speed: 100 }), rep(2, { rom: 90, speed: 98 }), rep(3, { rom: 88, speed: 97 }), rep(4, { rom: 90, speed: 80 }), rep(5, { rom: 89, speed: 78 }), rep(6, { rom: 80, timed: false })]
    const rejected: CycleAssessment = { ...counted(0.9), verdict: 'rejected', reason: 'sequence' }
    const s = finishFeedback(input('push_up', rs, { velocityLoss: { percent: 22, bandPct: 6, withinNoise: false }, skipped: [skip(9.5, rejected), skip(30, notAssessable('occluded'))] }), { mode: 'live', settings: DEFAULT_SETTINGS })
    expect(s.count).toBe(6)
    expect(s.unit).toBe('deg')
    expect(s.romU).toBe(2)
    expect(s.rows.map((r) => r.romVsStart)).toEqual([null, null, 'within', 'within', 'within', 'below'])
    expect(s.rows.map((r) => r.tempoVsStart)).toEqual([null, null, 'within', 'slower', 'slower', null])
    expect(s.rows.map((r) => r.reference)).toEqual([true, true, false, false, false, false])
    expect(s.rows[5]).toMatchObject({ timed: false, durationS: null, tempoPct: null })
    expect(s.rows[0]).toMatchObject({ durationS: 2, firstS: 1, secondS: 1, phases: ['eccentric', 'concentric'], tempoPct: 100 })
    expect(s.notCounted).toEqual({ total: 2, unassessable: { occluded: 1 }, rejected: 1, rejectedBy: { sequence: 1 } })
    // Gezeigt wird alles Belegte: Sichtbarkeit (Wdh 6 ohne Zeit, danach verdeckt) und Tempo; der Umfang erst einmal kleiner — unbestätigt.
    expect(ids(s.hints)).toEqual(['capture.visibility', 'obs.tempoSlower'])
  })

  test('Umfang und Tempo zugleich kleiner: kein Tempohinweis (Grad/s hängt am Umfang)', () => {
    const rs = [rep(1, { rom: 90, speed: 100 }), rep(2, { rom: 90, speed: 100 }), rep(3, { rom: 72, speed: 80 }), rep(4, { rom: 72, speed: 80 })]
    const inp = input('push_up', rs, { velocityLoss: { percent: 20, bandPct: 6, withinNoise: false } })
    expect(ids(detectHints(inp).candidates)).toEqual(['obs.romReduced'])
    // Die Zusammenfassung zeigt beide Messwerte.
    const s = finishFeedback(inp, { mode: 'live', settings: DEFAULT_SETTINGS })
    expect(s.rows.map((r) => r.tempoVsStart)).toEqual([null, null, 'slower', 'slower'])
    expect(ids(s.hints)).toEqual(['obs.romReduced'])
  })

  const past = (date: string, rom: number, speed = 90): PastSet => ({ date, ruleId: 'push_up', unit: 'deg', view: 'side', reps: [0, 1, 2, 3].map((i) => ({ durationS: 2, rom: rom + (i % 2), speed })) })

  test('frühere Einheiten: Urteil erst mit eigenem Messfehler (fünf Werte), über change.ts', () => {
    const cur = reps([70, 70, 71, 70])
    // Ein früherer Satz: kein Messfehler bekannt — kein Urteil, kein Hinweis.
    const one = compareWithHistory({ ruleId: 'push_up', unit: 'deg', view: 'side', date: '2026-12-20', reps: cur }, [past('2026-12-01', 90)])
    expect(one.lines.find((l) => l.metric === 'rom')).toMatchObject({ verdict: 'unknown_error', missing: 3 })
    // Kein früherer Satz.
    expect(compareWithHistory({ ruleId: 'push_up', unit: 'deg', date: '2026-12-20', reps: cur }, []).lines.find((l) => l.metric === 'rom')?.verdict).toBe('first')
    // Sieben frühere Sätze um 90 °: 70 ° liegt über dem eigenen Messfehler.
    const many = ['01', '03', '05', '07', '09', '11', '13'].map((d, i) => past(`2026-12-${d}`, 90 + (i % 2), 90 + (i % 3)))
    const h = compareWithHistory({ ruleId: 'push_up', unit: 'deg', view: 'side', date: '2026-12-20', reps: cur }, many)
    const rom = h.lines.find((l) => l.metric === 'rom')
    expect(rom?.verdict).toBe('lower')
    expect(rom?.previousDate).toBe('2026-12-13')
    expect(h.lines.find((l) => l.metric === 'speed')?.verdict).toBe('within_noise')
    // Andere Regel, andere Ansicht und spätere Sätze zählen nicht.
    const other = compareWithHistory({ ruleId: 'push_up', unit: 'deg', view: 'side', date: '2026-12-20', reps: cur }, [...many.map((p) => ({ ...p, ruleId: 'dip' })), { ...past('2026-12-15', 90), view: 'front' }, past('2026-12-24', 90)])
    expect(other.sets).toBe(0)
    // Als Hinweis: nur in Pause und Zusammenfassung, nur Bild.
    const d = detectHints(input('push_up', cur, { history: { past: many, date: '2026-12-20', unit: 'deg', view: 'side' } }))
    const c = d.candidates.find((x) => x.id === 'obs.romLowerThanBefore')
    expect(c).toMatchObject({ confirmations: 4, beyondError: true, params: { date: '2026-12-13' } })
    expect(reasonOf(planHints(startPlan(), d.candidates, ctx()).held, 'obs.romLowerThanBefore')).toBe('moment')
    expect(ids(planHints(startPlan(), d.candidates, ctx({ moment: 'rest' })).emit)).toEqual(['obs.romLowerThanBefore'])
  })
})

test.describe('Texte', () => {
  const LANGS = ['de', 'en', 'fr', 'es', 'nl', 'da', 'nb', 'sv'] as const
  const files = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(readFileSync(`src/i18n/${l}.extra.json`, 'utf-8')) as Record<string, unknown>]))
  const at = (o: unknown, key: string): unknown => key.split('.').reduce<unknown>((x, k) => (x != null && typeof x === 'object' ? (x as Record<string, unknown>)[k] : undefined), o)
  const keys = new Set<string>()
  for (const h of HINT_CATALOG) {
    keys.add(h.textKey)
    if (h.kind === 'observation') keys.add(`${h.textKey}Uncertain`)
  }
  keys.add(specFor('tech.ipf_squat_depth', [IPF_SQUAT_DEPTH])?.textKey as string)

  test('jeder Hinweistext in allen acht Sprachen, gleiche Platzhalter', () => {
    for (const k of keys) {
      const de = at(files.de, k)
      expect(typeof de, `de ${k}`).toBe('string')
      const ph = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort()
      for (const l of LANGS) {
        const v = at(files[l], k)
        expect(typeof v, `${l} ${k}`).toBe('string')
        expect(ph(v as string), `${l} ${k}`).toEqual(ph(de as string))
      }
    }
  })

  test('kein «falsch», keine Diagnose; unsichere Texte sagen es', () => {
    const all = JSON.stringify(at(files.de, 'feedback'))
    expect(all).not.toMatch(/falsch|Fehlhaltung|Verletzung|Risiko|gefährlich|ideal/i)
    for (const k of keys) if (k.endsWith('Uncertain')) expect(at(files.de, k) as string, k).toContain('vermutlich')
    const en = JSON.stringify(at(files.en, 'feedback'))
    expect(en).not.toMatch(/\bwrong\b|incorrect|injur|\brisk\b|danger|ideal/i)
  })
})

test.describe('Durchlauf mit Figur', () => {
  const SIDE_CAM: Camera = { yaw: 0, aspect: 9 / 16, distance: 4, height: 1 }

  /** Liegestütze, ab der vierten Wiederholung flacher: Zähler und Engine wie in der Oberfläche. */
  function run(ruleId: string, move: keyof typeof MOVES, depth: (rep: number) => number, n = 7) {
    const gen = filmed(MOVES[move], BODIES.mittel, SIDE_CAM)
    const frames = takeFrames(gen, n, { fps: 30, t1: 0.9, t2: 0.9, noise: 0.002, seed: 7, edit: (_t: number, lm: Landmark[], r: number, u: number) => (r >= 0 && depth(r) !== 1 ? gen(u * depth(r)) : lm) })
    let s: CounterState = startCounter(rule(ruleId))
    let fb = startFeedback()
    const emitted: PlannedHint[] = []
    const held: string[] = []
    for (const f of frames) {
      const before = s.reps.reps.length
      s = stepCounter(s, f.t, f.lm, SIDE_CAM.aspect)
      if (s.reps.reps.length !== before) {
        const r = stepFeedback(fb, inputFromCounter(s, cameraVelocityLoss(s)), { t: f.t, moment: 'inSet', strain: setStrain({ ruleId }), mode: 'live', settings: DEFAULT_SETTINGS })
        fb = r.state
        emitted.push(...r.emit)
        held.push(...r.held.map((h) => `${h.id}:${h.reason}`))
      }
    }
    s = finishCounter(s)
    const summary = finishFeedback(inputFromCounter(s, cameraVelocityLoss(s)), { mode: 'live', settings: DEFAULT_SETTINGS })
    return { s, emitted, held, summary }
  }

  test('gleichmäßige Liegestütze: kein Hinweis', () => {
    const { s, emitted, summary } = run('push_up', 'push_up', () => 1)
    expect(s.reps.reps.length).toBe(7)
    expect(emitted).toEqual([])
    expect(summary.hints).toEqual([])
    expect(summary.rows.every((r) => r.romVsStart !== 'below' && r.romVsStart !== 'above')).toBe(true)
  })

  test('flacher werdende Liegestütze: «Umfang reduziert» im Satz, einmal', () => {
    const { s, emitted, summary } = run('push_up', 'push_up', (r) => (r >= 3 ? 0.8 : 1))
    expect(s.reps.reps.length).toBe(7)
    expect(ids(emitted)).toEqual(['obs.romReduced'])
    expect(emitted[0].moment).toBe('inSet')
    expect(summary.rows.slice(3).every((r) => r.romVsStart === 'below')).toBe(true)
    expect(ids(summary.hints)).toContain('obs.romReduced')
  })

  test('flacher werdende Kniebeugen (schwere Übung): im Satz still, danach in der Zusammenfassung', () => {
    const { s, emitted, held, summary } = run('back_squat', 'back_squat', (r) => (r >= 3 ? 0.85 : 1))
    expect(s.reps.reps.length).toBe(7)
    expect(emitted).toEqual([])
    expect(held).toContain('obs.romReduced:heavy')
    expect(ids(summary.hints)).toContain('obs.romReduced')
  })
})
