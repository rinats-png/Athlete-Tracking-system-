/**
 * Biomechanik (R12.6): Wiederholungen der Beinübungen in der FRONTANSICHT.
 *
 * Der Zähler (`repCounter`) zählt Kniebeuge und Ausfallschritt seitlich über
 * den Kniewinkel. Von vorn zeigt der Oberschenkel in der Tiefe zur Kamera,
 * der Kniewinkel im Bild bleibt klein — der Zähler zählt dann nichts. Die
 * frontalen Merkmale (`knee_fppa`, `knee_sep`, `hip_shift`, `pelvis_tilt`)
 * brauchen aber Wiederholungen aus genau dieser Ansicht.
 *
 * Diese Hilfe zählt mit derselben Logik wie der Zähler (`stepReps`:
 * Hysterese, gezählt bei 80 % des Rückwegs, Phasen, Zeiten) eine Größe, die
 * von vorn gut sichtbar ist: die Höhe der Hüftmitte über der Knöchelmitte in
 * Prozent der Rumpflänge (Rumpflänge: 0,9-Quantil der letzten Bilder, also
 * aufrecht und unverkürzt).
 *
 * Sie ersetzt den Zähler NICHT: Anzeige und Satzergebnis bleiben beim Zähler
 * (seitlich). Sie dient nur dazu, frontale Merkmale Wiederholungen
 * zuzuordnen (`collectNewReps(bio, frontState.reps.reps)`).
 *
 * Rein: kein React, kein DOM.
 */
import { CAMERA_EXERCISE_BY_ID, type CameraExercise } from '@/data/cameraExercises'
import { settleReps, startReps, stepReps, type Landmark, type RepState } from '@/domain/repCounter'
import { quantile } from '@/domain/skeleton'
import { BIO_INDEX, MIN_POINT_VISIBILITY } from './frame'

/** Regeln, deren frontale Merkmale Wiederholungen aus der Frontansicht brauchen. */
export const FRONT_REP_RULES: readonly string[] = ['back_squat', 'front_squat', 'thruster', 'lunge']

/**
 * Mindestweg der Hüfte (Prozent der Rumpflänge), damit eine Wiederholung
 * zählt. Erkennungsschwelle dieses Pakets (Annahme, ungeprüft), kein
 * Körpermaß und keine Norm: rund ein Viertel Rumpflänge, deutlich über dem
 * Rauschen der Punkte und unter dem Weg einer halben Kniebeuge.
 */
export const FRONT_MIN_DROP_PERCENT = 25

/** Anzahl Rumpflängen im Gedächtnis für den Maßstab. */
const TRUNK_KEEP = 150

export interface FrontRepState {
  rule: CameraExercise
  /** Zählregel für `stepReps`: Hüfthöhe statt Kniewinkel, ohne Bedingungen. */
  pseudo: CameraExercise
  reps: RepState
  trunks: number[]
}

export function startFrontReps(rule: CameraExercise | string): FrontRepState {
  const r = typeof rule === 'string' ? CAMERA_EXERCISE_BY_ID.get(rule) : rule
  if (!r) throw new Error(`Unbekannte Kamera-Regel: ${String(rule)}`)
  const pseudo: CameraExercise = { ...r, id: `${r.id}:front`, view: 'front', direction: 'flex', minAmplitudeDeg: FRONT_MIN_DROP_PERCENT, conditions: [], record: [], criteria: [] }
  return { rule: r, pseudo, reps: startReps(), trunks: [] }
}

const ok = (l: Landmark | undefined): l is Landmark => l != null && Number.isFinite(l.x) && Number.isFinite(l.y) && (l.visibility ?? 1) >= MIN_POINT_VISIBILITY

function midOf(lm: readonly Landmark[], name: 'hip' | 'shoulder' | 'ankle', aspect: number): { x: number; y: number } | null {
  const a = lm[BIO_INDEX[name][0]]
  const b = lm[BIO_INDEX[name][1]]
  if (!ok(a) || !ok(b)) return null
  return { x: ((a.x + b.x) / 2) * aspect, y: (a.y + b.y) / 2 }
}

/** Ein Bild: Hüfthöhe über der Knöchelmitte (Prozent der Rumpflänge) zählen. */
export function stepFrontReps(state: FrontRepState, t: number, landmarks: readonly Landmark[] | null, aspect = 1): FrontRepState {
  if (!landmarks) return { ...state, reps: stepReps(state.reps, t, null, state.pseudo) }
  const h = midOf(landmarks, 'hip', aspect)
  const s = midOf(landmarks, 'shoulder', aspect)
  const a = midOf(landmarks, 'ankle', aspect)
  let trunks = state.trunks
  if (h && s) {
    const tr = Math.hypot(s.x - h.x, s.y - h.y)
    if (tr > 1e-6) trunks = trunks.length >= TRUNK_KEEP ? [...trunks.slice(trunks.length - TRUNK_KEEP + 1), tr] : [...trunks, tr]
  }
  const ref = trunks.length >= 3 ? quantile(trunks, 0.9) : null
  const height = h && a && ref ? ((a.y - h.y) / ref) * 100 : null
  return { ...state, trunks, reps: stepReps(state.reps, t, height, state.pseudo) }
}

/** Satzende: wartende Zyklen abschließen. */
export function finishFrontReps(state: FrontRepState): FrontRepState {
  return { ...state, reps: settleReps(state.reps) }
}
