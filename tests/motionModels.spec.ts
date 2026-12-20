import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { CAMERA_EXERCISES, type CameraExercise } from '../src/data/cameraExercises'
import { cameraRuleFor, counterSummary, finishCounter, startCounter, stepCounter, type CounterState, type Landmark } from '../src/domain/repCounter'
import { assessCycle, cameraSuitability, MOTION_MODELS, motionModelFor, NOT_COUNTED, openCycle, addSample, type FrameSample } from '../src/domain/motionModels'
import { BODIES, filmed, MOVES, rng, takeFrames, type Camera, type Take } from './motionModelsSynth'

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
    const ids = new Set<string>(['sequence', 'landing', 'view', 'occluded', 'lowVisibility', 'fewFrames'])
    for (const m of Object.values(MOTION_MODELS)) for (const r of m.requires) ids.add(r.id)
    for (const lang of ['de', 'en', 'fr', 'es', 'nl', 'da', 'nb', 'sv']) {
      const t = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf-8')).motionModel
      expect(t, lang).toBeDefined()
      for (const id of ids) expect(typeof (t.reason[id] ?? t.req[id]), `${lang} ${id}`).toBe('string')
    }
  })
})
