import { EXERCISES } from '@/data/exercises'
import { LEGACY_TO_REGISTRY } from '@/data/library/legacyExerciseMap'

/**
 * Weitere Namen der Katalogübungen (`data/exercises.ts`), vor allem englische.
 *
 * Zwei Zwecke:
 *  - Import aus Strong und Hevy (`domain/workoutImport.ts`): Diese Apps
 *    schreiben ihre Übungen englisch und mit Gerät in Klammern, etwa
 *    «Bench Press (Barbell)» oder «Lat Pulldown (Cable)».
 *  - Suche: «bench press», «deadlift» oder «pull up» finden die Übung auch,
 *    wenn die App auf Deutsch läuft.
 *
 * Herkunft: übliche Bezeichnungen in Trainings-Apps, ergänzt um Namen aus
 * free-exercise-db (github.com/yuhonas/free-exercise-db, gemeinfrei/Unlicense).
 * Namen von Übungen sind keine Werke; die Liste ist hier zusammengestellt.
 *
 * Nur eindeutige Namen. Was zu mehreren Übungen passen könnte («Row», «Curl»,
 * «Press»), steht nirgends: Ein Import, der nicht sicher zuordnet, legt eine
 * freie Übung mit dem Originalnamen an, statt zu raten.
 */
export const EXERCISE_ALIASES: Record<string, string[]> = {
  back_squat: ['Squat (Barbell)', 'Barbell Squat', 'Barbell Full Squat', 'Back Squat', 'Squat', 'High Bar Squat', 'Low Bar Squat'],
  front_squat: ['Front Squat (Barbell)', 'Front Barbell Squat', 'Front Squat'],
  hack_squat: ['Hack Squat', 'Hack Squat (Machine)', 'Barbell Hack Squat'],
  leg_press: ['Leg Press', 'Leg Press (Machine)', 'Seated Leg Press'],
  bulgarian_split_squat: ['Bulgarian Split Squat', 'Bulgarian Split Squat (Dumbbell)', 'Split Squat (Dumbbell)'],
  lunge: ['Lunge (Dumbbell)', 'Dumbbell Lunges', 'Walking Lunge', 'Walking Lunge (Dumbbell)', 'Lunge', 'Lunges'],
  leg_extension: ['Leg Extension', 'Leg Extension (Machine)', 'Leg Extensions'],
  leg_curl_lying: ['Lying Leg Curl (Machine)', 'Lying Leg Curls', 'Lying Leg Curl'],
  leg_curl_seated: ['Seated Leg Curl (Machine)', 'Seated Leg Curl'],
  romanian_deadlift: ['Romanian Deadlift (Barbell)', 'Romanian Deadlift', 'RDL'],
  deadlift: ['Deadlift (Barbell)', 'Barbell Deadlift', 'Deadlift', 'Conventional Deadlift'],
  sumo_deadlift: ['Sumo Deadlift (Barbell)', 'Sumo Deadlift'],
  adductor_machine: ['Hip Adduction (Machine)', 'Adductor Machine', 'Hip Adductor'],
  box_jump: ['Box Jump', 'Box Jumps'],
  hip_thrust: ['Hip Thrust (Barbell)', 'Barbell Hip Thrust', 'Hip Thrust'],
  glute_bridge: ['Glute Bridge', 'Barbell Glute Bridge', 'Glute Bridge (Barbell)'],
  abductor_machine: ['Hip Abduction (Machine)', 'Abductor Machine', 'Hip Abductor'],
  calf_raise_standing: ['Standing Calf Raise (Machine)', 'Standing Calf Raise', 'Calf Raise (Standing)'],
  calf_raise_seated: ['Seated Calf Raise (Machine)', 'Seated Calf Raise', 'Barbell Seated Calf Raise'],
  bench_press: ['Bench Press (Barbell)', 'Barbell Bench Press', 'Barbell Bench Press - Medium Grip', 'Bench Press', 'Flat Bench Press'],
  incline_bench_press: ['Incline Bench Press (Barbell)', 'Barbell Incline Bench Press - Medium Grip', 'Incline Barbell Bench Press'],
  db_bench_press: ['Bench Press (Dumbbell)', 'Dumbbell Bench Press', 'Flat Dumbbell Press'],
  db_incline_press: ['Incline Bench Press (Dumbbell)', 'Incline Dumbbell Press', 'Incline Dumbbell Bench Press'],
  chest_press_machine: ['Chest Press (Machine)', 'Machine Chest Press', 'Machine Bench Press', 'Leverage Chest Press'],
  cable_fly: ['Cable Fly', 'Cable Crossover', 'Cable Fly Crossovers', 'Cable Chest Fly'],
  pec_deck: ['Pec Deck', 'Butterfly', 'Chest Fly (Machine)', 'Pec Deck (Machine)'],
  dip: ['Chest Dip', 'Dips - Chest Version', 'Dips', 'Dip', 'Triceps Dip'],
  push_up: ['Push Up', 'Push-Up', 'Push-Ups', 'Pushups', 'Pushup'],
  pull_up: ['Pull Up', 'Pull-Up', 'Pull-Ups', 'Pullups'],
  lat_pulldown_wide: ['Lat Pulldown (Cable)', 'Lat Pulldown', 'Wide-Grip Lat Pulldown', 'Wide Grip Lat Pulldown', 'Lat Pulldown (Machine)'],
  lat_pulldown_close: ['Close-Grip Lat Pulldown', 'Close Grip Lat Pulldown', 'Close-Grip Front Lat Pulldown', 'Lat Pulldown - Close Grip (Cable)'],
  barbell_row: ['Bent Over Row (Barbell)', 'Bent Over Barbell Row', 'Barbell Row'],
  db_row: ['Dumbbell Row', 'One-Arm Dumbbell Row', 'Single Arm Dumbbell Row', 'Bent Over One Arm Row (Dumbbell)'],
  cable_row: ['Seated Row (Cable)', 'Seated Cable Row', 'Seated Cable Rows', 'Cable Row', 'Seated Row'],
  t_bar_row: ['T Bar Row', 'T-Bar Row', 'Lying T-Bar Row'],
  chest_supported_row: ['Chest Supported Row', 'Chest Supported Incline Row (Dumbbell)'],
  cable_pullover: ['Straight Arm Pulldown', 'Straight Arm Lat Pulldown (Cable)', 'Cable Pullover'],
  hyperextension: ['Back Extension', 'Back Extension (Hyperextension)', 'Hyperextensions (Back Extensions)', 'Hyperextension'],
  face_pull: ['Face Pull', 'Face Pull (Cable)', 'Face Pulls'],
  overhead_press: ['Overhead Press (Barbell)', 'Barbell Shoulder Press', 'Overhead Press', 'Military Press', 'Strict Press', 'Standing Military Press'],
  db_shoulder_press: ['Shoulder Press (Dumbbell)', 'Dumbbell Shoulder Press', 'Seated Dumbbell Press', 'Overhead Press (Dumbbell)'],
  shoulder_press_machine: ['Shoulder Press (Machine)', 'Machine Shoulder (Military) Press', 'Machine Shoulder Press', 'Leverage Shoulder Press'],
  lateral_raise: ['Lateral Raise (Dumbbell)', 'Dumbbell Lateral Raise', 'Side Lateral Raise', 'Lateral Raise'],
  cable_lateral_raise: ['Lateral Raise (Cable)', 'Cable Lateral Raise', 'Cable Seated Lateral Raise'],
  reverse_fly: ['Reverse Fly (Machine)', 'Rear Delt Fly (Machine)', 'Reverse Machine Flyes', 'Reverse Fly', 'Rear Delt Reverse Fly (Machine)'],
  front_raise: ['Front Raise (Dumbbell)', 'Front Dumbbell Raise', 'Front Raise'],
  arnold_press: ['Arnold Press (Dumbbell)', 'Arnold Dumbbell Press', 'Arnold Press'],
  shrug: ['Shrug (Dumbbell)', 'Dumbbell Shrug', 'Shrug (Barbell)', 'Barbell Shrug', 'Shrugs'],
  barbell_curl: ['Bicep Curl (Barbell)', 'Barbell Curl', 'Biceps Curl (Barbell)'],
  db_curl: ['Bicep Curl (Dumbbell)', 'Dumbbell Bicep Curl', 'Dumbbell Curl', 'Biceps Curl (Dumbbell)', 'Dumbbell Alternate Bicep Curl'],
  hammer_curl: ['Hammer Curl (Dumbbell)', 'Hammer Curls', 'Hammer Curl'],
  preacher_curl: ['Preacher Curl (Barbell)', 'Preacher Curl (EZ Bar)', 'Preacher Curl', 'EZ-Bar Preacher Curl'],
  cable_curl: ['Bicep Curl (Cable)', 'Cable Curl', 'Standing Biceps Cable Curl'],
  concentration_curl: ['Concentration Curl (Dumbbell)', 'Concentration Curls', 'Concentration Curl'],
  triceps_pushdown: ['Triceps Pushdown (Cable - Straight Bar)', 'Triceps Pushdown', 'Tricep Pushdown', 'Triceps Rope Pushdown', 'Triceps Pushdown (Cable)', 'Triceps Pushdown - Rope Attachment'],
  overhead_triceps_extension: ['Triceps Extension (Cable)', 'Overhead Triceps Extension (Cable)', 'Cable Rope Overhead Triceps Extension', 'Overhead Triceps Extension'],
  skull_crusher: ['Skullcrusher (Barbell)', 'Skullcrusher (EZ Bar)', 'EZ-Bar Skullcrusher', 'Skull Crusher', 'Skullcrusher', 'Lying Triceps Extension'],
  close_grip_bench: ['Close Grip Bench Press (Barbell)', 'Close-Grip Barbell Bench Press', 'Close Grip Bench Press', 'Close-Grip Bench Press'],
  triceps_kickback: ['Triceps Kickback (Dumbbell)', 'Tricep Dumbbell Kickback', 'Triceps Kickback'],
  crunch: ['Crunch', 'Crunches', 'Crunch (Bodyweight)'],
  hanging_leg_raise: ['Hanging Leg Raise'],
  cable_crunch: ['Cable Crunch', 'Kneeling Cable Crunch'],
  plank: ['Plank', 'Front Plank'],
  russian_twist: ['Russian Twist', 'Russian Twists'],
  ab_wheel: ['Ab Wheel', 'Ab Wheel Rollout', 'Ab Roller', 'Ab Rollout'],
  farmers_walk: ["Farmer's Walk", 'Farmers Walk', "Farmer's Carry", 'Farmers Carry'],
  kettlebell_swing: ['Kettlebell Swing', 'Kettlebell Swings', 'Russian Kettlebell Swing'],
  power_clean: ['Power Clean', 'Power Clean (Barbell)'],
  treadmill: ['Treadmill', 'Running (Treadmill)', 'Treadmill Run'],
  stair_climber: ['Stair Climber', 'Stair Machine', 'Stairmaster', 'StairMaster'],
  rowing_erg: ['Rowing (Machine)', 'Rowing Machine', 'Rowing Ergometer', 'Rower', 'Indoor Rowing'],
  bike_erg: ['Cycling (Indoor)', 'Stationary Bike', 'Exercise Bike', 'Bike Erg', 'Spin Bike'],
}

/**
 * Weitere Namen je Übung der Übungsdatenbank (`EX_…`), über die Zuordnung zum
 * alten Katalog (`legacyExerciseMap.ts`): englischer Katalogname und die
 * Namen oben. Für die Suche über alles (`domain/search.ts`).
 */
let registryAliases: Record<string, string[]> | null = null
export function aliasesOfRegistryExercise(id: string): string[] {
  // Erst beim ersten Aufruf gebaut: `data/exercises.ts` liest diese Datei ebenfalls (Suche im Trainingslog).
  registryAliases ??= Object.fromEntries(
    Object.entries(LEGACY_TO_REGISTRY).map(([legacy, rid]) => [rid, [EXERCISES.find((e) => e.key === legacy)?.name.en ?? '', ...(EXERCISE_ALIASES[legacy] ?? [])].filter(Boolean)]),
  )
  return registryAliases[id] ?? []
}
