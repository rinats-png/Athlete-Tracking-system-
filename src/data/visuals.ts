/**
 * Bildzuordnung für Übersichten, Pläne und Einheiten (R9: ohne
 * Partikel-Bildwelt). Übersichten und Schmuckkarten zeigen entweder einen
 * fachlich passenden Freisteller (`public/uebungen`, ein Athlet, eine Phase,
 * transparenter Grund) oder das neutrale Ersatzbild `NEUTRAL_IMAGE`. Die
 * alten Sequenzen (`public/testbilder`) bleiben den ausführlichen Anleitungs-
 * und Analyseansichten vorbehalten (`libraryExerciseImage`, `testImageUrl`).
 *
 * Bilder sind Schmuck und tragen keine Aussage — darum gilt: lieber neutral
 * als ein Motiv, das eine andere Übung zeigt.
 */
import { exerciseCutoutUrl, exerciseImageUrl, exerciseThumbUrl, NEUTRAL_IMAGE } from '@/data/exerciseImages'

export { NEUTRAL_IMAGE }

/** Freisteller eines Schlüssels, sonst das neutrale Ersatzbild. */
const cut = (key: string | null | undefined): string => (key && exerciseCutoutUrl(key)) || NEUTRAL_IMAGE

/**
 * Planziel → Leitübung. Nur, wo eine Übung das Ziel eindeutig trägt; Lauf-,
 * Rad- und Kampfsportziele bleiben neutral (kein Motiv dafür vorhanden).
 */
const GOAL_EXERCISE: Record<string, string> = {
  HYROX: 'EX_SPD_089_SLED_PUSH_PROWLER_PUSH',
  GENERAL_FITNESS: 'EX_BW_044_BURPEE',
  POWERLIFTING: 'deadlift',
  GENERAL_STRENGTH: 'back_squat',
  HYPERTROPHY: 'bench_press',
}

/** Absicht einer Einheit → Leitübung, wenn die Einheit selbst keinen Freisteller hat. */
const INTENT_EXERCISE: Record<string, string> = {
  MAX_STRENGTH: 'back_squat',
  STRENGTH_VOLUME: 'back_squat',
  POWER: 'EX_OLY_070_HANG_POWER_CLEAN',
  PLYOMETRIC: 'box_jump',
  PRIMING: 'box_jump',
  HYROX_STATIONS: 'EX_SPD_089_SLED_PUSH_PROWLER_PUSH',
  RELATIVE_STRENGTH: 'pull_up',
  HYPERTROPHY_SUPPORT: 'db_row',
  STRENGTH_ENDURANCE: 'kettlebell_swing',
  ISOMETRIC_STRENGTH: 'plank',
  TAPER_MAINTENANCE: 'front_squat',
  GPP: 'farmers_walk',
  METCON: 'EX_BW_044_BURPEE',
  MOBILITY: 'EX_MOB_097_WORLD_S_GREATEST_STRETCH',
}

export function goalImage(goal: string | null | undefined): string {
  return cut(goal ? GOAL_EXERCISE[goal] : null)
}

export function intentImage(intent: string | null | undefined): string {
  return cut(intent ? INTENT_EXERCISE[intent] : null)
}

/** Bild einer Übung der Datenbank, oder null ohne Bild. */
export function libraryExerciseImage(exerciseId: string): string | null {
  return exerciseImageUrl(exerciseId)
}

/**
 * Vorschaubild einer Übung für Übersichten (Listen, Satzkarte, «Als
 * Nächstes», Suche): der Freisteller, sonst das neutrale Ersatzbild. Die
 * Sequenz (`libraryExerciseImage`) bleibt der ausführlichen Anleitung.
 */
export function exerciseThumbImage(exerciseId: string | null | undefined): string | null {
  return exerciseThumbUrl(exerciseId)
}

/**
 * Neutrales Bild ohne Übung: Ersatz im Vollbild, wo die aktuelle Übung kein
 * Foto hat (docs/training-starten.md, A7). Seit R9 das neutrale Ersatzbild.
 */
export const NEUTRAL_SPORT_IMAGE = NEUTRAL_IMAGE

/**
 * Bild für die Bühne einer Übung: ihr eigenes Foto oder das neutrale
 * Sportbild — nie das Foto einer anderen Übung der Einheit. (Früher fiel die
 * Bühne auf `sessionImage` zurück, also auf die ERSTE bebilderte Übung: bei
 * «Front Squat → Thruster» ohne Foto erschien so Kurzhantel-Bankdrücken.)
 */
export function exerciseStageImage(exerciseId: string | null): string {
  return (exerciseId ? exerciseThumbImage(exerciseId) : null) ?? NEUTRAL_SPORT_IMAGE
}

/**
 * Bild einer geplanten Einheit (Karten, Kopf, Listen): der Freisteller der
 * ersten Übung, die einen hat, sonst die Leitübung der Absicht, sonst
 * neutral.
 */
export function sessionImage(session: { primaryIntent: string; blocks: ReadonlyArray<{ type: string; exerciseId?: string }> }): string {
  for (const b of session.blocks) {
    if (b.type === 'library_exercise' && b.exerciseId) {
      const url = exerciseCutoutUrl(b.exerciseId)
      if (url) return url
    }
  }
  return intentImage(session.primaryIntent)
}

/** Gleiche Wahl wie `sessionImage` (früher: kleine Plätze freigestellt, große Sequenz). */
export const sessionThumbImage = sessionImage

/**
 * Hintergrund der Rundenuhr und des Laufs: seit R9 kein Bild mehr hinter der
 * Uhr — die Bühne trägt nur ihren Phasen-Lichtschein (`StageBackdrop`).
 */
export function clockImage(_preset: string | null | undefined): string | null {
  return null
}

export const RUN_IMAGE: string | null = null

/** Kacheln des Plan-Hubs. */
export const HUB_IMAGES = {
  programs: cut('back_squat'),
  exercises: cut('kettlebell_swing'),
  own: cut('farmers_walk'),
  calendar: NEUTRAL_IMAGE,
} as const

/**
 * Titelbilder der Bereiche (`ScreenHeader`): ein Freisteller nur, wo der
 * Bereich von einer Übung handelt; Gesundheit, Schlaf, Ernährung, Laufen und
 * Analyse stehen neutral.
 */
export const AREA_IMAGES = {
  runs: NEUTRAL_IMAGE,
  health: NEUTRAL_IMAGE,
  hrv: NEUTRAL_IMAGE,
  peak: NEUTRAL_IMAGE,
  fuel: NEUTRAL_IMAGE,
  training: cut('back_squat'),
  diary: NEUTRAL_IMAGE,
  load: NEUTRAL_IMAGE,
  development: cut('deadlift'),
  testDay: NEUTRAL_IMAGE,
  week: NEUTRAL_IMAGE,
  team: NEUTRAL_IMAGE,
} as const

/** Leistungsbereiche im Diagnostik-Einstieg; Ausdauer ohne Übungsmotiv → neutral. */
export const DIAG_AREA_IMAGES = {
  strength: cut('deadlift'),
  endurance: NEUTRAL_IMAGE,
  power: cut('box_jump'),
  speed: cut('EX_SPD_090_5_10_5_SHUTTLE_RUN'),
} as const
