/**
 * Zeitbedarf und Zielgruppe je Test, gelesen aus der eigenen Anleitung
 * (`instructions` und Vorschrift). Jede Zahl steht dort; der Fundort je
 * Angabe steht in `docs/forschung/testvorbereitung.json`, und
 * `tests/testvorbereitung.spec.ts` vergleicht beide.
 *
 * Wo die Anleitung nichts hergibt, fehlt der Test hier. Nichts ergänzen, was
 * nur üblich ist: dann gehört es zuerst in die Anleitung.
 */

/** Sekunden, fest oder von–bis. `0` als Untergrenze heisst «bis zu». */
export type Seconds = number | readonly [number, number]

/** Was die Person selbst bestimmt. */
export type OwnTime = 'distance' | 'workout' | 'hold' | 'holdSides' | 'reps' | 'repsSides' | 'stages' | 'stageRow' | 'rounds'
/** Was dazukommt, ohne dass die Anleitung eine Zeit nennt. */
export type ExtraTime = 'warmup' | 'tries' | 'rest' | 'load'

export interface TestTime {
  warmup?: Seconds
  /** Ruhe oder lockere Bewegung unmittelbar vor dem Start. */
  ease?: Seconds
  /** Belastung selbst; bei Tests mit Uhr samt der eingebauten Pausen. */
  test?: Seconds
  /** Summe der Pausen zwischen Versuchen oder Serien. */
  pause?: Seconds
  /** Nachmessung, zum Beispiel der Puls nach einer Minute. */
  after?: Seconds
  /** Die Anleitung nennt eine Mindestzeit. */
  atLeast?: true
  own?: OwnTime
  extra?: readonly ExtraTime[]
}

export interface TestFit {
  /** Disziplinen, für die der Test laut eigener Beschreibung gebaut ist. */
  sports?: readonly string[]
  only?: 'experienced' | 'teamSport'
  notWhen?: 'raceWeek' | 'otherMax' | 'otherEndurance' | 'hardOrHot'
}

const TIMES: readonly (readonly [TestTime, string])[] = [
  [{ warmup: 600, ease: 300, test: 720 }, 'cooper_12min'],
  [{ warmup: 600, own: 'stages' }, 'beep_test_20m'],
  [{ warmup: 600, own: 'distance' }, 'row_2000m row_1000m ski_erg_1000m'],
  [{ warmup: 600, pause: [360, 1200], extra: ['tries'] }, 'back_squat_1rm deadlift_1rm bench_press_1rm'],
  [{ warmup: 600, pause: [0, 1500], extra: ['tries'] }, 'clean_and_jerk_1rm snatch_1rm'],
  [{ warmup: 600, pause: [720, 1200], extra: ['tries'] }, 'bear_complex'],
  [{ warmup: 600, test: 1200 }, 'cindy_20min_amrap'],
  [{ warmup: [600, 900], test: 600 }, 'assault_bike_10min_cal'],
  [{ warmup: 600, pause: 180, extra: ['tries'] }, 'illinois_agility'],
  [{ warmup: 600, pause: 120, extra: ['tries'] }, 'standing_broad_jump'],
  [{ warmup: 900, pause: [360, 600], extra: ['tries'] }, 'sprint_10m sprint_20m sprint_30m sprint_40yd'],
  [{ pause: [180, 360], extra: ['warmup', 'tries'] }, 'shuttle_5_10_5 t_test_agility'],
  [{ pause: 60, extra: ['warmup', 'tries'] }, 'countermovement_jump squat_jump vertical_jump_reach'],
  [{ ease: 300, test: 15, extra: ['warmup'] }, 'repeated_jump_15s'],
  [{ pause: [360, 1200], extra: ['warmup', 'tries'] }, 'overhead_press_1rm weighted_pull_up_1rm'],
  [{ pause: [0, 1500], extra: ['warmup', 'tries'] }, 'clean_1rm'],
  [{ own: 'reps', extra: ['warmup'] }, 'pull_up_max_reps dips_max_reps inverted_row_max_reps'],
  [{ warmup: [600, 900], own: 'distance' }, 'run_1_5_mile run_5k run_10k run_2_mile'],
  [{ own: 'workout', extra: ['warmup'] }, 'fran grace murph stair_climb brick_bike_run obstacle_course_sim hyrox_half_sim gpp_circuit'],
  [{ test: 95, after: 60 }, 'special_judo_fitness_test'],
  [{ test: [9, 30], pause: [60, 300], extra: ['warmup'] }, 'grip_strength'],
  [{ own: 'hold', extra: ['warmup'] }, 'grip_hang_time plank_hold gi_grip_hang wall_sit_hold'],
  [{ ease: 300, test: 30, extra: ['warmup'] }, 'repeated_throws_30s'],
  [{ test: 30, extra: ['warmup'] }, 'straight_punches_30s tethered_swim_30s row_30s_power'],
  [{ ease: 300, test: 60, extra: ['warmup'] }, 'punch_test_60s kick_test_60s bosco_jump_60s'],
  [{ own: 'distance', extra: ['warmup'] }, 'farmers_carry sled_drag loaded_march burpee_broad_jump_80m swim_400m crawl_30m uphill_run_test downhill_run_test swim_100m_backstroke swim_100m_breaststroke swim_100m_butterfly row_500m bronco_shuttle_1200m sandbag_lunges_100m casualty_drag_20m'],
  [{ own: 'distance' }, 'sled_push swim_100m marathon_finish_time swim_50m triathlon_sprint_time triathlon_olympic_time run_1000m'],
  [{ own: 'workout' }, 'wall_balls_75 hyrox_simulation sprint_drag_carry'],
  [{ ease: 300, test: 1800, extra: ['warmup'] }, 'threshold_run_30min'],
  [{ warmup: 1200, test: 1200, extra: ['rest'] }, 'ftp_20min'],
  [{ own: 'stages', extra: ['warmup'] }, 'ramp_test_bike swim_incremental ift_30_15'],
  [{ warmup: [300, 600], test: 30 }, 'wingate_30s'],
  [{ own: 'stageRow', extra: ['warmup'] }, 'lactate_step_test vt1_talk_test'],
  [{ own: 'rounds', extra: ['warmup'] }, 'combat_rounds'],
  [{ test: 130, after: 60 }, 'special_wrestling_fitness_test'],
  [{ ease: 300, test: 120, extra: ['warmup'] }, 'uchi_komi_fitness_test'],
  [{ ease: 300, test: 180, extra: ['warmup'], after: 60 }, 'jjapt'],
  [{ test: 180, after: [0, 60] }, 'punch_test_180s'],
  [{ test: 300, extra: ['warmup'] }, 'grappling_circuit_5min rope_climb'],
  [{ test: 120, pause: 90, extra: ['warmup'] }, 'fatigue_circuit_4x30s'],
  [{ ease: 300, test: 180, extra: ['warmup'] }, 'rope_skipping_3min run_3min_all_out'],
  [{ test: 3600, atLeast: true }, 'hr_drift_test'],
  [{ warmup: 900, test: 600 }, 'submax_efficiency_bike'],
  [{ test: 60, pause: 150, extra: ['warmup'] }, 'repeated_sprint_bike'],
  [{ pause: 600, own: 'distance', extra: ['warmup'] }, 'swim_css_test'],
  [{ test: 120 }, 'hand_release_push_up'],
  [{ own: 'reps' }, 'judogi_chin_up_reps chin_up_max_reps'],
  [{ own: 'hold' }, 'judogi_chin_up_hold mcgill_flexor_endurance trunk_extension_endurance'],
  [{ own: 'holdSides' }, 'side_plank_endurance'],
  [{ own: 'stages' }, 'vo2max_ergospirometry ksat_karate fencing_endurance_test yo_yo_ir1'],
  [{ test: 120, pause: 50, extra: ['warmup'] }, 'taaa_test'],
  [{ test: 1320, extra: ['rest'] }, 'critical_power_test'],
  [{ pause: 100, extra: ['warmup', 'tries'] }, 'repeated_sprint_ability'],
  [{ test: 60, extra: ['load'] }, 'hr_recovery_60s'],
  [{ test: [240, 2700], pause: [1800, 3600], extra: ['warmup'] }, 'critical_speed_run'],
  [{ ease: 300, test: 300, extra: ['warmup'] }, 'run_5min_mas'],
  [{ ease: 300, test: 45, after: 60 }, 'ruffier_dickson_test'],
  [{ ease: 300, test: 10, extra: ['warmup'] }, 'plyo_push_up_10s'],
  [{ own: 'repsSides', extra: ['warmup'] }, 'pistol_squat_test single_leg_hamstring_bridge'],
  [{ own: 'holdSides', extra: ['warmup'] }, 'copenhagen_adductor_hold'],
  [{ test: 180, extra: ['warmup'] }, 'burpee_test_3min'],
  [{ test: 60, extra: ['warmup'] }, 'sprawl_test_60s'],
  [{ pause: [180, 270], extra: ['warmup', 'tries'] }, 'agility_505'],
  [{ test: [28, 84] }, 'reaction_simple_tap'],
  [{ test: [48, 144] }, 'reaction_choice_tap'],
]

export const TEST_TIMES: ReadonlyMap<string, TestTime> = new Map(
  TIMES.flatMap(([time, slugs]) => slugs.split(' ').map((slug) => [slug, time] as const)),
)

export const TEST_FIT: Readonly<Record<string, TestFit>> = {
  run_5k: { notWhen: 'otherEndurance' },
  special_judo_fitness_test: { sports: ['judo'] },
  sled_push: { sports: ['hyrox'] },
  run_10k: { notWhen: 'otherEndurance' },
  wingate_30s: { notWhen: 'otherMax' },
  hyrox_simulation: { sports: ['hyrox'] },
  special_wrestling_fitness_test: { sports: ['wrestling'] },
  jjapt: { sports: ['bjj'] },
  punch_test_180s: { sports: ['boxing'] },
  downhill_run_test: { notWhen: 'raceWeek' },
  submax_efficiency_bike: { notWhen: 'hardOrHot' },
  judogi_chin_up_reps: { sports: ['judo'] },
  judogi_chin_up_hold: { sports: ['judo'] },
  peak_punch_force: { sports: ['boxing'] },
  ksat_karate: { sports: ['karate'] },
  taikt_kick_test: { sports: ['taekwondo'] },
  taaa_test: { sports: ['taekwondo'] },
  fencing_endurance_test: { sports: ['fencing'] },
  lunge_time: { sports: ['fencing'] },
  pencak_silat_agility: { sports: ['pencak_silat'] },
  strength_3rm: { only: 'experienced' },
  hyrox_half_sim: { sports: ['hyrox'] },
  bronco_shuttle_1200m: { only: 'teamSport' },
  sandbag_lunges_100m: { sports: ['hyrox'] },
  casualty_drag_20m: { sports: ['firefighter', 'police', 'military'] },
}
