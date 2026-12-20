import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import { synthBarVideo, type SynthParams, type SynthVideo } from './barPathSynth'
import {
  absoluteVisible,
  analyzeBarPath,
  anchorFromTap,
  BAR_PATH_ANALYSIS_VERSION,
  barPathEntry,
  barPathRelease,
  barPathSuits,
  chooseAnchor,
  compareLoads,
  compareReps,
  defaultRadiusRange,
  findPlates,
  fitEllipse,
  loadSetFrom,
  MAX_REP_GAP_S,
  MIN_REP_COVERAGE,
  PlateTracker,
  RELEASE_MIN_STAGE,
  toGray,
  velocityErrRel95,
  type Anchor,
  type BarPathResult,
  type BarRep,
  type GrayFrame,
  type PlateTrack,
} from '../src/domain/barPath'
import { BAR_PATH_SOURCES, BAR_PATH_VALIDATION } from '../src/data/barPathValidation'

/**
 * Hantelweg in der App (E3, docs/hantelweg-app.md): dieselbe künstliche
 * Prüfung wie `bewegungsanalyse/bewegung/pruefung.py` (`pruefe_hantel`), aber
 * gegen die TypeScript-Messkette — gerenderte Scheibe mit Rauschen,
 * Bewegungsunschärfe und einer zweiten Scheibe im Hintergrund, bekannte
 * Bewegung, bekannter Maßstab.
 */

const gray = (v: SynthVideo, i: number) => toGray(v.frame(i), v.width, v.height)

function autoAnchor(v: SynthVideo): Anchor | null {
  const [rMin, rMax] = defaultRadiusRange(v.width, v.height)
  const samples = []
  for (let k = 0; k < 10; k++) {
    const i = Math.floor((k * (v.t.length - 1)) / 9)
    samples.push({ t: v.t[i], fits: findPlates(gray(v, i), rMin, rMax) })
  }
  return chooseAnchor(samples)
}

function chain(params: SynthParams, opts: { anchor?: Anchor | null; times?: number[] } = {}): { v: SynthVideo; track: PlateTrack; res: BarPathResult } {
  const v = synthBarVideo(params)
  const anchor = opts.anchor !== undefined ? opts.anchor : autoAnchor(v)
  const tracker = new PlateTracker({ anchor, plateM: v.params.plate })
  const times = opts.times ?? v.t
  for (let i = 0; i < v.t.length; i++) tracker.step(times[i], gray(v, i))
  const track = tracker.finish()
  return { v, track, res: analyzeBarPath(track) }
}

/** Verfolgung mit Eingriffen: fehlende Bilder (leeres Bild statt des echten) und vorzeitiges Ende. */
function trackWith(v: SynthVideo, opts: { drop?: (i: number) => boolean; until?: number; anchor?: Anchor | null } = {}): PlateTrack {
  const anchor = opts.anchor !== undefined ? opts.anchor : autoAnchor(v)
  const tracker = new PlateTracker({ anchor, plateM: v.params.plate })
  const blank: GrayFrame = { width: v.width, height: v.height, data: new Uint8Array(v.width * v.height).fill(120) }
  const n = opts.until ?? v.t.length
  for (let i = 0; i < n; i++) tracker.step(v.t[i], opts.drop?.(i) ? blank : gray(v, i))
  return tracker.finish()
}

/** Dunkle Kreise auf hellem Grund mit geglättetem Rand (für die Verwechslungsprüfung). */
function discs(W: number, H: number, list: { x: number; y: number; r: number }[]): GrayFrame {
  const data = new Uint8Array(W * H).fill(150)
  for (const d of list)
    for (let y = Math.max(0, Math.floor(d.y - d.r - 2)); y <= Math.min(H - 1, Math.ceil(d.y + d.r + 2)); y++)
      for (let x = Math.max(0, Math.floor(d.x - d.r - 2)); x <= Math.min(W - 1, Math.ceil(d.x + d.r + 2)); x++) {
        const c = Math.min(1, Math.max(0, 0.5 - (Math.hypot(x - d.x, y - d.y) - d.r)))
        if (c > 0) data[y * W + x] = Math.round(data[y * W + x] * (1 - c) + 30 * c)
      }
  return { width: W, height: H, data }
}

/** Je gefundener Wiederholung die wahre (nächster Beginn der Konzentrik). */
function paired(v: SynthVideo, res: BarPathResult) {
  return res.reps.map((r) => ({ r, w: v.truth.reps.reduce((m, x) => (Math.abs(x.startConc - r.startS) < Math.abs(m.startConc - r.startS) ? x : m)) }))
}

test.describe('Hantelweg: Fachlogik', () => {
  test.describe.configure({ timeout: 180_000 })

  test('Ellipse durch Punkte: Mitte und Halbachsen exakt', () => {
    const xs: number[] = []
    const ys: number[] = []
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * 2 * Math.PI
      xs.push(100 + 30 * Math.cos(a))
      ys.push(50 + 40 * Math.sin(a))
    }
    const el = fitEllipse(xs, ys)!
    expect(el.cx).toBeCloseTo(100, 6)
    expect(el.cy).toBeCloseTo(50, 6)
    expect(el.major).toBeCloseTo(40, 6)
    expect(el.minor).toBeCloseTo(30, 6)
  })

  test('Erkennung in einem Bild: Scheibe trotz Rauschen und Störkreis auf unter 0,5 px, Radius auf 2 %', () => {
    const v = synthBarVideo({ seed: 1 })
    const [rMin, rMax] = defaultRadiusRange(v.width, v.height)
    for (const i of [0, 80, 150]) {
      const fits = findPlates(gray(v, i), rMin, rMax)
      const truth = v.truth.centerPx[i]
      const hit = fits.find((f) => Math.hypot(f.cx - truth.x, f.cy - truth.y) < 2)
      expect(hit, `Bild ${i}`).toBeTruthy()
      expect(Math.hypot(hit!.cx - truth.x, hit!.cy - truth.y)).toBeLessThan(0.5)
      expect(Math.abs(hit!.major / (v.truth.platePx / 2) - 1)).toBeLessThan(0.02)
      expect(hit!.coverage).toBeGreaterThan(0.8)
    }
  })

  test('Wahl der Scheibe: automatisch die bewegte, nicht die ruhende im Hintergrund; Tipp wählt, was getippt wurde', () => {
    const v = synthBarVideo({ seed: 2 })
    const a = autoAnchor(v)!
    expect(Math.abs(a.x - v.truth.centerPx[0].x)).toBeLessThan(2)
    expect(Math.abs(a.r / (v.truth.platePx / 2) - 1)).toBeLessThan(0.05)
    const g = gray(v, 0)
    const onPlate = anchorFromTap(g, v.truth.centerPx[0].x + 5, v.truth.centerPx[0].y - 4)!
    expect(Math.hypot(onPlate.x - v.truth.centerPx[0].x, onPlate.y! - v.truth.centerPx[0].y)).toBeLessThan(1)
    const onDistractor = anchorFromTap(g, v.width * 0.12, v.height * 0.75)!
    expect(Math.hypot(onDistractor.x - v.width * 0.12, onDistractor.y! - v.height * 0.75)).toBeLessThan(2)
    expect(anchorFromTap(g, 5, 5)).toBeNull()
  })

  test('60 B/s: Bahn, vier Wiederholungen, m/s gegen die bekannte Bewegung innerhalb des Fehlerbands', () => {
    const { v, track, res } = chain({ seed: 3, lateralAmp: 0.04 })
    expect(track.detectedShare).toBeGreaterThan(0.95)
    expect(Math.abs(track.pxPerM / v.truth.pxPerM - 1)).toBeLessThan(0.02)
    // Bahn: die geglättete Mitte liegt auf der wahren.
    let worst = 0
    track.x.forEach((x, i) => {
      if (Number.isFinite(x)) worst = Math.max(worst, Math.hypot(x - v.truth.centerPx[i].x, track.y[i] - v.truth.centerPx[i].y))
    })
    expect(worst).toBeLessThan(1.5)
    expect(res.path.length).toBeGreaterThan(v.t.length * 0.9)
    expect(res.reps).toHaveLength(4)
    for (const { r, w } of paired(v, res)) {
      const err = r.meanVelocity / w.meanVelocity - 1
      expect(Math.abs(err), `Wdh ${r.index}: ${(100 * err).toFixed(2)} %`).toBeLessThan(r.errRel95)
      expect(Math.abs(err)).toBeLessThan(0.03)
      expect(Math.abs(r.peakVelocity / w.peakVelocity - 1)).toBeLessThan(0.06)
      expect(Math.abs(r.travelM - w.travel)).toBeLessThan(0.01)
      expect(Math.abs(r.lateralSpanCm - 100 * w.lateralSpan)).toBeLessThan(0.5)
      expect(Math.abs(r.startS - w.startConc)).toBeLessThan(0.02)
      expect(Math.abs(r.endS - w.endConc)).toBeLessThan(0.02)
    }
    // Relatives Tempo: skalenfrei, schnellste = 100 %, Ermüdung sichtbar.
    expect(res.reps[0].relativePct).toBeCloseTo(100, 6)
    const rel = res.reps.map((r) => r.relativePct)
    expect(rel).toEqual([...rel].sort((a, b) => b - a))
    const trueLoss = 100 * (1 - 0.7 / 1.15)
    expect(res.velocityLoss).not.toBeNull()
    expect(Math.abs(res.velocityLoss!.percent - trueLoss)).toBeLessThan(Math.max(2, res.velocityLoss!.bandPct))
    expect(res.velocityLoss!.withinNoise).toBe(false)
    expect(res.hints).toEqual([])
  })

  test('30 B/s: breiteres Fehlerband, Hinweis zur Bildrate, Werte bleiben im Band', () => {
    const slow = chain({ seed: 4, fps: 30, phase: 0.013 })
    const fast = chain({ seed: 4, fps: 60, phase: 0.004 })
    expect(slow.res.hints).toContain('lowFps')
    expect(slow.res.reps).toHaveLength(4)
    for (const { r, w } of paired(slow.v, slow.res)) expect(Math.abs(r.meanVelocity / w.meanVelocity - 1)).toBeLessThan(r.errRel95)
    expect(slow.res.reps[0].errRel95).toBeGreaterThan(fast.res.reps[0].errRel95)
  })

  test('schräge Kamera (Ellipse statt Kreis) → Hinweis; kleine Scheibe → Hinweis und breiteres Band', () => {
    const tilted = chain({ seed: 5, tiltDeg: 30 })
    expect(tilted.res.hints).toContain('tilted')
    expect(tilted.track.axisRatio).toBeLessThan(0.92)
    // Die große Halbachse bleibt der Scheibenradius: der Maßstab hält.
    expect(Math.abs(tilted.track.pxPerM / tilted.v.truth.pxPerM - 1)).toBeLessThan(0.02)
    const straight = chain({ seed: 5, tiltDeg: 0 })
    expect(straight.res.hints).not.toContain('tilted')

    const small = chain({ seed: 6, pxPerM: 95, reps: 2, concentric: [0.7, 0.9] })
    expect(small.v.truth.platePx).toBeLessThan(50)
    expect(small.res.hints).toContain('smallPlate')
    expect(small.res.reps).toHaveLength(2)
    for (const { r, w } of paired(small.v, small.res)) expect(Math.abs(r.meanVelocity / w.meanVelocity - 1)).toBeLessThan(r.errRel95)
    expect(small.res.reps[0].errRel95).toBeGreaterThan(straight.res.reps[0].errRel95)
  })

  test('echte, ungleichmäßige Zeitstempel (variable Bildrate) werden benutzt, nicht eine feste Rate', () => {
    // Bildzeitpunkte schwanken um ±5 ms wie bei Telefonen; die Bewegung ist zu genau diesen Zeitpunkten gerendert.
    const { v, res } = chain({ seed: 7, reps: 2, concentric: [0.8, 1.0], jitterMs: 5 })
    expect(res.reps).toHaveLength(2)
    for (const { r, w } of paired(v, res)) expect(Math.abs(r.meanVelocity / w.meanVelocity - 1)).toBeLessThan(Math.min(0.04, r.errRel95))
    // Dieselben Bilder mit doppelt so langen Abständen: die Geschwindigkeit halbiert sich.
    const tracker = new PlateTracker({ anchor: autoAnchor(v), plateM: 0.45 })
    for (let i = 0; i < v.t.length; i++) tracker.step(2 * v.t[i], gray(v, i))
    const slow = analyzeBarPath(tracker.finish())
    expect(slow.fps).toBeLessThan(31)
    slow.reps.forEach((r, k) => expect(Math.abs((2 * r.meanVelocity) / res.reps[k].meanVelocity - 1)).toBeLessThan(0.03))
  })

  test('nichts im Bild → «keine Scheibe»; ruhende Scheibe → keine Wiederholung', () => {
    const empty = new PlateTracker({ plateM: 0.45 })
    const blank = { width: 320, height: 180, data: new Uint8Array(320 * 180).fill(120) }
    for (let i = 0; i < 30; i++) empty.step(i / 60, blank)
    expect(analyzeBarPath(empty.finish()).hints).toContain('notFound')

    const still = synthBarVideo({ seed: 8, reps: 1, concentric: [0.8] })
    const tracker = new PlateTracker({ plateM: 0.45 })
    const g0 = gray(still, 0) // immer dasselbe Bild: die Scheibe ruht oben
    for (let i = 0; i < 40; i++) tracker.step(i / 60, g0)
    const res = analyzeBarPath(tracker.finish())
    expect(res.reps).toHaveLength(0)
    expect(res.hints).toContain('noReps')
  })

  test('Fehlerband: wächst mit kleinerer Scheibe, niedrigerer Bildrate und kürzerer Phase; Sockel 2 %', () => {
    const base = { fps: 60, scaleRelErr: NaN, platePx: 100, noisePx: 0.5, durationS: 0.8, travelPx: 80 }
    const b = velocityErrRel95(base)
    expect(b).toBeGreaterThan(0.02)
    expect(velocityErrRel95({ ...base, platePx: 50 })).toBeGreaterThan(b)
    expect(velocityErrRel95({ ...base, fps: 30 })).toBeGreaterThan(b)
    expect(velocityErrRel95({ ...base, durationS: 0.4 })).toBeGreaterThan(b)
    expect(velocityErrRel95({ ...base, fps: 240, platePx: 1e6, noisePx: 0, durationS: 10 })).toBeCloseTo(0.02, 3)
  })

  test('Freigabe: m/s ungeprüft → nur in der Vorschau; geprüft → überall; Quelle hinterlegt', () => {
    expect(BAR_PATH_VALIDATION.review.state).toBe('unreviewed')
    for (const id of BAR_PATH_VALIDATION.evidence.sourceIds) expect(BAR_PATH_SOURCES[id]).toBeTruthy()
    expect(BAR_PATH_VALIDATION.evidence.limitations.length).toBeGreaterThan(0)
    expect(absoluteVisible({ state: 'unreviewed' }, 'off')).toBe(false)
    expect(absoluteVisible({ state: 'unreviewed' }, 'live')).toBe(false)
    expect(absoluteVisible({ state: 'unreviewed' }, 'preview')).toBe(true)
    expect(absoluteVisible({ state: 'reviewed', reviewer: 'X', reviewedOn: '2026-11-01', note: '' }, 'live')).toBe(true)
  })

  test('Ellipse: Richtung der großen Halbachse aus der Kegelschnittgleichung', () => {
    for (const deg of [0, 30, 90, -50]) {
      const th = (deg * Math.PI) / 180
      const xs: number[] = []
      const ys: number[] = []
      for (let k = 0; k < 48; k++) {
        const a = (k / 48) * 2 * Math.PI
        const u = 40 * Math.cos(a)
        const w = 25 * Math.sin(a)
        xs.push(200 + u * Math.cos(th) - w * Math.sin(th))
        ys.push(120 + u * Math.sin(th) + w * Math.cos(th))
      }
      const el = fitEllipse(xs, ys)!
      expect(el.major).toBeCloseTo(40, 5)
      expect(el.minor).toBeCloseTo(25, 5)
      // Achsen sind π-periodisch: Abstand modulo π.
      const d = Math.abs(((el.angle - th) % Math.PI + Math.PI + Math.PI / 2) % Math.PI - Math.PI / 2)
      expect(d, `${deg}°`).toBeLessThan(1e-6)
    }
  })

  test('R11 O1: Scheibe in der Konzentrik verdeckt → «nicht bestimmbar» mit Grund, keine m/s, Bahn geteilt', () => {
    const p: SynthParams = { seed: 41, reps: 3, concentric: [0.7, 0.8, 0.9] }
    const w = synthBarVideo(p).truth.reps
    // Wiederholung 2: 0,25 s mitten in der Konzentrik ganz verdeckt (Arm, Person, Gegenstand).
    const hide = { from: w[1].startConc + 0.25, to: w[1].startConc + 0.5 }
    const v = synthBarVideo({ ...p, occlusions: [hide] })
    const res = analyzeBarPath(trackWith(v))
    expect(res.reps).toHaveLength(3)
    const [a, b, c] = res.reps
    expect(b.velocityOk).toBe(false)
    expect(b.omit).toBe('gap')
    expect(b.maxGapS).toBeGreaterThan(MAX_REP_GAP_S)
    for (const k of ['meanVelocity', 'peakVelocity', 'travelM', 'relativePct', 'errRel95', 'concentricS', 'lateralSpanCm'] as const) {
      expect(Number.isNaN(b[k]), k).toBe(true)
    }
    expect(b.vsFastest).toBeNull()
    expect(b.velocityDip).toBeNull()
    expect(b.eccentricS).toBeNull()
    for (const { r, w: tw } of paired(v, res).filter((x) => x.r !== b)) {
      expect(r.velocityOk).toBe(true)
      expect(r.omit).toBeNull()
      expect(Math.abs(r.meanVelocity / tw.meanVelocity - 1)).toBeLessThan(r.errRel95)
    }
    expect(a.relativePct).toBeCloseTo(100, 6)
    expect(c.vsFastest).not.toBeNull()
    expect(res.hints).toContain('longGap')
    // Gezeichnet wird nur Gemessenes: kein Abschnitt überbrückt die Verdeckung.
    expect(res.segments.length).toBeGreaterThanOrEqual(2)
    for (const seg of res.segments) expect(seg[0].t <= hide.from + 0.02 && seg[seg.length - 1].t >= hide.to - 0.02).toBe(false)
    // Tempoverlust: die letzte ist gemessen, zwei sind gemessen → bestimmbar.
    expect(res.velocityLossOmit).toBeNull()
    expect(res.velocityLoss).not.toBeNull()
    // Speichern: keine Tempoliste mit Loch (das Format kennt kein «nicht bestimmbar» je Wiederholung).
    const entry = barPathEntry(res, { id: 'x', now: '2026-12-20T10:00:00.000Z', exerciseId: null, plateCm: 45, withAbsolute: true })
    expect(entry.analysisVersion).toBe(BAR_PATH_ANALYSIS_VERSION)
    expect(entry.barPath.reps).toBe(3)
    expect(entry.barPath.relativePct).toEqual([])
    expect(entry.barPath.meanVelocity).toEqual([])
    expect(entry.barPath.velocityLoss).not.toBeNull()
  })

  test('Tempoverlust nur mit gemessener letzter und mindestens zwei gemessenen Wiederholungen', () => {
    const p: SynthParams = { seed: 42, reps: 2, concentric: [0.7, 0.9] }
    const w = synthBarVideo(p).truth.reps
    const lastHidden = analyzeBarPath(trackWith(synthBarVideo({ ...p, occlusions: [{ from: w[1].startConc + 0.2, to: w[1].startConc + 0.45 }] })))
    expect(lastHidden.reps.map((r) => r.omit)).toEqual([null, 'gap'])
    expect(lastHidden.velocityLoss).toBeNull()
    expect(lastHidden.velocityLossOmit).toBe('lastUnmeasured')
    const firstHidden = analyzeBarPath(trackWith(synthBarVideo({ ...p, occlusions: [{ from: w[0].startConc + 0.2, to: w[0].startConc + 0.45 }] })))
    expect(firstHidden.reps.map((r) => r.omit)).toEqual(['gap', null])
    expect(firstHidden.velocityLoss).toBeNull()
    expect(firstHidden.velocityLossOmit).toBe('fewReps')
    expect(firstHidden.reps[1].relativePct).toBeCloseTo(100, 6)
  })

  test('einzelne fehlende Bilder: unter der Mindestabdeckung keine Geschwindigkeit (Grund «Abdeckung»), darüber gemessen', () => {
    const v = synthBarVideo({ seed: 43, reps: 2, concentric: [0.7, 0.9] })
    // Zwei von drei Bildern fehlen: Lücken von 0,05 s (unter MAX_REP_GAP_S), aber Abdeckung 1/3.
    const sparse = analyzeBarPath(trackWith(v, { drop: (i) => i % 3 !== 0 }))
    expect(sparse.hints).toContain('fewDetections')
    expect(sparse.reps).toHaveLength(2)
    for (const r of sparse.reps) {
      expect(r.omit).toBe('coverage')
      expect(r.coverage).toBeLessThan(MIN_REP_COVERAGE)
      expect(r.maxGapS).toBeLessThanOrEqual(MAX_REP_GAP_S)
      expect(Number.isNaN(r.meanVelocity)).toBe(true)
    }
    expect(sparse.velocityLossOmit).toBe('lastUnmeasured')
    // Jedes dritte Bild fehlt: Abdeckung 2/3 → gemessen und im Band.
    const most = analyzeBarPath(trackWith(v, { drop: (i) => i % 3 === 0 }))
    expect(most.reps).toHaveLength(2)
    for (const { r, w } of paired(v, most)) {
      expect(r.velocityOk).toBe(true)
      expect(r.coverage).toBeGreaterThanOrEqual(MIN_REP_COVERAGE)
      expect(Math.abs(r.meanVelocity / w.meanVelocity - 1)).toBeLessThan(r.errRel95)
    }
  })

  test('Video endet mitten in der Konzentrik → «abgeschnitten»; Auswertung kürzer als das Video → Hinweis «unterbrochen» (R11 O3)', () => {
    const v = synthBarVideo({ seed: 44, reps: 2, concentric: [0.7, 0.9] })
    const w = v.truth.reps[1]
    const until = v.t.findIndex((t) => t >= w.startConc + 0.5 * (w.endConc - w.startConc))
    const duration = v.t[v.t.length - 1] + 1 / 60
    const cut = analyzeBarPath(trackWith(v, { until }), { videoDurationS: duration })
    expect(cut.reps).toHaveLength(2)
    expect(cut.reps[0].velocityOk).toBe(true)
    expect(cut.reps[1].omit).toBe('truncated')
    expect(Number.isNaN(cut.reps[1].meanVelocity)).toBe(true)
    expect(cut.velocityLossOmit).toBe('lastUnmeasured')
    expect(cut.hints).toContain('interrupted')
    const full = analyzeBarPath(trackWith(v), { videoDurationS: duration })
    expect(full.hints).not.toContain('interrupted')
    expect(full.reps.every((r) => r.velocityOk)).toBe(true)
  })

  test('Verwechslung: Kopf über der Scheibe → automatische Wahl und Verfolgung bleiben auf der Scheibe', () => {
    const v = synthBarVideo({ seed: 45, head: true, reps: 2, concentric: [0.7, 0.9] })
    const a = autoAnchor(v)!
    expect(Math.abs(a.r / (v.truth.platePx / 2) - 1)).toBeLessThan(0.05)
    expect(Math.abs(a.x - v.truth.centerPx[0].x)).toBeLessThan(2)
    const track = trackWith(v, { anchor: a })
    expect(Math.abs(track.pxPerM / v.truth.pxPerM - 1)).toBeLessThan(0.02)
    const res = analyzeBarPath(track)
    expect(res.reps).toHaveLength(2)
    for (const { r, w } of paired(v, res)) expect(Math.abs(r.meanVelocity / w.meanVelocity - 1)).toBeLessThan(r.errRel95)
  })

  test('Verwechslungsschutz: zwei gleiche Kreise im Suchband → keiner gewertet; Kreis anderer Größe → nicht gewertet', () => {
    const W = 320
    const H = 240
    const two = discs(W, H, [{ x: 160, y: 60, r: 30 }, { x: 160, y: 180, r: 30 }])
    // Anker nur waagrecht (automatische Wahl): beide passen gleich gut → lieber keine Messung als die falsche.
    const amb = new PlateTracker({ anchor: { x: 160, r: 30 }, plateM: 0.45 })
    expect(amb.step(0, two)).toBeNull()
    expect(amb.finish().status).toEqual(['ambiguous'])
    // Getippt: die getippte wird gewählt.
    const tap = new PlateTracker({ anchor: { x: 160, y: 180, r: 30, t: 0 }, plateM: 0.45 })
    const hit = tap.step(0, two)
    expect(hit).not.toBeNull()
    expect(Math.abs(hit!.cy - 180)).toBeLessThan(1)
    // Größe: eingerastet auf r 30; an derselben Stelle nur ein Kreis mit r 23 (−23 %) → nicht gewertet.
    const size = new PlateTracker({ anchor: { x: 160, r: 30 }, plateM: 0.45 })
    const big = discs(W, H, [{ x: 160, y: 120, r: 30 }])
    for (let i = 0; i < 5; i++) expect(size.step(i / 60, big)).not.toBeNull()
    expect(size.step(5 / 60, discs(W, H, [{ x: 160, y: 120, r: 23 }]))).toBeNull()
    for (let i = 6; i < 10; i++) size.step(i / 60, big)
    const tk = size.finish()
    expect(tk.status).toEqual(['ok', 'ok', 'ok', 'ok', 'ok', 'size', 'ok', 'ok', 'ok', 'ok'])
    expect(tk.confusionShare).toBeCloseTo(0.1, 6)
  })

  test('Perspektive: Hantelachse waagrecht gedreht (Kamera zu hoch) → Weg und m/s aus der Ovalität zurückgerechnet', () => {
    const { v, res } = chain({ seed: 46, reps: 2, concentric: [0.7, 0.9], tiltDeg: 35, tiltAxis: 'horizontal', foreshorten: true })
    expect(res.perspective.corrected).toBe(true)
    expect(Math.abs(res.perspective.tiltDeg - 35)).toBeLessThan(3)
    expect(res.hints).toContain('tilted')
    expect(res.reps).toHaveLength(2)
    for (const { r, w } of paired(v, res)) {
      // Ohne Rückrechnung wäre der Weg um 1 − cos 35° ≈ 18 % zu kurz.
      expect(Math.abs(r.travelM / w.travel - 1)).toBeLessThan(0.03)
      expect(Math.abs(r.meanVelocity / w.meanVelocity - 1)).toBeLessThan(r.errRel95)
    }
  })

  test('Perspektive: Hantelachse senkrecht gedreht (Kamera seitlich versetzt) → seitliche Abweichung zurückgerechnet', () => {
    const { v, res } = chain({ seed: 47, reps: 2, concentric: [0.7, 0.9], tiltDeg: 35, tiltAxis: 'vertical', foreshorten: true, lateralAmp: 0.05 })
    expect(res.perspective.corrected).toBe(true)
    for (const { r, w } of paired(v, res)) {
      // Ohne Rückrechnung: 8 cm Spanne erschienen als 6,6 cm.
      expect(Math.abs(r.lateralSpanCm - 100 * w.lateralSpan)).toBeLessThan(0.6)
      expect(Math.abs(r.travelM / w.travel - 1)).toBeLessThan(0.02)
    }
  })

  test('Phasen: Exzentrik, Pause unten und Dauer der Wiederholung gegen die bekannte Bewegung', () => {
    const paused = chain({ seed: 48, reps: 2, concentric: [0.8, 1.0], bottomPause: 0.3 })
    expect(paused.res.reps).toHaveLength(2)
    for (const { r, w } of paired(paused.v, paused.res)) {
      expect(Math.abs(r.concentricS - (w.endConc - w.startConc))).toBeLessThan(0.03)
      expect(Math.abs(r.eccentricS! - (w.endEcc - w.startEcc))).toBeLessThan(0.05)
      expect(Math.abs(r.bottomPauseS! - w.bottomPause)).toBeLessThan(0.05)
      expect(Math.abs(r.repDurationS! - (w.endConc - w.startEcc))).toBeLessThan(0.06)
      expect(r.bottomS).toBeGreaterThan(w.endEcc - 0.05)
      expect(r.bottomS).toBeLessThan(w.startConc + 0.05)
    }
    const quick = chain({ seed: 48, reps: 2, concentric: [0.8, 1.0] })
    for (const r of quick.res.reps) expect(r.bottomPauseS!).toBeLessThan(0.05)
  })

  test('starkes Bildrauschen (σ 14) bei 30 B/s: Zufallskreise gelten nicht als zweite Scheibe, die Verfolgung rastet ein', () => {
    const { v, track, res } = chain({ seed: 31, fps: 30, noise: 14, reps: 2, concentric: [0.8, 1.0] })
    expect(track.status.filter((s) => s !== 'ok')).toEqual([])
    expect(track.confusionShare).toBe(0)
    expect(res.reps).toHaveLength(2)
    for (const { r, w } of paired(v, res)) expect(Math.abs(r.meanVelocity / w.meanVelocity - 1)).toBeLessThan(r.errRel95)
  })

  test('Geschwindigkeitsminimum in der Konzentrik: als Beobachtung gefunden, wo es liegt; ohne Einbruch keins', () => {
    const dip = chain({ seed: 49, reps: 2, concentric: [0.8, 1.0], stickingDip: { at: 0.45, depth: 0.4, width: 0.12 } })
    expect(dip.res.reps).toHaveLength(2)
    for (const { r, w } of paired(dip.v, dip.res)) {
      expect(w.dip).not.toBeNull()
      expect(r.velocityDip).not.toBeNull()
      expect(Math.abs(r.velocityDip!.relPos - w.dip!.relPos)).toBeLessThan(0.05)
      expect(Math.abs(r.velocityDip!.atS - w.dip!.t)).toBeLessThan(0.05)
      expect(Math.abs(r.velocityDip!.dropPct - w.dip!.dropPct)).toBeLessThan(5)
      expect(Math.abs(r.meanVelocity / w.meanVelocity - 1)).toBeLessThan(r.errRel95)
    }
    for (const fps of [30, 60]) {
      const none = chain({ seed: 49, fps, reps: 2, concentric: [0.8, 1.0] })
      for (const r of none.res.reps) expect(r.velocityDip, `${fps} B/s`).toBeNull()
    }
  })

  test('Vergleich von Wiederholungen und Lasten: nur gegen das Band, keine Ausgleichsgerade, keine Empfehlung', () => {
    const rep = (index: number, meanVelocity: number, errRel95: number, vsFastest: BarRep['vsFastest'], velocityOk = true) =>
      ({ index, meanVelocity, errRel95, vsFastest, velocityOk }) as unknown as BarRep
    const reps = [rep(1, 0.8, 0.04, { percent: 0, bandPct: 0, withinNoise: true }), rep(2, 0.9, 0.04, null), rep(3, NaN, NaN, null, false)]
    reps[0].vsFastest = { percent: 11.1, bandPct: 6, withinNoise: false }
    const cmp = compareReps({ reps })
    expect(cmp.map((c) => c.fastest)).toEqual([false, true, false])
    expect(cmp[0].compare?.withinNoise).toBe(false)
    expect(cmp[2].compare).toBeNull()
    // Satz für den Lastvergleich: die schnellste gemessene; ungültige Last → nichts.
    expect(loadSetFrom({ reps }, 80)).toEqual({ loadKg: 80, meanVelocity: 0.9, errRel95: 0.04 })
    expect(loadSetFrom({ reps }, 0)).toBeNull()
    expect(loadSetFrom({ reps: [reps[2]] }, 80)).toBeNull()
    const loads = compareLoads([
      { loadKg: 82.5, meanVelocity: 0.69, errRel95: 0.04 },
      { loadKg: 60, meanVelocity: 0.9, errRel95: 0.04 },
      { loadKg: 80, meanVelocity: 0.7, errRel95: 0.04 },
    ])
    expect(loads.sets.map((s) => s.loadKg)).toEqual([60, 80, 82.5])
    expect(loads.steps).toHaveLength(2)
    expect(loads.steps[0].deltaV).toBeCloseTo(-0.2, 9)
    expect(loads.steps[0].band).toBeCloseTo(Math.hypot(0.036, 0.028), 9)
    expect(loads.steps[0].withinNoise).toBe(false)
    expect(loads.steps[1].withinNoise).toBe(true)
    expect(Object.keys(loads)).toEqual(['sets', 'steps'])
  })

  test('Freigabe nach Entwicklungsstufe: absolute Werte ab Stufe 5 mit Prüfung; sonst nur Vorschau; Lastempfehlung nie', () => {
    const reviewed = { state: 'reviewed' as const, reviewer: 'X', reviewedOn: '2026-11-01', note: '' }
    expect(BAR_PATH_VALIDATION.stage).toBe(3)
    expect(RELEASE_MIN_STAGE).toBe(5)
    expect(barPathRelease(BAR_PATH_VALIDATION, 'live').absolute).toBe('hidden')
    expect(barPathRelease(BAR_PATH_VALIDATION, 'off').absolute).toBe('hidden')
    expect(barPathRelease(BAR_PATH_VALIDATION, 'preview').absolute).toBe('preview')
    // Geprüft, aber nur Stufe 3 (synthetisch): bleibt verborgen.
    expect(barPathRelease({ stage: 3, review: reviewed }, 'live').absolute).toBe('hidden')
    expect(barPathRelease({ stage: 4, review: reviewed }, 'live').absolute).toBe('hidden')
    expect(barPathRelease({ stage: 5, review: { state: 'unreviewed' } }, 'live').absolute).toBe('hidden')
    expect(barPathRelease({ stage: 5, review: reviewed }, 'live').absolute).toBe('released')
    expect(barPathRelease({ stage: 5, review: reviewed }, 'off').absolute).toBe('hidden')
    for (const stage of [0, 3, 5, 6] as const)
      for (const mode of ['off', 'live', 'preview'] as const)
        for (const review of [{ state: 'unreviewed' as const }, reviewed]) expect(barPathRelease({ stage, review }, mode).loadAdvice.allowed).toBe(false)
    expect(barPathRelease({ stage: 6, review: reviewed }, 'live').loadAdvice.reason).toBe('noRule')
    expect(barPathRelease(BAR_PATH_VALIDATION, 'preview').loadAdvice.reason).toBe('notValidated')
  })

  test('Einstieg nur bei Langhantelübungen mit senkrechtem Hantelweg', () => {
    expect(barPathSuits({ equipment: ['eq_barbell', 'eq_power_rack'], patterns: ['SQUAT_KNEE_DOMINANT'] })).toBe(true)
    expect(barPathSuits({ equipment: ['eq_barbell'], patterns: ['HORIZONTAL_PUSH'] })).toBe(true)
    expect(barPathSuits({ equipment: ['eq_dumbbell'], patterns: ['SQUAT_KNEE_DOMINANT'] })).toBe(false)
    expect(barPathSuits({ equipment: ['eq_barbell'], patterns: ['ISOMETRIC_FORCE', 'HINGE_HIP_EXTENSION'] })).toBe(false)
    expect(barPathSuits({ equipment: ['eq_barbell'], patterns: ['CARRY'] })).toBe(false)
  })
})

test.describe('Hantelweg: Bildschirm', () => {
  test('Einstieg im Training, Aufnahmehinweis und Datenschutz; unlesbares Video → Hinweis, nichts gespeichert', async ({ page }) => {
    await openDemo(page)
    await page.goto('/plan')
    await page.getByTestId('hub-to-bar-path').click()
    await expect(page).toHaveURL(/\/plan\/hantelweg$/)
    await expect(page.getByTestId('bar-path-setup')).toContainText('Hantelachse')
    await expect(page.getByTestId('bar-path-privacy')).toContainText('weder hochgeladen noch gespeichert')
    const before = await page.evaluate(() => localStorage.getItem('kydon.data.v1'))
    await page.getByTestId('bar-path-choose-input').setInputFiles({ name: 'kein-video.mp4', mimeType: 'video/mp4', buffer: Buffer.from('kein Video') })
    await expect(page.getByTestId('bar-path-error')).toBeVisible({ timeout: 20_000 })
    expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1'))).toBe(before)
  })

  test('Langhantelübung: Einstieg im Übungsdetail mit der Übung', async ({ page }) => {
    await openDemo(page)
    await page.goto('/plan/uebungen/EX_STR_BAR_001_KNIEBEUGE')
    await page.getByTestId('ex-bar-path').click()
    await expect(page).toHaveURL(/\/plan\/hantelweg\?ex=EX_STR_BAR_001_KNIEBEUGE/)
    await expect(page.getByTestId('bar-path-exercise')).toBeVisible()
  })

  test('ganzer Weg im Browser: Video (WebM aus dem Canvas) → Auswertung → Bahn, Wiederholungen, m/s nur als ungeprüft', async ({ page }) => {
    test.setTimeout(180_000)
    await openDemo(page)
    await page.goto('/plan/hantelweg')
    await expect(page.getByTestId('bar-path-setup')).toBeVisible()
    const before = await page.evaluate(() => localStorage.getItem('kydon.data.v1'))
    // Eine Scheibe, zwei Wiederholungen, in Echtzeit auf ein Canvas gezeichnet und mit MediaRecorder aufgenommen.
    await page.evaluate(async () => {
      const W = 640, H = 360, r = 34
      const c = document.createElement('canvas')
      c.width = W
      c.height = H
      const ctx = c.getContext('2d')!
      const yAt = (t: number) => {
        // oben 120 px, Hub 90 px: Pause, Exzentrik 1 s, Konzentrik 0,7 s, Pause, Exzentrik 1 s, Konzentrik 1 s
        const seg = [[0.5, 0], [1, 1], [0.7, -1], [0.4, 0], [1, 1], [1, -1], [0.6, 0]] as const
        let t0 = 0
        let pos = 0
        for (const [d, dir] of seg) {
          if (t < t0 + d) {
            const s = (t - t0) / d
            return 120 + 90 * (dir === 0 ? pos : dir === 1 ? (1 - Math.cos(Math.PI * s)) / 2 : (1 + Math.cos(Math.PI * s)) / 2)
          }
          t0 += d
          pos = dir === 1 ? 1 : dir === -1 ? 0 : pos
        }
        return 120
      }
      const total = 5.2
      const draw = (t: number) => {
        ctx.fillStyle = 'rgb(130,130,130)'
        ctx.fillRect(0, 0, W, H)
        ctx.fillStyle = 'rgb(40,40,40)'
        ctx.beginPath()
        ctx.arc(80, 270, r * 0.7, 0, 2 * Math.PI)
        ctx.fill()
        const y = yAt(t)
        ctx.fillStyle = 'rgb(180,180,180)'
        ctx.fillRect(0, y - 3, 330, 6)
        ctx.fillStyle = 'rgb(30,30,30)'
        ctx.beginPath()
        ctx.ellipse(320, y, r * 0.97, r, 0, 0, 2 * Math.PI)
        ctx.fill()
        ctx.fillStyle = 'rgb(190,190,190)'
        ctx.beginPath()
        ctx.arc(320, y, r * 0.12, 0, 2 * Math.PI)
        ctx.fill()
      }
      draw(0)
      const stream = c.captureStream(60)
      const rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 6_000_000 })
      const parts: Blob[] = []
      rec.ondataavailable = (e) => parts.push(e.data)
      const stopped = new Promise((res) => (rec.onstop = res))
      rec.start()
      const start = performance.now()
      await new Promise<void>((done) => {
        const tick = () => {
          const t = (performance.now() - start) / 1000
          draw(t)
          if (t < total) requestAnimationFrame(tick)
          else done()
        }
        requestAnimationFrame(tick)
      })
      rec.stop()
      await stopped
      const file = new File(parts, 'satz.webm', { type: 'video/webm' })
      const input = document.querySelector('[data-testid="bar-path-choose-input"]') as HTMLInputElement
      const dt = new DataTransfer()
      dt.items.add(file)
      input.files = dt.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })
    // Scheibe im ersten Bild antippen (Mitte bei 320/120 von 640×360).
    const frame = page.getByTestId('bar-path-frame')
    await expect(frame).toBeVisible({ timeout: 30_000 })
    // Manuelle Zielwahl: gefundene Kreise gestrichelt im ersten Bild, mit Hinweis.
    await expect(page.getByTestId('bar-path-candidate').first()).toBeAttached()
    await expect(page.getByText('Gestrichelt: gefundene Kreise.', { exact: false })).toBeVisible()
    const box = (await frame.boundingBox())!
    await frame.click({ position: { x: box.width * 0.5, y: box.height * (120 / 360) } })
    await expect(page.getByText('Scheibe markiert.')).toBeVisible()
    await page.getByTestId('bar-path-analyze').click()
    await expect(page.getByTestId('bar-path-result')).toBeVisible({ timeout: 150_000 })
    await expect(page.getByTestId('bar-path-reps')).toContainText('2')
    // Gezeichnet: Konzentrik 0,7 s und 1,0 s → Tempoverlust 30 % (Echtzeitaufnahme: Zeitpunkte schwanken etwas).
    const loss = Number((await page.getByTestId('bar-path-loss').innerText()).match(/(\d+)\s*%/)![1])
    expect(loss).toBeGreaterThan(22)
    expect(loss).toBeLessThan(38)
    await expect(page.getByTestId('bar-path-line')).toBeAttached()
    await expect(page.locator('[data-hint="tapMissed"]')).toHaveCount(0)
    await expect(page.getByTestId('bar-path-tempo')).toContainText('100')
    // Vorschaubau: m/s erscheinen, aber als ungeprüft gekennzeichnet und mit Fehlerband.
    await expect(page.getByTestId('bar-path-absolute')).toContainText('ungeprüft')
    await expect(page.getByTestId('bar-path-abs-1')).toContainText('±')
    // Weg 90 px bei 68 px Scheibe = 0,45 m → 60 cm; Mittel 0,6 m / 0,7 s ≈ 0,85 m/s.
    const cells = await page.getByTestId('bar-path-abs-1').locator('td').allInnerTexts()
    expect(Math.abs(Number(cells[3]) - 60)).toBeLessThanOrEqual(3)
    expect(Math.abs(Number(cells[1].split(' ')[0].replace(',', '.')) - 0.85)).toBeLessThan(0.08)
    // Freigabe nach Stufe (R12.11): Stufe 3 → «nicht validiert», nie eine Lastempfehlung.
    await expect(page.getByTestId('bar-path-absolute')).toContainText('nicht validiert · Entwicklungsstufe 3 von 6')
    await expect(page.getByTestId('bar-path-no-advice')).toContainText('Keine Lastempfehlung')
    // Phasen: beide Wiederholungen gemessen, Aufwärtsphase in Sekunden (gezeichnet 0,7 s und 1,0 s).
    await expect(page.getByTestId('bar-path-phases')).toBeVisible()
    const conc1 = (await page.getByTestId('bar-path-phase-1').locator('td').allInnerTexts())[3]
    expect(Math.abs(Number(conc1.replace(',', '.')) - 0.7)).toBeLessThan(0.1)
    // Lastvergleich nur im Speicher: ein Satz gemerkt → noch kein Vergleich.
    await page.getByTestId('bar-path-load-kg').fill('100')
    await page.getByTestId('bar-path-load-add').click()
    await expect(page.getByTestId('bar-path-load-add')).toBeDisabled()
    await expect(page.getByTestId('bar-path-load-steps')).toHaveCount(0)
    // Prüfstand: Datei nur auf Tipp, Herkunft «real», keine Bilder.
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('bar-path-export').click()])
    expect(download.suggestedFilename()).toMatch(/^kydon-hantel-kamera-.*\.json$/)
    const record = JSON.parse(await readFile((await download.path())!, 'utf8'))
    expect(record).toMatchObject({ format: 'kydon-hantel-kamera', version: 1, herkunft: 'real', plateCm: 45, analysisVersion: BAR_PATH_ANALYSIS_VERSION })
    expect(record.reps).toHaveLength(2)
    expect(Object.keys(record).sort()).toEqual(['analysisVersion', 'cluster', 'format', 'fps', 'herkunft', 'plateCm', 'reps', 'series', 'version'])
    expect(Object.keys(record.series).sort()).toEqual(['t', 'v', 'y'])
    // Ohne Tipp auf «speichern» nichts gespeichert.
    expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1'))).toBe(before)
    // Speichern (ab Schema 48): nur Kennzahlen, fest «nicht validiert», mit Fassung; m/s nur, weil der Vorschaubau sie zeigt.
    await page.getByTestId('bar-path-save').click()
    await expect(page.getByTestId('bar-path-save')).toBeDisabled()
    const stored = await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      return data.athletes.find((a: { id: string }) => a.id === data.activeAthleteId).motionEntries
    })
    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({ kind: 'bar_path', unvalidated: true, analysisVersion: BAR_PATH_ANALYSIS_VERSION, barPath: { reps: 2, plateCm: 45 } })
    expect(stored[0].barPath.meanVelocity).toHaveLength(2)
    expect(Object.keys(stored[0].barPath)).not.toContain('path')
    const list = page.getByTestId('motion-list-bar_path')
    await expect(list.getByTestId('motion-entry')).toHaveCount(1)
    await expect(list).toContainText('nicht validiert')
    await expect(list).toContainText('Wiederholungen: 2')
    await list.getByTestId('motion-entry-delete').click()
    await expect(list).toHaveCount(0)
    expect(await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      return data.athletes.find((a: { id: string }) => a.id === data.activeAthleteId).motionEntries.length
    })).toBe(0)
  })
})
