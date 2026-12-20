/**
 * Skelettmodul (R12.4) — öffentliche Schnittstelle für Bewegungsmodelle,
 * Biomechanik, Technikfeedback, Lauf- und Sprunganalyse.
 *
 * Beschreibung, Verfahren, Quellen, Grenzen und Entwicklungsstufen:
 * docs/r12/kamera-architektur.md, Abschnitt «Skelettmodul».
 *
 * Rein: kein React, kein DOM, keine MediaPipe-Abhängigkeit.
 */
export * from './landmarks'
export * from './geometry'
export * from './quality'
export * from './segments'
export * from './filter'
export * from './plausibility'
export * from './sides'
export * from './identity'
export * from './tracker'
export * from './angles'
export * from './zeroPhase'
export { median, quantile, mad, mean, rms } from './stats'
