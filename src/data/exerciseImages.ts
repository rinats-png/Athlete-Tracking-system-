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
  'romanian_deadlift', // R9: verbesserte Fassung (deutlicher Hüftknick)
  'pull_up',
  // R9 Los 1 (Seedream 5.5, 2K, transparent; Originale design/redesign/r9/originale/)
  'plank',
  'bench_press',
  'db_bench_press',
  'overhead_press',
  'calf_raise_standing',
  'barbell_row',
  'face_pull',
  'leg_press',
  'EX_KB_082_GOBLET_SQUAT',
  'lat_pulldown_wide',
  'deadlift',
  'leg_curl_lying',
  'triceps_pushdown',
  'lateral_raise',
  'EX_BW_042_NORDIC_HAMSTRING_CURL',
  'EX_STR_BAR_017_STEP_UP',
  'farmers_walk',
  'EX_CORE_109_PALLOF_PRESS',
  'EX_CORE_110_DEAD_BUG',
  'EX_BW_044_BURPEE',
  // R9 Los 2
  'cable_fly',
  'db_curl',
  'push_up',
  'db_row',
  'db_shoulder_press',
  'hip_thrust',
  'EX_BW_046_EINBEINIGE_BECKENHEBUNG',
  'cable_row',
  'EX_BW_038_INVERTED_ROW_AUSTRALIAN_PULL',
  'box_jump',
  'EX_SPD_089_SLED_PUSH_PROWLER_PUSH',
  'EX_CORE_111_BIRD_DOG',
  'EX_STR_BAR_014_PAUSEN_KNIEBEUGE',
  'EX_OLY_076_FRONT_SQUAT_THRUSTER',
  'EX_MOB_097_WORLD_S_GREATEST_STRETCH',
  'EX_MOB_105_BAND_SHOULDER_DISLOCATE',
  'kettlebell_swing', // 2. Fassung (Endpunkt des Schwungs)
  'ab_wheel', // 2. Fassung (Rad am Boden)
  'EX_BW_049_SEITSTUTZ', // 2. Fassung (Unterarmstütz)
  'front_squat', // 3. Fassung (Ellbogen vor der Stange)
  // R9 Los 3
  'sumo_deadlift',
  'EX_BW_048_HOLLOW_BODY_HOLD',
  'EX_PLYO_061_PLYO_LIEGESTUTZ',
  'EX_PLYO_062_MEDIZINBALL_UBERKOPF_WURF_NA',
  'EX_PLYO_063_MEDIZINBALL_ROTATIONSWURF_SE',
  'EX_PLYO_064_SEILSPRINGEN',
  'EX_KB_081_TURKISH_GET_UP',
  'EX_SPD_090_5_10_5_SHUTTLE_RUN',
  'EX_MOB_102_COUCH_STRETCH',
  'EX_CORE_113_LANDMINE_ROTATION',
  'EX_COND_122_BATTLE_ROPES',
  'EX_COND_123_WALL_BALLS',
  'EX_COND_126_BOX_STEP_OVERS',
  'bulgarian_split_squat',
  'EX_CORE_115_SUITCASE_CARRY',
  'EX_STR_BAR_010_GOOD_MORNING',
  'EX_MOB_098_TIEFE_HOCKEN_HALTEPOSITION',
  'EX_MOB_101_OPEN_BOOK',
  'EX_STR_ACC_021_GOBLET_SQUAT',
  'EX_MOB_100_SPRUNGGELENK_DORSALFLEXIONS_',
  'EX_OLY_070_HANG_POWER_CLEAN', // 2. Fassung (Ellbogen vor der Stange)
  // R10 Los 1 (KI-Sichtprüfung, keine Expertenfreigabe)
  'EX_MOB_106_AKTIVE_BEINSCHWINGEN',
  'EX_BW_036_CHIN_UP',
  'EX_BW_039_DIAMANT_LIEGESTUTZ',
  'EX_BW_040_PIKE_PUSH_UP_HANDSTAND_LIEGE',
  'EX_BW_041_PISTOL_SQUAT',
  'EX_BW_045_MOUNTAIN_CLIMBERS',
  'EX_BW_051_SUPERMAN_RUCKENSTRECKEN_HALT',
  'EX_CORE_114_KABEL_WOODCHOP',
  'EX_CORE_116_STIR_THE_POT',
  'EX_CORE_117_HANGING_KNEE_RAISE_TOES_TO_B',
  'EX_CORE_118_RUSSIAN_TWIST_MIT_MEDIZINBAL',
  'EX_MOB_099_90_90_HIP_SWITCH',
  'EX_MOB_103_PIGEON_POSE_FIGURE_4',
  'EX_MOB_104_KATZE_KUH_SEGMENTALE_WIRBELS',
  'EX_STR_ACC_033_HIP_THRUST_MASCHINE_SISSY_SQ',
  'dip',
  'hanging_leg_raise',
  'leg_extension',
  // R10 Los 2 (KI-Sichtprüfung, keine Expertenfreigabe)
  'EX_STR_BAR_012_ZERCHER_KNIEBEUGE',
  'EX_STR_BAR_015_SNATCH_GRIP_DEADLIFT',
  'EX_STR_BAR_016_AUSFALLSCHRITT_MIT_LANGHANTE',
  'EX_KB_079_KETTLEBELL_SNATCH',
  'EX_KB_080_KETTLEBELL_CLEAN_AND_PRESS',
  'EX_KB_083_KETTLEBELL_FRONT_RACK_SQUAT',
  'EX_KB_084_KETTLEBELL_WINDMILL',
  'EX_KB_086_EINBEINIGE_RUMANISCHE_KETTLE',
  'EX_COND_120_SKIERG',
  'EX_COND_121_ASSAULT_BIKE_AIR_BIKE',
  'EX_COND_124_SANDBAG_CARRY_SANDBAG_TO_SHO',
  'EX_COND_125_SLED_DRAG_RUCKWARTS_SCHLITTE',
  'EX_COND_127_MEDIZINBALL_BRUSTWURF_AUS_DE',
  'EX_SPD_087_MAXIMAL_SPRINTS',
  'EX_SPD_088_BERGSPRINTS',
  'EX_SPD_094_ABBREMS_DRILL',
  'EX_SPD_095_SEITWARTS_SHUFFLE_CROSSOVER_',
  'EX_SPD_091_REAKTIVE_AGILITAT',
  'EX_SPD_093_A_SKIP_B_SKIP',
  'EX_BW_050_BEAR_CRAWL',
  // R10 Los 3 (KI-Sichtprüfung, keine Expertenfreigabe)
  'EX_SPD_092_LEITERDRILLS',
  'EX_SPD_096_REAKTIVE_BALL_PARTNER_RICHTU',
  'EX_PLYO_053_DEPTH_JUMP',
  'EX_PLYO_054_COUNTERMOVEMENT_JUMP',
  'EX_PLYO_055_WEITSPRUNG_AUS_DEM_STAND',
  'EX_PLYO_056_HOCKSTRECKSPRUNG',
  'EX_PLYO_057_HURDEN_HOPS',
  'EX_PLYO_060_SEITLICHE_BOUNDS',
  'EX_PLYO_066_SPRINT_START_BESCHLEUNIGUNG_',
  'power_clean',
  'EX_OLY_068_REIEN',
  'EX_OLY_069_UMSETZEN_UND_STOEN',
  'EX_OLY_071_POWER_SNATCH',
  'EX_OLY_073_PUSH_PRESS',
  'EX_OLY_074_SPLIT_JERK',
  'EX_OLY_075_OVERHEAD_SQUAT',
  'EX_OLY_077_MUSCLE_SNATCH',
  'rowing_erg',
  'EX_COND_128_ISOMETRISCHER_MID_THIGH_PULL',
  // R10 letzter Nachschuss (KI-Sichtprüfung, keine Expertenfreigabe)
  'EX_PLYO_059_BOUNDING',
  'EX_PLYO_065_DROP_LANDING_LANDUNGSTRAININ',
  'EX_PLYO_067_ZWEIBEINIGER_SPRUNG_AUF_TIEF',
  'EX_OLY_072_CLEAN_PULL_SNATCH_PULL',
  // R11.1: die drei in R10 zurückgestellten Motive — Referenzbild (eigener Athlet)
  // plus eigene Posen-Skizze, design/redesign/r11/kostenprotokoll.md
  'EX_STR_BAR_013_PENDLAY_RUDERN',
  'EX_CORE_112_COPENHAGEN_ADDUKTION',
  'EX_PLYO_058_EINBEINIGER_HOP_HOP_SERIE',
])

export const CUTOUT_WIDTHS = [80, 128, 184, 276] as const

/**
 * Stand der Freisteller. Die Dateinamen sind fest und der Service Worker
 * liefert `/uebungen/` aus dem Cache (CacheFirst, ein Jahr) — ein ersetztes
 * Bild käme bei bestehenden Installationen nie an. Die Kennung hängt an jeder
 * Adresse; wer ein Bild ersetzt, zählt sie hoch.
 * r11: sechs Motive nach der Bildabnahme ersetzt (Bird Dog, Beinpresse, Open Book,
 * Sprunggelenk-Dorsalflexion, SkiErg, Bergsprints; docs/r11/bildabnahme.md).
 */
export const CUTOUT_VERSION = 'r11'

/**
 * Engerer Ausschnitt für den kleinsten Platz (40 px): wo das ganze Motiv dort
 * zu klein würde (Klimmzug: Arme, Stange, Oberkörper statt ganzer Körper).
 * Datei `public/uebungen/<key>-k-<breite>.webp` in `SMALL_WIDTHS`.
 */
export const CUTOUT_SMALL_KEYS: ReadonlySet<string> = new Set<string>(['pull_up'])
export const SMALL_WIDTHS = [80, 128] as const
const SMALL_PX = 48

/** Freigestelltes Bild (mittlere Breite) aus einer gegebenen Schlüsselmenge — rein, für Prüffälle. */
export function cutoutUrlIn(keys: ReadonlySet<string>, id: string): string | null {
  const key = exerciseImageKey(id)
  return keys.has(key) ? `/uebungen/${key}-184.webp?v=${CUTOUT_VERSION}` : null
}

/** Adresse des freigestellten Bildes (mittlere Breite), oder null. */
export function exerciseCutoutUrl(id: string): string | null {
  return cutoutUrlIn(EXERCISE_CUTOUT_KEYS, id)
}

/**
 * Neutrales Ersatzbild (R9): ruhige Graphitfläche mit Kydon-Welle, ohne
 * Partikel und ohne Motiv. Steht in Übersichten überall dort, wo es für die
 * Übung (noch) keinen Freisteller gibt — nie das Bild einer anderen Übung.
 */
export const NEUTRAL_IMAGE = '/bilder/kydon-neutral.svg'

/** Kleine Fassung (transparent, nur die Welle) für Plätze bis `NEUTRAL_SMALL_PX`; `pictureProps` wählt sie. */
export const NEUTRAL_IMAGE_SMALL = '/bilder/kydon-neutral-klein.svg'
const NEUTRAL_SMALL_PX = 96

/** Ist die Adresse ein freigestelltes Übungsfoto? */
export function isCutoutUrl(src: string | null | undefined): boolean {
  return !!src && CUTOUT.test(src)
}

/**
 * Vorschaubild für Übersichten (Listen, Satzkarte, «Als Nächstes», Suche):
 * der Freisteller, sonst das neutrale Ersatzbild. Die Sequenzen der alten
 * Bildwelt bleiben den Anleitungs- und Analyseansichten vorbehalten
 * (`exerciseImageUrl`). Mit `pictureProps` ausgeben.
 */
export function exerciseThumbUrl(id: string | null | undefined): string | null {
  if (!id) return null
  return exerciseCutoutUrl(id) ?? NEUTRAL_IMAGE
}

const CUTOUT = /^\/uebungen\/(\w+)-\d+\.webp(?:\?v=\w+)?$/

/**
 * Bildattribute für jede Bildstelle: ein freigestelltes Bild bekommt seine
 * Breitenreihe (`srcSet`, `sizes`) und `data-cutout` — damit läuft es ohne
 * Filter, Mischmodus und Maske (styles/training.css). Alles andere bleibt
 * unverändert.
 */
export function pictureProps(src: string, px: number): { src: string; srcSet?: string; sizes?: string; 'data-cutout'?: ''; 'data-neutral'?: '' } {
  // Neutrales Ersatzbild auf kleinem Platz: die transparente Wellen-Fassung
  // auf der ruhigen Kachelfläche statt eines dunklen Blocks im Hellmodus.
  if (src === NEUTRAL_IMAGE && px <= NEUTRAL_SMALL_PX) return { src: NEUTRAL_IMAGE_SMALL, 'data-neutral': '' }
  // Testbild auf kleinem Platz: die kleine Fassung (200 × 160) statt des 1024er-Bildes.
  if (px <= NEUTRAL_SMALL_PX && /^\/testbilder\/[TS]\w+\.webp$/.test(src)) return { src: src.replace('/testbilder/', '/testbilder/klein/') }
  const m = CUTOUT.exec(src)
  if (!m) return { src }
  const v = `?v=${CUTOUT_VERSION}`
  if (px <= SMALL_PX && CUTOUT_SMALL_KEYS.has(m[1])) {
    return {
      src: `/uebungen/${m[1]}-k-${SMALL_WIDTHS[0]}.webp${v}`,
      srcSet: SMALL_WIDTHS.map((w) => `/uebungen/${m[1]}-k-${w}.webp${v} ${w}w`).join(', '),
      sizes: `${px}px`,
      'data-cutout': '',
    }
  }
  return {
    src,
    srcSet: CUTOUT_WIDTHS.map((w) => `/uebungen/${m[1]}-${w}.webp${v} ${w}w`).join(', '),
    sizes: `${px}px`,
    'data-cutout': '',
  }
}

/** Testbild auf schwarzem Grund (`public/testbilder`); wird in der Oberfläche in Grün gestimmt (`.k-testbild`). */
export function isTestImageUrl(src: string | null | undefined): boolean {
  return !!src && src.includes('/testbilder/')
}
