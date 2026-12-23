import { exerciseCutoutUrl, NEUTRAL_IMAGE } from '@/data/exerciseImages'

/**
 * Bild je Test und je Beobachtungswert (Testbibliothek, Protokoll 1.0).
 *
 * Der Wert ist die Nummer des Eintrags im Dokument; die Datei heißt
 * `public/testbilder/T<Nr>.webp` (dreistellig). Die Bilder sind aus den
 * Vorlagen (1536×1024 JPG) auf 1024 px Breite umgewandelt, das eingebrannte
 * englische Label-Band ist abgeschnitten — im Bild steht kein Text, sodass
 * es in jeder Sprache gilt. Bei doppelten Einträgen im Dokument gilt die
 * niedrigere Nummer.
 *
 * Die Bilder werden erst beim Öffnen des Tests geladen und liegen nicht im
 * Vorab-Zwischenspeicher der App (siehe `vite.config.ts`).
 */
export const TEST_IMAGE_NUMBER: Record<string, number> = {
  grip_strength: 4,
  countermovement_jump: 10,
  squat_jump: 31,
  sprint_10m: 32,
  sprint_30m: 45,
  standing_broad_jump: 47,
  special_judo_fitness_test: 1,
  special_wrestling_fitness_test: 9,
  punch_test_180s: 20,
  // Dieselbe Szene: Boxer am Sandsack.
  straight_punches_30s: 20,
  judogi_chin_up_reps: 2,
  judogi_chin_up_hold: 3,
  // Dieselbe Haltung: Anzug über der Stange, Ellenbogen gebeugt, Füsse frei.
  gi_grip_hang: 3,
  chin_up_max_reps: 30,
  mcgill_flexor_endurance: 13,
  side_plank_endurance: 14,
  trunk_extension_endurance: 15,
  reactive_agility_test: 6,
  trunk_peak_torque: 16,
  peak_punch_force: 18,
  powerkube_punch_power: 19,
  vo2max_ergospirometry: 28,
  ksat_karate: 33,
  force_velocity_jump_profile: 34,
  taikt_kick_test: 35,
  taaa_test: 36,
  fencing_endurance_test: 40,
  shuttle_5x5m: 41,
  lunge_time: 42,
  pencak_silat_agility: 44,
  y_balance_composite: 7,
  mip_cm_h2o: 11,
  mep_cm_h2o: 12,
  stork_balance_s: 8,
  flamingo_falls: 17,
  sit_and_reach_cm: 46,
  jps_knee_deg: 37,
  stability_index: 38,
  reaction_time_ms: 5,
  fitrosword_response_ms: 43,
  punch_peak_g: 21,
  cooper_12min: 48,
  sprint_20m: 50,
  run_10k: 52,
  ftp_20min: 55,
  wingate_30s: 59,
  row_2000m: 107,
  ramp_test_bike: 57,
  swim_css_test: 61,
  swim_incremental: 62,
  swim_100m: 64,
  marathon_finish_time: 53,
  critical_power_test: 56,
  fv_profile_ergometer: 60,
  swim_50m: 63,
  tethered_swim_30s: 68,
  triathlon_sprint_time: 69,
  triathlon_olympic_time: 70,
  whole_body_isometric_force: 72,
  single_leg_hop: 74,
  row_500m: 106,
  row_30s_power: 108,
  run_1000m: 109,
  stroke_rate_spm: 65,
  stroke_length_m: 66,
  index_of_coordination_pct: 67,
  shoulder_er_ir_ratio: 130,
  shoulder_rom_deg: 131,
  body_mass_change_pct: 71,
  sebt_composite_pct: 73,
  ankle_dorsiflexion_deg: 133,
  vertical_jump_reach: 88,
  illinois_agility: 89,
  sprint_40yd: 91,
  t_test_agility: 92,
  yo_yo_ir1: 76,
  repeated_sprint_ability: 78,
  approach_vertical_jump: 82,
  ckcuest: 86,
  modified_push_up_test: 129,
  eccentric_adductor_strength: 77,
  isometric_adduction_single_leg: 126,
  uq_y_balance_pct: 85,
  shoulder_jps_deg: 127,
  lateral_scapular_slide_cm: 128,
  gps_match_distance_km: 79,
  hsr_distance_m: 80,
  shot_accuracy_football_pct: 81,
  throw_accuracy_handball_pct: 84,
  back_squat_1rm: 93,
  bench_press_1rm: 94,
  deadlift_1rm: 95,
  beep_test_20m: 99,
  hyrox_simulation: 112,
  sled_push: 113,
  wall_balls_75: 114,
  hand_release_push_up: 116,
  sprint_drag_carry: 117,
  plank_hold: 118,
  run_2_mile: 119,
  isometric_mid_thigh_pull: 96,
  multiple_jump_test: 101,
  deadlift_3rm_aft: 115,
  fms_total: 100,
  hrv_rmssd_ms: 103,
  dxa_fat_mass_percent: 104,
  bia_fat_mass_percent: 105,
  doms: 121,
  wbgt_c: 122,
  smo2_percent: 123,
  rmr_kcal_day: 125,
  // Retests der Programmbibliothek: kein eigenes Motiv, sie zeigen das Bild des nächstverwandten Tests.
  strength_5rm: 93,
  strength_10rm: 93,
  strength_3rm: 95,
  opener_simulation: 94,
  hyrox_half_sim: 112,
  gpp_circuit: 114,
  hr_recovery_60s: 103,
  // Feldtests aus der Mastertabelle v2: vorerst das Bild des nächstverwandten
  // Tests, bis eigene Motive vorliegen.
  critical_speed_run: 48,
  run_3min_all_out: 119,
  run_5min_mas: 109,
  bronco_shuttle_1200m: 99,
  ift_30_15: 76,
  vt1_talk_test: 52,
  ruffier_dickson_test: 103,
  margaria_kalamen_stair: 91,
  flying_sprint_20m: 50,
  drop_jump_rsi: 10,
  five_bound_test: 74,
  bosco_jump_60s: 101,
  seated_med_ball_throw: 114,
  plyo_push_up_10s: 116,
  wall_sit_hold: 118,
  pistol_squat_test: 93,
  dips_max_reps: 129,
  inverted_row_max_reps: 30,
  copenhagen_adductor_hold: 126,
  single_leg_hamstring_bridge: 15,
  fv_profile_jump: 34,
  sandbag_lunges_100m: 112,
  burpee_test_3min: 116,
  sprawl_test_60s: 9,
  casualty_drag_20m: 117,
  shuttle_4x10m: 41,
  // Wende um 180° zwischen zwei Marken im Abstand von 5 m.
  agility_505: 41,
}

/**
 * Einträge ohne Dokumentnummer (Ergänzung «KYDON-Testbilder», 55 Bilder):
 * die Datei heißt `public/testbilder/S_<Schlüssel>.webp`. Gleiche
 * Aufbereitung wie oben (Beschnitt auf 1536×930, 1024 px, WebP 0,8).
 */
export const SLUG_IMAGE_KEYS: ReadonlySet<string> = new Set([
  // Reaktionstests: schematisch, vorläufig (docs/reaktionszeit.md).
  'reaction_simple_tap',
  'reaction_choice_tap',
  'assault_bike_10min_cal',
  'bear_complex',
  'brick_bike_run',
  'burpee_broad_jump_80m',
  'cindy_20min_amrap',
  'clean_1rm',
  'clean_and_jerk_1rm',
  'combat_rounds',
  'crawl_30m',
  'downhill_run_test',
  'farmers_carry',
  'fat_mass_percent',
  'fatigue_circuit_4x30s',
  'fran',
  'grace',
  'grappling_circuit_5min',
  'grip_hang_time',
  'hr_drift_test',
  'jjapt',
  'kick_test_60s',
  'lactate_step_test',
  'lean_mass_kg',
  'loaded_march',
  'murph',
  'obstacle_course_sim',
  'overhead_press_1rm',
  'peak_power_5s',
  'pull_up_max_reps',
  'punch_test_60s',
  'repeated_jump_15s',
  'repeated_sprint_bike',
  'repeated_throws_30s',
  'resting_hr_bpm',
  'rope_climb',
  'rope_skipping_3min',
  'row_1000m',
  'run_1_5_mile',
  'run_5k',
  'shuttle_5_10_5',
  'ski_erg_1000m',
  'sled_drag',
  'sleep_h',
  'snatch_1rm',
  'srpe_load_au',
  'stair_climb',
  'submax_efficiency_bike',
  'swim_100m_backstroke',
  'swim_100m_breaststroke',
  'swim_100m_butterfly',
  'swim_400m',
  'threshold_run_30min',
  'uchi_komi_fitness_test',
  'uphill_run_test',
  'weighted_pull_up_1rm',
])

export function testImageUrl(key: string): string | null {
  const n = TEST_IMAGE_NUMBER[key]
  if (n) return `/testbilder/T${String(n).padStart(3, '0')}.webp`
  return SLUG_IMAGE_KEYS.has(key) ? `/testbilder/S_${key}.webp` : null
}

/**
 * Test → Übung mit Freisteller, für Übersichten (Listen, Suche, Karten).
 * Nur eindeutige Fälle: dieselbe Bewegung mit demselben Gerät und Griff.
 * Klimmzug (Obergriff) und Chin-up (Untergriff) werden nie vermischt —
 * `chin_up_*` und die Judogi-Varianten bleiben neutral; ebenso das
 * Trap-Bar-Kreuzheben der AFT und alle Läufe, Sprünge, Ergometer.
 */
const TEST_EXERCISE: Record<string, string> = {
  pull_up_max_reps: 'pull_up',
  inverted_row_max_reps: 'EX_BW_038_INVERTED_ROW_AUSTRALIAN_PULL',
  back_squat_1rm: 'back_squat',
  bench_press_1rm: 'bench_press',
  deadlift_1rm: 'deadlift',
  overhead_press_1rm: 'overhead_press',
  plank_hold: 'plank',
  side_plank_endurance: 'EX_BW_049_SEITSTUTZ',
  burpee_test_3min: 'EX_BW_044_BURPEE',
  wall_balls_75: 'EX_COND_123_WALL_BALLS',
  sled_push: 'EX_SPD_089_SLED_PUSH_PROWLER_PUSH',
  farmers_carry: 'farmers_walk',
  plyo_push_up_10s: 'EX_PLYO_061_PLYO_LIEGESTUTZ',
  rope_skipping_3min: 'EX_PLYO_064_SEILSPRINGEN',
  shuttle_5_10_5: 'EX_SPD_090_5_10_5_SHUTTLE_RUN',
}

/** Übung, die ein Test zeigt (für Prüffälle und Übersichten), oder null. */
export function testExerciseKey(slug: string): string | null {
  return TEST_EXERCISE[slug] ?? null
}

/**
 * Tests, die das Motiv eines anderen Tests mitbenutzen (gleiche Dokumentnummer,
 * der erste Eintrag ist der Eigentümer). In Übersichten zeigen sie es nicht:
 * lieber neutral als ein Bild, das einen anderen Test zeigt.
 */
const BORROWED: ReadonlySet<string> = (() => {
  const seen = new Set<number>()
  const out = new Set<string>()
  for (const [slug, n] of Object.entries(TEST_IMAGE_NUMBER)) {
    if (seen.has(n)) out.add(slug)
    seen.add(n)
  }
  return out
})()

/**
 * Bild eines Tests für Übersichten (Marke 17B: Listen zeigen das Testbild):
 * das eigene Motiv der Testbibliothek, sonst der Freisteller der Testübung,
 * sonst das neutrale Ersatzbild. `pictureProps` wählt für kleine Plätze die
 * kleine Fassung (`public/testbilder/klein`, 200 × 160).
 */
export function testThumbImage(slug: string | null | undefined): string {
  if (!slug) return NEUTRAL_IMAGE
  const own = BORROWED.has(slug) ? null : testImageUrl(slug)
  if (own) return own
  const key = TEST_EXERCISE[slug]
  return (key && exerciseCutoutUrl(key)) || NEUTRAL_IMAGE
}
