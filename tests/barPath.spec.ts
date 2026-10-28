import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import { synthBarVideo, type SynthParams, type SynthVideo } from './barPathSynth'
import {
  absoluteVisible,
  analyzeBarPath,
  anchorFromTap,
  barPathSuits,
  chooseAnchor,
  defaultRadiusRange,
  findPlates,
  fitEllipse,
  PlateTracker,
  toGray,
  velocityErrRel95,
  type Anchor,
  type BarPathResult,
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
    await expect(page.getByTestId('bar-path-privacy')).toContainText('nicht gespeichert')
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
})
