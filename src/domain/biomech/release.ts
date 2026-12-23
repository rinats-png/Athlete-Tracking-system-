/**
 * Biomechanik (R12.19i): Freigabe je Merkmal und Übung — was die reguläre
 * Nutzeransicht als Messwert zeigen darf.
 *
 * Grund: Lagen aus Punkten verschiedener Tiefe (Hand ↔ Fuß) haben in der
 * künstlichen Prüfung mit Perspektive systematische Abweichungen außerhalb
 * der nachgewiesenen Unsicherheit u (docs/r12/biomechanik.md § 8). Solange
 * das gilt, werden sie weiter berechnet und gespeichert (`RepFeatures`,
 * Bewegungsdaten), aber nur im Prüfmodus gezeigt — dort mit der gemessenen
 * Abweichung und ihren Bedingungen.
 *
 * Status:
 * - `verlaesslich`: in allen künstlichen Prüfungen innerhalb u (Stufe 3;
 *   keine Aussage über Genauigkeit an echten Menschen).
 * - `eingeschraenkt`: innerhalb u nur unter genannten Bedingungen; die
 *   Nutzeransicht zeigt den Wert nur mit diesen Bedingungen.
 * - `nurPruefmodus`: gemessene Abweichung außerhalb u; die Nutzeransicht
 *   zeigt den Wert nicht als Messwert.
 *
 * Die Zahlen unten sind gemessen (künstliche Figur, `tests/biomechRelease.spec.ts`
 * prüft sie nach), keine Annahmen. Rein: kein React, kein DOM, kein Speicher.
 */
import type { RepFeatures } from './types'

export type FeatureStatus = 'verlaesslich' | 'eingeschraenkt' | 'nurPruefmodus'

/** Ursachen der Abweichung (Schlüssel für die Texte). */
export type DeviationCause = 'depthPlane' | 'depthDiff' | 'lateralOffset' | 'cameraHeight' | 'handNotBar'

/** Bedingung, unter der die Abweichung gemessen bzw. u eingehalten wurde. */
export interface DeviationConditions {
  /** Kameraabstände (m), an denen gemessen wurde. */
  distanceM: readonly [number, number]
  /** Ansicht. */
  view: 'side'
  /** Nur künstliche Figur (Stufe 3), keine realen Aufnahmen. */
  synthetic: true
}

export interface FeatureRelease {
  featureId: string
  ruleId: string
  status: FeatureStatus
  /**
   * Größte gemessene Abweichung gegen die Wahrheit in Prozent (mit Vorzeichen),
   * nach der Korrektur von R12.19i, über alle geprüften Aufstellungen.
   */
  maxDeviationPct: number
  /** Davon bei seitlicher Kamera, Hüfthöhe, 4 m (der Befund von R12.R). */
  deviationAt4mPct: number
  causes: readonly DeviationCause[]
  conditions: DeviationConditions
}

const COND: DeviationConditions = { distanceM: [2.5, 6], view: 'side', synthetic: true }

/**
 * Freigaben, die vom Standard (`verlaesslich`) abweichen. Jede Zeile ist
 * belegt durch die Messung in docs/r12/biomechanik.md § 8 und den Prüffall
 * `tests/biomechRelease.spec.ts`.
 */
export const FEATURE_RELEASES: readonly FeatureRelease[] = [
  // Hand ↔ Mittelfuß: auch nach der Bezugsebene außerhalb u, sobald die Kamera
  // nicht genau auf Höhe der Füße steht, schräg filmt oder die Hand seitlich
  // aus der Körperebene geht (Kettlebell).
  { featureId: 'hand_foot_x_max', ruleId: 'deadlift', status: 'nurPruefmodus', maxDeviationPct: 56, deviationAt4mPct: -1, causes: ['depthDiff', 'lateralOffset', 'handNotBar'], conditions: COND },
  { featureId: 'hand_foot_x_max', ruleId: 'hip_hinge', status: 'nurPruefmodus', maxDeviationPct: -11, deviationAt4mPct: 1, causes: ['depthDiff', 'lateralOffset', 'handNotBar'], conditions: COND },
  { featureId: 'hand_foot_x_max', ruleId: 'kettlebell_swing', status: 'nurPruefmodus', maxDeviationPct: 15, deviationAt4mPct: 6, causes: ['depthDiff', 'lateralOffset', 'handNotBar'], conditions: COND },
  // Waagerechter Hantelweg: mit der Bezugsebene der kameranahen Seite in u bei
  // seitlicher Kamera auf Hüfthöhe (2,5–6 m, auch längs versetzt und 20° schräg);
  // mit der Kamera deutlich über oder unter der Hüfte nicht immer. Die größte
  // Abweichung (−10 / −12 %) entsteht bei 20° schräger Kamera und liegt dort
  // noch in u, weil u den Blickwinkel enthält.
  { featureId: 'bar_path_x', ruleId: 'deadlift', status: 'eingeschraenkt', maxDeviationPct: -10, deviationAt4mPct: -1, causes: ['cameraHeight', 'handNotBar'], conditions: COND },
  { featureId: 'bar_path_x', ruleId: 'hip_hinge', status: 'eingeschraenkt', maxDeviationPct: -12, deviationAt4mPct: -2, causes: ['cameraHeight', 'handNotBar'], conditions: COND },
]

const KEY = (featureId: string, ruleId: string) => `${ruleId}:${featureId}`

/**
 * Nur im Prüfmodus, ohne gemessene Abweichungszahl: Seitenvergleich am
 * Ellbogen bei Klimmzug, Latzug und Schulterdrücken. Liegen die Arme nicht in der
 * Bildebene (beim Drücken: nicht ganz gestreckt, Ellbogen vor dem Körper),
 * zeigt eine schräge Kamera an symmetrischer Bewegung einen Seitenunterschied
 * außerhalb u, auch mit Frontkalibrierung (eigene Rechnung mit künstlichen
 * Körpern, `tests/biomech.spec.ts`).
 */
const LOCKED = new Set(['pull_up', 'lat_pulldown', 'shoulder_press'].flatMap((r) => ['elbow_flex_turn_lr', 'elbow_flex_diff'].map((f) => KEY(f, r))))
const BY_KEY = new Map(FEATURE_RELEASES.map((r) => [KEY(r.featureId, r.ruleId), r]))

/** Gemessene Freigabe eines Merkmals in einer Übung (Regel); ohne Eintrag `null`. */
export function featureRelease(featureId: string, ruleId: string): FeatureRelease | null {
  return BY_KEY.get(KEY(featureId, ruleId)) ?? null
}

export function featureStatus(featureId: string, ruleId: string): FeatureStatus {
  const id = baseFeatureId(featureId)
  if (LOCKED.has(KEY(id, ruleId))) return 'nurPruefmodus'
  return featureRelease(id, ruleId)?.status ?? 'verlaesslich'
}

/** Abgeleitete Werte (`<id>.rel`, `<id>.cal`) folgen dem Grundmerkmal. */
export const baseFeatureId = (id: string): string => id.replace(/\.(rel|cal)$/, '')

export type FeatureAudience = 'nutzer' | 'pruefmodus'

/** Darf die Ansicht den Wert zeigen? Im Prüfmodus immer (mit Kennzeichnung). */
export const featureVisible = (featureId: string, ruleId: string, audience: FeatureAudience): boolean => audience === 'pruefmodus' || featureStatus(featureId, ruleId) !== 'nurPruefmodus'

/**
 * Merkmale je Wiederholung für eine Ansicht: in der Nutzeransicht ohne die
 * Merkmale, die nur im Prüfmodus gezeigt werden (auch nicht als Grundlage von
 * Hinweisen oder Beobachtungen). Gespeichert wird weiter alles.
 */
export function repFeaturesFor(list: readonly RepFeatures[], ruleId: string, audience: FeatureAudience): RepFeatures[] {
  if (audience === 'pruefmodus') return [...list]
  return list.map((r) => ({ ...r, features: r.features.filter((f) => featureVisible(f.id, ruleId, audience)), unavailable: r.unavailable.filter((f) => featureVisible(f.id, ruleId, audience)) }))
}
