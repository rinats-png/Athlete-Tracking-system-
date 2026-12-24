import { notAborted } from '@/domain/protocolMatch'
import { coreSlugs, type Discipline } from '@/data/sportProfiles'
import { MAX_REQUIRED_TESTS } from '@/data/coachSettings'
import { EMPTY_MAX_AGE, resolveMaxAge, type MaxAgeSettings } from '@/domain/testMaxAge'
import { DIMS_OF_GOAL, FIT_ORDER, hasGear, heldRules, libraryPlanUsable, planFit, planReviewed, ruleReviewed, type PlanFit } from '@/domain/library'
import type { LibraryExercise, MethodRule, PlanHead, PlanWeek } from '@/domain/libraryTypes'
import type { GateResult } from '@/domain/planGate'
import { imBlick, type RequirementGap } from '@/domain/requirementGap'
import type { PlanMode } from '@/domain/planMode'
import type { StoredResult } from '@/lib/store/localStore'
import type { PerformanceDimension } from '@/types/domain'
import { localDay } from '@/domain/diary'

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
 *     spezifische Phase, sonst Aufbau-/Grundlagenpläne; ein Plan, der länger
 *     dauert als die Zeit bis zum Wettkampf, wird zurückgestellt.
 *  4. Zeit: Einheiten je Woche des Plans gegen die Angabe im Profil.
 *  5. Gerät: Übungen des Plans gegen die Geräte, die hier angegeben sind
 *     (`features/plan/gear.ts`); ohne Angabe kein Filter.
 *  6. Trainingsalter unter einem Jahr: Einsteigerpläne vor Fortgeschrittenen.
 * Was nicht passt, steht als Hinweis da — nichts wird still verworfen außer
 * «anderer Schwerpunkt». Bei gleicher Sportart und Lücke entscheidet die
 * Summe der Hinweise; eine falsche Phase wiegt doppelt (ein Plan für die
 * richtige Phase, der etwas zu lang ist, geht einem Plan für die falsche
 * Phase vor).
 *
 * Prüfstatus (Regel 11): Ein Plan ist erst geprüft, wenn alle seine Regeln
 * geprüft sind (`planReviewed`). Ungeprüfte Pläne empfiehlt der Coach nur im
 * Vorschaumodus (`VITE_TRAINING_PLAN=preview`) und sagt es dazu.
 */

// 12 Wochen, Einsteiger unter 1 Jahr, Phasenstrafe 2, 2 Alternativen: Festlegungen
// von KYDON. Reine Rangfolge, keine Dosis.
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
  | 'gap_orientation'
  | 'phase_event'
  | 'phase_base'
  | 'phase_other'
  | 'too_long'
  | 'time_ok'
  | 'time_over'
  | 'gear_ok'
  | 'gear_missing'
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

export type CoachStatus = 'ready' | 'gate_closed' | 'tests_missing' | 'no_plan' | 'unreviewed_hidden' | 'only_advanced'

export interface CoachResult {
  status: CoachStatus
  tests: RequiredTestRow[]
  /** Größte belegte Lücke, wenn es eine gibt. */
  gap: PerformanceDimension | null
  best: PlanRecommendation | null
  alternatives: PlanRecommendation[]
}

export interface CoachInput {
  discipline: Pick<Discipline, 'id' | 'tests' | 'dimensionWeights'>
  gate: GateResult
  gap: RequirementGap
  /** Vom Menschen gewählter Schwerpunkt, falls mehrere Achsen offen sind. */
  focus?: PerformanceDimension | null
  results: StoredResult[]
  plans: PlanHead[]
  rules: MethodRule[]
  mode: PlanMode
  asOf: Date
  sessionsPerWeek?: number | null
  trainingAgeYears?: number | null
  competitionDay?: string | null
  /** Geräte am Ort (`eq_…`); leer = nicht angegeben. */
  gear?: string[]
  /** Wochen der Pläne und Übungsdatenbank für den Geräteabgleich; fehlen sie, entfällt er. */
  planWeeks?: Record<string, PlanWeek[]> | null
  exercises?: LibraryExercise[] | null
  /** Abweichendes Höchstalter je Test (sonst `TEST_MAX_AGE_DAYS`, dann der Standard). */
  maxAgeOverrides?: Record<string, number>
  /** Eingestelltes Höchstalter (Standard und je Test, `domain/testMaxAge.ts`). */
  maxAge?: MaxAgeSettings
}

const DAY = 86_400_000

/** Höchstalter eines Tests: Abweichung als Parameter vor der Einstellung (`resolveMaxAge`). */
export function maxAgeFor(slug: string, overrides: Record<string, number> = {}, settings: MaxAgeSettings = EMPTY_MAX_AGE): number {
  return resolveMaxAge(slug, { ...settings, perTest: { ...settings.perTest, ...overrides } }).days
}

/** Pflichttests des Profils mit Aktualität. */
export function requiredTests(discipline: Pick<Discipline, 'tests'>, results: StoredResult[], asOf: Date, overrides: Record<string, number> = {}, settings: MaxAgeSettings = EMPTY_MAX_AGE): RequiredTestRow[] {
  return coreSlugs(discipline as Discipline)
    .slice(0, MAX_REQUIRED_TESTS)
    .map((slug) => {
      const own = results.filter((r) => r.testSlug === slug && r.score != null && notAborted(r))
      const latest = own.reduce<string | null>((a, r) => (a == null || r.performedAt > a ? r.performedAt : a), null)
      const ageDays = latest ? Math.floor((asOf.getTime() - Date.parse(latest)) / DAY) : null
      const maxAgeDays = maxAgeFor(slug, overrides, settings)
      const status: TestFreshness = latest == null ? 'missing' : (ageDays ?? 0) > maxAgeDays ? 'stale' : 'ok'
      return { slug, status, latest, ageDays, maxAgeDays }
    })
}

/** Offene oder zur Orientierung genannte, gemessene Fähigkeiten in Profilreihenfolge. Keine Rangfolge. */
export function openDimensions(gap: RequirementGap, mode: PlanMode = 'off'): PerformanceDimension[] {
  // Eine Orientierung geht nur in der Vorschau in die Planung ein.
  return gap.ranked.flatMap((r) => ((r.open || (mode === 'preview' && imBlick(r))) && r.measurements > 0 && r.dimension != null ? [r.dimension] : []))
}

/**
 * Worauf ein Vorschlag zielen darf (P9): auf die einzige offene Achse — oder
 * auf die, die der Mensch gewählt hat. Bei mehreren wählt die App keine vor.
 */
export function focusDimension(gap: RequirementGap, chosen: PerformanceDimension | null = null, mode: PlanMode = 'off'): PerformanceDimension | null {
  const open = openDimensions(gap, mode)
  if (chosen && open.includes(chosen)) return chosen
  // Eine blosse Orientierung wählt nur der Mensch.
  return open.length === 1 && gap.ranked.some((r) => r.open && r.dimension === open[0]) ? open[0] : null
}

const phaseClass = (p: PlanHead): 'event' | 'base' | 'all' => {
  const ph = (p.phase_applicability ?? '').toUpperCase()
  if (ph === 'ALL') return 'all'
  return /PEAK|COMP|SPECIFIC/.test(ph) ? 'event' : 'base'
}

/** Übungen des Plans, deren Gerät hier fehlt (je Übung einmal gezählt). */
export function missingGear(weeks: PlanWeek[], exercises: LibraryExercise[], gear: string[]): number {
  if (gear.length === 0) return 0
  const byId = new Map(exercises.map((e) => [e.id, e]))
  const missing = new Set<string>()
  for (const w of weeks)
    for (const s of w.sessions)
      for (const it of s.items) {
        if (it.kind !== 'exercise') continue
        const e = byId.get(it.exercise_id)
        if (e && !hasGear(e, gear)) missing.add(e.id)
      }
  return missing.size
}

export function coachRecommendation(input: CoachInput): CoachResult {
  const tests = requiredTests(input.discipline, input.results, input.asOf, input.maxAgeOverrides, input.maxAge)
  const gapDim = focusDimension(input.gap, input.focus, input.mode)
  const base = { tests, gap: gapDim, best: null, alternatives: [] as PlanRecommendation[] }
  if (!input.gate.open) return { ...base, status: 'gate_closed' }
  if (tests.length === 0 || tests.some((t) => t.status !== 'ok')) return { ...base, status: 'tests_missing' }

  const today = localDay(input.asOf)

  const weeksToEvent = input.competitionDay && input.competitionDay >= today ? Math.ceil((Date.parse(`${input.competitionDay}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / (7 * DAY)) : null
  const wanted: 'event' | 'base' = weeksToEvent != null && weeksToEvent <= EVENT_PHASE_WEEKS ? 'event' : 'base'
  const gear = input.gear ?? []

  const candidates: (PlanRecommendation & { penalty: number })[] = []
  for (const plan of input.plans) {
    if (heldRules(plan, input.rules).length > 0) continue
    const fit = planFit(plan.goal, input.discipline)
    if (fit == null || fit === 'other') continue
    const reasons: Reason[] = [{ code: fit === 'match' ? 'fit_match' : 'fit_supports', params: { goal: plan.goal } }]
    const warnings: Reason[] = []
    const trainsGap = gapDim != null && (DIMS_OF_GOAL[plan.goal] ?? []).includes(gapDim)
    if (trainsGap) reasons.push({ code: input.gap.ranked.some((r) => r.dimension === gapDim && r.open) ? 'gap' : 'gap_orientation', params: { dimension: gapDim! } })
    const pc = phaseClass(plan)
    if (pc === 'all' || pc === wanted) reasons.push({ code: wanted === 'event' ? 'phase_event' : 'phase_base', params: { weeks: weeksToEvent ?? 0 } })
    else warnings.push({ code: 'phase_other', params: { weeks: weeksToEvent ?? 0 } })
    if (weeksToEvent != null && plan.weeks > weeksToEvent) warnings.push({ code: 'too_long', params: { weeks: plan.weeks, left: weeksToEvent } })
    if (input.sessionsPerWeek != null && input.sessionsPerWeek > 0) {
      if (plan.sessions_per_week <= input.sessionsPerWeek) reasons.push({ code: 'time_ok', params: { n: plan.sessions_per_week, have: input.sessionsPerWeek } })
      else warnings.push({ code: 'time_over', params: { n: plan.sessions_per_week, have: input.sessionsPerWeek } })
    }
    const weeks = input.planWeeks?.[plan.plan_id]
    if (gear.length > 0 && weeks && input.exercises) {
      const m = missingGear(weeks, input.exercises, gear)
      if (m === 0) reasons.push({ code: 'gear_ok', params: {} })
      else warnings.push({ code: 'gear_missing', params: { n: m } })
    }
    const beginnerPlan = /^einsteiger/i.test(plan.level)
    if (input.trainingAgeYears != null && input.trainingAgeYears < 1) {
      if (beginnerPlan) reasons.push({ code: 'level_beginner', params: {} })
      else warnings.push({ code: 'level_high', params: {} })
    }
    const unreviewedRules = plan.method_rule_ids.filter((id) => !ruleReviewed(input.rules.find((r) => r.rule_id === id))).length
    candidates.push({ plan, fit, reasons, warnings, trainsGap, reviewed: planReviewed(plan, input.rules), unreviewedRules, totalRules: plan.method_rule_ids.length, penalty: warnings.reduce((n, w) => n + (w.code === 'phase_other' ? 2 : 1), 0) })
  }
  if (candidates.length === 0) return { ...base, status: 'no_plan' }
  // Regel 11: ungeprüfte Pläne nur hinter dem Vorschauschalter, zurückgehaltene nie. Dieselbe Sperre wie in der Bibliothek.
  const shown = candidates.filter((c) => libraryPlanUsable(c.plan, input.rules, input.mode))
  if (shown.length === 0) return { ...base, status: 'unreviewed_hidden' }
  // Ein Plan für Fortgeschrittene steht unter einem Jahr Trainingsalter nie an erster Stelle.
  const tooHigh = (c: PlanRecommendation) => c.warnings.some((w) => w.code === 'level_high')
  shown.sort((a, b) => Number(tooHigh(a)) - Number(tooHigh(b)) || FIT_ORDER[a.fit] - FIT_ORDER[b.fit] || Number(b.trainsGap) - Number(a.trainsGap) || a.penalty - b.penalty || a.plan.plan_id.localeCompare(b.plan.plan_id))
  const strip = ({ penalty: _p, ...r }: PlanRecommendation & { penalty: number }): PlanRecommendation => r
  if (tooHigh(shown[0])) return { ...base, status: 'only_advanced', alternatives: shown.slice(0, 3).map(strip) }
  return { ...base, status: 'ready', best: strip(shown[0]), alternatives: shown.slice(1, 3).map(strip) }
}

/**
 * Welche Warnungen eine Plankarte zeigt: beim besten Plan alle, bei Alternativen
 * nur die Stufenwarnung. Ohne besten Plan (`only_advanced`) wieder alle, sonst
 * verschwänden falsche Phase, Dauer und Einheitenzahl ganz.
 */
export function shownWarnings(rec: PlanRecommendation, main: boolean, status: CoachStatus): Reason[] {
  return main || status === 'only_advanced' ? rec.warnings : rec.warnings.filter((w) => w.code === 'level_high')
}
