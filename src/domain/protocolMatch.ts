import { sameDevice } from '@/domain/reactionTime'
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
 *   - Protokollversion und Messmethode; «unbekannt» ist nur sich selbst gleich,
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

/** Alles ausser dem Gerät. Gleicher Schlüssel = gleiches Protokoll. */
export function protocolKey(result: StoredResult): string {
  const { protocol } = result
  const selection = result.attemptSelection
  return JSON.stringify([
    protocol?.version ?? null,
    protocol?.method ?? null,
    text(protocol?.deviation),
    text(protocol?.abortReason),
    selection == null || selection === 'best' ? null : selection,
    ...(CONDITION_FIELDS[result.testSlug] ?? []).map((key) => result.values[key] ?? null),
  ])
}

/** Dürfen zwei Ergebnisse gegeneinander gestellt werden? Nur derselbe Test unter demselben Protokoll. */
export function sameProtocol(a: StoredResult, b: StoredResult): boolean {
  if (a.testSlug !== b.testSlug || protocolKey(a) !== protocolKey(b)) return false
  if (getTest(a.testSlug)?.deviceBound !== 'critical') return true
  const [x, y] = [text(a.context?.equipment), text(b.context?.equipment)]
  return (x === '' && y === '') || sameDevice(x, y)
}
