import type { PerformanceDimension, ScoringDirection, TestCategory } from '@/types/domain'

/**
 * Die Einordnung aller Tests an einer Stelle.
 *
 * DER FEHLER, DEN DAS BEHEBT
 *
 * Protokoll, Kennzahlen, Achsenzuordnung und Anzeigetexte standen in einem
 * Objekt — vierzehn Belange in einer Struktur. Die folgenreichste Angabe
 * darin ist `dimensionMetrics`: sie entscheidet, auf welche Achse ein Test
 * einzahlt und aus welcher Kennzahl der Achsenwert entsteht. Sie stand
 * zwischen Anleitungstexten und Ausrüstungslisten, wo sie niemand als
 * Ganzes prüfen konnte.
 *
 * Die Einordnung ist zugleich die Schicht, die sich am häufigsten ändert:
 * eine neue Referenzstudie, eine überdachte Achsenzuordnung. Sie steht
 * deshalb hier, als eine Tabelle, die sich am Stück lesen und im Ganzen
 * beurteilen lässt — ohne die Protokolltexte anzufassen.
 *
 * Die beiden anderen Schichten bleiben, wo sie hingehören: das Protokoll
 * samt Feldern in den Katalogdateien, die Kennzahlen als `derive` neben den
 * Feldern, aus denen sie entstehen.
 *
 * `tests/classification.spec.ts` verlangt: jeder Test im Katalog hat genau
 * einen Eintrag, kein Eintrag steht ohne Test, und jede hier genannte
 * Kennzahl wird von ihrem Test auch tatsächlich gebildet.
 */

export interface TestClassification {
  category: TestCategory
  dimension: PerformanceDimension
  /** Achse -> Kennzahl, aus der der Achsenwert gebildet wird. */
  dimensionMetrics: Partial<Record<PerformanceDimension, string>>
  direction: ScoringDirection
}

export const TEST_CLASSIFICATION: Record<string, TestClassification> = {
  cooper_12min: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'vo2max_ml_kg_min' },
    direction: 'higher_is_better',
  },
  beep_test_20m: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'vo2max_ml_kg_min' },
    direction: 'higher_is_better',
  },
  row_2000m: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  back_squat_1rm: {
    category: 'max_strength',
    dimension: 'max_strength',
    dimensionMetrics: { max_strength: 'one_rm_kg', relative_strength: 'relative_strength_bw' },
    direction: 'higher_is_better',
  },
  deadlift_1rm: {
    category: 'max_strength',
    dimension: 'max_strength',
    dimensionMetrics: { max_strength: 'one_rm_kg', relative_strength: 'relative_strength_bw' },
    direction: 'higher_is_better',
  },
  bench_press_1rm: {
    category: 'max_strength',
    dimension: 'max_strength',
    dimensionMetrics: { max_strength: 'one_rm_kg', relative_strength: 'relative_strength_bw' },
    direction: 'higher_is_better',
  },
  clean_and_jerk_1rm: {
    category: 'max_strength',
    dimension: 'max_strength',
    dimensionMetrics: {
      max_strength: 'one_rm_kg',
      relative_strength: 'relative_strength_bw',
      power: 'relative_strength_bw',
    },
    direction: 'higher_is_better',
  },
  snatch_1rm: {
    category: 'max_strength',
    dimension: 'max_strength',
    dimensionMetrics: {
      max_strength: 'one_rm_kg',
      relative_strength: 'relative_strength_bw',
      power: 'relative_strength_bw',
    },
    direction: 'higher_is_better',
  },
  bear_complex: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'loadKg', relative_strength: 'relative_strength_bw' },
    direction: 'higher_is_better',
  },
  cindy_20min_amrap: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'total_reps' },
    direction: 'higher_is_better',
  },
  assault_bike_10min_cal: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'calories', endurance: 'calories' },
    direction: 'higher_is_better',
  },
  illinois_agility: {
    category: 'agility',
    dimension: 'agility',
    dimensionMetrics: { agility: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  standing_broad_jump: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'distanceM' },
    direction: 'higher_is_better',
  },
  sprint_10m: {
    category: 'speed',
    dimension: 'power',
    dimensionMetrics: { power: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  sprint_20m: {
    category: 'speed',
    dimension: 'power',
    dimensionMetrics: { power: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  sprint_30m: {
    category: 'speed',
    dimension: 'power',
    dimensionMetrics: { power: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  sprint_40yd: {
    category: 'speed',
    dimension: 'power',
    dimensionMetrics: { power: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  shuttle_5_10_5: {
    category: 'agility',
    dimension: 'agility',
    dimensionMetrics: { agility: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  t_test_agility: {
    category: 'agility',
    dimension: 'agility',
    dimensionMetrics: { agility: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  countermovement_jump: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'jumpHeightCm' },
    direction: 'higher_is_better',
  },
  squat_jump: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'jumpHeightCm' },
    direction: 'higher_is_better',
  },
  vertical_jump_reach: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'jumpHeightCm' },
    direction: 'higher_is_better',
  },
  repeated_jump_15s: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'avg_jump_height_cm', strength_endurance: 'jumpCount' },
    direction: 'higher_is_better',
  },
  overhead_press_1rm: {
    category: 'max_strength',
    dimension: 'max_strength',
    dimensionMetrics: { max_strength: 'one_rm_kg', relative_strength: 'relative_strength_bw' },
    direction: 'higher_is_better',
  },
  clean_1rm: {
    category: 'max_strength',
    dimension: 'max_strength',
    dimensionMetrics: {
      max_strength: 'one_rm_kg',
      relative_strength: 'relative_strength_bw',
      power: 'relative_strength_bw',
    },
    direction: 'higher_is_better',
  },
  pull_up_max_reps: {
    category: 'strength_endurance',
    dimension: 'relative_strength',
    dimensionMetrics: { relative_strength: 'reps', strength_endurance: 'reps' },
    direction: 'higher_is_better',
  },
  weighted_pull_up_1rm: {
    category: 'max_strength',
    dimension: 'relative_strength',
    dimensionMetrics: { relative_strength: 'total_load_bw', max_strength: 'total_load_kg' },
    direction: 'higher_is_better',
  },
  run_1_5_mile: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  run_5k: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  fran: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  grace: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  murph: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  special_judo_fitness_test: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'sjft_index', power: 'totalThrows' },
    direction: 'lower_is_better',
  },
  grip_strength: {
    category: 'max_strength',
    dimension: 'relative_strength',
    dimensionMetrics: { relative_strength: 'grip_relative', max_strength: 'gripKg' },
    direction: 'higher_is_better',
  },
  grip_hang_time: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: {
      strength_endurance: 'durationSeconds',
      relative_strength: 'durationSeconds',
    },
    direction: 'higher_is_better',
  },
  repeated_throws_30s: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'reps', power: 'reps' },
    direction: 'higher_is_better',
  },
  straight_punches_30s: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    // Nur Ausdauer: Die Zahl der Schläge sagt nichts über ihre Kraft.
    dimensionMetrics: { strength_endurance: 'reps' },
    direction: 'higher_is_better',
  },
  punch_test_60s: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'reps', power: 'reps' },
    direction: 'higher_is_better',
  },
  kick_test_60s: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'reps', power: 'reps' },
    direction: 'higher_is_better',
  },
  plank_hold: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds' },
    direction: 'higher_is_better',
  },
  farmers_carry: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds', relative_strength: 'load_relative' },
    direction: 'lower_is_better',
  },
  sled_push: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds', relative_strength: 'load_relative' },
    direction: 'lower_is_better',
  },
  sled_drag: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds', relative_strength: 'load_relative' },
    direction: 'lower_is_better',
  },
  stair_climb: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds', relative_strength: 'load_relative' },
    direction: 'lower_is_better',
  },
  loaded_march: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds', relative_strength: 'load_relative' },
    direction: 'lower_is_better',
  },
  wall_balls_75: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  burpee_broad_jump_80m: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds', power: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  row_1000m: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds', endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  run_10k: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  threshold_run_30min: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'distanceM' },
    direction: 'higher_is_better',
  },
  ftp_20min: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'ftp_watt' },
    direction: 'higher_is_better',
  },
  ramp_test_bike: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'peakPowerW' },
    direction: 'higher_is_better',
  },
  peak_power_5s: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'peakPowerW', max_strength: 'peakPowerW' },
    direction: 'higher_is_better',
  },
  wingate_30s: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'avgPowerW', strength_endurance: 'fatigue_index_percent' },
    direction: 'higher_is_better',
  },
  lactate_step_test: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'thresholdSpeed' },
    direction: 'higher_is_better',
  },
  swim_100m: {
    category: 'endurance',
    dimension: 'power',
    dimensionMetrics: { power: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  swim_400m: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  swim_incremental: {
    category: 'endurance',
    dimension: 'endurance',
    // Die Zuglänge trägt keine Achse: Ohne festes Tempo ist länger nicht besser.
    dimensionMetrics: { endurance: 'thresholdPaceS100' },
    direction: 'lower_is_better',
  },
  hyrox_simulation: {
    category: 'endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'total_time_s', endurance: 'run_total_s' },
    direction: 'lower_is_better',
  },
  combat_rounds: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'total_actions' },
    direction: 'higher_is_better',
  },
  brick_bike_run: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds', strength_endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  special_wrestling_fitness_test: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'swft_index', power: 'totalThrows' },
    direction: 'lower_is_better',
  },
  uchi_komi_fitness_test: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'reps', power: 'repsFirst30' },
    direction: 'higher_is_better',
  },
  jjapt: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'reps' },
    direction: 'higher_is_better',
  },
  punch_test_180s: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'reps' },
    direction: 'higher_is_better',
  },
  grappling_circuit_5min: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'rounds' },
    direction: 'higher_is_better',
  },
  fatigue_circuit_4x30s: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'reps' },
    direction: 'higher_is_better',
  },
  rope_climb: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'reps', max_strength: 'reps' },
    direction: 'higher_is_better',
  },
  rope_skipping_3min: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'reps', power: 'reps' },
    direction: 'higher_is_better',
  },
  ski_erg_1000m: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds', strength_endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  crawl_30m: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  obstacle_course_sim: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds', endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  uphill_run_test: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds', strength_endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  downhill_run_test: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds', power: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  hr_drift_test: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'hr_drift_percent' },
    direction: 'lower_is_better',
  },
  submax_efficiency_bike: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'efficiency_w_per_bpm' },
    direction: 'higher_is_better',
  },
  repeated_sprint_bike: {
    category: 'conditioning',
    dimension: 'power',
    dimensionMetrics: { power: 'peakPowerW', strength_endurance: 'fatigue_index_percent' },
    direction: 'higher_is_better',
  },
  swim_100m_backstroke: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  swim_100m_breaststroke: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  swim_100m_butterfly: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  // --- Aus der erweiterten Quelltabelle ------------------------------------
  swim_css_test: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'css_pace_s_100m' },
    direction: 'lower_is_better',
  },
  gi_grip_hang: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds' },
    direction: 'higher_is_better',
  },
  hand_release_push_up: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'reps' },
    direction: 'higher_is_better',
  },
  // Der Sprint-Drag-Carry belastet Kraft und Ausdauer im selben Durchgang;
  // als Achse trägt er die Kraftausdauer — die Zeit steht und fällt mit dem
  // Schlittenabschnitt, nicht mit den beiden Sprints.
  sprint_drag_carry: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  run_2_mile: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },

  // --- Testbibliothek, Protokoll 1.0 (Welle 1) -------------------------------
  judogi_chin_up_reps: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'reps' },
    direction: 'higher_is_better',
  },
  judogi_chin_up_hold: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds' },
    direction: 'higher_is_better',
  },
  chin_up_max_reps: {
    category: 'strength_endurance',
    dimension: 'relative_strength',
    dimensionMetrics: { relative_strength: 'reps', strength_endurance: 'reps' },
    direction: 'higher_is_better',
  },
  mcgill_flexor_endurance: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds' },
    direction: 'higher_is_better',
  },
  side_plank_endurance: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds' },
    direction: 'higher_is_better',
  },
  trunk_extension_endurance: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds' },
    direction: 'higher_is_better',
  },
  reactive_agility_test: {
    category: 'agility',
    dimension: 'agility',
    dimensionMetrics: { agility: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  trunk_peak_torque: {
    category: 'max_strength',
    dimension: 'max_strength',
    dimensionMetrics: { max_strength: 'peakTorqueNm' },
    direction: 'higher_is_better',
  },
  peak_punch_force: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'peakForceN' },
    direction: 'higher_is_better',
  },
  powerkube_punch_power: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'punchPowerWkg' },
    direction: 'higher_is_better',
  },
  vo2max_ergospirometry: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'vo2max_ml_kg_min' },
    direction: 'higher_is_better',
  },
  ksat_karate: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds' },
    direction: 'higher_is_better',
  },
  force_velocity_jump_profile: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'pmaxWkg' },
    direction: 'higher_is_better',
  },
  taikt_kick_test: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'totalKicks' },
    direction: 'higher_is_better',
  },
  taaa_test: {
    category: 'conditioning',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'taaa_kicks_mean' },
    direction: 'higher_is_better',
  },
  fencing_endurance_test: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds' },
    direction: 'higher_is_better',
  },
  shuttle_5x5m: {
    category: 'agility',
    dimension: 'agility',
    dimensionMetrics: { agility: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  lunge_time: {
    category: 'speed',
    dimension: 'power',
    dimensionMetrics: { power: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  pencak_silat_agility: {
    category: 'agility',
    dimension: 'agility',
    dimensionMetrics: { agility: 'durationSeconds' },
    direction: 'lower_is_better',
  },

  // --- Testbibliothek, Protokoll 1.0 (Welle 2 (Laufen, Rad, Schwimmen, Triathlon, Rudern)) -------------------------------
  marathon_finish_time: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  critical_power_test: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'criticalPowerW' },
    direction: 'higher_is_better',
  },
  fv_profile_ergometer: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'pmaxW' },
    direction: 'higher_is_better',
  },
  swim_50m: {
    category: 'endurance',
    dimension: 'power',
    dimensionMetrics: { power: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  tethered_swim_30s: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'peakForceN' },
    direction: 'higher_is_better',
  },
  triathlon_sprint_time: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  triathlon_olympic_time: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  whole_body_isometric_force: {
    category: 'max_strength',
    dimension: 'max_strength',
    dimensionMetrics: { max_strength: 'peakForceN' },
    direction: 'higher_is_better',
  },
  single_leg_hop: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'hopDistanceCm' },
    direction: 'higher_is_better',
  },
  row_500m: {
    category: 'endurance',
    dimension: 'power',
    dimensionMetrics: { power: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  row_30s_power: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'peakPowerW', strength_endurance: 'fatigue_index_percent' },
    direction: 'higher_is_better',
  },
  run_1000m: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },

  // --- Testbibliothek, Protokoll 1.0 (Welle 2 (Laufen, Rad, Schwimmen, Triathlon, Rudern)) -------------------------------
  yo_yo_ir1: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'totalDistanceM' },
    direction: 'higher_is_better',
  },
  repeated_sprint_ability: {
    category: 'speed',
    dimension: 'power',
    dimensionMetrics: { power: 'meanSprintTimeS' },
    direction: 'lower_is_better',
  },
  approach_vertical_jump: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'jumpHeightCm' },
    direction: 'higher_is_better',
  },
  ckcuest: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'touches' },
    direction: 'higher_is_better',
  },
  modified_push_up_test: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'reps' },
    direction: 'higher_is_better',
  },
  eccentric_adductor_strength: {
    category: 'max_strength',
    dimension: 'max_strength',
    dimensionMetrics: { max_strength: 'peakForceN' },
    direction: 'higher_is_better',
  },
  isometric_adduction_single_leg: {
    category: 'max_strength',
    dimension: 'max_strength',
    dimensionMetrics: { max_strength: 'peakForceN' },
    direction: 'higher_is_better',
  },

  // --- Testbibliothek, Protokoll 1.0 (Welle 2 (Laufen, Rad, Schwimmen, Triathlon, Rudern)) -------------------------------
  isometric_mid_thigh_pull: {
    category: 'max_strength',
    dimension: 'max_strength',
    dimensionMetrics: { max_strength: 'peakForceN' },
    direction: 'higher_is_better',
  },
  multiple_jump_test: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'meanJumpHeightCm' },
    direction: 'higher_is_better',
  },
  deadlift_3rm_aft: {
    category: 'max_strength',
    dimension: 'max_strength',
    dimensionMetrics: { max_strength: 'load3RmKg' },
    direction: 'higher_is_better',
  },
  // Retests der Programmbibliothek (Programm-Seed v4).
  strength_5rm: { category: 'max_strength', dimension: 'max_strength', dimensionMetrics: { max_strength: 'total5RmKg' }, direction: 'higher_is_better' },
  strength_3rm: { category: 'max_strength', dimension: 'max_strength', dimensionMetrics: { max_strength: 'total3RmKg' }, direction: 'higher_is_better' },
  strength_10rm: { category: 'max_strength', dimension: 'max_strength', dimensionMetrics: { max_strength: 'total10RmKg' }, direction: 'higher_is_better' },
  hyrox_half_sim: { category: 'endurance', dimension: 'endurance', dimensionMetrics: { endurance: 'durationSeconds' }, direction: 'lower_is_better' },
  gpp_circuit: { category: 'endurance', dimension: 'endurance', dimensionMetrics: { endurance: 'durationSeconds' }, direction: 'lower_is_better' },
  hr_recovery_60s: { category: 'endurance', dimension: 'endurance', dimensionMetrics: { endurance: 'hrDropBpm' }, direction: 'higher_is_better' },
  opener_simulation: { category: 'max_strength', dimension: 'max_strength', dimensionMetrics: { max_strength: 'successfulAttempts' }, direction: 'higher_is_better' },
  // --- Mastertabelle v2, Feldtests (testCatalogFieldV2.ts) ---------------
  critical_speed_run: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'critical_speed_m_s' },
    direction: 'higher_is_better',
  },
  run_3min_all_out: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'critical_speed_m_s' },
    direction: 'higher_is_better',
  },
  run_5min_mas: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'mas_kmh' },
    direction: 'higher_is_better',
  },
  bronco_shuttle_1200m: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  ift_30_15: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'vIftKmh' },
    direction: 'higher_is_better',
  },
  vt1_talk_test: {
    category: 'endurance',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'thresholdSpeed' },
    direction: 'higher_is_better',
  },
  ruffier_dickson_test: {
    category: 'conditioning',
    dimension: 'endurance',
    dimensionMetrics: { endurance: 'dickson_index' },
    direction: 'lower_is_better',
  },
  margaria_kalamen_stair: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'stair_power_w_per_kg' },
    direction: 'higher_is_better',
  },
  flying_sprint_20m: {
    category: 'speed',
    dimension: 'power',
    dimensionMetrics: { power: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  drop_jump_rsi: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'rsi_m_s' },
    direction: 'higher_is_better',
  },
  five_bound_test: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'distanceM' },
    direction: 'higher_is_better',
  },
  bosco_jump_60s: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'bosco_power_w_per_kg' },
    direction: 'higher_is_better',
  },
  seated_med_ball_throw: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'distanceM' },
    direction: 'higher_is_better',
  },
  plyo_push_up_10s: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'reps' },
    direction: 'higher_is_better',
  },
  wall_sit_hold: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds' },
    direction: 'higher_is_better',
  },
  pistol_squat_test: {
    category: 'max_strength',
    dimension: 'relative_strength',
    dimensionMetrics: { relative_strength: 'reps' },
    direction: 'higher_is_better',
  },
  dips_max_reps: {
    category: 'strength_endurance',
    dimension: 'relative_strength',
    dimensionMetrics: { relative_strength: 'reps', strength_endurance: 'reps' },
    direction: 'higher_is_better',
  },
  inverted_row_max_reps: {
    category: 'strength_endurance',
    dimension: 'relative_strength',
    dimensionMetrics: { relative_strength: 'reps', strength_endurance: 'reps' },
    direction: 'higher_is_better',
  },
  copenhagen_adductor_hold: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds' },
    direction: 'higher_is_better',
  },
  single_leg_hamstring_bridge: {
    category: 'strength_endurance',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'reps' },
    direction: 'higher_is_better',
  },
  fv_profile_jump: {
    category: 'power',
    dimension: 'power',
    dimensionMetrics: { power: 'pmax_w_per_kg_fv' },
    direction: 'higher_is_better',
  },
  sandbag_lunges_100m: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  burpee_test_3min: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'reps' },
    direction: 'higher_is_better',
  },
  sprawl_test_60s: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'reps' },
    direction: 'higher_is_better',
  },
  casualty_drag_20m: {
    category: 'conditioning',
    dimension: 'strength_endurance',
    dimensionMetrics: { strength_endurance: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  shuttle_4x10m: {
    category: 'agility',
    dimension: 'agility',
    dimensionMetrics: { agility: 'durationSeconds' },
    direction: 'lower_is_better',
  },
  agility_505: {
    category: 'agility',
    dimension: 'agility',
    dimensionMetrics: { agility: 'slowerSideTimeS' },
    direction: 'lower_is_better',
  },
  /*
   * Reaktionszeit am Bildschirm: BEWUSST OHNE ACHSE (`NO_AXIS_TESTS`). Die
   * Millisekunden hängen am Gerät; auf einer Achse gingen sie in Perzentil,
   * Radar und Bestwert ein — auch über Gerätewechsel hinweg. `dimension` ist
   * nur die Überschrift im Katalog.
   */
  reaction_simple_tap: { category: 'speed', dimension: 'agility', dimensionMetrics: {}, direction: 'lower_is_better' },
  reaction_choice_tap: { category: 'speed', dimension: 'agility', dimensionMetrics: {}, direction: 'lower_is_better' },
}

/**
 * Tests, die absichtlich auf keine Profilachse einzahlen. Jeder Eintrag
 * braucht einen Grund; `tests/classification.spec.ts` lässt nur diese aus.
 */
export const NO_AXIS_TESTS: Record<string, string> = {
  reaction_simple_tap: 'gerätegebunden, keine Normen: Vergleich nur mit eigenen Messungen auf demselben Gerät',
  reaction_choice_tap: 'gerätegebunden, keine Normen: Vergleich nur mit eigenen Messungen auf demselben Gerät',
}
