import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { analyzeGait, gaitEntry, gaitReport, GAIT_ANALYSIS_VERSION, type GaitErrorBand } from '../src/domain/gait'
import { analyzeFrontal } from '../src/domain/gaitFrontal'
import { gaitKinematics, interiorAngle, jointFlexion, kinematicsInput, periodicRange, pooledPeriodicRange, segmentAngle, stepTiming, uprightAngle } from '../src/domain/gaitKinematics'
import { compareProfiles, compareSections, FRONTAL_PERSPECTIVE_SHARE, gaitProfile, gateMetric, meanBand, METRIC_REQUIREMENTS, MIN_CYCLES, PRO_ORDER, shownCurves, type GaitProfile } from '../src/domain/gaitProfile'
import { studentT975 } from '../src/domain/studentT'
import { BAND_RUNS, bound95, boundCoverage, errorBandForVideo, errorBandFrontal, rng, syntheticRunner, truthKinematics, RUNNER_DEFAULTS } from '../src/domain/gaitSynthetic'
import { gaitTimebase, slowMotionSuspect, intervalsOf } from '../src/domain/gaitTimebase'
import { gaitView } from '../src/domain/gaitView'
import { percentile } from '../src/domain/gaitSignals'
import { framesUpTo, locateMoov, parseMp4Timing } from '../src/domain/mp4Timing'

/**
 * Laufanalyse R12.10 (docs/r12/laufanalyse.md): Zeitbasis, Dateiangaben,
 * Gelenkwinkel, Ansicht, Kette von vorn, was je Kennzahl gezeigt wird, und
 * die offenen Befunde aus R11.9 (O2, O3). Alles synthetisch (Stufe 3) —
 * reine Fachlogik, ohne Browser.
 */

const side = (fps: number, extra: Parameters<typeof syntheticRunner>[0] = {}) => {
  const d = syntheticRunner({ frameRate: fps, noisePx: 3, seed: 7, ...extra })
  const e = analyzeGait(d.t, d.frames)
  if (!e.ok) throw new Error(`Analyse scheiterte: ${e.reason}`)
  return { d, e }
}

/** Ein Fehlerband, das nichts verdeckt – für Prüfungen der Messung selbst. */
const tightBand = (fps: number, extra: Partial<GaitErrorBand> = {}): GaitErrorBand => ({
  frameRate: fps,
  noisePx: 3,
  runs: 0,
  found: 0,
  expected: 0,
  cadence95: 0.5,
  strikeStep95: 7,
  strikeMean95: 2,
  contactMean95Ms: 15,
  ...extra,
})

/** Kein Band: kein Rauschwert, keine Schranke, kein Durchlauf. */
const expectNoBand = (b: GaitErrorBand) => {
  for (const x of [b.noisePx, b.cadence95, b.strikeStep95, b.strikeMean95, b.contactMean95Ms]) expect(x).toBeNaN()
  expect([b.found, b.expected]).toEqual([0, 0])
}

test.describe('Laufanalyse R11.9: offene Befunde', () => {
  test('O2: fehlen Bilder, gilt die wirksame Bildrate — Kontaktzeit bei 120 B/s mit der Hälfte verloren nicht gezeigt', () => {
    const { e } = side(120, { dropShare: 0.5 })
    expect(e.frameRate).toBeGreaterThan(110)
    expect(e.effectiveFrameRate).toBeLessThan(80)
    const r = gaitReport(e, tightBand(120))
    expect(r.contactTime.shown).toBe(false)
    if (!r.contactTime.shown) expect(r.contactTime.reason).toBe('missing_frames')
    expect(r.footStrike.shown).toBe(false)
    expect(r.effectiveFrameRate).toBeLessThan(80)
    // ohne Ausfälle wird sie gezeigt
    const full = gaitReport(side(120).e, tightBand(120))
    expect(full.contactTime.shown).toBe(true)
  })

  test('O2: das Fehlerband rechnet mit den Störungen des Videos', async () => {
    const plain = await errorBandForVideo(60, 0.01, { probeRuns: 1, runs: 3, seed: 5 })
    const hard = await errorBandForVideo(60, 0.01, { probeRuns: 1, runs: 3, seed: 5, conditions: { dropShare: 0.3, jitter: 0.1, lowVisShare: 0.1 } })
    expect(plain.conditions).toEqual({ dropShare: 0, jitter: 0, lowVisShare: 0 })
    expect(hard.conditions).toEqual({ dropShare: 0.3, jitter: 0.1, lowVisShare: 0.1 })
    expect(Number.isFinite(hard.cadence95)).toBe(true)
    // unsinnige Angaben werden begrenzt, nicht übernommen
    const clipped = await errorBandForVideo(60, 0.01, { probeRuns: 1, runs: 1, seed: 5, conditions: { dropShare: 5, jitter: -1 } })
    expect(clipped.conditions).toEqual({ dropShare: 0.5, jitter: 0, lowVisShare: 0 })
  })

  test('O3: vorzeitig beendetes Lesen wird gemeldet', () => {
    const { e } = side(60)
    expect(gaitReport(e, tightBand(60), { interrupted: true }).warnings).toContain('interrupted')
    expect(gaitReport(e, tightBand(60)).warnings).not.toContain('interrupted')
  })

  test('Kontaktzeit-Band nie unter einem Bildintervall', () => {
    const { e } = side(120)
    const r = gaitReport(e, tightBand(120, { contactMean95Ms: 0 }))
    expect(r.contactTime.shown).toBe(true)
    if (r.contactTime.shown) expect(r.contactTime.bandMs).toBeGreaterThanOrEqual(1000 / r.effectiveFrameRate! - 1e-9)
  })

  test('Fassung der Auswertung ist erhöht', () => {
    expect(GAIT_ANALYSIS_VERSION).toBe('1.2.1')
  })
})

test.describe('Laufanalyse: außerhalb des nachgebildeten Bereichs kein Band (Schwellen nr 48)', () => {
  test('sehr unruhiges Video: was gezeigt wird, enthält den echten Fehler — sonst kein Wert', async () => {
    // Künstlicher Läufer mit 75 px Rauschen: weit über den 25 px, die das Band nachbildet
    const d = syntheticRunner({ frameRate: 60, noisePx: 75, seed: 5 })
    const e = analyzeGait(d.t, d.frames)
    if (!e.ok) throw new Error(e.reason)
    const band = await errorBandForVideo(e.frameRate, e.noiseFootPx / e.legLengthPx, { runs: 8, kinematics: true })
    const r = gaitReport(e, band, { speedMs: 3.4 })
    if (r.cadence.shown) expect(Math.abs(r.cadence.value - d.truth.stepsPerMin)).toBeLessThanOrEqual(r.cadence.band)
    expect(r.cadence).toEqual({ shown: false, reason: 'no_band' })
    expect(r.stepLength).toEqual({ shown: false, reason: 'no_band' })
    expect(r.footStrike.shown).toBe(false)
    expect(r.contactTime.shown).toBe(false)
    expectNoBand(band)
    expect(Object.values(band.kin!).every(Number.isNaN)).toBe(true)
    expect(Object.values(band.section95!).every(Number.isNaN)).toBe(true)
    for (const x of [band.stepAsym95, band.stepSd95Ms, band.toeOff95Pct]) expect(x).toBeNaN()
    const k = gaitKinematics(d.t, d.frames, kinematicsInput(e))
    const p = gaitProfile({ view: 'side', fps: e.effectiveFrameRate, seekTiming: false, speedMs: 3.4, side: { analysis: e, report: r, band, kin: k } })
    for (const m of PRO_ORDER) expect(p.metrics[m].shown, m).toBe(false)
    expect(p.sections).toEqual([])
    const g = gaitEntry(r, { id: 'x', now: '2026-12-22T10:00:00.000Z', speedKmh: 12 }).gait
    expect([g.cadence, g.contactTimeMs, g.footStrike, g.stepLengthM]).toEqual([null, null, null, null])
  })

  test('ohne Rauschwert, mit zu großem Rauschen oder zu vielen Störungen: kein Band (Seite und vorn)', async () => {
    const opts = { probeRuns: 1, runs: 1, seed: 5 }
    for (const noise of [NaN, 0.3]) {
      expectNoBand(await errorBandForVideo(60, noise, opts))
      const f = await errorBandFrontal(60, noise, opts)
      expect([f.noisePx, f.cadence95, f.stepAsym95, f.stepSd95Ms, f.pelvic95].every(Number.isNaN)).toBe(true)
      expect(f.found).toBe(0)
    }
    for (const conditions of [{ dropShare: 0.51 }, { lowVisShare: 0.61 }, { jitter: 0.46 }]) {
      expectNoBand(await errorBandForVideo(60, 0.01, { ...opts, conditions }))
      expect((await errorBandFrontal(60, 0.004, { ...opts, conditions })).cadence95).toBeNaN()
    }
    // an der Grenze selbst wird noch gerechnet
    const edge = await errorBandForVideo(60, 0.01, { ...opts, conditions: { dropShare: 0.5, lowVisShare: 0.6, jitter: 0.45 } })
    expect(Number.isFinite(edge.noisePx)).toBe(true)
  })
})

test.describe('Laufanalyse: schräge Kamera von vorn (Schwellen nr 47)', () => {
  const frontal = () => {
    const d = syntheticRunner({ frameRate: 60, noisePx: 3, seed: 7, yaw: -90, treadmill: true, pelvicDrop: 4 })
    const f = analyzeFrontal(d.t, d.frames)
    if (!f.ok) throw new Error(f.reason)
    const band = { frameRate: 60, noisePx: 1, runs: 0, found: 0, cadence95: 0.7, stepAsym95: 3, stepSd95Ms: 20, pelvic95: 0.7, conditions: { dropShare: 0, jitter: 0, lowVisShare: 0 } }
    return { view: 'front' as const, fps: f.effectiveFrameRate, seekTiming: false, frontal: { analysis: f, band } }
  }

  test('Anteil für die Vergrößerung: 0,9/0,65 − 1 (breite Schultern), nicht nur 19 %', () => {
    expect(FRONTAL_PERSPECTIVE_SHARE).toBeCloseTo(0.9 / 0.65 - 1, 12)
  })

  test('selbst gewählt «von vorn», aber Schultern unter 0,65 Rumpflängen: kein Beckenwert', () => {
    const low = gaitProfile({ ...frontal(), hipRatio: 0.4, shoulderRatio: 0.64 }).metrics.pelvicObliquity
    expect(low).toEqual({ shown: false, reason: 'view', unit: 'deg' })
    for (const shoulderRatio of [0.65, 0.8, NaN, undefined]) {
      expect(gaitProfile({ ...frontal(), hipRatio: 0.4, shoulderRatio }).metrics.pelvicObliquity.shown, String(shoulderRatio)).toBe(true)
    }
  })

  test('der Bildschirm gibt das Schulterverhältnis mit', () => {
    const src = readFileSync('src/features/motion/RunAnalysisScreen.tsx', 'utf8')
    const calls = src.split('\n').filter((l) => l.includes('gaitProfile({'))
    expect(calls).toHaveLength(2)
    for (const l of calls) expect(l).toContain('shoulderRatio: ev.detected.shoulderRatio')
  })

  test('der Text nennt die eigene Regel mit 39 % in allen 8 Sprachen', () => {
    for (const lang of ['de', 'en', 'es', 'fr', 'nl', 'sv', 'da', 'nb']) {
      const sub = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8')).gait.pelvic.sub as string
      expect(sub, lang).toContain('KYDON')
      expect(sub, lang).toContain('39 %')
      expect(sub, lang).not.toContain('19 %')
      expect(sub, lang).toContain('{{n}}')
    }
  })
})

test.describe('Laufanalyse: Fehlerband aus wenigen Durchläufen', () => {
  test('Schranke nach Rang: k = ⌈0,95·(n+1)⌉, Abdeckung k/(n+1)', () => {
    const v = (n: number) => Array.from({ length: n }, (_, i) => (i % 2 ? -1 : 1) * (i + 1))
    expect(bound95(v(8))).toBe(8)
    expect(boundCoverage(8)).toBeCloseTo(8 / 9, 12)
    expect(bound95(v(24))).toBe(24)
    expect(boundCoverage(BAND_RUNS)).toBeCloseTo(0.96, 12)
    expect(bound95(v(39))).toBe(38)
    expect(boundCoverage(39)).toBeCloseTo(0.95, 12)
    expect(bound95([NaN, 2, -3])).toBe(3)
    expect(Number.isNaN(bound95([]))).toBe(true)
  })

  test('Befund: Perzentil aus 8 Durchläufen deckt nur etwa 85 % ab, die Schranke aus 24 mindestens 95 %', () => {
    const r = rng(17)
    const trials = 4000
    let p8 = 0
    let b24 = 0
    for (let k = 0; k < trials; k++) {
      const runs8 = Array.from({ length: 8 }, () => r.normal())
      const runs24 = Array.from({ length: 24 }, () => r.normal())
      const next = Math.abs(r.normal())
      if (next <= percentile(runs8.map(Math.abs), 95)) p8++
      if (next <= bound95(runs24)) b24++
    }
    expect(p8 / trials).toBeGreaterThan(0.8)
    expect(p8 / trials).toBeLessThan(0.9)
    expect(b24 / trials).toBeGreaterThan(0.95)
  })
})

test.describe('Laufanalyse: Zeitbasis', () => {
  test('doppelte Zeitstempel raus, Lücken gezählt, wirksame Bildrate', () => {
    const t: number[] = []
    for (let i = 0; i < 300; i++) if (i < 100 || i >= 110) t.push(i / 60)
    t.splice(50, 0, t[49]) // dasselbe Bild zweimal
    const tb = gaitTimebase({ t, timing: 'frame' })!
    expect(tb.duplicates).toBe(1)
    expect(tb.gaps).toBe(1)
    expect(tb.missingFrames).toBe(10)
    expect(tb.nominalFps).toBeCloseTo(60, 5)
    expect(tb.effectiveFps).toBeCloseTo(289 / (299 / 60), 3)
    expect(tb.missingShare).toBeCloseTo(10 / 300, 5)
    expect(tb.variable).toBe(false)
    expect(intervalsOf(tb)).toHaveLength(tb.t.length - 1)
  })

  test('Bildzahl laut Datei zählt, auch wenn die Abstände gleichmäßig sind', () => {
    const t = Array.from({ length: 200 }, (_, i) => i / 30)
    expect(gaitTimebase({ t, timing: 'frame', containerFrames: 240 })!.missingFrames).toBe(40)
  })

  test('fehlende Bilder: der Anteil stimmt auch, wenn mehr als die Hälfte fehlt', () => {
    for (const fps of [30, 60, 120])
      for (const drop of [0, 0.1, 0.3, 0.45, 0.55, 0.6, 0.7, 0.8]) {
        const r = rng(100 * drop + fps)
        const t = Array.from({ length: 1200 }, (_, i) => i / fps).filter(() => r.uniform() >= drop)
        const tb = gaitTimebase({ t, timing: 'frame' })!
        // Wahrheit: was zwischen erstem und letztem gelesenen Bild fehlt
        const all = Math.round((t[t.length - 1] - t[0]) * fps) + 1
        expect(tb.missingShare, `${fps} B/s, ${drop}`).toBeCloseTo(1 - t.length / all, 2)
        expect(tb.nominalFps, `${fps} B/s, ${drop}`).toBeCloseTo(fps, 3)
        expect(tb.variable, `${fps} B/s, ${drop}`).toBe(false)
      }
  })

  test('schwankende Bildrate ist kein Bildausfall', () => {
    for (const spread of [0.05, 0.2, 0.3]) {
      const r = rng(5)
      let x = 0
      const t = Array.from({ length: 400 }, () => (x += (1 / 30) * (1 + r.uniform(-spread, spread))))
      const tb = gaitTimebase({ t, timing: 'frame' })!
      expect(tb.missingShare, `${spread}`).toBeLessThan(0.01)
      expect(tb.nominalFps, `${spread}`).toBeGreaterThan(28)
      expect(tb.nominalFps, `${spread}`).toBeLessThan(33)
    }
  })

  test('abschnittsweise wechselnde Bildrate ist kein Bildausfall', () => {
    for (const [slow, fast] of [[30, 60], [60, 120], [25, 50], [30, 120]])
      for (const share of [0.05, 0.1, 0.15, 0.2, 0.3])
        for (const blocks of [1, 4]) {
          // Bekannte Grenze: sind die schnellen Abstände in der Mehrheit, hält der Median die langsamen für Lücken
          if (share * fast >= 0.45 * (share * fast + (1 - share) * slow)) continue
          // Zeitanteil `share` mit hoher Rate, in `blocks` Abschnitten; kein Bild fehlt
          const t = [0]
          while (t[t.length - 1] < 8) {
            const x = t[t.length - 1]
            const phase = ((x * blocks) / 8) % 1
            t.push(x + 1 / (phase >= 0.4 && phase < 0.4 + share ? fast : slow))
          }
          const name = `${slow}/${fast}, ${share}, ${blocks}`
          expect(gaitTimebase({ t, timing: 'frame' })!.missingShare, name).toBeLessThan(0.02)
          expect(gaitTimebase({ t, timing: 'frame', containerFrames: t.length })!.missingShare, name).toBeLessThan(0.02)
        }
  })

  test('belegt die Bildzahl der Datei Vollständigkeit, gelten kurze Abstände nicht als Raster', () => {
    // 30 B/s mit zwei Bildern hoher Rate nach jedem fünften Bild, alle Bilder gelesen
    const t = [0]
    for (let i = 0; i < 300; i++) t.push(t[t.length - 1] + ([0, 2].includes(i % 5) ? 1 / 60 : 1 / 30))
    expect(gaitTimebase({ t, timing: 'frame', containerFrames: t.length })!.missingShare).toBe(0)
  })

  test('über die Hälfte fehlt, Zeitstempel auf 1 ms gerundet: der Anteil stimmt', () => {
    for (const fps of [60, 120])
      for (const drop of [0.6, 0.7]) {
        const r = rng(100 * drop + fps)
        const t = Array.from({ length: 1200 }, (_, i) => Math.round((1000 * i) / fps) / 1000).filter(() => r.uniform() >= drop)
        const all = Math.round((t[t.length - 1] - t[0]) * fps) + 1
        expect(gaitTimebase({ t, timing: 'frame' })!.missingShare, `${fps} B/s, ${drop}`).toBeCloseTo(1 - t.length / all, 1)
      }
  })

  test('schwankende Abstände heißen variabel', () => {
    const r = rng(3)
    let x = 0
    const t = Array.from({ length: 200 }, () => (x += (1 / 30) * (1 + r.uniform(-0.2, 0.2))))
    const tb = gaitTimebase({ t, timing: 'frame' })!
    expect(tb.variable).toBe(true)
    expect(tb.jitter).toBeGreaterThan(0.05)
  })

  test('Zeitlupe: Metadaten rechnen um, die Angabe des Nutzers hat Vorrang, ohne Angabe nichts', () => {
    const t = Array.from({ length: 240 }, (_, i) => i / 30) // Datei 30 B/s
    const meta = gaitTimebase({ t, timing: 'frame', captureFpsMeta: 240 })!
    expect(meta.slowSource).toBe('metadata')
    expect(meta.slowFactor).toBeCloseTo(8, 5)
    expect(meta.durationS).toBeCloseTo(239 / 240, 5)
    expect(meta.nominalFps).toBeCloseTo(240, 3)
    const user = gaitTimebase({ t, timing: 'frame', captureFpsMeta: 240, captureFpsUser: 120 })!
    expect(user.slowSource).toBe('user')
    expect(user.slowFactor).toBeCloseTo(4, 5)
    const none = gaitTimebase({ t, timing: 'frame' })!
    expect(none.slowFactor).toBe(1)
    // 30,0 statt 29,97 ist Rundung, keine Zeitlupe
    expect(gaitTimebase({ t, timing: 'frame', captureFpsMeta: 30 })!.slowSource).toBe('none')
  })

  test('Zeitlupe vermuten: Beinbewegung zu langsam für Laufen', () => {
    expect(slowMotionSuspect(0.18, 30)).toEqual({ suspect: true, candidates: [120, 240] })
    expect(slowMotionSuspect(1.4, 30).suspect).toBe(false)
  })
})

/** Kleiner MP4-Bauer für die Prüfung: Kasten = Größe, Typ, Inhalt. */
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const str = (s: string) => Array.from(s, (c) => c.charCodeAt(0))
const box = (type: string, ...body: number[][]) => {
  const b = body.flat()
  return [...u32(8 + b.length), ...str(type), ...b]
}
const f32 = (x: number) => {
  const v = new DataView(new ArrayBuffer(4))
  v.setFloat32(0, x)
  return [v.getUint8(0), v.getUint8(1), v.getUint8(2), v.getUint8(3)]
}
const mdhd0 = (timescale: number, duration: number) => box('mdhd', [0, 0, 0, 0], u32(0), u32(0), u32(timescale), u32(duration), [0, 0, 0, 0])
const mdhd1 = (timescale: number, duration: number) => box('mdhd', [1, 0, 0, 0], u32(0), u32(0), u32(0), u32(0), u32(timescale), u32(0), u32(duration), [0, 0, 0, 0])
const hdlr = (kind: string) => box('hdlr', [0, 0, 0, 0], u32(0), str(kind), u32(0), u32(0), u32(0), [0])
const stts = (runs: [number, number][]) => box('stts', [0, 0, 0, 0], u32(runs.length), ...runs.map(([c, d]) => [...u32(c), ...u32(d)]))
const trak = (kind: string, mdhd: number[], runs: [number, number][]) => box('trak', box('mdia', mdhd, hdlr(kind), box('minf', box('stbl', stts(runs)))))
const androidMeta = (fps: number, withVersion: boolean) =>
  box(
    'meta',
    withVersion ? [0, 0, 0, 0] : [],
    hdlr('mdta'),
    box('keys', [0, 0, 0, 0], u32(2), box('mdta', str('com.android.version')), box('mdta', str('com.android.capture.fps'))),
    box('ilst', [...u32(8 + 8 + 12), ...u32(2), ...box('data', u32(23), u32(0), f32(fps))]),
  )

test.describe('Laufanalyse: Zeitangaben aus der Datei (MP4/MOV)', () => {
  test('Bildrate, Bildzahl, gleichmäßig — mdhd Fassung 0, Tonspur wird übergangen', () => {
    const moov = box('moov', trak('soun', mdhd0(48000, 480000), [[100, 1024]]), trak('vide', mdhd0(90000, 900000), [[300, 3000]]))
    const m = parseMp4Timing(Uint8Array.from(moov))
    expect(m.video).not.toBeNull()
    expect(m.video!.fps).toBeCloseTo(30, 5)
    expect(m.video!.sampleCount).toBe(300)
    expect(m.video!.durationS).toBeCloseTo(10, 5)
    expect(m.video!.variable).toBe(false)
    expect(m.captureFps).toBeNull()
    expect(framesUpTo(m.video!, 5)).toBe(151)
  })

  test('variable Bildrate und mdhd Fassung 1', () => {
    const m = parseMp4Timing(Uint8Array.from(box('moov', trak('vide', mdhd1(600, 6000), [[100, 20], [50, 40], [100, 20]]))))
    expect(m.video!.variable).toBe(true)
    expect(m.video!.minDeltaS).toBeCloseTo(20 / 600, 6)
    expect(m.video!.maxDeltaS).toBeCloseTo(40 / 600, 6)
    expect(m.video!.sampleCount).toBe(250)
  })

  for (const withVersion of [true, false]) {
    test(`Android-Zeitlupe: Aufnahmerate aus meta/keys/ilst (${withVersion ? 'mit' : 'ohne'} Fassungsfeld)`, () => {
      const moov = box('moov', trak('vide', mdhd0(90000, 900000), [[300, 3000]]), box('udta', androidMeta(240, withVersion)))
      expect(parseMp4Timing(Uint8Array.from(moov)).captureFps).toBeCloseTo(240, 3)
    })
  }

  test('kaputte Datei: kein Absturz, nichts erfunden', () => {
    const moov = box('moov', trak('vide', mdhd0(90000, 900000), [[300, 3000]]))
    const cut = Uint8Array.from(moov.slice(0, moov.length - 10))
    expect(() => parseMp4Timing(cut)).not.toThrow()
    expect(parseMp4Timing(Uint8Array.from([1, 2, 3])).video).toBeNull()
  })

  test('moov wird über die Köpfe der obersten Ebene gefunden', async () => {
    const file = Uint8Array.from([...box('ftyp', str('isom')), ...box('mdat', new Array(1000).fill(0)), ...box('moov', trak('vide', mdhd0(600, 600), [[30, 20]]))])
    const at = await locateMoov(file.byteLength, async (o, l) => file.slice(o, o + l))
    expect(at).toEqual({ offset: 8 + 4 + 8 + 1000, length: file.byteLength - (8 + 4 + 8 + 1000) })
  })
})

test.describe('Laufanalyse: Gelenkwinkel (Handrechnung)', () => {
  test('Segment- und Gelenkwinkel', () => {
    // x vorn, y oben
    expect(segmentAngle({ x: 0, y: 0 }, { x: 0, y: -1 })).toBeCloseTo(0, 9)
    expect(segmentAngle({ x: 0, y: 0 }, { x: 1, y: -1 })).toBeCloseTo(45, 9)
    expect(segmentAngle({ x: 0, y: 0 }, { x: -1, y: -1 })).toBeCloseTo(-45, 9)
    expect(uprightAngle({ x: 0, y: 0 }, { x: 1, y: Math.sqrt(3) })).toBeCloseTo(30, 9)
    // Oberschenkel 30° vor, Unterschenkel 30° hinter der Senkrechten: Knie 60° gebeugt
    const hip = { x: 0, y: 0 }
    const knee = { x: Math.sin(Math.PI / 6), y: -Math.cos(Math.PI / 6) }
    const ankle = { x: knee.x - Math.sin(Math.PI / 6), y: knee.y - Math.cos(Math.PI / 6) }
    expect(jointFlexion(hip, knee, ankle)).toBeCloseTo(60, 9)
    expect(jointFlexion(hip, { x: 0, y: -1 }, { x: 0, y: -2 })).toBeCloseTo(0, 9)
    expect(interiorAngle({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 })).toBeCloseTo(90, 9)
    expect(Number.isNaN(segmentAngle({ x: 0, y: 0 }, { x: 0, y: 0 }))).toBe(true)
    expect(Number.isNaN(jointFlexion(hip, hip, ankle))).toBe(true)
    expect(Number.isNaN(interiorAngle(hip, knee, { x: NaN, y: 0 }))).toBe(true)
  })

  test('Umstellung auf das Skelettmodul: dieselben Winkel wie die geschlossene Formel (Achsen x vorn, y oben)', () => {
    // Vor R12.4 rechnete gaitKinematics selbst mit atan2; die Hüllen um
    // src/domain/skeleton müssen dieselben Zahlen und Vorzeichen liefern.
    const r = rng(21)
    const P = () => ({ x: 100 * r.normal(), y: 100 * r.normal() })
    const deg = (v: number) => (v * 180) / Math.PI
    for (let k = 0; k < 300; k++) {
      const a = P()
      const b = P()
      const c = P()
      expect(segmentAngle(a, b)).toBeCloseTo(deg(Math.atan2(b.x - a.x, -(b.y - a.y))), 9)
      expect(uprightAngle(a, b)).toBeCloseTo(deg(Math.atan2(b.x - a.x, b.y - a.y)), 9)
      let f = deg(Math.atan2(b.x - a.x, -(b.y - a.y))) - deg(Math.atan2(c.x - b.x, -(c.y - b.y)))
      while (f > 180) f -= 360
      while (f <= -180) f += 360
      expect(jointFlexion(a, b, c)).toBeCloseTo(f, 9)
      const ux = a.x - b.x
      const uy = a.y - b.y
      const vx = c.x - b.x
      const vy = c.y - b.y
      expect(interiorAngle(a, b, c)).toBeCloseTo(deg(Math.acos((ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy)))), 9)
    }
  })

  test('Spanne einer verrauschten Schwingung: je Zyklus und gemeinsam über alle Zyklen', () => {
    const r = rng(4)
    const t = Array.from({ length: 600 }, (_, i) => i / 60)
    const y = t.map((x) => 2 * Math.sin(2 * Math.PI * x) + 0.3 * x + 0.8 * r.normal())
    // Drift fällt heraus, Spanne 4
    expect(Math.abs(periodicRange(t, y, 2, 3, 2) - 4)).toBeLessThan(1.5)
    const cycles: [number, number][] = Array.from({ length: 8 }, (_, k) => [k + 1, k + 2])
    expect(Math.abs(pooledPeriodicRange(t, y, cycles, 2) - 4)).toBeLessThan(0.4)
  })
})

test.describe('Laufanalyse: Bewegung über den Schrittzyklus (Seitenansicht)', () => {
  for (const fps of [60, 240]) {
    test(`gemessene Winkel nahe der Wahrheit, ${fps} B/s`, () => {
      const { d, e } = side(fps)
      const k = gaitKinematics(d.t, d.frames, kinematicsInput(e))
      const truth = truthKinematics({ ...RUNNER_DEFAULTS, frameRate: fps, noisePx: 3, seed: 7 })
      const tn = e.nearSide === 'L' ? truth.near : truth.far
      expect(k.levelSource).toBe('ground')
      expect(k.near.summary.kneeSwingMax.n).toBeGreaterThanOrEqual(5)
      expect(Math.abs(k.near.summary.kneeSwingMax.mean - tn.summary.kneeSwingMax.mean)).toBeLessThan(3)
      expect(Math.abs(k.near.summary.thighBackMax.mean - tn.summary.thighBackMax.mean)).toBeLessThan(3)
      expect(Math.abs(k.near.summary.thighForwardMax.mean - tn.summary.thighForwardMax.mean)).toBeLessThan(5)
      expect(Math.abs(k.near.summary.trunkMean.mean - tn.summary.trunkMean.mean)).toBeLessThan(2)
      expect(Math.abs(k.near.summary.armRange.mean - tn.summary.armRange.mean)).toBeLessThan(4)
      // Kurven: 51 Punkte, Mittel endlich
      expect(k.near.curves.knee.mean).toHaveLength(51)
      expect(Array.from(k.near.curves.knee.mean).every(Number.isFinite)).toBe(true)
    })
  }

  test('Rumpfneigung, die im Video zunimmt, wird erkannt (erste gegen zweite Hälfte); gleichbleibende nicht', async () => {
    // Band wie im Bildschirm: mit Kinematik und dem Kettenfehler für Abschnitte
    const band = await errorBandForVideo(120, 0.01, { kinematics: true })
    expect(band.section95?.trunkMean).toBeGreaterThan(0)
    const prof = (drift: number) => {
      const { d, e } = side(120, { trunkLeanDrift: drift })
      const k = gaitKinematics(d.t, d.frames, kinematicsInput(e))
      return gaitProfile({ view: 'side', fps: e.effectiveFrameRate, seekTiming: false, side: { analysis: e, report: gaitReport(e, band), band, kin: k } })
    }
    const trunk = prof(1).sections.find((s) => s.metric === 'trunkMean')
    expect(trunk).toBeDefined()
    expect(trunk!.diff).toBeGreaterThan(2)
    expect(trunk!.beyondError).toBe(true)
    for (const s of prof(0).sections) expect(s.beyondError, s.metric).toBe(false)
  })

  test('ohne Kettenfehler für Abschnitte kein Abschnittsvergleich (Schwelle aus der Streuung allein ist zu klein)', () => {
    const { d, e } = side(120)
    const k = gaitKinematics(d.t, d.frames, kinematicsInput(e))
    const p = gaitProfile({ view: 'side', fps: e.effectiveFrameRate, seekTiming: false, side: { analysis: e, report: gaitReport(e, tightBand(120)), band: tightBand(120), kin: k } })
    expect(p.sections).toEqual([])
  })

  test('Abschnitte: Schwelle 1,96·√(SE₁²+SE₂²), bei Zeiten nie unter einem Bildintervall', () => {
    const c = compareSections([10, 11, 12, 11], [14, 15, 16, 15])!
    const se = Math.sqrt(2 / 3) / 2
    expect(c.threshold).toBeCloseTo(1.96 * Math.hypot(se, se), 9)
    expect(c.diff).toBeCloseTo(4, 9)
    expect(c.beyondError).toBe(true)
    expect(compareSections([250, 250, 250], [252, 252, 252], 8.3)!.beyondError).toBe(false)
    expect(compareSections([1, 2], [3, 4, 5])).toBeNull()
  })
})

test.describe('Laufanalyse: Schrittzeiten und Seitenunterschied', () => {
  test('ein Seitenunterschied von 10 % wird gemessen und liegt über der Messunsicherheit', () => {
    const { d, e } = side(120, { stepAsymmetry: 0.05 })
    const st = stepTiming(e.steps, e.stepTime)
    const truth = (100 * (d.truth.stepAfter.L - d.truth.stepAfter.R)) / d.truth.stepTime
    expect(truth).toBeCloseTo(10, 5)
    expect(Math.abs(st.asymmetryPct - truth)).toBeLessThan(4)
    expect(st.asymmetryStat95).toBeGreaterThan(0)
    expect(Math.abs(st.asymmetryPct)).toBeGreaterThan(st.asymmetryStat95)
  })

  test('gleichmäßiger Läufer: Streuung der Schrittzeit unter der Messgrenze', () => {
    const { e } = side(60)
    const p = gaitProfile({ view: 'side', fps: e.effectiveFrameRate, seekTiming: false, side: { analysis: e, report: gaitReport(e, tightBand(60)), band: tightBand(60, { stepSd95Ms: 25, stepAsym95: 4 }), kin: null } })
    const sd = p.metrics.stepSd
    expect(sd.shown).toBe(true)
    if (sd.shown) expect(sd.belowFloor).toBe(true)
  })
})

test.describe('Laufanalyse: Ansicht erkennen', () => {
  test('seitlich, von vorn, von hinten, schräg; Laufband gegen quer durchs Bild', () => {
    const v = (extra: Parameters<typeof syntheticRunner>[0]) => gaitView(syntheticRunner({ frameRate: 60, noisePx: 2, seed: 3, ...extra }).frames)
    expect(v({ yaw: 0 }).view).toBe('side')
    expect(v({ yaw: 90, treadmill: true }).view).toBe('front')
    expect(v({ yaw: -90, treadmill: true }).view).toBe('back')
    expect(v({ yaw: 45, treadmill: true }).view).toBe('oblique')
    expect(v({ yaw: 0, treadmill: true }).motion).toBe('stays')
    expect(v({ yaw: 0, cameraFollows: false, duration: 3 }).motion).toBe('crosses')
  })
})

test.describe('Laufanalyse: von vorn und von hinten', () => {
  for (const yaw of [90, -90]) {
    test(`Schrittfrequenz, Seitenunterschied und Becken ${yaw > 0 ? 'von vorn' : 'von hinten'}`, () => {
      const d = syntheticRunner({ frameRate: 120, noisePx: 3, seed: 7, yaw, treadmill: true, pelvicDrop: 4, stepAsymmetry: 0.05 })
      const f = analyzeFrontal(d.t, d.frames)
      expect(f.ok).toBe(true)
      if (!f.ok) return
      expect(Math.abs(f.cadence.value - 60 / d.truth.stepTime)).toBeLessThan(1)
      expect(Math.abs(f.timing.asymmetryPct - 10)).toBeLessThan(4)
      expect(Math.abs(f.pelvicRange.value - d.truth.pelvicRange)).toBeLessThan(1.5)
    })
  }

  test('Seitenansicht durch die Kette von vorn ergibt nichts Brauchbares — deshalb sperrt das Profil', () => {
    expect(gateMetric('pelvicObliquity', 'side', 60, false)).toBe('view')
    expect(gateMetric('kneeSwingMax', 'front', 60, false)).toBe('view')
    expect(gateMetric('kneeSwingMax', 'oblique', 60, false)).toBe('oblique')
  })

  test('Fehlerband von vorn ist endlich und klein am gleichmäßigen Läufer', async () => {
    const b = await errorBandFrontal(60, 0.004, { probeRuns: 1, runs: 4, seed: 9 })
    expect(b.found).toBe(4)
    expect(b.cadence95).toBeLessThan(1.5)
    expect(b.pelvic95).toBeLessThan(2)
  })
})

test.describe('Laufanalyse: was je Kennzahl gezeigt wird', () => {
  test('jede Kennzahl hat Voraussetzungen und eine Einheit', () => {
    for (const m of PRO_ORDER) {
      expect(METRIC_REQUIREMENTS[m].views.length).toBeGreaterThan(0)
      expect(METRIC_REQUIREMENTS[m].unit).toBeTruthy()
    }
  })

  test('Gründe: Bildrate, fehlende Bilder, Suchschritte', () => {
    expect(gateMetric('contactTime', 'side', 30, false)).toBe('frame_rate')
    expect(gateMetric('contactTime', 'side', 60, false, 120)).toBe('missing_frames')
    expect(gateMetric('contactTime', 'side', 240, true)).toBe('seek_timing')
    expect(gateMetric('kneeContact', 'side', 30, false)).toBe('frame_rate')
    expect(gateMetric('kneeSwingMax', 'side', 30, false)).toBeNull()
  })

  test('Seitenansicht 240 B/s: Zeiten, Winkel, Flugzeit = Schrittzeit − Kontaktzeit, Kurven', () => {
    const { d, e } = side(240)
    const k = gaitKinematics(d.t, d.frames, kinematicsInput(e))
    const band = tightBand(240, { kin: { kneeContact: 3, kneeStanceMax: 3, kneeSwingMax: 2, thighForwardMax: 3, thighBackMax: 3, trunkMean: 3, pelvisRangeRel: 0.01, armRange: 3, elbowMean: 1 }, stepAsym95: 4, stepSd95Ms: 25 })
    const report = gaitReport(e, band, { speedMs: 3.4 })
    const p = gaitProfile({ view: 'side', fps: e.effectiveFrameRate, seekTiming: false, speedMs: 3.4, side: { analysis: e, report, band, kin: k } })
    for (const m of ['cadence', 'stepLength', 'contactTime', 'flightTime', 'footStrike', 'kneeContact', 'kneeSwingMax', 'thighBackMax', 'trunkMean', 'pelvisRangeRel', 'armRange', 'stepAsym', 'stepSd'] as const) {
      expect(p.metrics[m].shown, m).toBe(true)
    }
    expect(p.metrics.pelvicObliquity.shown).toBe(false)
    const ct = p.metrics.contactTime
    const fl = p.metrics.flightTime
    const cad = p.metrics.cadence
    if (ct.shown && fl.shown && cad.shown) {
      expect(fl.value).toBeCloseTo(60000 / cad.value - ct.value, 6)
      expect(fl.band).toBeGreaterThanOrEqual(1000 / 240)
      // Wahrheit: Flugzeit = Schrittzeit − Kontaktzeit des künstlichen Läufers
      expect(Math.abs(fl.value - 1000 * (d.truth.stepTime - d.truth.contactTime))).toBeLessThan(40)
    }
    expect(shownCurves(p)).toEqual(['knee', 'thigh', 'trunk', 'arm'])
  })

  test('Seitenansicht 30 B/s: Kontaktzeit, Flugzeit, Fußaufsatz und Knie beim Aufsatz mit Grund ausgelassen', () => {
    const { d, e } = side(30)
    const k = gaitKinematics(d.t, d.frames, kinematicsInput(e))
    const band = tightBand(30, { kin: { kneeSwingMax: 2, thighBackMax: 3, thighForwardMax: 3, kneeStanceMax: 3, trunkMean: 3, pelvisRangeRel: 0.01, armRange: 3, elbowMean: 1, kneeContact: 8 } })
    const p = gaitProfile({ view: 'side', fps: e.effectiveFrameRate, seekTiming: false, side: { analysis: e, report: gaitReport(e, band), band, kin: k } })
    for (const m of ['contactTime', 'flightTime', 'footStrike', 'kneeContact'] as const) {
      const v = p.metrics[m]
      expect(v.shown, m).toBe(false)
      if (!v.shown) expect(v.reason).toBe('frame_rate')
    }
    expect(p.metrics.kneeSwingMax.shown).toBe(true)
    expect(p.metrics.stepLength.shown).toBe(false)
  })

  test('ohne Kinematik im Fehlerband werden keine Winkel ohne Band gezeigt', () => {
    const { d, e } = side(60)
    const k = gaitKinematics(d.t, d.frames, kinematicsInput(e))
    const p = gaitProfile({ view: 'side', fps: e.effectiveFrameRate, seekTiming: false, side: { analysis: e, report: gaitReport(e, tightBand(60)), band: tightBand(60), kin: k } })
    const v = p.metrics.kneeSwingMax
    expect(v.shown).toBe(false)
    if (!v.shown) expect(v.reason).toBe('no_band')
  })

  test('von hinten: nur Frequenz, Seiten und Becken; Becken-Band mit Perspektiv-Anteil', async () => {
    const d = syntheticRunner({ frameRate: 60, noisePx: 3, seed: 7, yaw: -90, treadmill: true, pelvicDrop: 4 })
    const f = analyzeFrontal(d.t, d.frames)
    if (!f.ok) throw new Error(f.reason)
    const fb = { frameRate: 60, noisePx: 1, runs: 0, found: 0, cadence95: 0.7, stepAsym95: 3, stepSd95Ms: 20, pelvic95: 0.7, conditions: { dropShare: 0, jitter: 0, lowVisShare: 0 } }
    const p = gaitProfile({ view: 'back', fps: f.effectiveFrameRate, seekTiming: false, frontal: { analysis: f, band: fb } })
    expect(p.metrics.cadence.shown).toBe(true)
    expect(p.metrics.stepAsym.shown).toBe(true)
    const pel = p.metrics.pelvicObliquity
    expect(pel.shown).toBe(true)
    if (pel.shown) expect(pel.band).toBeCloseTo(Math.hypot(0.7, FRONTAL_PERSPECTIVE_SHARE * pel.value), 9)
    for (const m of ['contactTime', 'footStrike', 'kneeSwingMax', 'trunkMean'] as const) {
      const v = p.metrics[m]
      expect(v.shown).toBe(false)
      if (!v.shown) expect(v.reason).toBe('view')
    }
    expect(p.curves).toBeNull()
  })

  test('zwei Videos vergleichen: nur gemeinsam gezeigte Kennzahlen, Schwelle aus beiden Bändern', () => {
    const mk = (): GaitProfile => ({
      view: 'side',
      fps: 60,
      metrics: Object.fromEntries(PRO_ORDER.map((m) => [m, { shown: false, reason: 'view', unit: METRIC_REQUIREMENTS[m].unit }])) as GaitProfile['metrics'],
      sides: null,
      curves: null,
      toeOffPct: NaN,
      sections: [],
    })
    const a = mk()
    const b = mk()
    a.metrics.cadence = { shown: true, value: 170, band: 1, n: 20, unit: 'spm' }
    b.metrics.cadence = { shown: true, value: 174, band: 1.5, n: 20, unit: 'spm' }
    const c = compareProfiles(a, b)
    expect(c).toHaveLength(1)
    expect(c[0].threshold).toBeCloseTo(Math.hypot(1, 1.5), 9)
    expect(c[0].beyondError).toBe(true)
    b.metrics.cadence = { shown: true, value: 171, band: 1.5, n: 20, unit: 'spm' }
    expect(compareProfiles(a, b)[0].beyondError).toBe(false)
  })
})

test.describe('Laufanalyse: Band der Winkel bei wenigen Doppelschritten (R12.19e)', () => {
  test('t-Quantil statt 1,96: Tabellenwerte, Übergang über 30, Band bei 3 und bei 7 Doppelschritten', () => {
    expect(studentT975(1)).toBeCloseTo(12.706, 3)
    expect(studentT975(2)).toBeCloseTo(4.303, 3)
    expect(studentT975(6)).toBeCloseTo(2.447, 3)
    expect(studentT975(30)).toBeCloseTo(2.042, 3)
    // Näherung über 30: stetig an die Tabelle, gegen 1,96
    expect(studentT975(31)).toBeGreaterThan(2.03)
    expect(studentT975(31)).toBeLessThan(2.042)
    expect(studentT975(120)).toBeCloseTo(1.98, 2)
    expect(studentT975(0)).toBeNaN()
    // Band = hypot(Kettenfehler, t(n−1)·sd/√n); bei 3 Doppelschritten 4,30 statt 1,96
    expect(meanBand(2, 3, 3)).toBeCloseTo(Math.hypot(2, (4.303 * 3) / Math.sqrt(3)), 3)
    expect(meanBand(2, 3, 7)).toBeCloseTo(Math.hypot(2, (2.447 * 3) / Math.sqrt(7)), 3)
    // Ein Wert: keine Streuung, nur der Kettenfehler; ohne Kettenfehler kein Band (NaN → nicht gezeigt)
    expect(meanBand(2, NaN, 1)).toBe(2)
    expect(meanBand(undefined, 3, 7)).toBeNaN()
    expect(MIN_CYCLES).toBe(3)
  })

  test('gezeigtes Winkelband am künstlichen Läufer mit 3 Doppelschritten ist breiter als mit 1,96', () => {
    // 3,0 s: das kameranahe Bein zeigt genau 3 Doppelschritte (2,6 s: 2 — dann wird nichts gezeigt).
    for (const [duration, n] of [[2.6, 2], [3.0, 3]] as const) {
      const d2 = syntheticRunner({ ...RUNNER_DEFAULTS, frameRate: 120, duration, seed: 5 })
      const e2 = analyzeGait(d2.t, d2.frames)
      if (e2.ok) expect(gaitKinematics(d2.t, d2.frames, kinematicsInput(e2)).near.summary.kneeSwingMax.n).toBe(n)
    }
    const d = syntheticRunner({ ...RUNNER_DEFAULTS, frameRate: 120, duration: 3.0, seed: 5 })
    const e = analyzeGait(d.t, d.frames)
    expect(e.ok).toBe(true)
    if (!e.ok) return
    const k = gaitKinematics(d.t, d.frames, kinematicsInput(e))
    const band = tightBand(120, { kin: { kneeContact: 3, kneeStanceMax: 3, kneeSwingMax: 1, thighForwardMax: 3, thighBackMax: 3, trunkMean: 3, pelvisRangeRel: 0.01, armRange: 1, elbowMean: 0.4 } })
    const p = gaitProfile({ view: 'side', fps: e.effectiveFrameRate, seekTiming: false, side: { analysis: e, report: gaitReport(e, band), band, kin: k } })
    const s = k.near.summary.kneeSwingMax
    const v = p.metrics.kneeSwingMax
    expect(s.n).toBe(MIN_CYCLES)
    expect(v.shown).toBe(true)
    if (!v.shown) return
    expect(v.band).toBeCloseTo(Math.hypot(1, (studentT975(s.n - 1) * s.sd) / Math.sqrt(s.n)), 6)
    if (s.sd > 0) expect(v.band).toBeGreaterThan(Math.hypot(1, (1.96 * s.sd) / Math.sqrt(s.n)))
  })
})
