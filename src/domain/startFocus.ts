import { getTest } from '@/data/testCatalog'
import { daysSince, resultDay } from '@/domain/diary'
import { diagnosticFocus } from '@/domain/nextTest'
import { notAborted, type GoalProgress } from '@/domain/testGoal'
import { offeneZiele, staerkenProfil, type RuhtGrund, type StaerkenProfil } from '@/domain/staerken'
import type { DueTest } from '@/domain/reminders'
import type { RatingContext } from '@/domain/referenceSelection'
import type { StoredAssessment, StoredAthlete, StoredResult } from '@/lib/store/localStore'

/**
 * Die Lage der Hauptkarte auf der Startseite (docs/design/REGELN-13.md §2).
 *
 * Feste Rangfolge, die erste zutreffende gewinnt: offene Messung, erster
 * Besuch, erste Messung vorhanden, Wettkampf in höchstens 14 Tagen,
 * Wiederholung fällig, Wiedereinstieg nach langer Pause, Training geplant,
 * Ziel, aktueller Stand. Die Funktion wählt nur aus, was die Fachlogik schon
 * weiss; sie urteilt nicht und rät nicht, was zu trainieren ist.
 */

/** Bis zu so vielen Tagen vorher gehört der Wettkampf in die Hauptkarte. Festlegung der App. */
export const COMPETITION_NEAR_DAYS = 14
/** Ab so vielen Tagen ohne Messung und ohne Training gilt die Pause als lang. Festlegung der App. */
export const COMEBACK_AFTER_DAYS = 90

export interface StartEvent {
  name: string
  on: string
  daysLeft: number
}

export type StartFocus =
  | { kind: 'resume'; assessment: StoredAssessment }
  | { kind: 'first' }
  /** Es gibt nur abgebrochene Messungen: kein Stand, sondern die Wiederholung. */
  | { kind: 'repeat'; result: StoredResult }
  /** `due`: die Wiederholung dieses einen Tests steht schon an. */
  | { kind: 'baseline'; result: StoredResult; due: DueTest | null }
  | { kind: 'competition'; event: StartEvent }
  | { kind: 'retest'; due: DueTest }
  | { kind: 'comeback'; result: StoredResult }
  | { kind: 'training' }
  /** `ruht`: das Ziel ist offen, der Stand dazu aber zu alt oder nicht eindeutig vergleichbar. */
  | { kind: 'goal'; slug: string; progress: GoalProgress; ruht: RuhtGrund | null; performedAt: string }
  | { kind: 'state'; result: StoredResult }

export interface StartInput {
  assessments: StoredAssessment[]
  results: StoredResult[]
  /** Aus `dueTests`, überfälligste zuerst. */
  due: DueTest[]
  event: StartEvent | null
  /** Im Plan steht für heute eine offene Einheit. */
  plannedToday: boolean
  /** Ortstage der erfassten Trainingseinheiten. */
  workoutDays: string[]
  /** Selbst gesetzte Zielwerte je Test (`profile.testGoals`). */
  goals: Record<string, number>
  context?: RatingContext
  /** Das Stärkenprofil der Ansicht (mit Höchstalter); fehlt es, wird es hier gebildet. */
  profil?: StaerkenProfil
}

/**
 * Das erste offene Ziel, beim zuletzt gemessenen Test beginnend: keine Reihung
 * nach Abstand zum Ziel. Welche Ziele offen sind, entscheidet `staerken.ts`.
 */
export function openGoal(input: Pick<StartInput, 'results' | 'goals' | 'profil'>, asOf: Date = new Date()): { slug: string; progress: GoalProgress; ruht: RuhtGrund | null; performedAt: string } | null {
  const ohnePerson = { sex: null, birthDate: null, disciplineId: null, additionalDisciplineIds: [], testGoals: input.goals } as unknown as StoredAthlete['profile']
  const [erstes] = offeneZiele(input.profil ?? staerkenProfil({ profile: ohnePerson, results: input.results }, asOf))
  return erstes ? { slug: erstes.testSlug, progress: erstes.progress, ruht: erstes.ruht, performedAt: erstes.performedAt } : null
}

export function startFocus(input: StartInput, asOf: Date = new Date()): StartFocus {
  const base = diagnosticFocus(input.assessments, input.results, input.due)
  if (base.kind === 'resume') return base
  const measured = input.results.filter((r) => r.score != null && getTest(r.testSlug))
  if (measured.length === 0) return { kind: 'first' }
  const scored = measured.filter(notAborted)
  if (scored.length === 0) return { kind: 'repeat', result: measured.reduce((a, b) => (b.performedAt > a.performedAt ? b : a)) }
  if (scored.length === 1) {
    return { kind: 'baseline', result: scored[0], due: input.due.find((d) => d.slug === scored[0].testSlug && d.overdueDays >= 0) ?? null }
  }
  if (input.event && input.event.daysLeft >= 0 && input.event.daysLeft <= COMPETITION_NEAR_DAYS) return { kind: 'competition', event: input.event }
  if (base.kind === 'retest') return base
  const latest = scored.reduce((a, b) => (b.performedAt > a.performedAt ? b : a))
  const lastDay = [...measured.map((r) => resultDay(r.performedAt)), ...input.workoutDays].sort().at(-1)!
  if (daysSince(lastDay, asOf) >= COMEBACK_AFTER_DAYS) return { kind: 'comeback', result: latest }
  if (input.plannedToday) return { kind: 'training' }
  const goal = openGoal(input, asOf)
  if (goal) return { kind: 'goal', ...goal }
  return { kind: 'state', result: latest }
}

/**
 * Der Test, den die Hauptkarte der Startseite empfiehlt — dieselbe Quelle für
 * Übersicht, Ergebnis und Leistungsprofil. Führt die Hauptkarte zu keinem
 * Test (Wettkampf, Training, Stand …), gilt `vorschlag` aus `nextTests`.
 */
export function empfohlenerTest<V extends { slug: string; reasons: string[] }>(focus: StartFocus, vorschlag: V | null): { slug: string; reasons: string[] } | null {
  if (focus.kind === 'retest') return { slug: focus.due.slug, reasons: ['overdue'] }
  if (focus.kind === 'baseline' && focus.due) return { slug: focus.due.slug, reasons: ['overdue'] }
  if (focus.kind === 'goal') return { slug: focus.slug, reasons: ['goal_fit'] }
  return vorschlag
}
