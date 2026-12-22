import type { StoredDiarySession, StoredWorkout } from '@/lib/store/localStore'

/**
 * Welche Tagebuch-Einheit nach dem Speichern eines Trainings steht; `null` = keine.
 *
 * Die Einheit aus dem Session Player (Notiz «plan:…» oder «frei:…») gehört
 * nicht dem Training: dort trägt das Training weder Dauer noch RPE
 * (`setLog.ts`). Wer im Trainingslog Gewicht oder Titel korrigiert, darf sie
 * nicht verlieren; übernommen wird nur, was eingetragen ist. Eine Einheit, die
 * das Training selbst angelegt hat, folgt ihm: ohne Dauer und RPE entfällt sie.
 */
export function diarySessionAfterSave({ old, workout, previous, sessionId, kind, unrated, previousUnrated }: {
  old: StoredDiarySession | undefined
  workout: StoredWorkout
  previous: StoredWorkout | null
  sessionId: string
  kind: StoredDiarySession['kind']
  /** RPE ausdrücklich «nicht erfasst», jetzt bzw. bisher. */
  unrated: boolean
  previousUnrated: boolean
}): StoredDiarySession | null {
  const { durationMin, rpe } = workout
  const wanted = durationMin != null && (rpe != null || unrated)
  const ownValues = previous != null && previous.durationMin != null && (previous.rpe != null || previousUnrated)
  if (old && (/^(plan|frei):/.test(old.note) || (!wanted && !ownValues))) {
    const kept: StoredDiarySession = { ...old, ...(durationMin != null ? { durationMin } : {}), ...(rpe != null ? { rpe } : {}) }
    if (rpe != null) delete kept.rpeNotRecorded
    return kept
  }
  if (!wanted) return null
  const note = workout.title.slice(0, 200)
  return rpe != null ? { id: sessionId, kind, durationMin, rpe, note } : { id: sessionId, kind, durationMin, rpe: null, rpeNotRecorded: true, note }
}
