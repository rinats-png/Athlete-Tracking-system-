import { samePerson, type ActiveWorkout } from '@/domain/activeWorkout'
import { isOwnProfile } from '@/domain/athleteName'
import { useBoth } from '@/features/auth/useBoth'
import { useAthleteNames } from '@/features/coach/useAthleteNames'
import { useAppData } from '@/lib/store/AppDataProvider'

/**
 * Gehört die laufende Einheit einem anderen Athleten als dem gewählten
 * (Trainer), steht sein Name davor und der Weg zurück wechselt zu ihm.
 */
export function useOtherAthlete(w: ActiveWorkout) {
  const { activeAthleteId, athletes, role, switchAthlete, switchArea } = useAppData()
  const both = useBoth()
  const nameOf = useAthleteNames()
  const target = w.athleteId != null && w.athleteId !== activeAthleteId ? athletes.find((a) => samePerson(w, a)) : undefined
  const other = target?.id ?? null
  return {
    title: other ? `${nameOf(other)} · ${w.title}` : w.title,
    open: () => {
      if (!target) return
      // «Beides»: der Athletenbereich zeigt nur das eigene Profil (AreaSwitch).
      if (both && role === 'solo' && !isOwnProfile(target)) switchArea('coach')
      switchAthlete(target.id)
    },
  }
}
