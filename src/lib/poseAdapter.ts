/**
 * Modelladapter für einen späteren Wechsel des Posenmodells (R13.22 Punkt 4, vorbereitet, NICHT verdrahtet).
 *
 * Die App rechnet heute nur mit MediaPipe Pose (lite/full, `pose.ts`); dieser Adapter wird von keinem
 * Bildschirm und keinem Zähler benutzt. Er hält fest, an welcher Stelle ein anderes Modell andocken müsste,
 * ohne dass `src/domain` (Zähler, Schwellen) etwas davon merkt:
 *
 *   Modellausgabe (eigenes Punktschema, eigene «Konfidenz»)
 *     → adapter.nachApp(...)       33 MediaPipe-Plätze, Sichtbarkeit auf MediaPipe-Skala
 *     → appLandmarks / stepCounter (unverändert)
 *
 * Warum hier und nicht in den Schwellen: Die App verwirft Punkte unter Sichtbarkeit 0,5
 * (`MIN_VISIBILITY`, `SIGNAL_MIN_VISIBILITY`). Andere Modelle liefern eine anders verteilte Konfidenz;
 * roh übergeben gelten richtige Punkte als «nicht erkannt» (R13.21-C: RTMPose 106 statt 120 von 131).
 * Die Umrechnung gehört deshalb in den Adapter des Modells (docs/r13/r13-21-konfidenz.md §5).
 * Vorgeschlagen ist eine reihenfolgeerhaltende Abbildung mit Grenze bei Konfidenz 0,3
 * (`skaliert`), keine binäre 0/1. Gemessen im Prüfstand: docs/r13/r13-20-modelle.md.
 *
 * Welche Modelle überhaupt in Frage kommen, entscheidet der Betreiber nach R13.20-H (Rechte: K2;
 * LiteHRNet und RTMPose ausdrücklich NICHT fürs Produkt). Die Zuordnung der Punkte ist dieselbe wie im
 * Prüfstand (Ordner «motion-validation», `modelle/schnittstelle.mjs`, `altpose/punktzuordnung.py`).
 *
 * Rein: kein DOM, kein Netz, kein Speicher.
 */
import type { PosePoint3 } from './pose'

/** Konfidenz → Sichtbarkeit auf MediaPipe-Skala (die App verwirft < 0,5). */
export type KonfidenzAbbildung = 'mediapipe' | 'skaliert' | 'schwelle'

/** Grenze der Abbildungen `skaliert`/`schwelle`: Konfidenz 0,3 entspricht Sichtbarkeit 0,5 (R13.21-C). */
export const KONFIDENZ_GRENZE = 0.3

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0)

export function konfidenzZuSichtbarkeit(konfidenz: number, art: KonfidenzAbbildung): number {
  switch (art) {
    case 'mediapipe':
      return clamp01(konfidenz)
    case 'skaliert':
      return clamp01((0.5 * konfidenz) / KONFIDENZ_GRENZE)
    case 'schwelle':
      return konfidenz >= KONFIDENZ_GRENZE ? 1 : 0
  }
}

/** COCO-17 (MoveNet, LiteHRNet, RTMPose-COCO); Halpe-26 hängt 9 Punkte an (Kopf, Hals, Hüftmitte, Füße). */
export const COCO17 = [
  'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear', 'left_shoulder', 'right_shoulder', 'left_elbow',
  'right_elbow', 'left_wrist', 'right_wrist', 'left_hip', 'right_hip', 'left_knee', 'right_knee', 'left_ankle', 'right_ankle',
] as const
export const HALPE26 = [...COCO17, 'head', 'neck', 'hip', 'left_big_toe', 'right_big_toe', 'left_small_toe', 'right_small_toe', 'left_heel', 'right_heel'] as const

/** MediaPipe-Platz → Name im Fremdschema. Nur gleiche oder ähnliche anatomische Punkte; der Rest bleibt leer. */
export const MP33_ZUORDNUNG: Readonly<Record<number, string>> = {
  0: 'nose', 2: 'left_eye', 5: 'right_eye', 7: 'left_ear', 8: 'right_ear',
  11: 'left_shoulder', 12: 'right_shoulder', 13: 'left_elbow', 14: 'right_elbow', 15: 'left_wrist', 16: 'right_wrist',
  23: 'left_hip', 24: 'right_hip', 25: 'left_knee', 26: 'right_knee', 27: 'left_ankle', 28: 'right_ankle',
  29: 'left_heel', 30: 'right_heel', 31: 'left_big_toe', 32: 'right_big_toe',
}

/** Ein Punkt eines Fremdmodells: Bildanteile 0..1 (bezogen auf das ganze Bild) und Konfidenz. */
export interface FremdPunkt {
  x: number
  y: number
  konfidenz: number
}

export type PunktSchema = 'coco17' | 'halpe26'

/**
 * Fremdpunkte → 33 MediaPipe-Plätze. Nicht belegte Plätze: x = y = 0, Sichtbarkeit 0 (die App behandelt sie
 * als «nicht erkannt»). Falsche Punktzahl → null (lieber keine Person als falsch zugeordnete Gelenke).
 */
export function nachMp33(punkte: readonly FremdPunkt[], schema: PunktSchema, art: KonfidenzAbbildung): PosePoint3[] | null {
  const namen: readonly string[] = schema === 'halpe26' ? HALPE26 : COCO17
  if (punkte.length !== namen.length) return null
  const index = new Map(namen.map((n, i) => [n, i]))
  const aus: PosePoint3[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0, presence: 0 }))
  for (const [mp, name] of Object.entries(MP33_ZUORDNUNG)) {
    const i = index.get(name)
    if (i === undefined) continue
    const p = punkte[i]
    const v = konfidenzZuSichtbarkeit(p.konfidenz, art)
    aus[Number(mp)] = { x: p.x, y: p.y, z: 0, visibility: v, presence: v }
  }
  return aus
}

/** Vertrag eines austauschbaren Posenmodells (vorbereitet; heute erfüllt ihn nur MediaPipe über pose.ts). */
export interface PoseModelAdapter {
  /** Kennung wie im Modellkatalog des Prüfstands (Ordner «motion-validation», `modelle/katalog.json`). */
  id: string
  schema: 'mp33' | PunktSchema
  abbildung: KonfidenzAbbildung
  /** Rohausgabe eines Bildes → App-Punkte (33, MediaPipe-Skala) oder null ohne Person. */
  nachApp(roh: readonly FremdPunkt[] | null): PosePoint3[] | null
}

/** Adapter für ein Fremdmodell (z. B. MoveNet, COCO-17) mit der gewählten Konfidenzabbildung. */
export function fremdAdapter(id: string, schema: PunktSchema, abbildung: KonfidenzAbbildung = 'skaliert'): PoseModelAdapter {
  return { id, schema, abbildung, nachApp: (roh) => (roh ? nachMp33(roh, schema, abbildung) : null) }
}
