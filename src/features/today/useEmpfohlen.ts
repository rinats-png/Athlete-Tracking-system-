import { useMemo } from 'react'
import { localDay } from '@/domain/diary'
import { athleteToday } from '@/domain/performanceView'
import { planMode } from '@/domain/planMode'
import { dueTests } from '@/domain/reminders'
import { openPlan } from '@/domain/selfMadePlan'
import { empfohlenerTest, startFocus } from '@/domain/startFocus'
import { catchUpOccurrences, occurrences, openOccurrencesOn } from '@/domain/blockDays'
import { ratingContextOf, reminderSettingsOf } from '@/features/shared/profileContext'
import { useStaerken } from '@/features/shared/StaerkenListe'
import { useAppData } from '@/lib/store/AppDataProvider'

/**
 * Die Lage der Hauptkarte samt Plan von heute — eine Berechnung für
 * Übersicht, Ergebnis und Leistungsprofil. Sonst empföhle die eine Ansicht
 * das Training und die andere den Zieltest.
 */
export function useStartFocus() {
  const { data, coachMaxAge, workouts, trainingBlocks } = useAppData()
  const day = localDay()
  const active = trainingBlocks.find((b) => b.status === 'active') ?? null
  const block = openPlan(active, planMode(import.meta.env?.VITE_TRAINING_PLAN))
  const plan = useMemo(() => {
    if (!block) return null
    const open = openOccurrencesOn(block, day)[0] ?? null
    const missed = catchUpOccurrences(block, day).at(-1) ?? null
    const upcoming = occurrences(block, day).find((o) => !o.done && o.date > day) ?? null
    return { open, missed, upcoming }
  }, [block, day])
  const today = useMemo(() => athleteToday({ profile: data.profile, results: data.results, workouts }, new Date(), coachMaxAge), [data.profile, data.results, workouts, coachMaxAge])
  const profil = useStaerken()
  const due = dueTests(data.results, reminderSettingsOf(data.profile))
  const focus = startFocus({
    assessments: data.assessments,
    results: data.results,
    due,
    event: today.event,
    plannedToday: !!plan?.open,
    workoutDays: workouts.map((w) => w.day),
    goals: data.profile.testGoals,
    context: ratingContextOf(data.profile),
    profil,
  })
  return { focus, plan, block, active, today, day, due }
}

/** Die Empfehlung der Startseite für Ergebnis und Leistungsprofil (`empfohlenerTest`). */
export function useEmpfohlen<V extends { slug: string; reasons: string[] }>(vorschlag: V | null) {
  return empfohlenerTest(useStartFocus().focus, vorschlag)
}
