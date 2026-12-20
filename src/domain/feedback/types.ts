/**
 * Typen der Technikfeedback-Engine (R12.8, docs/r12/technikfeedback.md).
 *
 * Drei Ebenen bleiben getrennt (wie im Vertrag `domain/biomech/types.ts`):
 * - AUFNAHME: Kamera, Sichtbarkeit, Licht — sagt, warum nicht ausgewertet
 *   werden kann. Kein Urteil über die Bewegung.
 * - BEOBACHTUNG: Veränderung gegen eine eigene Referenz (Satzbeginn,
 *   frühere Einheit), nur «über dem Messfehler». Beschreibt, was gemessen
 *   wurde, sagt nie «falsch».
 * - FACHLICHES TECHNIKURTEIL: nur mit belegter Regel (Quelle) und
 *   Prüfstatus; ungeprüft nur im Vorschaubau (CLAUDE.md Regel 11).
 *
 * Rein: kein React, keine Kamera, keine Uhr, kein Speicher.
 */
import type { BodyPoint } from '@/data/cameraExercises'
import type { ReviewState } from '@/domain/trainingTypes'
import type { DevelopmentStage } from '@/domain/motionModels/types'

export type HintKind = 'capture' | 'safety' | 'observation' | 'technique'

/** Kanal: Bild (Überlagerung im Kamerabild bzw. Zusammenfassung), Ton, Sprache. */
export type HintChannel = 'visual' | 'tone' | 'speech'

/** Zeitpunkt: während des Satzes, in der Pause, nach dem Satz (Zusammenfassung). */
export type HintMoment = 'inSet' | 'rest' | 'afterSet'

/** Feste Hinweise des Katalogs; Technikurteile tragen die Kennung ihres Kriteriums (`tech.<id>`). */
export type CatalogHintId =
  | 'capture.light'
  | 'capture.viewSide'
  | 'capture.viewFront'
  | 'capture.visibility'
  | 'capture.fewFrames'
  | 'obs.romReduced'
  | 'obs.romIncreased'
  | 'obs.tempoSlower'
  | 'obs.sideDiff'
  | 'obs.romLowerThanBefore'
  | 'obs.romHigherThanBefore'
  | 'obs.tempoLowerThanBefore'
  | 'obs.tempoHigherThanBefore'

export type HintId = CatalogHintId | `tech.${string}`

/** Bestätigung: so viele aufeinanderfolgende Wiederholungen bzw. Zyklen — oder Sekunden ohne Unterbrechung. */
export type Confirm = { reps: number } | { seconds: number }

/**
 * Ein Eintrag des Hinweiskatalogs. Jede Zahl trägt eine Begründung (`why`);
 * keine ist eine Norm über Menschen.
 */
export interface HintSpec {
  id: HintId
  version: string
  kind: HintKind
  /** Woher der Auslöser kommt (Doku und Prüffall). */
  source: 'cycle' | 'rep' | 'repFeatures' | 'observation' | 'quality' | 'criterion' | 'history'
  /** Auslöser in Worten (Doku, kein Oberflächentext). */
  trigger: string
  /**
   * Mindestqualität der belegenden Messung (0–1). 0 = keine Bedingung:
   * Aufnahmehinweise melden gerade, dass die Qualität fehlt.
   */
  minQuality: number
  /** Nur, wenn die Abweichung über dem Messfehler liegt (Regel 7). */
  beyondError: boolean
  confirm: Confirm
  /** Ruhezeit in Sekunden, bevor derselbe Hinweis wieder kommt; Infinity = höchstens einmal je Satz. */
  cooldownS: number
  /** Höher geht vor. */
  priority: number
  /** Konfliktgruppe: in einer Gruppe nie zwei Hinweise nacheinander innerhalb der Ruhezeit des ersten. */
  group: string
  channels: HintChannel[]
  moments: HintMoment[]
  /** Entwicklungsstufe 0–6 (Briefing R12). */
  stage: DevelopmentStage
  /** Prüfstatus der fachlichen Regel; nur bei Technikurteilen. */
  review?: ReviewState
  /** Begründung der Schwellen (Doku). */
  why: string
  /** Schlüssel des Oberflächentexts (i18n, ohne Endung `Uncertain`). */
  textKey: string
}

/** Textbausteine eines Hinweises: Zahlen roh (die Oberfläche formatiert), Körperpunkte als Kennungen. */
export interface HintParams {
  parts?: BodyPoint[]
  percent?: number
  band?: number
  delta?: number
  u?: number
  n?: number
  criterion?: string
  feature?: string
  /** Datum der Vergleichseinheit (ISO). */
  date?: string
}

/** Ein erkannter Hinweis, noch nicht geplant. */
export interface HintCandidate {
  id: HintId
  /** Bestätigungen: Wiederholungen bzw. Zyklen in Folge oder Sekunden (je nach `HintSpec.confirm`). */
  confirmations: number
  /** Schlechteste Messqualität der belegenden Wiederholungen (0–1); null = unbekannt bzw. nicht anwendbar. */
  quality: number | null
  /** Über dem Messfehler? null = nicht anwendbar (Aufnahme, Ja/Nein-Kriterium). */
  beyondError: boolean | null
  /** Über dem Messfehler, aber höchstens um das Doppelte: der Text sagt «vermutlich». */
  uncertain: boolean
  /** Belegende Wiederholungen (Index) — bei Zyklen ohne Zählung leer. */
  reps: number[]
  /** Zeitpunkt der letzten Belegung (s, Zeitbasis des Zählers). */
  at: number
  /** Körperpunkte, die die Überlagerung hervorhebt. */
  points: BodyPoint[]
  params: HintParams
  /** Prüfstatus (Technikurteile). */
  review?: ReviewState
}

/** Ein geplanter, auszugebender Hinweis. */
export interface PlannedHint {
  id: HintId
  kind: HintKind
  moment: HintMoment
  /** Kanäle nach Einstellung; leer gibt es nicht (dann wird nicht geplant). */
  channels: HintChannel[]
  at: number
  priority: number
  textKey: string
  uncertain: boolean
  points: BodyPoint[]
  params: HintParams
  /** Ungeprüftes Technikurteil (nur Vorschau): die Oberfläche kennzeichnet es. */
  unreviewed: boolean
}

/** Warum ein Hinweis zurückgehalten wurde (Prüffälle, Doku). */
export type HoldReason =
  | 'unknown'
  | 'unconfirmed'
  | 'quality'
  | 'withinError'
  | 'unreviewed'
  | 'moment'
  | 'heavy'
  | 'captureFirst'
  | 'conflict'
  | 'cooldown'
  | 'gap'
  | 'limit'
  | 'noChannel'

export interface HeldHint {
  id: HintId
  reason: HoldReason
}

/** Einstellungen (Gerät bzw. Sitzung): Ton und Sprache standardmäßig aus. */
export interface FeedbackSettings {
  visual: boolean
  tone: boolean
  speech: boolean
}

export const DEFAULT_SETTINGS: FeedbackSettings = { visual: true, tone: false, speech: false }

/** Belastung im Satz: «heavy» = im Satz nur Aufnahme- und Sicherheitshinweise. */
export type Strain = 'heavy' | 'normal'
