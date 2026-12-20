/**
 * Biomechanik (R12.6): beobachtete Abweichungen gegen eine EIGENE Referenz —
 * Satzbeginn, Kalibrierung oder frühere Einheit. Keine Bewertung, keine
 * Diagnose: nur «Veränderung um delta, über dem Messfehler oder nicht».
 *
 * Über dem Messfehler (Regel 7, im Sinn von `src/domain/change.ts`): `u` ist
 * die Unsicherheit ± (≈ 95 %) je Wert. Eine Veränderung zählt nur, wenn
 *   |delta| > √(u_Referenz² + u_Vergleich²)
 * — bei gleich großen u ist das 1,96 · √2 · σ, genau die Erkennungsschwelle
 * von `change.ts` (`DETECTION_FACTOR`). Grundlage: Hopkins 2000.
 *
 * Satzbeginn: Referenz = Mittel der ersten zwei Wiederholungen; Vergleich =
 * Mittel der letzten zwei (ab vier Wiederholungen; bei drei: die dritte).
 * Damit wird Ermüdung im Satz sichtbar, ohne dass eine einzelne verrauschte
 * Wiederholung entscheidet. Zusätzlich nennt `reps` die späteren
 * Wiederholungen, die einzeln über dem Messfehler liegen.
 *
 * Rein: kein React, kein DOM.
 */
import { FEATURE_BY_ID } from './catalog'
import type { BodySide, CalibrationRecordV1, FeatureValue, Observation, RepFeatures } from './types'

export type ObservationRef =
  | 'setStart'
  | { kind: 'calibration'; record: CalibrationRecordV1; rule: string }
  | { kind: 'previousSession'; reps: readonly RepFeatures[] }

/** Wiederholungen der Referenz am Satzbeginn. */
export const START_REPS = 2

interface Point {
  rep: number
  value: number
  u: number
}

const keyOf = (id: string, side?: BodySide) => (side ? `${id}|${side}` : id)

function collect(reps: readonly RepFeatures[]): Map<string, { id: string; side?: BodySide; points: Point[] }> {
  const m = new Map<string, { id: string; side?: BodySide; points: Point[] }>()
  for (const r of reps)
    for (const f of r.features) {
      const k = keyOf(f.id, f.side)
      const e = m.get(k) ?? { id: f.id, side: f.side, points: [] }
      e.points.push({ rep: r.rep, value: f.value, u: f.u })
      m.set(k, e)
    }
  return m
}

/** Mittelwert und dessen Unsicherheit (unabhängige Fehler). */
function meanOf(ps: readonly Point[]): { value: number; u: number } {
  const n = ps.length
  return { value: ps.reduce((s, p) => s + p.value, 0) / n, u: Math.sqrt(ps.reduce((s, p) => s + p.u * p.u, 0)) / n }
}

export const beyond = (delta: number, uA: number, uB: number): boolean => Math.abs(delta) > Math.sqrt(uA * uA + uB * uB)

const r4 = (v: number) => Math.round(v * 1e4) / 1e4

/** Beobachtungen eines Satzes gegen die gewählte Referenz. */
export function setObservations(reps: readonly RepFeatures[], ref: ObservationRef): Observation[] {
  const cur = collect(reps)
  const out: Observation[] = []
  if (ref === 'setStart') {
    for (const e of cur.values()) {
      const ps = [...e.points].sort((a, b) => a.rep - b.rep)
      if (ps.length < START_REPS + 1) continue
      const base = meanOf(ps.slice(0, START_REPS))
      const later = ps.slice(START_REPS)
      const cmp = meanOf(later.length >= 2 ? later.slice(-2) : later)
      const delta = cmp.value - base.value
      out.push({
        featureId: e.id,
        reference: 'setStart',
        delta: r4(delta),
        beyondError: beyond(delta, base.u, cmp.u),
        reps: later.filter((p) => beyond(p.value - base.value, base.u, p.u)).map((p) => p.rep),
        ...(e.side ? { side: e.side } : {}),
      })
    }
    return out
  }
  if (ref.kind === 'previousSession') {
    const prev = collect(ref.reps)
    for (const [k, e] of cur) {
      const p = prev.get(k)
      if (!p || !p.points.length || !e.points.length) continue
      const a = meanOf(p.points)
      const b = meanOf(e.points)
      const delta = b.value - a.value
      out.push({
        featureId: e.id,
        reference: 'previousSession',
        delta: r4(delta),
        beyondError: beyond(delta, a.u, b.u),
        reps: e.points.filter((q) => beyond(q.value - a.value, a.u, q.u)).map((q) => q.rep),
        ...(e.side ? { side: e.side } : {}),
      })
    }
    return out
  }
  // Kalibrierung: Rohwert gegen die eigene Referenz der Regel.
  const rec = ref.record
  for (const e of cur.values()) {
    const f = FEATURE_BY_ID[e.id]
    if (!f?.calibration) continue
    let refValue: number | null = null
    if (f.calibration.kind === 'range') refValue = rec.rom[`${ref.rule}:${f.id}`]?.max ?? null
    else if (f.calibration.kind === 'offset') refValue = f.calibration.offset?.(rec, ref.rule, e.side) ?? null
    else if (f.calibration.kind === 'tempo') refValue = Number.isFinite(rec.tempo[ref.rule]) ? rec.tempo[ref.rule] : null
    if (refValue == null || !Number.isFinite(refValue)) continue
    const b = meanOf(e.points)
    // Unsicherheit der Referenz: unbekannt im Datensatz; angenommen wie ein Wert dieses Satzes.
    const uRef = Math.max(...e.points.map((p) => p.u))
    const delta = b.value - refValue
    out.push({
      featureId: e.id,
      reference: 'calibration',
      delta: r4(delta),
      beyondError: beyond(delta, uRef, b.u),
      reps: e.points.filter((q) => beyond(q.value - refValue, uRef, q.u)).map((q) => q.rep),
      ...(e.side ? { side: e.side } : {}),
    })
  }
  return out
}

/** Hilfe für Anzeigen: Wert eines Merkmals (und einer Seite) in einer Wiederholung. */
export const featureValue = (r: RepFeatures, id: string, side?: BodySide): FeatureValue | undefined => r.features.find((f) => f.id === id && (side == null || f.side === side))
