import type { PlanMode } from './planMode'

/**
 * Methodenklassen (Betreiberentscheidung 07; Kriterien und Zuordnung in
 * docs/training/METHODENKLASSEN.md). Drei Angaben bleiben getrennt: Klasse,
 * Herkunft der Zahlen und fachliche Freigabe (`status`). Die Klasse löst nie
 * eine Belastungsempfehlung aus.
 *
 * Rein: kein React, kein Speicher.
 */
export const METHOD_CLASSES = ['proven', 'studied', 'practice', 'configurable', 'experimental'] as const
export type MethodClass = (typeof METHOD_CLASSES)[number]

/** Woher die Zahlen der Vorlage stammen; `none`: die Methode gibt keine vor. */
export type NumberOrigin = 'study' | 'partly' | 'rules' | 'start' | 'none'

export interface MethodSource {
  label: string
  url: string
  /** Nur Hintergrund: die Quelle beschreibt diese Form nicht. */
  background?: boolean
}
type Sources = readonly [MethodSource, ...MethodSource[]]

/** «belegt» verlangt eine fachliche Freigabe, «belegt» und «untersucht» verlangen eine Quelle: das erzwingt schon der Typ. */
export type Classification =
  | { klass: 'proven'; status: 'reviewed'; sources: Sources }
  | { klass: 'studied'; status: 'unreviewed' | 'reviewed'; sources: Sources }
  | { klass: 'practice' | 'configurable' | 'experimental'; status: 'unreviewed' | 'reviewed'; sources: readonly MethodSource[] }

export type Method = Classification & { origin: NumberOrigin }

/** Ein Messverfahren (Nr. 36) ist keine Trainingsmethode: Quelle und Prüfstatus, aber keine Klasse. */
export type Measure = { klass: null; status: 'unreviewed' | 'reviewed'; sources: readonly MethodSource[]; origin: NumberOrigin }

/**
 * Was neu wählbar ist. An den Empfehlungsschalter (`adviceMode`) gebunden sind nur die
 * experimentellen Studienvorlagen; alles andere gibt es in jedem Bau. Gespeichertes und
 * laufende Einheiten fragen hier nicht. `released`: der Betreiber hat genau diese Vorlage
 * zum Selbstwählen geöffnet; das ist keine fachliche Freigabe und ändert die Klasse nicht.
 */
export const methodSelectable = (klass: MethodClass, mode: PlanMode, released = false): boolean => klass !== 'experimental' || released || mode === 'preview'
