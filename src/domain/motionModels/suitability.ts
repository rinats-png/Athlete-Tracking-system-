/**
 * Eignung der Bibliotheksübungen für die Kamerazählung (R12.2).
 *
 * Bis R11 zählte jede Übung mit einem Kraftmuster der Übungsdatenbank
 * (Kniebeuge, Hüftbeugen, Drücken, Ziehen) über einen einzigen Winkel mit —
 * auch Würfe, Halteübungen, einbeinige Varianten und Schlittenschieben, die
 * der Regelkatalog ausdrücklich ausnimmt, und jede Ellbogenbeugung als
 * «Drücken» oder «Ziehen». Jetzt zählt nur, was ein eigenes Bewegungsmodell
 * hat (`models.ts`); alles andere ist mit Grund als ungeeignet gekennzeichnet.
 *
 * Gründe hier sind technische Begründungen der Erkennung (2D-Körperpunkte,
 * Ansicht, Verdeckung), keine Aussagen über die Übung.
 *
 * Rein: kein React, keine Kamera.
 */
import { CAMERA_EXERCISES } from '@/data/cameraExercises'
import { motionModelFor } from './models'

export type SuitabilityStatus = 'suitable' | 'limited' | 'unsuitable'

/** Grund der Nichteignung (Doku und Prüffall; kein Oberflächentext). */
export type UnsuitableReason = 'singleLeg' | 'hold' | 'throw' | 'locomotion' | 'stepping' | 'noRepetitionParameter' | 'noModel'

export interface CameraSuitability {
  status: SuitabilityStatus
  /** Zählregel, wenn zählbar. */
  ruleId: string | null
  reason: UnsuitableReason | null
  note: string
}

/**
 * Die bis R11 GENERISCH gezählten Bibliotheksübungen ohne eigenes Modell —
 * jetzt ausdrücklich nicht gezählt, je mit Begründung. Die übrigen vier der
 * vierzehn generischen Zuordnungen haben ein eigenes Modell
 * (Kabelrudern, Butterfly, Umsetzen und Stoßen, Kettlebell Clean & Press)
 * bzw. die Regel Schulterdrücken (Split Jerk).
 */
export const NOT_COUNTED: Record<string, { reason: UnsuitableReason; note: string }> = {
  EX_STR_BAR_017_STEP_UP: {
    reason: 'stepping',
    note: 'Seitlich überdecken sich Stand- und Schwungbein; welches Bein arbeitet, ist aus 2D-Punkten nicht verlässlich zu bestimmen (die Erkennung vertauscht die Seiten). Der Kasten verdeckt den unteren Fuß. Abgrenzung zu Ausfallschritt und Kniebeuge nur über die Fußhöhe — das Ausfallschritt-Modell lehnt Step-ups deshalb ab.',
  },
  EX_BW_041_PISTOL_SQUAT: { reason: 'singleLeg', note: 'Einbeinig: die sichtbare Seite ist oft das freie Bein, dessen Kniewinkel nicht die Wiederholung zeigt.' },
  EX_BW_046_EINBEINIGE_BECKENHEBUNG: { reason: 'singleLeg', note: 'Einbeinig: das gestreckte freie Bein überdeckt das arbeitende; Seitenwahl nicht verlässlich.' },
  EX_KB_086_EINBEINIGE_RUMANISCHE_KETTLE: { reason: 'singleLeg', note: 'Einbeinig: das nach hinten gestreckte Bein und das Standbein haben verschiedene Hüftwinkel; die Erkennung vertauscht sie.' },
  EX_SPD_089_SLED_PUSH_PROWLER_PUSH: { reason: 'locomotion', note: 'Fortbewegung: die Person verlässt das Bild; gemessen werden Strecke und Zeit, keine Wiederholungen eines Gelenkwinkels.' },
  EX_MOB_098_TIEFE_HOCKEN_HALTEPOSITION: { reason: 'hold', note: 'Halteposition: es gibt keinen Wiederholungszyklus.' },
  EX_MOB_106_AKTIVE_BEINSCHWINGEN: { reason: 'singleLeg', note: 'Einbeiniges Schwingen nach vorn und zur Seite: das Schwungbein wechselt Ebene und Seite; seitlich überdeckt es das Standbein.' },
  EX_COND_126_BOX_STEP_OVERS: { reason: 'stepping', note: 'Übersteigen des Kastens: Seitenwechsel und Fortbewegung über den Kasten, der die Beine verdeckt.' },
  EX_COND_127_MEDIZINBALL_BRUSTWURF_AUS_DE: {
    reason: 'throw',
    note: 'Wurf: der Ball verdeckt die Hände, nach dem Abwurf gibt es keinen festen Rückweg; der Armweg gleicht dem Drücken im Knien. Würfe zählt die Kamera bewusst nicht (Regelkatalog).',
  },
}

/** Muster der Übungsdatenbank, die bis R11 generisch gezählt wurden. */
const COUNTED_PATTERNS = new Set(['SQUAT_KNEE_DOMINANT', 'HINGE_HIP_EXTENSION', 'HORIZONTAL_PUSH', 'VERTICAL_PUSH', 'HORIZONTAL_PULL', 'VERTICAL_PULL'])

/**
 * Eignung einer Bibliotheksübung. `parameters` und `patterns` aus der
 * Übungsdatenbank (`exerciseRegistry.json`).
 */
export function cameraSuitability(exerciseId: string, parameters: readonly string[] = [], patterns: readonly string[] = []): CameraSuitability {
  const rule = CAMERA_EXERCISES.find((e) => e.libraryIds.includes(exerciseId))
  if (rule) {
    const model = motionModelFor(rule.id)
    return { status: model?.suitability ?? 'suitable', ruleId: rule.id, reason: null, note: model?.limits.join(' ') ?? '' }
  }
  const listed = NOT_COUNTED[exerciseId]
  if (listed) return { status: 'unsuitable', ruleId: null, reason: listed.reason, note: listed.note }
  const reps = parameters.some((p) => p.startsWith('reps') || p.endsWith('_or_reps'))
  if (!reps) return { status: 'unsuitable', ruleId: null, reason: 'noRepetitionParameter', note: 'Die Übung wird nach Zeit oder Strecke dosiert, nicht nach Wiederholungen.' }
  const generic = patterns.some((p) => COUNTED_PATTERNS.has(p))
  return {
    status: 'unsuitable',
    ruleId: null,
    reason: 'noModel',
    note: generic ? 'Kraftmuster ohne eigenes Bewegungsmodell: generisches Zählen über einen Winkel ist abgeschafft (Verwechslungen).' : 'Kein Bewegungsmodell (Halte-, Lauf-, Sprung-, Wurf-, Mobilitäts- oder Rotationsübung).',
  }
}
