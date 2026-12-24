import { disciplineById } from '@/data/sportProfiles'
import { axisById } from '@/data/profileAxes'
import { axisIdsFor } from '@/lib/scoring'
import type { AxisBasis, PerformanceDimension, RadarAxis } from '@/types/domain'
import type { Evidence } from '@/domain/insights'
import type { ComparisonBasis } from '@/domain/comparisonBasis'

/**
 * Die Anforderungslücke — wo acht Wochen am meisten bringen.
 *
 * DAS PROBLEM, DAS DIESE DATEI LÖST: die meisten trainieren, was sie schon
 * können. Der Judoka mit sehr guter Maximalkraft steigert weiter das
 * Kreuzheben, obwohl seine Disziplin vor allem Griffausdauer verlangt. Die
 * Achse «grösstes Potenzial» (insights.ts) findet die Achse, die gegenüber
 * den ÜBRIGEN abfällt. Das ist eine Aussage über das Profil. Diese Datei
 * stellt die andere Frage: gegenüber der DISZIPLIN — welche Achse verlangt
 * sie am stärksten, und wie weit ist der Athlet dort?
 *
 * WIE ES DASTEHT: jede Disziplin trägt in `sportProfiles.ts` eine
 * Anforderungshöhe je Fähigkeit (0–1, ausdrücklich als Voreinstellung dieser
 * App gekennzeichnet, nicht als Literaturwert). Das Profil liefert je Achse
 * ein Perzentil (0–100). Beides steht nebeneinander und wird NICHT zu einer
 * Zahl verrechnet; die Reihenfolge ist die feste Reihenfolge des Profils
 * (Entscheidung zu P9): Perzentile aus verschiedenen Vergleichsgruppen lassen
 * sich nicht gegeneinander reihen. WAS zu tun ist, sagt die App nicht (§81).
 *
 * WAS HIER NICHT PASSIERT: Kennzahlachsen ohne Anforderungshöhe (Laufökonomie,
 * Griffwert) werden nicht eingereiht — für sie gibt es kein Gewicht, und ein
 * angenommenes wäre erfunden. Sie stehen gesondert, mit ihrem Wert.
 * Ungemessene Achsen werden nicht als schwach gezählt: nicht gemessen und
 * schlecht sind zwei Aussagen (§89). Sie stehen als offene Frage daneben.
 */

export interface RequirementRow {
  axisId: string
  dimension: PerformanceDimension | null
  /** Anforderungshöhe der Disziplin, 0–1. Null bei Kennzahlachsen. */
  requirement: number | null
  /** Perzentil gegenüber der Referenz, 0–100. Null ohne Referenz. */
  score: number | null
  /** Vergleichsgruppe hinter `score` (Zeilen können verschiedene haben) und Datum der jüngsten Messung darin. */
  basis?: AxisBasis | null
  scoredAt?: string | null
  /** Ob die Achse als offen gilt — siehe OPEN_AXIS_MIN_REQUIREMENT / _MAX_SCORE. */
  open: boolean
  measurements: number
  measured: boolean
  evidence: Evidence
}

export interface RequirementGap {
  disciplineId: string | null
  /** Achsen mit Anforderung und belastbarem Vergleich, in Profilreihenfolge. */
  ranked: RequirementRow[]
  /** Achsen der Disziplin ohne Punktwert. `measured` trennt «nicht gemessen» von «ohne Referenz». */
  unmeasured: RequirementRow[]
  /** Kennzahlachsen ohne Anforderungshöhe: gemessen, aber nicht einzureihen. */
  unweighted: RequirementRow[]
  /** Anzahl der offenen Achsen darunter. */
  openCount: number
}

/**
 * Ab welcher Anforderungshöhe eine Achse für die Disziplin wesentlich ist, und
 * welche Marke «offen» nennt.
 *
 * Beides Produktentscheidungen, keine Messungen. Aus der Lage in einer Gruppe
 * entsteht nur bei einer geprüften Norm ein Schwerpunkt, und dann nur im
 * unteren Viertel (`etikettAusVergleich`, E5). Jede andere Vergleichsart steht
 * als Lage da und öffnet keine Achse. `OPEN_AXIS_MAX_SCORE` ist die obere
 * Grenze dieses Viertels, für die Erklärtexte.
 */
export const OPEN_AXIS_MIN_REQUIREMENT = 0.7
export const OPEN_AXIS_MAX_SCORE = 25

function evidenceFrom(measurements: number): Evidence {
  if (measurements >= 3) return 'strong'
  if (measurements === 2) return 'moderate'
  return 'weak'
}

export function requirementGap(axes: RadarAxis[], disciplineId: string | null | undefined): RequirementGap {
  const discipline = disciplineId ? disciplineById(disciplineId) : undefined
  const weights = discipline?.dimensionWeights ?? {}
  const byId = new Map(axes.map((a) => [a.axisId, a]))

  const rows: RequirementRow[] = axisIdsFor(disciplineId ?? null).map((axisId) => {
    const axis = byId.get(axisId)
    const def = axisById(axisId)
    const dimension = def?.source.kind === 'dimension' ? def.source.dimension : null
    const requirement = dimension ? (weights[dimension] ?? null) : null
    const score = axis?.score ?? null
    const measurements = axis?.measurementCount ?? axis?.testCount ?? 0
    return {
      axisId,
      dimension,
      requirement,
      score,
      basis: axis?.basis ?? null,
      scoredAt: axis?.scoredAt ?? null,
      open: requirement != null && score != null && requirement >= OPEN_AXIS_MIN_REQUIREMENT && (axis?.basis as ComparisonBasis | null | undefined)?.moeglichkeit === true,
      measurements,
      measured: axis?.hasData === true,
      evidence: evidenceFrom(measurements),
    }
  })

  // Keine Sortierung: `rows` folgt bereits der festen Reihenfolge des Profils.
  const ranked = rows.filter((r) => r.requirement != null && r.score != null)
  const unmeasured = rows.filter((r) => r.score == null)
  const unweighted = rows.filter((r) => r.score != null && r.requirement == null)

  return {
    disciplineId: discipline?.id ?? null,
    ranked,
    unmeasured,
    unweighted,
    openCount: ranked.filter((r) => r.open).length,
  }
}
