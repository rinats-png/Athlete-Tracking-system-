import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { CAMERA_EXERCISES, CAMERA_SOURCES, type CameraExercise } from '../src/data/cameraExercises'
import { cameraOnlyId, cameraRuleFor, criterionVisible, estimateView, featureTally, finishCounter, jointAngle, inclineAngle, missingPoints, patternRule, startCounter, stepCounter, velocityLossPercent, viewMatches, type Landmark, type Rep } from '../src/domain/repCounter'
import { fillGaps, hampel, localPolynomial, startStream, stepStream } from '../src/domain/smoothing'

/**
 * Kamera-Zähler (E1, docs/kamera-zaehler.md): rein, ohne Browser.
 * Synthetische Körperpunkte je Übung — ein Strichmännchen, dessen
 * Gelenkwinkel exakt vorgegeben sind, mit leichtem Rauschen, 30 Bilder/s.
 */

type V = { x: number; y: number }
const rot = (v: V, deg: number): V => {
  const r = (deg * Math.PI) / 180
  return { x: v.x * Math.cos(r) - v.y * Math.sin(r), y: v.x * Math.sin(r) + v.y * Math.cos(r) }
}
const add = (a: V, d: V, l: number): V => ({ x: a.x + d.x * l, y: a.y + d.y * l })
const neg = (v: V): V => ({ x: -v.x, y: -v.y })

/** Zufall mit festem Keim, damit jeder Lauf gleich rauscht. */
function rng(seed = 7) {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648 - 0.5
  }
}

interface SidePose {
  knee: number
  hip: number
  shoulder: number
  elbow: number
  /** Vorlage des Schienbeins in Grad. */
  shin?: number
  /** Ganze Figur um den Knöchel drehen (Liegen). */
  tilt?: number
  /** Ganze Figur anheben (Sprung), Bildhöhe. */
  lift?: number
}

/** Seitenansicht, Blick nach +x: Knöchel → Knie → Hüfte → Schulter → Ellbogen → Hand. */
function side(p: SidePose): Landmark[] {
  const A: V = { x: 0.5, y: 0.88 - (p.lift ?? 0) }
  const d1 = rot({ x: 0, y: -1 }, p.shin ?? 20)
  const K = add(A, d1, 0.2)
  const d2 = rot(neg(d1), p.knee)
  const H = add(K, d2, 0.2)
  const d3 = rot(neg(d2), -p.hip)
  const S = add(H, d3, 0.24)
  const N = add(add(S, d3, 0.07), rot(d3, 90), 0.02)
  const d4 = rot(neg(d3), -p.shoulder)
  const E = add(S, d4, 0.13)
  const d5 = rot(neg(d4), p.elbow)
  const W = add(E, d5, 0.12)
  // Liegen: um den Knöchel drehen, dann verkleinert in die Bildmitte (Unterkante 0,85).
  const tilted = (q: V): V => add(A, rot({ x: q.x - A.x, y: q.y - A.y }, p.tilt ?? 0), 1)
  const all = [N, S, E, W, H, K, A].map(tilted)
  const cx = (Math.min(...all.map((q) => q.x)) + Math.max(...all.map((q) => q.x))) / 2
  const by = Math.max(...all.map((q) => q.y))
  const turn = (q: V): V => {
    if (!p.tilt) return q
    const r = tilted(q)
    return { x: 0.5 + (r.x - cx) * 0.8, y: 0.85 + (r.y - by) * 0.8 }
  }
  return figure({ nose: turn(N), shoulder: [turn(S), turn(S)], elbow: [turn(E), turn(E)], wrist: [turn(W), turn(W)], hip: [turn(H), turn(H)], knee: [turn(K), turn(K)], ankle: [turn(A), turn(A)] }, 0.012)
}

interface FrontPose {
  /** Abspreizen im Schultergelenk (Hüfte–Schulter–Ellbogen). */
  shoulder: number
  elbow: number
}

/** Ansicht von vorn, Arme symmetrisch; Unterarm nach oben gebeugt. */
function front(p: FrontPose): Landmark[] {
  const half = 0.11
  const S: [V, V] = [{ x: 0.5 - half, y: 0.35 }, { x: 0.5 + half, y: 0.35 }]
  const arm = (s: V, sign: 1 | -1) => {
    const d4 = rot({ x: 0, y: 1 }, sign * p.shoulder)
    const E = add(s, d4, 0.13)
    const W = add(E, rot(neg(d4), -sign * p.elbow), 0.12)
    return [E, W] as const
  }
  const [lE, lW] = arm(S[0], 1)
  const [rE, rW] = arm(S[1], -1)
  return figure({
    nose: { x: 0.5, y: 0.27 },
    shoulder: S,
    elbow: [lE, rE],
    wrist: [lW, rW],
    hip: [{ x: 0.44, y: 0.6 }, { x: 0.56, y: 0.6 }],
    knee: [{ x: 0.44, y: 0.75 }, { x: 0.56, y: 0.75 }],
    ankle: [{ x: 0.44, y: 0.9 }, { x: 0.56, y: 0.9 }],
  }, 0)
}

/** Klimmzug von vorn: Hände fest an der Stange, Körper hängt am Ellbogenwinkel. */
function pullUp(elbow: number): Landmark[] {
  const L = 0.13
  const barY = 0.15
  const d = 2 * L * Math.sin((elbow * Math.PI) / 360)
  const sy = barY + d
  const out = L * Math.cos((elbow * Math.PI) / 360)
  const W: [V, V] = [{ x: 0.38, y: barY }, { x: 0.62, y: barY }]
  const S: [V, V] = [{ x: 0.38, y: sy }, { x: 0.62, y: sy }]
  return figure({
    nose: { x: 0.5, y: sy - 0.07 },
    shoulder: S,
    elbow: [{ x: 0.38 - out, y: barY + d / 2 }, { x: 0.62 + out, y: barY + d / 2 }],
    wrist: W,
    hip: [{ x: 0.45, y: sy + 0.25 }, { x: 0.55, y: sy + 0.25 }],
    knee: [{ x: 0.45, y: sy + 0.4 }, { x: 0.55, y: sy + 0.4 }],
    ankle: [{ x: 0.45, y: sy + 0.55 }, { x: 0.55, y: sy + 0.55 }],
  }, 0)
}

/** Rückenlage für den Crunch: Neigung des Rumpfs gegen den Boden. */
function crunch(incline: number): Landmark[] {
  const H: V = { x: 0.5, y: 0.8 }
  const S = add(H, rot({ x: -1, y: 0 }, incline), 0.24)
  const K: V = { x: 0.68, y: 0.68 }
  const A: V = { x: 0.8, y: 0.8 }
  return figure({ nose: add(S, rot({ x: -1, y: 0 }, incline), 0.07), shoulder: [S, S], elbow: [S, S], wrist: [S, S], hip: [H, H], knee: [K, K], ankle: [A, A] }, 0.012)
}

type Pts = { nose: V; shoulder: [V, V]; elbow: [V, V]; wrist: [V, V]; hip: [V, V]; knee: [V, V]; ankle: [V, V] }
/** 33 MediaPipe-Punkte; rechte Seite um `dx` versetzt (seitlich fast deckungsgleich). */
function figure(p: Pts, dx: number): Landmark[] {
  const lm: Landmark[] = Array.from({ length: 33 }, () => ({ x: p.nose.x, y: p.nose.y, visibility: 0.99 }))
  const set = (i: number, v: V, off = 0) => (lm[i] = { x: v.x + off, y: v.y, visibility: 0.99 })
  set(0, p.nose)
  const pairs: [keyof Pts, number, number][] = [['shoulder', 11, 12], ['elbow', 13, 14], ['wrist', 15, 16], ['hip', 23, 24], ['knee', 25, 26], ['ankle', 27, 28]]
  for (const [k, l, r] of pairs) {
    const [a, b] = p[k] as [V, V]
    set(l, a)
    set(r, b, dx)
  }
  return lm
}

const lerp = (a: number, b: number, u: number) => a + (b - a) * u

/** Eine Übung: Pose aus dem Fortschritt u (0 = Ausgangsstellung, 1 = Umkehrpunkt). */
type Gen = (u: number) => Landmark[]
const sideGen = (rest: SidePose, turn: Partial<SidePose>): Gen => (u) => {
  const p = { ...rest }
  for (const k of Object.keys(turn) as (keyof SidePose)[]) p[k] = lerp(rest[k] ?? 0, turn[k] as number, u)
  return side(p)
}

const STAND: SidePose = { knee: 178, hip: 178, shoulder: 5, elbow: 170 }
const GENERATORS: Record<string, Gen> = {
  back_squat: sideGen(STAND, { knee: 50, hip: 50, shin: 35 }),
  front_squat: sideGen(STAND, { knee: 50, hip: 55, shin: 35 }),
  deadlift: sideGen({ ...STAND, knee: 110, hip: 60, shin: 25, shoulder: 70 }, { knee: 178, hip: 178, shin: 0, shoulder: 5 }),
  hip_hinge: sideGen({ ...STAND, knee: 165 }, { hip: 85, shoulder: 80 }),
  lunge: sideGen(STAND, { knee: 90, hip: 100, shin: 10 }),
  push_up: sideGen({ ...STAND, shoulder: 80, elbow: 175, tilt: -75 }, { elbow: 80, shoulder: 60 }),
  dip: sideGen({ ...STAND, knee: 120, shoulder: 10, elbow: 175 }, { elbow: 85, shoulder: 50 }),
  pull_up: (u) => pullUp(lerp(170, 30, u)),
  lat_pulldown: (u) => pullUp(lerp(170, 50, u)),
  bent_over_row: sideGen({ ...STAND, knee: 160, hip: 100, shoulder: 80, elbow: 175 }, { elbow: 75, shoulder: 20 }),
  shoulder_press: (u) => front({ shoulder: lerp(85, 170, u), elbow: lerp(75, 175, u) }),
  bench_press: sideGen({ ...STAND, knee: 90, shoulder: 90, elbow: 175, tilt: -90 }, { elbow: 80, shoulder: 60 }),
  biceps_curl: sideGen({ ...STAND, elbow: 170 }, { elbow: 40, shoulder: 15 }),
  sit_up: sideGen({ ...STAND, knee: 80, hip: 130, tilt: -100 }, { hip: 55 }),
  crunch: (u) => crunch(lerp(3, 35, u)),
  jumping_jack: (u) => front({ shoulder: lerp(15, 165, u), elbow: 175 }),
  thruster: sideGen({ ...STAND, shoulder: 60, elbow: 30 }, { knee: 50, hip: 50, shin: 35 }),
  kettlebell_swing: sideGen({ ...STAND, shoulder: 80 }, { hip: 95, knee: 150, shoulder: 10 }),
  hip_thrust: sideGen({ ...STAND, knee: 90, hip: 95, tilt: -70 }, { hip: 175 }),
  squat_jump: sideGen(STAND, { knee: 85, hip: 80, shin: 30 }),
}

interface Cycle {
  /** Erster Weg (s). */
  t1: number
  /** Rückweg (s). */
  t2: number
}

/** Bildfolge: Pause, n Wiederholungen (je erster Weg + Rückweg + Pause), Pause. */
function frames(gen: Gen, cycles: Cycle[], opt: { fps?: number; noise?: number; pause?: number; edit?: (t: number, lm: Landmark[], rep: number, u: number) => Landmark[] | null } = {}) {
  const fps = opt.fps ?? 30
  const noise = opt.noise ?? 0.002
  const pause = opt.pause ?? 0.5
  const r = rng()
  const out: { t: number; lm: Landmark[] | null }[] = []
  let t = 0
  const push = (u: number, rep: number) => {
    let lm: Landmark[] | null = gen(u).map((p) => ({ ...p, x: p.x + r() * noise, y: p.y + r() * noise }))
    if (opt.edit) lm = opt.edit(t, lm, rep, u)
    out.push({ t, lm })
    t += 1 / fps
  }
  const hold = (s: number, rep: number) => {
    for (let k = 0; k < s * fps; k++) push(0, rep)
  }
  hold(0.6, -1)
  cycles.forEach((c, i) => {
    for (let k = 0; k < c.t1 * fps; k++) push((1 - Math.cos((Math.PI * k) / (c.t1 * fps))) / 2, i)
    for (let k = 0; k < c.t2 * fps; k++) push((1 + Math.cos((Math.PI * k) / (c.t2 * fps))) / 2, i)
    hold(pause, i)
  })
  hold(0.6, cycles.length)
  return out
}

function count(rule: CameraExercise, fs: { t: number; lm: Landmark[] | null }[], aspect = 1): Rep[] {
  let s = startCounter(rule)
  for (const f of fs) s = stepCounter(s, f.t, f.lm, aspect)
  return finishCounter(s).reps.reps
}

const reps = (n: number, t1 = 1, t2 = 1): Cycle[] => Array.from({ length: n }, () => ({ t1, t2 }))
const rule = (id: string) => CAMERA_EXERCISES.find((e) => e.id === id) as CameraExercise

test.describe('Kamera-Zähler: Glättung', () => {
  test('Hampel nimmt Ausreisser heraus, Lücken werden überbrückt', () => {
    const t = Array.from({ length: 30 }, (_, i) => i / 30)
    const y: (number | null)[] = t.map((x) => 100 + 20 * Math.sin(x * 4))
    y[12] = 400
    const h = hampel(t, y, 0.15)
    expect(h[12]).toBeNull()
    expect(h.filter((v) => v == null)).toHaveLength(1)
    const f = fillGaps(t, h, 0.1)
    expect(f[12]).toBeCloseTo(100 + 20 * Math.sin((12 / 30) * 4), 0)
    const long = fillGaps(t, [1, null, null, null, null, null, 7], 0.1)
    expect(long[3]).toBeNull()
  })

  test('zweiseitiges Polynom: Parabel exakt, Scheitel nicht verschoben', () => {
    const t = Array.from({ length: 41 }, (_, i) => i / 20)
    const y = t.map((x) => 90 + 40 * (x - 1) ** 2)
    const s = localPolynomial(t, y, 0.2)
    for (let i = 5; i < 36; i++) expect(s[i] as number).toBeCloseTo(y[i], 6)
    const iMin = s.indexOf(Math.min(...(s as number[])))
    expect(t[iMin]).toBeCloseTo(1, 6)
  })

  test('fortlaufend: um die halbe Fensterbreite verzögert, Rauschen gedämpft', () => {
    let st = startStream<number>()
    const r = rng(3)
    const outs: { t: number; v: number | null }[] = []
    for (let i = 0; i < 90; i++) {
      const t = i / 30
      const res = stepStream(st, t, 120 + 30 * Math.sin(t * 3) + r() * 6, i)
      st = res.state
      for (const o of res.out) {
        expect(o.payload).toBe(Math.round(o.t * 30))
        expect(o.t).toBeLessThanOrEqual(t - 0.12 + 1e-9)
        outs.push({ t: o.t, v: o.value })
      }
    }
    const err = outs.slice(5).map((o) => Math.abs((o.v as number) - (120 + 30 * Math.sin(o.t * 3))))
    expect(Math.max(...err)).toBeLessThan(3)
  })
})

test.describe('Kamera-Zähler: Geometrie und Aufstellhilfe', () => {
  test('Winkel berücksichtigen das Seitenverhältnis', () => {
    expect(Math.round(jointAngle({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }))).toBe(90)
    // 4:3-Bild: 0,75 Breite ist so lang wie 1 Höhe → 45°.
    expect(Math.round(jointAngle({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0.75, y: 0 }, 4 / 3))).toBe(45)
    expect(Math.round(inclineAngle({ x: 0.5, y: 0.5 }, { x: 0.3, y: 0.3 }))).toBe(45)
  })

  test('Ansicht: seitlich und von vorn aus Schulterbreite gegen Rumpf', () => {
    expect(estimateView(side(STAND))).toBe('side')
    expect(estimateView(front({ shoulder: 10, elbow: 170 }))).toBe('front')
    expect(estimateView(null)).toBe('unclear')
    expect(viewMatches('side', 'side')).toBe(true)
    expect(viewMatches('side', 'front')).toBe(false)
    expect(viewMatches('any', 'unclear')).toBe(true)
  })

  test('ganzer Körper im Bild: fehlende Punkte werden benannt', () => {
    const squat = rule('back_squat')
    expect(missingPoints(squat, side(STAND))).toEqual([])
    const cut = side(STAND).map((p, i) => (i === 27 || i === 28 ? { ...p, y: 1.08 } : p))
    expect(missingPoints(squat, cut)).toEqual(['ankle'])
    const hidden = side(STAND).map((p, i) => (i === 25 || i === 26 ? { ...p, visibility: 0.1 } : p))
    expect(missingPoints(squat, hidden)).toContain('knee')
    expect(missingPoints(squat, null).length).toBeGreaterThan(0)
    // Klimmzug braucht die Nase (Bedingung «Nase über Händen»).
    expect(missingPoints(rule('pull_up'), pullUp(170).map((p, i) => (i === 0 ? { ...p, visibility: 0 } : p)))).toEqual(['nose'])
  })
})

test.describe('Kamera-Zähler: jede Übung im Katalog', () => {
  test('jede Regel hat einen synthetischen Prüffall', () => {
    expect(CAMERA_EXERCISES.map((e) => e.id).sort()).toEqual(Object.keys(GENERATORS).sort())
    expect(CAMERA_EXERCISES.length).toBeGreaterThanOrEqual(15)
  })

  for (const ex of CAMERA_EXERCISES) {
    test(`${ex.id}: fünf Wiederholungen werden gezählt, Umfang und Ansicht stimmen`, () => {
      const gen = GENERATORS[ex.id]
      const got = count(ex, frames(gen, reps(5)))
      expect(got).toHaveLength(5)
      for (const r of got) expect(r.romDeg).toBeGreaterThanOrEqual(ex.minAmplitudeDeg)
      if (ex.view !== 'any') expect(estimateView(gen(0))).toBe(ex.view)
      expect(missingPoints(ex, gen(0))).toEqual([])
      for (const id of ex.record) for (const r of got) expect(r.angles[id]).toBeDefined()
    })
  }
})

test.describe('Kamera-Zähler: Bedingungen, Hysterese, verdeckte Punkte', () => {
  test('Kniebeuge: Tiefe erreicht nur, wenn die Hüfte unter das Knie kommt', () => {
    const deep = count(rule('back_squat'), frames(GENERATORS.back_squat, reps(3)))
    expect(deep.map((r) => r.features.depthReached)).toEqual([true, true, true])
    const shallow = count(rule('back_squat'), frames(sideGen(STAND, { knee: 115, hip: 110, shin: 25 }), reps(3)))
    expect(shallow).toHaveLength(3)
    expect(shallow.map((r) => r.features.depthReached)).toEqual([false, false, false])
    expect(featureTally([...deep, ...shallow], 'depthReached')).toEqual({ yes: 3, of: 6 })
  })

  test('Klimmzug: Nase über den Händen oben; Streckung unten als Winkel', () => {
    const full = count(rule('pull_up'), frames(GENERATORS.pull_up, reps(3)))
    expect(full.map((r) => r.features.noseAboveWrists)).toEqual([true, true, true])
    for (const r of full) expect(r.topDeg).toBeGreaterThan(160)
    const half = count(rule('pull_up'), frames((u) => pullUp(lerp(170, 70, u)), reps(3)))
    expect(half).toHaveLength(3)
    expect(half.map((r) => r.features.noseAboveWrists)).toEqual([false, false, false])
  })

  test('Thruster: Hände über dem Kopf nach dem Aufstehen (Fenster «danach»)', () => {
    const press: Gen = (u) => GENERATORS.thruster(u)
    const fs = frames(press, reps(2), {
      pause: 0.8,
      // In der Pause nach jeder Wiederholung: Arme hoch.
      edit: (_t, lm, rep, u) => (rep >= 0 && u === 0 ? side({ ...STAND, shoulder: 175, elbow: 175 }).map((p, i) => ({ ...lm[i], ...(i >= 11 && i <= 16 ? p : {}) })) : lm),
    })
    const got = count(rule('thruster'), fs)
    expect(got).toHaveLength(2)
    expect(got.map((r) => r.features.wristsOverhead)).toEqual([true, true])
    expect(got.map((r) => r.features.depthReached)).toEqual([true, true])
    const noPress = count(rule('thruster'), frames(press, reps(2)))
    expect(noPress.map((r) => r.features.wristsOverhead)).toEqual([false, false])
  })

  test('Strecksprung: Flugphase nur, wenn die Füße abheben', () => {
    // In der ersten Hälfte jeder Pause in der Luft.
    let inPause = 0
    const fs = frames(GENERATORS.squat_jump, reps(3), {
      pause: 0.6,
      edit: (_t, lm, rep, u) => {
        if (rep < 0 || u !== 0) {
          inPause = 0
          return lm
        }
        inPause++
        return inPause <= 9 ? lm.map((p) => ({ ...p, y: p.y - 0.06 })) : lm
      },
    })
    const got = count(rule('squat_jump'), fs)
    expect(got).toHaveLength(3)
    expect(got.map((r) => r.features.flight)).toEqual([true, true, true])
    const stay = count(rule('squat_jump'), frames(GENERATORS.squat_jump, reps(3)))
    expect(stay.map((r) => r.features.flight)).toEqual([false, false, false])
  })

  test('Hysterese: Zittern und zu kleiner Weg zählen nicht', () => {
    const squat = rule('back_squat')
    const jitter = frames((u) => side({ ...STAND, knee: 178 - 12 * u }), reps(6, 0.2, 0.2), { noise: 0.004 })
    expect(count(squat, jitter)).toHaveLength(0)
    const small = frames(sideGen(STAND, { knee: 148 }), reps(4))
    expect(count(squat, small)).toHaveLength(0)
  })

  test('verdeckte Punkte: kurze Lücken überbrückt, lange zählen nichts dazu', () => {
    const squat = rule('back_squat')
    const short = frames(GENERATORS.back_squat, reps(4), { edit: (t, lm) => (Math.round(t * 30) % 20 === 7 ? null : lm) })
    expect(count(squat, short)).toHaveLength(4)
    // Knie verdeckt (Sichtbarkeit niedrig) in einer ganzen Wiederholung.
    const hidden = frames(GENERATORS.back_squat, reps(4), { edit: (_t, lm, rep) => (rep === 1 ? lm.map((p, i) => (i === 25 || i === 26 ? { ...p, visibility: 0.2 } : p)) : lm) })
    const got = count(squat, hidden)
    expect(got.length).toBeLessThanOrEqual(4)
    expect(got.length).toBeGreaterThanOrEqual(3)
    expect(count(squat, frames(GENERATORS.back_squat, reps(3), { edit: () => null }))).toHaveLength(0)
  })

  test('Ausreisser einzelner Bilder ergeben keine Wiederholung', () => {
    const r = rng(11)
    const fs = frames(() => side(STAND), reps(0)).concat(
      Array.from({ length: 120 }, (_, k) => ({ t: 1.2 + k / 30, lm: k % 15 === 3 ? side({ ...STAND, knee: 60 + r() * 10 }) : side(STAND) })),
    )
    expect(count(rule('back_squat'), fs)).toHaveLength(0)
  })

  test('Tempo je Weg: exzentrisch und konzentrisch, Tempoverlust im Satz', () => {
    const got = count(rule('back_squat'), frames(GENERATORS.back_squat, [{ t1: 2, t2: 0.8 }, { t1: 2, t2: 1 }, { t1: 2, t2: 1.4 }]))
    expect(got).toHaveLength(3)
    for (const r of got) {
      expect(r.eccentricS as number).toBeGreaterThan(1.6)
      expect(r.eccentricS as number).toBeLessThan(2.4)
      expect(r.concentricS as number).toBeLessThan(r.eccentricS as number)
    }
    expect(got[0].speed).toBeGreaterThan(got[2].speed)
    expect(velocityLossPercent(got)).toBeGreaterThan(20)
    // Klimmzug: der erste Weg ist konzentrisch.
    const pull = count(rule('pull_up'), frames(GENERATORS.pull_up, [{ t1: 0.8, t2: 2 }]))
    expect(pull[0].concentricS as number).toBeLessThan(1.1)
    expect(pull[0].eccentricS as number).toBeGreaterThan(1.2)
    // Hampelmann: keine Richtung, nur Dauer der Wege.
    const jj = count(rule('jumping_jack'), frames(GENERATORS.jumping_jack, reps(2, 0.4, 0.4)))
    expect(jj).toHaveLength(2)
    expect(jj[0].eccentricS).toBeNull()
    expect(jj[0].phase1S).toBeGreaterThan(0.2)
  })
})

test.describe('Kamera-Zähler: Zuordnung und Urteile', () => {
  const registry = JSON.parse(readFileSync('src/data/library/exerciseRegistry.json', 'utf-8')) as { id: string; parameters: string[]; patterns: string[] }[]

  test('jede Bibliotheks-Id gibt es, einmal, mit Wiederholungen', () => {
    const seen = new Set<string>()
    for (const ex of CAMERA_EXERCISES) {
      for (const id of ex.libraryIds) {
        const e = registry.find((r) => r.id === id)
        expect(e, id).toBeDefined()
        expect(e!.parameters.some((p) => p.startsWith('reps') || p.endsWith('_or_reps')), id).toBe(true)
        expect(seen.has(id), id).toBe(false)
        seen.add(id)
      }
    }
  })

  test('Zuordnung: Katalog vor Muster, eigene Kamera-Übungen, sonst nichts', () => {
    expect(cameraRuleFor('EX_STR_BAR_001_KNIEBEUGE')?.id).toBe('back_squat')
    expect(cameraRuleFor('EX_BW_035_KLIMMZUG', ['VERTICAL_PULL'])?.id).toBe('pull_up')
    expect(cameraRuleFor('EX_STR_BAR_017_STEP_UP', ['SQUAT_KNEE_DOMINANT'])?.id).toBe('pattern_squat')
    expect(cameraRuleFor(cameraOnlyId('sit_up'))?.id).toBe('sit_up')
    expect(cameraRuleFor('CAM_unbekannt')).toBeNull()
    expect(cameraRuleFor('EX_KB_085_FARMERS_WALK', ['CARRY'])).toBeNull()
    expect(patternRule('pull').firstPhase).toBe('concentric')
  })

  test('Urteile nur mit Quelle; ungeprüft nur in der Vorschau', () => {
    const crits = CAMERA_EXERCISES.flatMap((e) => e.criteria)
    expect(crits.length).toBeGreaterThan(0)
    for (const c of crits) {
      expect(CAMERA_SOURCES[c.sourceId], c.id).toBeDefined()
      expect(c.limitations.length).toBeGreaterThan(0)
      expect(CAMERA_EXERCISES.find((e) => e.criteria.includes(c))!.conditions.some((k) => k.feature === c.feature)).toBe(true)
      expect(criterionVisible(c, 'off')).toBe(false)
      expect(criterionVisible(c, 'preview')).toBe(true)
      expect(criterionVisible(c, 'live')).toBe(c.review.state === 'reviewed')
    }
    // Nur die Wettkampfkniebeuge trägt ein Urteil; alles andere misst nur.
    expect(CAMERA_EXERCISES.filter((e) => e.criteria.length > 0).map((e) => e.id)).toEqual(['back_squat'])
  })
})
