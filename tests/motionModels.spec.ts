import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { CAMERA_EXERCISES, type CameraExercise } from '../src/data/cameraExercises'
import { cameraRuleFor, counterSummary, finishCounter, startCounter, stepCounter, type CounterState, type Landmark } from '../src/domain/repCounter'
import { assessCycle, cameraSuitability, frameView, MOTION_MODELS, motionModelFor, NOT_COUNTED, openCycle, addSample, resolveAfter, type FrameSample } from '../src/domain/motionModels'
import { boundAngle, SIDE_SWITCH_S, stepReps } from '../src/domain/repCounter'
import { BODIES, filmed, MOVES, rng, takeFrames, type Camera, type Take } from './motionModelsSynth'
import { aufnahme, type Perspektive } from './motion/aufnahme'
import { KOERPERBAUTEN } from './motion/koerper'

/**
 * Übungsspezifische Bewegungsmodelle (R12.2, docs/r12/bewegungsmodelle.md):
 * rein, ohne Browser. Die Bewegungen kommen aus einer räumlichen Figur
 * (`motionModelsSynth.ts`) mit drei Körperbauten, gefilmt seitlich, schräg
 * und von vorn, hoch- und querkant, mit Perspektive, Rauschen und
 * schwankender Bildrate. Synthetisch: belegt die Logik, nicht die Erkennung
 * echter Aufnahmen.
 */

const registry = JSON.parse(readFileSync('src/data/library/exerciseRegistry.json', 'utf-8')) as { id: string; name: string; parameters: string[]; patterns: string[] }[]
const entry = (id: string) => registry.find((r) => r.id === id) as (typeof registry)[number]
const rule = (id: string) => CAMERA_EXERCISES.find((e) => e.id === id) as CameraExercise

const SIDE: Camera = { yaw: 0, aspect: 9 / 16, distance: 4, height: 1 }
const FRONT: Camera = { yaw: 90, aspect: 9 / 16, distance: 4, height: 1 }
const camFor = (r: CameraExercise): Camera => (r.view === 'front' ? FRONT : SIDE)

function counted(r: CameraExercise, fs: { t: number; lm: Landmark[] | null }[], aspect: number): CounterState {
  let s = startCounter(r)
  for (const f of fs) s = stepCounter(s, f.t, f.lm, aspect)
  return finishCounter(s)
}

/** Eine Bewegung unter einer Regel: Bildfolge erzeugen und zählen. */
function perform(move: string, r: CameraExercise, o: { body?: keyof typeof BODIES; cam?: Camera; n?: number; take?: Partial<Take> } = {}): CounterState {
  const cam = o.cam ?? camFor(r)
  const gen = filmed(MOVES[move], BODIES[o.body ?? 'mittel'], cam)
  return counted(r, takeFrames(gen, o.n ?? 3, { fps: 30, t1: 1, t2: 1, noise: 0.003, seed: 11, ...o.take }), cam.aspect)
}

const reasons = (s: CounterState) => s.reps.skipped.map((k) => k.assessment.reason)

// --- 1. Die Fehlzählungen der externen Prüfung ----------------------------------------------

/**
 * Externe Prüfung R11: Mit gewählter Übung Kabelrudern, Butterfly, Umsetzen
 * und Stoßen, Kettlebell Clean & Press oder Medizinball-Brustwurf zählten
 * fünf Bizepscurls als fünf Wiederholungen — die Übungen fielen auf eine
 * generische Regel zurück, die nur den Ellbogenwinkel misst. Gegen den Stand
 * vor R12.2 (63eb60a) sind diese Fälle rot: dort zählt jeder Lauf 5.
 */
const REVIEW = ['EX_STR_ACC_026_KABEL_RUDERN_SITZEND', 'EX_STR_ACC_029_BUTTERFLY_CABLE_FLY', 'EX_OLY_069_UMSETZEN_UND_STOEN', 'EX_KB_080_KETTLEBELL_CLEAN_AND_PRESS', 'EX_COND_127_MEDIZINBALL_BRUSTWURF_AUS_DE']
const CURLS = ['biceps_curl', 'curl_one_arm', 'hammer_curl']
const CURL_CAMS: [string, Camera][] = [
  ['seitlich', SIDE],
  ['schräg', { ...SIDE, yaw: 45 }],
  ['von vorn', FRONT],
  ['von vorn, quer', { ...FRONT, aspect: 16 / 9 }],
]

test.describe('Bewegungsmodelle: Bizepscurls zählen nicht bei fremder Übung (externe Prüfung R11)', () => {
  for (const id of REVIEW) {
    test(`${entry(id).name}: fünf Bizepscurls ergeben keine Wiederholung`, () => {
      const e = entry(id)
      const r = cameraRuleFor(id, e.patterns)
      if (id === 'EX_COND_127_MEDIZINBALL_BRUSTWURF_AUS_DE') {
        // Würfe zählt die Kamera bewusst nicht (Regelkatalog): keine Zählregel, Grund genannt.
        expect(r).toBeNull()
        expect(cameraSuitability(id, e.parameters, e.patterns)).toMatchObject({ status: 'unsuitable', reason: 'throw' })
        return
      }
      expect(r, id).not.toBeNull()
      let runs = 0
      for (const curl of CURLS) {
        for (const [name, cam] of CURL_CAMS) {
          for (const body of Object.keys(BODIES) as (keyof typeof BODIES)[]) {
            for (const fps of [15, 30]) {
              const st = perform(curl, r!, { body, cam, n: 5, take: { fps, seed: fps + runs } })
              expect(st.reps.reps, `${curl} ${name} ${body} ${fps}`).toHaveLength(0)
              runs++
            }
          }
        }
      }
      expect(runs).toBe(72)
    })
  }

  test('dieselben Regeln zählen ihre eigene Übung', () => {
    expect(perform('seated_cable_row', rule('seated_cable_row'), { n: 5 }).reps.reps).toHaveLength(5)
    expect(perform('butterfly', rule('butterfly'), { n: 5 }).reps.reps).toHaveLength(5)
    expect(perform('clean_and_jerk', rule('clean_and_jerk'), { n: 5, take: { t1: 3, t2: 1.5 } }).reps.reps).toHaveLength(5)
    expect(perform('kettlebell_clean_press', rule('kettlebell_clean_press'), { n: 5, take: { t1: 2, t2: 1.2 } }).reps.reps).toHaveLength(5)
  })

  test('Curls bei Kabelrudern: «passt nicht» mit Grund, von vorn «nicht bewertbar» (Ansicht)', () => {
    const side = perform('biceps_curl', rule('seated_cable_row'), { n: 5 })
    expect(side.reps.skipped).toHaveLength(5)
    for (const k of side.reps.skipped) {
      expect(k.assessment.verdict).toBe('rejected')
      // Grund ist das erste nicht erfüllte Merkmal (Arm in der Ausgangsstellung nicht vorn); auch der
      // Weg der Hand (steigt statt waagerecht) und der Stand statt Sitz sind als nicht erfüllt vermerkt.
      expect(k.assessment.requirements.filter((q) => q.met === false).map((q) => q.id)).toEqual(['armAway', 'handPathLevel', 'seated'])
    }
    expect(new Set(reasons(side))).toEqual(new Set(['armAway']))
    const front = perform('biceps_curl', rule('seated_cable_row'), { n: 5, cam: FRONT })
    expect(front.reps.reps).toHaveLength(0)
    for (const k of front.reps.skipped) expect(k.assessment).toMatchObject({ verdict: 'unassessable', reason: 'view' })
  })
})

// --- 2. Jede Regel zählt ihre Übung über viele Bedingungen ------------------------------------

/** Die eigene Bewegung je Regel; Umsetzen und Stoßen braucht Zeit für die Ablage. */
const OWN: Record<string, { move: string; t?: number }> = {
  back_squat: { move: 'back_squat' },
  front_squat: { move: 'front_squat' },
  deadlift: { move: 'deadlift' },
  hip_hinge: { move: 'good_morning' },
  lunge: { move: 'lunge' },
  push_up: { move: 'push_up' },
  dip: { move: 'dip' },
  pull_up: { move: 'pull_up' },
  lat_pulldown: { move: 'lat_pulldown' },
  bent_over_row: { move: 'bent_over_row' },
  shoulder_press: { move: 'shoulder_press' },
  bench_press: { move: 'bench_press' },
  biceps_curl: { move: 'biceps_curl' },
  sit_up: { move: 'sit_up' },
  crunch: { move: 'crunch' },
  jumping_jack: { move: 'jumping_jack' },
  thruster: { move: 'thruster' },
  kettlebell_swing: { move: 'kettlebell_swing' },
  hip_thrust: { move: 'hip_thrust' },
  squat_jump: { move: 'squat_jump' },
  seated_cable_row: { move: 'seated_cable_row' },
  butterfly: { move: 'butterfly' },
  clean_and_jerk: { move: 'clean_and_jerk', t: 3 },
  kettlebell_clean_press: { move: 'kettlebell_clean_press', t: 2 },
}

interface Variation {
  body: keyof typeof BODIES
  cam: Camera
  take: Take
}

/** Bedingungen je Lauf, mit festem Keim gezogen: Körperbau, Bildrate, Tempo, Blickwinkel, Format, Abstand, Kamerahöhe, Rauschen. */
function variations(r: CameraExercise, n: number, seed: number, base = 1): Variation[] {
  const pick = rng(seed)
  const one = <T,>(xs: readonly T[]): T => xs[Math.min(xs.length - 1, Math.floor((pick() + 0.5) * xs.length))]
  const out: Variation[] = []
  for (let i = 0; i < n; i++) {
    const tempo = one([0.7, 1, 1.6])
    const cam = camFor(r)
    out.push({
      body: one(['mittel', 'langbeinig', 'kompakt'] as const),
      cam: { yaw: cam.yaw + one([-15, 0, 15]), aspect: one([9 / 16, 16 / 9]), distance: one([3, 4, 6]), height: one([0.6, 1, 1.4]) },
      take: { fps: one([15, 24, 30, 60]), t1: base * tempo, t2: base * tempo * one([0.7, 1]), noise: one([0.002, 0.004, 0.006]), jitter: one([0, 0.2]), seed: seed * 31 + i },
    })
  }
  return out
}

test.describe('Bewegungsmodelle: jede Regel zählt ihre Übung (Körperbau, Tempo, Bildrate, Rauschen, Perspektive)', () => {
  test('für jede Zählregel gibt es eine räumliche Bewegung und ein Modell', () => {
    expect(Object.keys(OWN).sort()).toEqual(CAMERA_EXERCISES.map((e) => e.id).sort())
    expect(Object.keys(MOTION_MODELS).sort()).toEqual(CAMERA_EXERCISES.map((e) => e.id).sort())
  })

  for (const ex of CAMERA_EXERCISES) {
    test(`${ex.id}: drei Wiederholungen in 16 Bedingungen`, () => {
      const own = OWN[ex.id]
      for (const v of variations(ex, 16, ex.id.length * 7 + 3, own.t ?? 1)) {
        const gen = filmed(MOVES[own.move], BODIES[v.body], v.cam)
        const st = counted(ex, takeFrames(gen, 3, v.take), v.cam.aspect)
        const label = `${v.body} yaw ${v.cam.yaw} ${v.cam.aspect.toFixed(2)} d${v.cam.distance} h${v.cam.height} ${v.take.fps} fps ${v.take.t1.toFixed(1)}/${v.take.t2.toFixed(1)} s noise ${v.take.noise} → ${JSON.stringify(reasons(st))}`
        expect(st.reps.reps.length, label).toBe(3)
      }
    })
  }
})

// --- 3. Verwechslungspaare --------------------------------------------------------------------

/**
 * Bewegung A unter Regel B. «none»: unterschieden (zählt nicht); «all»: nicht
 * unterscheidbar, zählt (dokumentiert); Zahl: dokumentiertes Ergebnis.
 */
const PAIRS: { done: string; rule: string; cam?: Camera; expect: 'none' | 'all' | number; why: string }[] = [
  { done: 'back_squat', rule: 'deadlift', expect: 'none', why: 'Kniebeuge unter Kreuzheben: in der Ausgangsstellung (unten) beugen Knie und Hüfte gleich stark.' },
  { done: 'deadlift', rule: 'back_squat', expect: 'none', why: 'Kreuzheben unter Kniebeuge: am Umkehrpunkt überwiegt die Hüftbeugung.' },
  { done: 'deadlift', rule: 'front_squat', expect: 'none', why: 'wie oben' },
  { done: 'shoulder_press', rule: 'bench_press', cam: SIDE, expect: 'none', why: 'Schulterdrücken unter Bankdrücken: Rumpf aufrecht statt liegend.' },
  { done: 'bench_press', rule: 'shoulder_press', cam: FRONT, expect: 'none', why: 'Bankdrücken unter Schulterdrücken: Rumpf liegend.' },
  { done: 'lat_pulldown', rule: 'pull_up', expect: 'none', why: 'Latzug unter Klimmzug: der Körper steigt nicht.' },
  { done: 'pull_up', rule: 'lat_pulldown', expect: 'all', why: 'Klimmzug unter Latzug: das Latzug-Modell verlangt keinen festen Körper (Sitz am Gerät ist von vorn nicht sicher erkennbar). Unvermeidbar.' },
  { done: 'step_up', rule: 'lunge', expect: 'none', why: 'Step-up unter Ausfallschritt: der tiefere Fuß sinkt um die Kastenhöhe.' },
  { done: 'back_squat', rule: 'lunge', expect: 'all', why: 'Kniebeuge unter Ausfallschritt: beide Füße bleiben unten, Knie und Hüfte beugen gleich. Die Schrittstellung ist seitlich nicht verlässlich von der parallelen Stellung zu trennen (Beine decken sich). Unvermeidbar.' },
  { done: 'glute_bridge', rule: 'hip_thrust', expect: 'none', why: 'Glute Bridge unter Hip Thrust: Schultern am Boden statt auf der Bank.' },
  { done: 'lateral_raise', rule: 'jumping_jack', expect: 'none', why: 'Seitheben bis Schulterhöhe unter Hampelmann: Hände nicht über dem Kopf.' },
  { done: 'overhead_raise', rule: 'jumping_jack', expect: 'all', why: 'Seitheben über den Kopf ohne Sprung unter Hampelmann: das Modell verlangt keine gespreizten Beine (Bestandsprüffall bewegt nur die Arme). Unvermeidbar ohne Änderung des Bestandsprüffalls.' },
  { done: 'back_squat', rule: 'squat_jump', expect: 'all', why: 'Kniebeuge unter Strecksprung: die Flugphase ist Merkmal, keine Pflicht (Bestandsprüffall R11). Gezählt mit «Füße vom Boden: nein».' },
  { done: 'squat_jump', rule: 'back_squat', expect: 6, why: 'Strecksprung unter Kniebeuge: Ausholen und Abfangen sind je eine Kniebeuge (zwei je Sprung). Falsche Übung gewählt; die Kniebeuge-Regel kennt keine Flugphase.' },
  { done: 'snatch', rule: 'clean_and_jerk', expect: 'none', why: 'Reißen unter Umsetzen und Stoßen: kein Halt in der Ablage.' },
  { done: 'jumping_jack', rule: 'butterfly', expect: 'none', why: 'Hampelmann unter Butterfly: Hände über dem Kopf statt auf Brusthöhe.' },
  { done: 'lateral_raise', rule: 'butterfly', expect: 'none', why: 'Seitheben unter Butterfly: Ausgangsstellung mit hängenden Armen.' },
  { done: 'shoulder_press', rule: 'clean_and_jerk', expect: 'none', why: 'Drücken aus der Ablage unter Umsetzen und Stoßen: kein Zug vom Boden (Umfang und Phasen).' },
  { done: 'biceps_curl', rule: 'shoulder_press', expect: 'none', why: 'Curl unter Schulterdrücken: Hände nicht über dem Kopf.' },
  { done: 'biceps_curl', rule: 'bent_over_row', expect: 'none', why: 'Curl unter vorgebeugtem Rudern: Rumpf aufrecht.' },
  { done: 'biceps_curl', rule: 'push_up', expect: 'none', why: 'Curl unter Liegestütz: Rumpf aufrecht.' },
  { done: 'seated_cable_row', rule: 'biceps_curl', expect: 'none', why: 'Kabelrudern unter Bizepscurl: Oberarm nicht am Rumpf, Hand steigt nicht.' },
]

test.describe('Bewegungsmodelle: Verwechslungspaare', () => {
  for (const p of PAIRS) {
    test(`${p.done} unter ${p.rule}: ${p.expect === 'none' ? 'nicht gezählt' : p.expect === 'all' ? 'gezählt (dokumentiert)' : `${p.expect} gezählt (dokumentiert)`}`, () => {
      for (const body of Object.keys(BODIES) as (keyof typeof BODIES)[]) {
        const st = perform(p.done, rule(p.rule), { body, cam: p.cam, n: 3 })
        const want = p.expect === 'none' ? 0 : p.expect === 'all' ? 3 : p.expect
        expect(st.reps.reps.length, `${body}: ${p.why} ${JSON.stringify(reasons(st))}`).toBe(want)
      }
    })
  }
})

// --- 4. Nicht bewertbar -----------------------------------------------------------------------

test.describe('Bewegungsmodelle: nicht bewertbar statt raten', () => {
  test('falsche Ansicht: Kniebeuge von vorn zählt nicht, Grund «Ansicht»', () => {
    const st = perform('back_squat', rule('back_squat'), { cam: FRONT, n: 3 })
    expect(st.reps.reps).toHaveLength(0)
    for (const k of st.reps.skipped) expect(k.assessment).toMatchObject({ verdict: 'unassessable', reason: 'view' })
  })

  test('unsichere Erkennung: Punkte knapp über der Grenze, Grund «Erkennung unsicher»', () => {
    const st = perform('back_squat', rule('back_squat'), { take: { edit: (_t, lm) => lm.map((p) => ({ ...p, visibility: 0.55 })) } })
    expect(st.reps.reps).toHaveLength(0)
    expect(reasons(st)).toEqual(['lowVisibility', 'lowVisibility', 'lowVisibility'])
  })

  test('verdeckt: Nase in der Ausgangsstellung des Klimmzugs nicht erkannt, Grund «verdeckt»', () => {
    const st = perform('pull_up', rule('pull_up'), { take: { edit: (_t, lm, _rep, u) => (u < 0.15 ? lm.map((p, i) => (i === 0 ? { ...p, visibility: 0.1 } : p)) : lm) } })
    expect(st.reps.reps).toHaveLength(0)
    expect(reasons(st)).toEqual(['occluded', 'occluded', 'occluded'])
  })

  test('zu wenige Bilder: unter vier Bildern mit Körperpunkten nicht bewertbar', () => {
    const model = motionModelFor('back_squat')!
    const sample = (t: number): FrameSample => ({ t, signals: { values: { knee: 100, hip: 100, kneeHipRatio: 1, hipLevel: -0.5 }, torso: 0.2, view: 'side' }, visibility: 0.9 })
    let acc = openCycle(model, sample(0))
    acc = addSample(acc, model, sample(0.1), -100)
    acc = addSample(acc, model, sample(0.2), -90)
    expect(assessCycle(model, acc, 'side')).toMatchObject({ verdict: 'unassessable', reason: 'fewFrames' })
    acc = addSample(acc, model, sample(0.3), -80)
    expect(assessCycle(model, acc, 'side').reason).not.toBe('fewFrames')
  })

  test('schräge Bilder («unklar») sperren nicht, die Gegenansicht ab 60 % schon', () => {
    const model = motionModelFor('biceps_curl')!
    const sample = (t: number, view: 'side' | 'front' | 'unclear'): FrameSample => ({ t, signals: { values: { shoulder: 10, wristHeight: -1 + t, trunk: 85 }, torso: 0.2, view }, visibility: 0.9 })
    let a = openCycle(model, sample(0, 'unclear'))
    for (let i = 1; i <= 8; i++) a = addSample(a, model, sample(i / 10, i <= 6 ? 'unclear' : 'side'), -i)
    expect(assessCycle(model, a, 'side').verdict).toBe('counted')
    let b = openCycle(model, sample(0, 'front'))
    for (let i = 1; i <= 8; i++) b = addSample(b, model, sample(i / 10, i <= 5 ? 'front' : 'side'), -i)
    expect(assessCycle(model, b, 'side')).toMatchObject({ verdict: 'unassessable', reason: 'view' })
  })

  test('ein einzelnes Ausreißerbild erfüllt kein Merkmal', () => {
    const model = motionModelFor('biceps_curl')!
    const sample = (t: number, shoulder: number): FrameSample => ({ t, signals: { values: { shoulder, wristHeight: -1 + t, trunk: 85 }, torso: 0.2, view: 'side' }, visibility: 0.9 })
    let a = openCycle(model, sample(0, 10))
    for (let i = 1; i <= 9; i++) a = addSample(a, model, sample(i / 10, i === 5 ? 80 : 12), -i)
    expect(assessCycle(model, a, 'side').verdict).toBe('counted')
    let b = openCycle(model, sample(0, 10))
    for (let i = 1; i <= 9; i++) b = addSample(b, model, sample(i / 10, i >= 4 && i <= 5 ? 80 : 12), -i)
    expect(assessCycle(model, b, 'side')).toMatchObject({ verdict: 'rejected', reason: 'armAtSide' })
  })

  test('Phasen nur in der richtigen Reihenfolge, Ablage ohne Unterbrechung', () => {
    const model = motionModelFor('clean_and_jerk')!
    const f = (t: number, v: Record<string, number>): FrameSample => ({ t, signals: { values: { elbow: 175, wristOverKnee: 2, wristHeight: 0, wristOverNose: -0.5, ...v }, torso: 0.2, view: 'front' }, visibility: 0.9 })
    const run = (frames: FrameSample[]) => {
      let a = openCycle(model, f(0, { wristOverKnee: -0.2, wristHeight: -1.5, wristOverNose: -2 }))
      frames.forEach((x, i) => (a = addSample(a, model, x, -i)))
      return assessCycle(model, a, 'front')
    }
    const rack = (t: number) => f(t, { wristHeight: 0.2 })
    const over = (t: number) => f(t, { wristHeight: 1.1, wristOverNose: 0.6 })
    // Zug → Ablage 0,6 s → Stoß: zählt.
    expect(run([rack(0.5), rack(0.8), rack(1.1), over(1.4), over(1.5)]).verdict).toBe('counted')
    // Ablage kürzer als 0,5 s: passt nicht (Reißen).
    expect(run([rack(0.5), rack(0.7), over(0.9), over(1.0), over(1.1)])).toMatchObject({ verdict: 'rejected', reason: 'sequence' })
    // Ablage unterbrochen (Hände kurz über Kopf): die Zeit beginnt neu.
    expect(run([rack(0.5), rack(0.7), over(0.8), rack(0.9), rack(1.1), over(1.2)])).toMatchObject({ verdict: 'rejected', reason: 'sequence' })
  })
})

// --- 5. Sprünge: Ausholen und Abfangen ---------------------------------------------------------

/** Bildfolge entlang von Wegpunkten des Fortschritts u (Kosinusweg je Abschnitt). */
function pathFrames(gen: (u: number) => Landmark[], points: number[], segS: number, fps: number, noise: number) {
  const r = rng(5)
  const out: { t: number; lm: Landmark[] | null }[] = []
  let t = 0
  const push = (u: number) => {
    out.push({ t, lm: gen(u).map((p) => ({ ...p, x: p.x + r() * noise, y: p.y + r() * noise })) })
    t += 1 / fps
  }
  for (let k = 0; k < 0.7 * fps; k++) push(points[0])
  for (let i = 1; i < points.length; i++) {
    const n = Math.max(1, Math.round(segS * fps))
    for (let k = 0; k < n; k++) push(points[i - 1] + ((points[i] - points[i - 1]) * (1 - Math.cos((Math.PI * k) / n))) / 2)
  }
  for (let k = 0; k < 0.7 * fps; k++) push(points[points.length - 1])
  return out
}

test.describe('Bewegungsmodelle: Strecksprung — je Sprung eine Wiederholung', () => {
  test('mit Stand zwischen den Sprüngen: das Abfangen zählt nicht mit', () => {
    // Bis R12.2 zählte die Kamera hier sechs: Ausholen und Abfangen.
    const st = perform('squat_jump', rule('squat_jump'), { n: 3 })
    expect(st.reps.reps).toHaveLength(3)
    expect(st.reps.reps.map((r) => r.features.flight)).toEqual([true, true, true])
    expect(reasons(st)).toEqual(['landing', 'landing', 'landing'])
  })

  test('fortlaufend (Abfangen = nächstes Ausholen): je Sprung eine, die letzte Landung nicht', () => {
    const gen = filmed(MOVES.squat_jump, BODIES.mittel, SIDE)
    // 0 Stand, 0,55 Hocke, 1 Luft: drei Sprünge ohne Stand dazwischen.
    for (const fps of [24, 30, 60]) {
      const st = counted(rule('squat_jump'), pathFrames(gen, [0, 0.55, 1, 0.55, 1, 0.55, 1, 0.55, 0], 0.45, fps, 0.003), SIDE.aspect)
      expect(st.reps.reps, `${fps}`).toHaveLength(3)
      expect(reasons(st), `${fps}`).toEqual(['landing'])
    }
  })
})

// --- 6. Daten je Wiederholung (für die Speicherung in R12.9) -------------------------------------

test.describe('Bewegungsmodelle: Daten je Wiederholung', () => {
  test('Zeiten, Phasen, Umfang, Merkmale und Messqualität je Wiederholung; keine Bilddaten', () => {
    const st = perform('back_squat', rule('back_squat'), { n: 4 })
    const sum = counterSummary(st)
    expect(sum).toMatchObject({ ruleId: 'back_squat', unit: 'deg', model: { stage: 3, suitability: 'suitable' }, unassessable: {}, rejected: {} })
    expect(sum.reps).toHaveLength(4)
    expect(sum.quality.fps as number).toBeCloseTo(30, 0)
    for (const r of sum.reps) {
      expect(r.startT).toBeLessThan(r.turnT)
      expect(r.turnT).toBeLessThan(r.endT)
      expect(r.phases).toEqual([
        { kind: 'eccentric', startT: r.startT, endT: r.turnT },
        { kind: 'concentric', startT: r.turnT, endT: r.endT },
      ])
      expect(r.romDeg).toBeGreaterThan(100)
      expect(r.assessment).toMatchObject({ verdict: 'counted', reason: null, fulfilment: 1, sequence: null, quality: { view: 'side' } })
      expect(r.assessment!.quality.frames).toBeGreaterThan(20)
      expect(r.assessment!.quality.visibility as number).toBeGreaterThan(0.6)
      for (const q of r.assessment!.requirements) {
        expect(q.met).toBe(true)
        expect(typeof q.value).toBe('number')
      }
    }
    // Kein Bild-für-Bild-Skelett im Ergebnis: kompakt, ohne Punktlisten.
    const json = JSON.stringify(sum)
    expect(json).not.toContain('landmarks')
    expect(json.length).toBeLessThan(12000)
  })

  test('nicht gezählte Zyklen tragen Zeiten und Grund; Einheit Prozent bei Höhe und Abstand', () => {
    const st = perform('biceps_curl', rule('seated_cable_row'), { n: 2 })
    const sum = counterSummary(st)
    expect(sum.reps).toHaveLength(0)
    expect(sum.rejected).toEqual({ armAway: 2 })
    for (const k of sum.skipped) expect(k.startT).toBeLessThan(k.endT)
    expect(counterSummary(perform('butterfly', rule('butterfly'), { n: 1 })).unit).toBe('percent')
    expect(counterSummary(perform('clean_and_jerk', rule('clean_and_jerk'), { n: 1, take: { t1: 3 } })).reps[0].assessment?.sequence?.map((p) => p.id)).toEqual(['pull', 'rack', 'overhead'])
  })

  test('ohne Körperpunkte (nur Winkel) gilt kein Modell — wie bisher', async () => {
    const { startReps, stepReps } = await import('../src/domain/repCounter')
    let s = startReps()
    for (let i = 0; i <= 120; i++) s = stepReps(s, i / 30, 170 - 120 * Math.sin((Math.PI * i) / 60) ** 2, rule('seated_cable_row'))
    expect(s.reps).toHaveLength(2)
    expect(s.reps[0].assessment).toBeNull()
  })
})

// --- 7. Katalog: jede Übung hat eine Entscheidung --------------------------------------------------

test.describe('Bewegungsmodelle: Eignung aller Übungen der Bibliothek', () => {
  test('nur Übungen mit eigener Regel zählen; die bisher generischen haben Grund oder eigenes Modell', () => {
    const explicit = new Set(CAMERA_EXERCISES.flatMap((e) => e.libraryIds))
    expect(explicit.size).toBe(42)
    let unsuitable = 0
    for (const e of registry) {
      const r = cameraRuleFor(e.id, e.patterns)
      const s = cameraSuitability(e.id, e.parameters, e.patterns)
      if (explicit.has(e.id)) {
        expect(r, e.id).not.toBeNull()
        expect(s.ruleId).toBe(r!.id)
        expect(['suitable', 'limited']).toContain(s.status)
      } else {
        expect(r, e.id).toBeNull()
        expect(s.status, e.id).toBe('unsuitable')
        expect(s.note.length, e.id).toBeGreaterThan(20)
        unsuitable++
      }
    }
    expect(registry).toHaveLength(128)
    expect(unsuitable).toBe(86)
    // Die neun bis R11 generisch gezählten Übungen ohne eigenes Modell, je mit Grund.
    expect(Object.keys(NOT_COUNTED)).toHaveLength(9)
    for (const id of Object.keys(NOT_COUNTED)) {
      expect(entry(id), id).toBeDefined()
      expect(cameraSuitability(id, entry(id).parameters, entry(id).patterns).reason).toBe(NOT_COUNTED[id].reason)
    }
    // Die vier anderen bekamen ein eigenes Modell, der Split Jerk die Regel Schulterdrücken.
    expect(cameraRuleFor('EX_STR_ACC_026_KABEL_RUDERN_SITZEND')?.id).toBe('seated_cable_row')
    expect(cameraRuleFor('EX_STR_ACC_029_BUTTERFLY_CABLE_FLY')?.id).toBe('butterfly')
    expect(cameraRuleFor('EX_OLY_069_UMSETZEN_UND_STOEN')?.id).toBe('clean_and_jerk')
    expect(cameraRuleFor('EX_KB_080_KETTLEBELL_CLEAN_AND_PRESS')?.id).toBe('kettlebell_clean_press')
    expect(cameraRuleFor('EX_OLY_074_SPLIT_JERK')?.id).toBe('shoulder_press')
  })

  test('jede Schwelle trägt eine Begründung; synthetisch geprüft heißt höchstens Stufe 3', () => {
    for (const m of Object.values(MOTION_MODELS)) {
      expect(m.stage, m.id).toBeLessThanOrEqual(3)
      expect(m.requires.length + m.sequence.length, m.id).toBeGreaterThan(0)
      for (const r of m.requires) {
        expect(r.why.length, `${m.id} ${r.id}`).toBeGreaterThan(20)
        expect(['definition', 'parameter']).toContain(r.basis)
      }
      for (const p of m.sequence) expect(p.why.length, `${m.id} ${p.id}`).toBeGreaterThan(10)
      if (m.suitability === 'limited') expect(m.limits.length, m.id).toBeGreaterThan(0)
    }
  })

  test('jedes Merkmal und jeder Grund hat einen Text in allen acht Sprachen', () => {
    const ids = new Set<string>(['sequence', 'landing', 'view', 'oblique', 'occluded', 'lowVisibility', 'fewFrames'])
    for (const m of Object.values(MOTION_MODELS)) for (const r of m.requires) ids.add(r.id)
    for (const lang of ['de', 'en', 'fr', 'es', 'nl', 'da', 'nb', 'sv']) {
      const t = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf-8')).motionModel
      expect(t, lang).toBeDefined()
      for (const id of ids) expect(typeof (t.reason[id] ?? t.req[id]), `${lang} ${id}`).toBe('string')
    }
  })
})

// --- 8. R12.2b: Befunde der Negativprüfung R12.3 (docs/r12/validierung.md §8.2) -------------------

/**
 * Eine Aufnahme des UNABHÄNGIGEN Generators R12.3 (`tests/motion`) unter einer
 * Regel zählen: fünf Körperbauten, Keime wie in den Negativfällen.
 */
function independent(uebung: string, r: CameraExercise, perspektive: Perspektive) {
  return KOERPERBAUTEN.map((k, i) => {
    const a = aufnahme({ uebung, perspektive, koerper: k.id, seed: 300 + i })
    let st = startCounter(r)
    for (const b of a.bilder) st = stepCounter(st, b.t, b.punkte as Landmark[] | null, a.seitenverhaeltnis)
    st = finishCounter(st)
    return { koerper: k.id, wahr: a.wahrheit.wiederholungen.length, gezaehlt: st.reps.reps.length, gruende: reasons(st) }
  })
}

test.describe('R12.2b: Ausfallschritt — die Hüfte sinkt mit dem Knie', () => {
  /** Ein Zyklus unter der Ausfallschritt-Regel: Knie 175° → 80°, Hüfte sinkt um `drop` Rumpflängen. */
  function lungeCycle(drop: number) {
    const model = motionModelFor('lunge')!
    const f = (t: number, u: number): FrameSample => ({ t, signals: { values: { knee: 175 - 95 * u, hip: 175 - 90 * u, kneeHipRatio: 1, hipLevel: -0.5 - 0.2 * drop * u, lowFootLevel: -0.9 }, torso: 0.2, view: 'side' }, visibility: 0.9 })
    let a = openCycle(model, f(0, 0))
    for (let i = 1; i <= 10; i++) {
      const u = Math.sin((Math.PI * i) / 10)
      a = addSample(a, model, f(i / 10, u), 175 - 95 * u)
    }
    return assessCycle(model, a, 'side')
  }

  test('Fuß auf den Kasten heben (Knie beugt, Hüfte bleibt) zählt nicht, Ausfallschritt zählt', () => {
    // Befund R12.3 §8.2 Nr. 9: Hüfte sinkt beim Fußheben 0,06–0,08 Rumpflängen und erfüllte «Hüfte senkt sich» (0,05).
    expect(lungeCycle(0.07)).toMatchObject({ verdict: 'rejected', reason: 'hipFollowsKnee' })
    expect(lungeCycle(0.5).verdict).toBe('counted')
  })

  test('Step-up unter Ausfallschritt (Generator R12.3, seitlich): keine Zählung', () => {
    const r = independent('step_up', rule('lunge'), 'seitlich')
    expect(r.reduce((n, x) => n + x.gezaehlt, 0), JSON.stringify(r)).toBe(0)
  })
})

test.describe('R12.2b: Kettlebell Swing — Merkmal nach der Zählung', () => {
  test('aus dem Hang (Dead-Stop, erste Wiederholung): jede Wiederholung zählt (Generator R12.3)', () => {
    // Befund R12.3 §8.2 Nr. 1: bis R12.2 0 von 48 — das Modell verlangte die Glocke vorn schon in der Ausgangsstellung.
    for (const x of independent('kettlebell_swing', rule('kettlebell_swing'), 'seitlich')) expect(x.gezaehlt, JSON.stringify(x)).toBe(x.wahr)
  })

  test('fortlaufend (Glocke beginnt vorn): zählt weiter', () => {
    for (const body of Object.keys(BODIES) as (keyof typeof BODIES)[]) expect(perform('kettlebell_swing', rule('kettlebell_swing'), { body }).reps.reps, body).toHaveLength(3)
  })

  test('Rumänisches Kreuzheben unter Kettlebell Swing zählt nicht (Hände kommen nicht nach vorn)', () => {
    const st = perform('rdl', rule('kettlebell_swing'))
    expect(st.reps.reps).toHaveLength(0)
    expect(reasons(st)).toEqual(['handsForward', 'handsForward', 'handsForward'])
    for (const x of independent('rumaenisches_kreuzheben', rule('kettlebell_swing'), 'seitlich')) expect(x.gezaehlt, JSON.stringify(x)).toBe(0)
  })

  test('Entscheidung nach der Zählung: erfüllt zählt sofort, sonst erst am Ende des Fensters', () => {
    const model = motionModelFor('kettlebell_swing')!
    const a = { verdict: 'counted' as const, reason: null, requirements: model.requires.map((r) => ({ id: r.id, signal: r.signal, take: r.take, op: r.op, bound: r.value, value: r.take === 'afterMax' ? null : 0.3, met: r.take === 'afterMax' ? null : true })), sequence: null, quality: { frames: 20, visibility: 0.9, view: 'side' as const, viewShare: 1 }, fulfilment: 1 }
    expect(resolveAfter(model, a, { wristHeight: -1.1 }, false)).toBeNull()
    expect(resolveAfter(model, a, { wristHeight: -0.4 }, false)).toMatchObject({ verdict: 'counted', reason: null })
    expect(resolveAfter(model, a, { wristHeight: -1.1 }, true)).toMatchObject({ verdict: 'rejected', reason: 'handsForward' })
    expect(resolveAfter(model, a, {}, true)).toMatchObject({ verdict: 'unassessable', reason: 'occluded' })
    // Kein Modell verlangt zugleich eine Landung und ein Merkmal nach der Zählung (beides hält die Wiederholung zurück).
    for (const m of Object.values(MOTION_MODELS)) expect(!(m.landing && m.requires.some((r) => r.take === 'afterMax')), m.id).toBe(true)
  })
})

test.describe('R12.2b: Strecksprung — Ausreißer des Knöchels', () => {
  const ankles = (lm: Landmark[], dy: number) => lm.map((p, i) => (i === 27 || i === 28 ? { ...p, y: p.y + dy } : p))

  test('ein einzelnes Bild mit zu tiefem Knöchel macht den Stand nicht zur Flugphase', () => {
    // Befund R12.3 §8.2 Nr. 3: ein Ausreißer setzte die Ausgangslage zu tief, danach zählte jede Landung mit.
    const st = perform('squat_jump', rule('squat_jump'), { n: 3, take: { edit: (t, lm) => (t >= 0.3 && t < 0.33 ? ankles(lm, 0.06) : lm) } })
    expect(st.reps.reps).toHaveLength(3)
    expect(reasons(st)).toEqual(['landing', 'landing', 'landing'])
  })

  test('ein einzelnes Bild mit zu hohem Knöchel im Stand ist keine Flugphase', () => {
    // Nach jeder Landung (Stand, Wiederholung 0 und 1) ein Bild mit angehobenen Knöcheln.
    let seen = -1
    const st = perform('squat_jump', rule('squat_jump'), {
      n: 3,
      take: {
        edit: (_t, lm, rep, u) => {
          if (rep >= 0 && rep < 2 && u === 0 && seen !== rep) {
            seen = rep
            return ankles(lm, -0.06)
          }
          return lm
        },
      },
    })
    expect(st.reps.reps).toHaveLength(3)
    expect(reasons(st)).toEqual(['landing', 'landing', 'landing'])
  })

  test('Generator R12.3: je Sprung eine Wiederholung', () => {
    for (const x of independent('strecksprung', rule('squat_jump'), 'seitlich')) expect(x.gezaehlt, JSON.stringify(x)).toBe(x.wahr)
  })

  test('Kamera nah (Generator R12.3): Knie am Start nicht messbar — der Sprung zählt trotzdem', () => {
    // Befund Matrix R12.2b: «Hüfte sinkt mit dem Knie» brauchte den Kniewinkel der Ausgangsstellung; lag der
    // Knöchel dort am Bildrand, war der ganze Zyklus verdeckt (6 von 8).
    const a = aufnahme({ uebung: 'strecksprung', seed: 1026, kamera: { abstand: 1.8 } })
    let st = startCounter(rule('squat_jump'))
    for (const b of a.bilder) st = stepCounter(st, b.t, b.punkte as Landmark[] | null, a.seitenverhaeltnis)
    st = finishCounter(st)
    expect(st.reps.reps).toHaveLength(a.wahrheit.wiederholungen.length)
  })
})

test.describe('R12.2b: schräge Aufstellung', () => {
  const stand = (body: keyof typeof BODIES, cam: Camera) => takeFrames(filmed(MOVES.back_squat, BODIES[body], cam), 1, { fps: 30, t1: 1, t2: 1, noise: 0.003, seed: 3 })
  const views = (body: keyof typeof BODIES, cam: Camera) => {
    const n: Record<string, number> = {}
    for (const f of stand(body, cam)) {
      const v = frameView(f.lm, cam.aspect)
      n[v] = (n[v] ?? 0) + 1
    }
    return n
  }
  const only = (n: Record<string, number>) => Object.keys(n)

  test('mit Tiefe: seitlich, schräg, von vorn unabhängig vom Körperbau, bis ±45° und von hinten', () => {
    for (const body of Object.keys(BODIES) as (keyof typeof BODIES)[]) {
      for (const yaw of [0, -15, 15, 180, 165]) expect(only(views(body, { ...SIDE, yaw })), `${body} ${yaw}`).toEqual(['side'])
      for (const yaw of [35, 45, 55, -45, 135, -135]) expect(only(views(body, { ...SIDE, yaw })), `${body} ${yaw}`).toEqual(['oblique'])
      for (const yaw of [75, 90, 105, -90, 270]) expect(only(views(body, { ...SIDE, yaw })), `${body} ${yaw}`).toEqual(['front'])
    }
  })

  test('Generator R12.3: 45° und 135° gelten als schräg, frontal als von vorn (fünf Körperbauten)', () => {
    for (const k of KOERPERBAUTEN) {
      for (const [p, want] of [['schraeg', 'oblique'], ['schraeg_hinten', 'oblique'], ['frontal', 'front']] as const) {
        const a = aufnahme({ uebung: 'kniebeuge', perspektive: p, koerper: k.id, seed: 5, wdh: 2 })
        const n: Record<string, number> = {}
        for (const b of a.bilder) {
          const v = frameView(b.punkte as Landmark[] | null, a.seitenverhaeltnis)
          n[v] = (n[v] ?? 0) + 1
        }
        expect((n[want] ?? 0) / a.bilder.length, `${k.id} ${p} ${JSON.stringify(n)}`).toBeGreaterThan(0.9)
      }
    }
  })

  test('ohne Tiefe wie bisher (Schulterbreite 0,3/0,5): 45° ist dann nicht von vorn zu trennen', () => {
    for (const body of Object.keys(BODIES) as (keyof typeof BODIES)[]) {
      expect(only(views(body, { ...SIDE, yaw: 0, depth: false })), body).toEqual(['side'])
      expect(only(views(body, { ...SIDE, yaw: 30, depth: false })), body).toEqual(['oblique'])
      expect(only(views(body, { ...SIDE, yaw: 90, depth: false })), body).toEqual(['front'])
      // Die Schwelle 0,5 der Aufstellhilfe: schräg 45° gilt ohne Tiefe als «von vorn» (Befund R12.3 §8.2 Nr. 2).
      expect(only(views(body, { ...SIDE, yaw: 45, depth: false })), body).toEqual(['front'])
    }
  })

  test('jede Regel trägt schräge Aufstellung oder nicht, mit Begründung', () => {
    for (const m of Object.values(MOTION_MODELS)) {
      expect(typeof m.oblique.assessable, m.id).toBe('boolean')
      expect(m.oblique.why.length, m.id).toBeGreaterThan(30)
    }
  })

  for (const ex of CAMERA_EXERCISES) {
    const m = MOTION_MODELS[ex.id]
    test(`${ex.id}: schräg (±45°, 135°) ${m.oblique.assessable ? 'zählt' : '«nicht bewertbar», Grund «schräg»'}`, () => {
      const own = OWN[ex.id]
      for (const off of [-45, 45, 135]) {
        for (const body of Object.keys(BODIES) as (keyof typeof BODIES)[]) {
          const st = perform(own.move, ex, { body, cam: { ...camFor(ex), yaw: camFor(ex).yaw + off }, take: own.t ? { t1: own.t, t2: own.t } : undefined })
          if (m.oblique.assessable) expect(st.reps.reps.length, `${off} ${body} ${JSON.stringify(reasons(st))}`).toBe(3)
          else {
            expect(st.reps.reps, `${off} ${body}`).toHaveLength(0)
            expect(new Set(reasons(st)), `${off} ${body}`).toEqual(new Set(['oblique']))
          }
        }
      }
    })
  }
})

test.describe('R12.2b: Latzug, Kettlebell Clean & Press, Dips, Kabelrudern', () => {
  test('Latzug: Bankdrücken zählt nicht (Rumpf liegt), am Satzende kein Zusatzzyklus (Generator R12.3)', () => {
    for (const body of Object.keys(BODIES) as (keyof typeof BODIES)[]) {
      const st = perform('bench_press', rule('lat_pulldown'), { body, cam: FRONT })
      expect(st.reps.reps, body).toHaveLength(0)
      expect(new Set(reasons(st)), body).toEqual(new Set(['trunkUpright']))
    }
    for (const x of independent('bankdruecken', rule('lat_pulldown'), 'frontal')) expect(x.gezaehlt, JSON.stringify(x)).toBe(0)
    // Befund R12.3: 9 von 8 — das Senken der Arme nach dem Loslassen zählte.
    for (const x of independent('latzug', rule('lat_pulldown'), 'frontal')) expect(x.gezaehlt, JSON.stringify(x)).toBe(x.wahr)
  })

  test('Kettlebell Clean & Press: Umsetzen und Stoßen zählt nicht (andere Hand oben)', () => {
    for (const body of Object.keys(BODIES) as (keyof typeof BODIES)[]) {
      const st = perform('clean_and_jerk', rule('kettlebell_clean_press'), { body, take: { t1: 3, t2: 3 } })
      expect(st.reps.reps, body).toHaveLength(0)
      expect(new Set(reasons(st)), body).toEqual(new Set(['otherHandLow']))
    }
    for (const x of independent('clean_and_jerk', rule('kettlebell_clean_press'), 'frontal')) expect(x.gezaehlt, JSON.stringify(x)).toBe(0)
  })

  test('Kettlebell Clean & Press: andere Hand nicht erkannt → nicht bewertbar statt geraten', () => {
    // Rechte Hand (Index 16) hängt und ist verdeckt; gezählt wird die linke.
    const st = perform('kettlebell_clean_press', rule('kettlebell_clean_press'), { take: { t1: 2, t2: 2, edit: (_t, lm) => lm.map((p, i) => (i === 16 ? { ...p, visibility: 0.1 } : p)) } })
    expect(st.reps.reps).toHaveLength(0)
    expect(new Set(reasons(st))).toEqual(new Set(['occluded']))
  })

  test('Dips: Umsetzen und Stoßen, Butterfly und Kabelrudern seitlich zählen nicht', () => {
    for (const body of Object.keys(BODIES) as (keyof typeof BODIES)[]) {
      expect(perform('clean_and_jerk', rule('dip'), { body, cam: SIDE, take: { t1: 3, t2: 3 } }).reps.reps, body).toHaveLength(0)
      expect(perform('butterfly', rule('dip'), { body, cam: SIDE }).reps.reps, body).toHaveLength(0)
      expect(perform('seated_cable_row', rule('dip'), { body, cam: SIDE }).reps.reps, body).toHaveLength(0)
    }
    for (const u of ['clean_and_jerk', 'butterfly', 'kabelrudern', 'schulterdruecken', 'klimmzug']) {
      const r = independent(u, rule('dip'), 'seitlich')
      expect(r.reduce((n, x) => n + x.gezaehlt, 0), `${u} ${JSON.stringify(r)}`).toBe(0)
    }
    for (const x of independent('dips', rule('dip'), 'seitlich')) expect(x.gezaehlt, JSON.stringify(x)).toBe(x.wahr)
  })

  test('Kabelrudern: Butterfly seitlich zählt nicht (Oberarm zeigt zur Kamera)', () => {
    const r = independent('butterfly', rule('seated_cable_row'), 'seitlich')
    expect(r.reduce((n, x) => n + x.gezaehlt, 0), JSON.stringify(r)).toBe(0)
  })
})

test.describe('R12.2b: Zähler — Zyklus ohne Mindestumfang', () => {
  test('Schulterdrücken, Kamera hoch (Generator R12.3): ein Ausreißer auf dem Weg in die Ablage sperrt den Satz nicht', () => {
    // Befund Matrix R12.2b: ein Ausreißer startete auf dem Weg in die Ablage einen Zyklus; er erreichte den
    // Umfang nie, blieb offen und hielt die Ausgangsstellung zu tief — danach zählte keine Wiederholung (0 von 8).
    const a = aufnahme({ uebung: 'schulterdruecken', seed: 1025, kamera: { hoehe: 1.7, neigung: 15 } })
    let st = startCounter(rule('shoulder_press'))
    for (const b of a.bilder) st = stepCounter(st, b.t, b.punkte as Landmark[] | null, a.seitenverhaeltnis)
    st = finishCounter(st)
    expect(st.reps.reps).toHaveLength(a.wahrheit.wiederholungen.length)
  })

  test('Rückkehr über die Ausgangsstellung ohne Umfang: neue Ausgangsstellung, die nächste Wiederholung zählt', () => {
    // Beugen (Umfang mindestens 35°): Beginn bei 150°, ein Ausreißer auf 130° startet einen Zyklus, dann Stand
    // bei 175° und zwei Wiederholungen 175° → 135° → 175°. Gegen die alte Ausgangsstellung 150° hätten sie
    // nur 20° Umfang (bis R12.2: 0 gezählt), gegen 175° sind es 40°.
    const r = rule('back_squat')
    let s = startCounter(r).reps
    const seq = [150, 150, 150, 130, 130, 140, 175, 175, 175, 160, 140, 135, 140, 160, 170, 175, 175, 160, 140, 135, 140, 160, 170, 175, 175]
    seq.forEach((deg, i) => (s = stepReps(s, i * 0.1, deg, r)))
    expect(s.reps).toHaveLength(2)
  })
})

test.describe('R12.2b: Seite für den Satz gebunden', () => {
  const lm = (vis0: number, vis1: number, knee0 = 120, knee1 = 150): Landmark[] => {
    const pts: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.99 }))
    const leg = (hip: number, knee: number, ankle: number, deg: number, vis: number, dx: number) => {
      const a = (deg * Math.PI) / 180
      pts[hip] = { x: 0.5 + dx, y: 0.5, visibility: vis }
      pts[knee] = { x: 0.5 + dx, y: 0.7, visibility: vis }
      pts[ankle] = { x: 0.5 + dx + 0.2 * Math.sin(Math.PI - a), y: 0.7 - 0.2 * Math.cos(Math.PI - a), visibility: vis }
    }
    leg(23, 25, 27, knee0, vis0, 0)
    leg(24, 26, 28, knee1, vis1, 0.01)
    return pts
  }

  test('gleich gut sichtbare Seiten: die Seite springt nicht mit dem Rauschen', () => {
    const r = rng(9)
    let bind = null as ReturnType<typeof boundAngle>['bind']
    const sides = new Set<number>()
    for (let i = 0; i < 60; i++) {
      const out = boundAngle('knee', lm(0.95 + 0.04 * r(), 0.95 + 0.04 * r()), 1, bind, i / 30)
      bind = out.bind
      sides.add(out.best!.side)
    }
    expect([...sides]).toHaveLength(1)
  })

  test('deutlich besser sichtbare andere Seite: Wechsel erst nach einer halben Sekunde', () => {
    let bind = boundAngle('knee', lm(0.9, 0.6), 1, null, 0).bind
    expect(bind?.side).toBe(0)
    let switched: number | null = null
    for (let i = 1; i <= 60; i++) {
      const t = i / 30
      const out = boundAngle('knee', lm(0.55, 0.95), 1, bind, t)
      bind = out.bind
      if (switched == null && out.best?.side === 1) switched = t
    }
    expect(switched).not.toBeNull()
    expect(switched! - 1 / 30).toBeGreaterThanOrEqual(SIDE_SWITCH_S - 1e-9)
    // Kurz verdeckt (unter 0,5 s): die Bindung bleibt, für das verdeckte Bild gilt die andere Seite
    // (keine Lücke — Befund Prüfstand R12.3, Schulterdrücken bei hoher Kamera), danach wieder die gebundene.
    let b2 = boundAngle('knee', lm(0.9, 0.9), 1, null, 0).bind
    const gap = boundAngle('knee', lm(0.2, 0.9), 1, b2, 0.1)
    b2 = gap.bind
    expect(gap.best?.side).toBe(1)
    expect(b2?.side).toBe(0)
    expect(boundAngle('knee', lm(0.9, 0.9), 1, b2, 0.2).best?.side).toBe(0)
  })
})
