import { OPEN_AXIS_MIN_REQUIREMENT, type RequirementGap, type RequirementRow } from '@/domain/requirementGap'
import { blockingGaps, testGaps, type TestGaps } from '@/domain/testGaps'
import type { RatingContext } from '@/domain/referenceSelection'
import { carriesAxis } from '@/lib/scoring'
import type { StoredResult } from '@/lib/store/localStore'
import type { PerformanceDimension } from '@/types/domain'

/**
 * Bewertungstor vor dem Planvorschlag (Trainingsbereich Etappe 6, Doktrin §10, §14).
 *
 * Der berechnete Plan wird nur freigegeben, wenn jede PFLICHT-Dimension der
 * Disziplin ausreichend gemessen ist. Eine Gesamtstufe über alle Messungen gibt
 * es nicht: je Bereich stehen die Lücken des Tests (docs/sprint/BELASTBARKEIT.md).
 *
 * Abdeckung steht als ANZAHL («3 von 4 Pflichtdimensionen»), nie als Prozent:
 * ein Prozentwert klänge wie eine Bereitschaft. Das ist eine KYDON-Festlegung;
 * die Doktrin (§14, §22) zeigt selbst ein Prozentbeispiel.
 *
 * KYDON-REGELN, keine Literaturwerte (Teil der fachlichen Prüfung):
 *  - Pflicht = Anforderungshöhe der Disziplin ≥ `OPEN_AXIS_MIN_REQUIREMENT`;
 *  - «ausreichend» = mindestens EIN Test des Bereichs ohne sperrende Lücke:
 *    verwertbar gemessen, an zwei verschiedenen Ortstagen nach vergleichbarem
 *    Verfahren, die jüngere Messung höchstens `GATE_MAX_AGE_DAYS` alt
 *    (docs/training-engine.md); die Wiederholung hat keine Altersgrenze;
 *  - drei Stufen: ERKLÄREN immer; ANALYSIEREN ab der Hälfte der
 *    Pflichtdimensionen; VERORDNEN, wenn alle ausreichend sind.
 *
 * Das Tor gilt nur für NEUE Berechnungen. Laufende Blöcke, Trainer- und eigene
 * Pläne fragen es nicht.
 */
export const GATE_MAX_AGE_DAYS = 120

export type GateStatus = 'ok' | 'thin' | 'stale' | 'missing'
export type GateLevel = 'EXPLAIN' | 'ANALYZE' | 'PRESCRIBE'

export interface GateRow {
  axisId: string
  dimension: PerformanceDimension
  required: boolean
  status: GateStatus
  /** Der Test des Bereichs mit den wenigsten sperrenden Lücken; `null` = nichts gemessen. */
  test: TestGaps | null
}

export interface GateResult {
  rows: GateRow[]
  requiredTotal: number
  requiredOk: number
  /** Pflichtdimensionen, die noch nicht ausreichen: das, was zu messen bleibt. */
  missing: GateRow[]
  level: GateLevel
  open: boolean
}

/** Der am weitesten belegte Test eines Bereichs: wenigste sperrende Lücken, dann die jüngste Messung. */
function bestTest(results: StoredResult[], axisId: string, context: RatingContext, asOf: Date): TestGaps | null {
  const carrying = results.filter((r) => r.score != null && carriesAxis(r, axisId))
  const slugs = [...new Set(carrying.map((r) => r.testSlug))]
  return (
    slugs
      .map((slug) => testGaps(carrying, slug, context, GATE_MAX_AGE_DAYS, asOf))
      .sort((a, b) => blockingGaps(a).length - blockingGaps(b).length || (b.latestAt ?? '').localeCompare(a.latestAt ?? '') || a.slug.localeCompare(b.slug))[0] ?? null
  )
}

export function assessmentGate(gap: RequirementGap, results: StoredResult[], context: RatingContext, asOf: Date = new Date()): GateResult {
  const weighted = [...gap.ranked, ...gap.unmeasured].filter((r): r is RequirementRow & { dimension: PerformanceDimension } => r.dimension != null && r.requirement != null)
  const rows: GateRow[] = weighted.map((r) => {
    const test = bestTest(results, r.axisId, context, asOf)
    const open = test ? blockingGaps(test) : ['unmeasured']
    const status: GateStatus = open.length === 0 ? 'ok' : !test || open[0] === 'unmeasured' ? 'missing' : open.length === 1 && open[0] === 'stale' ? 'stale' : 'thin'
    return { axisId: r.axisId, dimension: r.dimension, required: (r.requirement ?? 0) >= OPEN_AXIS_MIN_REQUIREMENT, status, test }
  })
  const required = rows.filter((r) => r.required)
  const requiredOk = required.filter((r) => r.status === 'ok').length
  const open = required.length > 0 && requiredOk === required.length
  const level: GateLevel = open ? 'PRESCRIBE' : required.length > 0 && requiredOk * 2 >= required.length ? 'ANALYZE' : 'EXPLAIN'
  return { rows, requiredTotal: required.length, requiredOk, missing: required.filter((r) => r.status !== 'ok'), level, open }
}
