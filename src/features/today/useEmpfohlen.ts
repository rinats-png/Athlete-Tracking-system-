import { athleteToday } from '@/domain/performanceView'
import { dueTests } from '@/domain/reminders'
import { empfohlenerTest, startFocus } from '@/domain/startFocus'
import { ratingContextOf, reminderSettingsOf } from '@/features/shared/profileContext'
import { useStaerken } from '@/features/shared/StaerkenListe'
import { useAppData } from '@/lib/store/AppDataProvider'

/** Die Empfehlung der Startseite für Ergebnis und Leistungsprofil (`empfohlenerTest`). */
export function useEmpfohlen<V extends { slug: string; reasons: string[] }>(vorschlag: V | null) {
  const { data, coachMaxAge, workouts } = useAppData()
  const profil = useStaerken()
  const focus = startFocus({
    assessments: data.assessments,
    results: data.results,
    due: dueTests(data.results, reminderSettingsOf(data.profile)),
    event: athleteToday({ profile: data.profile, results: data.results, workouts }, new Date(), coachMaxAge).event,
    plannedToday: false,
    workoutDays: workouts.map((w) => w.day),
    goals: data.profile.testGoals,
    context: ratingContextOf(data.profile),
    profil,
  })
  return empfohlenerTest(focus, vorschlag)
}
