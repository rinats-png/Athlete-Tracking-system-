/**
 * Sicherheitshinweise an vorhandenen Übungen (rein, nur Anzeige).
 *
 * KYDON-Regel, nicht wissenschaftlich geprüft: die Zuordnung stützt sich auf
 * die Ausführungstexte der Übungsdatenbank und auf die offenen Punkte in
 * docs/forschung/referenzdb/UEBUNGEN-PRUEFUNG.md. Sie ändert weder Auswahl
 * noch Dosis, fragt nichts ab und speichert nichts. Im Zweifel steht der
 * Hinweis da. Freie, selbst benannte Übungen lassen sich nicht zuordnen.
 */

import { LEGACY_TO_REGISTRY } from '@/data/library/legacyExerciseMap'

export const SAFETY_KINDS = ['cervical_load', 'partner_contact', 'head_contact_fall', 'fall_from_height', 'pregnancy'] as const
export type SafetyKind = (typeof SAFETY_KINDS)[number]

export const isSafetyKind = (c: string): c is SafetyKind => (SAFETY_KINDS as readonly string[]).includes(c)

/** Je Art die Kennungen; alte Katalogkennungen ohne Datenbank-Eintrag stehen mit drin. */
const BY_KIND: Record<SafetyKind, readonly string[]> = {
  cervical_load: ['EX_BW_040_PIKE_PUSH_UP_HANDSTAND_LIEGE'],
  partner_contact: [
    'EX_BW_042_NORDIC_HAMSTRING_CURL',
    'EX_SPD_091_REAKTIVE_AGILITAT',
    'EX_SPD_096_REAKTIVE_BALL_PARTNER_RICHTU',
    'EX_COND_127_MEDIZINBALL_BRUSTWURF_AUS_DE',
  ],
  head_contact_fall: [
    'treadmill',
    'stair_climber',
    'EX_BW_043_BULGARISCHE_SPLIT_KNIEBEUGE',
    'EX_KB_086_EINBEINIGE_RUMANISCHE_KETTLE',
    'EX_OLY_068_REIEN',
    'EX_OLY_069_UMSETZEN_UND_STOEN',
    'EX_OLY_071_POWER_SNATCH',
    'EX_OLY_074_SPLIT_JERK',
    'EX_OLY_075_OVERHEAD_SQUAT',
    'EX_BW_040_PIKE_PUSH_UP_HANDSTAND_LIEGE',
    'EX_BW_041_PISTOL_SQUAT',
    'EX_BW_042_NORDIC_HAMSTRING_CURL',
    'EX_PLYO_052_BOX_JUMP',
    'EX_PLYO_053_DEPTH_JUMP',
    'EX_PLYO_054_COUNTERMOVEMENT_JUMP',
    'EX_PLYO_055_WEITSPRUNG_AUS_DEM_STAND',
    'EX_PLYO_056_HOCKSTRECKSPRUNG',
    'EX_PLYO_057_HURDEN_HOPS',
    'EX_PLYO_058_EINBEINIGER_HOP_HOP_SERIE',
    'EX_PLYO_059_BOUNDING',
    'EX_PLYO_060_SEITLICHE_BOUNDS',
    'EX_PLYO_064_SEILSPRINGEN',
    'EX_PLYO_065_DROP_LANDING_LANDUNGSTRAININ',
    'EX_PLYO_067_ZWEIBEINIGER_SPRUNG_AUF_TIEF',
    'EX_SPD_090_5_10_5_SHUTTLE_RUN',
    'EX_SPD_091_REAKTIVE_AGILITAT',
    'EX_SPD_092_LEITERDRILLS',
    'EX_SPD_094_ABBREMS_DRILL',
    'EX_SPD_095_SEITWARTS_SHUFFLE_CROSSOVER_',
    'EX_SPD_096_REAKTIVE_BALL_PARTNER_RICHTU',
    'EX_CORE_116_STIR_THE_POT',
  ],
  fall_from_height: [
    'EX_STR_BAR_017_STEP_UP',
    'EX_BW_035_KLIMMZUG',
    'EX_BW_036_CHIN_UP',
    'EX_BW_037_DIPS',
    'EX_BW_047_HANGENDES_BEINHEBEN',
    'EX_PLYO_052_BOX_JUMP',
    'EX_PLYO_053_DEPTH_JUMP',
    'EX_PLYO_065_DROP_LANDING_LANDUNGSTRAININ',
    'EX_CORE_117_HANGING_KNEE_RAISE_TOES_TO_B',
    'EX_COND_126_BOX_STEP_OVERS',
  ],
  // Zusätzlich zu allen oben: Stoss ohne Sturz sowie Liegen auf Rücken oder Bauch.
  pregnancy: [
    'EX_STR_BAR_005_BANKDRUCKEN',
    'EX_STR_BAR_011_HIP_THRUST_BECKENHEBEN_MIT_L',
    'EX_STR_ACC_018_KURZHANTEL_BANKDRUCKEN',
    'EX_STR_ACC_023_BEINBEUGER_LIEGEND',
    'EX_BW_044_BURPEE',
    'EX_BW_046_EINBEINIGE_BECKENHEBUNG',
    'EX_BW_048_HOLLOW_BODY_HOLD',
    'EX_BW_051_SUPERMAN_RUCKENSTRECKEN_HALT',
    'EX_PLYO_061_PLYO_LIEGESTUTZ',
    'EX_PLYO_066_SPRINT_START_BESCHLEUNIGUNG_',
    'EX_KB_081_TURKISH_GET_UP',
    'EX_SPD_087_MAXIMAL_SPRINTS',
    'EX_SPD_088_BERGSPRINTS',
    'EX_CORE_108_AB_WHEEL_ROLLOUT',
    'EX_CORE_110_DEAD_BUG',
    'EX_STR_BAR_012_ZERCHER_KNIEBEUGE',
    'EX_STR_ACC_022_BEINPRESSE',
    'EX_BW_038_INVERTED_ROW_AUSTRALIAN_PULL',
    'EX_CORE_118_RUSSIAN_TWIST_MIT_MEDIZINBAL',
    'EX_MOB_103_PIGEON_POSE_FIGURE_4',
    'hack_squat',
    'russian_twist',
    'hyperextension',
    'chest_supported_row',
    'glute_bridge',
    'incline_bench_press',
    'db_incline_press',
    'close_grip_bench',
    'skull_crusher',
    'crunch',
  ],
}

export const SAFETY_BY_EXERCISE: Readonly<Record<string, readonly SafetyKind[]>> = (() => {
  const out: Record<string, SafetyKind[]> = {}
  for (const kind of SAFETY_KINDS) {
    const ids = kind === 'pregnancy' ? [...Object.values(BY_KIND).flat()] : BY_KIND[kind]
    for (const id of ids) if (!(out[id] ??= []).includes(kind)) out[id].push(kind)
  }
  return out
})()

/** Hinweise einer Übung (Datenbank- oder alte Kennung); `own` = Schlüssel am Datensatz selbst. */
export function safetyCautions(id: string | null | undefined, own: readonly string[] = []): SafetyKind[] {
  const mapped = id ? (SAFETY_BY_EXERCISE[LEGACY_TO_REGISTRY[id] ?? id] ?? []) : []
  const all = new Set<string>([...mapped, ...own.filter(isSafetyKind)])
  return SAFETY_KINDS.filter((k) => all.has(k))
}

/** Kennung einer Planzeile für die Zuordnung; freie oder nicht zugeordnete Übungen: null. */
export function safetyIdOfBlock(b: { type: string; exerciseId?: string; exerciseKey?: string | null }): string | null {
  if (b.type === 'library_exercise') return b.exerciseId ?? null
  return b.type === 'exercise' || b.type === 'strength' ? (b.exerciseKey ?? null) : null
}
