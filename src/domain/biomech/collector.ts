/**
 * Biomechanik (R12.6): Live-Sammler je Wiederholung.
 *
 * Ablauf (dieselbe Zeitbasis wie der Zähler, `stepCounter`):
 *   let bio = startBiomech(rule, calibration)
 *   je Bild:   bio = pushBiomechFrame(bio, t, landmarks, view, aspect)
 *   je neuer gezählter Wiederholung: closeBiomechRep(bio, rep) → RepFeatures
 *   bequem:    collectNewReps(bio, counter.reps.reps) → { state, features }
 *
 * Datensparsam: Die Bildproben liegen nur im Speicher, höchstens
 * `BUFFER_S` Sekunden; nach jeder abgeschlossenen Wiederholung wird der
 * Puffer bis zu ihrem Ende geleert. Bild-für-Bild-Daten werden nie
 * gespeichert, nur `RepFeatures` (Messwerte mit Unsicherheit).
 *
 * Rein: kein React, kein DOM, kein Speicher.
 */
import { CAMERA_EXERCISE_BY_ID, type CameraExercise } from '@/data/cameraExercises'
import type { Landmark, Rep } from '@/domain/repCounter'
import { median, quantile } from '@/domain/skeleton'
import { featuresForRule, MAX_U, type BiomechFeature } from './catalog'
import type { Measured, RepContext } from './compute'
import { sampleFrame, type BiomechSample } from './frame'
import { frameInterval, MIN_FRAMES, yawFromFront, yawFromSide } from './measure'
import type { BiomechView, CalibrationRecordV1, FeatureUnavailable, FeatureValue, RepFeatures } from './types'

/** Länge des Bildpuffers (s). Länger dauert keine Wiederholung, die gezählt wird. */
export const BUFFER_S = 20

export interface BiomechState {
  rule: CameraExercise
  features: BiomechFeature[]
  calibration: CalibrationRecordV1[]
  buf: BiomechSample[]
  /** Anzahl bereits abgeschlossener Wiederholungen (für `collectNewReps`). */
  closed: number
}

const asList = (c: CalibrationRecordV1 | readonly CalibrationRecordV1[] | null | undefined): CalibrationRecordV1[] => (c == null ? [] : Array.isArray(c) ? [...c] : [c as CalibrationRecordV1])

export function startBiomech(rule: CameraExercise | string, calibration?: CalibrationRecordV1 | readonly CalibrationRecordV1[] | null): BiomechState {
  const r = typeof rule === 'string' ? CAMERA_EXERCISE_BY_ID.get(rule) : rule
  if (!r) throw new Error(`Unbekannte Kamera-Regel: ${String(rule)}`)
  return { rule: r, features: featuresForRule(r.id), calibration: asList(calibration), buf: [], closed: 0 }
}

/**
 * Ein Bild aufnehmen. `view`: Ansicht laut Oberfläche (`estimateView`;
 * 'unclear' zählt als schräg geschätzt) oder null — dann je Bild geschätzt.
 */
export function pushBiomechFrame(state: BiomechState, t: number, landmarks: readonly Landmark[] | null, view?: BiomechView | 'unclear' | null, aspect = 1): BiomechState {
  const s = sampleFrame(t, landmarks, view === 'unclear' ? null : view, aspect)
  if (!s) return state
  const from = t - BUFFER_S
  const keep = state.buf.length && state.buf[0].t < from ? state.buf.filter((f) => f.t >= from) : state.buf
  return { ...state, buf: [...keep, s] }
}

/** Mehrheitsansicht der Bilder; null ohne Ansicht. */
function majorityView(frames: readonly BiomechSample[]): BiomechView | null {
  const n: Record<BiomechView, number> = { side: 0, front: 0, oblique: 0 }
  for (const f of frames) if (f.view) n[f.view]++
  const best = (Object.keys(n) as BiomechView[]).sort((a, b) => n[b] - n[a])[0]
  return n[best] > 0 ? best : null
}

/** Eigenes Verhältnis Schulterbreite/Rumpf aus einer Frontkalibrierung. */
function frontRatioOf(cals: readonly CalibrationRecordV1[]): number | null {
  const f = cals.find((c) => c.view === 'front' && Number.isFinite(c.segments.shoulderWidth))
  return f ? f.segments.shoulderWidth : null
}

const DECIMALS: Record<FeatureValue['unit'], number> = { deg: 1, s: 3, ratio: 3, rel: 3 }
const round = (v: number, unit: FeatureValue['unit']) => Math.round(v * 10 ** DECIMALS[unit]) / 10 ** DECIMALS[unit]
const roundUp = (v: number, unit: FeatureValue['unit']) => Math.ceil(v * 10 ** DECIMALS[unit] - 1e-9) / 10 ** DECIMALS[unit]

/** Wiederholungskontext aus dem Puffer. */
export function repContext(state: BiomechState, rep: Rep): RepContext {
  const frames = state.buf.filter((f) => f.t >= rep.startT - 1e-9 && f.t <= rep.endT + 1e-9)
  const trunks = frames.map((f) => f.trunk).filter((r): r is number => r != null)
  // Gierwinkel nur aus Bildern mit (fast) unverkürztem Rumpf: neigt sich der
  // Rumpf zur Kamera (Kniebeuge von vorn), wird er im Bild kürzer und das
  // Verhältnis Schulterbreite/Rumpf größer — die Ansicht sähe frontaler aus.
  const upright = trunks.length ? quantile(trunks, 0.75) : 0
  const ratios = frames.filter((f) => f.ratio != null && f.trunk != null && f.trunk >= upright).map((f) => f.ratio as number)
  const view = majorityView(frames)
  const frontRatio = frontRatioOf(state.calibration)
  const cal = state.calibration.find((c) => c.view === view) ?? null
  return {
    rule: state.rule.id,
    count: state.rule.count,
    direction: state.rule.direction,
    rep,
    frames,
    dt: frameInterval(frames.length >= 3 ? frames.map((f) => f.t) : state.buf.map((f) => f.t)) ?? 1 / 30,
    view,
    yawSide: yawFromSide(ratios.length ? median(ratios) : null, frontRatio),
    yawFront: yawFromFront(ratios.length ? quantile(ratios, 0.25) : null, frontRatio),
    scale: trunks.length ? quantile(trunks, 0.9) : null,
    cal,
  }
}

/** Abgeleitete Werte aus der Kalibrierung (der Rohwert bleibt). */
function calibrated(f: BiomechFeature, fv: FeatureValue, rule: string, cals: readonly CalibrationRecordV1[], viewCal: CalibrationRecordV1 | null): { add?: FeatureValue; missing?: FeatureUnavailable } {
  const use = f.calibration
  if (!use || use.kind === 'view' || cals.length === 0) return {}
  const key = `${rule}:${f.id}`
  if (use.kind === 'range') {
    // Nur der Umfang derselben Ansicht: Winkel im Bild hängen von ihr ab (kalibrierung.md §1, R12.18 —
    // vorher galt ersatzweise der Umfang jeder Ansicht).
    const rec = viewCal && viewCal.rom[key] ? viewCal : null
    const rom = rec?.rom[key]
    if (!rom || !(Math.abs(rom.max - rom.min) > 1e-6)) return { missing: { id: `${f.id}.rel`, reason: 'calibration' } }
    const span = rom.max - rom.min
    const u = (fv.u * Math.SQRT2) / Math.abs(span)
    if (u > MAX_U.ratio) return { missing: { id: `${f.id}.rel`, reason: 'calibration' } }
    return { add: { id: `${f.id}.rel`, unit: 'ratio', value: round((fv.value - rom.min) / span, 'ratio'), u: roundUp(u, 'ratio'), quality: fv.quality, ...(fv.side ? { side: fv.side } : {}) } }
  }
  if (use.kind === 'tempo') {
    const rec = cals.find((c) => Number.isFinite(c.tempo[rule]) && c.tempo[rule] > 0)
    if (!rec) return { missing: { id: `${f.id}.rel`, reason: 'calibration' } }
    const ref = rec.tempo[rule]
    return { add: { id: `${f.id}.rel`, unit: 'ratio', value: round(fv.value / ref, 'ratio'), u: roundUp((fv.u * Math.SQRT2) / ref, 'ratio'), quality: fv.quality } }
  }
  const rec = viewCal ?? null
  const ref = rec && use.offset ? use.offset(rec, rule, fv.side) : null
  if (ref == null || !Number.isFinite(ref)) return { missing: { id: `${f.id}.cal`, reason: 'calibration' } }
  return { add: { id: `${f.id}.cal`, unit: fv.unit, value: round(fv.value - ref, fv.unit), u: roundUp(fv.u * Math.SQRT2, fv.unit), quality: fv.quality, ...(fv.side ? { side: fv.side } : {}) } }
}

/** Merkmale einer Wiederholung aus dem Puffer (rein; der Puffer bleibt unverändert). */
export function closeBiomechRep(state: BiomechState, rep: Rep): RepFeatures {
  const ctx = repContext(state, rep)
  const features: FeatureValue[] = []
  const unavailable: FeatureUnavailable[] = []
  const enough = ctx.frames.length >= MIN_FRAMES
  for (const f of state.features) {
    if (f.plane !== 'time') {
      if (!enough) {
        unavailable.push({ id: f.id, reason: 'fewFrames' })
        continue
      }
      if (ctx.view == null) {
        unavailable.push({ id: f.id, reason: 'lowVisibility' })
        continue
      }
      // Schräg gezählt (R12.19a, Perspektivstufe «eingeschränkte Zusatzwerte»): perspektivisch nicht messbar.
      if (!f.views.includes(ctx.view) || rep.assessment?.perspective === 'eingeschraenkteZusatzwerte') {
        unavailable.push({ id: f.id, reason: 'view' })
        continue
      }
      // «required»: ohne Kalibrierung dieser Ansicht kein Wert.
      if (f.needsCalibration === 'required' && !ctx.cal) {
        unavailable.push({ id: f.id, reason: 'calibration' })
        continue
      }
    }
    const r = f.compute(ctx)
    if (typeof r === 'string') {
      unavailable.push({ id: f.id, reason: r })
      continue
    }
    const ok: Measured[] = []
    let reason: FeatureUnavailable['reason'] | null = null
    for (const m of r) {
      if (!Number.isFinite(m.value) || !Number.isFinite(m.u) || m.u > f.maxU) reason = !Number.isFinite(m.uView) || m.uView >= Math.sqrt(Math.max(0, m.u * m.u - m.uView * m.uView)) ? 'view' : 'other'
      else ok.push(m)
    }
    if (reason || ok.length === 0) {
      unavailable.push({ id: f.id, reason: reason ?? 'other' })
      continue
    }
    for (const m of ok) {
      const fv: FeatureValue = { id: f.id, value: round(m.value, f.unit), unit: f.unit, u: roundUp(m.u, f.unit), quality: m.quality, ...(m.side ? { side: m.side } : {}) }
      features.push(fv)
      const c = calibrated(f, fv, ctx.rule, state.calibration, ctx.cal)
      if (c.add) features.push(c.add)
      if (c.missing && !unavailable.some((u) => u.id === c.missing?.id)) unavailable.push(c.missing)
    }
  }
  return { rep: rep.index, features, unavailable }
}

/**
 * Neue Wiederholungen des Zählers abschließen und den Puffer bis zum Ende
 * der letzten abgeschlossenen Wiederholung leeren.
 */
export function collectNewReps(state: BiomechState, reps: readonly Rep[]): { state: BiomechState; features: RepFeatures[] } {
  if (reps.length <= state.closed) return { state, features: [] }
  const fresh = reps.slice(state.closed)
  const features = fresh.map((r) => closeBiomechRep(state, r))
  const lastEnd = fresh[fresh.length - 1].endT
  return { state: { ...state, closed: reps.length, buf: state.buf.filter((f) => f.t > lastEnd) }, features }
}
