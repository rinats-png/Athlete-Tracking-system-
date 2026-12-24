import { expect, test } from '@playwright/test'
import { analysisSize, analyzeBarPath, barLossLine, compareLoads, fitEllipse, loadSetFrom, perspectiveOf, toGray, unprojectMatrix, velocityErrRel95, type PlateTrack } from '../src/domain/barPath'
import { compareWithHistory, planHints, setStrain, startPlan, type HintCandidate } from '../src/domain/feedback'
import { HINT_CATALOG } from '../src/domain/feedback/catalog'
import { observeFeatures, observeRom, observeSides, observeTempo } from '../src/domain/feedback/observe'
import { lossLine, summarizeSet } from '../src/domain/feedback/summary'
import { interiorAngle, jointFlexion, periodicRange, pooledPeriodicRange, segmentAngle, stepTiming, uprightAngle } from '../src/domain/gaitKinematics'
import { compareSections, halfDiff, meanBand } from '../src/domain/gaitProfile'
import * as gs from '../src/domain/gaitSignals'
import { jumpReport, type JumpClip, type JumpEvent, type JumpSignals } from '../src/domain/jump'
import {
  auditPlan, EMPTY_FILTER, exerciseTextRefs, fieldsForDose, filterExercises, firstNumber, hasGear, libraryBlockReviewed, libraryPlanUsable, materializePlan, nextMonday, parseAmount, parsePct1rm,
  planReviewed, plannedDose, setFieldsFor, strictestAutonomy, substituteOptions,
} from '../src/domain/library'
import { meaningLines, paceFigure } from '../src/domain/meaning'
import { mondayBrief } from '../src/domain/mondayBrief'
import { addSample, assessCycle, frameView, openCycle } from '../src/domain/motionModels'
import { resolveAfter, takeValue, uncertainBand } from '../src/domain/motionModels/evaluate'
import { frameSignals, pointsVisibility, segmentTurnDeg } from '../src/domain/motionModels/signals'
import { planStimuli, refreshHz, sameDevice, summarizeTrials } from '../src/domain/reactionTime'
import { buildReference, compareToReference, evaluateReference } from '../src/domain/referenceReps'
import { counterQuality, estimateView, inclineAngle, jointAngle, jointAngle3d, partialRepCheck, startReps, stepReps, velocityLossPercent, type Rep } from '../src/domain/repCounter'
import { assessTempo } from '../src/domain/repTempo'
import { weekReview } from '../src/domain/weekReview'
import * as bc from '../src/domain/biomech/compute'
import * as bf from '../src/domain/biomech/frame'
import { chooseConfig, clearlyBetter, createRateGate, isRealtime, torsoJitter } from '../src/lib/camera/adaptive'
import { batteryPct, binsFrom, isBatteryDefault, pushPressure } from '../src/lib/camera/energy'
import { analyzeLag, fitShift, jumpHeightM, probeFrames } from '../src/lib/camera/lag'
import { summarizeNoise } from '../src/lib/camera/noise'
import { framing, lumaStats, personBox, pitchDeg, rollDeg } from '../src/lib/camera/quality'
import { createTelemetry, quantile, spread } from '../src/lib/camera/telemetry'

/**
 * Mathematikprüfung, Rest: die 16 Rechenwege, die nach den Teilen A bis D offen waren
 * (docs/sprint/MATHEMATIK-PRUEFUNG.md). Erwartungswerte sind hier neu hergeleitet, nie aus der App
 * genommen. Bei Bild- und Kameraverfahren belegt das die Rechnung, nicht die Erkennung echter
 * Aufnahmen. Bekannte Abweichungen stehen als `test.fail`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any

// --- eigene Hilfen ---------------------------------------------------------------------------
function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s >>>= 0
    s ^= s >>> 17
    s ^= s << 5
    s >>>= 0
    return s / 4294967296
  }
}
const sum = (v: number[]) => v.reduce((a, b) => a + b, 0)
const avg = (v: number[]) => sum(v) / v.length
const med = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b)
  return (s[Math.floor((s.length - 1) / 2)] + s[Math.ceil((s.length - 1) / 2)]) / 2
}
const sdev = (v: number[], ddof = 1) => Math.sqrt(sum(v.map((x) => (x - avg(v)) ** 2)) / (v.length - ddof))
const near = (a: number | null | undefined, b: number, tol = 1e-9) => {
  expect(a, `erwartet ${b}`).not.toBeNull()
  expect(Math.abs((a as number) - b), `${a} statt ${b}`).toBeLessThanOrEqual(tol)
}
const D2R = Math.PI / 180
/** Zeitzone des Testlaufs vorübergehend setzen (Node liest TZ bei jeder Datumsrechnung neu). */
function withTz<T>(tz: string, f: () => T): T {
  const old = process.env.TZ
  process.env.TZ = tz
  try {
    return f()
  } finally {
    if (old == null) delete process.env.TZ
    else process.env.TZ = old
  }
}
/** Wiederholung mit gesetzten Zahlen. */
const mkRep = (index: number, o: Partial<Rep> & { q?: number | null } = {}): Rep => {
  const { q = 0.9, ...rest } = o
  return {
    index, bottomDeg: 80, topDeg: 170, romDeg: 90, phase1S: 1, upS: 1, eccentricS: 1, concentricS: 1, speed: 90, peakSpeed: 140, timed: true, angles: {}, features: {},
    startT: 3 * index, turnT: 3 * index + 1, endT: 3 * index + 2, phases: [], ...rest,
    assessment: q == null ? null : ({ verdict: 'counted', reason: null, requirements: [], sequence: null, quality: { frames: 30, visibility: q, view: 'side', viewShare: 1 }, fulfilment: 1 } as Any),
  } as Rep
}

// =============================================================================================
test.describe('B-17f Standweite aus dem Video', () => {
  /** Körper als 33 Punkte; nur Fersen (29/30) und Zehen (31/32) zählen. */
  const frame = (heelX: number, toeX: number, y: number): Any => Array.from({ length: 33 }, (_, i) => ({ x: i === 29 || i === 30 ? heelX : i === 31 || i === 32 ? toeX : heelX, y, v: 1, visibility: 1 }))
  /** Boden mit Neigung b; Fuß 60 px lang; Absprung bei Zehe x0, Landung mit der Ferse bei x1 (längs der Bodenlinie). */
  function clip(x0: number, x1: number, b = 0, noisePx = 1, dir = 1) {
    const n = 40
    const c = Math.cos(Math.atan(b))
    const at = (s: number) => ({ x: s * c, y: 800 + b * s * c })
    const t = Array.from({ length: n }, (_, i) => i / 100)
    const frames = t.map((_, i) => {
      const toe = i < 15 ? x0 : x1 + dir * 60
      const heel = i < 15 ? x0 - dir * 60 : x1
      const f = frame(0, 0, 0)
      for (const k of [29, 30]) f[k] = { ...f[k], ...at(heel) }
      for (const k of [31, 32]) f[k] = { ...f[k], ...at(toe) }
      return f
    })
    const zero = t.map((_, i) => (i >= 15 && i < 25 ? 40 : 0))
    const signals = { legPx: 300, floor: { a: 800, b }, thrPx: 5, noisePx, h: zero, hSide: { L: zero, R: zero }, hPts: { L: [zero, zero], R: [zero, zero] }, hipY: t.map(() => 400), poseShare: 1, nearSide: 'L', frames, floorFromContact: true, floorStill: [] } as Any as JumpSignals
    const c0 = { test: 'slj', timing: { realFps: 100, stepS: 0.01, issue: null, source: 'frame', slowFactor: 1 } as Any, t, signals, signalsIssue: null } as JumpClip
    const ev = [{ kind: 'takeoff', i: 15, iPrev: 14, t: 0.145, u: 0.005, source: 'auto' }, { kind: 'landing', i: 25, iPrev: 24, t: 0.245, u: 0.005, source: 'auto' }] as Any as JumpEvent[]
    return { c0, ev }
  }
  const CAL = { a: { x: 100, y: 900 }, b: { x: 800, y: 900 }, meters: 2 } // 350 px/m
  const img = { width: 1920, height: 1080 }
  const dist = (x0: number, x1: number, o: { b?: number; noise?: number; dir?: number; cal?: Any } = {}) => {
    const { c0, ev } = clip(x0, x1, o.b, o.noise, o.dir)
    return jumpReport(c0, ev, { calibration: o.cal ?? CAL, imageSize: img } as Any).distanceCm as Any
  }

  test('B-17f Strecke Zehe → Ferse längs der Bodenlinie, Maßstab, Band und beide Richtungen', () => {
    for (const [x0, x1, b, dir, noise] of [[300, 1000, 0, 1, 1], [300, 1000, 0.1, 1, 2], [1500, 750, 0, -1, 0.5], [1500, 750, -0.08, -1, 0]] as const) {
      const got = dist(x0, x1, { b, dir, noise })
      const m = Math.abs(x1 - x0) / 350
      // Band: 1,96·√2·σ/Maßstab und zwei Tippfehler von je 0,5 % der langen Bildseite auf 700 px
      const half = (1.96 * Math.SQRT2 * noise) / 350 + (m * 2 * 0.005 * 1920) / 700
      expect(got.shown).toBe(true)
      near(got.value, 100 * m, 1e-6)
      near(got.lo, 100 * (m - half), 1e-6)
      near(got.hi, 100 * (m + half), 1e-6)
    }
  })

  test('B-17f Grenzen: 0,2 m und 4 m, Maßstab 0, zu breites Band, ohne Kalibrierung', () => {
    expect(dist(300, 300 + 0.19 * 350)).toEqual({ shown: false, reason: 'implausible' })
    expect(dist(300, 300 + 0.21 * 350, { noise: 0 }).shown).toBe(true)
    expect(dist(100, 100 + 4.01 * 350)).toEqual({ shown: false, reason: 'implausible' })
    expect(dist(300, 1000, { cal: { ...CAL, meters: 0 } })).toEqual({ shown: false, reason: 'implausible' })
    expect(dist(300, 1000, { cal: { ...CAL, b: CAL.a } })).toEqual({ shown: false, reason: 'implausible' })
    // 2 m bei σ = 26 px: 1,96·√2·26/350 = 0,206 m, mit Tippfehler über 10 %
    expect(dist(300, 1000, { noise: 26 })).toEqual({ shown: false, reason: 'band' })
    const { c0, ev } = clip(300, 1000)
    expect(jumpReport(c0, ev).distanceCm).toBeNull()
  })
})

// =============================================================================================
test.describe('B-53b Auswahl der Referenzwiederholungen', () => {
  const ev = (rs: Rep[], o: Any = {}) => evaluateReference({ reps: rs, ...o })
  const why = (e: ReturnType<typeof ev>) => e.attempts.map((a) => a.reason)

  test('B-53b Reihenfolge der Gründe, höchstens fünf, strenge Grenzen', () => {
    expect(ev([])).toEqual({ attempts: [], usable: [], enough: false })
    const e = ev([mkRep(1, { timed: false }), mkRep(2, { q: 0.59 }), mkRep(3, { q: 0.6 }), mkRep(4, { q: null }), mkRep(5), mkRep(6), mkRep(7), mkRep(8)], { view: 'side', views: [] })
    expect(why(e)).toEqual(['untimed', 'lowQuality', null, null, null, null, null, 'extra'])
    expect(e.usable.map((r) => r.index)).toEqual([3, 4, 5, 6, 7])
    // Ansicht: 3 von 5 Bildern = 60 % genügt, 2 von 5 nicht
    const views = (ok: number, start: number) => Array.from({ length: 5 }, (_, i) => ({ t: start + 0.2 + i * 0.3, view: i < ok ? 'side' : 'front' }))
    const v = ev([mkRep(1), mkRep(2), mkRep(3), mkRep(4)], { view: 'side', views: [...views(3, 3), ...views(2, 6), ...views(5, 9), ...views(5, 12)] })
    expect(why(v)).toEqual([null, 'wrongView', null, null])
    // Umfang ±25 % und Dauer ±50 % gegen den Median 100° bzw. 2 s: genau auf der Grenze bleibt drin
    const o = ev([100, 100, 100, 75, 125, 74, 126].map((romDeg, i) => mkRep(i + 1, { romDeg })))
    expect(why(o)).toEqual([null, null, null, null, null, 'romOutlier', 'romOutlier'])
    const d = ev([1, 1, 1, 1.5, 1.51, 0.5, 0.49].map((upS, i) => mkRep(i + 1, { phase1S: upS, upS })))
    expect(why(d)).toEqual([null, null, null, null, 'tempoOutlier', null, 'tempoOutlier'])
    // Zwei brauchbare reichen nicht, ein Ausreißer wird dann nicht gesucht
    expect(ev([mkRep(1, { romDeg: 40 }), mkRep(2, { romDeg: 120 })])).toMatchObject({ enough: false })
  })

  test('B-53b Median der übrigen Versuche: der geprüfte Versuch zählt im Median nicht mit', () => {
    // 70°, 90°, 100°: übrige zu 70° sind 90° und 100°, Median 95°, Abstand 25° > 23,75° → Ausreißer.
    expect(why(ev([70, 90, 100].map((romDeg, i) => mkRep(i + 1, { romDeg }))))).toEqual(['romOutlier', null, null])
  })

  const byRom = (roms: number[]) => why(ev(roms.map((romDeg, i) => mkRep(i + 1, { romDeg }))))
  test('B-53b schwache Versuche verderben die guten nicht: der größte Abweichler zuerst, dann neu rechnen', () => {
    const O = 'romOutlier'
    expect(byRom([50, 50, 100, 100, 100])).toEqual([O, O, null, null, null])
    expect(byRom([50, 100, 100])).toEqual([O, null, null])
    expect(byRom([55, 58, 95, 100, 102])).toEqual([O, O, null, null, null])
    expect(byRom([100, 100, 100, 100, 100])).toEqual([null, null, null, null, null])
    // Die guten fallen nicht mit, auch wenn sie nur knapp in der Überzahl sind
    expect(byRom([90, 90, 170])).toEqual([null, null, O])
    expect(byRom([90, 90, 40])).toEqual([null, null, O])
    expect(byRom([90, 90, 90, 200, 200])).toEqual([null, null, null, O, O])
    const d = why(ev([0.4, 0.4, 1, 1, 1].map((upS, i) => mkRep(i + 1, { phase1S: upS, upS }))))
    expect(d).toEqual(['tempoOutlier', 'tempoOutlier', null, null, null])
  })
  test('B-53b Gleichstand zweier Lager wird nicht still entschieden', () => {
    const X = 'ambiguous'
    for (const roms of [[50, 50, 100, 100], [80, 80, 110, 110], [50, 75, 100], [70, 130, 100, 100]]) {
      const e = ev(roms.map((romDeg, i) => mkRep(i + 1, { romDeg })))
      expect([why(e), e.enough], String(roms)).toEqual([roms.map(() => X), false])
    }
    // Gleichstand mit mindestens drei einigen Versuchen dazwischen ist eindeutig: beide fallen weg.
    expect(byRom([100, 100, 100, 74, 126])).toEqual([null, null, null, 'romOutlier', 'romOutlier'])
  })

  test('B-53b Referenz: Mittel, Unsicherheit aus Einzelfehler oder halber Spannweite, Rundung; Vergleich', () => {
    const roms = [88, 92, 97]
    const rs = roms.map((romDeg, i) => mkRep(i + 1, { romDeg, topDeg: 170, bottomDeg: 170 - romDeg, phase1S: 1 + 0.1 * i, upS: 0.8, concentricS: 0.8, eccentricS: 1 + 0.1 * i }))
    const e = ev(rs)
    const bands = { pct: { concentricS: 10, eccentricS: 5, totalS: 4, meanVel: 9, peakVel: 9 }, romU: 3, fps: 30, noise: 1.5 }
    const base = { rule: { id: 'back_squat', count: 'knee' } as Any, view: 'side', model: null, evaluation: e, fps: 30, bands, id: 'x', createdAt: '2026-01-01' } as Any
    const r = buildReference({ ...base, noise: 1.5 })!
    // Mittel 92,33; Einzelfehler 2·1,5 = 3 gegen halbe Spannweite 4,5
    expect(r.rom).toEqual({ mean: 92.3, u: 4.5 })
    expect(r.top).toEqual({ mean: 170, u: 1.5 })
    expect(r.concentricS).toEqual({ mean: 0.8, u: 0.08 }) // 10 % von 0,8 s, mehr als 1/30 s
    expect(r.eccentricS).toEqual({ mean: 1.1, u: 0.1 })
    expect(r.totalS).toEqual({ mean: 1.9, u: 0.1 })
    // Anteil erster Weg: 1/1,8 · 1,1/1,9 · 1,2/2,0; Einzelfehler 2·(1/30)/1,9
    near(r.firstShare!.mean, Math.round(avg([1 / 1.8, 1.1 / 1.9, 0.6]) * 1000) / 1000)
    near(r.firstShare!.u, Math.round((2 / 30 / 1.9) * 1000) / 1000)
    expect(buildReference({ ...base, noise: null })).toBeNull()
    expect(buildReference({ ...base, noise: 0 })!.rom.u).toBe(4.5)
    const cmp = (rom: number, con: number) => compareToReference([mkRep(1, { romDeg: rom, concentricS: con })], r, { rule: { firstPhase: 'eccentric' }, noise: 1.5, bands } as Any)!
    // Umfang: Grenze 4,5 + 3 = 7,5 (streng); Tempo: 100·0,08/0,8 + 10 = 20 %
    expect(cmp(84.8, 0.8).rom).toEqual({ ref: 92.3, value: 84.8, delta: -7.5, u: 7.5, dir: 'within' })
    expect(cmp(84.7, 0.8).rom!.dir).toBe('down')
    expect(cmp(92, 0.96).tempo).toMatchObject({ deltaPct: 20, uPct: 20, dir: 'within' })
    expect(cmp(92, 0.97).tempo).toMatchObject({ deltaPct: 21, dir: 'up' })
    expect(compareToReference([], r, { rule: { firstPhase: null }, noise: 1, bands: null } as Any)).toBeNull()
  })
})

// =============================================================================================
test.describe('C-72 Hantelweg', () => {
  /** Kosinusbewegung in Metern: ab (T1), Halt, auf (T2), Halt; je Wiederholung eigener Hub und eigene Zeit. */
  function track(reps: { travel: number; down: number; up: number; dx?: number }[], o: Partial<PlateTrack> & { ratio?: number; angle?: number } = {}): PlateTrack {
    const fps = o.fps ?? 60
    const px = 400
    const pts: { x: number; y: number; vx: number; vy: number }[] = []
    const hold = (s: number, y: number) => { for (let i = 0; i < Math.round(s * fps); i++) pts.push({ x: 0, y, vx: 0, vy: 0 }) }
    hold(0.6, 0)
    for (const r of reps) {
      const move = (T: number, from: number, to: number, x0: number, x1: number) => {
        for (let i = 0; i < Math.round(T * fps); i++) {
          const u = i / fps / T
          const s = (1 - Math.cos(Math.PI * u)) / 2
          const v = (Math.PI / 2 / T) * Math.sin(Math.PI * u)
          pts.push({ x: x0 + (x1 - x0) * s, y: from + (to - from) * s, vx: (x1 - x0) * v, vy: (to - from) * v })
        }
      }
      move(r.down, 0, -r.travel, 0, r.dx ?? 0)
      hold(0.4, -r.travel)
      pts.slice(-Math.round(0.4 * fps)).forEach((p) => (p.x = r.dx ?? 0))
      move(r.up, -r.travel, 0, r.dx ?? 0, 0)
      hold(0.6, 0)
    }
    // In Bildpunkte; bei Schrägsicht Bewegung in Richtung der kleinen Halbachse um ratio gestaucht.
    const ratio = o.ratio ?? 1
    const a = o.angle ?? 0
    const img = (x: number, y: number) => {
      const major = x * Math.cos(a) + y * Math.sin(a)
      const minor = (-x * Math.sin(a) + y * Math.cos(a)) * ratio
      return [major * Math.cos(a) - minor * Math.sin(a), major * Math.sin(a) + minor * Math.cos(a)]
    }
    const P = pts.map((p) => img(p.x * px, -p.y * px))
    const V = pts.map((p) => img(p.vx * px, -p.vy * px))
    const { ratio: _r, angle: _a, ...rest } = o
    return {
      t: pts.map((_, i) => i / fps), raw: pts.map(() => ({}) as Any), status: pts.map(() => 'ok' as Any), x: P.map((p) => p[0]), y: P.map((p) => p[1]), vx: V.map((p) => p[0]), vy: V.map((p) => p[1]), velNoisePx: 0,
      width: 720, height: 1280, pxPerM: px, scaleRelErr: 0.01, platePx: 180, axisRatio: ratio, axisAngle: a, detectedShare: 1, confusionShare: 0, noisePx: 0.5, fps, edgeShare: 0, ...rest,
    }
  }
  /** Beschriebene Regel auf sin(πu): Flanke von 5 % und 25 % des Gipfels linear auf 0 verlängert. */
  const flank = () => {
    const u5 = Math.asin(0.05) / Math.PI
    const u25 = Math.asin(0.25) / Math.PI
    return u5 - ((u25 - u5) * 0.05) / 0.2
  }
  const expected = (travel: number, T: number) => {
    const u0 = flank()
    const dur = T * (1 - 2 * u0)
    const way = travel * Math.cos(Math.PI * u0)
    return { dur, v: way / dur, peak: (Math.PI * travel) / 2 / T, way }
  }

  test('C-72 Weg, Dauer, mittlere und höchste Geschwindigkeit, Seitweg, Fehlerband', () => {
    const reps = [{ travel: 0.6, down: 1.2, up: 0.8, dx: 0.05 }, { travel: 0.6, down: 1.2, up: 1 }, { travel: 0.5, down: 1, up: 1.4 }]
    const res = analyzeBarPath(track(reps))
    expect(res.reps).toHaveLength(3)
    expect(res.hints).toEqual([])
    res.reps.forEach((r, i) => {
      const e = expected(reps[i].travel, reps[i].up)
      near(r.concentricS, e.dur, 0.01)
      near(r.travelM, e.way, 0.004)
      near(r.meanVelocity, e.v, 0.01)
      near(r.peakVelocity, e.peak, 0.003)
      near(r.eccentricS, reps[i].down * (1 - 2 * flank()), 0.012)
      // Band: 2 % Sockel + 1,96·√(Maßstab² + (halbes Bild/Dauer)² + (√2·Rauschen/Weg in px)²)
      near(r.errRel95, 0.02 + 1.96 * Math.hypot(0.01, 0.5 / 60 / r.concentricS, (Math.SQRT2 * 0.5) / (r.travelM * 400)), 1e-9)
    })
    near(res.reps[0].lateralSpanCm, 5, 1e-6)
    near(res.reps[0].lateralRelPct, 5 / res.reps[0].travelM, 1e-6) // cm je m = Prozent
    const [a, , c] = res.reps
    near(res.velocityLoss!.percent, 100 * (1 - c.meanVelocity / a.meanVelocity), 1e-9)
    const rel = (r: Any) => Math.hypot(0.5 / 60 / r.concentricS, (Math.SQRT2 * 0.5) / (r.travelM * 400))
    // Gegen die schnellste von dreien: 2,2121 statt 1,96 (einseitiger Dunnett-Vergleich, in Python nachgerechnet).
    near(res.velocityLoss!.bandPct, (100 * 2.2121 * Math.hypot(rel(a), rel(c)) * c.meanVelocity) / a.meanVelocity, 1e-4)
  })

  test('C-72 Schrägsicht wird zurückgerechnet, unter 15 cm keine Wiederholung, Hinweise', () => {
    // Große Halbachse senkrecht (90°): die Höhe bleibt; Halbachse unter 60°: Höhe gestaucht und zurückgerechnet
    for (const [ratio, angle] of [[0.8, Math.PI / 2], [0.8, Math.PI / 3], [0.6, 0.2]]) {
      const r = analyzeBarPath(track([{ travel: 0.6, down: 1, up: 1 }], { ratio, angle }))
      near(r.reps[0].travelM, expected(0.6, 1).way, 0.004)
      near(r.perspective.tiltDeg, Math.acos(ratio) / D2R, 1e-9)
      expect(r.hints).toContain('tilted')
    }
    expect(perspectiveOf({ axisRatio: 0.97, axisAngle: 0 }).corrected).toBe(false)
    expect(unprojectMatrix(perspectiveOf({ axisRatio: NaN, axisAngle: 0 }))).toEqual([1, 0, 0, 1])
    expect(analyzeBarPath(track([{ travel: 0.14, down: 1, up: 1 }]))).toMatchObject({ reps: [], hints: ['noReps'], velocityLoss: null })
    expect(analyzeBarPath(track([{ travel: 0.6, down: 1, up: 1 }], { fps: 30, platePx: 40, detectedShare: 0.6, edgeShare: 0.1, confusionShare: 0.1 })).hints.sort()).toEqual(['confusion', 'edge', 'fewDetections', 'lowFps', 'smallPlate'])
    expect(analyzeBarPath(track([{ travel: 0.6, down: 1, up: 1 }], { pxPerM: NaN })).hints).toContain('notFound')
  })

  test('C-72 Fehlerband, Verlustzeile und Lastvergleich an eigenen Zahlen', () => {
    near(velocityErrRel95({ fps: 60, scaleRelErr: 0.01, noisePx: 0.5, durationS: 0.8, travelPx: 240 }), 0.02 + 1.96 * Math.sqrt(1e-4 + (0.5 / 60 / 0.8) ** 2 + ((Math.SQRT2 * 0.5) / 240) ** 2), 1e-12)
    // Ohne Angaben: 1 px auf die Scheibe, 1 px Rauschen; Nenner nie unter 1 Bild/s, 0,05 s, 1 px
    near(velocityErrRel95({ fps: 0, scaleRelErr: NaN, noisePx: NaN, durationS: 0, travelPx: 0 }), 0.02 + 1.96 * Math.sqrt(0.02 ** 2 + 10 ** 2 + 2), 1e-12)
    expect(barLossLine(null)).toEqual({ key: 'none' })
    expect(barLossLine(null, 'fewReps')).toEqual({ key: 'fewReps' })
    expect(barLossLine({ percent: 0, bandPct: 0, withinNoise: true })).toEqual({ key: 'fastest' })
    expect(barLossLine({ percent: 4, bandPct: 5, withinNoise: true })).toEqual({ key: 'noise', band: 5 })
    expect(barLossLine({ percent: 9, bandPct: 5, withinNoise: false })).toEqual({ key: 'loss', percent: 9, band: 5 })
    const reps = [{ velocityOk: true, meanVelocity: 0.5, errRel95: 0.05 }, { velocityOk: false, meanVelocity: 0.9, errRel95: 0.05 }] as Any
    expect(loadSetFrom({ reps }, 100)).toEqual({ loadKg: 100, meanVelocity: 0.5, errRel95: 0.05 })
    for (const kg of [0, -1, 1000, NaN]) expect(loadSetFrom({ reps }, kg)).toBeNull()
    const c = compareLoads([{ loadKg: 100, meanVelocity: 0.5, errRel95: 0.05 }, { loadKg: 80, meanVelocity: 0.7, errRel95: 0.04 }, { loadKg: 90, meanVelocity: 0.68, errRel95: 0.04 }])
    expect(c.steps.map((s) => [s.fromKg, s.toKg, s.withinNoise])).toEqual([[80, 90, true], [90, 100, false]])
    near(c.steps[1].deltaV, -0.18)
    near(c.steps[1].band, Math.hypot(0.68 * 0.04, 0.5 * 0.05))
  })

  test('C-72 Ellipse aus Randpunkten, Verkleinerung, Graustufen', () => {
    const r = rng(721)
    for (let k = 0; k < 40; k++) {
      const [cx, cy, a, th] = [300 * r(), 300 * r(), 50 + 50 * r(), Math.PI * r()]
      const b = a * (0.5 + 0.4 * r())
      const u = Array.from({ length: 24 }, (_, i) => (i / 24) * 2 * Math.PI)
      const e = fitEllipse(
        u.map((x) => cx + a * Math.cos(x) * Math.cos(th) - b * Math.sin(x) * Math.sin(th)),
        u.map((x) => cy + a * Math.cos(x) * Math.sin(th) + b * Math.sin(x) * Math.cos(th)),
      ) as Any
      const [ka, kb] = Object.values(e).filter((v): v is number => typeof v === 'number' && (Math.abs(v - a) < 1e-3 || Math.abs(v - b) < 1e-3))
      near(Math.max(ka, kb), a, 1e-3)
      near(Math.min(ka, kb), b, 1e-3)
    }
    expect(fitEllipse([1, 2, 3, 4, 5], [1, 2, 3, 4, 5])).toBeNull()
    expect([analysisSize(1920, 1080), analysisSize(320, 200), analysisSize(10000, 1)].map((x) => [x.width, x.height])).toEqual([[640, 360], [320, 200], [640, 1]])
    // Helligkeit nach BT.601: 0,299 R + 0,587 G + 0,114 B, ganzzahlig genähert
    const px = Array.from({ length: 200 }, () => [0, 0, 0].map(() => Math.floor(256 * r())))
    const g = toGray(new Uint8ClampedArray(px.flatMap((p) => [...p, 255])), 200, 1).data
    px.forEach((p, i) => near(g[i], 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2], 1.6))
  })
})

// =============================================================================================
test.describe('C-73 Laufkinematik und Abschnittsvergleich', () => {
  test('C-73 Winkel mit Vorzeichen gegen eigene Drehung', () => {
    const at = (deg: number) => ({ x: Math.sin(deg * D2R), y: -Math.cos(deg * D2R) }) // 0° nach unten, + nach vorn
    const o = { x: 3, y: 5 }
    const plus = (p: Any, q: Any) => ({ x: p.x + q.x, y: p.y + q.y })
    for (const d of [-120, -30, 0, 0.5, 45, 90, 170]) {
      near(segmentAngle(o, plus(o, at(d))), d, 1e-9)
      near(uprightAngle(o, plus(o, { x: Math.sin(d * D2R), y: Math.cos(d * D2R) })), d, 1e-9)
      // Unterschenkel um d nach hinten gegen den Oberschenkel (Oberschenkel 20° nach vorn)
      const knee = plus(o, at(20))
      near(jointFlexion(o, knee, plus(knee, at(20 - d))), d, 1e-9)
      near(interiorAngle(o, knee, plus(knee, at(20 - d))), 180 - Math.abs(d), 1e-9)
    }
    expect(segmentAngle(o, o)).toBeNaN()
    expect(interiorAngle(o, o, at(3))).toBeNaN()
  })

  test('C-73 Schwingungsspanne: Drift heraus, Oberschwingung drin, zu wenige Punkte', () => {
    const T = 0.7
    const f = (t: number) => 20 * Math.cos((2 * Math.PI * t) / T) + 6 * Math.sin((4 * Math.PI * t) / T)
    const t = Array.from({ length: 200 }, (_, i) => (i + 0.5) / 120) // kein Bild genau auf der Zyklusgrenze
    const grid = Array.from({ length: 20001 }, (_, i) => f((i / 20000) * T))
    const span = Math.max(...grid) - Math.min(...grid)
    near(periodicRange(t, t.map((x) => f(x) + 11 + 4 * x), 0, T), span, 0.02)
    const pooled = pooledPeriodicRange(t, t.map((x) => f(x) + (x < T ? 3 : -8)), [[0, T], [T, 2 * T]])
    near(pooled, span, 0.02)
    expect(periodicRange(t.slice(0, 11), t.slice(0, 11), 0, T)).toBeNaN()
    expect(pooledPeriodicRange(t, t, [])).toBeNaN()
  })

  test('C-73 Schrittzeiten: Seitenunterschied, Streuung, fehlender Aufsatz, Grenzen der Paare', () => {
    const mk = (gaps: number[]) => {
      let t = 1
      return [0, ...gaps].map((g, i) => ({ side: i % 2 ? 'R' : 'L', tContact: (t += g), tToeOff: NaN, groundAngle: 0, visibility: 1 })) as Any
    }
    const g = [0.36, 0.34, 0.365, 0.335, 0.355, 0.345]
    const s = stepTiming(mk(g), 0.35)
    const L = [g[0], g[2], g[4]]
    const R = [g[1], g[3], g[5]]
    near(s.asymmetryPct, (100 * (avg(L) - avg(R))) / avg(g), 1e-9)
    near(s.sdMs, 1000 * sdev(g), 1e-9)
    near(s.cvPct, (100 * sdev(g)) / avg(g), 1e-9)
    expect(s.n).toBe(6)
    // eigene Rasteranpassung: Zeit = a_Seite + P·k, Rest mit n−3 Freiheitsgraden
    const ev = mk(g).map((e: Any, i: number) => ({ l: i % 2 ? 0 : 1, k: Math.floor(i / 2), t: e.tContact }))
    let best = { P: 0, rss: Infinity }
    for (let P = 0.66; P <= 0.74; P += 1e-6) {
      const res = (l: number) => { const v = ev.filter((e: Any) => e.l === l).map((e: Any) => e.t - P * e.k); return sum(v.map((x: number) => (x - avg(v)) ** 2)) }
      const rss = res(0) + res(1)
      if (rss < best.rss) best = { P, rss }
    }
    near(s.asymmetryStat95, (100 * 4 * 1.96 * Math.sqrt(best.rss / 4) * Math.sqrt(1 / 4 + 1 / 3)) / best.P, 1e-3)
    // Ein fehlender Aufsatz verdoppelt den Abstand: Paar fällt weg
    expect(stepTiming(mk([0.35, 0.7, 0.35]), 0.35).n).toBe(2)
    expect(stepTiming([], 0.35)).toMatchObject({ n: 0 })
    expect(stepTiming(mk([0.35]), 0.35).asymmetryPct).toBeNaN()
  })

  test('C-73 Band eines Mittels und Abschnittsvergleich', () => {
    // t-Quantile 97,5 % für 2 und 9 Freiheitsgrade: 4,3027 und 2,2622 (Tafelwerte)
    near(meanBand(2, 3, 3), Math.hypot(2, (4.302653 * 3) / Math.sqrt(3)), 1e-3)
    near(meanBand(1, 4, 10), Math.hypot(1, (2.262157 * 4) / Math.sqrt(10)), 1e-3)
    expect(meanBand(2, 3, 1)).toBe(2)
    expect(meanBand(undefined, 3, 5)).toBeNaN()
    const a = [180, 182, 181, NaN]
    const b = [186, 187, 185, 188]
    const c = compareSections(a, b)!
    // Welch von Hand: SE² = 1/3 und (5/3)/4 = 5/12, Summe 3/4;
    // Freiheitsgrade (3/4)² / ((1/3)²/2 + (5/12)²/3) = 4,959.
    // Tafelwerte t 97,5 %: 4 FG 2,7764, 5 FG 2,5706; dazwischen linear 2,5790.
    near(c.diff, 186.5 - 181)
    near(c.threshold, 2.579 * Math.sqrt(3 / 4), 5e-3)
    expect(c).toMatchObject({ beyondError: true, first: { n: 3 }, second: { n: 4 } })
    expect(compareSections(a, b, 5.5)!.beyondError).toBe(false) // genau auf der Schwelle: kein Unterschied
    expect(compareSections([1, 2], b)).toBeNull()
    const x = [1, 2, 3, 4, 5, 6].map((t) => ({ t, v: t * t }))
    near(halfDiff(x, 4), avg([16, 25, 36]) - avg([1, 4, 9]))
    expect(halfDiff(x, 2)).toBeNaN()
    expect(halfDiff(undefined, 2)).toBeNaN()
  })
})

// =============================================================================================
test.describe('C-78 Reaktionszeit', () => {
  const T = (rtMs: number | null, o: Any = {}) => ({ rtMs, correct: true, falseStart: false, ...o }) as Any

  test('C-78 Einordnung der Durchgänge, Ausreißer, Median und Streuung', () => {
    const trials = [T(99), T(100), T(2000), T(2001), T(null), T(300, { falseStart: true }), T(250, { correct: false }), ...[240, 250, 260, 255, 245, 251].map((v) => T(v))]
    const s = summarizeTrials(trials, 12)
    // gewertet: 100, 2000 und sechs um 250; Median 250,5, Grenze max(3·1,4826·MAD, 50) = 50
    expect(s).toMatchObject({ anticipations: 1, timeouts: 2, falseStarts: 1, errors: 1, outliers: 2, valid: 6, ok: true })
    const kept = [240, 250, 260, 255, 245, 251]
    expect(s.medianMs).toBe(Math.round(med(kept)))
    expect(s.sdMs).toBe(Math.round(sdev(kept)))
    // Genau 50 ms Abstand bleibt, 51 nicht
    expect(summarizeTrials([250, 250, 250, 300].map((v) => T(v)), 4).outliers).toBe(0)
    expect(summarizeTrials([250, 250, 250, 301].map((v) => T(v)), 4).outliers).toBe(1)
    // Hälfte nötig: 10 von 20 ja, 9 nicht; 11 von 21 (aufgerundet)
    const n = (k: number, p: number) => summarizeTrials(Array.from({ length: k }, () => T(250)), p)
    expect([n(10, 20).ok, n(9, 20).ok, n(11, 21).ok, n(10, 21).ok]).toEqual([true, false, true, false])
    expect(n(9, 20)).toMatchObject({ medianMs: null, sdMs: null })
    expect(summarizeTrials([], 20)).toMatchObject({ valid: 0, ok: false, medianMs: null })
  })

  test('C-78 Reizfolge: Anzahl, Abstände, gleiche Häufigkeit, gleiche Saat gleiche Folge', () => {
    for (const mode of ['simple', 'choice'] as const) for (const seed of [0, 1, 99, 2 ** 32 - 1]) {
      const p = planStimuli(mode, seed)
      const real = p.filter((x) => !x.practice)
      expect(real.length).toBe(mode === 'simple' ? 20 : 40)
      expect(p.every((x) => x.isiMs >= 1000 && x.isiMs <= 3000 && Number.isInteger(x.isiMs))).toBe(true)
      if (mode === 'simple') expect(real.every((x) => x.target === 0)).toBe(true)
      else expect([0, 1, 2, 3].map((k) => real.filter((x) => x.target === k).length)).toEqual([10, 10, 10, 10])
      expect(planStimuli(mode, seed)).toEqual(p)
    }
    expect(sameDevice('', '')).toBe(false)
    expect(sameDevice('A · B', 'A · B')).toBe(true)
  })

  const hz = (f: number) => refreshHz(Array(9).fill(1000 / f))
  test('C-78 Bildwiederholrate: 60, 90, 120, 144 Hz, Zwischenwerte, zu wenige Werte', () => {
    for (const f of [30, 60, 90, 120, 144, 165, 240]) expect(hz(f)).toBe(f)
    expect(refreshHz([16.6, 16.7, 16.7, 16.8, 16.7, 33.4])).toBe(60)
    expect(hz(40)).toBe(40)
    expect(refreshHz([16.7, 16.7, 16.7, 16.7, 2, 100, NaN])).toBeNull()
  })
  test('C-78 Bildwiederholrate: 50 und 75 Hz sind selbst übliche Raten', () => {
    expect([hz(50), hz(75)]).toEqual([50, 75])
  })
})

// =============================================================================================
test.describe('D-73 Montagsbericht und Bedeutungszeilen', () => {
  const add = (day: string, n: number) => new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10) + n)).toISOString().slice(0, 10)
  const TODAY = '2026-04-15'
  // Mittag nach Ortszeit: 12 Uhr UTC wäre in Auckland schon der Folgetag.
  const noonOf = (day: string) => new Date(`${day}T12:00:00`)
  const asOf = noonOf(TODAY)
  const res = (slug: string, at: string, score: number | null) => ({ id: `${slug}${at}`, testSlug: slug, performedAt: at.length > 10 ? at : noonOf(at).toISOString(), createdAt: at, values: {}, metrics: {}, score, protocol: null, context: null, note: '', attempts: [] }) as Any
  const profile = (o: Any = {}) => ({ sex: 'male', birthDate: '1995-01-01', weeklyTarget: { sessions: null, loadAU: null }, reminderIntervalDays: {}, remindersEnabled: true, disciplineId: null, additionalDisciplineIds: [], goalKey: null, competition: null, ...o })
  const day = (d: string, n: number, min: number, rpe: number) => ({ id: d, day: d, createdAt: `${d}T10:00:00Z`, note: '', sessions: Array.from({ length: n }, (_, i) => ({ id: `${d}${i}`, durationMin: min, rpe, type: 'other', note: '' })) }) as Any
  const brief = (o: Any, reminders: Any = { remindersEnabled: false, reminderIntervalDays: {} }) => mondayBrief({ athlete: { profile: profile(o.profile), results: o.results ?? [], workouts: [], diary: o.diary ?? [] }, reminders } as Any, asOf)
  const get = (b: Any, key: string) => b.facts.find((f: Any) => f.key === key)?.params

  test('D-73 Last der Woche, Mittel der vier Wochen davor, Wochenziel, leerer Bestand', () => {
    const empty = brief({})
    expect(get(empty, 'form')).toEqual({ sport: 0, measured: 0, total: 0, unusable: 0, otherProcedure: 0, noRepeat: 0, stale: 0, noScatter: 0, noGroup: 0 })
    expect(get(empty, 'noFinding')).toEqual({ results: 0 })
    expect(get(empty, 'loadNoBaseline')).toEqual({ week: 0 })
    expect(get(empty, 'plan')).toBeUndefined()
    expect([empty.from, empty.to]).toEqual([add(TODAY, -6), TODAY])
    // 35 Tage: jede Einheit 47 min · RPE 3 = 141; davor im Wechsel 1 und 2 Einheiten
    const diary = Array.from({ length: 35 }, (_, i) => day(add(TODAY, -i), i < 7 ? 1 : 1 + (i % 2), 47, 3))
    const prior = sum(Array.from({ length: 28 }, (_, i) => (1 + ((i + 7) % 2)) * 141))
    const b = brief({ diary, profile: { weeklyTarget: { sessions: 5, loadAU: null } } })
    expect(get(b, 'load')).toEqual({ week: 7 * 141, mean: Math.round((prior / 4) * 10) / 10 })
    expect(get(b, 'plan')).toEqual({ sessions: 7, sessionsTarget: 5, load: 987, loadTarget: -1 })
    // Die vier Wochen davor müssen ganz bekannt sein: 35 Tage genügen, 34 nicht (ein fehlender Tag ist nicht 0)
    expect(get(brief({ diary: diary.slice(0, 35) }), 'load')).toBeDefined()
    expect(get(brief({ diary: diary.slice(0, 34) }), 'load')).toBeUndefined()
  })

  test('D-73 Befund ist die größte Verbesserung in eigener Richtung, Zeit und Weite gemischt', () => {
    const hist = (slug: string, v: number[]) => v.map((x, i) => res(slug, add(TODAY, i === v.length - 1 ? -1 : -200 + 30 * i), x))
    const b = brief({ results: [...hist('run_5k', [1300, 1302, 1298, 1300, 1105]), ...hist('standing_broad_jump', [2, 2.01, 1.99, 2, 2.2])] })
    expect(get(b, 'finding').slug).toBe('run_5k') // 15 % schneller vor 10 % weiter
    // Langsamer über der Schwankung ist ein belegter Rückgang und wird genannt, nicht verneint.
    const worse = brief({ results: hist('run_5k', [1300, 1302, 1298, 1300, 1500]) })
    expect(get(worse, 'noFinding')).toBeUndefined()
    expect(get(worse, 'declined')).toMatchObject({ slug: 'run_5k', unit: '%' })
  })

  test('D-73 Wochenfenster nach dem Ortstag', () => {
    // New York, Mittwoch 20:30 Uhr: Messung vor einer halben Stunde ist heute, in UTC schon morgen.
    withTz('America/New_York', () => {
      const now = new Date('2026-04-16T00:30:00Z')
      const r = weekReview({ diary: [], results: [res('standing_broad_jump', '2026-04-16T00:00:00.000Z', 2)], reminders: { remindersEnabled: false, reminderIntervalDays: {} } as Any }, now)
      expect(r.to).toBe('2026-04-15')
      expect(r.results).toBe(1)
    })
  })

  test('D-73 Tempo aus Zeit und Strecke, Bedeutungszeilen zur eigenen Vorgeschichte', () => {
    expect(paceFigure({ ...res('run_5k', TODAY, 1425), metrics: { avg_pace_s_per_km: 1425 / 5 } })).toEqual({ pace: '4:45', unit: 'min/km' })
    expect(paceFigure({ ...res('run_5k', TODAY, 1425), metrics: { avg_pace_s_per_km: 299.6 } })).toEqual({ pace: '5:00', unit: 'min/km' })
    for (const bad of [0, -5, NaN]) expect(paceFigure({ ...res('run_5k', TODAY, 1), metrics: { avg_pace_s_per_km: bad } })).toBeNull()
    const lines = (v: number[]) => {
      const results = v.map((x, i) => res('standing_broad_jump', add(TODAY, -200 + 30 * i), x))
      return meaningLines({ result: results.at(-1), results, rating: { gap: 'no_reference' }, locale: 'de', nextInput: { results, disciplineId: null, reminderIntervalDays: {} } } as Any).map((l) => l.key)
    }
    expect(lines([2])).toContain('changeFirst')
    expect(lines([2, 2.01, 1.99, 2])).toContain('changeUnknown')
    expect(lines([2, 2.01, 1.99, 2, 2.2])).toContain('changeBetter')
    expect(lines([2, 2.01, 1.99, 2, 1.8])).toContain('changeWorse')
    expect(lines([2, 2.01, 1.99, 2, 2.005])).toContain('changeNoise')
  })
})

// =============================================================================================
test.describe('D-87 Übungs- und Plankatalog', () => {
  const ex = (id: string, o: Any = {}) => ({ id, name: id, aliases: [], category: 'STR', patterns: ['P1'], equipment: ['eq_barbell'], complexity: 'C1', coachGate: 'SELF_GUIDED', caution: [], regressions: [], progressions: [], parameters: [], primaryMuscles: [], secondaryMuscles: [], ...o }) as Any

  test('D-87 Prozent des 1RM, Mengen, erste Zahl: ganze Zahlen, ein Komma, Grenzen', () => {
    expect(parsePct1rm('70 % 1RM')).toEqual({ min: 70, max: 70 })
    expect(parsePct1rm('72,5 % 1RM')).toEqual({ min: 72.5, max: 72.5 })
    expect(parsePct1rm('Opener (≈92 % 1RM)')).toEqual({ min: 92, max: 92 })
    expect(parsePct1rm('60–65 % 1RM')).toEqual({ min: 60, max: 65 })
    for (const v of ['60–65 %', '', null, undefined, 'RPE 8']) expect(parsePct1rm(v)).toBeNull()
    expect(parseAmount('2,5 min')).toEqual({ kind: 'seconds', min: 150, max: 150 })
    expect(parseAmount(0)).toEqual({ kind: 'reps', min: 0, max: 0 })
    expect(parseAmount('-3')).toBeNull()
    expect([firstNumber('6–8'), firstNumber('AMRAP'), firstNumber(null)]).toEqual([6, null, null])
  })
  test('D-87 zweites Komma in einer Spanne', () => {
    expect(parsePct1rm('72,5–77,5 % 1RM')).toEqual({ min: 72.5, max: 77.5 })
    expect(parseAmount('2,5–3,5 min')).toEqual({ kind: 'seconds', min: 150, max: 210 })
  })
  test('D-87 Dauer mit Komma im Satz des Players', () => {
    expect(plannedDose('2,5 min').durationS).toBe(150)
  })

  test('D-87 Eingabefelder: höchstens drei, Zeit und Strecke des Plans ersetzen Wiederholungen', () => {
    expect(setFieldsFor(['load_kg', 'reps', 'rir'])).toEqual(['weightKg', 'reps', 'rir'])
    expect(setFieldsFor(['load_kg', 'reps', 'duration_s', 'distance_m', 'rir'])).toEqual(['weightKg', 'reps', 'durationS'])
    expect(setFieldsFor(['distance_m'])).toEqual(['distanceM', 'rpe'])
    expect(setFieldsFor([])).toEqual(['reps', 'rpe'])
    expect(fieldsForDose(['weightKg', 'reps', 'rir'], '30 s')).toEqual(['weightKg', 'durationS', 'rir'])
    expect(fieldsForDose(['weightKg', 'rir'], '40 m')).toEqual(['distanceM', 'weightKg', 'rir'])
    expect(fieldsForDose(['weightKg', 'reps', 'rir'], '8')).toEqual(['weightKg', 'reps', 'rir'])
  })

  test('D-87 Filter als Und-Verknüpfung, Geräte, Ersatz des Plans vor der Kette', () => {
    const list = [ex('A'), ex('B', { equipment: ['eq_bodyweight'] }), ex('C', { equipment: ['eq_cable'], complexity: 'C3', coachGate: 'COACH_REQUIRED' }), ex('D', { patterns: ['P2'] })]
    expect(filterExercises(list, EMPTY_FILTER).map((e) => e.id).sort()).toEqual(['A', 'B', 'C', 'D'])
    expect(filterExercises(list, { ...EMPTY_FILTER, pattern: 'P1', equipment: 'eq_barbell' } as Any).map((e) => e.id)).toEqual(['A'])
    expect(filterExercises([], EMPTY_FILTER)).toEqual([])
    expect([hasGear(list[0], []), hasGear(list[0], ['eq_cable']), hasGear(list[1], ['eq_cable'])]).toEqual([true, false, true])
    // C nur mit Trainer: kein Ersatz für A; Plan-Ersatz D steht vorn, dann B aus der Kette
    expect(substituteOptions(list[0], list, { A: ['D', 'C', 'gibtsNicht'] })).toEqual([{ exercise: list[3], fromPlan: true }, { exercise: list[1], fromPlan: false }])
    expect(exerciseTextRefs('EX_SPD_093 und EX_PLYO_093, EX_SPD_093_A_SKIP', [{ id: 'EX_SPD_093_A_SKIP' }])).toEqual([{ token: 'EX_SPD_093', id: 'EX_SPD_093_A_SKIP' }, { token: 'EX_PLYO_093', id: null }, { token: 'EX_SPD_093_A_SKIP', id: 'EX_SPD_093_A_SKIP' }])
  })

  test('D-87 Plan gegen seine Regelkette: jede Abweichung einmal, Entlastungswoche ohne Dosisgrenze', () => {
    const item = (exercise_id: string, reps: string, o: Any = {}) => ({ kind: 'exercise', role: 'primary', exercise_id, exercise_intent: 'I1', sets: 3, reps, rpe: 8, rest_s: null, intensity: null, tempo: null, notes: '', substitutions: [], ...o })
    const index = {
      intents: [{ intent_id: 'I1', exercise_ids: ['EX_A_001'] }],
      sessionTemplates: [{ session_template_id: 'S', dose_bounds_rule_id: 'R1', exercise_intents: ['I1'] }],
      methodRules: [{ rule_id: 'R1', evidence_refs: ['q'], autonomy_ceiling: 'COACH_ONLY', review_status: 'REVIEWED', dose_bounds: { reps: [3, 6], sets: [2, 4], rpe: [6, 9] } }, { rule_id: 'R2', evidence_refs: [], autonomy_ceiling: 'AUTO_WITH_RULES', review_status: 'REVIEWED', dose_bounds: {} }],
    } as Any
    const session = (items: Any[]) => ({ day: 'MON', name: 'N', session_template_id: 'S', items })
    const good = [item('EX_A_001', '3-6')]
    const a = auditPlan({ autonomy: 'AUTO_WITH_RULES', method_rule_ids: ['R1', 'R2'] } as Any, [{ week: 1, reduced: false, sessions: [session([...good, item('EX_A_001', '3-7'), item('EX_B_002', '2', { sets: 5 }), item('EX_A_001', '5', { exercise_intent: 'I2', notes: 'statt EX_X_009' })])] }, { week: 2, reduced: true, sessions: [session([item('EX_A_001', '20')])] }] as Any, index, [{ id: 'EX_A_001' }] as Any)
    expect(a).toMatchObject({ positions: 5, unknownExercises: ['EX_B_002'], unresolvedTextRefs: ['EX_X_009'], autonomyTooLoose: true, unsourcedRules: ['R2'] })
    expect(a.violations.map((v) => [v.week, v.exerciseId, v.violation.field, v.violation.value]).sort()).toEqual([[1, 'EX_A_001', 'reps', 7], [1, 'EX_B_002', 'reps', 2], [1, 'EX_B_002', 'sets', 5]])
    expect(a.intentMismatches.map((m) => [m.exerciseId, m.intent])).toEqual([['EX_B_002', 'I1'], ['EX_A_001', 'I2']])
    expect(a.templateMismatches).toEqual([{ session: 'N', intent: 'I2' }])
  })

  test('D-87 Prüfstand, strengste Autonomie, Übernahme eines Plans, Montag', () => {
    const rule = (rule_id: string, o: Any = {}) => ({ rule_id, review_status: 'REVIEWED', reviewed_role: 'Sportwissenschaft', reviewed_on: '2026-01-15', evidence_refs: ['q'], autonomy_ceiling: 'AUTO_WITH_RULES', dose_bounds: {}, ...o }) as Any
    const plan = (ids: string[], o: Any = {}) => ({ plan_id: 'PL', title: 'T'.repeat(80), version: '4', weeks: 2, goal: 'X', category: 'FOUNDATION', autonomy: 'AUTO_WITH_RULES', method_rule_ids: ids, retest: { test_ids: [] }, ...o }) as Any
    const rules = [rule('a'), rule('b', { autonomy_ceiling: 'COACH_TEMPLATE' }), rule('c', { evidence_refs: [] }), rule('d', { review_status: 'DRAFT_UNREVIEWED', autonomy_ceiling: 'COACH_ONLY' })]
    expect([['a', 'b'], ['a', 'c'], ['a', 'd'], [], ['zz']].map((ids) => planReviewed(plan(ids), rules))).toEqual([true, false, false, false, false])
    // «Geprüft» braucht Quelle, Rolle und gültigen Tag; fehlt eines, ist der Plan ungeprüft.
    expect([{ reviewed_role: undefined }, { reviewed_role: ' ' }, { reviewed_on: undefined }, { reviewed_on: '2026-02-30' }].map((o) => planReviewed(plan(['a']), [rule('a', o)]))).toEqual([false, false, false, false])
    expect([strictestAutonomy(plan(['a', 'b']), rules), strictestAutonomy(plan(['b', 'd', 'a']), rules), strictestAutonomy(plan([]), rules)]).toEqual(['COACH_TEMPLATE', 'COACH_ONLY', 'AUTO_WITH_RULES'])
    expect([libraryBlockReviewed(plan(['a']), '4', rules), libraryBlockReviewed(plan(['a']), '3', rules), libraryBlockReviewed(plan(['a']), null, rules)]).toEqual([true, false, false])
    expect((['off', 'preview', 'live'] as const).map((m) => [libraryPlanUsable(plan(['a']), rules, m), libraryPlanUsable(plan(['d']), rules, m)])).toEqual([[false, false], [true, true], [true, false]])
    const cond = (m: number | null) => ({ kind: 'conditioning', modality: 'run', description: 'd', duration_min: m, distance: null, zone: null, notes: '' })
    const session = (items: Any[]) => ({ day: 'MON', name: 'N'.repeat(70), session_template_id: 'S', items })
    const weeks = [{ week: 1, reduced: false, sessions: [session([cond(20.4), cond(30.2), cond(null)]), session([cond(400), cond(400)])] }, { week: 2, reduced: true, sessions: [session([cond(null)]), session(Array(15).fill(cond(1)))] }] as Any
    const b = materializePlan(plan(['a']), weeks, { sessionTemplates: [], methodRules: rules, intents: [] } as Any, [], { id: 'blk', startDay: '2026-04-20', now: 'n', disciplineId: null })
    expect(b.sessions.map((s) => s.plannedDurationMin)).toEqual([51, 600, null, 15])
    expect(b.sessions.map((s) => [s.id, s.weekFrom, s.weekTo, s.note, s.title.length, s.blocks.length])).toEqual([['PL:w1:0', 1, 1, '', 60, 3], ['PL:w1:1', 1, 1, '', 60, 2], ['PL:w2:0', 2, 2, 'reduced', 60, 1], ['PL:w2:1', 2, 2, 'reduced', 60, 12]])
    expect([b.weeks, b.name.length, b.phase]).toEqual([2, 60, 'GPP'])
    expect(['2026-04-20', '2026-04-21', '2026-04-26', '2026-12-29', '2028-02-28'].map(nextMonday)).toEqual(['2026-04-20', '2026-04-27', '2026-04-27', '2027-01-04', '2028-02-28'])
  })
})

// =============================================================================================
test.describe('D-53 Wiederholungszähler und Tempo', () => {
  type W = { t: number; a: number }
  /** Kosinuswege von 170° nach unten und zurück. */
  const wave = (reps: { low: number; down: number; up: number }[], fps = 50): W[] => {
    const out: W[] = []
    let t = 0
    const push = (a: number) => { out.push({ t, a }); t += 1 / fps }
    for (let i = 0; i < 25; i++) push(170)
    for (const r of reps) {
      for (let i = 0; i < r.down * fps; i++) push(170 - ((170 - r.low) * (1 - Math.cos((Math.PI * i) / fps / r.down))) / 2)
      for (let i = 0; i < r.up * fps; i++) push(r.low + ((170 - r.low) * (1 - Math.cos((Math.PI * i) / fps / r.up))) / 2)
      for (let i = 0; i < 25; i++) push(170)
    }
    return out
  }
  const count = (w: W[], rule?: Any) => w.reduce((s, p) => stepReps(s, p.t, p.a, rule), startReps())
  const r2 = (v: number) => Math.round(v * 100) / 100

  test('D-53 Umfang, Zeiten und Winkelgeschwindigkeit je Wiederholung gegen die eigene Auswertung der Reihe', () => {
    const plan = [{ low: 80, down: 1.4, up: 0.9 }, { low: 95, down: 0.8, up: 1.3 }, { low: 130, down: 1, up: 1 }]
    const w = wave(plan)
    const got = count(w)
    expect(got.reps).toHaveLength(3)
    let from = 0
    got.reps.forEach((r, i) => {
      // Eigene Lesart der Regel: Start = letztes Bild höchstens 3° unter der Ausgangsstellung, Umkehr = Minimum, Ende = erstes Bild mit 80 % Rückweg.
      const lowT = w.findIndex((p, k) => k > from && p.a <= plan[i].low + 1e-9)
      let s = lowT
      while (w[s].a < 167) s--
      const e = w.findIndex((p, k) => k > lowT && p.a >= plan[i].low + 0.8 * (170 - plan[i].low) - 1e-9)
      from = e
      expect([r.romDeg, r.topDeg, r.bottomDeg]).toEqual([170 - plan[i].low, 170, plan[i].low])
      near(r.phase1S, r2(w[lowT].t - w[s].t), 1e-9)
      near(r.upS, r2(w[e].t - w[lowT].t), 1e-9)
      near(r.speed, Math.round(((0.8 * (170 - plan[i].low)) / (w[e].t - w[lowT].t)) * 10) / 10, 1e-9)
      // höchste Geschwindigkeit eines Kosinuswegs: π·Umfang/(2·Dauer)
      near(r.peakSpeed, (Math.PI * (170 - plan[i].low)) / 2 / plan[i].up, 0.4)
      expect(r.timed).toBe(true)
    })
  })

  test('D-53 Mindestumfang 35°, Lücken, leere Werte, Verlust, Teilwiederholung, Güte', () => {
    expect(count(wave([{ low: 136, down: 1, up: 1 }])).reps).toHaveLength(0) // 34°
    expect(count(wave([{ low: 135, down: 1, up: 1 }])).reps).toHaveLength(1)
    // Lücke von 0,3 s im Weg: gezählt, Zeit aber nicht belastbar; 0,2 s noch belastbar
    const gap = (g: number) => count(wave([{ low: 80, down: 1.4, up: 1 }]).filter((p) => p.t < 1 || p.t > 1 + g)).reps[0].timed
    expect([gap(0.18), gap(0.3)]).toEqual([true, false])
    expect(stepReps(startReps(), 0, null).reps).toEqual([])
    expect(stepReps(startReps(), 0, NaN).reps).toEqual([])
    const v = (speeds: number[]) => velocityLossPercent(speeds.map((speed, i) => mkRep(i + 1, { speed })))
    expect([v([]), v([90]), v([90, 100, 80]), v([100, 90, 200, 125]), v([0, 0, 5]), v([90, 60])]).toEqual([null, null, 20, -25, null, 33])
    expect(partialRepCheck([], 10)).toBeNull()
    expect(partialRepCheck([{ romDeg: 90 }, { romDeg: 100 }], 47.5)).toBeNull()
    expect(partialRepCheck([{ romDeg: 90 }, { romDeg: 100 }], 47)).toEqual({ romDeg: 47, refDeg: 95, refReps: 2, minShare: 0.5, minDeg: 47.5 })
    const resid = [1, -2, 3, -4, 5, -6, 7, -8, 9, 0]
    const q = counterQuality({ quality: { dts: Array(10).fill(0.04), resid } } as Any)
    near(q.fps, 25, 1e-9)
    near(q.noiseDeg, 1.4826 * med(resid.map((x) => Math.abs(x - med(resid)))), 1e-9)
    expect(counterQuality({ quality: { dts: Array(9).fill(0.04), resid: [1] } } as Any)).toEqual({ fps: null, noiseDeg: null })
  })

  test('D-53 Gelenkwinkel im Bild mit Seitenverhältnis, räumlich, Neigung, Ansicht', () => {
    const r = rng(531)
    for (let i = 0; i < 300; i++) {
      const p = () => ({ x: r(), y: r(), z: r() - 0.5 })
      const [a, b, c] = [p(), p(), p()]
      const asp = 0.5 + r()
      // Kosinussatz aus den drei Seitenlängen
      const law = (d3: boolean) => {
        const d = (u: Any, v: Any) => Math.hypot((u.x - v.x) * asp, u.y - v.y, d3 ? (u.z - v.z) * asp : 0)
        const [x, y, z] = [d(a, b), d(c, b), d(a, c)]
        return Math.acos(Math.max(-1, Math.min(1, (x * x + y * y - z * z) / (2 * x * y)))) / D2R
      }
      near(jointAngle(a, b, c, asp), law(false), 1e-5)
      near(jointAngle3d(a, b, c, asp), law(true), 1e-5)
    }
    expect(jointAngle({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 1 })).toBe(180)
    near(inclineAngle({ x: 0, y: 1 }, { x: 1, y: 0.5 }, 0.5), 45)
    near(inclineAngle({ x: 1, y: 1 }, { x: 1, y: 0 }), 90)
    const body = (sw: number) => { const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 })); lm[11] = { x: 0.5 - sw / 2, y: 0.2, visibility: 1 }; lm[12] = { x: 0.5 + sw / 2, y: 0.2, visibility: 1 }; lm[23] = lm[24] = { x: 0.5, y: 0.6, visibility: 1 }; return lm }
    // Rumpf 0,4; Schulterbreite 0,21 → 0,525 vorn; 0,11 → 0,275 seitlich; 0,16 → 0,4 unklar
    expect([0.21, 0.11, 0.16].map((s) => estimateView(body(s)))).toEqual(['front', 'side', 'unclear'])
    expect(estimateView(body(0.21), 0.5)).toBe('side')
    expect(estimateView(null)).toBe('unclear')
  })

  test('D-53 Tempoaussage: Umfang vor Tempo, Grenze gerundet und streng', () => {
    const bands = { pct: { concentricS: 10, eccentricS: 10, totalS: 10, meanVel: 10, peakVel: 10 }, romU: 3, fps: 30, noise: 1.5 }
    const a = (con: number[], roms = con.map(() => 90), firstPhase: Any = 'eccentric') => assessTempo({ rule: { firstPhase }, reps: con.map((c, i) => mkRep(i + 1, { concentricS: c, upS: c, romDeg: roms[i] })), bands } as Any)
    expect(a([1, 1]).verdict).toBe('none')
    // Referenz 1,1 (halbe Spannweite 9,1 % < 10 %): Grenze 20 %; 1,32 = +20 % drin, 1,33 = +21 % darüber
    expect(a([1, 1.2, 1.32]).changes.concentricS).toMatchObject({ ref: 1.1, deltaPct: 20, uPct: 20, dir: 'within' })
    expect(a([1, 1.2, 1.33]).verdict).toBe('concentricLonger')
    expect(a([1, 1, 0.7]).verdict).toBe('faster')
    // Streuen die ersten zwei um 40 %: Grenze max(10, 20) + 10 = 30 %
    expect(a([0.8, 1.2, 1.3]).changes.concentricS).toMatchObject({ uPct: 30, dir: 'within' })
    expect(a([1, 1, 2], [90, 90, 84]).verdict).toBe('concentricLonger') // 6° = Grenze 3 + 3
    expect(a([1, 1, 2], [90, 90, 83]).verdict).toBe('romReduced')
    expect(a([1, 1, 2], [90, 90, 97]).verdict).toBe('romIncreased')
    expect(a([1, 1, 2], undefined, null)).toMatchObject({ basis: 'totalS', verdict: 'slower' })
    expect(assessTempo({ rule: { firstPhase: 'eccentric' }, reps: [1, 2, 3].map((i) => mkRep(i)), bands: null } as Any).verdict).toBe('unknown')
  })
})

// =============================================================================================
test.describe('D-54 Signalkern der Laufanalyse', () => {
  test('D-54 Ausgleichspolynom, Ausgleich ohne Achsenabschnitt, Lage- und Streumaße', () => {
    const r = rng(541)
    const x = Array.from({ length: 30 }, () => r() * 4 - 2)
    const c = gs.polyfit(x, x.map((v) => 3 - 2 * v + 0.5 * v * v), 2)!
    ;[3, -2, 0.5].forEach((v, i) => near(c[i], v, 1e-9))
    expect(gs.polyfit([1, 2], [1, 2], 2)).toBeNull()
    expect(gs.polyfit([1, 1, 1], [1, 2, 3], 1)).toBeNull()
    // verrauschte Gerade gegen die geschlossene Formel
    const y = x.map((v) => 1 + v + r())
    const sl = sum(x.map((v, i) => (v - avg(x)) * (y[i] - avg(y)))) / sum(x.map((v) => (v - avg(x)) ** 2))
    const l = gs.polyfit(x, y, 1)!
    near(l[1], sl, 1e-9)
    near(l[0], avg(y) - sl * avg(x), 1e-9)
    near(gs.lstsqNoIntercept([x], y)![0], sum(x.map((v, i) => v * y[i])) / sum(x.map((v) => v * v)), 1e-9)
    const v = [5, NaN, 1, 4, 2]
    near(gs.median(v), 3)
    near(gs.mean(v), 3)
    near(gs.std(v, 1), sdev([5, 1, 4, 2]))
    near(gs.std(v), sdev([5, 1, 4, 2], 0))
    near(gs.percentile(v, 25), 1.75) // 1, 2, 4, 5: Stelle 0,75
    near(gs.percentile(v, 100), 5)
    for (const f of [gs.median, gs.mean, gs.std]) expect(f([])).toBeNaN()
    expect(gs.std([3], 1)).toBeNaN()
    expect([gs.searchsorted([1, 2, 2, 3], 2), gs.searchsorted([1, 2, 2, 3], 2, 'right'), gs.searchsorted([], 2), gs.searchsorted([1], 9)]).toEqual([1, 3, 0, 1])
  })

  test('D-54 Glättung, Lücken, Ausreißer', () => {
    const r = rng(542)
    let t0 = 0
    const t = Array.from({ length: 80 }, () => (t0 += 0.01 + 0.01 * r()))
    const f = (x: number) => 2 + 3 * x - 4 * x * x
    gs.localPolynomial(t, t.map(f), 0.08).forEach((v, i) => near(v, f(t[i]), 1e-7)) // Parabel bleibt exakt, auch am Rand
    expect([...gs.localPolynomial(t, t.map((_, i) => (i < 3 ? 1 : NaN)), 0.08)].every(Number.isNaN)).toBe(true)
    const g = [0, 1, 2, 3, 4, 5]
    expect([...gs.fillGaps(g, [0, NaN, NaN, 30, NaN, 50], 3)]).toEqual([0, 10, 20, 30, 40, 50])
    expect([...gs.fillGaps(g, [0, NaN, NaN, 30, NaN, NaN], 2.9)]).toEqual([0, NaN, NaN, 30, NaN, NaN])
    const y = g.concat([6, 7, 8, 9, 10, 11, 12]).map((k) => k)
    const spike = y.map((v, i) => (i === 6 ? 60 : v))
    const h = gs.hampel(y, spike, 3)
    expect([...h].map((v) => Number.isNaN(v))).toEqual(y.map((_, i) => i === 6))
    expect([...gs.hampel(y, y, 3)]).toEqual(y)
  })

  test('D-54 Hauptfrequenz, Scheitel, Gipfel, Häufungsstelle, Zwischenwert', () => {
    const r = rng(543)
    for (const f of [0.9, 1.37, 2.83, 5.2]) {
      const t = Array.from({ length: 300 }, (_, i) => i / 60 + 0.004 * r())
      near(gs.mainFrequency(t, t.map((x) => 10 + 2 * x + Math.sin(2 * Math.PI * f * x + 1) + 0.1 * r())), f, 0.01)
    }
    expect(gs.mainFrequency([0, 1, 2], [1, 2, 3])).toBeNaN()
    const [tv, yv] = gs.parabolaVertex([1, 1.3, 2], [1, 1.3, 2].map((x) => 7 - 3 * (x - 1.4) ** 2))
    near(tv, 1.4, 1e-9)
    near(yv, 7, 1e-9)
    expect(gs.parabolaVertex([1, 2, 3], [1, 2, 3])).toEqual([2, 2])
    expect(gs.localMaxima([0, 1, 2, 3, 4, 5, 6], [0, 5, 0, 6, 0, 4, 0], 2)).toEqual([1, 3, 5])
    expect(gs.localMaxima([0, 1, 2, 3, 4, 5, 6], [0, 5, 0, 6, 0, 4, 0], 2.5)).toEqual([3])
    near(gs.mode(Array.from({ length: 400 }, () => 12 + 2 * (r() + r() + r() - 1.5)).concat([40, -40, 90])), 12, 0.4)
    expect(gs.mode([1, 2, 3, 4])).toBe(0)
    near(gs.valueAt([1, 2, 4], [10, 20, 40], 3), 30)
    near(gs.valueAt([1, 2, 4], [10, 20, 40], 4), 40)
    expect([gs.valueAt([1, 2], [1, 2], 0.9), gs.valueAt([1, 2], [1, 2], 2.1), gs.valueAt([1, 2], [NaN, 2], 1.5)]).toEqual([NaN, NaN, NaN])
  })
  test('D-54 Zwischenwert genau auf dem ersten Bild', () => {
    expect(gs.valueAt([1, 2, 4], [10, 20, 40], 1)).toBe(10)
  })
})

// =============================================================================================
test.describe('D-55 Bewegungsmodelle: Signale und Regeln je Übung', () => {
  /** Figur von der Seite, Maße in Bildhöhen; x durch das Seitenverhältnis. Rumpf 0,2 senkrecht. */
  const ASP = 0.5
  const body = (o: Any = {}) => {
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.1, visibility: 0.9 })) as Any[]
    const set = (i: number, x: number, y: number) => (lm[i] = { x: 0.5 + x / ASP, y, visibility: 0.9 })
    const w = o.half ?? 0.01
    for (const [k, s] of [[0, -1], [1, 1]]) {
      set(11 + k, s * w, 0.3); set(13 + k, 0.1 + s * w, 0.3); set(15 + k, 0.1 + s * w, 0.2)
      set(23 + k, s * w, 0.5); set(25 + k, 0.15 + s * w, 0.5); set(27 + k, 0.15 + s * w, 0.7)
      set(29 + k, 0.13 + s * w, 0.72); set(31 + k, 0.23 + s * w, 0.72)
    }
    set(0, 0.02, 0.2)
    return lm
  }
  test('D-55 Winkel, Längen in Rumpflängen, Lagen und Ansicht', () => {
    const s = frameSignals(body(), 0, ASP)
    near(s.torso, 0.2)
    const v = s.values as Any
    const want = { knee: 90, hip: 90, elbow: 90, shoulder: 90, trunk: 90, kneeHipRatio: 1, kneeDominance: 1, wristHeight: 0.5, wristHeightMax: 0.5, wristHeightMin: 0.5, upperArmLength: 0.5, wristOverNose: 0, wristOverKnee: 1.5, hipOverKnee: 0, shoulderOverAnkle: 2, hipLevel: -0.5, shoulderLevel: -0.3, wristLevel: -0.2, lowFootLevel: -0.7, ankleStride: 0.1 }
    for (const [k, x] of Object.entries(want)) near(v[k], x, 1e-6)
    expect(s.view).toBe('side')
    expect(v.wristSpread).toBeUndefined()
    // Drehung: Fuß 0,5 Rumpflängen, Schultern und Hüfte 0,1
    near(segmentTurnDeg(body(), ASP), Math.atan2(0.1 / 0.2 / 0.5, (0.1 / 0.94 + 0.1 / 0.42) / 2) / D2R, 1e-6)
    const front = frameSignals(body({ half: 0.1 }), 0, ASP)
    near(front.values.wristSpread, 1, 1e-9)
    near(front.values.ankleSpread, 1, 1e-9)
    expect(frameSignals(null, 0)).toEqual({ values: {}, torso: null, view: 'unclear' })
    near(pointsVisibility(body(), ['knee', 'hip']), 0.9)
    expect(pointsVisibility(null, ['knee'])).toBeNull()
  })
  test('D-55 Ansicht aus der Tiefe: Grenzen 25° und 65°', () => {
    const turned = (deg: number) => body().map((p: Any, i: number) => ([11, 12, 23, 24].includes(i) ? { ...p, x: 0.5 + (i % 2 ? -1 : 1) * 0.1 * Math.cos(deg * D2R), z: (i % 2 ? -1 : 1) * 0.1 * Math.sin(deg * D2R) } : p))
    expect([0, 24.9, 25.1, 64.9, 65.1, 90].map((d) => frameView(turned(d), ASP))).toEqual(['front', 'front', 'oblique', 'oblique', 'side', 'side'])
  })

  const req = (o: Any) => ({ id: 'bodyRises', signal: 'knee', take: 'max', op: 'atLeast', value: 100, basis: 'parameter', why: '', ...o })
  const model = (requires: Any[], o: Any = {}) => ({ id: 'x', laterality: 'bilateral', requires, sequence: [], suitability: 'suitable', stage: 3, limits: [], oblique: { assessable: false, why: '' }, ...o }) as Any
  const feed = (m: Any, frames: Any[], vis = 0.9, view = 'side') => frames.slice(1).reduce((a, values, i) => addSample(a, m, { t: 0.1 * (i + 1), signals: { values, torso: 0.2, view }, visibility: vis } as Any, -(i + 1)), openCycle(m, { t: 0, signals: { values: frames[0], torso: 0.2, view }, visibility: vis } as Any))

  test('D-55 Wert je Merkmal: robuste Extreme ab acht Bildern, Lagen in Rumpflängen', () => {
    const m = model([req({})])
    const seven = feed(m, [100, 110, 120, 170, 130, 120, 110].map((knee) => ({ knee })))
    expect([takeValue(seven, req({ take: 'max' })), takeValue(seven, req({ take: 'span' })), takeValue(seven, req({ take: 'end' })), takeValue(seven, req({ take: 'start' }))]).toEqual([170, 70, 110, 100])
    const eight = feed(m, [100, 110, 120, 170, 130, 120, 110, 105].map((knee) => ({ knee })))
    expect([takeValue(eight, req({ take: 'max' })), takeValue(eight, req({ take: 'min' })), takeValue(eight, req({ take: 'rise' })), takeValue(eight, req({ take: 'drop' }))]).toEqual([130, 105, 30, -5])
    const level = feed(m, [-0.5, -0.55, -0.7, -0.6].map((hipLevel, i) => ({ hipLevel, knee: [170, 120, 90, 110][i] })))
    near(takeValue(level, req({ signal: 'hipLevel', take: 'drop' })), 1) // 0,2 Bildhöhen = 1 Rumpflänge
    // Umkehrpunkt: letztes Bild (turnKey fällt), Knie dort 110: Beugung 60°, Bezug 1 − cos 30°
    near(takeValue(level, req({ signal: 'hipLevel', take: 'dropPerKnee' })), 1 / (1 - Math.cos(30 * D2R)), 1e-9)
    expect(takeValue(level, req({ signal: 'elbow' }))).toBeNull()
  })

  test('D-55 Urteil: Reihenfolge der Gründe, knapp verfehlt, Erfüllungsgrad, nachträgliches Merkmal', () => {
    const m = model([req({}), req({ id: 'lying', signal: 'trunk', take: 'max', op: 'atMost', value: 30 })])
    const F = (knee: number, trunk: number | null = 20) => Array.from({ length: 5 }, () => (trunk == null ? { knee } : { knee, trunk }))
    const j = (fr: Any[], vis = 0.9, view = 'side') => { const a = assessCycle(m, feed(m, fr, vis, view), 'side'); return [a.verdict, a.reason, a.fulfilment] }
    expect(j(F(120))).toEqual(['counted', null, 1])
    expect(j(F(100, 30))).toEqual(['counted', null, 1]) // Grenzen gehören dazu
    expect(j(F(90))).toEqual(['rejected', 'bodyRises', 0.5])
    expect(j(F(120).slice(0, 3))).toEqual(['unassessable', 'fewFrames', 1])
    expect(j(F(120), 0.9, 'front')).toEqual(['unassessable', 'view', 1])
    expect(j(F(120), 0.9, 'oblique')[0]).toBe('counted')
    expect(j(F(120), 0.5)).toEqual(['unassessable', 'lowVisibility', 1])
    expect(j(F(120, null))).toEqual(['unassessable', 'occluded', 1])
    // 5° verfehlt bei unsicheren Punkten: nicht bewertbar; 5,1° oder sichere Punkte: abgelehnt
    expect(j(F(95), 0.7)[0]).toBe('unassessable')
    expect(j(F(94.9), 0.7)[0]).toBe('rejected')
    expect(j(F(95), 0.75)[0]).toBe('rejected')
    near(uncertainBand({ signal: 'knee', value: 160 } as Any), 8)
    near(uncertainBand({ signal: 'wristHeight', value: 0.4 } as Any), 0.05)
    const after = model([req({ take: 'afterMax', value: 150 })])
    const a = assessCycle(after, feed(after, F(120)), 'side')
    expect(resolveAfter(after, a, { knee: 149 }, false)).toBeNull()
    expect(resolveAfter(after, a, { knee: 150 }, false)).toMatchObject({ verdict: 'counted', fulfilment: 1 })
    expect(resolveAfter(after, a, { knee: 149 }, true)).toMatchObject({ verdict: 'rejected', reason: 'bodyRises', fulfilment: 0 })
    expect(resolveAfter(after, a, {}, true)).toMatchObject({ verdict: 'unassessable', reason: 'occluded' })
  })
})

// =============================================================================================
test.describe('D-61 Technikfeedback', () => {
  test('D-61 Umfang und Tempo gegen den Satzbeginn', () => {
    const o = observeRom([80, 88, 78, 70, 120].map((romDeg, i) => mkRep(i + 1, { romDeg, q: i === 4 ? 0.5 : 0.9 })), 1.5)
    // Bezug 84 ± max(3; 4); je Wiederholung 3: Grenze 7, unsicher bis 14
    expect(o.reference).toEqual({ reps: [1, 2], value: 84, u: 4 })
    expect(o.obs.map((x) => [x.delta, x.u, x.beyondError, x.uncertain])).toEqual([[-6, 7, false, false], [-14, 7, true, true]])
    expect(observeRom([mkRep(1), mkRep(2, { romDeg: 91 }), mkRep(3)], 0).uRep).toBe(1) // Rundung als Untergrenze
    expect(observeRom([mkRep(1), mkRep(2), mkRep(3)], null)).toEqual({ reference: null, uRep: null, obs: [] })
    const t = observeTempo([90, 100, 85, 80, 60].map((speed, i) => mkRep(i + 1, { speed, timed: i !== 3 })), { percent: 40, bandPct: 15, withinNoise: false })
    expect(t.best).toBe(100)
    expect(t.obs.map((x) => [x.reps[0], x.delta, x.beyondError, x.uncertain])).toEqual([[3, -15, false, false], [5, -40, true, false]])
    expect(observeTempo([mkRep(1), mkRep(2), mkRep(3)], { percent: 0, bandPct: null, withinNoise: true }).obs).toEqual([])
  })

  test('D-61 Merkmale, Seiten, Belastung, Verlustzeile, Zusammenfassung', () => {
    const f = (value: number, u: number, side?: string, quality = 0.9, id = 'k') => ({ id, value, u, quality, side, unit: 'deg' })
    const obs = observeFeatures([f(100, 2), f(108, 4), f(94, 3), f(90, 3, undefined, 0.5)].map((x, i) => ({ rep: i + 1, features: [x] })) as Any, { k: 'rom' })
    // Bezug 104 ± max(3; 4) = 4, dazu 3: −10 über 7
    expect(obs.map((x) => [x.delta, x.u, x.beyondError])).toEqual([[-10, 7, true]])
    const s = observeSides([{ rep: 1, features: [f(100, 2, 'L'), f(106, 3, 'R')] }, { rep: 2, features: [f(100, 2, 'L'), f(105, 3, 'R')] }, { rep: 3, features: [f(100, 2, 'L')] }] as Any)
    expect(s.map((x) => [x.rep, x.delta, x.u, x.beyondError])).toEqual([[1, 6, 5, true], [2, 5, 5, false]])
    expect([setStrain({ ruleId: 'push_up' }), setStrain({ ruleId: 'push_up', weightKg: 0 }), setStrain({ ruleId: 'push_up', weightKg: 5 }), setStrain({ ruleId: 'lat_pulldown', weightKg: 90 }), setStrain({ ruleId: 'unbekannt' }), setStrain({ ruleId: 'crunch', heavy: true })]).toEqual(['normal', 'normal', 'heavy', 'normal', 'heavy', 'heavy'])
    const L = (percent: number, bandPct: number | null, withinNoise = false) => ({ percent, bandPct, withinNoise })
    expect([lossLine(1, L(30, 5)), lossLine(3, null), lossLine(3, L(30, null)), lossLine(3, L(4, 5, true)), lossLine(3, L(30, 5)), lossLine(3, L(-25, 5))]).toEqual([
      { key: 'lossNone' }, { key: 'lossUnknown' }, { key: 'lossUnknown' }, { key: 'lossNoise', band: 5 }, { key: 'loss', percent: 30, band: 5 }, { key: 'gain', percent: 25, band: 5 },
    ])
    const reps = [80, 100, 87].map((speed, i) => mkRep(i + 1, { speed, phase1S: 1.23, upS: 0.8 }))
    const skipped = [{ assessment: { verdict: 'rejected', reason: 'landing' } }, { assessment: { verdict: 'rejected', reason: null } }, { assessment: { verdict: 'unassessable', reason: 'view' } }] as Any
    const sum0 = summarizeSet({ ruleId: 'x', unit: 'deg', reps, skipped, velocityLoss: null, hints: [], detection: { rom: observeRom(reps, 1), tempo: observeTempo(reps, L(13, 10)), history: null, issues: [] } as Any })
    expect(sum0.rows.map((r) => [r.durationS, r.tempoPct, r.tempoVsStart, r.reference])).toEqual([[2, 80, null, true], [2, 100, null, true], [2, 87, 'slower', false]])
    expect(sum0.notCounted).toEqual({ total: 2, unassessable: { view: 1 }, rejected: 1, rejectedBy: { sequence: 1 } })
  })

  test('D-61 Vergleich mit früheren Sätzen', () => {
    const past = (date: string, rom: number, n = 3) => ({ date, ruleId: 'r', unit: 'deg', reps: Array.from({ length: n }, () => ({ durationS: 2, rom, speed: 90 })) }) as Any
    const cur = { ruleId: 'r', unit: 'deg' as const, date: '2026-02-01', reps: [1, 2, 3].map((i) => mkRep(i, { romDeg: 110 })) }
    const rom = (p: Any[], c: Any = cur) => compareWithHistory(c, p).lines.find((l) => l.metric === 'rom')!
    expect(rom([])).toMatchObject({ verdict: 'first', current: 110, previous: null, n: 3, missing: 4 })
    expect(rom([past('2026-01-01', 90)])).toMatchObject({ verdict: 'unknown_error', missing: 3, changePercent: 22.2 })
    const h = [90, 91, 89, 90].map((v, i) => past(`2026-01-0${i + 1}`, v))
    expect(rom([...h, past('2026-03-01', 500), past('2026-01-20', 300, 2)])).toMatchObject({ verdict: 'higher', previous: 90, previousDate: '2026-01-04' })
    expect(rom(h, { ...cur, reps: [1, 2].map((i) => mkRep(i)) }).verdict).toBe('notEnough')
    expect(rom(h, { ...cur, reps: [1, 2, 3].map((i) => mkRep(i, { romDeg: 90 })) }).verdict).toBe('within_noise')
  })

  test('D-61 Planung der Hinweise: Reihenfolge, Abstand 8 s, höchstens zwei im Satz', () => {
    const settings = { visual: true, audio: true, voice: true, haptic: true } as Any
    const x = (o: Any = {}) => ({ t: 100, moment: 'inSet', strain: 'normal', mode: 'preview', settings, ...o }) as Any
    const obs = (id: string, o: Any = {}) => ({ id, confirmations: 3, quality: 0.9, beyondError: true, uncertain: false, points: [], params: {}, ...o }) as HintCandidate
    const probe = planHints(startPlan(), [obs('obs.tempoSlower'), obs('gibtsNicht')], x())
    expect(probe.held).toContainEqual({ id: 'gibtsNicht', reason: 'unknown' })
    // Kennungen aus dem Katalog der App, die Entscheidung aus der beschriebenen Reihenfolge
    const all = HINT_CATALOG as Any[]
    const o1 = all.find((h) => h.group === 'obs.tempo')
    const o2 = all.find((h) => h.group === 'obs.rom' && h.moments.includes('inSet'))
    const o3 = all.find((h) => h.group === 'obs.side')
    const cap = all.find((h) => h.group === 'capture.frames')
    const why = (c: Any[], ctx: Any, st = startPlan()) => { const p = planHints(st, c, ctx); return { emit: p.emit.map((e) => e.id), held: Object.fromEntries(p.held.map((h) => [h.id, h.reason])), state: p.state } }
    expect(why([obs(o1.id, { confirmations: 1 })], x()).held).toEqual({ [o1.id]: 'unconfirmed' })
    expect(why([obs(o1.id, { quality: 0.59 })], x()).held).toEqual({ [o1.id]: 'quality' })
    expect(why([obs(o1.id, { beyondError: false })], x()).held).toEqual({ [o1.id]: 'withinError' })
    expect(why([obs(o1.id)], x({ strain: 'heavy' })).held).toEqual({ [o1.id]: 'heavy' })
    expect(why([obs(o1.id), obs(cap.id)], x())).toMatchObject({ emit: [cap.id], held: { [o1.id]: 'captureFirst' } })
    const a = why([obs(o3.id), obs(o1.id), obs(o2.id)], x())
    expect(a).toMatchObject({ emit: [o1.id], held: { [o2.id]: 'gap', [o3.id]: 'gap' } }) // Priorität 40 vor 38 vor 35
    expect(why([obs(o2.id)], x({ t: 107.9 }), a.state).held).toEqual({ [o2.id]: 'gap' })
    const b = why([obs(o2.id)], x({ t: 108 }), a.state)
    expect(b.emit).toEqual([o2.id])
    expect(why([obs(o3.id)], x({ t: 200 }), b.state).held).toEqual({ [o3.id]: 'limit' })
    expect(why([obs(o1.id)], x({ t: 1e6 }), b.state).held).toEqual({ [o1.id]: 'cooldown' })
    expect(why([obs(o3.id), obs(o1.id), obs(o2.id)], x({ moment: 'afterSet' }), b.state).emit).toEqual([o1.id, o2.id, o3.id])
  })
})

// =============================================================================================
test.describe('D-74 Biomechanik am Körper', () => {
  const N = Object.entries({ shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27, heel: 29, footIndex: 31 })
  type XY = [number, number]
  /** Punkte je Name und Seite (Bildhöhen); x wird durch das Seitenverhältnis geteilt. */
  const frame = (t: number, L: Record<string, XY>, R: Record<string, XY> = L, asp = 0.5, view: Any = 'side') => {
    const lm = Array.from({ length: 33 }, () => ({ x: NaN, y: NaN, visibility: 0 })) as Any[]
    for (const [k, i] of N) for (const [s, src] of [[0, L], [1, R]] as const) if (src[k]) lm[i + s] = { x: src[k][0] / asp, y: src[k][1], visibility: s ? 0.8 : 0.9 }
    return bf.sampleFrame(t, lm, view, asp)!
  }
  const S: Record<string, XY> = { shoulder: [0.3, 0.3], elbow: [0.4, 0.35], wrist: [0.45, 0.2], hip: [0.25, 0.5], knee: [0.4, 0.55], ankle: [0.35, 0.75], heel: [0.32, 0.77], footIndex: [0.42, 0.78] }
  /** Winkel der Strecke a→b aus atan2. */
  const dirOf = (p: XY, q: XY) => Math.atan2(q[1] - p[1], q[0] - p[0]) / D2R
  const between = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d }
  const ang = (a: XY, b: XY, c: XY) => between(dirOf(b, a), dirOf(b, c))
  const ctx = (frames: Any[], o: Any = {}) => ({ rule: 'r', count: 'knee', direction: 'flex', rep: { startT: 0, turnT: 0.5, endT: 1 }, frames, dt: 0.05, view: 'side', yawSide: 0, yawFront: 0, scale: 0.2, cal: null, ...o }) as Any
  const still = (L = S, R = L, view: Any = 'side') => Array.from({ length: 21 }, (_, i) => frame(i * 0.05, L, R, 0.5, view))
  const one = (r: Any) => r[0] as Any

  test('D-74 Gelenkwinkel, Neigungen, Lagen: ruhende Figur gegen eigene Winkelrechnung', () => {
    const c = ctx(still())
    near(one(bc.jointExtreme(c, 'knee', 'max', 'sagittal')).value, 180 - ang(S.hip, S.knee, S.ankle), 1e-6)
    near(one(bc.jointExtreme(c, 'hip', 'max', 'sagittal')).value, 180 - ang(S.shoulder, S.hip, S.knee), 1e-6)
    near(one(bc.jointExtreme(c, 'elbow', 'min', 'sagittal')).value, 180 - ang(S.shoulder, S.elbow, S.wrist), 1e-6)
    near(one(bc.jointExtreme(c, 'shoulder', 'max', 'sagittal')).value, ang(S.hip, S.shoulder, S.elbow), 1e-6)
    expect(one(bc.jointExtreme(c, 'knee', 'max', 'sagittal'))).toMatchObject({ side: 'L', quality: 0.9, uView: 0 })
    near(one(bc.inclExtreme(c, 'trunk', 'max')).value, Math.atan2(0.05, 0.2) / D2R, 1e-6)
    near(one(bc.inclExtreme(c, 'shank', 'max')).value, Math.atan2(0.05, 0.2) / D2R, 1e-6)
    near(one(bc.depth(c)).value, -0.25, 1e-9) // Hüfte 0,05 über dem Knie, Rumpf 0,2
    near(one(bc.wristOverShoulderMax(c)).value, 0.5, 1e-9)
    // Hand 0,45, Fußmitte 0,37; Maßstab Schulter–Hüfte derselben Seite
    near(one(bc.handFootMax(c)).value, 0.08 / Math.hypot(0.05, 0.2), 1e-6)
    near(one(bc.jointRange(c, 'knee', 'sagittal')).value, 0, 1e-9)
    near(one(bc.heelRise(c)).value, 0, 1e-9)
    // Körperlinie: Abweichung der Hüfte von Schulter–Knöchel, Vorzeichen: unter der Linie positiv
    const plank: Record<string, XY> = { shoulder: [0.1, 0.5], hip: [0.3, 0.56], ankle: [0.6, 0.5] }
    near(one(bc.bodyLine(ctx(still(plank)))).value, 180 - ang(plank.shoulder, plank.hip, plank.ankle), 1e-6)
    near(one(bc.bodyLine(ctx(still({ ...plank, hip: [0.3, 0.44] })))).value, -(180 - ang(plank.shoulder, plank.hip, plank.ankle)), 1e-6)
    expect(bc.depth(ctx(still(), { scale: null }))).toBe('other')
  })

  test('D-74 Bewegung: waagerechter Weg, Fersenhub, Ansichtsanteil 1/cos', () => {
    const move = Array.from({ length: 41 }, (_, i) => { const u = i < 10 ? 0 : i > 30 ? 1 : (1 - Math.cos((Math.PI * (i - 10)) / 20)) / 2; return frame(i * 0.05, { ...S, wrist: [0.45 + 0.1 * u, 0.2], heel: [0.32, 0.77 - 0.03 * u] }) })
    const p = one(bc.horizontalPath(ctx(move, { yawSide: 20 }), 'wrist'))
    // Die Werte werden vor dem Ablesen geglättet; an der Rampe bleiben dadurch höchstens 0,5 % Rest.
    near(p.value, 0.5, 0.0025)
    near(p.uView, p.value * (1 / Math.cos(20 * D2R) - 1), 1e-9)
    near(one(bc.heelRise(ctx(move))).value, 0.15, 0.0008)
  })

  test('D-74 Frontansicht: Knie zur Mitte, Querlinie, Hüftlage, Verhältnis, Sichtbarkeit', () => {
    const L: Record<string, XY> = { shoulder: [0.4, 0.2], hip: [0.36, 0.5], knee: [0.38, 0.7], ankle: [0.36, 0.9] }
    const R: Record<string, XY> = { shoulder: [0.2, 0.22], hip: [0.24, 0.5], knee: [0.26, 0.7], ankle: [0.24, 0.9] }
    const f = frame(0, L, R, 0.5, null)
    // Beide Knie 0,02 nach rechts im Bild: links nach außen (−), rechts zur Mitte (+)
    const dev = 180 - ang([0, 0], [0.02, 0.2], [0, 0.4])
    near(bf.kneeFppa(f, 'L'), -dev, 1e-6)
    near(bf.kneeFppa(f, 'R'), dev, 1e-6)
    near(bf.lineTilt(f, 'shoulder'), Math.atan2(-0.02, 0.2) / D2R, 1e-6) // rechte Schulter tiefer
    near(bf.hipLateral(f, 0.3), 0, 1e-9)
    near(bf.hipLateral(frame(0, { ...L, hip: [0.39, 0.5] }, { ...R, hip: [0.27, 0.5] }), 0.3), -0.1, 1e-6) // 0,03 nach links
    near(f.trunk, 0.29, 1e-9)
    near(f.ratio, Math.hypot(0.2, 0.02) / 0.29, 1e-6)
    expect(f.view).toBe('front')
    expect(bf.sampleFrame(NaN, [], null)).toBeNull()
    expect(bc.pointsQuality([], ['hip'], ['L'])).toBe(0)
    // eine von 21 Aufnahmen ohne Knie: 20/21 · (20·0,9·3 + 2·0,9)/63
    const fr = still()
    fr[3] = frame(0.15, { ...S, knee: undefined as Any })
    near(bc.pointsQuality(fr, ['hip', 'knee', 'ankle'], ['L']), Math.round(((20 / 21) * (62 * 0.9)) / 63 * 100) / 100, 1e-9)
  })
})

// =============================================================================================
test.describe('D-75 Aufnahme und Gerät', () => {
  test('D-75 Prüfsignal: Wurfparabel, Bildzeiten, wiedergefundene Verschiebung und Verstärkung', () => {
    // Höhe g·T²/8 bei 0,5 s Flug: 9,80665·0,25/8 = 0,30646 m
    near(jumpHeightM(0.8 + 0.25), (9.80665 * 0.25) / 8, 1e-12)
    near(jumpHeightM(0.9), 9.80665 * 0.25 * 0.1 - (9.80665 * 0.01) / 2, 1e-12)
    expect([jumpHeightM(0.8), jumpHeightM(1.3), jumpHeightM(-5), jumpHeightM(99)]).toEqual([0, 0, 0, 0])
    const p = probeFrames({ id: 'x', fps: 240, slowFactor: 8 })
    expect(p.real).toHaveLength(457) // 1,9 s · 240 + 1
    near(p.fileMs[240], 8000, 1e-9)
    const real = probeFrames({ id: 'x', fps: 60, slowFactor: 1 }).real
    const lag = (d: number, g: number) => real.map((t) => 0.7 - g * 0.4 * jumpHeightM(t - d))
    const r = analyzeLag({ real, scale: 0.4, video: lag(0.05, 0.9), image: lag(0, 1).map((v, i) => (i % 10 ? v : null)) })
    near(r.video.takeoff!.shiftMs, 50, 0.5)
    near(r.video.landing!.shiftMs, 50, 0.5)
    near(r.video.takeoff!.gain, 0.9, 0.002)
    expect(r.image.takeoff!.shiftMs).toBe(0)
    near(r.image.found, Math.round((1 - Math.ceil(real.length / 10) / real.length) * 1000) / 1000)
    expect(r.image.restSpread).toBe(0)
    expect(fitShift([], [], () => 0, 0, 1, 1)).toBeNull()
  })

  test('D-75 Rauschen aus Bilddifferenzen, Welt in mm, Glättungsverhältnis', () => {
    const r = rng(751)
    const pt = (s: number, o = 0) => ({ x: 0.5 + s * (r() - 0.5) + o, y: 0.5 + s * (r() - 0.5), z: 0, visibility: 0.9 })
    const frames = Array.from({ length: 60 }, (_, i) => ({ t: i * 40, aspect: 0.5, video: Array.from({ length: 33 }, () => pt(0.01, 0.001 * i)), image: Array.from({ length: 33 }, () => pt(0.02)), world: Array.from({ length: 33 }, () => pt(0.01)) }))
    const n = summarizeNoise(frames)
    const dn = (v: number[]) => sdev(v.slice(1).map((x, i) => x - v[i])) / Math.SQRT2
    near(n.points[7].x, dn(frames.map((f) => f.video[7].x * 0.5)), 1e-12)
    near(n.points[7].wy, 1000 * dn(frames.map((f) => f.world[7].y)), 1e-9)
    const core = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
    const m = (k: 'video' | 'image') => med(core.map((i) => (dn(frames.map((f) => f[k][i].x * 0.5)) + dn(frames.map((f) => f[k][i].y))) / 2))
    near(n.smoothingRatio, m('video') / m('image'), 1e-9)
    near(n.durationS, 2.36, 1e-9)
    expect(summarizeNoise(frames.slice(0, 10)).points[0].x).toBeNull() // 9 Differenzen
    expect(summarizeNoise([])).toMatchObject({ frames: 0, poseShare: null, smoothingRatio: null })
  })

  test('D-75 Helligkeit, Körperkasten, Ausschnitt, Schieflage, Neigung', () => {
    const img = [...[0, 30, 60, 255], ...[255, 255, 255, 255], ...[240, 250, 245, 255], ...[10, 10, 10, 255]]
    const l = lumaStats(img, 2, 2, { x0: 0, y0: 0, x1: 0.5, y1: 1 })
    expect(l).toEqual({ mean: (30 + 255 + 245 + 10) / 4, brightShare: 0.5, person: 137.5, background: 132.5 })
    expect(lumaStats([], 0, 0)).toEqual({ mean: 0, brightShare: 0, person: null, background: null })
    const lm = (top: number, bottom: number, roll = 0) => {
      const c = Math.cos(roll * D2R), s = Math.sin(roll * D2R)
      const at = (x: number, y: number) => ({ x: 0.5 + (x * c - y * s) / 0.5, y: 0.5 + x * s + y * c, visibility: 1 })
      const p = Array.from({ length: 33 }, () => at(0, 0))
      p[11] = at(0.08, -0.12); p[12] = at(-0.08, -0.12); p[23] = at(0.04, 0.08); p[24] = at(-0.04, 0.08)
      if (!roll) { for (const i of [0, 2, 5, 7, 8]) p[i] = { x: 0.5, y: top, visibility: 1 }; for (const i of [27, 28, 29, 30, 31, 32]) p[i] = { x: 0.5, y: bottom, visibility: 1 } }
      return p
    }
    const b = personBox(lm(0.2, 0.8))!
    near(b.x0, 0.34 - 0.15 * 0.32, 1e-9)
    near(b.y0, 0.2 - 0.06, 1e-9)
    near(b.y1, 0.86, 1e-9)
    expect(personBox(null)).toBeNull()
    expect([framing(lm(0.2, 0.8))!.distance, framing(lm(0.4, 0.74))!.distance, framing(lm(0.03, 0.96))!.distance, framing(lm(0.01, 0.8))!.cutTop]).toEqual(['ok', 'far', 'near', true])
    for (const d of [0, 7, -12, 30]) near(rollDeg(lm(0.2, 0.8, d), 0.5), d, 1e-6)
    expect(rollDeg(lm(0.2, 0.8, 50), 0.5)).toBeNull()
    const world = (deg: number) => Array.from({ length: 33 }, (_, i) => (i < 13 ? { x: 0, y: -0.5 * Math.cos(deg * D2R), z: -0.5 * Math.sin(deg * D2R), visibility: 1 } : { x: 0, y: 0, z: 0, visibility: 1 }))
    for (const d of [0, 15, -20]) near(pitchDeg(world(d)), d, 1e-9)
  })

  test('D-75 Takt, Echtzeit und Wahl der Einstellung', () => {
    const run = (proc: number, cam: number, n = 300) => { const g = createRateGate(); let ok = 0; for (let i = 0; i < n; i++) if (g.offer(i * cam)) { ok++; g.report(proc) } return (1000 * ok) / (n * cam) }
    near(run(10, 1000 / 30), 30, 0.2) // Grenze 30
    near(run(10, 1000 / 60), 30, 0.5) // jedes zweite Bild
    near(run(50, 1000 / 30), 15, 0.3) // 50/0,85 = 58,8 ms → jedes zweite Bild
    near(run(500, 1000 / 30), 15, 0.3) // Untergrenze 15
    const B = (o: Any = {}) => ({ id: 'a', model: 'lite', delegate: 'GPU', resolution: 480, width: 1, height: 1, frames: 100, inferenceFps: 30, cameraFps: 30, procMs: { median: 1, p95: 20, max: 1, mean: 1, n: 9 }, loadMs: 1, poseShare: 1, jitter: 0.01, meanVisibility: 0.9, error: null, ...o }) as Any
    const p95 = (v: number) => ({ median: 1, p95: v, max: 1, mean: 1, n: 9 })
    expect([isRealtime(B({ procMs: p95(28.3) })), isRealtime(B({ procMs: p95(28.4) })), isRealtime(B({ cameraFps: 60, procMs: p95(28.3) })), isRealtime(B({ cameraFps: 15, procMs: p95(56) })), isRealtime(B({ frames: 4 }))]).toEqual([true, false, true, true, false])
    expect([clearlyBetter(B({ jitter: 0.008 }), B()), clearlyBetter(B({ jitter: 0.0081 }), B()), clearlyBetter(B({ jitter: 0.005, meanVisibility: 0.87 }), B())]).toEqual([true, false, false])
    expect(chooseConfig([])).toEqual({ model: 'lite', delegate: 'GPU', resolution: 480, reasons: ['noneRealtime'] })
    expect(chooseConfig([B(), B({ delegate: 'CPU', procMs: p95(10) }), B({ model: 'full', delegate: 'CPU', jitter: 0.005 })])).toMatchObject({ model: 'full', delegate: 'CPU', reasons: ['cpuFaster', 'fullBetter'] })
  })

  const jit = (steps: number[]) => { let x = 0; return torsoJitter([0, ...steps].map((s) => { x += s; return Array.from({ length: 33 }, () => ({ x, y: 0.5, visibility: 1 })) }), 0.5) }
  test('D-75 Unruhe der Rumpfpunkte, ungerade Anzahl und zu wenige', () => {
    near(jit([0.01, 0.05, 0.02, 0.04, 0.03]), 0.015, 1e-12)
    expect(jit([0.01, 0.02, 0.03, 0.04])).toBeNull()
  })
  test('D-75 Unruhe der Rumpfpunkte, gerade Anzahl: Median ist das Mittel der beiden mittleren', () => {
    near(jit([0.01, 0.06, 0.02, 0.05, 0.03, 0.04]), 0.0175, 1e-12)
  })

  test('D-75 Energie und Aufzeichnung: Fenster, Akku, Quantile, Verlustzeiten, Bildraten', () => {
    expect(binsFrom([300, 150], [3000, 1800], 10, 15)).toEqual([{ t: 0, frames: 300, fps: 30, procMsMean: 10 }, { t: 10, frames: 150, fps: 30, procMsMean: 12 }])
    expect(binsFrom([300, 9], [3000, 90], 10, 10.4)[1].fps).toBeNull() // Restfenster unter 0,5 s
    expect(binsFrom([], [], 10, 0)).toEqual([])
    const st: Any[] = []
    expect([pushPressure(st, -1, 'fair'), pushPressure(st, 3, 'fair'), pushPressure(st, 4.26, 'serious'), pushPressure(st, 5, 'xx')]).toEqual([true, false, true, false])
    expect(st).toEqual([{ t: 0, state: 'fair' }, { t: 4.3, state: 'serious' }])
    expect([batteryPct({ level: 0.456, charging: null }), batteryPct({ level: 0, charging: null }), batteryPct(null)]).toEqual([46, 0, null])
    expect([isBatteryDefault({ level: 1, charging: true, chargingTime: 0, dischargingTime: Infinity }), isBatteryDefault({ level: 0.9, charging: true, chargingTime: 0, dischargingTime: Infinity })]).toEqual([true, false])
    near(quantile([4, 1, 3, 2], 0.95), 3.85, 1e-12)
    expect([quantile([], 0.5), quantile([7], 2)]).toEqual([null, 7])
    expect(spread([1, 2, 3, 10])).toMatchObject({ median: 2.5, mean: 4, max: 10, n: 4 })
    // 31 Bilder in 2 s Zeit, die Kamera lieferte 60 Abstände: 15 je s erkannt, 30 je s Kamera, Hälfte ausgelassen
    const tel = createTelemetry()
    for (let i = 0; i <= 30; i++) tel.frame({ t: (i * 2000) / 30, procMs: 10 + (i % 2), latencyMs: null, presented: 2 * i, landmarks: null, counting: false } as Any)
    const live = tel.live()
    near(live.inferenceFps, 15, 1e-9)
    near(live.cameraFps, 30, 1e-9)
    near(live.droppedShare, 0.5, 1e-9)
    expect(live.poseShare).toBe(0)
  })
})
