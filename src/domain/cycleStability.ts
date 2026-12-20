/**
 * Zyklus-Ruhe (R13.22-S): Scheinwiederholungen durch wechselnde Körperseiten und
 * falsch geschätzte Gelenkpunkte.
 *
 * Problem: Springt die Schätzung zwischen zwei Körperseiten oder wandern die Punkte einer
 * verdeckten Seite, entsteht im Zählwinkel eine Bewegung, die es nicht gibt. Der Zähler
 * sieht darin einen Zyklus, auch bei einer Person, die still steht (Prüfstand R13.22-S:
 * 20–54 Scheinwiederholungen je 60 s in Ruhe, nur mit Seitenflackern).
 *
 * Merkmal solcher Zyklen (docs/r13/r13-22-scheinwiederholungen.md): kleiner Umfang (unter
 * dem doppelten Mindestumfang der Regel) UND unruhiger Verlauf — entweder ein Quellenwechsel
 * der Körperseite mit einem Sprung im Rohwinkel, oder ein Weg, der weit länger ist als
 * hin und zurück (Weg-Effizienz unter 0,8) mit mindestens zwei Richtungswechseln.
 * Echte Wiederholungen haben ein Vielfaches des Mindestumfangs und einen geraden Verlauf.
 *
 * Keine pauschale Wartezeit und keine Mindestgeschwindigkeit: Auch ein schneller Zyklus
 * zählt, solange er nicht klein UND unruhig ist. Der Zyklus wird nicht still verworfen,
 * sondern als «nicht bewertbar: Messung unruhig» festgehalten (Prüfmodus).
 *
 * Rein: kein React, kein Netz, kein Speicher.
 */

/** Umfang, unter dem ein Zyklus als knapp gilt: Vielfaches des Mindestumfangs der Regel. */
export const STABILITY_ROM_FACTOR = 2
/**
 * Sprung im Rohwinkel (Grad) an einem Quellenwechsel der Körperseite, der als Sprung zählt: höchstens
 * `STABILITY_SOURCE_JUMP_DEG`, bei kleinem Umfang schon ein Viertel davon (`STABILITY_SOURCE_JUMP_SHARE`) —
 * ein Sprung, der ein Viertel des Zyklus ausmacht, ist kein Wegstück der Bewegung mehr.
 */
export const STABILITY_SOURCE_JUMP_DEG = 12
export const STABILITY_SOURCE_JUMP_SHARE = 0.25
/** Weg-Effizienz (2·Umfang / Weglänge) unter der der Verlauf als unruhig gilt. */
export const STABILITY_MIN_EFFICIENCY = 0.8
/** Richtungswechsel (je ≥ `STABILITY_TURN_DEG`) ab denen ein ineffizienter Verlauf unruhig ist. */
export const STABILITY_MIN_REVERSALS = 2
export const STABILITY_TURN_DEG = 6

/** Laufende Messung eines Zyklus (Werte im Zählraum der Regel). */
export interface StabilityAcc {
  /** Weglänge des geglätteten Zählwerts (Grad). */
  path: number
  last: number
  /** Anker der Richtungserkennung und letzte erkannte Richtung. */
  anchor: number
  dir: -1 | 0 | 1
  reversals: number
  /** Letzte Körperseite und Rohwinkel dieser Seite. */
  side: 0 | 1 | null
  raw: number | null
  /** Größter Rohwinkel-Sprung an einem Seitenwechsel (Grad). */
  sourceJump: number
}

export function openStability(x: number, side: 0 | 1 | null = null, raw: number | null = null): StabilityAcc {
  return { path: 0, last: x, anchor: x, dir: 0, reversals: 0, side, raw, sourceJump: 0 }
}

export function addStability(acc: StabilityAcc, x: number, side: 0 | 1 | null = null, raw: number | null = null): StabilityAcc {
  let { anchor, dir, reversals, sourceJump } = acc
  const move = x - anchor
  if (Math.abs(move) >= STABILITY_TURN_DEG) {
    const d: -1 | 1 = move > 0 ? 1 : -1
    if (dir !== 0 && d !== dir) reversals++
    dir = d
    anchor = x
  }
  if (side != null && acc.side != null && side !== acc.side && raw != null && acc.raw != null) sourceJump = Math.max(sourceJump, Math.abs(raw - acc.raw))
  return { path: acc.path + Math.abs(x - acc.last), last: x, anchor, dir, reversals, side: side ?? acc.side, raw: raw ?? acc.raw, sourceJump }
}

/**
 * Ist der Zyklus knapp UND unruhig? `range`: Umfang des Zyklus (Grad), `minAmplitudeDeg`: Mindestumfang der Regel.
 * Ohne Messung (`acc` fehlt) gilt der Zyklus als ruhig — der Zähler verhält sich dann wie bisher.
 */
export function isUnstableCycle(acc: StabilityAcc | null | undefined, range: number, minAmplitudeDeg: number): boolean {
  if (!acc || range >= STABILITY_ROM_FACTOR * minAmplitudeDeg) return false
  if (acc.sourceJump >= Math.min(STABILITY_SOURCE_JUMP_DEG, STABILITY_SOURCE_JUMP_SHARE * range)) return true
  const efficiency = (2 * range) / Math.max(1, acc.path)
  return efficiency < STABILITY_MIN_EFFICIENCY && acc.reversals >= STABILITY_MIN_REVERSALS
}
