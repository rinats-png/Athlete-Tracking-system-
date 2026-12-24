import { unverifiable } from '@/domain/storedRules'
import { brickPace, impossibleEntry } from '@/domain/entryHints'
import { comparedVariant } from '@/domain/testVariants'
import { entryConflict } from '@/domain/variantCheck'
import { sameDevice } from '@/domain/reactionTime'
import { PRESET_METHODS, PROTOCOL_VERSION } from '@/data/protocolV1'
import { getTest } from '@/data/testCatalog'
import { VARIANT_NOT_SEPARATING } from '@/data/testVariants'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Sind zwei Messungen desselben Tests unter demselben Protokoll entstanden?
 *
 * Nur dann ist ihr Unterschied eine Entwicklung. Handzeit gegen Lichtschranke,
 * geschätztes gegen getestetes 1RM oder ein Marsch mit 10 statt 20 kg sind
 * verschiedene Messungen — ihr Abstand wäre sonst «Fortschritt» (Regel 7).
 *
 * Verglichen wird, was am Ergebnis steht:
 *   - Protokollversion und Messmethode; «unbekannt» ist nur sich selbst gleich.
 *     Zwei Messungen ohne Angabe bleiben vergleichbar, weil ihr Messfehler aus
 *     derselben unbekannten Reihe stammt — ein Wechsel des Verfahrens darin
 *     vergrössert ihn. Die Oberfläche sagt dazu, dass die Angabe fehlt,
 *   - eine vermerkte Abweichung oder ein Abbruch,
 *   - wie aus mehreren Versuchen ein Wert wurde (bester, Mittel, …),
 *   - die Vorgaben, die der Test als Eingabe führt (Last, Strecke, Bahnlänge …),
 *   - die Messvariante (`data/testVariants.ts`): sitzend, Jab links, Obergriff …,
 *   - bei gerätegebundenen Tests das Gerät.
 */

/**
 * Eingabefelder, die eine Bedingung des Tests sind und nicht sein Ergebnis.
 * Nur Tests, deren Wert ohne gleiche Vorgabe nichts miteinander zu tun hat.
 * Nicht dabei: Felder, die in die Kennzahl eingerechnet werden (1RM-Last,
 * Treppenhöhe der Leistung).
 */
export const CONDITION_FIELDS: Record<string, string[]> = {
  farmers_carry: ['loadKg', 'distanceM'],
  sled_push: ['loadKg', 'distanceM'],
  sled_drag: ['loadKg', 'distanceM'],
  stair_climb: ['loadKg', 'distanceM'],
  loaded_march: ['loadKg', 'distanceM'],
  wall_balls_75: ['loadKg'],
  sandbag_lunges_100m: ['loadKg'],
  casualty_drag_20m: ['loadKg'],
  rope_climb: ['heightM'],
  uphill_run_test: ['distanceM', 'elevationGainM'],
  downhill_run_test: ['distanceM', 'elevationLossM'],
  brick_bike_run: ['bikeMinutes', 'runDistanceM'],
  combat_rounds: ['roundSeconds', 'restSeconds'],
  obstacle_course_sim: ['stations'],
  swim_100m_backstroke: ['poolLengthM'],
  swim_100m_breaststroke: ['poolLengthM'],
  swim_100m_butterfly: ['poolLengthM'],
  submax_efficiency_bike: ['targetPowerW'],
  repeated_sprint_bike: ['sprintCount'],
  seated_med_ball_throw: ['ballKg'],
  drop_jump_rsi: ['dropHeightCm'],
}

const text = (value: string | null | undefined) => (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ')

type WithProtocol = Pick<StoredResult, 'testSlug' | 'protocol'> & Partial<Pick<StoredResult, 'values'>>

/**
 * Ein 1RM aus mehreren Wiederholungen ist gerechnet (Epley), nicht gehoben —
 * gleich, was als Verfahren am Ergebnis steht. Gilt für jeden Test mit Last
 * und Wiederholungen, dessen Wert ein 1RM oder die Gesamtlast ist.
 */
export function isEstimatedMax({ testSlug, values }: Pick<WithProtocol, 'testSlug' | 'values'>): boolean {
  const test = getTest(testSlug)
  if (!test || !(Number(values?.reps) > 1)) return false
  return (test.primaryMetric === 'one_rm_kg' || test.primaryMetric === 'total_load_kg') && test.fields.some((f) => f.key === 'reps')
}

/** Das Verfahren stand als stille Vorgabe am Ergebnis und wurde nie bestätigt ({@link PRESET_METHODS}). */
export function isPresetMethod({ testSlug, protocol }: WithProtocol): boolean {
  const preset = PRESET_METHODS[testSlug]
  return preset != null && protocol?.version === PROTOCOL_VERSION && protocol.method === preset.method
}

/** Das angegebene Messverfahren; null = unbekannt. Geraten oder umgeschrieben wird nichts. */
export function statedMethod(result: WithProtocol): string | null {
  if (isEstimatedMax(result)) return 'estimated_e1rm'
  return isPresetMethod(result) ? null : (result.protocol?.method ?? null)
}

/** Die Ablösung der stillen Vorgabe ist keine neue Durchführung: beide Versionen zählen als dieselbe. */
const versionOf = ({ testSlug, protocol }: WithProtocol): string | null =>
  protocol?.version != null && protocol.version === PRESET_METHODS[testSlug]?.since ? PROTOCOL_VERSION : (protocol?.version ?? null)

/** Zahl der erfassten Kampfsport-Runden; null bei anderen Tests. Auch die Gruppenauswertung trennt danach. */
export const roundCount = ({ testSlug, values }: Pick<StoredResult, 'testSlug' | 'values'>): number | null =>
  testSlug === 'combat_rounds' ? [1, 2, 3, 4, 5].filter((n) => values?.[`round${n}Actions`] != null).length : null

const variantKeys = (testSlug: string): string[] =>
  (getTest(testSlug)?.fields ?? []).filter((f) => f.type === 'choice' && !VARIANT_NOT_SEPARATING.has(f.key)).map((f) => f.key)

/** Alle Angaben in `values`, die die Durchführung eines Tests beschreiben: Vorgaben und Varianten. */
export const procedureKeys = (testSlug: string): string[] => [...new Set([...(CONDITION_FIELDS[testSlug] ?? []), ...variantKeys(testSlug)])]

/**
 * HYROX-Simulation: enthält die Gesamtzeit die Wechselzeiten? Mit und ohne sind
 * es zwei verschiedene Gesamtzeiten. Fehlt die Angabe (oder steht 0 da), ist
 * unbekannt, ob gewechselt oder nur nicht gestoppt wurde; umgerechnet wird nichts.
 */
export const hasTransitions = ({ testSlug, values }: Pick<StoredResult, 'testSlug' | 'values'>): boolean =>
  testSlug === 'hyrox_simulation' && Number(values?.roxzoneSeconds) > 0

/** Tragetest nach fester Vorschrift (2 × 18 kg, 4 × 22,86 m): die Variante nennt Last und Strecke schon. */
export const variantFixesConditions = ({ testSlug, values }: Pick<StoredResult, 'testSlug' | 'values'>): boolean => testSlug === 'farmers_carry' && values?.carryForm === 1

/**
 * Die Vorgaben eines Ergebnisses, wie sie im Vergleich zählen. Bei der festen
 * Vorschrift des Tragetests ist es gleich, ob Last und Strecke zusätzlich
 * eingetragen sind; passen sie nicht dazu, zählen die eingetragenen Zahlen.
 */
export function conditionValues({ testSlug, values }: Pick<StoredResult, 'testSlug' | 'values'>): (number | null)[] {
  const keys = CONDITION_FIELDS[testSlug] ?? []
  const fixed = variantFixesConditions({ testSlug, values }) && !entryConflict(testSlug, values)
  return keys.map((key) => (fixed ? null : (values?.[key] ?? null)))
}

/**
 * Pflichtvorgaben, die am Ergebnis fehlen: ältere Gruppentests fragten nur den
 * Hauptwert ab. Ohne Last oder Bahnlänge ist unbekannt, was gemessen wurde; ein
 * solches Ergebnis ist mit keinem anderen vergleichbar, auch nicht mit einem
 * ohne Angabe. Nachtragen lässt sie sich am Ergebnis («Wert korrigieren»).
 */
export function missingConditions({ testSlug, values }: Pick<StoredResult, 'testSlug' | 'values'>): string[] {
  const keys = CONDITION_FIELDS[testSlug]
  if (!keys || variantFixesConditions({ testSlug, values })) return []
  const required = new Set(getTest(testSlug)?.fields.filter((f) => f.required).map((f) => f.key))
  return keys.filter((key) => required.has(key) && values?.[key] == null)
}

/** Ein abgebrochener Versuch ist kein Stand: er erfüllt nichts und ersetzt nichts. */
export const notAborted = (r: Partial<Pick<StoredResult, 'protocol'>>): boolean => !r.protocol?.abortReason?.trim()

/** Aus Messungen, neueste zuerst: die jüngste nicht abgebrochene; gibt es nur Abbrüche, der jüngste (mit Vermerk zu zeigen). */
export const latestStand = <T extends Partial<Pick<StoredResult, 'protocol'>>>(newestFirst: T[]): T | undefined => newestFirst.find(notAborted) ?? newestFirst[0]

/**
 * Warum ein Ergebnis mit keinem anderen verglichen wird, als Textschlüssel:
 * der Versuch wurde abgebrochen, eine Pflichtvorgabe fehlt, die Eingaben widersprechen sich (Gesamtzeit im
 * Koppeltest, Lücke in den Runden, Wingate-Leistungen, Höhenmeter), oder
 * es ist ein Sprungprofil: Kein veröffentlichter Messfehler passt zu zwei oder
 * drei Lasten (docs/forschung/messfehler), und schon 1 cm ändert den Wert stark.
 * Es bleibt mit Vorbehalt sichtbar, aber ohne Veränderung, Bestleistung, Ziel,
 * Rang und Urteil. Jede Stelle fragt hier, keine entscheidet selbst.
 */
export function incomparableReason(result: Pick<StoredResult, 'testSlug' | 'values'> & Partial<Pick<StoredResult, 'protocol'>>): 'quality.aborted' | 'quality.missingCondition' | 'quality.brickTotal' | 'quality.unverifiable' | 'quality.fvUncertain' | 'quality.exerciseUnknown' | NonNullable<ReturnType<typeof impossibleEntry>>['messageKey'] | null {
  if (!notAborted(result)) return 'quality.aborted'
  if (missingConditions(result).length > 0) return 'quality.missingCondition'
  if (unverifiable(result)) return 'quality.unverifiable'
  const { durationSeconds, bikeMinutes, runDistanceM } = result.values ?? {}
  if (result.testSlug === 'brick_bike_run' && durationSeconds != null && brickPace(durationSeconds, bikeMinutes, runDistanceM) == null) return 'quality.brickTotal'
  if (result.testSlug === 'fv_profile_jump') return 'quality.fvUncertain'
  // Summe zweier gewählter Übungen: ohne beide Angaben oder mit «andere» ist unbekannt, was addiert wurde.
  const { squatExercise, pressExercise } = result.values ?? {}
  if (result.testSlug === 'strength_10rm' && (![1, 2, 3].includes(squatExercise) || ![1, 3, 4].includes(pressExercise))) return 'quality.exerciseUnknown'
  return impossibleEntry(result.testSlug, result.values ?? {})?.messageKey ?? null
}

/** Die jüngste vergleichbare Messung einer Reihe in zeitlicher Folge; gibt es keine, die jüngste. */
export function latestComparable<T extends Pick<StoredResult, 'testSlug' | 'values'>>(sorted: T[]): T | undefined {
  return sorted.filter((r) => incomparableReason(r) == null).at(-1) ?? sorted.at(-1)
}

/** Alles ausser dem Gerät. Gleicher Schlüssel = gleiches Protokoll. */
export function protocolKey(result: StoredResult): string {
  const { protocol } = result
  const selection = result.attemptSelection
  return JSON.stringify([
    versionOf(result),
    statedMethod(result),
    text(protocol?.deviation),
    text(protocol?.abortReason),
    selection == null || selection === 'best' ? null : selection,
    ...conditionValues(result),
    // Andere Vorgaben sind eine andere Messung (Regel wie in change.ts). Bei Runden zählen auch Pause und Rundenzahl.
    roundCount(result),
    hasTransitions(result),
    // Unbekannte Vorgabe oder unmögliche Zeit: nur sich selbst gleich.
    incomparableReason(result) ? result.id : null,
    ...variantKeys(result.testSlug).map((key) => comparedVariant(result.values, key)),
  ])
}

/** Dürfen zwei Ergebnisse gegeneinander gestellt werden? Nur derselbe Test unter demselben Protokoll. */
export function sameProtocol(a: StoredResult, b: StoredResult): boolean {
  if (a.testSlug !== b.testSlug || protocolKey(a) !== protocolKey(b)) return false
  if (getTest(a.testSlug)?.deviceBound !== 'critical') return true
  const [x, y] = [text(a.context?.equipment), text(b.context?.equipment)]
  return (x === '' && y === '') || sameDevice(x, y)
}
