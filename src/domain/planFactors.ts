/**
 * Was in einen Planvorschlag eingeht und was nicht (Betreiberentscheidung
 * 24.12., 19:00, Punkt 1). Nur Sportart, Alter, Trainingsalter und die
 * gewählten Tage rechnen die Regeln. Alles andere wird benannt, nicht
 * stillschweigend verrechnet: dafür gibt es keine Regel mit Quelle.
 */
export type PlanFactor = 'sport' | 'age' | 'trainingAge' | 'days' | 'time' | 'level' | 'goal' | 'load' | 'equipment' | 'complaints' | 'competition'

export interface PlanFactorInput {
  hasSport: boolean
  age: number | null
  trainingAgeYears: number | null
  days: number
  level: string | null
  goal: string
  sessionsPerWeek: number | null
  /** Protokollierte Einheiten der letzten 28 Tage. */
  workouts28: number
  gear: readonly string[]
  constraints: string
  pain: boolean
  competitionOn: string | null
}

export function planFactors(i: PlanFactorInput): { used: PlanFactor[]; noted: PlanFactor[]; missing: PlanFactor[] } {
  const used: PlanFactor[] = []
  const noted: PlanFactor[] = []
  const missing: PlanFactor[] = []
  const put = (f: PlanFactor, has: boolean, into = noted) => (has ? into : missing).push(f)
  put('sport', i.hasSport, used)
  put('age', i.age != null, used)
  put('trainingAge', i.trainingAgeYears != null, used)
  put('days', i.days > 0, used)
  // Die Zeit je Einheit wird nirgends erfasst.
  put('time', false)
  put('level', i.level != null)
  put('goal', i.goal.trim() !== '')
  put('load', i.workouts28 > 0 || i.sessionsPerWeek != null)
  put('equipment', i.gear.length > 0)
  put('complaints', i.pain || i.constraints.trim() !== '')
  put('competition', i.competitionOn != null)
  return { used, noted, missing }
}
