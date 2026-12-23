import type { StoredPlanCompletion, StoredTrainingBlock } from '@/lib/store/localStore'
import { MAX_SETS_PER_SESSION } from './setLog'

/**
 * Was ein zugewiesener Block über die «erledigt»-Meldung hinaus an den
 * Trainer meldet (Schema 47, docs/trainingsbibliothek.md Bereich 17):
 * verschobene Termine (von → nach, Uhrzeit) und die erfassten Sätze je
 * erledigter Einheit. Nur mit der Freigabe «Verschiebungen und Sätze» des
 * Athleten; der Server prüft sie noch einmal.
 *
 * Reine Funktionen: sie formen den Bestand des Geräts in die knappe Form, die
 * der Server annimmt (Grenzen wie in der Migration 20261027100000).
 */

/** Ein Satz, wie ihn der Trainer sieht: Name und Messwerte, keine Kennungen des Geräts. */
export interface ReportedSet {
  name: string
  set: number
  reps: number | null
  weightKg: number | null
  durationS: number | null
  distanceM: number | null
  rpe: number | null
  rir: number | null
  kind: 'warmup' | 'drop' | null
}

/** Ein verschobener Termin: Einheit, geplanter Tag, jetziger Tag, Uhrzeit (`null` = ganztägig bzw. geerbt). */
export interface ReportedMove {
  key: string
  from: string
  to: string
  time: string | null
}

export const REPORT_MAX_SETS = MAX_SETS_PER_SESSION
export const REPORT_MAX_MOVES = 400

export function reportedSets(sets: StoredPlanCompletion['sets']): ReportedSet[] {
  return sets.slice(0, REPORT_MAX_SETS).map((s) => ({
    name: s.name.slice(0, 120),
    set: s.set,
    reps: s.reps ?? null,
    weightKg: s.weightKg ?? null,
    durationS: s.durationS ?? null,
    distanceM: s.distanceM ?? null,
    rpe: s.rpe ?? null,
    rir: s.rir ?? null,
    kind: s.kind ?? null,
  }))
}

/**
 * Verschiebungen des Blocks. Gemeldet wird jeder Eintrag in `moves`: ein
 * anderer Tag, eine eigene Uhrzeit oder beides. Rotation kennt keine
 * Verschiebungen.
 */
export function reportedMoves(block: Pick<StoredTrainingBlock, 'moves' | 'rotation'>): ReportedMove[] {
  if (block.rotation) return []
  return (block.moves ?? []).slice(-REPORT_MAX_MOVES).map((m) => ({ key: m.sessionId, from: m.from, to: m.to, time: m.time ?? null }))
}

/** Für die Anzeige beim Trainer: Sätze je Übung in der Reihenfolge des Trainings. */
export function setsByExercise(sets: ReportedSet[]): { name: string; sets: ReportedSet[] }[] {
  const out: { name: string; sets: ReportedSet[] }[] = []
  for (const s of sets) {
    const last = out.at(-1)
    if (last && last.name === s.name) last.sets.push(s)
    else out.push({ name: s.name, sets: [s] })
  }
  return out
}

/** Unbekanntes vom Server in die Form oben bringen; Unbrauchbares fällt weg. */
export function parseReportedSets(raw: unknown): ReportedSet[] {
  if (!Array.isArray(raw)) return []
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  return raw
    .filter((x): x is Record<string, unknown> => x != null && typeof x === 'object' && typeof (x as { name?: unknown }).name === 'string')
    .slice(0, REPORT_MAX_SETS)
    .map((x) => ({ name: String(x.name).slice(0, 120), set: num(x.set) ?? 0, reps: num(x.reps), weightKg: num(x.weightKg), durationS: num(x.durationS), distanceM: num(x.distanceM), rpe: num(x.rpe), rir: num(x.rir), kind: x.kind === 'warmup' || x.kind === 'drop' ? x.kind : null }))
}
