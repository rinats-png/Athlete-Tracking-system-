import { sameDevice } from '@/domain/reactionTime'
import { PRESET_METHODS, PROTOCOL_VERSION } from '@/data/protocolV1'
import { getTest } from '@/data/testCatalog'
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
  combat_rounds: ['roundSeconds'],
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
    ...(CONDITION_FIELDS[result.testSlug] ?? []).map((key) => result.values[key] ?? null),
  ])
}

/**
 * Was ZWISCHEN Personen gleich sein muss, damit Werte in einer Rangfolge oder
 * einem Median stehen dürfen: Messverfahren, die Vorgaben des Tests und bei
 * gerätegebundenen Tests das Gerät. «Unbekannt» ist nur sich selbst gleich.
 */
export function comparisonKey(result: StoredResult): string {
  return JSON.stringify([
    statedMethod(result),
    ...(CONDITION_FIELDS[result.testSlug] ?? []).map((key) => result.values[key] ?? null),
    getTest(result.testSlug)?.deviceBound === 'critical' ? text(result.context?.equipment) : null,
  ])
}

/**
 * Teilt Messungen in Gruppen, die je für sich vergleichbar sind. Zuerst die
 * grösste; bei Gleichstand die mit angegebenem Verfahren.
 */
export function comparisonGroups<T>(items: T[], resultOf: (item: T) => StoredResult): T[][] {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const key = comparisonKey(resultOf(item))
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  const unstated = (g: T[]) => Number(statedMethod(resultOf(g[0])) == null)
  return [...groups].sort(([a, x], [b, y]) => y.length - x.length || unstated(x) - unstated(y) || a.localeCompare(b)).map(([, g]) => g)
}

/** Dürfen zwei Ergebnisse gegeneinander gestellt werden? Nur derselbe Test unter demselben Protokoll. */
export function sameProtocol(a: StoredResult, b: StoredResult): boolean {
  if (a.testSlug !== b.testSlug || protocolKey(a) !== protocolKey(b)) return false
  if (getTest(a.testSlug)?.deviceBound !== 'critical') return true
  const [x, y] = [text(a.context?.equipment), text(b.context?.equipment)]
  return (x === '' && y === '') || sameDevice(x, y)
}
