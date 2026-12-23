import { getTest, TEST_CATALOG } from '@/data/testCatalog'
import { disciplineById } from '@/data/sportProfiles'
import { axisById } from '@/data/profileAxes'
import { axisIdsFor } from '@/lib/scoring'
import { daysSince } from '@/domain/diary'
import { evaluateResult, type ComparisonEvaluation, type ResultEvaluation } from '@/domain/evaluation'
import { incomparableReason } from '@/domain/protocolMatch'
import { ratingContextOf } from '@/domain/referenceSelection'
import { OPEN_AXIS_MIN_REQUIREMENT } from '@/domain/requirementGap'
import { cleanMaxAgeSettings, resolveMaxAge, type MaxAgeSettings } from '@/domain/testMaxAge'
import type { GoalProgress } from '@/domain/testGoal'
import type { StoredAthlete, StoredResult } from '@/lib/store/localStore'

/**
 * Stärken und Entwicklungsmöglichkeiten (docs/sprint/STAERKEN.md).
 *
 * Vier Grundlagen, je Test oder Achse, NIE verrechnet und nie in eine
 * Rangfolge quer darüber gebracht. Jede Aussage nennt ihre Grundlage. Gerechnet
 * wird hier nichts: Entwicklung, Ziel und Vergleich kommen aus `evaluation.ts`.
 *
 * Aus der Lage in einer Gruppe entsteht nur bei einer geprüften Norm ein
 * Etikett. Bei jeder anderen Art steht nur die Lage da (Bewertungsarchitektur
 * Regel 4: aus dem Platz folgt dort nichts).
 */

export type Etikett = 'staerke' | 'moeglichkeit'

export type Aussage =
  | { grundlage: 'entwicklung'; art: 'moeglichkeit' | 'fortschritt'; testSlug: string; performedAt: string }
  | { grundlage: 'ziel'; art: Etikett; testSlug: string; performedAt: string; progress: GoalProgress; knapp: boolean }
  | { grundlage: 'vergleich'; art: Etikett | 'lage'; testSlug: string; performedAt: string; vergleich: ComparisonEvaluation }
  | { grundlage: 'anforderung'; art: 'offen'; axisId: string; grund: 'nicht_gemessen' | 'veraltet'; testSlugs: string[] }

export interface StaerkenProfil {
  staerken: Aussage[]
  moeglichkeiten: Aussage[]
  fortschritte: Aussage[]
  lagen: Aussage[]
  offen: Aussage[]
  /** Nur ohne Stärke und Möglichkeit: was als Nächstes dazu führt. */
  naechsterSchritt: 'messen' | 'veraltet' | 'wiederholen' | 'ziel' | null
}

/**
 * Etikett aus einem Vergleich: nur `norm`, oberes oder unteres Viertel. Die
 * Viertelgrenze ist eine Festlegung von KYDON ohne Studienquelle.
 */
export function etikettAusVergleich(vergleich: Pick<ComparisonEvaluation, 'kind' | 'place'>): Etikett | null {
  const range = vergleich.kind === 'norm' ? vergleich.place.range : null
  if (!range) return null
  if (range.from != null && range.from >= 75) return 'staerke'
  if (range.to != null && range.to <= 25) return 'moeglichkeit'
  return null
}

const hatLage = (p: ComparisonEvaluation['place']) => p.range != null || p.quarters.length > 0 || p.nearCenter || p.percentFromCenter != null

function erster(evaluation: ResultEvaluation): ComparisonEvaluation | null {
  for (const list of [evaluation.norm, evaluation.empirical, evaluation.orientation, evaluation.modelled]) {
    if (Array.isArray(list)) return (list as ComparisonEvaluation[]).find((c) => hatLage(c.place)) ?? null
  }
  return null
}

/** Die neueste vergleichbare Messung je Test, in Katalogreihenfolge. */
function neueste(results: StoredResult[]): StoredResult[] {
  const latest = new Map<string, StoredResult>()
  for (const r of results) {
    if (r.score == null || incomparableReason(r) || !getTest(r.testSlug)) continue
    const current = latest.get(r.testSlug)
    if (!current || r.performedAt > current.performedAt) latest.set(r.testSlug, r)
  }
  return [...latest.values()].sort((a, b) => b.performedAt.localeCompare(a.performedAt))
}

export function staerkenProfil(
  athlete: { profile: StoredAthlete['profile']; results: StoredResult[] },
  asOf: Date = new Date(),
  maxAge?: MaxAgeSettings,
): StaerkenProfil {
  const { profile, results } = athlete
  const context = ratingContextOf(profile)
  const out: Aussage[] = []
  const frisch = new Set<string>()
  const alt = new Set<string>()

  for (const result of neueste(results)) {
    const { testSlug, performedAt } = result
    // Zu alt gemessen: weder Stärke noch Möglichkeit, die Anforderung unten nennt es.
    if (daysSince(performedAt, asOf) > resolveMaxAge(testSlug, maxAge).days) {
      alt.add(testSlug)
      continue
    }
    frisch.add(testSlug)
    const evaluation = evaluateResult(results, result, { context, goal: profile.testGoals?.[testSlug], maxAge })
    const { development, goal } = evaluation
    const verdict = development.available ? development.assessment.reliable.verdict : null
    if (verdict === 'worse') out.push({ grundlage: 'entwicklung', art: 'moeglichkeit', testSlug, performedAt })
    if (verdict === 'better') out.push({ grundlage: 'entwicklung', art: 'fortschritt', testSlug, performedAt })
    if (goal.available && !goal.variantUnclear) {
      out.push({
        grundlage: 'ziel', art: goal.progress.reached ? 'staerke' : 'moeglichkeit', testSlug, performedAt,
        progress: goal.progress, knapp: goal.certainty === 'within_noise',
      })
    }
    const vergleich = erster(evaluation)
    if (vergleich) {
      out.push({ grundlage: 'vergleich', art: etikettAusVergleich(vergleich) ?? 'lage', testSlug, performedAt, vergleich })
    }
  }

  const discipline = disciplineById(profile.disciplineId ?? null)
  if (discipline) {
    for (const axisId of axisIdsFor(discipline.id)) {
      const source = axisById(axisId)?.source
      if (source?.kind !== 'dimension') continue
      if ((discipline.dimensionWeights[source.dimension] ?? 0) < OPEN_AXIS_MIN_REQUIREMENT) continue
      const tests = TEST_CATALOG.filter((t) => source.dimension in t.dimensionMetrics).sort((a, b) => a.sortOrder - b.sortOrder).map((t) => t.slug)
      if (tests.some((slug) => frisch.has(slug))) continue
      const veraltet = tests.filter((slug) => alt.has(slug))
      out.push({
        grundlage: 'anforderung', art: 'offen', axisId,
        grund: veraltet.length ? 'veraltet' : 'nicht_gemessen',
        testSlugs: (veraltet.length ? veraltet : tests).slice(0, 2),
      })
    }
  }

  // Nach Grundlage geordnet, darin neueste Messung zuerst (stabil aus `neueste`).
  const order = ['entwicklung', 'ziel', 'vergleich', 'anforderung']
  out.sort((a, b) => order.indexOf(a.grundlage) - order.indexOf(b.grundlage))
  const staerken = out.filter((a) => a.art === 'staerke')
  const moeglichkeiten = out.filter((a) => a.art === 'moeglichkeit')
  const counts = new Map<string, number>()
  for (const r of results) if (r.score != null) counts.set(r.testSlug, (counts.get(r.testSlug) ?? 0) + 1)
  return {
    staerken,
    moeglichkeiten,
    fortschritte: out.filter((a) => a.art === 'fortschritt'),
    lagen: out.filter((a) => a.art === 'lage'),
    offen: out.filter((a) => a.art === 'offen'),
    naechsterSchritt:
      staerken.length || moeglichkeiten.length ? null
        : frisch.size === 0 ? (alt.size ? 'veraltet' : 'messen')
          : [...frisch].some((slug) => (counts.get(slug) ?? 0) < 2) ? 'wiederholen' : 'ziel',
  }
}

/** Für Listen mit mehreren Athleten: die Tests mit einer Entwicklungsmöglichkeit. */
export function moeglichkeitTests(athlete: Pick<StoredAthlete, 'profile' | 'results' | 'coachMaxAge'>, asOf: Date = new Date()): string[] {
  const { moeglichkeiten } = staerkenProfil(athlete, asOf, cleanMaxAgeSettings(athlete.coachMaxAge ?? null))
  return [...new Set(moeglichkeiten.flatMap((a) => (a.grundlage === 'anforderung' ? [] : [a.testSlug])))]
}
