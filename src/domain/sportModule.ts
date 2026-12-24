import { assessQuality } from '@/domain/dataQuality'
import { criticalSpeedFromRuns, CS_MAX_SECONDS, CS_MIN_SECONDS } from '@/domain/fieldPhysiology'
import { outdatedMetric } from '@/domain/metricContract'
import { RUN_DISTANCES, moduleFor, type ModuleMetric, type SportModule } from '@/data/sportModules'
import { runMeters } from '@/data/testVariants'
import type { SportCategoryId } from '@/data/sportProfiles'
import type { StoredResult } from '@/lib/store/localStore'
import { incomparableReason, sameProtocol } from '@/domain/protocolMatch'
import { comparableByProtocol } from '@/domain/protocolRevision'
import { isMetricShown } from '@/domain/retiredMetrics'

/**
 * Das Sportmodul eines Athleten — die Rechnung dahinter.
 *
 * SIE IST BEWUSST DÜNN. Die Kennzahlen sind schon gerechnet; diese Datei
 * sucht heraus, welche zu dieser Sportart gehören, holt die jüngste Messung
 * und die davor und sagt, um wie viel sich die Zahl verändert hat.
 *
 * WAS SIE NICHT SAGT: ob das gut ist. Eine Veränderung ist eine
 * Veränderung — kein Fortschritt, kein Einbruch, kein Handlungsbedarf
 * (§81). Ob sie über dem Messfehler liegt, beantwortet der Testverlauf mit
 * seinen 2,77 Standardfehlern; hier steht die Zahl.
 *
 * NICHT GEMESSEN IST NICHT SCHWACH (§89). Eine Kennzahl ohne Messung
 * kommt als `latest: null` durch und wird als «noch nicht gemessen»
 * angezeigt, nie als Null und nie stillschweigend weggelassen.
 */

export interface MetricReadout {
  key: string
  /** Die jüngste Messung, oder null. */
  latest: number | null
  latestAt: string | null
  /** Aus welchem Test die jüngste Zahl kam. */
  fromTest: string | null
  /**
   * Die Messung davor aus DEMSELBEN Test unter demselben Protokoll. VO₂max aus
   * Cooper gegen VO₂max aus dem Beep-Test ist keine Veränderung. Null ohne.
   */
  previous: number | null
  previousAt: string | null
  /** latest − previous. Ohne Vorzeichenumkehr: die Zahl ist die Zahl. */
  change: number | null
  lowerIsBetter: boolean
  digits: number
  /** Es gibt Messungen, aber nur nach früherer Rechnung: nicht vergleichbar. */
  outdated: boolean
}

/** Berechnete Kennzahl, sonst der eingetragene Messwert gleichen Namens. */
const valueIn = (r: StoredResult, key: string): number | null => r.metrics[key] ?? r.values[key] ?? null

function pick(results: StoredResult[], metric: ModuleMetric): MetricReadout {
  const matching = comparableByProtocol(results)
    .filter((r) => metric.fromTests.includes(r.testSlug) && valueIn(r, metric.key) != null && !outdatedMetric(r, metric.key))
    .sort((a, b) => b.performedAt.localeCompare(a.performedAt))

  const latest = matching.find((r) => incomparableReason(r) == null) ?? matching[0] ?? null
  const previous = latest && !incomparableReason(latest)
    ? (matching.find((r) => r !== latest && r.performedAt <= latest.performedAt && !incomparableReason(r) && sameProtocol(r, latest)) ?? null)
    : null
  const latestValue = latest ? valueIn(latest, metric.key) : null
  const previousValue = previous ? valueIn(previous, metric.key) : null

  return {
    key: metric.key,
    latest: latestValue ?? null,
    latestAt: latest?.performedAt ?? null,
    fromTest: latest?.testSlug ?? null,
    previous: previousValue ?? null,
    previousAt: previous?.performedAt ?? null,
    change: latestValue != null && previousValue != null ? latestValue - previousValue : null,
    lowerIsBetter: Boolean(metric.lowerIsBetter),
    digits: metric.digits ?? 0,
    outdated: !latest && results.some((r) => metric.fromTests.includes(r.testSlug) && r.metrics[metric.key] != null && outdatedMetric(r, metric.key)),
  }
}

export interface ModuleReadout {
  category: SportCategoryId
  metrics: MetricReadout[]
  /** Wie viele der Kennzahlen überhaupt eine Messung haben. */
  measured: number
}

export function moduleReadout(results: StoredResult[], category: SportCategoryId | null): ModuleReadout | null {
  const module: SportModule | null = moduleFor(category)
  if (!module) return null
  const metrics = module.metrics.filter((m) => isMetricShown(m.key)).map((m) => pick(results, m))
  return { category: module.category, metrics, measured: metrics.filter((m) => m.latest != null).length }
}

/** Quelle des Modells hinter {@link criticalSpeed}. */
export const CRITICAL_SPEED_SOURCE = 'Monod & Scherrer 1965; Hughson, Orok & Staudt 1984'

export interface CriticalSpeed {
  /** Meter je Sekunde. */
  speed: number
  /** Die anaerobe Distanzreserve D′ in Metern. */
  reserve: number
  /** Läufe, die wegen der Dauer (unter 2 oder über 15 min) nicht zählen. */
  outside: number
  /** Die Läufe, aus denen sie entstand, jüngster zuerst. */
  from: { testSlug: string; meters: number; seconds: number; performedAt: string }[]
}

/**
 * Kritische Geschwindigkeit aus maximalen Läufen.
 *
 * DIE EINZIGE KENNZAHL IN DIESER APP, DIE ZWEI TESTS BRAUCHT — und deshalb
 * die einzige, die nicht in einer Testdefinition stehen kann.
 *
 * Das Modell ist linear: Über zwei maximale Läufe verschiedener Dauer gilt
 * `d = CS · t + D′` (`criticalSpeedFromRuns`). Die Steigung ist die Geschwindigkeit, die sich lange
 * halten lässt; der Achsenabschnitt die Distanzreserve darüber hinaus.
 *
 * DREI BEDINGUNGEN, sonst gibt es keine Zahl:
 *
 *   1. Zwei Läufe unterschiedlicher Dauer, beide zwischen 2 und 15 Minuten. Bei gleicher Dauer ist die
 *      Steigung nicht bestimmt.
 *   2. Beide aus demselben Zeitraum — hier: höchstens 90 Tage auseinander.
 *      Zwei Läufe aus verschiedenen Jahren beschreiben zwei verschiedene
 *      Athleten, und die Gerade dazwischen beschreibt keinen.
 *   3. Eine positive Steigung. Ergibt die Rechnung eine negative
 *      Geschwindigkeit oder eine negative Reserve, passt das Modell nicht
 *      zu diesen beiden Läufen — dann gibt es keine Zahl statt einer
 *      falschen.
 */
const MAX_DAYS_APART = 90

export function criticalSpeed(results: StoredResult[]): CriticalSpeed | null {
  return fitRuns(results).value
}

/** Warum es trotz Läufen keinen Wert gibt, oder was weggelassen wurde. */
export function criticalSpeedIssue(results: StoredResult[]): { outside: number; implausible: boolean } {
  const { outside, implausible } = fitRuns(results)
  return { outside, implausible }
}

function fitRuns(results: StoredResult[]): { value: CriticalSpeed | null; outside: number; implausible: boolean } {
  const runs: { testSlug: string; meters: number; seconds: number; performedAt: string }[] = []
  let outside = 0
  // Ein nicht maximaler oder abgebrochener Lauf trägt das Modell nicht.
  for (const result of results.filter((r) => assessQuality(r).status !== 'questionable' && !r.protocol?.abortReason)) {
    const spec = RUN_DISTANCES[result.testSlug]
    if (!spec) continue
    const meters = spec.meters != null ? runMeters(result.testSlug, result.values, spec.meters) : result.values.distanceM
    const seconds = spec.secondsFixed ?? result.values.durationSeconds
    if (typeof meters !== 'number' || typeof seconds !== 'number' || meters <= 0) continue
    // Das Modell gilt für maximale Belastungen von 2 bis 15 Minuten (Poole 2016).
    if (seconds < CS_MIN_SECONDS || seconds > CS_MAX_SECONDS) {
      outside++
      continue
    }
    runs.push({ testSlug: result.testSlug, meters, seconds, performedAt: result.performedAt })
  }
  runs.sort((a, b) => b.performedAt.localeCompare(a.performedAt))
  const recent = runs[0]
  const none = (implausible = false) => ({ value: null, outside, implausible })
  if (!recent) return none()
  // Je Strecke nur der jüngste Lauf im Zeitfenster: ein älterer beschreibt einen anderen Formstand.
  const used = runs.filter(
    (r, i) => runs.findIndex((x) => x.testSlug === r.testSlug) === i && Date.parse(recent.performedAt) - Date.parse(r.performedAt) <= MAX_DAYS_APART * 86_400_000,
  )
  // Zwei fast gleich lange Läufe bestimmen die Steigung nicht.
  if (!used.some((r) => Math.abs(r.seconds - recent.seconds) > 60)) return none()
  const fit = criticalSpeedFromRuns(used)
  return fit ? { value: { speed: fit.speed, reserve: fit.reserve, from: used, outside }, outside, implausible: false } : none(true)
}
