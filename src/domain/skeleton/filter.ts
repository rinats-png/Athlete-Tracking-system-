/**
 * Skelettmodul: gelenkspezifische Glättung mit dem One-Euro-Filter.
 *
 * VERFAHREN: Casiez, G., Roussel, N., Vogel, D. (2012). «1€ Filter: A Simple
 * Speed-based Low-pass Filter for Noisy Input in Interactive Systems».
 * Proceedings of CHI 2012, S. 2527–2530, doi:10.1145/2207676.2208639.
 * Ein Tiefpass erster Ordnung, dessen Grenzfrequenz mit der (selbst
 * geglätteten) Geschwindigkeit steigt: in Ruhe stark glätten (wenig
 * Zittern), in schneller Bewegung wenig (wenig Verzögerung). Umsetzung wie
 * Algorithmus 1 der Arbeit: Ableitung aus dem neuen Wert und dem letzten
 * GEFILTERTEN Wert, α = 1 / (1 + τ/Δt) mit τ = 1 / (2π·f_c),
 * f_c = f_min + β·|ẋ|. Δt aus den echten Bildzeitpunkten (die Kamera im
 * Browser liefert keine feste Bildrate).
 *
 * MASSSTAB: Die Geschwindigkeit geht in Rumpflängen je Sekunde ein (`scale` =
 * Rumpflänge in denselben Einheiten wie die Koordinate). So hängt β nicht
 * davon ab, wie weit die Person von der Kamera steht.
 *
 * PARAMETER sind ERKENNUNGSPARAMETER, keine Norm: Sie legen fest, wie viel
 * Zittern gegen wie viel Verzögerung getauscht wird. Die Vorgaben unten sind
 * an künstlichen Bewegungen abgestimmt (`tests/skeletonFilter.spec.ts`,
 * Vorgehen nach Casiez et al.: erst f_min in Ruhe, dann β gegen Verzögerung)
 * und nicht an echten Aufnahmen geprüft (Entwicklungsstufe 3).
 *
 * KAUSAL: Der Filter sieht nur Vergangenes — für die Live-Anzeige und
 * Live-Rückmeldung. Er halbiert das Zittern in Ruhe, verzögert aber in
 * schneller Bewegung (künstlich: Fehler an Hand und Fuß bis rund das
 * Doppelte des ungefilterten Rauschens). Für MESSWERTE (Winkelverläufe,
 * Umkehrpunkte) darum die ungefilterten, geprüften Lagen (`measured` im
 * Tracker) und die zweiseitige Glättung (`domain/smoothing.ts`) nehmen.
 *
 * DOPPELT GLÄTTEN VERMEIDEN: Ob der Pose Landmarker im VIDEO-Modus intern
 * schon glättet, ist hier nicht geprüft (MediaPipe enthält eine
 * Landmarken-Glättung; ob und wie sie in tasks-vision 1.1.0 wirkt, ist am
 * Gerät zu messen, s. docs/r12/kamera-architektur.md). Darum ist die
 * Glättung im Tracker abschaltbar (`smooth`).
 *
 * Rein: kein React, kein DOM, keine Uhr.
 */
import { LANDMARK_NAMES, LM } from './landmarks'

export interface OneEuroParams {
  /** Grenzfrequenz in Ruhe (Hz). Kleiner = ruhiger, aber träger. */
  minCutoffHz: number
  /** Anstieg der Grenzfrequenz je Rumpflänge/s. Größer = weniger Verzögerung in Bewegung. */
  beta: number
  /** Grenzfrequenz für die Glättung der Ableitung (Hz). Casiez et al.: 1 Hz. */
  dCutoffHz: number
}

export interface OneEuroState {
  /** Letzter gefilterter Wert. */
  x: number
  /** Letzte geglättete Ableitung (Einheiten/s). */
  dx: number
  t: number
}

const alpha = (cutoffHz: number, dt: number): number => {
  const tau = 1 / (2 * Math.PI * cutoffHz)
  return 1 / (1 + tau / dt)
}

/**
 * Ein Schritt. Erster Wert oder `state` null: unverändert übernommen.
 * Gleiche oder frühere Zeit als zuletzt: kein Schritt, alter Wert.
 */
export function oneEuroStep(state: OneEuroState | null, t: number, x: number, p: OneEuroParams, scale = 1): { state: OneEuroState; value: number } {
  if (!state || !Number.isFinite(state.x)) return { state: { x, dx: 0, t }, value: x }
  const dt = t - state.t
  if (!(dt > 0)) return { state, value: state.x }
  const rawDx = (x - state.x) / dt
  const dx = state.dx + alpha(p.dCutoffHz, dt) * (rawDx - state.dx)
  const cutoff = p.minCutoffHz + (p.beta * Math.abs(dx)) / (scale > 0 ? scale : 1)
  const value = state.x + alpha(cutoff, dt) * (x - state.x)
  return { state: { x: value, dx, t }, value }
}

/** Filterklassen: Rumpf bewegt sich langsam und gleichmäßig, Hände und Füße schnell. */
export type FilterClass = 'head' | 'torso' | 'limb' | 'distal'

export const FILTER_CLASS_OF: readonly FilterClass[] = LANDMARK_NAMES.map((n, i) => {
  if (i <= LM.mouthRight) return 'head'
  if (i === LM.leftShoulder || i === LM.rightShoulder || i === LM.leftHip || i === LM.rightHip) return 'torso'
  if (n.includes('Elbow') || n.includes('Knee')) return 'limb'
  return 'distal'
})

/**
 * Vorgaben je Klasse (Erkennungsparameter). Abgestimmt an künstlichen
 * Signalen (`tests/skeletonFilter.spec.ts`, Annahme: Rauschen σ = 0,03
 * Rumpflängen, 30 Bilder/s): je Klasse die Einstellung mit dem kleinsten
 * Fehler in einer typischen Bewegung der Klasse unter der Nebenbedingung,
 * dass das Zittern in Ruhe höchstens halb so groß bleibt wie das angenommene σ.
 * Ergebnis: Rumpf und Kopf ruhig (f_min 1 Hz, β 5, Ableitung 1 Hz),
 * Gliedmaßen schneller nachgeführt (f_min 0,5 Hz, β 3, Ableitung 4 Hz).
 * Einheiten: Hz bzw. 1/(Rumpflänge/s). Kein Messwert über Menschen.
 */
export const DEFAULT_FILTER: Record<FilterClass, OneEuroParams> = {
  head: { minCutoffHz: 1, beta: 5, dCutoffHz: 1 },
  torso: { minCutoffHz: 1, beta: 5, dCutoffHz: 1 },
  limb: { minCutoffHz: 0.5, beta: 3, dCutoffHz: 4 },
  distal: { minCutoffHz: 0.5, beta: 3, dCutoffHz: 4 },
}

/** Filterzustand eines Punkts: je Koordinate einer (z nur, wenn geliefert). */
export interface PointFilter {
  x: OneEuroState | null
  y: OneEuroState | null
  z: OneEuroState | null
}

export const emptyPointFilter = (): PointFilter => ({ x: null, y: null, z: null })

/** Einen Punkt filtern (gleiche Einheiten wie `scale`). */
export function filterPoint(f: PointFilter, t: number, p: { x: number; y: number; z: number | null }, params: OneEuroParams, scale: number): { filter: PointFilter; value: { x: number; y: number; z: number | null } } {
  const fx = oneEuroStep(f.x, t, p.x, params, scale)
  const fy = oneEuroStep(f.y, t, p.y, params, scale)
  const fz = p.z == null ? null : oneEuroStep(f.z, t, p.z, params, scale)
  return { filter: { x: fx.state, y: fy.state, z: fz?.state ?? null }, value: { x: fx.value, y: fy.value, z: fz?.value ?? null } }
}
