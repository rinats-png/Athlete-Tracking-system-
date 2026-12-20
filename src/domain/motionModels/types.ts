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
import type { FrameView, SignalId } from './signals'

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
  // R12.2b
  | 'hipFollowsKnee'
  | 'otherHandLow'
  | 'handsBelowHead'
  | 'upperArmInPlane'
  // R12.19b
  | 'armsSteady'
  | 'stepStance'
  | 'shouldersStill'
  | 'handsFixed'
  | 'handsNotOverhead'
  | 'shouldersSink'
  | 'hipStill'

/**
 * Welcher Wert einer Wiederholung geprüft wird.
 * - start: in der Ausgangsstellung (letztes Bild nahe der Ausgangsstellung vor dem ersten Weg)
 * - turn: am Umkehrpunkt des zählenden Winkels
 * - min / max: kleinster / größter Wert vom Start bis zur Zählung
 * - span: max − min in diesem Fenster
 * - rise: max − Start (Lagesignale: geteilt durch die Rumpflänge am Start)
 * - drop: Start − min (ebenso)
 * - end: im Bild der Zählung (Rückweg zu `returnFraction`) (R12.2b)
 * - dropPerKnee: Weg eines Lagesignals nach unten (wie `drop`, in Rumpflängen)
 *   geteilt durch (1 − cos(Kniebeugung/2)); Kniebeugung = Kniewinkel am Start
 *   (dort nicht messbar: größter im Zyklus) − am Umkehrpunkt, mindestens 20°. Bedeutung: die Beinlänge, die dieser
 *   Weg bei dieser Kniebeugung mindestens voraussetzt (R12.2b)
 * - afterMax: größter Wert NACH der Zählung, im Fenster `AFTER_WINDOW_S`
 *   (Merkmale, die erst nach dem Rückweg sichtbar werden, z. B. die Glocke
 *   vorn auf Brusthöhe beim Swing). Die Wiederholung zählt dann erst, wenn
 *   das Merkmal erfüllt ist (R12.2b)
 * - preTurnMax: größter Wert vom Start bis zum Umkehrpunkt (erster Weg). Für
 *   die Ausgangsstellung, wenn der Zyklus schon vor ihr beginnt (Arme hängen
 *   gestreckt, dann greifen sie die Stange über dem Kopf; R12.2b)
 * - preTurnSpan: max − min vom Start bis zum Umkehrpunkt (erster Weg), z. B.
 *   ob der Ellbogen beim Absenken in die Kniebeuge ruhig bleibt (R12.19b)
 */
export type Take = 'start' | 'turn' | 'min' | 'max' | 'span' | 'rise' | 'drop' | 'end' | 'dropPerKnee' | 'afterMax' | 'preTurnMax' | 'preTurnSpan' | 'preTurnRise'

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
  /**
   * Perspektivabhängig (R12.19b): nur in diesen Ansichten auswerten (überwiegende
   * Ansicht des Zyklus). In anderen Ansichten wird das Merkmal nicht bewertet
   * (`met: null`, `skipped: 'view'`) und entscheidet nicht — die Wiederholung
   * zählt, wenn sie sonst sicher erkannt ist. Ohne Angabe: jede Ansicht.
   */
  views?: readonly FrameView[]
  /**
   * Nicht messbar entscheidet nicht (R12.19b): fehlen die Punkte des Merkmals
   * (z. B. verdeckte Hände bei einer Kniebeuge), zählt die Wiederholung, wenn
   * alle anderen Merkmale erfüllt sind. Gemessen und nicht erfüllt lehnt ab.
   * Für Merkmale, deren Punkte die Zählung selbst nicht braucht.
   */
  optional?: boolean
  /**
   * Nur Hinweis (R12.19b): wird gemessen und berichtet (`advisory: true`),
   * entscheidet aber nie über die Zählung. Für Merkmale, die ein Bestandsprüffall
   * als Pflicht ausschließt (Begründung in `why`).
   */
  advisory?: boolean
  /**
   * R12.19b: gleichbedeutendes Ersatzsignal, falls `signal` im ganzen Zyklus
   * fehlt (z. B. `kneeHipRatio` für `kneeDominance`, wenn nur das Verhältnis
   * geliefert wird).
   */
  orSignal?: SignalId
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
  /**
   * Schräge Aufstellung (etwa 20–55° aus der verlangten Ansicht gedreht,
   * `FrameView` «oblique»): bewertbar oder nicht (R12.2b). Nicht bewertbar
   * heißt: überwiegend schräge Bilder → «nicht bewertbar» mit Grund
   * `oblique` (Kamerahinweis), statt mit verzerrten Merkmalen zu raten.
   */
  oblique: { assessable: boolean; why: string }
}

/**
 * Perspektivstufe eines Zyklus (R12.19a, docs/r12/raeumlich.md §5):
 * - `zuverlaessig`: Ansicht wie verlangt, Wiederholung und Zusatzwerte auswertbar.
 * - `eingeschraenkteZusatzwerte`: schräg aufgenommen; die Wiederholung ist über die
 *   Pflichtmerkmale erkennbar und zählt, perspektivisch nicht messbare Zusatzwerte
 *   (Technikmerkmale, Biomechanik) entfallen und sind als entfallen gekennzeichnet.
 * - `eingeschraenktBeobachtbar`: überwiegend die gegenteilige Ansicht; nicht gezählt.
 * - `nichtBewertbar`: zu wenige Bilder, verdeckt oder unsichere Erkennung.
 */
export type PerspectiveStage = 'zuverlaessig' | 'eingeschraenkteZusatzwerte' | 'eingeschraenktBeobachtbar' | 'nichtBewertbar'

/** `oblique` (R12.2b): überwiegend schräg aufgenommen, das Modell trägt das nicht. */
/**
 * `workingHandMissing` (R12.19b): einarmige Übung, in den meisten Bildern nur
 * eine Hand erkannt, und diese erfüllt das Merkmal der Arbeitshand nicht —
 * wahrscheinlich ist die Arbeitshand verdeckt (Hinweis «Arbeitshand nicht
 * erkannt» statt «passt nicht»).
 */
/**
 * `unstable` (R13.22-S): knapper Zyklus mit unruhigem Verlauf (Seitenwechsel der Körperseite mit Winkelsprung,
 * ineffizienter Weg) — wahrscheinlich Messfehler statt Bewegung (`src/domain/cycleStability.ts`).
 */
export type UnassessableReason = 'view' | 'oblique' | 'occluded' | 'lowVisibility' | 'fewFrames' | 'workingHandMissing' | 'unstable'
export type CycleVerdict = 'counted' | 'rejected' | 'unassessable'

export interface RequirementResult {
  id: RequirementId
  signal: SignalId
  take: Take
  op: 'atLeast' | 'atMost'
  bound: number
  /** Gemessener Wert (gerundet); null = nicht messbar. */
  value: number | null
  /** true erfüllt, false nicht erfüllt, null nicht messbar bzw. nicht bewertet. */
  met: boolean | null
  /** R12.19b: nicht bewertet, weil die Ansicht des Zyklus nicht passt (`MotionRequirement.views`). */
  skipped?: 'view'
  /** R12.19b: nur Hinweis, entscheidet nicht (`MotionRequirement.advisory`). */
  advisory?: true
  /** R12.19b: knapp verfehlt bei unsicheren Punkten (`UNCERTAIN_*` in evaluate.ts). */
  uncertain?: true
}

/** Messqualität eines Zyklus. */
export interface CycleQuality {
  /** Bilder mit Körperpunkten zwischen Start und Zählung. */
  frames: number
  /** Mittlere Sichtbarkeit der benötigten Punkte (0..1); null ohne Punkte. */
  visibility: number | null
  /** Überwiegend erkannte Ansicht und ihr Anteil an den eingeordneten Bildern (seit R12.2b auch «oblique»). */
  view: FrameView
  viewShare: number
}

export interface CycleAssessment {
  verdict: CycleVerdict
  /** Grund für «rejected» (das erste nicht erfüllte Merkmal, 'landing' = Abfangen nach einem Sprung) bzw. «unassessable». */
  reason: RequirementId | UnassessableReason | 'landing' | 'partialRep' | null
  requirements: RequirementResult[]
  /** Erreichte Phasen mit Zeitpunkt (s); null ohne Phasenmodell. */
  sequence: { id: PhaseId; t: number }[] | null
  quality: CycleQuality
  /** Anteil erfüllter, messbarer Pflichtmerkmale (0..1); null ohne messbare Merkmale. */
  fulfilment: number | null
  /**
   * R13.22-T: nur bei `reason: 'partialRep'` — Wert und Schwelle des
   * Teilwiederholungsschutzes (`partialRepCheck` in `repCounter.ts`).
   */
  partial?: PartialRepInfo
  /** Perspektivstufe (R12.19a); fehlt bei Bewertungen von vor R12.19a. */
  perspective?: PerspectiveStage
  /**
   * Hinweise als Textschlüssel unter `motionModel.hint.<id>` (8 Sprachen), z. B.
   * nicht erfüllte Hinweis-Merkmale (`advisory`) oder die fehlende Arbeitshand
   * (R12.19b). Leer = keine. Entscheidet nicht über die Zählung.
   */
  hints?: HintId[]
}

/**
 * Wert und Schwelle des Teilwiederholungsschutzes (R13.22-T). Bezug: Umfang
 * dieses Zyklus gegen den Median der Umfänge der bis dahin im Satz gezählten
 * Wiederholungen (Einheit der Zählgröße: Grad oder Prozent).
 */
export interface PartialRepInfo {
  /** Umfang des verworfenen Zyklus. */
  romDeg: number
  /** Bezug: Median der Umfänge der bisher gezählten Wiederholungen des Satzes. */
  refDeg: number
  /** Anzahl der bisher gezählten Wiederholungen, aus denen der Bezug stammt. */
  refReps: number
  /** Anteil des Bezugs, ab dem ein Zyklus zählt (0,5). */
  minShare: number
  /** Schwelle in der Einheit der Zählgröße (`minShare × refDeg`). */
  minDeg: number
}

/** Hinweisschlüssel (R12.19b), Text unter `motionModel.hint.<id>`. */
export type HintId = 'notSeated' | 'hipMoves' | 'workingHandMissing' | 'uncertainPoints'
