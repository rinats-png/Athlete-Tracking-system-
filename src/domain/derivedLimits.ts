import type { TestDefinition } from '@/data/testCatalog'
import { hasErrors, valueIssues } from '@/domain/validation'

/**
 * Grenzen berechneter Leistungswerte, die ohne ihre Eingaben ankommen
 * (Tabellenimport): der kleinste und der grösste Wert, der über das Formular
 * entstehen kann, nach aussen gerundet. Gerechnet aus den Feldgrenzen des
 * Katalogs, KEINE Referenz und keine Aussage über übliche Leistungen. Ändern
 * sich Feldgrenzen oder ein Test kommt dazu, meldet es
 * `tests/import-korrektur.spec.ts`.
 *
 * Beim Kraft-Geschwindigkeits-Profil (Sprung) ergeben fast gleiche Lasten
 * beliebig grosse Werte. Seine Obergrenze fängt nur groben Unsinn ab und ist
 * als einzige enger als das Formular, das dabei über 500 000 W/kg ausgeben kann.
 */
export const DERIVED_LIMITS: Record<string, [min: number, max: number]> = {
  back_squat_1rm: [20, 534],
  deadlift_1rm: [20, 600],
  bench_press_1rm: [20, 400],
  clean_and_jerk_1rm: [20, 286],
  snatch_1rm: [20, 220],
  repeated_jump_15s: [0.3, 400],
  overhead_press_1rm: [10, 200],
  clean_1rm: [20, 242],
  weighted_pull_up_1rm: [20, 607],
  special_judo_fitness_test: [1.2, 480],
  ftp_20min: [47.5, 570],
  hyrox_simulation: [1120, 25800],
  combat_rounds: [0, 2000],
  special_wrestling_fitness_test: [1.1, 480],
  fatigue_circuit_4x30s: [0, 800],
  hr_drift_test: [-64, 175],
  submax_efficiency_bike: [0.25, 5],
  swim_css_test: [0.01, 560],
  side_plank_endurance: [5, 900],
  single_leg_hop: [20, 400],
  repeated_sprint_ability: [2, 15],
  eccentric_adductor_strength: [20, 1500],
  isometric_adduction_single_leg: [20, 1500],
  strength_5rm: [30, 1500],
  strength_3rm: [30, 1500],
  strength_10rm: [20, 1000],
  hr_recovery_60s: [0, 200],
  critical_speed_run: [0.001, 60],
  run_3min_all_out: [0.001, 11.2],
  run_5min_mas: [6, 30],
  ruffier_dickson_test: [-25, 53],
  margaria_kalamen_stair: [30, 39300],
  drop_jump_rsi: [0.04, 15.4],
  bosco_jump_60s: [0.5, 145],
  pistol_squat_test: [0, 100],
  copenhagen_adductor_hold: [0, 300],
  single_leg_hamstring_bridge: [0, 150],
  fv_profile_jump: [1, 250000],
  agility_505: [1.5, 6],
  taaa_test: [0, 60],
}

/** Darf dieser Leistungswert gespeichert werden? Mit eigenem Eingabefeld gelten dessen Grenzen. */
export function resultValueAllowed(test: TestDefinition, value: number): boolean {
  if (!Number.isFinite(value)) return false
  if (test.fields.some((f) => f.key === test.primaryMetric)) return !hasErrors(valueIssues(test, test.primaryMetric, value))
  const limits = DERIVED_LIMITS[test.slug]
  return limits != null && value >= limits[0] && value <= limits[1]
}
