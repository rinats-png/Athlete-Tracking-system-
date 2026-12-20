/**
 * Perspektive im Livebetrieb (R12.19a, Punkt 5).
 *
 * - **Stufe** je Bild aus der Ansicht (`motionModels/signals.frameView`, aus
 *   Schultern, Hüfte und Füssen; mit verlässlicher Tiefe aus z) gegen die
 *   Ansicht der Regel — dieselben vier Stufen wie die Zyklusbewertung
 *   (`motionModels/evaluate.perspectiveOf`):
 *   `zuverlaessig` | `eingeschraenkteZusatzwerte` (schräg: gezählt wird, Merkmale,
 *   die aus der Ansicht nicht messbar sind, entfallen und sind als entfallen
 *   markiert) | `eingeschraenktBeobachtbar` (falsche Ansicht) | `nichtBewertbar`.
 * - **Ansichtswechsel im Satz**: eine neue Ansicht gilt erst, wenn sie
 *   `VIEW_HOLD_S` lang ununterbrochen gesehen wird (gleiche Haltezeit wie der
 *   Seitenwechsel des Zählers, `repCounter.SIDE_SWITCH_S`); jeder Wechsel
 *   zwischen gehaltenen Ansichten zählt.
 * - **Korrektur der Aufstellung**: liegen nötige Punkte ausserhalb des Bildes,
 *   sagt `setupFix`, wohin (Bildrand, wie ihn der Nutzer auf dem Schirm sieht;
 *   gespiegelt bei der Frontkamera). Die Ansicht selbst korrigieren die
 *   bestehenden Texte (`workout.camera.viewWrong.*`).
 *
 * Rein: kein React, kein DOM.
 */
import { POSE_INDEX, type BodyPoint, type CameraExercise } from '@/data/cameraExercises'
import { frameView, type FrameView } from '@/domain/motionModels/signals'
import { motionModelFor } from '@/domain/motionModels/models'
import type { PerspectiveStage } from '@/domain/motionModels/types'
import { MIN_VISIBILITY, requiredPoints, SIDE_SWITCH_S, type Landmark } from '@/domain/repCounter'

export type { PerspectiveStage }

/** Haltezeit einer neuen Ansicht (s) — dieselbe wie beim Seitenwechsel des Zählers. */
export const VIEW_HOLD_S = SIDE_SWITCH_S

/**
 * Stufe einer gesehenen Ansicht für eine Regel, wie die Zyklusbewertung sie
 * vergibt (Regel ohne feste Ansicht: immer zuverlässig, sobald erkannt).
 * Schräg: zuverlässig, wenn das Bewegungsmodell schräg trägt
 * (`oblique.assessable`); sonst gezählt mit entfallenen Zusatzwerten nur mit
 * räumlichem Zählwinkel (`spatial`, Verfahren räumlich/adaptiv,
 * `repCounter.obliqueGuard`) — in 2D und ohne Bewegungsmodell nicht.
 */
export function stageFor(rule: CameraExercise, view: FrameView, opt: { spatial?: boolean } = {}): PerspectiveStage {
  if (view === 'unclear') return 'nichtBewertbar'
  if (rule.view === 'any' || view === rule.view) return 'zuverlaessig'
  if (view === 'oblique') {
    const model = motionModelFor(rule.id)
    if (model?.oblique.assessable) return 'zuverlaessig'
    if (model && opt.spatial) return 'eingeschraenkteZusatzwerte'
  }
  return 'eingeschraenktBeobachtbar'
}

export interface PerspectiveState {
  /** Gehaltene Ansicht (null: noch keine). */
  held: FrameView | null
  /** Kandidat für einen Wechsel und seit wann. */
  cand: FrameView | null
  candT: number | null
  changes: number
  /** Bilder je Stufe (nur erkannte Ansichten, gehaltene Ansicht). */
  frames: Record<PerspectiveStage, number>
}

export const startPerspective = (): PerspectiveState => ({ held: null, cand: null, candT: null, changes: 0, frames: { zuverlaessig: 0, eingeschraenkteZusatzwerte: 0, eingeschraenktBeobachtbar: 0, nichtBewertbar: 0 } })

/**
 * Ein Bild: Ansicht bestimmen, Wechsel mit Haltezeit, Stufe der gehaltenen
 * Ansicht. «Unklar» unterbricht keinen Kandidaten und wechselt nichts.
 */
export function stepPerspective(s: PerspectiveState, rule: CameraExercise, t: number, lm: Landmark[] | null, aspect: number, opt: { spatial?: boolean } = {}): { state: PerspectiveState; view: FrameView; stage: PerspectiveStage } {
  const view = frameView(lm, aspect)
  let { held, cand, candT, changes } = s
  if (view !== 'unclear') {
    if (held == null) held = view
    else if (view === held) {
      cand = null
      candT = null
    } else if (view !== cand) {
      cand = view
      candT = t
    } else if (candT != null && t - candT >= VIEW_HOLD_S) {
      held = view
      cand = null
      candT = null
      changes++
    }
  }
  const stage = held == null ? 'nichtBewertbar' : stageFor(rule, held, opt)
  return { state: { held, cand, candT, changes, frames: { ...s.frames, [stage]: s.frames[stage] + 1 } }, view, stage }
}

/** Häufigste Stufe eines Satzes (Gleichstand: die vorsichtigere). */
export function dominantStage(s: PerspectiveState): PerspectiveStage | null {
  const order: PerspectiveStage[] = ['nichtBewertbar', 'eingeschraenktBeobachtbar', 'eingeschraenkteZusatzwerte', 'zuverlaessig']
  let best: PerspectiveStage | null = null
  for (const k of order) if (s.frames[k] > 0 && (best == null || s.frames[k] > s.frames[best])) best = k
  return best
}

/**
 * Korrektur der Aufstellung, wenn nötige Punkte ausserhalb des Bildes liegen
 * (die Erkennung schätzt sie dann mit x/y < 0 oder > 1):
 * - `left`/`right`: an diesem Rand des Bildschirms abgeschnitten — Handy zu
 *   diesem Rand hin rücken oder selbst zur Bildmitte gehen. Der Rand ist der,
 *   den der Nutzer sieht (`mirrored`: Frontkamera, Bild gespiegelt). Für die
 *   Rückkamera (Blick von hinter dem Handy) wie für die Frontkamera (Blick
 *   aufs Handy) zeigt «zum abgeschnittenen Rand des Schirms» dieselbe Richtung
 *   wie die Kamera schwenken muss.
 * - `up`/`down`: oben bzw. unten abgeschnitten.
 * - `back`: oben UND unten abgeschnitten — zu nah.
 * Null: nichts abgeschnitten (fehlende Punkte im Bild sind verdeckt, nicht
 * ausserhalb — dafür gibt es keine Richtung).
 */
export type SetupFix = 'left' | 'right' | 'up' | 'down' | 'back'

export function setupFix(rule: CameraExercise, lm: Landmark[] | null, mirrored: boolean): SetupFix | null {
  if (!lm) return null
  let left = 0
  let right = 0
  let top = 0
  let bottom = 0
  for (const p of requiredPoints(rule) as BodyPoint[]) {
    const pts = POSE_INDEX[p].map((i) => lm[i]).filter((q): q is Landmark => q != null && Number.isFinite(q.x) && Number.isFinite(q.y))
    // Eine Seite sichtbar im Bild genügt (wie `missingPoints`).
    if (pts.some((q) => (q.visibility ?? 0) >= MIN_VISIBILITY && q.x >= 0 && q.x <= 1 && q.y >= 0 && q.y <= 1)) continue
    for (const q of pts) {
      if (q.x < 0) left++
      else if (q.x > 1) right++
      if (q.y < 0) top++
      else if (q.y > 1) bottom++
    }
  }
  if (top > 0 && bottom > 0) return 'back'
  if (left > 0 || right > 0) {
    const rawLeft = left >= right
    return rawLeft !== mirrored ? 'left' : 'right'
  }
  if (top > 0) return 'up'
  if (bottom > 0) return 'down'
  return null
}
