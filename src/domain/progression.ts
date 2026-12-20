import type { ProgressionRule } from '@/data/progressionRules'
import type { PlanMode } from '@/domain/planMode'
import type { SetLogEntry } from '@/domain/setLog'
import type { StoredTrainingBlock } from '@/lib/store/localStore'

/**
 * Wann spricht eine Progressionsregel (`data/progressionRules.ts`) für eine
 * höhere Last? Rein: kein React, kein Speicher.
 *
 * Gezählt wird je Einheit der LETZTE Arbeitssatz der Übung (Aufwärmsätze
 * zählen nicht). Ziel ist die obere Zahl der geplanten Wiederholungen
 * («6–8» → 8): Wer am oberen Ende zwei darüber liegt, liegt über der Spanne.
 */

/** Obere Zahl einer Wiederholungsangabe: «8» → 8, «6–8» → 8, «8 je Seite» → 8; ohne Zahl, mit Zeiteinheit oder Strecke («45 m») null. */
export function targetRepsOf(planned: string | null | undefined): number | null {
  if (!planned || /\d\s*(s|sek|sec|min|m)\b/i.test(planned)) return null
  const nums = planned.match(/\d+/g)?.map(Number) ?? []
  return nums.length > 0 ? Math.max(...nums) : null
}

/** Die letzten Einheiten mit dieser Übung, jüngste zuerst: je Einheit die Wiederholungen des letzten Arbeitssatzes. */
export function recentLastSets(exerciseId: string, blocks: StoredTrainingBlock[], n: number): { day: string; reps: number }[] {
  const out: { day: string; reps: number }[] = []
  for (const b of blocks)
    for (const c of b.completions) {
      const work = (c.sets ?? []).filter((s: SetLogEntry) => s.exerciseId === exerciseId && s.kind !== 'warmup' && s.reps != null)
      if (work.length > 0) out.push({ day: c.day, reps: work.sort((a, z) => a.set - z.set)[work.length - 1].reps as number })
    }
  return out.sort((a, z) => z.day.localeCompare(a.day)).slice(0, n)
}

/** Ist die Regel in diesem Bau sichtbar? Ungeprüft nur in der Vorschau. */
export const progressionVisible = (rule: ProgressionRule, mode: PlanMode): boolean => mode === 'preview' || (mode === 'live' && rule.review.state === 'reviewed')

/** Spricht die Regel für eine Steigerung? Braucht so viele Einheiten, wie die Regel verlangt, sonst nein. */
export function suggestsIncrease(rule: ProgressionRule, recent: { reps: number }[], targetReps: number | null): boolean {
  if (targetReps == null || recent.length < rule.consecutiveSessions) return false
  return recent.slice(0, rule.consecutiveSessions).every((s) => s.reps >= targetReps + rule.repsOverTarget)
}
