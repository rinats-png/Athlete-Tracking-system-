import type { MaxAgeSettings } from '@/domain/testMaxAge'
import { notAborted } from '@/domain/protocolMatch'
import { resultDay } from '@/domain/diary'
import { ratingContextOf } from '@/domain/rating'
import { judgedChange, type JudgedChange } from '@/domain/performanceAssessment'
import { heldFact } from '@/domain/changeSituation'
import { comparableResults, type ChangeReport } from '@/domain/change'
import { overdueTests, type ReminderSettings } from '@/domain/reminders'
import { changeCounts, athleteToday, basisFacts, basisSummary, recentChanges } from '@/domain/performanceView'
import { getTest } from '@/data/testCatalog'
import type { StoredAthlete, StoredResult } from '@/lib/store/localStore'
import { latestComparable } from '@/domain/protocolMatch'
import { comparableByProtocol } from '@/domain/protocolRevision'
import { statedMethod } from '@/domain/protocolMatch'
import { variantKeyOf } from '@/domain/testVariantEntry'
import { isPendingAxis } from '@/data/profileAxes'

/**
 * Fragen an KYDON (Produktdoktrin §30, §31): feste Fragen, deterministische
 * Antworten aus den Rechenstellen der App. Kein Sprachmodell, kein Netz.
 *
 * Jede Antwort ist eine Liste von FAKTEN (Schlüssel plus Zahlen), die die
 * Oberfläche in der Sprache des Nutzers ausschreibt. Ein Sprachmodell dürfte
 * später dieselben Fakten nur umformulieren — nie neue Zahlen erzeugen (siehe
 * `answerGuard.ts`). Es wird nichts erklärt, was die Daten nicht hergeben:
 * keine Ursache, kein Rat, kein Urteil über die Person.
 */

export type QuestionKey = 'development' | 'changed' | 'overdue' | 'whyUnchanged' | 'missing' | 'methods' | 'confidence'

export interface QuestionDef {
  key: QuestionKey
  /** Braucht die Frage einen Test, auf den sie sich bezieht? */
  needsTest: boolean
}

/** Die Fragen aus der Doktrin, in dieser Reihenfolge. */
export const QUESTIONS: QuestionDef[] = [
  { key: 'development', needsTest: true },
  { key: 'changed', needsTest: false },
  { key: 'overdue', needsTest: false },
  { key: 'whyUnchanged', needsTest: true },
  { key: 'missing', needsTest: false },
  { key: 'methods', needsTest: false },
  { key: 'confidence', needsTest: false },
]

export type FactValue = string | number
export interface Fact {
  key: string
  params: Record<string, FactValue>
}

export interface Answer {
  question: QuestionKey
  /** Auf welchem Test die Antwort beruht, falls einer gewählt war. */
  testSlug: string | null
  facts: Fact[]
  /** Ob es überhaupt etwas zu sagen gab. Leere Antworten sagen, was fehlt. */
  empty: boolean
  /** Wohin man für die Details kommt. */
  link: string | null
}

export interface AskInput {
  athlete: Pick<StoredAthlete, 'profile' | 'results' | 'workouts'>
  reminders: ReminderSettings
  testSlug?: string | null
  /** Höchstalter der Trainerperson; ohne gilt die Vorgabe. */
  maxAge?: MaxAgeSettings
}

const fact = (key: string, params: Record<string, FactValue> = {}): Fact => ({ key, params })
const day = resultDay

/** Tests, zu denen es mindestens eine bewertete Messung gibt — die Auswahl für Fragen mit Test. */
export function askableTests(results: StoredResult[]): string[] {
  return [...new Set(results.filter((r) => r.score != null && getTest(r.testSlug)).map((r) => r.testSlug))]
}

function series(results: StoredResult[], slug: string): StoredResult[] {
  return comparableByProtocol(results).filter((r) => r.testSlug === slug && r.score != null && notAborted(r)).sort((a, b) => a.performedAt.localeCompare(b.performedAt))
}

export function answer(question: QuestionKey, input: AskInput, asOf: Date = new Date()): Answer {
  const { athlete, reminders } = input
  const slug = input.testSlug ?? null
  const results = athlete.results
  const base = (facts: Fact[], link: string | null = null, empty = false): Answer => ({ question, testSlug: slug, facts, empty, link })

  switch (question) {
    case 'development': {
      const s = slug ? series(results, slug) : []
      if (!slug || s.length === 0) return base([fact('noMeasurements')], '/tests', true)
      const test = getTest(slug)
      const unit = test?.primaryUnit ?? ''
      const last = latestComparable(s)!
      // Verglichen wird nur unter dem Protokoll der jüngsten Messung.
      const same = comparableResults(results, slug, undefined, last)
      const first = same[0]
      const facts = [fact('count', { n: s.length, unit })]
      if (s.length === 1) return base([...facts, fact('single', { value: last.score as number, unit, day: day(last.performedAt) })], `/verlauf/test/${slug}`)
      if (same.length === 1) return base([...facts, fact('single', { value: last.score as number, unit, day: day(last.performedAt) }), fact('otherProtocol', { n: s.length - 1 })], `/verlauf/test/${slug}`)
      const rep = judgedChange(results, last, ratingContextOf(athlete.profile))
      facts.push(fact('firstLast', { first: first.score as number, last: last.score as number, unit, firstDay: day(first.performedAt), lastDay: day(last.performedAt) }))
      facts.push(...verdictFacts(slug, rep), ...heldFacts(slug, rep))
      if (s.length > same.length) facts.push(fact('otherProtocol', { n: s.length - same.length }))
      return base(facts, `/verlauf/test/${slug}`)
    }
    case 'changed': {
      const all = recentChanges(results, Infinity, ratingContextOf(athlete.profile), input.maxAge, asOf)
      const proven = all.filter((c) => c.report.verdict === 'better' || c.report.verdict === 'worse').slice(0, 10)
      const held = all.flatMap((c) => heldFacts(c.slug, c.report)).slice(0, 10)
      if (proven.length === 0) return held.length > 0 ? base(held, '/verlauf') : base([fact('noneProven')], '/verlauf', true)
      return base(
        [fact('changedOf', changeCounts(all)), // Ein ruhender Stand wird nie ohne sein Alter genannt (`staerken.ts`).
        ...proven.flatMap((c) => [
          fact('changed', { slug: c.slug, verdict: c.report.verdict, ...changeNumbers(c.slug, c.report) }),
          ...(c.ruht ? [fact(c.ruht === 'zu_alt' ? 'changedAged' : 'changedUnclear', { slug: c.slug, day: day(c.result.performedAt) })] : []),
        ]), ...held],
        '/verlauf',
      )
    }
    case 'overdue': {
      if (!reminders.remindersEnabled) return base([fact('remindersOff')], '/profil', true)
      const due = overdueTests(results, reminders, asOf)
      if (due.length === 0) return base([fact('noneOverdue')], '/verlauf/erinnerungen', true)
      return base(due.slice(0, 8).map((d) => fact('overdue', { slug: d.slug, days: d.overdueDays, last: day(d.lastPerformedAt) })), '/verlauf/erinnerungen')
    }
    case 'whyUnchanged': {
      const s = slug ? series(results, slug) : []
      if (!slug || s.length === 0) return base([fact('noMeasurements')], '/tests', true)
      const last = latestComparable(s)!
      const rep = judgedChange(results, last, ratingContextOf(athlete.profile))
      if (rep.verdict === 'first') return base([rep.otherProtocol > 0 ? fact('otherProtocol', { n: rep.otherProtocol }) : fact('first')], `/verlauf/test/${slug}`)
      if (rep.verdict === 'unknown_error') return base([fact('errorUnknown', { points: rep.points }), fact('change', changeNumbers(slug, rep))], `/verlauf/test/${slug}`)
      if (rep.verdict === 'within_noise') {
        return base(
          [
            fact('withinNoise', { points: rep.points, ...changeNumbers(slug, rep) }),
            ...heldFacts(slug, rep),
          ],
          `/verlauf/test/${slug}`,
        )
      }
      return base([fact('notUnchanged', { verdict: rep.verdict, ...changeNumbers(slug, rep) })], `/verlauf/test/${slug}`)
    }
    case 'missing': {
      const today = athleteToday({ profile: athlete.profile, results, workouts: athlete.workouts }, asOf)
      const facts: Fact[] = []
      if (today.coverage) {
        facts.push(fact('coverage', { measured: today.coverage.measured, total: today.coverage.total }))
        for (const m of today.coverage.missing) facts.push(fact('missingTest', { slug: m }))
        if (today.coverage.stale.length > 0) facts.push(fact('stale', { count: today.coverage.stale.length }))
      } else facts.push(fact('noDiscipline'))
      const unmeasured = today.dimensions.filter((d) => d.status === 'unmeasured' && !isPendingAxis(d.axisId)).length
      const noRef = today.dimensions.filter((d) => d.status === 'noReference').length
      if (unmeasured > 0) facts.push(fact('dimsUnmeasured', { count: unmeasured }))
      if (noRef > 0) facts.push(fact('dimsNoReference', { count: noRef }))
      const nothing = facts.length === 1 && facts[0].key === 'coverage' && today.coverage?.missing.length === 0
      return base(nothing ? [facts[0], fact('nothingMissing')] : facts, '/performance', false)
    }
    case 'methods': {
      const differing: Fact[] = []
      let checked = 0
      for (const slugOf of askableTests(results)) {
        const s = series(results, slugOf)
        if (s.length < 2) continue
        checked++
        const combos = new Set(s.map((r) => [statedMethod(r) ?? '', variantKeyOf(r).replaceAll('/', '') && variantKeyOf(r), r.context.surface, r.context.equipment].join('|')))
        const known = [...combos].filter((c) => c.replace(/\|/g, '') !== '')
        if (known.length > 1) differing.push(fact('methodsDiffer', { slug: slugOf, n: known.length }))
      }
      if (checked === 0) return base([fact('noRepeats')], '/verlauf', true)
      if (differing.length === 0) return base([fact('allComparable', { count: checked })], '/verlauf')
      return base(differing, '/verlauf')
    }
    case 'confidence': {
      const basis = basisSummary(athlete.profile.disciplineId, results, ratingContextOf(athlete.profile), asOf)
      return base([fact('basis', basisFacts(basis))], '/performance', basis.measured === 0)
    }
  }
}

/**
 * Veränderung und Grenze ohne Vorzeichen, mit ihrer Einheit: Prozent, wo sie
 * etwas bedeuten, sonst die Einheit des Tests. Als Zahlen, damit der
 * Zahlenwächter (`answerGuard.ts`) sie prüfen kann.
 */
export function changeNumbers(slug: string, report: ChangeReport): { amount: number; limit: number; unit: string } {
  if (report.changePercent != null) return { amount: Math.abs(report.changePercent), limit: report.detectablePercent ?? 0, unit: '%' }
  const r2 = (n: number | null) => Math.round(Math.abs(n ?? 0) * 100) / 100
  return { amount: r2(report.difference), limit: r2(report.detectable), unit: getTest(slug)?.primaryUnit ?? '' }
}

const heldFacts = (slug: string, { held }: JudgedChange): Fact[] => (held ? [heldFact(slug, held)] : [])

function verdictFacts(slug: string, report: ChangeReport): Fact[] {
  const { verdict } = report
  const numbers = changeNumbers(slug, report)
  if (verdict === 'better' || verdict === 'worse') return [fact('verdict', { verdict, ...numbers })]
  if (verdict === 'within_noise') return [fact('verdictNoise', numbers)]
  if (verdict === 'unknown_error') return [fact('verdictUnknown', { amount: numbers.amount, unit: numbers.unit })]
  return []
}
