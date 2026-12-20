/**
 * Optionale Eingänge aus R12.6/R12.7 gegen den gemeinsamen Vertrag prüfen
 * (`domain/biomech/types.ts`): Merkmale je Wiederholung (`RepFeatures`) und
 * beobachtete Abweichungen (`Observation`).
 *
 * Die Engine vertraut keinem Eingang blind: ein Wert ohne endliche Zahl,
 * mit unbekannter Einheit, Qualität außerhalb 0–1 oder negativer
 * Unsicherheit wird verworfen (mit Grund), der Rest bleibt nutzbar. So kann
 * ein Fehler in einem Nachbarpaket keinen Hinweis auslösen.
 *
 * Zur Übersetzungszeit: die Listen unten sind gegen die Vereinigungstypen
 * des Vertrags geprüft (`Exhaustive`). Fügt R12.6 additiv eine Einheit,
 * einen Grund oder eine Referenz hinzu, schlägt `npm run lint` hier an, bis
 * die Engine sie kennt.
 *
 * Rein.
 */
import type { BodySide, FeatureUnavailable, FeatureUnavailableReason, FeatureValue, Observation, RepFeatures } from '@/domain/biomech/types'

type Exhaustive<All, Listed> = [Exclude<All, Listed>] extends [never] ? true : never

const UNITS = ['deg', 's', 'ratio', 'rel'] as const satisfies readonly FeatureValue['unit'][]
const REASONS = ['view', 'occluded', 'lowVisibility', 'fewFrames', 'calibration', 'other'] as const satisfies readonly FeatureUnavailableReason[]
const REFERENCES = ['setStart', 'calibration', 'previousSession'] as const satisfies readonly Observation['reference'][]
const SIDES = ['L', 'R'] as const satisfies readonly BodySide[]

// Vollständigkeit gegen den Vertrag (nur Typprüfung).
export const CONTRACT_COMPLETE: [
  Exhaustive<FeatureValue['unit'], (typeof UNITS)[number]>,
  Exhaustive<FeatureUnavailableReason, (typeof REASONS)[number]>,
  Exhaustive<Observation['reference'], (typeof REFERENCES)[number]>,
  Exhaustive<BodySide, (typeof SIDES)[number]>,
] = [true, true, true, true]

export interface ContractIssue {
  /** Pfad im Eingang, z. B. `repFeatures[2].features[0]`. */
  at: string
  problem: 'notArray' | 'notObject' | 'rep' | 'id' | 'value' | 'unit' | 'u' | 'quality' | 'side' | 'reason' | 'reference' | 'delta' | 'beyondError' | 'reps'
}

const isObj = (x: unknown): x is Record<string, unknown> => x != null && typeof x === 'object' && !Array.isArray(x)
const finite = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const repIndex = (x: unknown): x is number => finite(x) && Number.isInteger(x) && x >= 1
const has = <T extends string>(list: readonly T[], x: unknown): x is T => typeof x === 'string' && (list as readonly string[]).includes(x)

function readFeature(x: unknown, at: string, issues: ContractIssue[]): FeatureValue | null {
  const bad = (problem: ContractIssue['problem']): null => {
    issues.push({ at, problem })
    return null
  }
  if (!isObj(x)) return bad('notObject')
  if (typeof x.id !== 'string' || x.id === '') return bad('id')
  if (!finite(x.value)) return bad('value')
  if (!has(UNITS, x.unit)) return bad('unit')
  if (!finite(x.u) || x.u < 0) return bad('u')
  if (!finite(x.quality) || x.quality < 0 || x.quality > 1) return bad('quality')
  if (x.side !== undefined && !has(SIDES, x.side)) return bad('side')
  return { id: x.id, value: x.value, unit: x.unit, u: x.u, quality: x.quality, ...(x.side ? { side: x.side as BodySide } : {}) }
}

/** Merkmale je Wiederholung; ungültige Einträge fallen einzeln heraus. */
export function readRepFeatures(input: unknown): { ok: RepFeatures[]; issues: ContractIssue[] } {
  const issues: ContractIssue[] = []
  if (input == null) return { ok: [], issues }
  if (!Array.isArray(input)) return { ok: [], issues: [{ at: 'repFeatures', problem: 'notArray' }] }
  const ok: RepFeatures[] = []
  input.forEach((r, i) => {
    const at = `repFeatures[${i}]`
    if (!isObj(r)) return void issues.push({ at, problem: 'notObject' })
    if (!repIndex(r.rep)) return void issues.push({ at, problem: 'rep' })
    const features: FeatureValue[] = []
    if (Array.isArray(r.features)) r.features.forEach((f, k) => {
      const v = readFeature(f, `${at}.features[${k}]`, issues)
      if (v) features.push(v)
    })
    else issues.push({ at: `${at}.features`, problem: 'notArray' })
    const unavailable: FeatureUnavailable[] = []
    if (Array.isArray(r.unavailable)) r.unavailable.forEach((u, k) => {
      if (isObj(u) && typeof u.id === 'string' && has(REASONS, u.reason)) unavailable.push({ id: u.id, reason: u.reason })
      else issues.push({ at: `${at}.unavailable[${k}]`, problem: 'reason' })
    })
    ok.push({ rep: r.rep, features, unavailable })
  })
  return { ok, issues }
}

/** Beobachtungen; ungültige fallen heraus. */
export function readObservations(input: unknown): { ok: Observation[]; issues: ContractIssue[] } {
  const issues: ContractIssue[] = []
  if (input == null) return { ok: [], issues }
  if (!Array.isArray(input)) return { ok: [], issues: [{ at: 'observations', problem: 'notArray' }] }
  const ok: Observation[] = []
  input.forEach((o, i) => {
    const at = `observations[${i}]`
    if (!isObj(o)) return void issues.push({ at, problem: 'notObject' })
    if (typeof o.featureId !== 'string' || o.featureId === '') return void issues.push({ at, problem: 'id' })
    if (!has(REFERENCES, o.reference)) return void issues.push({ at, problem: 'reference' })
    if (!finite(o.delta)) return void issues.push({ at, problem: 'delta' })
    if (typeof o.beyondError !== 'boolean') return void issues.push({ at, problem: 'beyondError' })
    if (!Array.isArray(o.reps) || !o.reps.every(repIndex)) return void issues.push({ at, problem: 'reps' })
    if (o.side !== undefined && !has(SIDES, o.side)) return void issues.push({ at, problem: 'side' })
    ok.push({ featureId: o.featureId, reference: o.reference, delta: o.delta, beyondError: o.beyondError, reps: [...(o.reps as number[])], ...(o.side ? { side: o.side as BodySide } : {}) })
  })
  return { ok, issues }
}
