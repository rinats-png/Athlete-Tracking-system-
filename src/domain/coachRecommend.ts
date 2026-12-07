import { coreSlugs, type Discipline } from '@/data/sportProfiles'
import { MAX_REQUIRED_TESTS } from '@/data/coachSettings'
import { EMPTY_MAX_AGE, resolveMaxAge, type MaxAgeSettings } from '@/domain/testMaxAge'
import { DIMS_OF_GOAL, FIT_ORDER, hasGear, PLAN_WEEKDAY, planFit, planReviewed, type PlanFit } from '@/domain/library'
import type { LibraryExercise, MethodRule, PlanHead, PlanWeek } from '@/domain/libraryTypes'
import type { GateResult } from '@/domain/planGate'
import type { RequirementGap } from '@/domain/requirementGap'
import type { PlanMode } from '@/domain/planMode'
import type { StoredResult } from '@/lib/store/localStore'
import type { PerformanceDimension } from '@/types/domain'

/**
 * KYDON-Coach: welcher Bibliotheksplan passt — erst NACH bestandenem
 * Bewertungstor (Trainingsbibliothek, Bereich 10).
 *
 * Deterministisch, ohne Sprachmodell (Doktrin, Nachtrag 1, Punkt 2). Die
 * Empfehlung wählt aus den vorhandenen Plänen und erklärt, warum; sie
 * dosiert nichts und übernimmt nichts — übernommen wird nur auf der Seite des
 * Plans, mit eigenem Tipp (Nachtrag 1, Punkt 5).
 *
 * Voraussetzungen, sonst gibt es keine Empfehlung, sondern die Liste dessen,
 * was fehlt:
 *  1. das Bewertungstor ist offen (`planGate.ts`, Stufe VERORDNEN);
 *  2. jeder Pflichttest des Profils (die Kerntests der Sportart, höchstens
 *     sechs) hat eine Messung, die nicht älter ist als sein Höchstalter
 *     (`data/coachSettings.ts`, Produkteinstellung, kein Normwert; in der
 *     Oberfläche einstellbar, Auflösung in `domain/testMaxAge.ts`).
 *
 * Auswahl (Rangfolge, jede Stufe eine Produktfestlegung, Teil des Reviews):
 *  1. Sportart: Plan für diese Sportart gebaut (`match`) vor Plan, der eine
 *     stark verlangte Fähigkeit trainiert (`supports`); «anderer Schwerpunkt»
 *     wird nie empfohlen (`planFit` in `library.ts`).
 *  2. Größte belegte Lücke: die offene Achse mit dem größten Hebel, die
 *     gemessen ist (`requirementGap.ts`). Pläne, deren Ziel diese Fähigkeit
 *     trainiert (`DIMS_OF_GOAL`), gehen vor. Die Zuordnung Ziel → Fähigkeit
 *     ist eine Einordnung, keine Wirkungsaussage.
 *  3. Ziel/Phase: mit Wettkampf in höchstens 12 Wochen Pläne für die
 *     spezifische Phase, sonst Aufbau-/Grundlagenpläne.
 *  4. Trainingsalter unter einem Jahr: Einsteigerpläne vor Fortgeschrittenen.
 * Ein Plan wird vor dem Ranking ausgeschlossen, wenn die Laufzeit, die
 * Einheiten je Woche oder die Pflichtausstattung nicht zu den Angaben passen.
 * Bei gleicher Sportart und Lücke entscheidet die Anzahl der übrigen Hinweise;
 * eine falsche Phase wiegt doppelt.
 *
 * Prüfstatus (Regel 11): Ein Plan ist erst geprüft, wenn alle seine Regeln
 * geprüft sind (`planReviewed`). Ungeprüfte Pläne empfiehlt der Coach nur im
 * Vorschaumodus (`VITE_TRAINING_PLAN=preview`) und sagt es dazu.
 */

export const EVENT_PHASE_WEEKS = 12

export type TestFreshness = 'ok' | 'stale' | 'missing'

export interface RequiredTestRow {
  slug: string
  status: TestFreshness
  latest: string | null
  ageDays: number | null
  maxAgeDays: number
}

export type ReasonCode =
  | 'fit_match'
  | 'fit_supports'
  | 'gap'
  | 'phase_event'
  | 'phase_base'
  | 'phase_other'
  | 'too_long'
  | 'time_ok'
  | 'time_over'
  | 'gear_ok'
  | 'gear_missing'
  | 'gear_unknown'
  | 'minutes_over'
  | 'minutes_unknown'
  | 'days_conflict'
  | 'days_unknown'
  | 'level_beginner'
  | 'level_high'

export interface Reason {
  code: ReasonCode
  params: Record<string, string | number>
}

export interface PlanRecommendation {
  plan: PlanHead
  fit: Exclude<PlanFit, 'other'>
  /** Was für den Plan spricht. */
  reasons: Reason[]
  /** Was nicht passt — sichtbar, nicht still. */
  warnings: Reason[]
  trainsGap: boolean
  reviewed: boolean
  unreviewedRules: number
  totalRules: number
}

export type CoachStatus = 'ready' | 'gate_closed' | 'tests_missing' | 'no_plan' | 'no_eligible_plan' | 'unreviewed_hidden'

export interface CoachResult {
  status: CoachStatus
  tests: RequiredTestRow[]
  /** Größte belegte Lücke, wenn es eine gibt. */
  gap: PerformanceDimension | null
  best: PlanRecommendation | null
  alternatives: PlanRecommendation[]
  excluded: PlanRecommendation[]
}

export interface CoachInput {
  discipline: Pick<Discipline, 'id' | 'tests' | 'dimensionWeights'>
  gate: GateResult
  gap: RequirementGap
  results: StoredResult[]
  plans: PlanHead[]
  rules: MethodRule[]
  mode: PlanMode
  asOf: Date
  sessionsPerWeek?: number | null
  trainingAgeYears?: number | null
  competitionDay?: string | null
  /** Geräte am Ort (`eq_…`); ohne gearKnown gilt die bisherige leere Liste als unbekannt. */
  gear?: string[]
  gearKnown?: boolean
  minutesPerSession?: number | null
  dayMinutes?: readonly { day: number; minutes: number }[]
  allowedDays?: number[] | null
  /** Wochen und Übungen für den Abgleich bei angegebener Ausstattung. */
  planWeeks?: Record<string, PlanWeek[]> | null
  exercises?: LibraryExercise[] | null
  /** Abweichendes Höchstalter je Test (sonst `TEST_MAX_AGE_DAYS`, dann der Standard). */
  maxAgeOverrides?: Record<string, number>
  /** Eingestelltes Höchstalter (Standard und je Test, `domain/testMaxAge.ts`). */
  maxAge?: MaxAgeSettings
}

const DAY = 86_400_000
const HARD_CONSTRAINTS: ReadonlySet<ReasonCode> = new Set(['too_long', 'time_over', 'gear_missing', 'gear_unknown', 'minutes_over', 'minutes_unknown', 'days_conflict', 'days_unknown'])

/** Höchstalter eines Tests: Abweichung als Parameter vor der Einstellung (`resolveMaxAge`). */
export function maxAgeFor(slug: string, overrides: Record<string, number> = {}, settings: MaxAgeSettings = EMPTY_MAX_AGE): number {
  return resolveMaxAge(slug, { ...settings, perTest: { ...settings.perTest, ...overrides } }).days
}

/** Pflichttests des Profils mit Aktualität. */
export function requiredTests(discipline: Pick<Discipline, 'tests'>, results: StoredResult[], asOf: Date, overrides: Record<string, number> = {}, settings: MaxAgeSettings = EMPTY_MAX_AGE): RequiredTestRow[] {
  return coreSlugs(discipline as Discipline)
    .slice(0, MAX_REQUIRED_TESTS)
    .map((slug) => {
      const own = results.filter((r) => r.testSlug === slug && r.score != null)
      const latest = own.reduce<string | null>((a, r) => (a == null || r.performedAt > a ? r.performedAt : a), null)
      const ageDays = latest ? Math.floor((asOf.getTime() - Date.parse(latest)) / DAY) : null
      const maxAgeDays = maxAgeFor(slug, overrides, settings)
      const status: TestFreshness = latest == null ? 'missing' : (ageDays ?? 0) > maxAgeDays ? 'stale' : 'ok'
      return { slug, status, latest, ageDays, maxAgeDays }
    })
}

/** Größte belegte Lücke: offene, gemessene Achse mit dem größten Hebel. */
export function largestGap(gap: RequirementGap): PerformanceDimension | null {
  return gap.ranked.find((r) => r.open && r.measurements > 0 && r.dimension != null)?.dimension ?? null
}

const phaseClass = (p: PlanHead): 'event' | 'base' | 'all' => {
  const ph = (p.phase_applicability ?? '').toUpperCase()
  if (ph === 'ALL') return 'all'
  return /PEAK|COMP|SPECIFIC/.test(ph) ? 'event' : 'base'
}

/** Übungen des Plans, deren Gerät hier fehlt (je Übung einmal gezählt). */
export function missingGear(weeks: PlanWeek[], exercises: LibraryExercise[], gear: string[], known = gear.length > 0): number {
  if (!known) return 0
  const byId = new Map(exercises.map((e) => [e.id, e]))
  const available = ['eq_bodyweight', ...gear]
  const missing = new Set<string>()
  for (const w of weeks)
    for (const s of w.sessions)
      for (const it of s.items) {
        if (it.kind === 'exercise') {
          const e = byId.get(it.exercise_id)
          if (!e || !hasGear(e, available)) missing.add(it.exercise_id)
        } else {
          if (it.modality === 'RUDERERGOMETER' && !available.includes('eq_rowerg')) missing.add(it.modality)
          if (it.modality === 'ASSAULT_BIKE' && !available.includes('eq_airbike')) missing.add(it.modality)
        }
      }
  return missing.size
}

export function coachRecommendation(input: CoachInput): CoachResult {
  const tests = requiredTests(input.discipline, input.results, input.asOf, input.maxAgeOverrides, input.maxAge)
  const gapDim = largestGap(input.gap)
  const base = { tests, gap: gapDim, best: null, alternatives: [] as PlanRecommendation[], excluded: [] as PlanRecommendation[] }
  if (!input.gate.open) return { ...base, status: 'gate_closed' }
  if (tests.length === 0 || tests.some((t) => t.status !== 'ok')) return { ...base, status: 'tests_missing' }

  const today = input.asOf.toISOString().slice(0, 10)
  const daysToEvent = input.competitionDay && input.competitionDay >= today ? (Date.parse(`${input.competitionDay}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY : null
  const weeksToEvent = daysToEvent != null ? Math.floor(daysToEvent / 7) : null
  const wanted: 'event' | 'base' = daysToEvent != null && daysToEvent <= EVENT_PHASE_WEEKS * 7 ? 'event' : 'base'
  const gear = input.gear ?? []
  const dayMinutes = new Map((input.dayMinutes ?? [])
    .filter(({ day }) => input.allowedDays?.includes(day)).map(({ day, minutes }) => [day, minutes]))

  const candidates: (PlanRecommendation & { penalty: number })[] = []
  for (const plan of input.plans) {
    const fit = planFit(plan.goal, input.discipline)
    if (fit == null || fit === 'other') continue
    const reasons: Reason[] = [{ code: fit === 'match' ? 'fit_match' : 'fit_supports', params: { goal: plan.goal } }]
    const warnings: Reason[] = []
    const trainsGap = gapDim != null && (DIMS_OF_GOAL[plan.goal] ?? []).includes(gapDim)
    if (trainsGap) reasons.push({ code: 'gap', params: { dimension: gapDim! } })
    const pc = phaseClass(plan)
    if (pc === 'all' || pc === wanted) reasons.push({ code: wanted === 'event' ? 'phase_event' : 'phase_base', params: { weeks: weeksToEvent ?? 0 } })
    else warnings.push({ code: 'phase_other', params: { weeks: weeksToEvent ?? 0 } })
    if (weeksToEvent != null && plan.weeks > weeksToEvent) warnings.push({ code: 'too_long', params: { weeks: plan.weeks, left: weeksToEvent } })
    if (input.sessionsPerWeek != null) {
      if (plan.sessions_per_week <= input.sessionsPerWeek) reasons.push({ code: 'time_ok', params: { n: plan.sessions_per_week, have: input.sessionsPerWeek } })
      else warnings.push({ code: 'time_over', params: { n: plan.sessions_per_week, have: input.sessionsPerWeek } })
    }
    const weeks = input.planWeeks?.[plan.plan_id]
    const sessions = weeks?.flatMap((week) => week.sessions) ?? []
    if (input.allowedDays != null) {
      const days = sessions.map((session) => PLAN_WEEKDAY[session.day])
      const permitted = new Set(input.allowedDays)
      if (!days.length || days.some((day) => day == null)) warnings.push({ code: 'days_unknown', params: {} })
      if (days.some((day) => day != null && !permitted.has(day))) warnings.push({ code: 'days_conflict', params: {} })
    }
    if (input.gearKnown ?? gear.length > 0) {
      if (!weeks?.length || !input.exercises?.length) warnings.push({ code: 'gear_unknown', params: {} })
      else {
        const m = missingGear(weeks, input.exercises, gear, true)
        if (m === 0) reasons.push({ code: 'gear_ok', params: {} })
        else warnings.push({ code: 'gear_missing', params: { n: m } })
      }
    }
    if (input.minutesPerSession != null || dayMinutes.size > 0) {
      if (!sessions.length) warnings.push({ code: 'minutes_unknown', params: {} })
      else {
        let unknown = false
        let over: { n: number; have: number } | null = null
        for (const session of sessions) {
          const day = PLAN_WEEKDAY[session.day]
          const budget = (day == null ? undefined : dayMinutes.get(day)) ?? input.minutesPerSession
          if (budget == null) continue
          const documentedMinutes = session.items.reduce((total, item) =>
            total + (item.kind === 'conditioning' ? item.duration_min ?? 0 : 0), 0)
          if (documentedMinutes > budget && (!over || documentedMinutes - budget > over.n - over.have)) {
            over = { n: documentedMinutes, have: budget }
          }
          if (!session.items.length || session.items.some((item) => item.kind !== 'conditioning' || item.duration_min == null)) unknown = true
        }
        if (over) warnings.push({ code: 'minutes_over', params: over })
        else if (unknown) warnings.push({ code: 'minutes_unknown', params: {} })
      }
    }
    const beginnerPlan = plan.levelClass === 'beginner'
    if (input.trainingAgeYears != null && input.trainingAgeYears < 1) {
      if (beginnerPlan) reasons.push({ code: 'level_beginner', params: {} })
      else warnings.push({ code: 'level_high', params: {} })
    }
    const unreviewedRules = plan.method_rule_ids.filter((id) => input.rules.find((r) => r.rule_id === id)?.review_status !== 'REVIEWED').length
    candidates.push({ plan, fit, reasons, warnings, trainsGap, reviewed: planReviewed(plan, input.rules), unreviewedRules, totalRules: plan.method_rule_ids.length, penalty: warnings.reduce((n, w) => n + (w.code === 'phase_other' ? 2 : 1), 0) })
  }
  if (candidates.length === 0) return { ...base, status: 'no_plan' }
  // Regel 11: ungeprüfte Pläne nur hinter dem Vorschauschalter.
  const shown = input.mode === 'preview' ? candidates : candidates.filter((c) => c.reviewed)
  if (shown.length === 0) return { ...base, status: 'unreviewed_hidden' }
  const strip = ({ penalty: _p, ...r }: PlanRecommendation & { penalty: number }): PlanRecommendation => r
  const suitable = shown.filter((c) => !c.warnings.some((w) => HARD_CONSTRAINTS.has(w.code)))
  const excluded = shown.filter((c) => c.warnings.some((w) => HARD_CONSTRAINTS.has(w.code))).map(strip)
  if (suitable.length === 0) return { ...base, status: 'no_eligible_plan', excluded }
  suitable.sort((a, b) => FIT_ORDER[a.fit] - FIT_ORDER[b.fit] || Number(b.trainsGap) - Number(a.trainsGap) || a.penalty - b.penalty || a.plan.plan_id.localeCompare(b.plan.plan_id))
  return { ...base, status: 'ready', best: strip(suitable[0]), alternatives: suitable.slice(1, 3).map(strip), excluded }
}
