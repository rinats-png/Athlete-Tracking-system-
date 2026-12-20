import { test } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { synthBarVideo, type SynthParams, type SynthVideo } from './barPathSynth'
import { analyzeBarPath, chooseAnchor, defaultRadiusRange, findPlates, PlateTracker, toGray, type GrayFrame } from '../src/domain/barPath'

/**
 * Messreihe Hantelanalyse (R12.11), aus der die Grenzen der Auswertung
 * stammen — KEIN Prüffall, sondern die reproduzierbare Rechnung dahinter:
 *
 *  1. Lücken: Wie lange darf die Scheibe in der konzentrischen Phase fehlen,
 *     bis die mittlere Geschwindigkeit das Fehlerband verlässt?
 *     → `MAX_REP_GAP_S`
 *  2. Abdeckung: einzelne fehlende Bilder (zufällig) → `MIN_REP_COVERAGE`
 *  3. Geschwindigkeitsminimum: Fehlfunde ohne Einbruch, Funde mit Einbruch
 *     → `DIP_MIN_REL`, `DIP_Z`
 *  4. Lücke über dem Minimum: Bis zu welcher Lücke ist ein Einbruch noch zu
 *     sehen? → Begründung für `MAX_REP_GAP_S`
 *
 * Läuft nur mit `BAR_MESSUNG=1` (dauert Minuten), schreibt die Tabellen nach
 * `BAR_MESSUNG_OUT` (Standard: test-results/hantel-messreihe.json).
 * `BAR_MESSUNG_TEIL` wählt Teile (z. B. `minimum,minimumluecke`), ohne Angabe alle.
 * Ergebnisse stehen in docs/r12/hantelanalyse.md §4.
 */

const run = process.env.BAR_MESSUNG === '1'
const parts = (process.env.BAR_MESSUNG_TEIL ?? 'luecken,abdeckung,minimum,minimumluecke').split(',')
const part = (name: string) => parts.includes(name)
const blank = (w: number, h: number): GrayFrame => ({ width: w, height: h, data: new Uint8Array(w * h).fill(120) })

function grayFrames(v: SynthVideo): GrayFrame[] {
  return v.t.map((_, i) => toGray(v.frame(i), v.width, v.height))
}

function anchorOf(v: SynthVideo, g: GrayFrame[]) {
  const [rMin, rMax] = defaultRadiusRange(v.width, v.height)
  const samples = []
  for (let k = 0; k < 10; k++) {
    const i = Math.floor((k * (v.t.length - 1)) / 9)
    samples.push({ t: v.t[i], fits: findPlates(g[i], rMin, rMax) })
  }
  return chooseAnchor(samples)
}

/** Verfolgung mit fehlenden Bildern (`drop(i)` → leeres Bild), Auswertung ohne Lücken- und Abdeckungsgrenze. */
function analyze(v: SynthVideo, g: GrayFrame[], drop: (i: number) => boolean) {
  const anchor = anchorOf(v, g)
  const tr = new PlateTracker({ anchor, plateM: v.params.plate })
  const b = blank(v.width, v.height)
  for (let i = 0; i < v.t.length; i++) tr.step(v.t[i], drop(i) ? b : g[i])
  return analyzeBarPath(tr.finish(), { maxGapS: Infinity, minCoverage: 0 })
}

test.describe('Hantelanalyse: Messreihe (nur mit BAR_MESSUNG=1)', () => {
  test.skip(!run, 'Messreihe, kein Prüffall: BAR_MESSUNG=1 setzen')
  test.describe.configure({ timeout: 3_600_000 })

  test('Lücken, Abdeckung, Geschwindigkeitsminimum', () => {
    const out: Record<string, unknown> = {}

    // 1. Lücken an drei Stellen der Konzentrik, 30 und 60 B/s, drei Saaten.
    const gaps = part('luecken') ? [0.05, 0.075, 0.1, 0.133, 0.167, 0.2, 0.3] : []
    const gapRows: { fps: number; seed: number; gapS: number; where: string; rep: number; err: number; band: number; peakErr: number }[] = []
    for (const fps of gaps.length ? [30, 60] : []) {
      for (const seed of [11, 12, 13]) {
        const params: SynthParams = { seed, fps, reps: 3, concentric: [0.5, 0.7, 0.9], lateralAmp: 0.03 }
        const v = synthBarVideo(params)
        const g = grayFrames(v)
        for (const gapS of gaps) {
          for (const where of ['start', 'peak', 'end'] as const) {
            // Lücke = Zeit zwischen zwei Messungen; es fehlen round(gap·fps) − 1 Bilder.
            const missing = Math.max(1, Math.round(gapS * fps) - 1)
            const drops = new Set<number>()
            for (const w of v.truth.reps) {
              const T = w.endConc - w.startConc
              const at = where === 'start' ? w.startConc + 0.02 : where === 'peak' ? w.startConc + T / 2 - (missing / fps) / 2 : w.endConc - 0.02 - missing / fps
              let i = v.t.findIndex((tt) => tt >= at)
              for (let k = 0; k < missing && i >= 0 && i < v.t.length; k++, i++) drops.add(i)
            }
            const res = analyze(v, g, (i) => drops.has(i))
            for (const r of res.reps) {
              const w = v.truth.reps.reduce((m, x) => (Math.abs(x.startConc - r.startS) < Math.abs(m.startConc - r.startS) ? x : m))
              gapRows.push({ fps, seed, gapS, where, rep: r.index, err: r.meanVelocity / w.meanVelocity - 1, band: r.errRel95, peakErr: r.peakVelocity / w.peakVelocity - 1 })
            }
          }
        }
      }
    }
    const gapSummary = gaps.map((gapS) => {
      const rows = gapRows.filter((r) => r.gapS === gapS)
      const outside = rows.filter((r) => !(Math.abs(r.err) <= r.band)).length
      const worst = Math.max(...rows.map((r) => (Number.isFinite(r.err) ? Math.abs(r.err) : Infinity)))
      const worstPeak = Math.max(...rows.map((r) => (Number.isFinite(r.peakErr) ? Math.abs(r.peakErr) : Infinity)))
      return { gapS, n: rows.length, outside, worstMeanPct: 100 * worst, worstPeakPct: 100 * worstPeak }
    })
    if (gaps.length) {
      console.table(gapSummary)
      out.gaps = gapSummary
    }

    // 2. Zufällig fehlende einzelne Bilder (Anteil p), 60 B/s.
    const covRows: { p: number; err: number; band: number; coverage: number; maxGap: number }[] = []
    for (const seed of part('abdeckung') ? [21, 22, 23] : []) {
      const v = synthBarVideo({ seed, fps: 60, reps: 3, concentric: [0.5, 0.7, 0.9] })
      const g = grayFrames(v)
      for (const p of [0.1, 0.2, 0.3, 0.4, 0.5]) {
        let st = seed * 7919 + Math.round(p * 1000)
        const rnd = () => ((st = (st * 1103515245 + 12345) >>> 0) / 4294967296)
        const drops = new Set(v.t.map((_, i) => i).filter(() => rnd() < p))
        const res = analyze(v, g, (i) => drops.has(i))
        for (const r of res.reps) {
          const w = v.truth.reps.reduce((m, x) => (Math.abs(x.startConc - r.startS) < Math.abs(m.startConc - r.startS) ? x : m))
          covRows.push({ p, err: r.meanVelocity / w.meanVelocity - 1, band: r.errRel95, coverage: r.coverage, maxGap: r.maxGapS })
        }
      }
    }
    const covSummary = [0.1, 0.2, 0.3, 0.4, 0.5].map((p) => {
      const rows = covRows.filter((r) => r.p === p)
      return {
        p,
        n: rows.length,
        outside: rows.filter((r) => !(Math.abs(r.err) <= r.band)).length,
        worstPct: 100 * Math.max(...rows.map((r) => Math.abs(r.err))),
        minCoverage: Math.min(...rows.map((r) => r.coverage)),
        maxGapS: Math.max(...rows.map((r) => r.maxGap)),
      }
    })
    if (covRows.length) {
      console.table(covSummary)
      out.coverage = covSummary
      out.coverageRows = covRows
    }

    // 3. Geschwindigkeitsminimum: ohne Einbruch (Fehlfunde) und mit Einbruch (Funde).
    // Wahre Einbrüche (Synthetik, at 0,45, Breite 0,12): Tiefe 0,3 → ~10 %, 0,4 → ~20 %, 0,6 → ~40 % gegen den ersten Höchstwert.
    const dipRows: { fps: number; noise: number; depth: number; seed: number; found: number; reps: number; trueDropPct: number; minFoundDropPct: number; maxFoundDropPct: number; relPosErr: number; meanErrPct: number }[] = []
    for (const fps of part('minimum') ? [30, 60] : []) {
      for (const noise of [6, 14]) {
        for (const depth of [0, 0.3, 0.4, 0.6]) {
          for (const seed of [31, 32]) {
            const v = synthBarVideo({ seed, fps, noise, reps: 3, concentric: [0.8, 1.0, 1.2], stickingDip: depth > 0 ? { at: 0.45, depth, width: 0.12 } : null })
            const g = grayFrames(v)
            const res = analyze(v, g, () => false)
            let relErr = 0
            let found = 0
            let minDrop = Infinity
            let maxDrop = 0
            let meanErr = 0
            for (const r of res.reps) {
              const w = v.truth.reps.reduce((m, x) => (Math.abs(x.startConc - r.startS) < Math.abs(m.startConc - r.startS) ? x : m))
              meanErr = Math.max(meanErr, Math.abs(100 * (r.meanVelocity / w.meanVelocity - 1)))
              if (!r.velocityDip) continue
              found++
              minDrop = Math.min(minDrop, r.velocityDip.dropPct)
              maxDrop = Math.max(maxDrop, r.velocityDip.dropPct)
              if (w.dip) relErr = Math.max(relErr, Math.abs(r.velocityDip.relPos - w.dip.relPos))
            }
            const trueDrop = v.truth.reps[0].dip?.dropPct ?? 0
            dipRows.push({ fps, noise, depth, seed, found, reps: res.reps.length, trueDropPct: trueDrop, minFoundDropPct: found ? minDrop : NaN, maxFoundDropPct: maxDrop, relPosErr: relErr, meanErrPct: meanErr })
          }
        }
      }
    }
    if (dipRows.length) {
      console.table(dipRows)
      out.dips = dipRows
    }

    // 4. Lücke genau über dem Minimum (Tiefe 0,5, 60 B/s): ab welcher Lücke verschwindet der Einbruch?
    const dipGapRows: { gapS: number; seed: number; reps: number; found: number; relPosErr: number; meanErrPct: number; peakErrPct: number }[] = []
    for (const seed of part('minimumluecke') ? [41, 42] : []) {
      const v = synthBarVideo({ seed, fps: 60, reps: 3, concentric: [0.8, 1.0, 1.2], stickingDip: { at: 0.45, depth: 0.5, width: 0.12 } })
      const g = grayFrames(v)
      for (const gapS of [0, 0.05, 0.1, 0.133, 0.167, 0.2]) {
        const missing = gapS > 0 ? Math.max(1, Math.round(gapS * 60) - 1) : 0
        const drops = new Set<number>()
        for (const w of v.truth.reps) {
          if (!w.dip || !missing) continue
          let i = v.t.findIndex((tt) => tt >= w.dip!.t - missing / 60 / 2)
          for (let k = 0; k < missing && i >= 0; k++, i++) drops.add(i)
        }
        const res = analyze(v, g, (i) => drops.has(i))
        let found = 0
        let relErr = 0
        let meanErr = 0
        let peakErr = 0
        for (const r of res.reps) {
          const w = v.truth.reps.reduce((m, x) => (Math.abs(x.startConc - r.startS) < Math.abs(m.startConc - r.startS) ? x : m))
          meanErr = Math.max(meanErr, Math.abs(100 * (r.meanVelocity / w.meanVelocity - 1)))
          peakErr = Math.max(peakErr, Math.abs(100 * (r.peakVelocity / w.peakVelocity - 1)))
          if (!r.velocityDip) continue
          found++
          if (w.dip) relErr = Math.max(relErr, Math.abs(r.velocityDip.relPos - w.dip.relPos))
        }
        dipGapRows.push({ gapS, seed, reps: res.reps.length, found, relPosErr: relErr, meanErrPct: meanErr, peakErrPct: peakErr })
      }
    }
    if (dipGapRows.length) {
      console.table(dipGapRows)
      out.dipGaps = dipGapRows
    }
    writeFileSync(process.env.BAR_MESSUNG_OUT ?? 'test-results/hantel-messreihe.json', JSON.stringify(out, null, 2))
  })
})
