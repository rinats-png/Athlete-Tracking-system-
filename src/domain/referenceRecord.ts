/**
 * Ablage der Referenzwiederholungen (R12.19c): Datentyp, Grenzen, Auswahl je
 * Übung, Ansicht und Modell. Eigene Blattdatei, nur mit der Listengrenze — der
 * Gerätespeicher (`schema.ts`, `AppDataProvider`) braucht nur das und soll
 * beim Start weder den Zähler noch die Bewegungsmodelle mitladen (wie
 * `feedback/quality.ts`). Rechnen: `referenceReps.ts`.
 */
import { keepWithin } from './listLimit'
/**
 * Fassung der Referenzwiederholungen.
 * - `kydon-refreps-1` (R12.19c): Zähler 1.0.0 ohne Vorverarbeitung; nach dem
 *   Zusammenführen mit R12.19a unter derselben Kennung schon über den
 *   Sitzungsweg — die Kennung trennt beides nicht.
 * - `kydon-refreps-2` (R12.19f): eindeutig über `motionSession` (Zähler
 *   1.1.0, Skelettmodul). Ältere Referenzen bleiben gespeichert, gelten aber
 *   als veraltet: nicht angewandt ({@link referenceFor}), nicht angezeigt
 *   ({@link currentReferences}); eine neue Aufnahme ersetzt sie
 *   ({@link keepReferences}, gleicher Schlüssel).
 */
export const REFERENCE_ALGO = 'kydon-refreps-2'

/** Höchstens so viele Referenzen insgesamt (je Übung, Ansicht und Modell eine). */
export const REFERENCE_MAX = 24

/** Grenzen der Auswahl (technische Annahmen, s. Kopf). */
export const REFERENCE_LIMITS = {
  minReps: 3,
  maxReps: 5,
  /** Umfang weiter als dieser Anteil vom Median der übrigen Versuche: Ausreißer. */
  romDev: 0.25,
  /** Gesamtdauer weiter als dieser Anteil vom Median: Ausreißer. */
  timeDev: 0.5,
  /** Anteil der Bilder einer Wiederholung in der verlangten Ansicht. */
  minViewShare: 0.6,
} as const

export type ReferenceView = 'side' | 'front'

/** Mittelwert mit Messunsicherheit (gleiche Einheit). */
export interface ReferenceStat {
  mean: number
  u: number
}

export interface ReferenceRepsV1 {
  v: 1
  id: string
  createdAt: string
  algo: string
  /** Kamera-Regel (Übung). */
  rule: string
  view: ReferenceView
  /** Modellversion der Punkterkennung (`poseModelId`); null = unbekannt, dann nie verwendet. */
  model: string | null
  unit: 'deg' | 'percent'
  /** Verwendete Wiederholungen und verworfene Versuche. */
  n: number
  rejected: number
  /** Umfang je verwendeter Wiederholung (Reihenfolge der Aufnahme). */
  roms: number[]
  rom: ReferenceStat
  /** Verlauf: Wert in der Ausgangsstellung und am Umkehrpunkt, Anteil des ersten Wegs an der Gesamtdauer. */
  top: ReferenceStat
  bottom: ReferenceStat
  firstShare: ReferenceStat | null
  /** Dauern (s); null ohne bestimmbare Unsicherheit. Konzentrisch/exzentrisch nur bei Regeln mit Richtung. */
  concentricS: ReferenceStat | null
  eccentricS: ReferenceStat | null
  totalS: ReferenceStat | null
  /** Messbedingungen der Aufnahme. */
  fps: number | null
  noise: number | null
}

const keyOf = (r: Pick<ReferenceRepsV1, 'rule' | 'view' | 'model'>) => `${r.rule}|${r.view}|${r.model ?? ''}`

/** Neue Referenz aufnehmen: je Übung, Ansicht und Modell nur die jüngste; jüngste zuerst, höchstens {@link REFERENCE_MAX} — Zusammengeführtes fällt nicht heraus ({@link keepWithin}). */
export function keepReferences(list: readonly ReferenceRepsV1[], next: ReferenceRepsV1): ReferenceRepsV1[] {
  const k = keyOf(next)
  const all = [next, ...list.filter((r) => r.id !== next.id && keyOf(r) !== k)].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
  return keepWithin(all, list.length, REFERENCE_MAX)
}

/** Referenzen der aktuellen Fassung ({@link REFERENCE_ALGO}); veraltete bleiben im Bestand, werden aber weder gezeigt noch angewandt. */
export const currentReferences = (list: readonly ReferenceRepsV1[]): ReferenceRepsV1[] => list.filter((r) => r.algo === REFERENCE_ALGO)

/** Referenz für genau diese Übung, Ansicht und dieses Modell in der aktuellen Fassung; ohne bekanntes Modell keine. */
export function referenceFor(list: readonly ReferenceRepsV1[], rule: string, view: string | null | undefined, model: string | null | undefined): ReferenceRepsV1 | null {
  if (!model || (view !== 'side' && view !== 'front')) return null
  return list.find((r) => r.algo === REFERENCE_ALGO && r.rule === rule && r.view === view && r.model === model) ?? null
}
