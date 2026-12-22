import type { ActiveWorkout } from '@/domain/activeWorkout'
import { useAthleteNames } from '@/features/coach/useAthleteNames'
import { useAppData } from '@/lib/store/AppDataProvider'

/**
 * Gehört die laufende Einheit einem anderen Athleten als dem gewählten
 * (Trainer), steht sein Name davor und der Weg zurück wechselt zu ihm.
 */
export function useOtherAthlete(w: ActiveWorkout) {
  const { activeAthleteId, switchAthlete } = useAppData()
  const nameOf = useAthleteNames()
  const other = w.athleteId != null && w.athleteId !== activeAthleteId ? w.athleteId : null
  return {
    title: other ? `${nameOf(other)} · ${w.title}` : w.title,
    open: () => {
      if (other) switchAthlete(other)
    },
  }
}
