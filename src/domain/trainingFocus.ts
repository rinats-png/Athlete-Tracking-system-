import { type ChangeReport } from '@/domain/change'
import type { StoredResult } from '@/lib/store/localStore'
import type { ValidatedFocus } from '@/lib/store/schema'

/**
 * Trainingsschwerpunkte — die Regeln.
 *
 * Ein Schwerpunkt ist ein Befund aus der Diagnostik plus die Anweisung des
 * Trainers dazu. Diese Datei hält fest, was dabei erlaubt ist; sie erzeugt
 * ausdrücklich keinen Inhalt. Es gibt hier keine Übungsvorschläge, keine
 * Trainingsempfehlungen und keine Textbausteine — der Satz kommt vom Trainer
 * (§81: die App behauptet nichts, was sie nicht belegen kann).
 */
import type { FOCUS_PRIORITIES } from './trainingFocusRules'

/**
 * Obergrenze über alles, offen und abgeschlossen. Abgeschlossene bleiben
 * erhalten, weil sie zum Verlauf gehören — aber ein Bestand darf nicht
 * unbegrenzt mitwachsen (§50).
 */
export const FOCUS_HARD_LIMIT = 60

/** Länge des Trainersatzes. Kurz genug, dass er im Bericht ganz steht. */
export const FOCUS_NOTE_MAX = 280
export type FocusPriority = (typeof FOCUS_PRIORITIES)[number]

/** Offene Schwerpunkte, dringendste zuerst; bei gleicher Stufe die ältesten. */
export function activeFocuses(focuses: ValidatedFocus[]): ValidatedFocus[] {
  return focuses
    .filter((focus) => focus.closedAt == null)
    .sort((a, b) => a.priority - b.priority || a.createdAt.localeCompare(b.createdAt))
}

export interface FocusOutcome {
  /**
   * Die jüngste Messung nach Anlage des Schwerpunkts, in einem Test dieser
   * Fähigkeit. Null heisst: seither wurde nichts Passendes gemessen.
   */
  result: StoredResult | null
  /**
   * Die Veränderung dieser Messung gegenüber der vorigen, mit dem typischen
   * Fehler des Athleten. Null, solange es keine Messung gibt.
   */
  change: ChangeReport | null
}

// Erst mit den Bildschirmen gebraucht, steht darum ausserhalb des Startpakets: `trainingFocusRules.ts`.
export { MAX_ACTIVE_FOCUSES, FOCUS_PRIORITIES, closedFocuses, canAddFocus, hasOpenFocusFor, reviewDue, focusOutcome } from './trainingFocusRules'
