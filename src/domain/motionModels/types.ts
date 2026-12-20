/**
 * Typen der übungsspezifischen Bewegungsmodelle (R12.2).
 *
 * Ein Bewegungsmodell sagt je Kamera-Zählregel, welche BEOBACHTBAREN
 * Merkmale eine Wiederholung zusätzlich zum zählenden Winkel zeigen muss
 * (Haltung, Lage der Hände, Weg der Hüfte, Reihenfolge von Phasen …). Der
 * Zähler findet einen Bewegungszyklus; das Modell entscheidet, ob er zählt:
 *
 * - «counted»: alle Pflichtmerkmale gemessen und erfüllt.
 * - «rejected»: ein Pflichtmerkmal gemessen und NICHT erfüllt — die Bewegung
 *   passt nicht zur gewählten Übung (z. B. Bizepscurl bei «Kabelrudern»).
 * - «unassessable»: nicht bewertbar — falsche Ansicht, Punkte verdeckt,
 *   Erkennung unsicher, zu wenige Bilder. Das System rät nicht.
 *
 * Schwellen sind ERKENNUNGSPARAMETER (`basis: 'parameter'`) oder Teil einer
 * Merkmalsdefinition (`basis: 'definition'`, z. B. «Hand über der Nase» =
 * Schwelle 0). Keine davon ist eine fachliche Norm, ein Idealwinkel oder ein
 * Referenzwert über Menschen; jede trägt eine Begründung (`why`).
 */
import type { SignalId } from './signals'

/** Kennung eines Merkmals; Text unter `motionModel.req.<id>` (8 Sprachen). */
export type RequirementId =
  | 'trunkUpright'
  | 'trunkInclined'
  | 'lying'
  | 'armAway'
  | 'armAtSide'
  | 'upperArmBack'
  | 'armsStraight'
  | 'armsLocked'
  | 'handRises'
  | 'handPathLevel'
  | 'handsOverhead'
  | 'handsAtShoulder'
  | 'handsAboveShoulders'
  | 'handsLow'
  | 'handsAtChest'
  | 'handsForward'
  | 'handsBelowKnee'
  | 'bodyRises'
  | 'hipDescends'
  | 'kneeAndHip'
  | 'hipDominant'
  | 'feetStayDown'
  | 'legsStraight'
  | 'kneesBent'
  | 'seated'
  | 'shouldersElevated'
  | 'sequence'

/**
 * Welcher Wert einer Wiederholung geprüft wird.
 * - start: in der Ausgangsstellung (letztes Bild nahe der Ausgangsstellung vor dem ersten Weg)
 * - turn: am Umkehrpunkt des zählenden Winkels
 * - min / max: kleinster / größter Wert vom Start bis zur Zählung
 * - span: max − min in diesem Fenster
 * - rise: max − Start (Lagesignale: geteilt durch die Rumpflänge am Start)
 * - drop: Start − min (ebenso)
 */
export type Take = 'start' | 'turn' | 'min' | 'max' | 'span' | 'rise' | 'drop'

export interface MotionRequirement {
  id: RequirementId
  signal: SignalId
  take: Take
  op: 'atLeast' | 'atMost'
  value: number
  /** «definition»: die Schwelle ist Teil der Merkmalsdefinition; «parameter»: Erkennungsschwelle mit Toleranz. */
  basis: 'definition' | 'parameter'
  /** Begründung der Schwelle (Doku, Prüffall); kein Oberflächentext. */
  why: string
}

/** Eine Phase im Ablauf: alle Bedingungen gelten im selben Bild. */
export interface PhaseCondition {
  signal: SignalId
  op: 'atLeast' | 'atMost'
  value: number
}

export type PhaseId = 'low' | 'pull' | 'rack' | 'overhead'

export interface MotionPhase {
  id: PhaseId
  when: PhaseCondition[]
  /** So lange (s) müssen die Bedingungen ohne Unterbrechung gelten (z. B. Hantel auf den Schultern); 0 = ein Bild genügt. */
  holdS: number
  why: string
}

/** Entwicklungsstufe nach Briefing R12: 0 Konzept … 3 synthetisch geprüft … 6 Echtgerät. */
export type DevelopmentStage = 0 | 1 | 2 | 3 | 4 | 5 | 6

export interface MotionModel {
  /** = `CameraExercise.id`. */
  id: string
  /** Ein- oder beidseitig; einseitig: das Modell misst die arbeitende Seite. */
  laterality: 'bilateral' | 'unilateral'
  /** Pflichtmerkmale je Wiederholung. */
  requires: MotionRequirement[]
  /** Phasen in zeitlicher Reihenfolge (z. B. Umsetzen und Stoßen); leer = keine. */
  sequence: MotionPhase[]
  /** «suitable»: zählbar; «limited»: zählbar mit genannten Einschränkungen. */
  suitability: 'suitable' | 'limited'
  stage: DevelopmentStage
  /** Grenzen des Modells (Doku). */
  limits: string[]
  /**
   * Sprünge: Ein Zyklus, dem eine Flugphase VORAUSGEHT, ist (auch) eine
   * Landung. Er zählt nur, wenn ihm wieder eine Flugphase folgt (fortlaufende
   * Sprünge: Landung und Ausholen sind ein Zyklus); sonst ist er das Abfangen
   * des letzten Sprungs und zählt nicht (`reason: 'landing'`). `feature`:
   * das Positionsmerkmal der Regel (Fenster «danach»), das die Flugphase misst.
   */
  landing?: { feature: string; why: string }
}

export type UnassessableReason = 'view' | 'occluded' | 'lowVisibility' | 'fewFrames'
export type CycleVerdict = 'counted' | 'rejected' | 'unassessable'

export interface RequirementResult {
  id: RequirementId
  signal: SignalId
  take: Take
  op: 'atLeast' | 'atMost'
  bound: number
  /** Gemessener Wert (gerundet); null = nicht messbar. */
  value: number | null
  /** true erfüllt, false nicht erfüllt, null nicht messbar. */
  met: boolean | null
}

/** Messqualität eines Zyklus. */
export interface CycleQuality {
  /** Bilder mit Körperpunkten zwischen Start und Zählung. */
  frames: number
  /** Mittlere Sichtbarkeit der benötigten Punkte (0..1); null ohne Punkte. */
  visibility: number | null
  /** Überwiegend erkannte Ansicht und ihr Anteil an den eingeordneten Bildern. */
  view: 'side' | 'front' | 'unclear'
  viewShare: number
}

export interface CycleAssessment {
  verdict: CycleVerdict
  /** Grund für «rejected» (das erste nicht erfüllte Merkmal, 'landing' = Abfangen nach einem Sprung) bzw. «unassessable». */
  reason: RequirementId | UnassessableReason | 'landing' | null
  requirements: RequirementResult[]
  /** Erreichte Phasen mit Zeitpunkt (s); null ohne Phasenmodell. */
  sequence: { id: PhaseId; t: number }[] | null
  quality: CycleQuality
  /** Anteil erfüllter, messbarer Pflichtmerkmale (0..1); null ohne messbare Merkmale. */
  fulfilment: number | null
}
