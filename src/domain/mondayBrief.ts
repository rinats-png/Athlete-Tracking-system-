import type { MaxAgeSettings } from '@/domain/testMaxAge'
import { ratingContextOf } from '@/domain/referenceSelection'
import { changeNumbers, type Fact } from '@/domain/askKydon'
import { basisFacts, basisSummary, athleteToday } from '@/domain/performanceView'
import { situationFacts } from '@/domain/changeSituation'
import { weekReview } from '@/domain/weekReview'
import { daysTo, hasTarget, weeksAgainstTarget } from '@/domain/weeklyPlan'
import type { ReminderSettings } from '@/domain/reminders'
import type { StoredAthlete } from '@/lib/store/localStore'

/**
 * Der Montagsbrief (Produktdoktrin §19, §31): eine Seite aus festen Fakten —
 * Datenlage, Befund, Belastung der Woche, nächster Schritt.
 *
 * «Nächster Schritt» heißt hier: welche MESSUNG als Nächstes sinnvoll ist
 * (überfällig, sonst fehlend). Kein Trainingsrat. Der Brief besteht aus
 * Fakten im Format von `askKydon`; ein Sprachmodell dürfte sie später nur
 * umformulieren (`answerGuard`), die feste Vorlage ist der Rückfall.
 */

export interface BriefInput {
  athlete: Pick<StoredAthlete, 'profile' | 'results' | 'workouts' | 'diary'> & Partial<Pick<StoredAthlete, 'activities'>>
  reminders: ReminderSettings
  maxAge?: MaxAgeSettings
}

export interface MondayBrief {
  from: string
  to: string
  facts: Fact[]
}

const fact = (key: string, params: Fact['params'] = {}): Fact => ({ key, params })

export function mondayBrief(input: BriefInput, asOf: Date = new Date()): MondayBrief {
  const { athlete, reminders } = input
  const review = weekReview({ diary: athlete.diary, results: athlete.results, reminders, activities: athlete.activities, workouts: athlete.workouts, context: ratingContextOf(athlete.profile) }, asOf)
  const basis = basisSummary(athlete.profile.disciplineId, athlete.results, ratingContextOf(athlete.profile), asOf, input.maxAge)
  const facts: Fact[] = [fact('form', basisFacts(basis))]

  if (review.win) {
    facts.push(fact('finding', { slug: review.win.slug, ...changeNumbers(review.win.slug, review.win.report) }))
  }
  // Ein belegter Rückgang wird genannt, und Offenes heisst offen: nie «keine Veränderung» (Regel 7).
  if (review.drop) facts.push(fact('declined', { slug: review.drop.slug, ...changeNumbers(review.drop.slug, review.drop.report) }))
  facts.push(...situationFacts(review.situations, review.held))

  facts.push(
    review.load.previousWeeklyMean != null
      ? fact('load', { week: Math.round(review.load.week), mean: review.load.previousWeeklyMean })
      : fact('loadNoBaseline', { week: Math.round(review.load.week) }),
  )
  facts.push(fact('checkins', { days: review.checkinDays }))

  const target = athlete.profile.weeklyTarget
  if (hasTarget(target)) {
    const w = weeksAgainstTarget(athlete.diary, target, asOf, 1)[0]
    facts.push(fact('plan', { sessions: w.sessions, sessionsTarget: target.sessions ?? -1, load: w.loadAU, loadTarget: target.loadAU ?? -1 }))
  }
  const comp = athlete.profile.competition
  if (comp && daysTo(comp.on, asOf) >= 0) facts.push(fact('countdown', { days: daysTo(comp.on, asOf), name: comp.name }))

  const today = athleteToday({ profile: athlete.profile, results: athlete.results, workouts: athlete.workouts }, asOf)
  if (review.overdue.length > 0) {
    const o = review.overdue[0]
    facts.push(fact('nextOverdue', { slug: o.slug, days: Math.max(0, o.overdueDays) }))
  } else if (today.coverage && today.coverage.missing.length > 0) {
    facts.push(fact('nextMissing', { slug: today.coverage.missing[0] }))
  } else {
    facts.push(fact('nextNone'))
  }
  return { from: review.from, to: review.to, facts }
}
