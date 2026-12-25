import { MERGE_ROOM, keepWithin } from '@/domain/listLimit'
import type { CalibrationRecordV1 } from '@/domain/biomech/types'
import type { StoredCalibration, StoredMotionEntry, StoredMotionSet, StoredWorkout } from '@/lib/store/localStore'

/**
 * Grenzen für Bewegungsdaten im Gerätespeicher (R12.9). Eigene Datei: Schema und
 * Bestand brauchen beim Start nur das hier, nicht die Auswertung
 * (`motionRecord.ts`, gibt alles von hier weiter).
 */

/** Höchstens so viele Zeilen je Wiederholung je Satz (die ersten 20 und die letzten 10). */
export const MOTION_REP_DETAIL_MAX = 30

/** Höchstens so viele verdichtete Merkmale und Seitenvergleiche je Satz. */
export const MOTION_FEATURE_MAX = 40

/** Zeilen je Wiederholung behalten nur die jüngsten so vielen Sätze (über alle Trainings). */
export const MOTION_DETAILED_SETS = 20

/**
 * Höchstens so viele Zeichen Bewegungsdaten je Training. Ein Training geht als
 * eine Zeile an den Server (`athlete_series`, höchstens 256 KB je Zeile); die
 * Grenze lässt Platz für das Training selbst und für die Ausdehnung im
 * Datenbankformat.
 */
export const MOTION_WORKOUT_BUDGET_CHARS = 100_000

/** Kalibrierungen: höchstens so viele insgesamt, je Ansicht die jüngsten drei. */
export const CALIBRATION_MAX = 12
export const CALIBRATION_PER_VIEW = 3

/** Höchstens so viele Schlüssel je Tabelle einer Kalibrierung. */
export const CALIBRATION_KEYS_MAX = 60

export type MotionSetSummaryV1 = StoredMotionSet

/** Zeichen, die ein Wert als JSON im Gerätespeicher belegt (UTF-16-Einheiten wie die Speichergrenze). */
export const motionChars = (value: unknown): number => JSON.stringify(value ?? null).length

/** Ein Satz ohne Bewegungsdaten (für die Plan-Erledigung: dort stehen sie nicht doppelt). */
export function withoutMotion<T extends { motion?: unknown }>(set: T): Omit<T, 'motion'> {
  if (!('motion' in set)) return set
  const { motion: _motion, ...rest } = set
  return rest
}

/** Satzkennzahlen behalten, Zeilen je Wiederholung entfernen. */
export const compactMotion = (m: MotionSetSummaryV1): MotionSetSummaryV1 => (m.reps.length === 0 ? m : { ...m, reps: [], cmp: true })

/**
 * Bewegungsdaten im Bestand begrenzen:
 * 1. Zeilen je Wiederholung behalten nur die jüngsten {@link MOTION_DETAILED_SETS}
 *    Sätze (nach Satzende); ältere behalten die Satzkennzahlen.
 * 2. Je Training höchstens {@link MOTION_WORKOUT_BUDGET_CHARS} Zeichen (Schutz
 *    der Abgleichszeile, höchstens 256 KB): erst fallen dort alle Zeilen je
 *    Wiederholung, dann die Zusammenfassungen der letzten Sätze. Das greift
 *    gemessen erst ab etwa 150 Kamerasätzen in EINEM Training (ohne Merkmale,
 *    wie der Zähler heute liefert) bzw. etwa 15 mit allen 40 Merkmalen.
 *
 * `updatedAt` bleibt: das Verdichten ist eine Speicherfrage des Geräts, keine
 * Änderung des Trainings (kein erneutes Hochladen). Unveränderte Trainings
 * behalten ihr Objekt, ohne Änderung kommt dieselbe Liste zurück.
 */
export function compactWorkoutsMotion(workouts: StoredWorkout[], opt: { keepDetailed?: number; budget?: number } = {}): StoredWorkout[] {
  const keepDetailed = opt.keepDetailed ?? MOTION_DETAILED_SETS
  const budget = opt.budget ?? MOTION_WORKOUT_BUDGET_CHARS
  const detailed: { w: number; e: number; s: number; at: string; day: string }[] = []
  workouts.forEach((w, wi) =>
    w.exercises.forEach((ex, ei) =>
      ex.sets.forEach((set, si) => {
        if (set.motion && set.motion.reps.length > 0) detailed.push({ w: wi, e: ei, s: si, at: set.motion.at, day: w.day })
      }),
    ),
  )
  detailed.sort((a, b) => (a.at === b.at ? (a.day < b.day ? 1 : a.day > b.day ? -1 : 0) : a.at < b.at ? 1 : -1))
  const drop = new Set(detailed.slice(keepDetailed).map((d) => `${d.w}:${d.e}:${d.s}`))

  let changed = false
  const out = workouts.map((w, wi) => {
    let touched = false
    let exercises = w.exercises.map((ex, ei) => {
      let hit = false
      const sets = ex.sets.map((set, si) => {
        if (!set.motion || !drop.has(`${wi}:${ei}:${si}`)) return set
        hit = true
        return { ...set, motion: compactMotion(set.motion) }
      })
      if (!hit) return ex
      touched = true
      return { ...ex, sets }
    })
    const size = () => exercises.reduce((sum, ex) => sum + ex.sets.reduce((s, set) => s + (set.motion ? motionChars(set.motion) : 0), 0), 0)
    if (size() > budget) {
      touched = true
      exercises = exercises.map((ex) => (ex.sets.some((s) => s.motion && s.motion.reps.length > 0) ? { ...ex, sets: ex.sets.map((s) => (s.motion ? { ...s, motion: compactMotion(s.motion) } : s)) } : ex))
      let used = 0
      exercises = exercises.map((ex) => ({
        ...ex,
        sets: ex.sets.map((s) => {
          if (!s.motion) return s
          used += motionChars(s.motion)
          return used <= budget ? s : withoutMotion(s)
        }),
      }))
    }
    if (!touched) return w
    changed = true
    return { ...w, exercises }
  })
  return changed ? out : workouts
}

/** So viele Aufnahmen je Athlet zeigt und führt die App. */
export const MOTION_ENTRIES_MAX = 200

/** Neue Aufnahme: gleiche Kennung ersetzt, jüngste zuerst, höchstens {@link MOTION_ENTRIES_MAX} — Zusammengeführtes fällt nicht heraus ({@link keepWithin}). */
export function keepMotionEntries(list: readonly StoredMotionEntry[], next: StoredMotionEntry): StoredMotionEntry[] {
  const all = [next, ...list.filter((m) => m.id !== next.id)].sort((x, y) => (x.measuredAt < y.measuredAt ? 1 : -1))
  return keepWithin(all, list.length, MOTION_ENTRIES_MAX)
}

// ---------------------------------------------------------------------------
// Kalibrierung (R12.7)
// ---------------------------------------------------------------------------

/**
 * Neue Kalibrierung aufnehmen: gleiche Kennung ersetzt, je Ansicht bleiben die
 * jüngsten {@link CALIBRATION_PER_VIEW}, insgesamt höchstens
 * {@link CALIBRATION_MAX}; jüngste zuerst. Hat der Abgleich mehr
 * zusammengeführt, fällt davon keine heraus.
 */
export function keepCalibrations(list: StoredCalibration[], next: CalibrationRecordV1): StoredCalibration[] {
  const all = [next as StoredCalibration, ...list.filter((c) => c.id !== next.id)].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
  const merged = (view: string) => list.filter((c) => c.view === view).length > CALIBRATION_PER_VIEW
  const perView = new Map<string, number>()
  const out: StoredCalibration[] = []
  for (const c of all) {
    const n = perView.get(c.view) ?? 0
    if (n >= CALIBRATION_PER_VIEW && !merged(c.view)) continue
    perView.set(c.view, n + 1)
    out.push(c)
  }
  // Ohne Zusammengeführtes sind es je Ansicht höchstens drei, also nie mehr als CALIBRATION_MAX.
  return out.slice(0, CALIBRATION_MAX * MERGE_ROOM)
}
