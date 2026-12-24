import type { HeldChange } from '@/domain/change'
import { getTest, TEST_CATALOG } from '@/data/testCatalog'
import { disciplineById } from '@/data/sportProfiles'
import { axisById } from '@/data/profileAxes'
import { axisIdsFor } from '@/lib/scoring'
import { daysSince } from '@/domain/diary'
import type { Confirmation } from '@/domain/change'
import { evaluateResult, type ComparisonEvaluation, type ResultEvaluation } from '@/domain/evaluation'
import { incomparableReason, latestStand } from '@/domain/protocolMatch'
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
  | { grundlage: 'entwicklung'; art: 'moeglichkeit' | 'fortschritt'; testSlug: string; performedAt: string; bestaetigung: Confirmation | null }
  /** Kein Befund, aber gesagt: sonst liest sich Schweigen als «keine Veränderung». */
  | { grundlage: 'entwicklung'; art: 'unveraendert' | 'ohne_urteil'; testSlug: string; performedAt: string }
  /** Eine frühere Veränderung hält an (`heldChange`): kein Urteil, also weder Stärke noch Möglichkeit. */
  | { grundlage: 'entwicklung'; art: 'gehalten'; testSlug: string; performedAt: string; held: HeldChange }
  | { grundlage: 'entwicklung'; art: 'nicht_vergleichbar'; testSlug: string; performedAt: string; hinweis: ReturnType<typeof incomparableReason> | 'staerken.abgebrochen' }
  | { grundlage: 'ziel'; art: Etikett; testSlug: string; performedAt: string; progress: GoalProgress; knapp: boolean }
  | { grundlage: 'vergleich'; art: Etikett | 'lage'; testSlug: string; performedAt: string; vergleich: ComparisonEvaluation }
  | { grundlage: 'anforderung'; art: 'offen'; axisId: string; grund: 'nicht_gemessen' | 'veraltet'; zuletzt: string | null; testSlugs: string[] }

export interface StaerkenProfil {
  staerken: Aussage[]
  moeglichkeiten: Aussage[]
  fortschritte: Aussage[]
  lagen: Aussage[]
  /** Unverändert, noch nicht beurteilbar oder nicht vergleichbar. */
  verlauf: Aussage[]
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

/**
 * Die neueste Messung je Test, neueste zuerst. Hat sie keinen Wert oder ist sie
 * nicht vergleichbar, springt NICHT still eine ältere ein.
 */
function neueste(results: StoredResult[]): StoredResult[] {
  const latest = new Map<string, StoredResult>()
  for (const r of results) {
    if (!getTest(r.testSlug)) continue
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
  const alt = new Map<string, string>()
  const unbrauchbar = new Set<string>()

  /** Entwicklung, Ziel und Vergleich einer Messung. */
  function befunde(result: StoredResult, out: Aussage[]) {
    const { testSlug, performedAt } = result
    const evaluation = evaluateResult(results, result, { context, goal: profile.testGoals?.[testSlug], maxAge })
    const { development, goal } = evaluation
    if (development.available) {
      const { reliable, confirmation } = development.assessment
      if (reliable.verdict === 'worse' || reliable.verdict === 'better') {
        out.push({ grundlage: 'entwicklung', art: reliable.verdict === 'worse' ? 'moeglichkeit' : 'fortschritt', testSlug, performedAt, bestaetigung: confirmation })
      } else if (reliable.reason !== 'first') {
        const { held } = development.assessment
        if (held) out.push({ grundlage: 'entwicklung', art: 'gehalten', testSlug, performedAt, held })
        else out.push({ grundlage: 'entwicklung', art: reliable.verdict === 'within_noise' ? 'unveraendert' : 'ohne_urteil', testSlug, performedAt })
      }
    }
    // Schon beim Ausgangswert erfüllt ist kein Erfolg (wie in der Zielanzeige am Test).
    if (goal.available && !goal.variantUnclear && !(goal.progress.reached && goal.progress.metAtStart)) {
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

  for (const result of neueste(results)) {
    const { testSlug, performedAt } = result
    // Zu alt gemessen: weder Stärke noch Möglichkeit, die Anforderung unten nennt es.
    if (daysSince(performedAt, asOf) > resolveMaxAge(testSlug, maxAge).days) {
      alt.set(testSlug, performedAt)
      continue
    }
    const hinweis = incomparableReason(result)
    // Abgebrochen: die Zahl gibt weder Ziel- noch Entwicklungsbefund.
    const abbruch = !!result.protocol?.abortReason?.trim()
    if (result.score == null || hinweis || abbruch) {
      unbrauchbar.add(testSlug)
      out.push({ grundlage: 'entwicklung', art: 'nicht_vergleichbar', testSlug, performedAt, hinweis: abbruch ? 'staerken.abgebrochen' : hinweis })
      // Ein Abbruch löscht nichts Offenes: Rückschritt und offenes Ziel des Stands davor
      // bleiben stehen (`latestStand`). Eine Stärke entsteht daraus nicht.
      const stand = abbruch ? latestStand(results.filter((r) => r.testSlug === testSlug && r.score != null).sort((a, b) => b.performedAt.localeCompare(a.performedAt))) : null
      if (stand && !stand.protocol?.abortReason?.trim() && !incomparableReason(stand) && daysSince(stand.performedAt, asOf) <= resolveMaxAge(testSlug, maxAge).days) {
        const davor: Aussage[] = []
        befunde(stand, davor)
        out.push(...davor.filter((a) => a.art === 'moeglichkeit' || a.art === 'gehalten'))
      }
      continue
    }
    frisch.add(testSlug)
    befunde(result, out)
  }

  const discipline = disciplineById(profile.disciplineId ?? null)
  if (discipline) {
    for (const axisId of axisIdsFor(discipline.id)) {
      const source = axisById(axisId)?.source
      if (source?.kind !== 'dimension') continue
      if ((discipline.dimensionWeights[source.dimension] ?? 0) < OPEN_AXIS_MIN_REQUIREMENT) continue
      const tests = TEST_CATALOG.filter((t) => source.dimension in t.dimensionMetrics).sort((a, b) => a.sortOrder - b.sortOrder).map((t) => t.slug)
      // Nicht vergleichbar steht schon unter dem Verlauf, mit Grund.
      if (tests.some((slug) => frisch.has(slug) || unbrauchbar.has(slug))) continue
      const veraltet = tests.filter((slug) => alt.has(slug))
      out.push({
        grundlage: 'anforderung', art: 'offen', axisId,
        grund: veraltet.length ? 'veraltet' : 'nicht_gemessen',
        zuletzt: veraltet.map((slug) => alt.get(slug)!).sort().at(-1) ?? null,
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
    verlauf: out.filter((a) => a.art === 'unveraendert' || a.art === 'gehalten' || a.art === 'ohne_urteil' || a.art === 'nicht_vergleichbar'),
    offen: out.filter((a) => a.art === 'offen'),
    naechsterSchritt:
      staerken.length || moeglichkeiten.length ? null
        : frisch.size === 0 ? (unbrauchbar.size ? 'wiederholen' : alt.size ? 'veraltet' : 'messen')
          // Hält eine Veränderung an, stünde «erst dann zeigt sich eine Veränderung» dagegen.
          : !out.some((a) => a.art === 'gehalten') && [...frisch].some((slug) => (counts.get(slug) ?? 0) < 2) ? 'wiederholen' : 'ziel',
  }
}

export interface Moeglichkeit {
  testSlug: string
  grundlage: 'entwicklung' | 'ziel' | 'vergleich'
}

/** Für Listen mit mehreren Athleten: Test und Grundlage, nie zusammengeworfen. */
export function moeglichkeitTests(athlete: Pick<StoredAthlete, 'profile' | 'results' | 'coachMaxAge'>, asOf: Date = new Date()): Moeglichkeit[] {
  const { moeglichkeiten } = staerkenProfil(athlete, asOf, cleanMaxAgeSettings(athlete.coachMaxAge ?? null))
  return moeglichkeiten.flatMap((a) => (a.grundlage === 'anforderung' ? [] : [{ testSlug: a.testSlug, grundlage: a.grundlage }]))
}
