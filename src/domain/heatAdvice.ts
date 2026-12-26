/**
 * Hitzehinweis je Test: WO gemessen wird, entscheidet, was in der Hitze hilft. Rein, ohne Netz und ohne Gradzahl.
 *
 * Belegt (IOC-Konsens 2023, dazu 2015 und ACSM 2021; docs/hitzehinweis.md): Die Intensität bestimmt am stärksten, wie viel Wärme
 * entsteht; Schwüle, wenig Luftbewegung und schwere Kleidung bremsen die Abkühlung; Verwirrtheit oder Zusammenbruch in der
 * Hitze ist ein Notfall, bei dem sofort der ganze Körper gekühlt wird. Eine gemeinsame Temperaturgrenze für alle Sportarten
 * gibt es nicht, darum nennt KYDON keine.
 * KYDON-Regel, nicht wissenschaftlich geprüft: welche Tests den Hinweis tragen und welcher Ort zu welchem Test gehört.
 */

/** `outdoor`: Strecke oder Bahn, meist im Freien. `water`: Schwimmen. `any`: Halle, Gerät oder offen, wo. */
export type HeatContext = 'outdoor' | 'water' | 'any'

/** Harte Belastungen ausserhalb der Dimension Ausdauer. */
const HOT_LOADS = new Set([
  'murph', 'loaded_march', 'sled_push', 'sled_drag', 'sprint_drag_carry', 'casualty_drag_20m', 'obstacle_course_sim',
  'hyrox_simulation', 'stair_climb', 'repeated_sprint_ability', 'repeated_sprint_bike', 'cindy_20min_amrap',
  'assault_bike_10min_cal', 'combat_rounds', 'grappling_circuit_5min', 'sandbag_lunges_100m', 'burpee_broad_jump_80m',
  'row_1000m', 'farmers_carry', 'wall_balls_75', 'fran', 'grace', 'burpee_test_3min',
])

/** Nach dem Katalog auf einer Strecke, Bahn oder einem Platz. Fehlt ein Test hier, gilt der Hinweis ohne Ort. */
const OUTDOOR = new Set([
  'cooper_12min', 'run_1_5_mile', 'run_5k', 'run_10k', 'run_2_mile', 'run_1000m', 'run_3min_all_out', 'run_5min_mas',
  'threshold_run_30min', 'critical_speed_run', 'uphill_run_test', 'downhill_run_test', 'marathon_finish_time', 'brick_bike_run',
  'triathlon_sprint_time', 'triathlon_olympic_time', 'bronco_shuttle_1200m', 'hr_drift_test', 'murph', 'loaded_march',
  'obstacle_course_sim', 'sprint_drag_carry', 'repeated_sprint_ability',
])

/** In welchem Zusammenhang Hitze bei diesem Test zählt; `null`: kein Hinweis. */
export function heatContext(test: { slug: string; dimension: string }): HeatContext | null {
  if (test.dimension !== 'endurance' && !HOT_LOADS.has(test.slug)) return null
  if (OUTDOOR.has(test.slug)) return 'outdoor'
  return test.slug.startsWith('swim_') ? 'water' : 'any'
}

/** Schlüssel des Hinweises in `prep` je Zusammenhang. */
export const HEAT_TEXT = { any: 'prep.heat', outdoor: 'prep.heatOutdoor', water: 'prep.heatWater' } as const

/** Woher die Begründung stammt; steht als Verweis unter dem Hinweis. */
export const HEAT_SOURCE = { cite: 'IOC 2023', doi: '10.1136/bjsports-2022-105942' } as const
