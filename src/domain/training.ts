import { detectionLimit, MIN_POINTS_FOR_ERROR, ownScatter } from '@/domain/change'
import { exerciseByKey, MUSCLES, type Muscle } from '@/data/exercises'
import type { StoredWorkout, StoredWorkoutSet } from '@/lib/store/localStore'
import type { TrendPoint } from '@/types/domain'

/**
 * Das Trainingslog rechnen — Schicht S2 aus docs/ausbau.md.
 *
 * Wie im Tagebuch: alles Beschreibung, nichts Bewertung (§81). Die Formeln
 * stammen aus dem Coaching-System v4.0.0 und sind gegen dessen Testbericht
 * geprüft (tests/training.spec.ts):
 *
 *   e1RM        Epley mit RIR: kg · (1 + (Wdh + RIR) / 30)
 *               Die Formel ist für schwere Sätze gedacht, nicht für
 *               Ausdauersätze. Reynolds et al. (2006, JSCR 20(3):584–592,
 *               PMID 16937972): «no more than 10 repetitions should be used
 *               in linear equations to estimate 1RM». Bis R11 galt hier die
 *               Grenze 12 aus v4 — ohne Quelle und im Widerspruch zur
 *               Grenze 10 der Testeingabe (validation.ts).
 *               Wdh + RIR als «Wiederholungen bis zum Versagen» ist eine
 *               Heuristik (RIR-Skala: Zourdos et al. 2016, PMID 26049792);
 *               die Selbsteinschätzung der RIR ist selbst fehlerbehaftet.
 *   Volumen     Σ Gewicht × Wdh über die Arbeitssätze
 *   Muskel-     Arbeitssätze je Woche, zugeordnet über den PRIMÄRmuskel des
 *   volumen     Katalogs; Sekundärmuskeln zählen nicht (v4, Muskelvolumen)
 *   Block-      e1RM der letzten 4 Wochen gegen die 4 davor, je Übung. Ein
 *   vergleich   Unterschied gilt erst über der eigenen Schwankung (change.ts).
 *               Eine Plateau-Meldung wie in v4 gibt es nicht: «kein
 *               erkennbarer Unterschied» ist der Normalfall, kein Befund.
 *
 * AUFWÄRMSÄTZE (Satzart `warmup`, ab Schema 43) zählen nirgends: nicht im
 * Volumen, nicht als Satz je Muskel, nicht im e1RM. Sie stehen im Log, damit
 * die Einheit vollständig ist, sind aber keine Arbeit im Sinn von v4.
 * Drop-Sätze sind Arbeitssätze und zählen.
 *
 * Ein e1RM ist eine SCHÄTZUNG, kein Messwert. Er steht deshalb nicht im
 * Leistungsprofil neben einem gemessenen 1RM und bekommt keine Referenz —
 * zwei Zahlen mit demselben Namen und verschiedener Herkunft wären ein
 * stiller Rechenfehler (§89).
 */

/**
 * Über so vielen Wiederholungen (Wdh + RIR) liegt der e1RM ausserhalb des
 * belegten Bereichs linearer Schätzformeln (Reynolds et al. 2006, s. o.).
 * Solche Sätze zeigen ihren e1RM als «unsicher» und zählen nicht als
 * Bestwert, nicht im Verlauf und nicht im Blockvergleich.
 */
export const E1RM_RELIABLE_MAX_REPS = 10

/** Wdh + RIR eines Satzes — die geschätzten Wiederholungen bis zum Versagen. */
// Sätze auf Zeit oder Strecke haben keine Wiederholungen (reps null); `hasLoad` lässt sie nicht zum e1RM.
export const setEffort = (set: Pick<StoredWorkoutSet, 'reps' | 'rir'>): number => (set.reps ?? 0) + (set.rir ?? 0)

/** Liegt der Satz im belegten Bereich der e1RM-Schätzung (1 bis 10 Wdh + RIR)? */
export const e1rmReliable = (set: Pick<StoredWorkoutSet, 'reps' | 'rir' | 'rirOver5'>): boolean =>
  !(set.rirOver5 && set.rir == null) && (set.reps ?? 0) >= 1 && setEffort(set) <= E1RM_RELIABLE_MAX_REPS

/** Epley mit RIR. Ein Satz mit 1 Wdh bei RIR 0 IST der 1RM — dann keine Formel. */
// Epley-Faustformel, Originalarbeit nicht geprüft; RIR-Zusatz ist eine Heuristik von KYDON.
export function e1rm(set: Pick<StoredWorkoutSet, 'weightKg' | 'reps' | 'rir'>): number {
  const effort = setEffort(set)
  // Ohne erfasstes Gewicht keine Last — `hasLoad` lässt solche Sätze nicht zum Bestwert.
  const load = set.weightKg ?? 0
  if (effort <= 1) return load
  return load * (1 + effort / 30)
}

/** Arbeitssatz: alles ausser Aufwärmen. Ein Satz ohne Satzart ist ein Arbeitssatz. */
export function isWorkSet(set: Pick<StoredWorkoutSet, 'kind'>): boolean {
  return set.kind !== 'warmup'
}

/** Gewicht × Wiederholungen. Ein Satz auf Zeit oder Strecke hat kein Volumen in kg·Wdh. */
export function setVolume(set: Pick<StoredWorkoutSet, 'weightKg' | 'reps'>): number {
  return set.weightKg == null ? 0 : set.weightKg * (set.reps ?? 0)
}

export function workoutVolume(workout: Pick<StoredWorkout, 'exercises'>): number {
  return workout.exercises.reduce((sum, ex) => sum + ex.sets.filter(isWorkSet).reduce((s, set) => s + setVolume(set), 0), 0)
}

/** Arbeitssätze einer Einheit. */
export function workoutSetCount(workout: Pick<StoredWorkout, 'exercises'>): number {
  return workout.exercises.reduce((sum, ex) => sum + ex.sets.filter(isWorkSet).length, 0)
}

/**
 * Ein e1RM braucht eine Last. Ein Satz mit 0 kg — Klimmzüge, Liegestütze,
 * Box Jumps — hat keinen: «0,0 kg e1RM» wäre eine Zahl ohne Aussage. Solche
 * Sätze zählen weiter als Sätze (Volumen je Muskel, Arbeitssätze), nur
 * nicht als Bestwert.
 */
export function hasLoad(set: Pick<StoredWorkoutSet, 'weightKg' | 'kind' | 'reps'>): boolean {
  // Ein e1RM braucht Last UND Wiederholungen: ein Farmers Walk mit 2 × 32 kg über 40 m hat keinen.
  return set.weightKg != null && set.weightKg > 0 && set.reps != null && isWorkSet(set)
}

/** Satz auf Zeit oder Strecke statt Wiederholungen (ab Schema 45). */
export function isTimedSet(set: Pick<StoredWorkoutSet, 'reps' | 'durationS' | 'distanceM'>): boolean {
  return set.reps == null && ((set.durationS ?? 0) > 0 || (set.distanceM ?? 0) > 0)
}

/** Zählt der Satz für Bestwert, Verlauf und Blockvergleich? Last UND belegter Wiederholungsbereich. */
const countsForBest = (set: Pick<StoredWorkoutSet, 'weightKg' | 'reps' | 'rir' | 'rirOver5' | 'kind'>): boolean => hasLoad(set) && e1rmReliable(set)

/** Bester e1RM einer Übung innerhalb einer Einheit, oder null ohne belastete Sätze im belegten Bereich. */
export function bestE1rmInWorkout(workout: StoredWorkout, exerciseKey: string): number | null {
  const sets = workout.exercises.filter((e) => e.exerciseKey === exerciseKey).flatMap((e) => e.sets).filter(countsForBest)
  if (sets.length === 0) return null
  return Math.max(...sets.map(e1rm))
}

/** Der e1RM je Einheit, chronologisch — die Zeitreihe einer Übung. */
export function e1rmHistory(workouts: StoredWorkout[], exerciseKey: string): TrendPoint[] {
  // Erst die Einheiten mit dieser Übung, dann sortieren: bei Tausenden
  // Einheiten sortierte die alte Fassung je Übung den ganzen Bestand (R11.7).
  // Das Ergebnis ist dasselbe — die Sortierung ist stabil, der Filter erhält
  // die Reihenfolge.
  return workouts
    .filter((w) => w.exercises.some((e) => e.exerciseKey === exerciseKey))
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((w) => ({ performedAt: `${w.day}T12:00:00.000Z`, value: bestE1rmInWorkout(w, exerciseKey) }))
    .filter((p): p is TrendPoint => p.value != null)
}

export interface RepRecord {
  weightKg: number
  reps: number
  day: string
  workoutId: string
}

/**
 * Rekord nach Wiederholungen (K09): die schwerste Last bei genau `reps` und bei
 * mindestens `reps` Wiederholungen, ohne Aufwärmsätze. Gemessen, nicht
 * geschätzt; bei gleicher Last zählt das frühere Datum.
 */
export function repRecords(workouts: StoredWorkout[], exerciseKey: string, customName: string, reps: number): { exact: RepRecord | null; atLeast: RepRecord | null } {
  let exact: RepRecord | null = null
  let atLeast: RepRecord | null = null
  const better = (a: RepRecord, b: RepRecord | null) => !b || a.weightKg > b.weightKg || (a.weightKg === b.weightKg && a.day < b.day)
  for (const w of workouts) {
    for (const ex of w.exercises) {
      if (ex.exerciseKey !== exerciseKey || (exerciseKey === 'custom' && ex.customName !== customName)) continue
      for (const set of ex.sets.filter(hasLoad)) {
        if (set.reps! < reps) continue
        const hit = { weightKg: set.weightKg!, reps: set.reps!, day: w.day, workoutId: w.id }
        if (better(hit, atLeast)) atLeast = hit
        if (set.reps === reps && better(hit, exact)) exact = hit
      }
    }
  }
  return { exact, atLeast }
}

/** Beruht der Bestwert nur auf Sätzen ohne Angabe der Reserve? Dann ist mit 0 gerechnet. */
export function bestWithoutReserve(sets: Pick<StoredWorkoutSet, 'weightKg' | 'reps' | 'rir'>[], best: number): boolean {
  return sets.filter((s) => e1rm(s) === best).every((s) => s.rir == null)
}

/**
 * Alle Übungen mit belasteten Sätzen, mit bestem e1RM und Anzahl Einheiten.
 * Körpergewichtsübungen ohne Zusatzlast stehen nicht hier — sie haben
 * keinen Bestwert, nur Sätze. Ebenso Sätze über 10 Wdh + RIR: ihr e1RM
 * wäre eine Extrapolation (siehe E1RM_RELIABLE_MAX_REPS).
 */
export function exerciseSummary(workouts: StoredWorkout[]): { exerciseKey: string; customName: string; best: number; sessions: number; noReserve: boolean }[] {
  const map = new Map<string, { customName: string; best: number; sessions: number; noReserve: boolean }>()
  for (const w of workouts) {
    const seen = new Set<string>()
    for (const ex of w.exercises) {
      const loaded = ex.sets.filter(countsForBest)
      if (loaded.length === 0) continue
      const key = ex.exerciseKey === 'custom' ? `custom:${ex.customName}` : ex.exerciseKey
      const best = Math.max(...loaded.map(e1rm))
      const current = map.get(key)
      const noReserve = bestWithoutReserve(loaded, best)
      map.set(key, {
        customName: ex.customName,
        best: Math.max(current?.best ?? 0, best),
        noReserve: current && current.best > best ? current.noReserve : current && current.best === best ? current.noReserve && noReserve : noReserve,
        sessions: (current?.sessions ?? 0) + (seen.has(key) ? 0 : 1),
      })
      seen.add(key)
    }
  }
  return [...map.entries()]
    .map(([exerciseKey, v]) => ({ exerciseKey: exerciseKey.startsWith('custom:') ? 'custom' : exerciseKey, ...v }))
    .sort((a, b) => b.sessions - a.sessions || b.best - a.best)
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

/**
 * Arbeitssätze je Primärmuskel in einem Fenster (Vorgabe: die letzten 7 Tage
 * einschliesslich `endDay`). Freie Übungen ohne Katalogeintrag zählen in
 * keine Gruppe — ehrlicher als ein geratener Muskel.
 */
export function setsPerMuscle(workouts: StoredWorkout[], endDay: string, days = 7): Record<Muscle, number> {
  const out = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>
  for (const w of workouts) {
    const age = daysBetween(w.day, endDay)
    if (age < 0 || age >= days) continue
    for (const ex of w.exercises) {
      const def = exerciseByKey(ex.exerciseKey)
      if (!def) continue
      out[def.muscle] += ex.sets.filter(isWorkSet).length
    }
  }
  return out
}

export type BlockVerdict = 'up' | 'down' | 'within_noise' | 'insufficient'

// 28 Tage, 2 Einheiten, 7 Tage: Festlegung von KYDON, keine Quelle.
export const BLOCK_DAYS = 28
/** Im jüngsten Block mindestens so viele Trainingstage; der frühere braucht {@link MIN_POINTS_FOR_ERROR} für die Streuung. */
export const BLOCK_MIN_SESSIONS = 2

/**
 * Der e1RM des aktuellen 4-Wochen-Blocks gegen den Block davor.
 *
 * KYDON-Regel, nicht wissenschaftlich geprüft. Je Trainingstag zählt der
 * beste e1RM. «up» und «down» gibt es erst, wenn die Mittel weiter
 * auseinanderliegen als die eigene Nachweisgrenze — sonst «within_noise».
 * Benachbarte Tage hängen zusammen (Tagesform). Deshalb zählen in der Grenze
 * je Block höchstens {@link MIN_POINTS_FOR_ERROR} Tage, und es gilt die grössere
 * von zwei Streuungen: aus Folgedifferenzen oder um das Mittel.
 * Das ist eine Beschreibung, keine Diagnose.
 */
export function blockCompare(
  workouts: StoredWorkout[],
  exerciseKey: string,
  endDay: string,
): { verdict: BlockVerdict; deltaPercent: number | null; current: number | null; previous: number | null } {
  // Trainingstag → bester e1RM des Tages.
  const cur = new Map<string, number>()
  const prev = new Map<string, number>()
  // Nur die beiden Blöcke zählen. Der Tagesvergleich als Text (ISO-Tage
  // sortieren wie Daten) schliesst alles Ältere aus, BEVOR je Einheit der
  // e1RM gerechnet wird — sonst lief jede Übung über den ganzen Bestand,
  // und das Cockpit rechnete bei 10 000 Einheiten über eine halbe Sekunde (R11.7).
  const endMs = Date.parse(`${endDay}T00:00:00Z`)
  const oldest = Number.isNaN(endMs) ? null : new Date(endMs - (BLOCK_DAYS * 2 + 1) * 86_400_000).toISOString().slice(0, 10)
  for (const w of workouts) {
    if (oldest != null && (w.day > endDay || w.day < oldest)) continue
    const best = bestE1rmInWorkout(w, exerciseKey)
    if (best == null) continue
    const age = daysBetween(w.day, endDay)
    if (age < 0) continue
    const block = age < BLOCK_DAYS ? cur : age < BLOCK_DAYS * 2 ? prev : null
    block?.set(w.day, Math.max(best, block.get(w.day) ?? 0))
  }
  if (cur.size < BLOCK_MIN_SESSIONS || prev.size < MIN_POINTS_FOR_ERROR) {
    return { verdict: 'insufficient', deltaPercent: null, current: null, previous: null }
  }
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
  // Die Streuung liest aufeinanderfolgende Werte: nach Tag sortiert.
  const before = [...prev].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v)
  const current = mean([...cur.values()])
  const previous = mean(before)
  const delta = (current - previous) / previous
  // Nachweisgrenze wie change.ts, mindestens 1/30 des früheren Blockmittels (etwas mehr als eine Wiederholung). Tage statt Einheiten, damit zwei Einheiten am selben Tag nicht doppelt zählen.
  // Folgedifferenzen unterschätzen die Streuung, wenn Tage zusammenhängen, darum auch die Standardabweichung (df = n − 1).
  const plain = { sd: Math.sqrt(before.reduce((a, v) => a + (v - previous) ** 2, 0) / (before.length - 1)), df: before.length - 1 }
  const limit = Math.max(
    ...[ownScatter(before), plain].map((s) => detectionLimit(s, Math.min(before.length, MIN_POINTS_FOR_ERROR), previous / 30, Math.min(cur.size, MIN_POINTS_FOR_ERROR))!),
  )
  const verdict: BlockVerdict = Math.abs(current - previous) <= limit * (1 + 1e-9) ? 'within_noise' : delta > 0 ? 'up' : 'down'
  return { verdict, deltaPercent: delta * 100, current, previous }
}
