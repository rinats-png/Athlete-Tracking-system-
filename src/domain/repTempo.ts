/**
 * Tempo und Bewegungsumfang getrennt (R12.19c, docs/r12/tempo.md).
 *
 * WARUM: Bis R12.19 hieß die Winkelgeschwindigkeit im konzentrischen Weg
 * (Grad/s) im Zähler «Tempo», ihr Rückgang «Tempoverlust». Winkel-
 * geschwindigkeit ist Umfang je Zeit: wird der Umfang im Satz kleiner, sinkt
 * sie auch bei gleicher Dauer (Abschlussprüfung R12.18, §3 Nr. 4). Hier
 * stehen die Größen deshalb einzeln, und eine Aussage zum Tempo gibt es nur,
 * wenn der Umfang innerhalb der Messunsicherheit gleich geblieben ist.
 *
 * GRÖSSEN JE WIEDERHOLUNG (alle aus `Rep`, nichts Neues gemessen außer
 * `peakSpeed`, das der Zähler seit R12.19c mitführt):
 * - konzentrische / exzentrische Dauer (s), wo die Regel die Richtung kennt;
 *   der Rückweg gilt bis zur Zählung (`returnFraction` des Wegs);
 * - Gesamtdauer = erster Weg + Rückweg bis zur Zählung (s);
 * - Bewegungsumfang der Zählgröße (Grad bzw. Prozent);
 * - mittlere Winkelgeschwindigkeit im konzentrischen Weg (`Rep.speed`) und
 *   größte (`Rep.peakSpeed`), Einheit der Zählgröße je Sekunde. Keine
 *   Hantelgeschwindigkeit: ohne Maßstab und validierten Bezug gibt die
 *   Kamera hier keine m/s aus (die Hantelweg-Analyse hat eigene, gekennzeichnete
 *   Werte, `domain/barPath.ts`).
 *
 * MESSUNSICHERHEIT (technisch, keine fachliche Schwelle):
 * - Umfang: `romUncertainty` wie im Technikfeedback (2 × Rauschen des
 *   Rohwinkels, mindestens die Rundung).
 * - Dauern und Geschwindigkeiten: künstliche Sätze GLEICHEN Tempos mit den
 *   gemessenen Bildabständen und dem geeichten Rauschen (`steadySimulator`,
 *   dieselbe Glättung, dasselbe Zählwerk wie live). Je Größe der 99-%-Punkt
 *   der relativen Abweichung einer einzelnen Wiederholung vom Median aller
 *   künstlichen Wiederholungen, mindestens ein Bildabstand gegen die Dauer
 *   (zeitliche Auflösung). Eine UNTERGRENZE: Fehler der Posenerkennung selbst
 *   kommen hinzu.
 * - Vergleich gegen den Satzbeginn (Mittel der ersten zwei Wiederholungen mit
 *   belastbarer Zeit) wie `observeRom`: Unsicherheit der Referenz =
 *   max(Einzelwert, halbe Spannweite der zwei), dazu die der Wiederholung —
 *   streuen schon die ersten zwei, ist eine kleinere Veränderung nicht belegt.
 * - «Über der Messunsicherheit» wird an den GERUNDETEN Werten entschieden,
 *   die auch angezeigt werden — Zahl und Text widersprechen sich so nie.
 *
 * Rein.
 */
import type { CameraExercise } from '@/data/cameraExercises'
import { romUncertainty } from '@/domain/feedback/observe'
import { counterQuality, SIM_STREAM, steadySimulator, type CounterState, type Rep } from '@/domain/repCounter'

/** Kenngrößen einer Wiederholung; null, wo nicht bestimmbar (ohne belastbare Zeit, ohne Richtung). */
export interface RepTempo {
  index: number
  timed: boolean
  concentricS: number | null
  eccentricS: number | null
  totalS: number | null
  rom: number
  meanVel: number | null
  peakVel: number | null
}

export type TempoMetric = 'concentricS' | 'eccentricS' | 'totalS' | 'meanVel' | 'peakVel'
export const TEMPO_METRICS: readonly TempoMetric[] = ['concentricS', 'eccentricS', 'totalS', 'meanVel', 'peakVel']

const round1 = (v: number) => Math.round(v * 10) / 10
const round2 = (v: number) => Math.round(v * 100) / 100
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export function repTempo(r: Rep): RepTempo {
  const ok = r.timed
  return {
    index: r.index,
    timed: ok,
    concentricS: ok ? r.concentricS : null,
    eccentricS: ok ? r.eccentricS : null,
    totalS: ok ? round2(r.phase1S + r.upS) : null,
    rom: r.romDeg,
    meanVel: ok && r.speed > 0 ? r.speed : null,
    peakVel: ok && r.peakSpeed != null && r.peakSpeed > 0 ? r.peakSpeed : null,
  }
}

/**
 * Messunsicherheit je Größe als Prozent einer einzelnen Wiederholung
 * (Herleitung oben); null = nicht bestimmbar. `romU` in der Einheit der
 * Zählgröße.
 */
export interface TempoBands {
  pct: Record<TempoMetric, number | null>
  romU: number | null
  fps: number
  noise: number
}

/** Läufe der künstlichen Prüfung (je drei Wiederholungen) — wie beim Tempoverlust. */
export const TEMPO_SIM_RUNS = 40
/** Anteil der Läufe, deren Wiederholungen die Prüfung finden muss, sonst ist die Unsicherheit nicht bestimmbar. */
const MIN_FOUND = 0.8

export function tempoBands(rule: CameraExercise, reps: readonly Rep[], dts: readonly number[], fps: number | null, noise: number | null, opt: { runs?: number; seed?: number } = {}): TempoBands | null {
  if (fps == null || noise == null) return null
  const timed = reps.filter((r) => r.timed)
  if (timed.length < 2) return null
  const runs = opt.runs ?? TEMPO_SIM_RUNS
  const sim = steadySimulator(rule, timed, [...dts], noise, opt.seed ?? 1, SIM_STREAM)
  if (!sim) return null
  const got: RepTempo[] = []
  for (let k = 0; k < runs; k++) for (const r of sim.once().reps) got.push(repTempo(r))
  if (got.length < runs * 3 * MIN_FOUND) return null
  const dt = median([...dts])
  const pct = {} as Record<TempoMetric, number | null>
  for (const m of TEMPO_METRICS) {
    const xs = got.map((g) => g[m]).filter((v): v is number => v != null && v > 0)
    if (xs.length < runs * 3 * MIN_FOUND) {
      pct[m] = null
      continue
    }
    const mid = median(xs)
    const dev = xs.map((v) => Math.abs(v - mid) / mid).sort((a, b) => a - b)
    const p99 = 100 * dev[Math.min(dev.length - 1, Math.ceil(0.99 * dev.length) - 1)]
    // Zeitliche Auflösung: ein Bildabstand gegen die Dauer, aus der die Größe stammt.
    const durOf = m === 'meanVel' || m === 'peakVel' ? 'concentricS' : m
    const durs = got.map((g) => g[durOf] ?? g.totalS).filter((v): v is number => v != null && v > 0)
    const step = durs.length ? (100 * dt) / median(durs) : 0
    pct[m] = round1(Math.max(p99, step))
  }
  return { pct, romU: romUncertainty(noise), fps, noise }
}

/** Unsicherheit aus dem laufenden Zähler (gemessene Bildabstände und Rauschen). Teuer: nur bei neuer Wiederholung rechnen. */
export function tempoBandsFor(state: CounterState, opt: { runs?: number; seed?: number } = {}): TempoBands | null {
  const { fps, noiseDeg } = counterQuality(state)
  return tempoBands(state.rule, state.reps.reps, state.quality.dts, fps, noiseDeg, opt)
}

/** Veränderung einer Größe gegen den Satzbeginn (gerundet, so wie angezeigt). */
export interface MetricChange {
  /** Satzbeginn (Mittel der ersten zwei) und Wert der verglichenen Wiederholung. */
  ref: number
  value: number
  /** Veränderung in Prozent des Satzbeginns, ganzzahlig, mit Vorzeichen (+ = größer). */
  deltaPct: number
  /** Messunsicherheit der Veränderung (Prozentpunkte, ganzzahlig). */
  uPct: number
  dir: 'up' | 'down' | 'within'
}

export interface RomChange {
  ref: number
  value: number
  /** Einheit der Zählgröße, eine Nachkommastelle, mit Vorzeichen. */
  delta: number
  u: number
  dir: 'up' | 'down' | 'within'
}

/**
 * Aussage zum Satz, immer über die zuletzt gezählte Wiederholung:
 * - `none`: weniger als drei Wiederholungen (Satzbeginn = die ersten zwei);
 * - `unknown`: Unsicherheit nicht bestimmbar oder Zeit nicht belastbar;
 * - `romReduced` / `romIncreased`: Umfang außerhalb der Messunsicherheit
 *   verändert — dann KEINE Aussage zum Tempo;
 * - `concentricLonger`: Hebephase (konzentrisch) länger;
 * - `faster`: kürzer (Hebephase bzw. bei Regeln ohne Richtung die Gesamtdauer);
 * - `slower`: nur bei Regeln ohne Richtung, Gesamtdauer länger;
 * - `within`: keine eindeutige Veränderung innerhalb der Messunsicherheit.
 */
export type TempoVerdict = 'none' | 'unknown' | 'romReduced' | 'romIncreased' | 'concentricLonger' | 'faster' | 'slower' | 'within'

export interface TempoAssessment {
  verdict: TempoVerdict
  /** Grundlage der Tempoaussage: konzentrische Dauer, ohne Richtung die Gesamtdauer. */
  basis: 'concentricS' | 'totalS'
  /** Verglichene Wiederholung und Satzbeginn (Nummern). */
  rep: number | null
  reference: number[]
  rom: RomChange | null
  changes: Partial<Record<TempoMetric, MetricChange>>
  rows: RepTempo[]
}

function change(a: number, b: number, v: number, single: number): MetricChange {
  const ref = (a + b) / 2
  const halfSpread = (100 * Math.abs(a - b)) / 2 / ref
  const deltaPct = Math.round((100 * (v - ref)) / ref)
  const uPct = Math.round(Math.max(single, halfSpread) + single)
  return { ref: round2(ref), value: v, deltaPct, uPct, dir: Math.abs(deltaPct) > uPct ? (deltaPct > 0 ? 'up' : 'down') : 'within' }
}

export function assessTempo(o: { rule: Pick<CameraExercise, 'firstPhase'>; reps: readonly Rep[]; bands: TempoBands | null }): TempoAssessment {
  const basis: TempoAssessment['basis'] = o.rule.firstPhase === 'eccentric' || o.rule.firstPhase === 'concentric' ? 'concentricS' : 'totalS'
  const rows = o.reps.map(repTempo)
  const base: TempoAssessment = { verdict: 'none', basis, rep: null, reference: [], rom: null, changes: {}, rows }
  if (o.reps.length < 3) return base
  const timed = o.reps.filter((r) => r.timed)
  const last = o.reps[o.reps.length - 1]
  if (timed.length < 3 || !last.timed) return { ...base, verdict: 'unknown' }
  const [a, b] = timed
  const reference = [a.index, b.index]
  const bands = o.bands
  if (!bands || bands.romU == null) return { ...base, verdict: 'unknown', rep: last.index, reference }
  // Umfang: wie `observeRom`, an den angezeigten (gerundeten) Werten entschieden.
  const romRef = (a.romDeg + b.romDeg) / 2
  const romDelta = round1(last.romDeg - romRef)
  const romU = round1(Math.max(bands.romU, Math.abs(a.romDeg - b.romDeg) / 2) + bands.romU)
  const rom: RomChange = { ref: round1(romRef), value: last.romDeg, delta: romDelta, u: romU, dir: Math.abs(romDelta) > romU ? (romDelta > 0 ? 'up' : 'down') : 'within' }
  const ta = repTempo(a)
  const tb = repTempo(b)
  const tl = repTempo(last)
  const changes: TempoAssessment['changes'] = {}
  for (const m of TEMPO_METRICS) {
    const x = ta[m]
    const y = tb[m]
    const v = tl[m]
    const single = bands.pct[m]
    if (x == null || y == null || v == null || single == null || !(x > 0 && y > 0)) continue
    changes[m] = change(x, y, v, single)
  }
  const out = { ...base, rep: last.index, reference, rom, changes }
  if (rom.dir === 'down') return { ...out, verdict: 'romReduced' }
  if (rom.dir === 'up') return { ...out, verdict: 'romIncreased' }
  const c = changes[basis]
  if (!c) return { ...out, verdict: 'unknown' }
  if (c.dir === 'within') return { ...out, verdict: 'within' }
  if (c.dir === 'down') return { ...out, verdict: 'faster' }
  return { ...out, verdict: basis === 'concentricS' ? 'concentricLonger' : 'slower' }
}

/** Bequem für die Oberfläche: Unsicherheit und Aussage aus dem Zähler. */
export function setTempo(state: CounterState, bands: TempoBands | null = tempoBandsFor(state)): TempoAssessment {
  return assessTempo({ rule: state.rule, reps: state.reps.reps, bands })
}
