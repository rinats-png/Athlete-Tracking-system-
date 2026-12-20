/**
 * Gelenkwinkel und Bewegungsverlauf über den Schrittzyklus aus einem
 * Seitenvideo (R12.10, docs/r12/laufanalyse.md).
 *
 * WAS HIER GEMESSEN WIRD (Seitenebene, je Doppelschritt eines Beins, vom
 * Aufsatz bis zum nächsten Aufsatz desselben Fußes):
 *   - Kniebeugung: Oberschenkel gegen Unterschenkel (0° = gestreckt), beim
 *     Aufsatz, größte im Stand, größte im Schwung
 *   - Oberschenkel gegen die Senkrechte: größter Winkel vor dem Körper
 *     («Kniehub») und hinter dem Körper («Hüftstreckung»)
 *   - Rumpfneigung: Becken→Schultern gegen die Senkrechte, Mittel
 *   - vertikale Bewegung des Beckens: Spanne der Höhe im Doppelschritt,
 *     relativ zur Beinlänge im Bild (absolut nur mit Maßstab)
 *   - Armschwung: Spanne des Oberarms gegen die Senkrechte; Ellbogenbeugung
 *   - je Prozent des Zyklus die Kurven (Mittel und Streuung) für die Anzeige
 *
 * BEZUG «SENKRECHT»: die Senkrechte zum Boden dieses Schritts (Fußlinie im
 * flachen Stand aus `analyzeGait`, `GaitStep.groundAngle`). Damit fällt eine
 * schief gehaltene Kamera heraus. Auf einem geneigten Laufband oder am Hang
 * ist der Bezug der Boden, nicht das Lot. Ohne flachen Stand: die
 * Bildsenkrechte (`levelSource: 'image'`).
 *
 * WINKEL SIND BILDWINKEL: gemessen in der Bildebene. Sie entsprechen nur bei
 * Seitenansicht (Laufrichtung quer zur Kamera) den Winkeln in der
 * Bewegungsebene; deshalb zeigt die Auswertung sie nur bei Seitenansicht
 * (`gaitProfile.ts`). Keine Wertung, keine Normbereiche (Regel 6).
 *
 * SKELETTMODUL: Die Winkelhilfen unten ({@link segmentAngle},
 * {@link jointFlexion}) rechnen mit den gemeinsamen Hilfen aus
 * `src/domain/skeleton/` (R12.4) und legen nur die Achsen dieser Messung fest.
 *
 * Rein: kein React, kein Netz, kein Speicher.
 */
import { MP, type GaitAnalysis, type GaitPoint, type GaitStep, type Side } from './gait'
import { fillGaps, hampel, localPolynomial, lstsqNoIntercept, mean, median, polyfit, std, valueAt } from './gaitSignals'
import { jointAngle2, signedAngle2, sub2 } from './skeleton'

// ---------------------------------------------------------------------------
// Winkelhilfen: dünne Hüllen um das Skelettmodul (R12.4)
// ---------------------------------------------------------------------------

export interface P2 {
  x: number
  y: number
}

/*
 * Die Rechnung selbst liegt in `src/domain/skeleton` (eine Stelle für
 * Gelenkwinkel, §16). Hier nur die Achsen dieser Messung: Punkte im
 * Bodenrahmen, x nach vorn, y nach OBEN (das Skelettmodul rechnet im Bild
 * mit y nach unten; `signedAngle2` ist nur die Formel atan2(u×v, u·v) und
 * gilt in beiden). Nicht messbar (Strecke der Länge 0) = NaN statt null,
 * damit die Reihen unten Lücken bleiben.
 */
const DOWN: P2 = { x: 0, y: -1 }
const UP: P2 = { x: 0, y: 1 }
const orNaN = (v: number | null): number => (v == null ? NaN : v)

/**
 * Richtung der Strecke a→b gegen die Abwärts-Senkrechte, Grad, in einem
 * Bild mit x nach vorn und y nach oben: 0 = senkrecht nach unten, positiv =
 * nach vorn geneigt. Für Oberschenkel (Hüfte→Knie), Unterschenkel, Oberarm.
 */
export function segmentAngle(a: P2, b: P2): number {
  return orNaN(signedAngle2(DOWN, sub2(b, a)))
}

/** Neigung der Strecke a→b gegen die Aufwärts-Senkrechte (x vorn, y oben), Grad; positiv = nach vorn. Für den Rumpf. */
export function uprightAngle(a: P2, b: P2): number {
  return orNaN(signedAngle2(sub2(b, a), UP))
}

/**
 * Beugung im Gelenk b zwischen proximalem Segment a→b und distalem b→c, Grad:
 * 0 = gestreckt (in einer Linie), positiv = gebeugt in der üblichen Richtung
 * des Knies (Unterschenkel nach hinten). = 180° − Innenwinkel, mit Vorzeichen
 * (gerichteter Winkel vom distalen zum proximalen Segment).
 */
export function jointFlexion(a: P2, b: P2, c: P2): number {
  return orNaN(signedAngle2(sub2(c, b), sub2(b, a)))
}

/** Innenwinkel bei b (0..180°), ohne Vorzeichen — z. B. Ellbogen. */
export function interiorAngle(a: P2, b: P2, c: P2): number {
  return orNaN(jointAngle2(a, b, c))
}

// ---------------------------------------------------------------------------
// Messung
// ---------------------------------------------------------------------------

/** Was aus `analyzeGait` gebraucht wird (in der Prüfung auch aus der Wahrheit gebaut). */
export interface KinematicsInput {
  direction: 1 | -1
  stepTime: number
  legLengthPx: number
  nearSide: Side
  steps: (Pick<GaitStep, 'side' | 'tContact' | 'tToeOff' | 'groundAngle' | 'visibility'> & { tCoarse?: number })[]
}

export const CYCLE_POINTS = 51

export type CycleCurveKey = 'knee' | 'thigh' | 'trunk' | 'arm'

/** Werte eines Doppelschritts (Grad bzw. Anteil der Beinlänge). */
export interface CycleValues {
  side: Side
  t0: number
  t1: number
  /** Abdruck in Prozent des Zyklus (aus `tToeOff`), sonst NaN */
  toeOffPct: number
  kneeContact: number
  kneeStanceMax: number
  kneeSwingMax: number
  /** größter Oberschenkelwinkel vor der Senkrechten */
  thighForwardMax: number
  /** größter Oberschenkelwinkel hinter der Senkrechten (positiv) */
  thighBackMax: number
  trunkMean: number
  /** Spanne der Beckenhöhe / Beinlänge */
  pelvisRangeRel: number
  /** Spanne des Oberarms (gleiche Seite) */
  armRange: number
  elbowMean: number
  /** kleinste Sichtbarkeit der Beinpunkte im Zyklus (Mittel je Bild) */
  visibility: number
  curves: Record<CycleCurveKey, Float64Array>
}

export const CYCLE_METRICS = [
  'kneeContact',
  'kneeStanceMax',
  'kneeSwingMax',
  'thighForwardMax',
  'thighBackMax',
  'trunkMean',
  'pelvisRangeRel',
  'armRange',
  'elbowMean',
] as const
export type CycleMetric = (typeof CYCLE_METRICS)[number]

export interface MetricSummary {
  mean: number
  sd: number
  n: number
}

export interface SideKinematics {
  side: Side
  cycles: CycleValues[]
  summary: Record<CycleMetric, MetricSummary>
  /** Mittel und Streuung je Prozentpunkt */
  curves: Record<CycleCurveKey, { mean: Float64Array; sd: Float64Array; n: Float64Array }>
  toeOffPct: MetricSummary
}

export interface Kinematics {
  /** Bezug der Senkrechten: Boden (Fußlinie) oder Bild */
  levelSource: 'ground' | 'image'
  /** Neigung der Kamera gegen den Boden, Median, Grad (nur mit Bodenbezug) */
  cameraTilt: number
  near: SideKinematics
  far: SideKinematics
}

const SIDES: Side[] = ['L', 'R']
const ELBOW = { L: 13, R: 14 } as const
const WRIST = { L: 15, R: 16 } as const
const USED = [MP.shoulder.L, MP.shoulder.R, MP.hip.L, MP.hip.R, MP.knee.L, MP.knee.R, MP.ankle.L, MP.ankle.R, ELBOW.L, ELBOW.R, WRIST.L, WRIST.R]

/**
 * Spanne einer periodischen Bewegung über einen Doppelschritt: Anpassung mit
 * Grundschwingung und Oberschwingungen 2…K des Doppelschritts plus linearer
 * Drift (kleinste Quadrate), Spanne der angepassten Kurve ohne Drift.
 * Grund: max − min eines verrauschten Signals ist nach oben verzerrt (das
 * Rauschen addiert sich an beiden Enden); die Anpassung mittelt es weg.
 */
export function periodicRange(t: ArrayLike<number>, y: ArrayLike<number>, c0: number, c1: number, K = 4): number {
  const d = c1 - c0
  const tau: number[] = []
  const val: number[] = []
  for (let i = 0; i < t.length; i++) {
    if (t[i] < c0 || t[i] > c1 || !Number.isFinite(y[i])) continue
    tau.push((t[i] - c0) / d)
    val.push(y[i])
  }
  if (tau.length < 2 * K + 4) return NaN
  const cols: number[][] = [tau.map(() => 1), tau.map((x) => x - 0.5)]
  for (let k = 1; k <= K; k++) {
    cols.push(tau.map((x) => Math.cos(2 * Math.PI * k * x)))
    cols.push(tau.map((x) => Math.sin(2 * Math.PI * k * x)))
  }
  const c = lstsqNoIntercept(cols, val)
  if (!c) return NaN
  let lo = Infinity
  let hi = -Infinity
  for (let m = 0; m <= 200; m++) {
    const x = m / 200
    let v = 0
    for (let k = 1; k <= K; k++) v += c[2 * k] * Math.cos(2 * Math.PI * k * x) + c[2 * k + 1] * Math.sin(2 * Math.PI * k * x)
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  return hi - lo
}

/**
 * Wie {@link periodicRange}, aber über alle Doppelschritte gemeinsam: jeder
 * Doppelschritt wird auf 0…1 normiert, bekommt einen eigenen Versatz, die
 * Schwingung (Grund- und Oberschwingungen bis K) ist allen gemeinsam. Das
 * mittelt das Rauschen über die Schritte; für kleine Bewegungen gegen großes
 * Punktrauschen (Becken von vorn), wo die Spanne je Doppelschritt vom
 * Rauschen nach oben verzerrt wird. Ergebnis: Spanne der mittleren Bewegung.
 */
export function pooledPeriodicRange(t: ArrayLike<number>, y: ArrayLike<number>, cycles: [number, number][], K = 2): number {
  const rows: { tau: number; v: number; c: number }[] = []
  cycles.forEach(([c0, c1], ci) => {
    for (let i = 0; i < t.length; i++) {
      if (t[i] < c0 || t[i] > c1 || !Number.isFinite(y[i])) continue
      rows.push({ tau: (t[i] - c0) / (c1 - c0), v: y[i], c: ci })
    }
  })
  if (!cycles.length || rows.length < cycles.length + 2 * K + 4) return NaN
  const cols: number[][] = cycles.map((_, ci) => rows.map((r) => (r.c === ci ? 1 : 0)))
  for (let k = 1; k <= K; k++) {
    cols.push(rows.map((r) => Math.cos(2 * Math.PI * k * r.tau)))
    cols.push(rows.map((r) => Math.sin(2 * Math.PI * k * r.tau)))
  }
  const c = lstsqNoIntercept(cols, rows.map((r) => r.v))
  if (!c) return NaN
  const o = cycles.length
  let lo = Infinity
  let hi = -Infinity
  for (let m = 0; m <= 200; m++) {
    const x = m / 200
    let v = 0
    for (let k = 1; k <= K; k++) v += c[o + 2 * (k - 1)] * Math.cos(2 * Math.PI * k * x) + c[o + 2 * (k - 1) + 1] * Math.sin(2 * Math.PI * k * x)
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  return hi - lo
}

/** Größter innerer Gipfel (Nachbarn kleiner) im Fenster; ein Maximum am Fensterrand zählt nicht. */
function innerPeak(t: Float64Array, y: Float64Array, lo: number, hi: number): number {
  let best = NaN
  for (let i = 1; i < t.length - 1; i++) {
    if (t[i] <= lo || t[i] >= hi) continue
    if (!Number.isFinite(y[i - 1]) || !Number.isFinite(y[i]) || !Number.isFinite(y[i + 1])) continue
    if (y[i] >= y[i - 1] && y[i] > y[i + 1] && !(y[i] <= best)) best = y[i]
  }
  return best
}

const summarize = (v: number[]): MetricSummary => {
  const f = v.filter(Number.isFinite)
  return { mean: f.length ? mean(f) : NaN, sd: f.length >= 2 ? std(f, 1) : NaN, n: f.length }
}

/**
 * Bodenrichtung über die Zeit: eine Gerade durch die Bodenwinkel aller
 * Schritte (Ausreißer über 3 MAD weggelassen). Die Kamera kippt, wenn
 * überhaupt, langsam; Schritt-zu-Schritt-Sprünge sind Rauschen der Fußlinie.
 * Eine Treppe aus Einzelwinkeln würde bei fester Kamera mit dem Weg quer
 * durchs Bild multipliziert (Beckenhöhe!) — die Gerade nicht.
 */
function levelAt(steps: KinematicsInput['steps']): { at: (t: number) => number; source: Kinematics['levelSource']; tilt: number } {
  const g = steps.filter((s) => Number.isFinite(s.tContact) && Number.isFinite(s.groundAngle))
  if (!g.length) return { at: () => 0, source: 'image', tilt: NaN }
  const gs = g.map((x) => x.groundAngle)
  const med = median(gs)
  const mad = 1.4826 * median(gs.map((v) => Math.abs(v - med))) + 1e-6
  const keep = g.filter((x) => Math.abs(x.groundAngle - med) <= 3 * mad)
  const tm = mean(keep.map((x) => x.tContact))
  const c = keep.length >= 4 ? polyfit(keep.map((x) => x.tContact - tm), keep.map((x) => x.groundAngle), 1) : null
  const t0 = Math.min(...keep.map((x) => x.tContact))
  const t1 = Math.max(...keep.map((x) => x.tContact))
  return {
    at: c ? (t) => c[0] + c[1] * (Math.min(Math.max(t, t0), t1) - tm) : () => med,
    source: 'ground',
    tilt: med,
  }
}

/**
 * Misst die Kinematik je Doppelschritt. `t` in Sekunden (Echtzeit, wie für
 * `analyzeGait`), `frames` die Punkte in Bildpixeln, `a` das Ergebnis von
 * `analyzeGait` (oder in der Prüfung die Wahrheit).
 */
export function gaitKinematics(tIn: ArrayLike<number>, frames: GaitPoint[][], a: KinematicsInput, minVisibility = 0.3): Kinematics {
  const N = Math.min(tIn.length, frames.length)
  const t = Float64Array.from({ length: N }, (_, i) => tIn[i])
  const T = a.stepTime
  const level = levelAt(a.steps)
  // normiert (x vorn, y oben), Boden waagerecht gedreht; Ausreißer und kurze Lücken wie in der Messkette
  const X: Float64Array[] = []
  const Y: Float64Array[] = []
  const VIS: Float64Array[] = []
  for (let j = 0; j < 33; j++) {
    X.push(new Float64Array(N).fill(NaN))
    Y.push(new Float64Array(N).fill(NaN))
    VIS.push(new Float64Array(N).fill(0))
  }
  for (let i = 0; i < N; i++) {
    const g = (level.at(t[i]) * Math.PI) / 180
    const c = Math.cos(g)
    const s = Math.sin(g)
    for (const j of USED) {
      const p = frames[i][j]
      if (!p) continue
      VIS[j][i] = p.v
      if (p.v < minVisibility) continue
      const x = a.direction * p.x
      const y = -p.y
      X[j][i] = x * c + y * s
      Y[j][i] = -x * s + y * c
    }
  }
  for (const j of USED) {
    X[j] = fillGaps(t, hampel(t, X[j], 0.25 * T), 0.25 * T)
    Y[j] = fillGaps(t, hampel(t, Y[j], 0.25 * T), 0.25 * T)
  }
  const pt = (j: number, i: number): P2 => ({ x: X[j][i], y: Y[j][i] })
  const mid = (j1: number, j2: number, i: number): P2 => ({ x: 0.5 * (X[j1][i] + X[j2][i]), y: 0.5 * (Y[j1][i] + Y[j2][i]) })
  const smooth = (y: Float64Array) => localPolynomial(t, y, 0.06 * T)
  const series = (f: (i: number) => number) => smooth(Float64Array.from({ length: N }, (_, i) => f(i)))

  const trunk = series((i) => uprightAngle(mid(MP.hip.L, MP.hip.R, i), mid(MP.shoulder.L, MP.shoulder.R, i)))
  // Beckenhöhe ungeglättet: die Spanne kommt aus der periodischen Anpassung
  const pelvisY = Float64Array.from({ length: N }, (_, i) => mid(MP.hip.L, MP.hip.R, i).y)

  const side = (s: Side): SideKinematics => {
    const thigh = series((i) => segmentAngle(pt(MP.hip[s], i), pt(MP.knee[s], i)))
    const knee = series((i) => jointFlexion(pt(MP.hip[s], i), pt(MP.knee[s], i), pt(MP.ankle[s], i)))
    const armRaw = Float64Array.from({ length: N }, (_, i) => segmentAngle(pt(MP.shoulder[s], i), pt(ELBOW[s], i)))
    const arm = smooth(armRaw)
    const elbow = series((i) => 180 - interiorAngle(pt(MP.shoulder[s], i), pt(ELBOW[s], i), pt(WRIST[s], i)))
    const legVis = Float64Array.from({ length: N }, (_, i) => Math.min(VIS[MP.hip[s]][i], VIS[MP.knee[s]][i], VIS[MP.ankle[s]][i]))
    const own = a.steps.filter((x) => x.side === s && Number.isFinite(x.tContact)).sort((p, q) => p.tContact - q.tContact)
    const cycles: CycleValues[] = []
    for (let k = 0; k + 1 < own.length; k++) {
      const c0 = own[k].tContact
      const c1 = own[k + 1].tContact
      const d = c1 - c0
      // ein ausgelassener oder doppelter Aufsatz: kein Zyklus
      if (!(d > 1.5 * T && d < 2.5 * T)) continue
      const tau = Array.from({ length: CYCLE_POINTS }, (_, m) => c0 + (d * m) / (CYCLE_POINTS - 1))
      const sample = (y: Float64Array) => Float64Array.from(tau, (tq) => valueAt(t, y, tq))
      const curves = { knee: sample(knee), thigh: sample(thigh), trunk: sample(trunk), arm: sample(arm) }
      const okShare = (y: Float64Array) => y.filter(Number.isFinite).length / y.length
      if (okShare(curves.knee) < 0.9 || okShare(curves.thigh) < 0.9) continue
      const to = own[k].tToeOff
      const toeOk = Number.isFinite(to) && to > c0 && to < c1
      const inWin = (y: Float64Array, lo: number, hi: number) => {
        const out: number[] = []
        for (let i = 0; i < N; i++) if (t[i] >= lo && t[i] <= hi && Number.isFinite(y[i])) out.push(y[i])
        return out
      }
      const maxIn = (y: Float64Array, lo: number, hi: number) => {
        const w = inWin(y, lo, hi)
        return w.length ? Math.max(...w) : NaN
      }
      // Beckenhöhe: Spanne der periodischen Anpassung; die lineare Drift
      // (Kamera, die mitgeht oder sinkt) fällt dabei heraus
      const pelvisRange = periodicRange(t, pelvisY, c0, c1, 2) / a.legLengthPx
      const vis = inWin(legVis, c0, c1)
      cycles.push({
        side: s,
        t0: c0,
        t1: c1,
        toeOffPct: toeOk ? (100 * (to - c0)) / d : NaN,
        kneeContact: valueAt(t, knee, c0),
        kneeStanceMax: toeOk ? innerPeak(t, knee, c0, to) : NaN,
        kneeSwingMax: maxIn(knee, c0, c1),
        thighForwardMax: maxIn(thigh, c0, c1),
        thighBackMax: -Math.min(...inWin(thigh, c0, c1)),
        trunkMean: mean(inWin(trunk, c0, c1)),
        pelvisRangeRel: pelvisRange,
        armRange: periodicRange(t, armRaw, c0, c1, 3),
        elbowMean: mean(inWin(elbow, c0, c1)),
        visibility: vis.length ? mean(vis) : 0,
        curves,
      })
    }
    const summary = Object.fromEntries(CYCLE_METRICS.map((m) => [m, summarize(cycles.map((c) => c[m]))])) as Record<CycleMetric, MetricSummary>
    const curves = Object.fromEntries(
      (['knee', 'thigh', 'trunk', 'arm'] as CycleCurveKey[]).map((key) => {
        const m = new Float64Array(CYCLE_POINTS)
        const sd = new Float64Array(CYCLE_POINTS)
        const n = new Float64Array(CYCLE_POINTS)
        for (let q = 0; q < CYCLE_POINTS; q++) {
          const v = cycles.map((c) => c.curves[key][q]).filter(Number.isFinite)
          n[q] = v.length
          m[q] = v.length ? mean(v) : NaN
          sd[q] = v.length >= 2 ? std(v, 1) : NaN
        }
        return [key, { mean: m, sd, n }]
      }),
    ) as SideKinematics['curves']
    return { side: s, cycles, summary, curves, toeOffPct: summarize(cycles.map((c) => c.toeOffPct)) }
  }

  const bySide = Object.fromEntries(SIDES.map((s) => [s, side(s)])) as Record<Side, SideKinematics>
  const far: Side = a.nearSide === 'L' ? 'R' : 'L'
  return { levelSource: level.source, cameraTilt: level.tilt, near: bySide[a.nearSide], far: bySide[far] }
}

/** Eingabe für `gaitKinematics` aus dem Ergebnis von `analyzeGait`. */
export function kinematicsInput(a: GaitAnalysis): KinematicsInput {
  return { direction: a.direction, stepTime: a.stepTime, legLengthPx: a.legLengthPx, nearSide: a.nearSide, steps: a.steps }
}

// ---------------------------------------------------------------------------
// Schrittzeiten: Seitenunterschied und Streuung
// ---------------------------------------------------------------------------

export interface StepTiming {
  /** Dauer vom Aufsatz dieser Seite bis zum Aufsatz der anderen, s */
  after: Record<Side, MetricSummary>
  /** (links − rechts) / Mittel · 100; NaN ohne beide Seiten */
  asymmetryPct: number
  /** 95-%-Band des Unterschieds aus der Streuung der Schritte (statistisch), Prozentpunkte */
  asymmetryStat95: number
  /** Streuung aller Schrittzeiten, ms, und Variationskoeffizient, % */
  sdMs: number
  cvPct: number
  n: number
}

/**
 * Schrittzeiten beider Füße: je Paar aufeinander folgender Aufsätze
 * verschiedener Seiten, wenn der Abstand zwischen der halben und
 * anderthalbfachen Schrittzeit liegt (sonst fehlt ein Aufsatz).
 *
 * Ereignis: der grobe Aufsatz (Ferse am weitesten vor dem Becken, Zeni et al.
 * 2008), sonst der feine. Für Abstände zählt nur, dass das Ereignis in jedem
 * Schritt gleich liegt; in der künstlichen Prüfung streut der grobe Aufsatz
 * von Schritt zu Schritt weniger (95 %: 17–20 ms statt 26–38 ms
 * Schrittzeit-Streuung eines streng gleichmäßigen Läufers, 30–240 Bilder/s).
 */
export function stepTiming(steps: KinematicsInput['steps'], T: number): StepTiming {
  const ev = (s: KinematicsInput['steps'][number]) => (s.tCoarse != null && Number.isFinite(s.tCoarse) ? s.tCoarse : s.tContact)
  const c = steps.filter((s) => Number.isFinite(ev(s))).sort((p, q) => ev(p) - ev(q))
  const by: Record<Side, number[]> = { L: [], R: [] }
  for (let k = 0; k + 1 < c.length; k++) {
    if (c[k].side === c[k + 1].side) continue
    const d = ev(c[k + 1]) - ev(c[k])
    if (d > 0.5 * T && d < 1.5 * T) by[c[k].side].push(d)
  }
  const all = [...by.L, ...by.R]
  const L = summarize(by.L)
  const R = summarize(by.R)
  const m = mean(all)
  const ok = L.n >= 2 && R.n >= 2 && m > 0
  const sd = all.length >= 3 ? std(all, 1) : NaN
  return {
    after: { L, R },
    asymmetryPct: ok ? (100 * (L.mean - R.mean)) / m : NaN,
    asymmetryStat95: ok ? asymmetryStat95(c.map((x) => ({ side: x.side, t: ev(x) })), 2 * m) : NaN,
    sdMs: 1000 * sd,
    cvPct: (100 * sd) / m,
    n: all.length,
  }
}

/**
 * Statistisches 95-%-Band des Seitenunterschieds. Die Schrittzeiten links
 * und rechts teilen sich die Aufsätze (ein später Aufsatz verlängert die eine
 * und verkürzt die andere), deshalb nicht aus den beiden Streuungen, sondern
 * über ein Raster: Aufsätze je Seite als a_Seite + P · k (gemeinsamer
 * Doppelschritt P, kleinste Quadrate); Versatz δ = a_R − a_L, Seitenunterschied
 * 100 · (2δ − P) / (P/2), Unsicherheit aus der Restschwankung σ:
 * SE(δ) = σ · √(1/n_L + 1/n_R). Driftet das Tempo, wird σ größer — das Band
 * wird breiter, nicht falsch.
 */
function asymmetryStat95(ev: { side: Side; t: number }[], P0: number): number {
  if (!(P0 > 0) || ev.length < 6) return NaN
  const t0 = ev[0].t
  // Doppelschritt-Nummer je Seite ab dem ersten Aufsatz dieser Seite (sonst
  // liegt die andere Seite genau zwischen zwei Rasterpunkten)
  const first = { L: ev.find((e) => e.side === 'L')?.t ?? NaN, R: ev.find((e) => e.side === 'R')?.t ?? NaN }
  const rows = ev.map((e) => ({ L: e.side === 'L' ? 1 : 0, R: e.side === 'R' ? 1 : 0, k: Math.round((e.t - first[e.side]) / P0), t: e.t - t0 }))
  const nL = rows.filter((r) => r.L).length
  const nR = rows.length - nL
  if (nL < 2 || nR < 2) return NaN
  const c = lstsqNoIntercept([rows.map((r) => r.L), rows.map((r) => r.R), rows.map((r) => r.k)], rows.map((r) => r.t))
  if (!c) return NaN
  const res = rows.map((r) => r.t - (c[0] * r.L + c[1] * r.R + c[2] * r.k))
  const dof = rows.length - 3
  if (dof < 2) return NaN
  const sigma = Math.sqrt(res.reduce((a, v) => a + v * v, 0) / dof)
  const P = c[2]
  if (!(P > 0)) return NaN
  return (100 * 4 * 1.96 * sigma * Math.sqrt(1 / nL + 1 / nR)) / P
}
