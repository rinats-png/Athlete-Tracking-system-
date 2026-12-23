import type { StoredAssessment, AthleteData, StoredResult } from '@/lib/store/localStore'
import type { AttemptSelection } from '@/lib/store/schema'
import { BATTERY_BY_SLUG, disciplineBattery } from '@/data/testBatteries'
import { getTest } from '@/data/testCatalog'
import { PERFORMANCE_DIMENSIONS } from '@/types/domain'
import type { PerformanceDimension } from '@/types/domain'
import type { AppLocale } from '@/i18n/locales'
import { pick } from '@/i18n/pick'

/**
 * Diagnostik als Vorgang, nicht als Sammlung von Einzelwerten.
 *
 * Der Unterschied zwischen dieser App und einem Trainingstagebuch liegt genau
 * hier: ein Testtermin hat einen geplanten Umfang, einen Fortschritt und einen
 * Abschluss. Erst dadurch lässt sich später sagen, ob zwei Zeitpunkte
 * überhaupt vergleichbar sind — zwei Termine mit unterschiedlichem Umfang
 * sind es nicht.
 */

export interface AssessmentProgress {
  planned: string[]
  completed: string[]
  /** Geplant, aber noch nicht gemessen. */
  open: string[]
  /** Gemessen, obwohl nicht geplant — zählt zum Termin, nicht zum Plan. */
  additional: string[]
  percent: number
}

export function resultsForAssessment(data: AthleteData, assessmentId: string): StoredResult[] {
  return data.results
    .filter((result) => result.assessmentId === assessmentId)
    .sort((a, b) => a.performedAt.localeCompare(b.performedAt))
}

export function assessmentProgress(
  assessment: StoredAssessment,
  results: StoredResult[],
): AssessmentProgress {
  const planned = assessment.plannedTestSlugs
  const measured = new Set(results.map((r) => r.testSlug))
  const completed = planned.filter((slug) => measured.has(slug))
  const open = planned.filter((slug) => !measured.has(slug))
  const additional = [...measured].filter((slug) => !planned.includes(slug))

  return {
    planned,
    completed,
    open,
    additional,
    // Ohne Plan gibt es keinen Fortschritt in Prozent, sondern nur Messwerte.
    percent: planned.length === 0 ? (measured.size > 0 ? 100 : 0) : Math.round((completed.length / planned.length) * 100),
  }
}

/**
 * Welche Achsen deckt der Termin tatsächlich ab?
 *
 * Nicht dieselbe Frage wie „welche Tests sind gemacht“: ein Test kann auf
 * mehrere Achsen einzahlen, und ein voller Testplan kann trotzdem eine Achse
 * offen lassen. Das muss vor dem Vergleich sichtbar sein.
 */
export function coveredDimensions(results: StoredResult[]): PerformanceDimension[] {
  const covered = new Set<PerformanceDimension>()
  for (const result of results) {
    const test = getTest(result.testSlug)
    // Ein Ergebnis ohne Wert deckt nichts ab.
    if (!test || result.score == null) continue
    for (const dimension of Object.keys(test.dimensionMetrics)) {
      covered.add(dimension as PerformanceDimension)
    }
  }
  return PERFORMANCE_DIMENSIONS.filter((d) => covered.has(d))
}

export function missingDimensions(results: StoredResult[]): PerformanceDimension[] {
  const covered = new Set(coveredDimensions(results))
  return PERFORMANCE_DIMENSIONS.filter((d) => !covered.has(d))
}

/** Vorschlag für den Titel: Batteriename plus Datum, sonst nur das Datum. */
export function defaultAssessmentTitle(
  batterySlug: string | null,
  performedOn: string,
  locale: AppLocale,
): string {
  // Disziplinbatterien stehen nicht in der Liste der festen Batterien —
  // sie entstehen aus dem Profil. Ohne diesen Zweig hiesse ein solcher
  // Termin nur nach dem Datum.
  const battery = batterySlug
    ? (BATTERY_BY_SLUG.get(batterySlug) ?? disciplineBattery(batterySlug.replace(/^discipline:/, '')))
    : undefined
  const date = new Date(`${performedOn}T12:00:00`).toLocaleDateString(
    locale,
    { month: 'short', year: 'numeric' },
  )
  return battery ? `${pick(battery.name, locale)} · ${date}` : date
}

// --- Mehrfachversuche --------------------------------------------------------

export type { AttemptSelection }

/** Für welche Kennzahl die Auswahlregel gilt: die des Testprotokolls. */
export interface AttemptContext {
  /** Feldschlüssel, nach dem sortiert wird (der Leistungswert des Tests). */
  key: string
  direction: 'higher_is_better' | 'lower_is_better'
  /** Zweite Seite bei Tests je Bein: jede Zeile trägt beide, gewertet wird je Seite für sich. */
  other?: string
}

/**
 * Aus mehreren Versuchen einen Datensatz machen.
 *
 * `best` und `worst` liefern einen echten Versuch zurück, samt aller
 * Nebenwerte (Herzfrequenz, RPE) — bei einem Mittelwert wäre die zugehörige
 * Herzfrequenz erfunden. `mean` und `median` mitteln ausschliesslich den
 * Leistungswert und lassen die Nebenwerte des repräsentativsten Versuchs
 * stehen, statt Werte zu erzeugen, die niemand gemessen hat.
 */
export function aggregateAttempts(
  attempts: Record<string, number>[],
  selection: AttemptSelection,
  context: AttemptContext,
): Record<string, number> | null {
  if (context.other) {
    const merged: Record<string, number> = {}
    for (const key of [context.key, context.other]) {
      const side = attempts.flatMap((a) => (Number.isFinite(a[key]) ? [{ [key]: a[key] }] : []))
      Object.assign(merged, aggregateAttempts(side, selection, { key, direction: context.direction }))
    }
    return Object.keys(merged).length > 0 ? merged : null
  }
  const usable = attempts.filter((a) => Number.isFinite(a[context.key]))
  if (usable.length === 0) return null

  const better = (a: number, b: number) =>
    context.direction === 'higher_is_better' ? a > b : a < b

  const sorted = [...usable].sort((a, b) =>
    better(a[context.key], b[context.key]) ? -1 : better(b[context.key], a[context.key]) ? 1 : 0,
  )

  if (selection === 'best') return { ...sorted[0] }
  if (selection === 'worst') return { ...sorted[sorted.length - 1] }

  const values = usable.map((a) => a[context.key])
  if (selection === 'mean') {
    const mean = values.reduce((sum, v) => sum + v, 0) / values.length
    // Nebenwerte vom Versuch, der dem Mittel am nächsten liegt.
    const closest = usable.reduce((best, a) =>
      Math.abs(a[context.key] - mean) < Math.abs(best[context.key] - mean) ? a : best,
    )
    return { ...closest, [context.key]: mean }
  }

  // Median: bei ungerader Zahl ein echter Versuch, bei gerader das Mittel der
  // beiden mittleren Werte.
  const byValue = [...values].sort((a, b) => a - b)
  const middle = byValue.length / 2
  const median =
    byValue.length % 2 === 1
      ? byValue[Math.floor(middle)]
      : (byValue[middle - 1] + byValue[middle]) / 2
  const closest = usable.reduce((best, a) =>
    Math.abs(a[context.key] - median) < Math.abs(best[context.key] - median) ? a : best,
  )
  return { ...closest, [context.key]: median }
}

/** Kennzahlen, die aus der Last EINES Versuchs gerechnet werden: das Feld, das je Versuch steht. */
const LOAD_FIELD_OF: Record<string, string> = { one_rm_kg: 'loadKg', total_load_kg: 'addedLoadKg' }

/** Pflichtfelder, die für alle Versuche gleich sind und einmal eingetragen werden. */
const SAME_FOR_ALL = new Set(['reps', 'ballKg'])

/** Ergebnis aus mehreren Belastungen: ein Modell über Zeitfahren oder Lasten, eine Zählung über Versuche. */
const RESULT_OVER_SEVERAL_ATTEMPTS = new Set([
  'critical_power_test',
  'fv_profile_ergometer',
  'force_velocity_jump_profile',
  'opener_simulation',
])

/** Tests mit einem Versuch je Seite und Zeile. */
const SIDES: Record<string, [string, string]> = {
  single_leg_hop: ['hopLeftCm', 'hopRightCm'],
  agility_505: ['turnLeftS', 'turnRightS'],
}

/**
 * Welches Feld trägt EIN Versuch — und gibt es überhaupt eines?
 *
 * Die Versuchstabelle schreibt den gewerteten Versuch in dieses Feld. Das ist
 * nur richtig, wo ein Versuch genau einer Kennzahl entspricht. Sonst (mehrere
 * Übungen, Seiten, Sätze oder Sprints) gibt es `null`: die Einzelfelder
 * gelten, und nichts wird überschrieben.
 */
export function attemptContextFor(testSlug: string): AttemptContext | null {
  const test = getTest(testSlug)
  if (!test || RESULT_OVER_SEVERAL_ATTEMPTS.has(testSlug)) return null
  const sides = SIDES[testSlug]
  if (sides) return { key: sides[0], other: sides[1], direction: test.direction }
  const key = LOAD_FIELD_OF[test.primaryMetric] ?? test.primaryMetric
  if (!test.fields.some((f) => f.key === key)) return null
  // Jedes weitere Pflichtfeld wäre ein zweiter Messwert je Versuch.
  if (test.fields.some((f) => f.required && f.key !== key && !SAME_FOR_ALL.has(f.key))) return null
  return { key, direction: test.direction }
}

/**
 * Die Versuche nach einer Korrektur des Ergebnisses.
 *
 * Korrigiert wird der gewertete Wert, nicht die Tabelle. Ist er weiterhin das,
 * was die Auswahl behauptet, wird der Versuch dahinter mit berichtigt. Sonst
 * steht fest, dass ein Versuch falsch war, aber nicht welcher: dann bleiben
 * alle, wie sie eingetragen wurden, und der Wert heisst nicht mehr «bester
 * Versuch». Mittelwert, Median und schlechtester Versuch behalten ihre
 * Angabe, weil sie das Ergebnis von anderen trennt (`protocolKey`).
 */
export function attemptsAfterEdit(
  previous: { testSlug: string; values: Record<string, number>; attempts: Record<string, number>[]; attemptSelection: AttemptSelection | null; protocol: { invalidAttempts: { index: number }[] } },
  values: Record<string, number>,
): { attempts: Record<string, number>[]; attemptSelection: AttemptSelection | null } {
  const { attempts, attemptSelection: selection } = previous
  const unchanged = { attempts, attemptSelection: selection }
  if (selection == null || attempts.length === 0) return unchanged
  const context = attemptContextFor(previous.testSlug)
  const keys = context ? [context.key, ...(context.other ? [context.other] : [])] : [...new Set(attempts.flatMap((a) => Object.keys(a)))]
  const changed = keys.filter((key) => previous.values[key] !== values[key])
  if (changed.length === 0) return unchanged

  const invalid = new Set(previous.protocol.invalidAttempts.map((a) => a.index))
  const next = attempts.map((a) => ({ ...a }))
  const corrected = context != null && (selection === 'best' || selection === 'worst') && changed.every((key) => {
    if (previous.values[key] == null || values[key] == null) return false
    const holding = (value: number) => attempts.flatMap((a, i) => (!invalid.has(i) && a[key] === value ? [i] : []))
    // Zwei gleiche Versuche oder der neue Wert steht schon da: welcher falsch war, ist offen.
    const counted = holding(previous.values[key])
    if (counted.length !== 1 || holding(values[key]).length > 0) return false
    next[counted[0]][key] = values[key]
    return true
  })
  if (corrected) {
    const counted = aggregateAttempts(next.filter((_, i) => !invalid.has(i)), selection, context)
    if (counted && keys.every((key) => counted[key] === values[key])) return { attempts: next, attemptSelection: selection }
  }
  return { attempts, attemptSelection: selection === 'best' ? null : selection }
}

/**
 * Standardregel je Test.
 *
 * Derzeit für alle Tests der beste Versuch: jeder Test im Katalog fragt nach
 * einer Maximalleistung. Sobald ein Protokoll mit Wiederholbarkeitsanspruch
 * dazukommt (z. B. Sprintserien), gehört hier eine Fallunterscheidung hin —
 * bis dahin wäre sie eine Behauptung ohne Fall.
 */
export function defaultSelectionFor(_testSlug: string): AttemptSelection {
  return 'best'
}
