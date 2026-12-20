/**
 * Gemeinsamer Vertrag der R12-Pakete Biomechanik (R12.6), Kalibrierung (R12.7),
 * Technikfeedback (R12.8) und Bewegungsdaten (R12.9).
 *
 * Nur additive Änderungen (neue optionale Felder, neue Werte in Aufzählungen);
 * jede Änderung im Paketbericht nennen. Rein: keine Abhängigkeit zu React, Netz
 * oder Speicher.
 *
 * Drei Ebenen bleiben getrennt:
 * - Messwert (`FeatureValue`): was die Kamera misst, mit Unsicherheit und Qualität.
 * - Beobachtete Abweichung (`Observation`): Veränderung gegen eine eigene Referenz
 *   des Athleten, nur «über dem Messfehler» oder nicht.
 * - Fachliche Bewertung: nur mit belegter, geprüfter Regel; nicht Teil dieses Vertrags.
 */
import type { DevelopmentStage } from '@/domain/motionModels/types'

export type { DevelopmentStage }

/**
 * Algorithmusversion der Kalibrierung (`CalibrationRecordV1.algo`). Steht hier,
 * im Vertrag ohne Laufzeit-Importe, damit der Gerätespeicher (`motionRecord`)
 * sie prüfen kann, ohne die Biomechanik in das Startpaket zu ziehen.
 *
 * - `kydon-biomech-cal-1` (R12.7): Rohpunkte der Erkennung.
 * - `kydon-biomech-cal-2` (R12.19f): Punkte über die Vorverarbeitung
 *   (`motionPipeline`, Skelettmodul: Seitenzuordnung, verworfene Punkte) wie
 *   der Zähler seit R12.19a; Umfang, Seitenunterschied und Tempo der
 *   Referenzwiederholungen aus dem Zähler 1.1.0 (`MOTION_ALGO_VERSION`).
 *   Ältere Datensätze bleiben gespeichert, gelten aber als veraltet und
 *   werden nicht mehr angewandt (`latestCalibration`).
 */
export const CALIBRATION_ALGO = 'kydon-biomech-cal-2'

/** Kameraansicht, für die ein Merkmal gilt bzw. in der gemessen wurde. */
export type BiomechView = 'side' | 'front' | 'oblique'

export type BodySide = 'L' | 'R'

/** Ein gemessener Wert eines biomechanischen Merkmals für eine Wiederholung. */
export interface FeatureValue {
  /** Kennung aus dem Merkmalskatalog (`src/domain/biomech`). */
  id: string
  value: number
  /** Grad, Sekunden, Verhältnis (dimensionslos) oder relativ zur Rumpflänge. */
  unit: 'deg' | 's' | 'ratio' | 'rel'
  /** Unsicherheit ± in derselben Einheit (Rauschen, Bildrate, Ansicht). */
  u: number
  /** Messqualität 0–1 (Sichtbarkeit, Ansicht, Bildabdeckung der Wiederholung). */
  quality: number
  side?: BodySide
}

export type FeatureUnavailableReason = 'view' | 'occluded' | 'lowVisibility' | 'fewFrames' | 'calibration' | 'other'

export interface FeatureUnavailable {
  id: string
  reason: FeatureUnavailableReason
}

/** Merkmale einer gezählten Wiederholung. */
export interface RepFeatures {
  /** Index der Wiederholung im Satz (wie `Rep.index` in `repCounter.ts`). */
  rep: number
  features: FeatureValue[]
  unavailable: FeatureUnavailable[]
}

/** Beobachtete Abweichung gegen eine eigene Referenz – kein Urteil, keine Diagnose. */
export interface Observation {
  featureId: string
  reference: 'setStart' | 'calibration' | 'previousSession'
  /** Veränderung gegen die Referenz, in der Einheit des Merkmals. */
  delta: number
  /** true nur, wenn |delta| die Messunsicherheit beider Seiten übersteigt. */
  beyondError: boolean
  /** Wiederholungen, an denen die Abweichung beobachtet wurde. */
  reps: number[]
  side?: BodySide
}

/**
 * Optionale individuelle Kalibrierung (R12.7), gespeichert von R12.9.
 * Schlüssel der Tabellen sind Merkmals- bzw. Segmentkennungen; Merkmale je Übung
 * als `<regel>:<merkmal>`.
 */
export interface CalibrationRecordV1 {
  v: 1
  id: string
  /** ISO-Zeitpunkt. */
  createdAt: string
  /** Algorithmusversion der Kalibrierung. */
  algo: string
  view: BiomechView
  /** Grober Abstand: Rumpflänge in Bildhöhen (0–1); null = unbekannt. */
  distance: number | null
  /** Segmentlängen relativ zur Rumpflänge, z. B. `thigh`, `shank`, `upperArm`, `forearm`. */
  segments: Record<string, number>
  /** Gelenkwinkel in neutraler Stellung (Grad). */
  neutral: Record<string, number>
  /** Individueller Bewegungsumfang (Einheit des Merkmals). */
  rom: Record<string, { min: number; max: number }>
  /** Seitenunterschied der Referenz (R − L, Einheit des Merkmals). */
  sideDiff: Record<string, number>
  /** Referenzdauer einer Wiederholung je Regel (s). */
  tempo: Record<string, number>
  /** Gesamtqualität 0–1. */
  quality: number
}
