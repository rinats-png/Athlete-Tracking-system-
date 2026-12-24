import { outdatedMetric } from '@/domain/metricContract'
import { isMetricShown } from '@/domain/retiredMetrics'
import { getTest, TEST_CATALOG } from '@/data/testCatalog'
import { directionOf } from '@/data/metricDirection'
import { basisOf } from '@/domain/comparisonBasis'
import { incomparableReason, notAborted, protocolKey, sameProtocol } from '@/domain/protocolMatch'
import { selectForResult, type RatingContext } from '@/domain/referenceSelection'
import { GENERAL_AXIS_IDS, axisById } from '@/data/profileAxes'
import { disciplineById } from '@/data/sportProfiles'
import type { AxisBasis, PerformanceDimension, RadarAxis, ScoreMode } from '@/types/domain'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Welche Achsen ein Profil hat, hängt an der Disziplin.
 *
 * Ohne Disziplin sind es die sechs allgemeinen Fähigkeiten; mit Disziplin
 * deren eigenes Set. Gemessen an den Kernbatterien deckte vorher KEINE
 * Disziplin die sechs allgemeinen ab — der Marathon eine —, und die App
 * meldete daraufhin ein unvollständiges Profil. Sie bestrafte damit, dass
 * jemand ihrer eigenen Empfehlung gefolgt war.
 */
export function axisIdsFor(disciplineId: string | null | undefined): string[] {
  const discipline = disciplineId ? disciplineById(disciplineId) : undefined
  return discipline?.axisIds ?? GENERAL_AXIS_IDS
}

/**
 * Scoring im Client.
 *
 * Portierung von `public.athlete_radar_profile()` und
 * `public.athlete_radar_delta()`. Beide Seiten müssen dieselben Zahlen
 * liefern — der Test `scoring.spec.ts` prüft die Übereinstimmung an
 * festen Beispielwerten.
 *
 * Zwei Modi:
 *   personal_best  aktueller Wert gegen die eigene Bestleistung (100 = PB)
 *   population     Perzentil gegen die Referenztabelle
 *
 * Stehen auf einer Achse mehrere Tests gegen verschiedene Gruppen, zählt nur
 * eine Grundlage: gleiche benannte Gruppe, gleiche Belegart. Die übrigen
 * Tests bleiben gezählt (`otherBasisTests`), gehen aber nicht in den Wert ein.
 */

/** Betrachtungsfenster: ältere Messungen zählen nicht mehr als "aktuell". */
export const RADAR_WINDOW_MONTHS = 18

interface Measurement {
  /** Kennung der Profilachse — bei den sechs allgemeinen gleich der Fähigkeit. */
  axisId: string
  dimension: PerformanceDimension | null
  testSlug: string
  metricKey: string
  value: number
  performedAt: string
  direction: 'higher_is_better' | 'lower_is_better'
  result: StoredResult
}

/** Eine Bestleistung gilt nur unter demselben Protokoll; ein anderes Gerät zählt bei gerätegebundenen Tests ebenso. */
const bestKey = (m: Measurement) => {
  const device = getTest(m.testSlug)?.deviceBound === 'critical' ? (m.result.context?.equipment ?? '').trim().toLowerCase() : ''
  return [m.testSlug, m.axisId, m.metricKey, device, protocolKey(m.result)].join('|')
}

/** Trägt dieser Test grundsätzlich etwas zur Achse bei? */
export function touchesAxis(slug: string, axisId: string): boolean {
  const test = getTest(slug)
  if (!test) return false
  if (axisId in test.dimensionMetrics) return true
  const source = axisById(axisId)?.source
  return source?.kind === 'metric' && (source.metricKey === test.primaryMetric || test.derivedMetrics.includes(source.metricKey) || test.fields.some((f) => f.key === source.metricKey))
}

/** Liefert dieses Ergebnis den Wert, an dem die Achse hängt? */
export function carriesAxis(result: StoredResult, axisId: string): boolean {
  const test = getTest(result.testSlug)
  if (!test) return false
  const axis = axisById(axisId)
  const metricKey = axis?.source.kind === 'metric' ? axis.source.metricKey : (test.dimensionMetrics as Record<string, string>)[axisId]
  if (!metricKey || outdatedMetric(result, metricKey)) return false
  const value = { ...result.values, ...result.metrics }[metricKey]
  return value != null && Number.isFinite(value)
}

/**
 * Löst je Ergebnis alle Achsen auf, auf die es einzahlt.
 *
 * Zwei Wege hinein: über die Achsenzuordnung des Tests (die sechs
 * allgemeinen Fähigkeiten) und über Kennzahlen, an denen eine
 * sportartspezifische Achse hängt — etwa die Laufökonomie oder der
 * Griffwert. Eine Kennzahl kann in beiden auftauchen; das ist gewollt, die
 * Achsen sind verschiedene Fragen an dieselbe Messung.
 */
function toMeasurements(results: StoredResult[], axisIds: string[]): Measurement[] {
  const out: Measurement[] = []
  const metricAxes = axisIds
    .map(axisById)
    // Ausgeblendete Kennzahlen tragen keine Achse.
    .filter((a) => a != null && a.source.kind === 'metric' && isMetricShown(a.source.metricKey))

  for (const result of results) {
    const test = getTest(result.testSlug)
    // Unbekannte Last oder Bahnlänge: der Wert trägt keine Achse.
    if (!test || incomparableReason(result) != null) continue
    const source = { ...result.values, ...result.metrics }
    const common = {
      testSlug: test.slug,
      performedAt: result.performedAt,
      result,
    }

    for (const [dimension, metricKey] of Object.entries(test.dimensionMetrics)) {
      const value = source[metricKey as string]
      if (value == null || !Number.isFinite(value) || outdatedMetric(result, metricKey as string)) continue
      out.push({
        ...common,
        axisId: dimension,
        dimension: dimension as PerformanceDimension,
        metricKey: metricKey as string,
        value,
        direction: directionOf(test.slug, metricKey as string),
      })
    }

    for (const axis of metricAxes) {
      if (axis!.source.kind !== 'metric') continue
      const value = source[axis!.source.metricKey]
      if (value == null || !Number.isFinite(value) || outdatedMetric(result, axis!.source.metricKey)) continue
      out.push({
        ...common,
        axisId: axis!.id,
        dimension: null,
        metricKey: axis!.source.metricKey,
        value,
        direction: axis!.source.direction,
      })
    }
  }
  return out
}

/** Achse, deren Kennzahl nicht eingeordnet wird: gemessen oder nicht, sie bekommt keine Zahl. */
export function isUnratedAxis(axisId: string): boolean {
  const source = axisById(axisId)?.source
  return source?.kind === 'metric' && !isMetricShown(source.metricKey)
}

export function radarProfile(
  results: StoredResult[],
  mode: ScoreMode,
  asOf: Date = new Date(),
  disciplineId: string | null = null,
  /** `ratingContextOf(profile)`; ohne ihn zählt nur, was am Ergebnis steht. */
  context: RatingContext = { sex: null, birthDate: null, disciplineIds: [] },
): RadarAxis[] {
  // Die gewählte Disziplin zuerst, dann die übrigen Sportarten der Person.
  const subjectContext: RatingContext = {
    ...context,
    disciplineIds: [...new Set([...(disciplineId ? [disciplineId] : []), ...context.disciplineIds])],
  }
  const axisIds = axisIdsFor(disciplineId)
  const cutoff = new Date(asOf)
  cutoff.setMonth(cutoff.getMonth() - RADAR_WINDOW_MONTHS)
  // Gibt es den Tag im Zielmonat nicht (31. August → Februar), gilt dessen letzter Tag.
  if (cutoff.getDate() !== asOf.getDate()) cutoff.setDate(0)

  const all = toMeasurements(results, axisIds).filter((m) => new Date(m.performedAt) <= asOf)

  // Bestleistung je Test, Protokoll und Achse über die gesamte Historie bis zum Stichtag.
  const best = new Map<string, number>()
  for (const m of all) {
    const key = bestKey(m)
    const current = best.get(key)
    const better =
      current == null
        ? m.value
        : m.direction === 'higher_is_better'
          ? Math.max(current, m.value)
          : Math.min(current, m.value)
    best.set(key, better)
  }

  // Zahl der Messungen je Test und Achse — die Grundlage dafür, ob es
  // überhaupt einen Bezug gibt.
  const countPerKey = new Map<string, number>()
  for (const m of all) {
    const key = bestKey(m)
    countPerKey.set(key, (countPerKey.get(key) ?? 0) + 1)
  }

  // Aktuellster Wert je Test und Achse innerhalb des Fensters.
  const latest = new Map<string, Measurement>()
  for (const m of all) {
    if (new Date(m.performedAt) < cutoff) continue
    const key = `${m.testSlug}|${m.axisId}`
    const current = latest.get(key)
    // Bei gleichem Zeitpunkt entscheidet die Kennung, nicht die Reihenfolge im Bestand.
    const age = current ? new Date(m.performedAt).getTime() - new Date(current.performedAt).getTime() : 1
    if (!current || age > 0 || (age === 0 && m.result.id > current.result.id)) latest.set(key, m)
  }

  const byAxis = new Map<string, { scores: AxisScore[]; latest: string; measured: number }>()
  for (const m of latest.values()) {
    let score: number | null = null
    let basis: AxisBasis | null = null
    let rank = 0

    if (mode === 'population') {
      // Ausschliesslich belegte Referenzwerte. Früher stand hier ein
      // Rückfall auf eine unvalidierte Startbelegung; damit trug jede Achse
      // eine Zahl, auch wo es keine Referenz gab. Eine Achse ohne Referenz
      // bleibt jetzt leer, und die Oberfläche sagt warum.
      const hit = selectForResult(m.result, subjectContext, [m.metricKey]).percentile
      score = hit?.comparison.percentile ?? null
      if (hit) {
        basis = basisOf(hit.comparison)
        rank =
          (hit.reasons.includes('own_discipline') ? 4 : hit.reasons.includes('other_discipline') ? 2 : 0) +
          (basis.evidence === 'published' ? 1 : 0)
      }
    } else {
      // Erst ab der zweiten Messung gibt es einen Bezug. Die erste wäre ihr
      // eigener Massstab und stünde immer bei 100 % — ein volles Profil beim
      // allerersten Termin, das nichts bedeutet.
      const key = bestKey(m)
      const measurements = countPerKey.get(key) ?? 0
      const reference = best.get(key)
      if (measurements >= 2 && reference != null && reference > 0 && m.value > 0) {
        score =
          m.direction === 'higher_is_better'
            ? Math.min(100, (m.value / reference) * 100)
            : Math.min(100, (reference / m.value) * 100)
      }
    }

    // Punktwerte ohne Quelle zählen als gemessen, aber nicht als Zahl.
    if (!isMetricShown(m.metricKey)) score = null

    const entry = byAxis.get(m.axisId) ?? { scores: [], latest: m.performedAt, measured: 0 }
    entry.measured += 1
    if (new Date(m.performedAt) > new Date(entry.latest)) entry.latest = m.performedAt
    if (score != null && Number.isFinite(score)) entry.scores.push({ score, basis, rank, performedAt: m.performedAt })
    byAxis.set(m.axisId, entry)
  }

  return axisIds.map((axisId) => {
    const axis = axisById(axisId)
    const dimension = (axis?.source.kind === 'dimension'
      ? axis.source.dimension
      : null) as PerformanceDimension | null
    const entry = byAxis.get(axisId)
    if (!entry) {
      return {
        axisId,
        dimension,
        score: null,
        testCount: 0,
        latestPerformedAt: null,
        hasData: false,
      }
    }
    // Gemessen, aber ohne Einordnung: der Unterschied zwischen «nicht
    // gemessen» und «gemessen, aber kein Bezug vorhanden» ist für den Nutzer
    // wesentlich — im einen Fall fehlt ein Test, im anderen fehlen Daten der
    // Wissenschaft.
    const lead = [...entry.scores].sort(leadingFirst)[0] ?? null
    const used = lead ? entry.scores.filter((s) => s.basis?.key === lead.basis?.key) : []
    const mean = used.length > 0 ? used.reduce((a, b) => a + b.score, 0) / used.length : null
    return {
      axisId,
      dimension,
      score: mean == null ? null : Math.round(mean * 10) / 10,
      testCount: entry.measured,
      measurementCount: new Set(all.filter((m) => m.axisId === axisId && new Date(m.performedAt) >= cutoff).map((m) => m.result.id)).size,
      latestPerformedAt: entry.latest,
      hasData: entry.measured > 0,
      basis: lead?.basis ?? null,
      scoredAt: used.map((s) => s.performedAt).sort().at(-1) ?? null,
      otherBasisTests: entry.scores.length - used.length,
    }
  })
}

interface AxisScore {
  score: number
  basis: AxisBasis | null
  rank: number
  performedAt: string
}

/** Welche Grundlage eine Achse trägt: eigene Sportart, publiziert vor Schätzung, dann die jüngste Messung. */
function leadingFirst(a: AxisScore, b: AxisScore): number {
  return (
    b.rank - a.rank ||
    b.performedAt.localeCompare(a.performedAt) ||
    (a.basis?.key ?? '').localeCompare(b.basis?.key ?? '')
  )
}

/**
 * Bestwert unter demselben Protokoll. Die erste Messung überhaupt gilt als
 * solcher; die erste unter neuen Bedingungen nicht — ihr fehlt der Bezug.
 */
export function isPersonalBest(results: StoredResult[], result: StoredResult): boolean {
  const test = getTest(result.testSlug)
  if (!test || result.score == null || incomparableReason(result) != null) return false
  const others = results.filter(
    (r) => r.testSlug === result.testSlug && r.id !== result.id && r.score != null && notAborted(r),
  )
  if (others.length === 0) return true
  const comparable = others.filter((r) => sameProtocol(r, result))
  if (comparable.length === 0) return false
  return test.direction === 'higher_is_better'
    ? comparable.every((r) => (r.score as number) <= (result.score as number))
    : comparable.every((r) => (r.score as number) >= (result.score as number))
}

export const CATALOG_SLUGS = TEST_CATALOG.map((t) => t.slug)
