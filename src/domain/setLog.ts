import type { StoredPlanCompletion, StoredTrainingBlock, StoredWorkout } from '@/lib/store/localStore'

/**
 * Satz-Log des Session Players → Trainingslog.
 *
 * Der Player hält fest, was je Satz war (Parametervertrag der Übung). Die Sätze
 * gehen zusätzlich als Workout ins Trainingslog, damit Verlauf, Muskelkarte
 * und e1RM sie sehen — verbunden über `diarySessionId` mit der Tagebuch-
 * Einheit, die die Last trägt. Das Workout trägt darum weder Dauer noch RPE:
 * die Last entsteht an genau einer Stelle (Schicht S2).
 *
 * Seit Schema 45 gehen auch Zeit- und Streckensätze mit (Halten, Tragen,
 * Schlitten): ohne Wiederholungen, mit Dauer oder Strecke. Sie zählen als
 * Arbeitssatz je Muskel, aber nicht ins Volumen in kg·Wdh und nicht in den e1RM.
 */

export type SetLogEntry = StoredPlanCompletion['sets'][number]

export function workoutFromSets(
  sets: SetLogEntry[],
  ctx: { id: string; day: string; title: string; diarySessionId: string; now: string; newId: () => string; legacyOf: (exerciseId: string) => string | undefined },
): StoredWorkout | null {
  const repsOk = (s: SetLogEntry) => s.reps != null && s.reps >= 1 && s.reps <= 100
  const timeOk = (s: SetLogEntry) => s.durationS != null && s.durationS >= 1 && s.durationS <= 36000
  const distOk = (s: SetLogEntry) => s.distanceM != null && s.distanceM >= 1 && s.distanceM <= 100000
  // Ein Satz zählt mit Wiederholungen, mit Zeit oder mit Strecke (ab Schema 45).
  const usable = sets.filter((s) => repsOk(s) || timeOk(s) || distOk(s))
  if (usable.length === 0) return null
  const groups = new Map<string, SetLogEntry[]>()
  for (const s of usable) {
    const key = `${s.part}:${s.exerciseId ?? s.name}`
    groups.set(key, [...(groups.get(key) ?? []), s])
  }
  const exercises = [...groups.values()].slice(0, 20).map((list) => {
    const first = list[0]
    const legacy = first.exerciseId ? ctx.legacyOf(first.exerciseId) : undefined
    return {
      id: ctx.newId(),
      exerciseKey: legacy ?? 'custom',
      customName: legacy ? '' : first.name.slice(0, 80),
      sets: list
        .sort((a, b) => a.set - b.set)
        .slice(0, 20)
        .map((s) => ({ id: ctx.newId(), weightKg: s.weightKg ?? 0, reps: repsOk(s) ? (s.reps as number) : null, ...(!repsOk(s) && timeOk(s) ? { durationS: Math.round(s.durationS as number) } : {}), ...(!repsOk(s) && distOk(s) ? { distanceM: Math.round(s.distanceM as number) } : {}), rir: s.rir != null && s.rir <= 5 ? s.rir : null, ...(s.kind ? { kind: s.kind } : {}) })),
    }
  })
  return { id: ctx.id, day: ctx.day, title: ctx.title.slice(0, 60), exercises, durationMin: null, rpe: null, diarySessionId: ctx.diarySessionId, note: '', createdAt: ctx.now, updatedAt: ctx.now }
}

/**
 * Was beim letzten Mal war: die Sätze der jüngsten erledigten Einheit mit
 * dieser Übung (alle Blöcke). Nur Anzeige — der Player schlägt nichts vor,
 * was nicht im Plan steht.
 */
export function lastSetsFor(exerciseId: string, blocks: StoredTrainingBlock[]): { day: string; sets: SetLogEntry[] } | null {
  let best: { day: string; sets: SetLogEntry[] } | null = null
  for (const b of blocks) {
    for (const c of b.completions) {
      const sets = (c.sets ?? []).filter((s) => s.exerciseId === exerciseId)
      if (sets.length > 0 && (!best || c.day > best.day)) best = { day: c.day, sets }
    }
  }
  return best
}

/** Volumen eines Satz-Logs: Summe Gewicht × Wiederholungen (nur Arbeitssätze mit beidem; Aufwärmen zählt nicht). */
export const setVolumeKg = (sets: SetLogEntry[]): number => Math.round(sets.reduce((sum, s) => sum + (s.kind !== 'warmup' && s.weightKg != null && s.reps != null ? s.weightKg * s.reps : 0), 0))
