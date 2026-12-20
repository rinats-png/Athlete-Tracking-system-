import { expect, test } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { barTrajectory, synthBarVideo } from './barPathSynth'
import { analyzeBarPath, BAR_PATH_ANALYSIS_VERSION, chooseAnchor, defaultRadiusRange, findPlates, PlateTracker, toGray } from '../src/domain/barPath'
import {
  agreement,
  benchReport,
  cameraRecordFrom,
  matchReps,
  parseBenchJson,
  parseReferenceCsv,
  repsFromSeries,
  runBench,
  type BenchRep,
  type CameraRecord,
  type ReferenceRecord,
} from '../src/domain/barPathBench'

/**
 * Prüfstand Hantelgeschwindigkeit (R12.11): Einlesen, Zuordnen, Fehlermaße
 * nach Bland & Altman, strikte Trennung der Herkunft — mit gerechneten
 * Werten und einem künstlichen Video. Mit echten Dateien (Kamera aus der
 * App, Referenz vom Wegaufnehmer) läuft der letzte Fall, wenn
 * `BAR_BENCH_KAMERA` und `BAR_BENCH_REFERENZ` (je durch Komma getrennte
 * Pfade, paarweise) gesetzt sind; der Bericht geht nach `BAR_BENCH_BERICHT`.
 */

const rep = (index: number, startS: number | null, meanVelocity: number | null, extra: Partial<BenchRep> = {}): BenchRep => ({
  index,
  startS,
  endS: startS == null ? null : startS + 0.7,
  meanVelocity,
  peakVelocity: null,
  travelM: null,
  errRel95: null,
  ...extra,
})

const camRecord = (herkunft: CameraRecord['herkunft'], reps: BenchRep[], cluster: string | null = null): CameraRecord => ({
  format: 'kydon-hantel-kamera',
  version: 1,
  herkunft,
  analysisVersion: BAR_PATH_ANALYSIS_VERSION,
  fps: 60,
  plateCm: 45,
  cluster,
  reps,
  series: null,
})

const refRecord = (herkunft: ReferenceRecord['herkunft'], reps: BenchRep[], cluster: string | null = null): ReferenceRecord => ({
  format: 'kydon-hantel-referenz',
  version: 1,
  herkunft,
  geraet: null,
  cluster,
  reps,
  series: null,
})

test.describe('Hantel-Prüfstand: Fachlogik', () => {
  test('CSV je Wiederholung: Herkunft ist Pflicht; Semikolon mit Dezimalkomma; unbekannte Spalten → Fehler', () => {
    const ok = parseReferenceCsv('# herkunft: referenz\n# geraet: Wegaufnehmer X\n# cluster: P01\nwdh;mittel_ms;spitze_ms;beginn_s;weg_m\n1;0,82;1,21;3,10;0,55\n2;0,74;1,08;6,02;0,54\n')
    expect(ok.ok).toBe(true)
    if (!ok.ok) return
    expect(ok.record).toMatchObject({ format: 'kydon-hantel-referenz', herkunft: 'referenz', geraet: 'Wegaufnehmer X', cluster: 'P01', series: null })
    expect(ok.record.reps).toEqual([
      { index: 1, startS: 3.1, endS: null, meanVelocity: 0.82, peakVelocity: 1.21, travelM: 0.55, errRel95: null },
      { index: 2, startS: 6.02, endS: null, meanVelocity: 0.74, peakVelocity: 1.08, travelM: 0.54, errRel95: null },
    ])
    const noOrigin = parseReferenceCsv('wdh,mittel_ms\n1,0.8\n')
    expect(noOrigin.ok).toBe(false)
    if (!noOrigin.ok) expect(noOrigin.errors.join(' ')).toContain('Herkunft')
    // «real» ist eine Kamera-Herkunft, keine Referenz.
    expect(parseReferenceCsv('# herkunft: real\nwdh,mittel_ms\n1,0.8\n').ok).toBe(false)
    expect(parseReferenceCsv('# herkunft: referenz\nfoo,bar\n1,2\n').ok).toBe(false)
    const bad = parseReferenceCsv('# herkunft: referenz\nwdh,mittel_ms\n0,0.8\n2,25\n')
    expect(bad.ok).toBe(false)
    if (!bad.ok) expect(bad.errors).toHaveLength(2)
  })

  test('CSV als Zeitreihe (ms, mm): Wiederholungen aus den Nulldurchgängen, Mittel = Weg/Dauer', () => {
    // Zwei Kosinus-Hübe von 0,5 m: Konzentrik 0,8 s und 1,0 s, 500 Hz, mit Pausen.
    const lines = ['# herkunft: synthetisch', 't_ms\tpos_mm']
    const segs: [number, number, number][] = [] // [Beginn, Dauer, Richtung]
    let t0 = 0.5
    for (const [ecc, conc] of [[1.0, 0.8], [1.0, 1.0]]) {
      segs.push([t0, ecc, -1])
      segs.push([t0 + ecc, conc, 1])
      t0 += ecc + conc + 0.5
    }
    // Weg in m: oben 0,5, unten 0; vor jedem Abschnitt ruht die Hantel an dessen Anfang.
    const pos = (t: number) => {
      for (const [a, d, dir] of segs) {
        if (t < a) return dir < 0 ? 0.5 : 0
        if (t < a + d) {
          const s = (t - a) / d
          return dir < 0 ? 0.25 * (1 + Math.cos(Math.PI * s)) : 0.25 * (1 - Math.cos(Math.PI * s))
        }
      }
      return 0.5
    }
    for (let k = 0; k * 2 <= (t0 + 0.2) * 1000; k++) lines.push(`${k * 2}\t${(1000 * pos((k * 2) / 1000)).toFixed(3).replace('.', ',')}`)
    const parsed = parseReferenceCsv(lines.join('\n'))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const reps = parsed.record.reps
    expect(reps).toHaveLength(2)
    expect(reps[0].startS!).toBeCloseTo(1.5, 2)
    expect(reps[0].endS!).toBeCloseTo(2.3, 2)
    expect(reps[0].meanVelocity!).toBeCloseTo(0.5 / 0.8, 2)
    expect(reps[1].meanVelocity!).toBeCloseTo(0.5 / 1.0, 2)
    // Spitze eines Kosinus-Hubs: π/2 · Weg / Dauer.
    expect(reps[0].peakVelocity! / ((Math.PI / 2) * (0.5 / 0.8))).toBeCloseTo(1, 2)
    expect(reps[0].travelM!).toBeCloseTo(0.5, 3)
    // Nur Geschwindigkeit, kein Weg: Weg wird aufsummiert.
    const t = Array.from({ length: 2000 }, (_, i) => i / 500)
    const vOnly = repsFromSeries({ t, y: null, v: t.map((tt) => (tt >= 1 && tt <= 2 ? (Math.PI / 2) * 0.5 * Math.sin(Math.PI * (tt - 1)) : -0.01)) })
    expect(vOnly).toHaveLength(1)
    expect(vOnly[0].travelM!).toBeCloseTo(0.5, 2)
    expect(vOnly[0].meanVelocity!).toBeCloseTo(0.5, 2)
  })

  test('JSON: Format, Version und Herkunft werden geprüft', () => {
    expect(parseBenchJson('kein json').ok).toBe(false)
    expect(parseBenchJson(JSON.stringify({ format: 'anders', version: 1, reps: [] })).ok).toBe(false)
    expect(parseBenchJson(JSON.stringify({ ...camRecord('real', []), herkunft: undefined })).ok).toBe(false)
    expect(parseBenchJson(JSON.stringify({ ...camRecord('real', []), herkunft: 'referenz' })).ok).toBe(false)
    expect(parseBenchJson(JSON.stringify({ ...refRecord('referenz', []), herkunft: 'real' })).ok).toBe(false)
    expect(parseBenchJson(JSON.stringify({ ...camRecord('real', []), version: 2 })).ok).toBe(false)
    const ok = parseBenchJson(JSON.stringify(camRecord('real', [rep(1, 1, 0.8)])))
    expect(ok.ok && ok.record.herkunft).toBe('real')
  })

  test('Zuordnung: Uhrenversatz aus den Beginnzeiten, überzählige Wiederholungen bleiben einzeln; ohne Zeiten nur bei gleicher Anzahl', () => {
    const cam = [rep(1, 2.0, 0.8), rep(2, 4.1, 0.7), rep(3, 6.3, 0.6)]
    // Referenz: eigene Uhr (+12,345 s), eine Wiederholung mehr vorn (Probe), kleine Abweichungen.
    const ref = [rep(1, 11.0, 0.9), rep(2, 14.36, 0.79), rep(3, 16.44, 0.71), rep(4, 18.66, 0.6)]
    const m = matchReps(cam, ref)
    expect(m.ok).toBe(true)
    if (!m.ok) return
    expect(m.match.method).toBe('zeit')
    expect(m.match.offsetS!).toBeCloseTo(12.345, 1)
    expect(m.match.pairs.map((p) => [p.cam.index, p.ref.index])).toEqual([[1, 2], [2, 3], [3, 4]])
    expect(m.match.onlyReference.map((r) => r.index)).toEqual([1])
    expect(m.match.onlyCamera).toEqual([])
    const noTimes = (r: BenchRep) => ({ ...r, startS: null, endS: null })
    expect(matchReps(cam.map(noTimes), ref.map(noTimes))).toEqual({ ok: false, reason: 'countMismatch' })
    const byOrder = matchReps(cam.map(noTimes), ref.slice(1).map(noTimes))
    expect(byOrder.ok && byOrder.match.method).toBe('reihenfolge')
    expect(matchReps([], ref)).toEqual({ ok: false, reason: 'empty' })
  })

  test('Fehlermaße gegen Handrechnung: Bias, SD, Grenzen nach Bland & Altman 1986 und mit Gruppen nach 2007', () => {
    const cam = [1.0, 0.9, 0.8, 0.7]
    const ref = [0.95, 0.92, 0.78, 0.66]
    const a = agreement(cam, ref, { groups: ['A', 'A', 'B', 'B'], appBand: [0.04, 0.04, 0.04, 0.04] })!
    expect(a.n).toBe(4)
    expect(a.bias).toBeCloseTo(0.0225, 10)
    expect(a.sd).toBeCloseTo(0.030956959368344524, 10)
    expect(a.loa[0]).toBeCloseTo(-0.038175640361955275, 10)
    expect(a.loa[1]).toBeCloseTo(0.08317564036195527, 10)
    expect(a.mae).toBeCloseTo(0.0325, 10)
    expect(a.mapePct).toBeCloseTo(4.015444890730931, 8)
    expect(a.biasPct).toBeCloseTo(2.7190332326283975, 8)
    expect(a.proportionalSlope).toBeCloseTo(-0.03782794386821206, 8)
    // Einweg-Varianzanalyse: MSb 0,000225 < MSw 0,001325 → Anteil zwischen den Gruppen 0, SD gesamt = √MSw.
    expect(a.clustered!.groups).toBe(2)
    expect(a.clustered!.sdTotal).toBeCloseTo(0.03640054944640261, 10)
    expect(a.clustered!.loa[0]).toBeCloseTo(-0.04884507691494912, 10)
    // Im Band der App (±4 % des Kamerawerts): |0,05| > 0,04, |0,02| ≤ 0,036, |0,02| ≤ 0,032, |0,04| > 0,028.
    expect(a.withinAppBand).toEqual({ n: 4, share: 0.5 })
    expect(agreement([1], [1])).toBeNull()
    // Nicht bestimmbare Werte (NaN) zählen nicht.
    expect(agreement([1, NaN, 0.8], [0.9, 0.7, 0.7])!.n).toBe(2)
  })

  test('Herkunft strikt getrennt: nur synthetisch↔synthetisch (höchstens Stufe 3) oder real↔Referenzgerät (Stufe 5); nie gemischt', () => {
    const reps = [rep(1, 1, 0.8), rep(2, 3, 0.7)]
    expect(runBench([camRecord('synthetisch', reps)], [refRecord('referenz', reps)])).toMatchObject({ ok: false, reason: 'herkunftUnzulaessig' })
    expect(runBench([camRecord('real', reps)], [refRecord('synthetisch', reps)])).toMatchObject({ ok: false, reason: 'herkunftUnzulaessig' })
    expect(runBench([camRecord('real', reps), camRecord('synthetisch', reps)], [refRecord('referenz', reps), refRecord('referenz', reps)])).toMatchObject({ ok: false, reason: 'herkunftGemischt' })
    expect(runBench([camRecord('real', reps)], [])).toMatchObject({ ok: false, reason: 'keinPaar' })
    const synth = runBench([camRecord('synthetisch', reps)], [refRecord('synthetisch', reps)])
    expect(synth.ok && synth.result.stufeHoechstens).toBe(3)
    // «Nicht bestimmbar» bei der Kamera wird gezählt, nicht verrechnet.
    const real = runBench([camRecord('real', [rep(1, 1, 0.8), rep(2, 3, null), rep(3, 5, 0.6)])], [refRecord('referenz', [rep(1, 1, 0.82), rep(2, 3, 0.7), rep(3, 5, 0.61)])])
    expect(real.ok).toBe(true)
    if (!real.ok) return
    expect(real.result.stufeHoechstens).toBe(5)
    expect(real.result.omittedByCamera).toBe(1)
    expect(real.result.meanVelocity!.n).toBe(2)
    const report = benchReport(real.result, { datum: '2026-12-20', analysisVersion: BAR_PATH_ANALYSIS_VERSION, geraet: 'Wegaufnehmer X' })
    expect(report).toContain('Kamera real, Referenz referenz')
    expect(report).toContain('dieser Bericht gibt nichts frei')
    expect(report).toContain('«nicht bestimmbar»: 1')
    expect(report).toContain('Bland JM, Altman DG (1986)')
  })

  test('ganzer Prüfstand mit künstlichem Video und gerechneter Wahrheit: Bias klein, alle Paare im Band der App, Bericht «höchstens Stufe 3»', () => {
    test.setTimeout(180_000)
    const v = synthBarVideo({ seed: 51, reps: 3, concentric: [0.7, 0.85, 1.0] })
    const g = (i: number) => toGray(v.frame(i), v.width, v.height)
    const [rMin, rMax] = defaultRadiusRange(v.width, v.height)
    const samples = []
    for (let k = 0; k < 10; k++) {
      const i = Math.floor((k * (v.t.length - 1)) / 9)
      samples.push({ t: v.t[i], fits: findPlates(g(i), rMin, rMax) })
    }
    const tracker = new PlateTracker({ anchor: chooseAnchor(samples), plateM: 0.45 })
    for (let i = 0; i < v.t.length; i++) tracker.step(v.t[i], g(i))
    const res = analyzeBarPath(tracker.finish())
    expect(res.reps).toHaveLength(3)
    const cam = cameraRecordFrom(res, { herkunft: 'synthetisch', analysisVersion: BAR_PATH_ANALYSIS_VERSION, plateCm: 45, cluster: 'S51' })
    expect(cam.series!.t.length).toBe(res.series.t.length)
    // Als JSON hin und zurück wie eine Datei.
    const back = parseBenchJson(JSON.stringify(cam))
    expect(back.ok).toBe(true)
    // Referenz: die wahre Bahn mit 500 Hz und eigener Uhr (+1,234 s), daraus die Wiederholungen.
    const tRef = Array.from({ length: Math.ceil((v.t[v.t.length - 1] + 0.2) * 500) }, (_, i) => i / 500)
    const truth = barTrajectory(v.params, tRef)
    const ref: ReferenceRecord = { ...refRecord('synthetisch', [], 'S51'), series: { t: tRef.map((x) => x + 1.234), y: truth.y, v: null } }
    ref.reps = repsFromSeries(ref.series!)
    expect(ref.reps).toHaveLength(3)
    const bench = runBench([back.ok ? (back.record as CameraRecord) : cam], [ref])
    expect(bench.ok).toBe(true)
    if (!bench.ok) return
    const r = bench.result
    expect(r.stufeHoechstens).toBe(3)
    expect(r.matches[0].match!.offsetS!).toBeCloseTo(1.234, 1)
    expect(r.pairs).toHaveLength(3)
    expect(Math.abs(r.meanVelocity!.biasPct)).toBeLessThan(3)
    expect(r.meanVelocity!.withinAppBand!.share).toBe(1)
    expect(Math.abs(r.travel!.bias)).toBeLessThan(0.01)
    const report = benchReport(r, { datum: '2026-12-20', titel: 'Prüfstand (künstlich)', analysisVersion: BAR_PATH_ANALYSIS_VERSION })
    expect(report).toContain('Stützt höchstens Entwicklungsstufe 3')
    expect(report).toContain('| mittlere konz. Geschwindigkeit | 3 |')
  })
})

test.describe('Hantel-Prüfstand: echte Dateien (nur mit BAR_BENCH_KAMERA und BAR_BENCH_REFERENZ)', () => {
  const camFiles = (process.env.BAR_BENCH_KAMERA ?? '').split(',').filter(Boolean)
  const refFiles = (process.env.BAR_BENCH_REFERENZ ?? '').split(',').filter(Boolean)
  test.skip(!camFiles.length || !refFiles.length, 'Keine echten Messdateien angegeben: BAR_BENCH_KAMERA und BAR_BENCH_REFERENZ setzen')

  test('Bericht aus echten Kamera- und Referenzdateien', () => {
    const cams = camFiles.map((f) => {
      const p = parseBenchJson(readFileSync(f, 'utf-8'))
      if (!p.ok || p.record.format !== 'kydon-hantel-kamera') throw new Error(`${f}: ${p.ok ? 'keine Kameradatei' : p.errors.join(' ')}`)
      return p.record
    })
    const refs = refFiles.map((f) => {
      const text = readFileSync(f, 'utf-8')
      const p = f.endsWith('.json') ? parseBenchJson(text) : parseReferenceCsv(text)
      if (!p.ok || p.record.format !== 'kydon-hantel-referenz') throw new Error(`${f}: ${p.ok ? 'keine Referenzdatei' : p.errors.join(' ')}`)
      return p.record
    })
    const bench = runBench(cams, refs)
    if (!bench.ok) throw new Error(`Prüfstand: ${bench.reason} ${bench.detail ?? ''}`)
    const report = benchReport(bench.result, { datum: new Date().toISOString().slice(0, 10), analysisVersion: cams[0].analysisVersion, geraet: refs[0].geraet })
    writeFileSync(process.env.BAR_BENCH_BERICHT ?? 'test-results/hantel-pruefstand.md', report)
    expect(bench.result.pairs.length).toBeGreaterThan(0)
  })
})
