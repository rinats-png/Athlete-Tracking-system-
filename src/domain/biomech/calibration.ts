/**
 * Individuelle Kalibrierung (R12.7) — freiwillig, jederzeit wiederholbar.
 *
 * Ablauf: einige Sekunden ruhig stehen (neutrale Ausgangsstellung, Segment-
 * verhältnisse, Kameraansicht und -abstand), optional Referenzwiederholungen
 * einer Übung (eigener Bewegungsumfang, Seitenunterschied, Tempo). Daraus
 * entsteht ein `CalibrationRecordV1` für EINE Ansicht (seitlich oder frontal).
 *
 * KEINE IDEALWINKEL: Die Kalibrierung legt nur die EIGENE Referenz fest —
 * Körperproportionen verändern Gelenkumfänge (Demers 2018), darum werden
 * Werte gegen den eigenen Umfang gelesen, nicht gegen eine Norm.
 *
 * Wo ein Merkmal ohne Kalibrierung zuverlässig ist (`needsCalibration: 'no'`),
 * bleibt sie überspringbar; mit Kalibrierung kommen abgeleitete Werte hinzu
 * (`<id>.rel`, `<id>.cal`), die Rohwerte bleiben gleich.
 *
 * Qualitätsprüfung: zu wenige Bilder, nicht still, falsche Ansicht, zu weit
 * weg, zu nah / außerhalb des Bildes, schlechte Sichtbarkeit, zu wenige
 * Referenzwiederholungen. Die Schwellen sind technische Annahmen dieses
 * Pakets (Stufe 3, ungeprüft), keine Referenzwerte.
 *
 * Speichern übernimmt R12.9 (`schema.ts`); bis dahin hält
 * `src/features/workout/calibrationStore.ts` den Datensatz im Speicher.
 *
 * Rein: kein React, kein DOM, kein Speicher.
 */
import type { Landmark } from '@/domain/repCounter'
import { median, quantile } from '@/domain/skeleton'
import { BIOMECH_FEATURES, featuresForRule } from './catalog'
import { jointValue, nearSide } from './compute'
import { angleAt, inclination, kneeFppa, lineTilt, mid, pt, sampleFrame, trunkIncl, type BioPoint, type BiomechSample } from './frame'
import { CALIBRATION_ALGO, type BiomechView, type BodySide, type CalibrationRecordV1, type RepFeatures } from './types'

/** Fassung und Verlauf: `types.ts`. */
export { CALIBRATION_ALGO }

/** Länge des Puffers für die Kalibrierung (s) und Auswertefenster (s). */
export const CALIBRATION_BUFFER_S = 8
export const CALIBRATION_WINDOW_S = 3

/** Schwellen der Qualitätsprüfung (Annahmen, s. Kopf). */
export const CALIBRATION_LIMITS = {
  minFrames: 20,
  minDurationS: 1.5,
  /** Rumpflänge in Bildhöhen: darunter zu weit weg (Körper kleiner als etwa 40 % des Bildes). */
  minDistance: 0.12,
  /** darüber zu nah (Körper passt nicht ganz ins Bild). */
  maxDistance: 0.45,
  /** Anteil Bilder mit allen Kernpunkten im Bild. */
  minInFrame: 0.8,
  minVisibility: 0.5,
  /** Spannweite (10.–90. Perzentil) der Rumpfmitte in Rumpflängen. */
  maxSpread: 0.08,
  minReps: 3,
} as const

export type CalibrationIssue = 'fewFrames' | 'notStill' | 'wrongView' | 'tooFar' | 'tooClose' | 'lowVisibility' | 'fewReps'

/** Probleme, die keinen Datensatz zulassen (nur `fewReps` lässt die Standkalibrierung gelten). */
export const BLOCKING_ISSUES: readonly CalibrationIssue[] = ['fewFrames', 'notStill', 'wrongView', 'tooFar', 'tooClose', 'lowVisibility']

interface CalSample {
  s: BiomechSample
  inFrame: boolean
}

export interface CalibrationState {
  frames: CalSample[]
}

export const startCalibration = (): CalibrationState => ({ frames: [] })

const CORE: BioPoint[] = ['shoulder', 'hip', 'knee', 'ankle']
const MARGIN = 0.01

/** Ein Bild aufnehmen (Zeit in s, Seitenverhältnis Breite/Höhe des erkannten Bildes). */
export function pushCalibrationFrame(state: CalibrationState, t: number, landmarks: readonly Landmark[] | null, aspect = 1): CalibrationState {
  const s = sampleFrame(t, landmarks, null, aspect)
  if (!s) return state
  const a = aspect > 0 ? aspect : 1
  let inFrame = true
  for (const n of CORE)
    for (const q of s.p[n]) {
      if (!q) {
        inFrame = false
        continue
      }
      const x = q.x / a
      if (x < MARGIN || x > 1 - MARGIN || q.y < MARGIN || q.y > 1 - MARGIN) inFrame = false
    }
  const from = t - CALIBRATION_BUFFER_S
  return { frames: [...state.frames.filter((f) => f.s.t >= from), { s, inFrame }] }
}

export interface CalibrationSummary {
  frames: number
  durationS: number
  view: BiomechView | null
  /** Schulterbreite / Rumpf (Median). */
  ratio: number | null
  /** Rumpflänge in Bildhöhen (Median). */
  distance: number | null
  /** Spannweite der Rumpfmitte (10.–90. Perzentil) in Rumpflängen. */
  spread: number | null
  /** Median der schwächsten Sichtbarkeit der Kernpunkte (kameranahe Seite bzw. beide Seiten). */
  visibility: number | null
  /** Anteil Bilder mit allen Kernpunkten im Bild. */
  inFrame: number
  nearSide: BodySide | null
  segments: Record<string, number>
  neutral: Record<string, number>
}

const med = (xs: (number | null)[]): number | null => {
  const v = xs.filter((x): x is number => x != null && Number.isFinite(x))
  return v.length ? median(v) : null
}

const dist = (a: { x: number; y: number } | null, b: { x: number; y: number } | null) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : null)

/** Zusammenfassung der letzten `windowS` Sekunden. */
export function summarizeCalibration(state: CalibrationState, windowS = CALIBRATION_WINDOW_S): CalibrationSummary {
  const last = state.frames.length ? state.frames[state.frames.length - 1].s.t : 0
  const fr = state.frames.filter((f) => f.s.t >= last - windowS)
  const S = fr.map((f) => f.s)
  const ratio = med(S.map((s) => s.ratio))
  const views = S.map((s) => s.view)
  const count = (v: BiomechView) => views.filter((x) => x === v).length
  const view = S.length ? (['side', 'front', 'oblique'] as BiomechView[]).sort((a, b) => count(b) - count(a))[0] : null
  const distance = med(S.map((s) => s.trunk))
  const side = S.length ? nearSide(S, CORE) : null
  const sides: BodySide[] = view === 'front' ? ['L', 'R'] : side ? [side] : []
  const visibility = med(
    S.map((s) => {
      let m = 1
      for (const n of CORE) for (const sd of sides) m = Math.min(m, s.p[n][sd === 'L' ? 0 : 1]?.v ?? 0)
      return sides.length ? m : null
    }),
  )
  // Ruhe: Spannweite der Rumpfmitte.
  let spread: number | null = null
  if (distance && distance > 0) {
    const cx: number[] = []
    const cy: number[] = []
    for (const s of S) {
      const h = mid(pt(s, 'hip', 'L'), pt(s, 'hip', 'R'))
      const sh = mid(pt(s, 'shoulder', 'L'), pt(s, 'shoulder', 'R'))
      if (h && sh) {
        cx.push((h.x + sh.x) / 2)
        cy.push((h.y + sh.y) / 2)
      }
    }
    if (cx.length >= 5) spread = Math.max(quantile(cx, 0.9) - quantile(cx, 0.1), quantile(cy, 0.9) - quantile(cy, 0.1)) / distance
  }
  const segments: Record<string, number> = {}
  const neutral: Record<string, number> = {}
  if (distance && distance > 0) {
    const seg = (a: BioPoint, b: BioPoint, sd: BodySide) => med(S.map((s) => dist(pt(s, a, sd), pt(s, b, sd)))) ?? null
    const put = (k: string, v: number | null, digits = 3) => {
      if (v != null && Number.isFinite(v)) segments[k] = Math.round((v / (distance as number)) * 10 ** digits) / 10 ** digits
    }
    const pairs: [string, BioPoint, BioPoint][] = [
      ['thigh', 'hip', 'knee'],
      ['shank', 'knee', 'ankle'],
      ['upperArm', 'shoulder', 'elbow'],
      ['forearm', 'elbow', 'wrist'],
    ]
    for (const [k, a, b] of pairs) {
      const vals: number[] = []
      for (const sd of sides) {
        const v = seg(a, b, sd)
        if (v != null) {
          vals.push(v)
          if (view === 'front') put(`${k}${sd}`, v)
        }
      }
      if (vals.length) put(k, vals.reduce((x, y) => x + y, 0) / vals.length)
    }
    if (view === 'front') {
      put('shoulderWidth', med(S.map((s) => dist(pt(s, 'shoulder', 'L'), pt(s, 'shoulder', 'R')))))
      put('hipWidth', med(S.map((s) => dist(pt(s, 'hip', 'L'), pt(s, 'hip', 'R')))))
    }
  }
  const putN = (k: string, v: number | null) => {
    if (v != null && Number.isFinite(v)) neutral[k] = Math.round(v * 10) / 10
  }
  if (view === 'side' && side) {
    putN('kneeFlex', med(S.map((s) => jointValue(s, 'knee', side))))
    putN('hipFlex', med(S.map((s) => jointValue(s, 'hip', side))))
    putN('elbowFlex', med(S.map((s) => jointValue(s, 'elbow', side))))
    putN('trunkIncl', med(S.map((s) => trunkIncl(s))))
    putN('shankIncl', med(S.map((s) => inclination(pt(s, 'ankle', side), pt(s, 'knee', side)))))
  }
  if (view === 'front') {
    const sep = med(S.map((s) => {
      const kl = pt(s, 'knee', 'L')
      const kr = pt(s, 'knee', 'R')
      const hl = pt(s, 'hip', 'L')
      const hr = pt(s, 'hip', 'R')
      return kl && kr && hl && hr && Math.abs(hr.x - hl.x) > 1e-6 ? Math.abs(kr.x - kl.x) / Math.abs(hr.x - hl.x) : null
    }))
    if (sep != null && Number.isFinite(sep)) neutral.kneeSep = Math.round(sep * 1000) / 1000
    for (const sd of ['L', 'R'] as BodySide[]) {
      putN(`kneeFppa${sd}`, med(S.map((s) => kneeFppa(s, sd))))
      putN(`elbowFlex${sd}`, med(S.map((s) => {
        const a = angleAt(s, 'shoulder', 'elbow', 'wrist', sd)
        return a == null ? null : 180 - a
      })))
    }
    putN('pelvisTilt', med(S.map((s) => lineTilt(s, 'hip'))))
    putN('shoulderTilt', med(S.map((s) => lineTilt(s, 'shoulder'))))
  }
  return {
    frames: S.length,
    durationS: S.length ? S[S.length - 1].t - S[0].t : 0,
    view,
    ratio,
    distance,
    spread,
    visibility,
    inFrame: fr.length ? fr.filter((f) => f.inFrame).length / fr.length : 0,
    nearSide: side,
    segments,
    neutral,
  }
}

/** Qualitätsprüfung der Standphase. */
export function calibrationIssues(sum: CalibrationSummary, requireView?: BiomechView | null): CalibrationIssue[] {
  const L = CALIBRATION_LIMITS
  const out: CalibrationIssue[] = []
  if (sum.frames < L.minFrames || sum.durationS < L.minDurationS) out.push('fewFrames')
  if (sum.view == null || sum.view === 'oblique' || (requireView && sum.view !== requireView)) out.push('wrongView')
  if (sum.distance != null && sum.distance < L.minDistance) out.push('tooFar')
  if (sum.inFrame < L.minInFrame || (sum.distance != null && sum.distance > L.maxDistance)) out.push('tooClose')
  if (sum.visibility == null || sum.visibility < L.minVisibility) out.push('lowVisibility')
  if (sum.spread == null || sum.spread > L.maxSpread) out.push('notStill')
  return out
}

export interface CalibrationReference {
  /** Kamera-Regel der Referenzwiederholungen. */
  rule: string
  reps: readonly RepFeatures[]
}

export interface CalibrationResult {
  record: CalibrationRecordV1 | null
  issues: CalibrationIssue[]
}

const medianOf = (xs: number[]) => (xs.length ? median(xs) : NaN)

/**
 * Datensatz aus Standphase und optionalen Referenzwiederholungen.
 * `id` und `createdAt` gibt der Aufrufer (rein: keine Uhr, kein Zufall).
 */
export function calibrate(sum: CalibrationSummary, reference: CalibrationReference | null, opts: { id: string; createdAt: string; requireView?: BiomechView | null }): CalibrationResult {
  const issues = calibrationIssues(sum, opts.requireView)
  if (reference && reference.reps.length < CALIBRATION_LIMITS.minReps) issues.push('fewReps')
  if (issues.some((i) => BLOCKING_ISSUES.includes(i)) || !sum.view) return { record: null, issues }
  const record: CalibrationRecordV1 = {
    v: 1,
    id: opts.id,
    createdAt: opts.createdAt,
    algo: CALIBRATION_ALGO,
    view: sum.view,
    distance: sum.distance == null ? null : Math.round(sum.distance * 1000) / 1000,
    segments: { ...sum.segments },
    neutral: { ...sum.neutral },
    rom: {},
    sideDiff: {},
    tempo: {},
    quality: 0,
  }
  if (reference && reference.reps.length >= CALIBRATION_LIMITS.minReps) {
    for (const f of featuresForRule(reference.rule)) {
      const vals = reference.reps.flatMap((r) => r.features.filter((x) => x.id === f.id).map((x) => x.value))
      if (vals.length < CALIBRATION_LIMITS.minReps) continue
      const key = `${reference.rule}:${f.id}`
      const use = f.calibration
      if (use?.kind === 'range') {
        const base = use.base?.(record)
        record.rom[key] = { min: base != null && Number.isFinite(base) ? base : Math.min(...vals), max: Math.round(medianOf(vals) * 1000) / 1000 }
      } else if (use?.kind === 'offset' && f.id.endsWith('_diff')) {
        record.sideDiff[key] = Math.round(medianOf(vals) * 1000) / 1000
      } else if (use?.kind === 'tempo') {
        record.tempo[reference.rule] = Math.round(medianOf(vals) * 1000) / 1000
      }
    }
  }
  const L = CALIBRATION_LIMITS
  const vis = Math.min(1, Math.max(0, ((sum.visibility ?? 0) - L.minVisibility) / (1 - L.minVisibility)))
  const still = 1 - 0.5 * Math.min(1, (sum.spread ?? L.maxSpread) / L.maxSpread)
  const enough = Math.min(1, sum.frames / 60)
  record.quality = Math.round(Math.max(0.05, vis) * still * enough * (issues.includes('fewReps') ? 0.8 : 1) * 100) / 100
  return { record, issues }
}

/** Merkmale, die von einer Kalibrierung profitieren (für Doku und Oberfläche). */
export function calibrationBenefits(rule?: string): { id: string; needs: 'benefits' | 'required'; kind: string; note: string }[] {
  return (rule ? featuresForRule(rule) : BIOMECH_FEATURES)
    .filter((f) => f.needsCalibration !== 'no' && f.calibration)
    .map((f) => ({ id: f.id, needs: f.needsCalibration as 'benefits' | 'required', kind: f.calibration?.kind ?? '', note: f.calibration?.note ?? '' }))
}
