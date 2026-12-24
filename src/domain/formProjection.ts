import { goalVariantUnclear, notAborted } from '@/domain/testGoal'
import { getTest } from '@/data/testCatalog'
import { MIN_TREND_POINTS } from '@/domain/analytics'
import { comparableResults, dailyResults, MIN_POINTS_FOR_ERROR, readingStep, underSameConditions } from '@/domain/change'
import { studentT975 } from '@/domain/studentT'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Formvorhersage auf einen Stichtag — meist den Wettkampf.
 *
 * DER VORTEIL, DEN DAS BRINGT: wer ohne Diagnostik trainiert, erfährt am
 * Wettkampftag, ob die Form da ist. Wer seine Messungen über die Zeit hat,
 * kann die Gerade durch sie bis zum Stichtag verlängern und sieht zwölf
 * Wochen vorher, wo er landet — solange er noch etwas ändern kann.
 *
 * WIE GERECHNET WIRD: dieselbe Regression wie in `testTrend` (analytics.ts),
 * nur wird die Gerade nicht als Steigung ausgegeben, sondern am Stichtag
 * abgelesen. Um den Punkt liegt ein Band aus der EIGENEN Streuung dieses
 * Athleten in diesem Test: das 95-%-Vorhersageintervall der Geraden,
 * t(0,975; n − 2) · s · √(1 + 1/n + (x − x̄)²/Sxx), mit s aus den Abständen
 * der Messungen von der Geraden. Darin steckt die Tagesschwankung der
 * nächsten Messung UND die Unsicherheit der Geraden selbst — die wächst mit
 * dem Abstand zum Stichtag und ist bei wenigen Messungen gross. Bis dahin
 * galt ±1,96 typische Abweichungen ohne die Gerade: das Band hielt statt
 * 95 % bei vier Messungen nur 44–74 % (`scripts/aenderungsregelSim.ts`,
 * docs/sprint/OFFEN-AENDERUNGSREGEL.md). Es sagt nicht «so wird es», sondern
 * «innerhalb dieses Bandes lässt sich der Wert am Stichtag von heute aus
 * nicht enger eingrenzen».
 *
 * KEIN WERT OHNE BAND: unter MIN_PROJECTION_POINTS Messungen gibt es keine
 * Zahl. Und s ist nie kleiner als das Ablese-Rauschen (Schritt / √12): vier
 * gleiche ganze Zahlen heissen nicht, dass nichts schwankt, sondern dass die
 * Schwankung unter dem Schritt liegt — ein Band der Breite null wäre eine
 * Genauigkeit, die die Messung nicht hat.
 *
 * WAS HIER NICHT PASSIERT: keine Hochrechnung über den doppelten Zeitraum
 * hinaus, den die Messungen abdecken, und nie über ein Jahr — eine Gerade
 * durch drei Frühjahrsmessungen sagt nichts über den Herbst. Die Vorhersage
 * nimmt an, dass sich nichts ändert; genau das ist ihre Aussage: SO endet
 * es, wenn nichts anders wird.
 */

export type ProjectionVerdict =
  /** Genug Messungen, Stichtag in Reichweite. */
  | 'projected'
  /** Weniger als MIN_PROJECTION_POINTS Messungen. */
  | 'too_few'
  /** Stichtag weiter weg als die Messungen tragen. */
  | 'too_far'
  /** Stichtag liegt hinter der letzten Messung zurück oder in der Vergangenheit. */
  | 'past'

export type GoalOutlook = 'reaches' | 'misses' | 'unclear'

export interface FormProjection {
  testSlug: string
  verdict: ProjectionVerdict
  /** Der abgelesene Wert am Stichtag, in der Einheit des Tests. */
  projected: number | null
  /** Unter- und Obergrenze (95 %) für die Messung am Stichtag. Vorhanden, sobald `projected` vorhanden ist. */
  band: [number, number] | null
  /** Nachkommastellen, die Ablesung und Messreihe tragen; mehr zu zeigen wäre Scheingenauigkeit. */
  decimals: number
  /** Letzter gemessener Wert. */
  latest: number | null
  latestPerformedAt: string | null
  points: number
  spanDays: number
  daysAhead: number
  /** Bestimmtheitsmass der Geraden — wie gut sie die Punkte überhaupt beschreibt. */
  rSquared: number | null
  /** Gegen den eigenen Zielwert, falls gesetzt. */
  goal: number | null
  goalOutlook: GoalOutlook | null
}

/** Über das Wievielfache des Messzeitraums hinaus nicht mehr hochgerechnet wird. */
export const MAX_HORIZON_FACTOR = 2
/** Absolute Obergrenze des Horizonts in Tagen. */
export const MAX_HORIZON_DAYS = 365
/** Ab so vielen Messungen wird hochgerechnet — vorher ist die eigene Streuung unbekannt (Regel 7). */
export const MIN_PROJECTION_POINTS = MIN_POINTS_FOR_ERROR

const decimalsOf = (x: number, max: number): number => {
  for (let d = 0; d < max; d++) if (Math.abs(x - Number(x.toFixed(d))) < 1e-9) return d
  return max
}

/**
 * Ableseschritt und Nachkommastellen einer Reihe. Der Schritt aus dem Katalog
 * ist der Eingabeschritt, keine geprüfte Ablesegenauigkeit: er gilt nur, wenn
 * alle Werte auf seinem Raster liegen. Sonst (und bei gerechneten Kennzahlen
 * ohne Schritt) zählt die Feinheit der Werte selbst.
 */
function resolution(testSlug: string, values: number[]): { step: number; decimals: number } {
  const known = readingStep(testSlug)
  const seen = Math.max(0, ...values.map((v) => decimalsOf(v, 3)))
  if (known == null) {
    const decimals = Math.min(seen, 1)
    return { step: 10 ** -decimals, decimals }
  }
  const onGrid = values.every((v) => Math.abs(v / known - Math.round(v / known)) < 1e-6)
  return { step: onGrid ? known : Math.min(known, 10 ** -seen), decimals: Math.max(decimalsOf(known, 3), Math.min(seen, 1)) }
}

/** Das Band auf die gezeigten Stellen, immer nach aussen gerundet — nie enger als das Band. */
export function outwardBand([low, high]: [number, number], decimals: number): [number, number] {
  const f = 10 ** decimals
  return [Math.floor(low * f + 1e-6) / f, Math.ceil(high * f - 1e-6) / f]
}

/**
 * Wo Band, Mitte und Ziel auf einem Balken liegen (0…1). Solange nichts unter
 * null liegt, beginnt der Balken bei null: so sieht ein breites Band breit aus
 * und ein schmales schmal, statt jedes auf dieselbe Länge gezogen zu werden.
 */
export function bandScale(band: [number, number], projected: number, goal: number | null): { low: number; high: number; mid: number; goal: number | null } {
  const all = [...band, ...(goal == null ? [] : [goal])]
  const max = Math.max(...all)
  const min = Math.min(...all)
  const pad = (max - min) * 0.1 || 1
  const from = min >= 0 ? 0 : min - pad
  const to = max + (min >= 0 ? max * 0.1 || 1 : pad)
  const at = (v: number) => Math.max(0, Math.min(1, (v - from) / (to - from)))
  return { low: at(band[0]), high: at(band[1]), mid: at(projected), goal: goal == null ? null : at(goal) }
}

const empty = (
  testSlug: string,
  verdict: ProjectionVerdict,
  points: number,
  extra: Partial<FormProjection> = {},
): FormProjection => ({
  testSlug,
  verdict,
  projected: null,
  band: null,
  latest: null,
  latestPerformedAt: null,
  points,
  spanDays: 0,
  daysAhead: 0,
  decimals: 0,
  rSquared: null,
  goal: null,
  goalOutlook: null,
  ...extra,
})

export function projectForm(
  results: StoredResult[],
  testSlug: string,
  targetDay: string,
  goal: number | null | undefined = null,
  asOf: Date = new Date(),
): FormProjection {
  const test = getTest(testSlug)
  // Wie im Trend: je Tag eine Messung, nur unter den Bedingungen der jüngsten.
  const daily = dailyResults(comparableResults(results.filter(notAborted), testSlug))
  const series = underSameConditions(daily, daily.at(-1))
  const points = series.length
  if (!test) return empty(testSlug, 'too_few', points)

  const latest = series[points - 1] ?? null
  const target = new Date(`${targetDay}T12:00:00.000Z`).getTime()
  const daysAhead = Math.round((target - asOf.getTime()) / 86_400_000)
  const base = {
    latest: latest?.score ?? null,
    latestPerformedAt: latest?.performedAt ?? null,
    goal: goal ?? null,
    daysAhead,
  }

  if (points < MIN_TREND_POINTS) return empty(testSlug, 'too_few', points, base)
  if (daysAhead < 0 || (latest && target < new Date(latest.performedAt).getTime())) {
    return empty(testSlug, 'past', points, base)
  }

  const t0 = new Date(series[0].performedAt).getTime()
  const days = series.map((r) => (new Date(r.performedAt).getTime() - t0) / 86_400_000)
  const values = series.map((r) => r.score as number)
  const spanDays = Math.round(days[days.length - 1])
  if (spanDays <= 0) return empty(testSlug, 'too_few', points, base)

  const horizonFromLast = (target - new Date(latest!.performedAt).getTime()) / 86_400_000
  if (horizonFromLast > Math.min(spanDays * MAX_HORIZON_FACTOR, MAX_HORIZON_DAYS)) {
    return empty(testSlug, 'too_far', points, { ...base, spanDays })
  }

  // Erst hier: «vergangen» und «zu weit» gelten schon ab drei Messungen.
  if (points < MIN_PROJECTION_POINTS) return empty(testSlug, 'too_few', points, { ...base, spanDays })

  const n = days.length
  const meanX = days.reduce((a, b) => a + b, 0) / n
  const meanY = values.reduce((a, b) => a + b, 0) / n
  const sxx = days.reduce((sum, x) => sum + (x - meanX) ** 2, 0)
  const sxy = days.reduce((sum, x, i) => sum + (x - meanX) * (values[i] - meanY), 0)
  const syy = values.reduce((sum, y) => sum + (y - meanY) ** 2, 0)
  if (sxx === 0) return empty(testSlug, 'too_few', points, base)

  const slope = sxy / sxx
  const intercept = meanY - slope * meanX
  const xTarget = (target - t0) / 86_400_000
  const atTarget = intercept + slope * xTarget
  const projected = Math.round(atTarget * 100) / 100
  const rSquared = syy === 0 ? 1 : Math.max(0, Math.min(1, (sxy * sxy) / (sxx * syy)))

  const residualVariance = values.reduce((sum, y, i) => sum + (y - intercept - slope * days[i]) ** 2, 0) / (n - 2)
  const { step, decimals } = resolution(testSlug, values)
  const variance = Math.max(residualVariance, step ** 2 / 12)
  const half = studentT975(n - 2) * Math.sqrt(variance * (1 + 1 / n + (xTarget - meanX) ** 2 / sxx))
  // Wiederholungen, Zeiten oder Lasten unter null gibt es nicht — ein breites Band endet dort.
  const field = test.fields.find((f) => f.key === test.primaryMetric)
  const floor = atTarget >= 0 && field?.min != null && field.min >= 0 ? 0 : -Infinity
  const places = 10 ** Math.max(2, decimals)
  const band: [number, number] = [Math.round(Math.max(floor, atTarget - half) * places) / places, Math.round((atTarget + half) * places) / places]

  let goalOutlook: GoalOutlook | null = null
  if (goal != null && Number.isFinite(goal)) {
    const lower = test.direction === 'lower_is_better'
    // Erst wenn das ganze Band auf einer Seite des Ziels liegt, ist die
    // Aussage belastbar; sonst bleibt sie offen — und sagt das auch.
    // Massgeblich ist das Band, wie es dasteht.
    const [lo, hi] = outwardBand(band, decimals)
    if (lower ? hi <= goal : lo >= goal) goalOutlook = 'reaches'
    else if (lower ? lo > goal : hi < goal) goalOutlook = 'misses'
    else goalOutlook = 'unclear'
  }

  return {
    testSlug,
    verdict: 'projected',
    projected,
    band,
    decimals,
    latest: latest!.score,
    latestPerformedAt: latest!.performedAt,
    points,
    spanDays,
    daysAhead,
    rSquared: Math.round(rSquared * 1000) / 1000,
    goal: goal ?? null,
    goalOutlook,
  }
}

/**
 * Die Tests, für die sich zum Stichtag überhaupt etwas ablesen lässt —
 * zuerst die mit den meisten Messungen, dann längster Zeitraum, dann jüngste
 * Messung. Die Reihenfolge darf NICHT davon abhängen, wie gut die Gerade
 * passt: wer die engsten Reste auswählt, wählt die zufällig zu schmalen
 * Bänder, und sie halten ihre 95 % nicht mehr.
 */
export function projectableTests(
  results: StoredResult[],
  targetDay: string,
  goals: Record<string, number> = {},
  asOf: Date = new Date(),
): FormProjection[] {
  const slugs = [...new Set(results.filter((r) => r.score != null).map((r) => r.testSlug))]
  return slugs
    .map((slug) => {
      // Ein Ziel je Test sagt bei mehreren Messvarianten nicht, für welche es gilt.
      const own = results.filter((r) => r.testSlug === slug && r.score != null && notAborted(r))
      const unclear = own.some((r) => goalVariantUnclear(own, r))
      return projectForm(results, slug, targetDay, unclear ? null : goals[slug], asOf)
    })
    .filter((p) => p.verdict === 'projected')
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.spanDays - a.spanDays ||
        (b.latestPerformedAt ?? '').localeCompare(a.latestPerformedAt ?? '') ||
        a.testSlug.localeCompare(b.testSlug),
    )
}
