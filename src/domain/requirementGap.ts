import { disciplineById } from '@/data/sportProfiles'
import { axisById } from '@/data/profileAxes'
import { axisIdsFor, radarProfile } from '@/lib/scoring'
import type { RatingContext } from '@/domain/referenceSelection'
import { zuAlt, type MaxAgeSettings } from '@/domain/testMaxAge'
import type { StoredResult } from '@/lib/store/localStore'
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
  /** «Offen zur Anforderung»: nur eine geprüfte Norm im unteren Viertel. */
  open: boolean
  /** «Orientierung aus Gruppenvergleich»: ohne geprüfte Norm unter `ORIENTATION_MAX_SCORE`. Nie zugleich `open`. */
  orientation?: boolean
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
  /** Anzahl der Achsen mit blosser Orientierung darunter. */
  orientationCount?: number
}

/**
 * Ab welcher Anforderungshöhe eine Achse für die Disziplin wesentlich ist, und
 * welche Marke «offen» nennt.
 *
 * Alles Produktentscheidungen, keine Messungen. «Offen zur Anforderung» gibt es
 * nur bei einer geprüften Norm im unteren Viertel (`etikettAusVergleich`, E5).
 * Jeder andere Gruppenvergleich unter der Gruppenmitte ist eine
 * «Orientierung»: er bleibt in Lücke, Muster und Plan nutzbar, heisst aber
 * überall so und nie «offen». `OPEN_AXIS_MAX_SCORE` ist die obere Grenze des
 * Viertels, für die Erklärtexte.
 */
export const OPEN_AXIS_MIN_REQUIREMENT = 0.7
export const OPEN_AXIS_MAX_SCORE = 25
export const ORIENTATION_MAX_SCORE = 50

/** Offen oder Orientierung: was in Muster und Plan eingeht. */
export const imBlick = (row: Pick<RequirementRow, 'open' | 'orientation'>) => row.open || row.orientation === true

/**
 * Anforderungslücke aus den Messungen. Angezeigt wird das ganze Profil;
 * eingestuft wird nur aus Messungen innerhalb ihres Höchstalters — dieselbe
 * Regel wie in `staerken.ts` (`zuAlt`).
 */
export function requirementGapOf(
  results: StoredResult[],
  disciplineId: string | null | undefined,
  context: RatingContext,
  asOf: Date = new Date(),
  maxAge?: MaxAgeSettings,
): RequirementGap {
  const axes = (list: StoredResult[]) => radarProfile(list, 'population', asOf, disciplineId ?? null, context)
  return requirementGap(axes(results), disciplineId, axes(results.filter((r) => !zuAlt(r, asOf, maxAge))))
}

function evidenceFrom(measurements: number): Evidence {
  if (measurements >= 3) return 'strong'
  if (measurements === 2) return 'moderate'
  return 'weak'
}

export function requirementGap(axes: RadarAxis[], disciplineId: string | null | undefined, aktuell: RadarAxis[] = axes): RequirementGap {
  const discipline = disciplineId ? disciplineById(disciplineId) : undefined
  const weights = discipline?.dimensionWeights ?? {}
  const byId = new Map(axes.map((a) => [a.axisId, a]))
  const nowById = new Map(aktuell.map((a) => [a.axisId, a]))

  const rows: RequirementRow[] = axisIdsFor(disciplineId ?? null).map((axisId) => {
    const axis = byId.get(axisId)
    const def = axisById(axisId)
    const dimension = def?.source.kind === 'dimension' ? def.source.dimension : null
    const requirement = dimension ? (weights[dimension] ?? null) : null
    const score = axis?.score ?? null
    const measurements = axis?.measurementCount ?? axis?.testCount ?? 0
    const now = nowById.get(axisId)
    const basis = now?.basis as ComparisonBasis | null | undefined
    const verlangt = requirement != null && requirement >= OPEN_AXIS_MIN_REQUIREMENT
    const open = verlangt && basis?.moeglichkeit === true
    // Eine geprüfte Norm entscheidet allein; ohne sie bleibt die Orientierung.
    const orientation = verlangt && !open && basis?.norm !== true && now?.score != null && now.score < ORIENTATION_MAX_SCORE
    return {
      axisId,
      dimension,
      requirement,
      score,
      basis: axis?.basis ?? null,
      scoredAt: axis?.scoredAt ?? null,
      open,
      orientation,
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
    orientationCount: ranked.filter((r) => r.orientation).length,
  }
}
