import { REGISTRY_TO_LEGACY } from '@/data/library/legacyExerciseMap'

/**
 * Bild je Übung (docs/uebungsbilder.md): `public/testbilder/U_<key>.jpg`.
 *
 * Die Liste führt nur Übungen, zu denen die Datei WIRKLICH vorliegt. So gibt
 * es keine Anfrage ins Leere und kein kaputtes Bild: wer ohne Bild ist,
 * sieht die Übung wie bisher. Kommt eine Lieferung, kommen ihre Schlüssel
 * hierher; ein Prüffall hält Liste und Dateien im Gleichlauf.
 */
export const EXERCISE_IMAGE_KEYS: ReadonlySet<string> = new Set<string>([
  'ab_wheel',
  'abductor_machine',
  'adductor_machine',
  'arnold_press',
  'back_squat',
  'barbell_curl',
  'barbell_row',
  'bench_press',
  'bike_erg',
  'box_jump',
  'bulgarian_split_squat',
  'cable_crunch',
  'cable_curl',
  'cable_fly',
  'cable_lateral_raise',
  'cable_pullover',
  'cable_row',
  'calf_raise_seated',
  'calf_raise_standing',
  'chest_press_machine',
  'chest_supported_row',
  'close_grip_bench',
  'concentration_curl',
  'crunch',
  'db_bench_press',
  'db_curl',
  'db_incline_press',
  'db_row',
  'db_shoulder_press',
  'deadlift',
  'dip',
  'face_pull',
  'farmers_walk',
  'front_raise',
  'front_squat',
  'glute_bridge',
  'hack_squat',
  'hammer_curl',
  'hanging_leg_raise',
  'hip_thrust',
  'hyperextension',
  'incline_bench_press',
  'kettlebell_swing',
  'lat_pulldown_close',
  'lat_pulldown_wide',
  'lateral_raise',
  'leg_curl_lying',
  'leg_curl_seated',
  'leg_extension',
  'leg_press',
  'lunge',
  'overhead_press',
  'overhead_triceps_extension',
  'pec_deck',
  'plank',
  'power_clean',
  'preacher_curl',
  'pull_up',
  'push_up',
  'reverse_fly',
  'romanian_deadlift',
  'rowing_erg',
  'russian_twist',
  'shoulder_press_machine',
  'shrug',
  'skull_crusher',
  'stair_climber',
  'sumo_deadlift',
  't_bar_row',
  'treadmill',
  'triceps_kickback',
  'triceps_pushdown',
])

/**
 * R8: EINE Bildauflösung für jede Übungskennung. Angenommen wird der alte
 * Katalogschlüssel (`back_squat`, Logs) ebenso wie die Datenbank-ID
 * (`EX_STR_BAR_001_KNIEBEUGE`). Kanonisch ist:
 *  - für Datenbankübungen MIT alter Zuordnung der alte Schlüssel — dieselbe
 *    Übung hat so genau eine Bilddatei, gleich unter welcher Kennung sie
 *    aufgerufen wird;
 *  - für Datenbankübungen OHNE alte Zuordnung (93 von 128) ihre ID selbst;
 *  - alles andere bleibt, wie es ist (alte Schlüssel, eigene Übungen).
 * Alle Anzeigen gehen über diese Funktionen — keine eigene Zuordnung in den
 * Bildschirmen.
 */
export function exerciseImageKey(id: string): string {
  return REGISTRY_TO_LEGACY[id] ?? id
}

/** Bewegungssequenz (ausführliche Anleitung), oder null ohne Bild. */
export function exerciseImageUrl(id: string): string | null {
  const key = exerciseImageKey(id)
  return EXERCISE_IMAGE_KEYS.has(key) ? `/testbilder/U_${key}.jpg` : null
}

/**
 * Freigestellte Vorschaubilder (R7, docs/uebungsbilder.md): ein Athlet, eine
 * Bewegungsphase, transparenter Grund — für die kleinen Plätze (40, 64 und
 * 92 px). Die Sequenzen oben bleiben für die ausführliche Anleitung.
 *
 * Datei: `public/uebungen/<key>-<breite>.webp` in den Breiten
 * `CUTOUT_WIDTHS` (2× und 3× der drei Plätze). Auch hier gilt: nur Schlüssel,
 * deren Dateien WIRKLICH vorliegen — ein Prüffall hält beides gleich.
 */
export const EXERCISE_CUTOUT_KEYS: ReadonlySet<string> = new Set<string>([
  // R8 Piloten (Seedream 5.5, 2K, transparent; Originale design/redesign/r8/piloten/)
  'back_squat',
  'romanian_deadlift',
  'pull_up',
])

export const CUTOUT_WIDTHS = [80, 128, 184, 276] as const

/** Freigestelltes Bild (mittlere Breite) aus einer gegebenen Schlüsselmenge — rein, für Prüffälle. */
export function cutoutUrlIn(keys: ReadonlySet<string>, id: string): string | null {
  const key = exerciseImageKey(id)
  return keys.has(key) ? `/uebungen/${key}-184.webp` : null
}

/** Adresse des freigestellten Bildes (mittlere Breite), oder null. */
export function exerciseCutoutUrl(id: string): string | null {
  return cutoutUrlIn(EXERCISE_CUTOUT_KEYS, id)
}

/**
 * Vorschaubild für die kleinen Plätze (40–92 px): freigestellt, sonst die
 * Sequenz, sonst null. Mit `pictureProps` ausgeben.
 */
export function exerciseThumbUrl(id: string | null | undefined): string | null {
  if (!id) return null
  return exerciseCutoutUrl(id) ?? exerciseImageUrl(id)
}

const CUTOUT = /^\/uebungen\/(\w+)-\d+\.webp$/

/**
 * Bildattribute für jede Bildstelle: ein freigestelltes Bild bekommt seine
 * Breitenreihe (`srcSet`, `sizes`) und `data-cutout` — damit läuft es ohne
 * Filter, Mischmodus und Maske (styles/training.css). Alles andere bleibt
 * unverändert.
 */
export function pictureProps(src: string, px: number): { src: string; srcSet?: string; sizes?: string; 'data-cutout'?: '' } {
  const m = CUTOUT.exec(src)
  if (!m) return { src }
  return {
    src,
    srcSet: CUTOUT_WIDTHS.map((w) => `/uebungen/${m[1]}-${w}.webp ${w}w`).join(', '),
    sizes: `${px}px`,
    'data-cutout': '',
  }
}
