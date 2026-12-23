import type { TestDefinition } from '@/data/testCatalog'
import { type ValidationIssue } from '@/domain/validation'
import { validateTestInput } from '@/domain/inputValidation'

/**
 * Messstrecke aus zwei kumulierten Zeiten: beim fliegenden 20-m-Sprint darf
 * auch ein 40-m-Sprint mit Schranken bei 20 m und 40 m eingetragen werden.
 * Die Zeit der Messstrecke ist dann die Differenz.
 *
 * NUR HIER entsteht aus den Zwischenzeiten `durationSeconds`; Erfassen und
 * Korrigieren rufen dieselbe Funktion. Nichts wird getauscht oder geraten:
 * Widersprüche sind Fehler. Die Zwischenzeiten bleiben in `values`.
 */

type Values = Record<string, number>

/** Der Anlauf, den ein Abschnitt 20 bis 40 m hat (`VARIANT_CODES.flyingRunUp`). */
const STANDING_20_M = 1

export const takesSplits = (test: TestDefinition) => test.fields.some((f) => f.key === 'split20S')

/** Auf Hundertstel, ohne Gleitkommareste (4,75 − 2,41 = 2,34; 3,885 − 2,000 = 1,89). */
const segment = (at20: number, at40: number) => Math.round(Math.round((at40 - at20) * 1000) / 10) / 100

/** Dieselbe Zeit, wenn sie sich nur durch das Runden auf Hundertstel unterscheidet. */
const sameTime = (direct: number, at20: number, at40: number) => Math.abs(direct - (at40 - at20)) < 0.0051

/** Die Zeit zwischen den Schranken zum Anzeigen, auch wenn sie noch beanstandet wird; `null` ohne beide Zeiten. */
export function splitSegment({ split20S: at20, split40S: at40 }: Values): number | null {
  return at20 != null && at40 != null && at40 > at20 ? segment(at20, at40) : null
}

export function resolveSplits(test: TestDefinition, raw: Values): { values: Values; issues: ValidationIssue[] } {
  const { split20S: at20, split40S: at40, durationSeconds: direct, flyingRunUp: runUp } = raw
  const issues: ValidationIssue[] = []
  const fail = (field: string, messageKey: string) => issues.push({ field, severity: 'error', messageKey })
  if (!takesSplits(test) || (at20 == null && at40 == null)) return { values: raw, issues }

  if (at20 == null || at40 == null) {
    fail(at20 == null ? 'split20S' : 'split40S', 'validation.splitBoth')
    return { values: raw, issues }
  }
  if (runUp != null && runUp !== STANDING_20_M) fail('split20S', 'validation.splitRunUp')
  if (at40 <= at20) {
    fail('split40S', 'validation.splitOrder')
    return { values: raw, issues }
  }
  const duration = segment(at20, at40)
  if (direct != null && !sameTime(direct, at20, at40)) fail('durationSeconds', 'validation.splitConflict')
  if (issues.length > 0) return { values: raw, issues }
  return { values: { ...raw, durationSeconds: duration, flyingRunUp: STANDING_20_M }, issues }
}

/** {@link validateTestInput} samt Zwischenzeiten: die Werte, wie sie gespeichert werden, und alle Meldungen. */
export function checkEntry(
  test: TestDefinition,
  raw: Values,
  context: Parameters<typeof validateTestInput>[2] = {},
): { values: Values; issues: ValidationIssue[] } {
  const { values, issues } = resolveSplits(test, raw)
  // Eine Meldung je Ursache: am schon beanstandeten Feld und bei einer deshalb fehlenden Zeit nichts Zweites.
  const general = validateTestInput(test, values, context).filter(
    (i) => !issues.some((s) => s.field === i.field) && !(issues.length > 0 && i.field === 'durationSeconds' && i.messageKey === 'validation.required'),
  )
  return { values, issues: [...issues, ...general] }
}

/**
 * Was beim Korrigieren in den Feldern steht. Was aus den Zwischenzeiten
 * entstand, bleibt leer: die Zeit widerspräche sonst jeder berichtigten
 * Zwischenzeit, und der Anlauf bliebe an einer Zeit hängen, die jemand
 * stattdessen direkt einträgt. Stehen die Zwischenzeiten noch da, entsteht
 * beides neu.
 */
export function enteredValues(values: Values): Values {
  const { split20S: at20, split40S: at40, durationSeconds, ...rest } = values
  if (at20 == null || at40 == null || durationSeconds !== segment(at20, at40)) return values
  const { flyingRunUp: _derived, ...others } = rest
  return { ...others, split20S: at20, split40S: at40 }
}
