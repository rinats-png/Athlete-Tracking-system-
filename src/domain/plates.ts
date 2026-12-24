/**
 * Hantel-Beladung: welche Scheiben je Seite für ein Zielgewicht.
 * Rein: keine Oberfläche, kein Speicher.
 *
 * Gierig von der schwersten Scheibe abwärts, je Seite gleich. Das ist bei
 * den üblichen Scheibensätzen (Kilogramm, jede Scheibe höchstens halb so
 * schwer wie die vorige oder Teil einer solchen Reihe) genau die Lösung mit
 * den wenigsten Scheiben. Was sich mit den vorhandenen Scheiben nicht legen
 * lässt, steht als Rest da, statt dass ein anderes Gewicht vorgeschlagen wird.
 *
 * Vorbild: GymCoach (MIT), lib/plates.ts.
 */
import { SET_LIMITS } from './setLog'

/** Übliche Scheiben in Kilogramm, je Seite verfügbar. */
export const STANDARD_PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25] as const
/** Langhantel nach Norm 20 kg, Frauenstange 15 kg, Technikstange 10 kg. */
export const BAR_WEIGHTS_KG = [20, 15, 10] as const

export interface PlateLoad {
  /** Scheiben je Seite, schwerste zuerst. */
  perSide: { plate: number; count: number }[]
  /** Gewicht, das tatsächlich auf der Stange liegt (Stange plus Scheiben). */
  loadedKg: number
  /** Was zum Ziel fehlt, weil es keine passende Scheibe gibt (≥ 0). */
  remainderKg: number
}

/**
 * Scheiben für `targetKg` auf einer Stange von `barKg`. Liegt das Ziel unter
 * der Stange, gibt es keine Scheiben und keinen Rest — die Stange allein ist
 * dann schon zu schwer, und das sagt die Anzeige.
 */
export function plateLoad(targetKg: number, barKg = 20, plates: readonly number[] = STANDARD_PLATES_KG): PlateLoad {
  // In Gramm rechnen: 1,25 + 1,25 ergibt sonst 2,4999…
  const g = (kg: number) => Math.round(kg * 1000)
  // Obergrenze wie in der Eingabeprüfung: sonst entstünden Tausende von Scheiben.
  const belegt = Math.min(targetKg, SET_LIMITS.weightKg.max)
  let perSideLeft = Math.max(0, Math.floor((g(belegt) - g(barKg)) / 2))
  const perSide: PlateLoad['perSide'] = []
  for (const plate of [...plates].sort((a, b) => b - a)) {
    const count = Math.floor(perSideLeft / g(plate))
    if (count > 0) {
      perSide.push({ plate, count })
      perSideLeft -= count * g(plate)
    }
  }
  const loaded = g(barKg) + 2 * perSide.reduce((s, p) => s + p.count * g(p.plate), 0)
  return { perSide, loadedKg: loaded / 1000, remainderKg: Math.max(0, g(targetKg) - loaded) / 1000 }
}

/** «20 + 10 + 2,5», ab drei gleichen «4 × 25 + 10» — Scheiben je Seite, in der Schreibweise der Sprache. */
export function plateLine(load: PlateLoad, format: (n: number) => string): string {
  return load.perSide.flatMap((p) => (p.count >= 3 ? [`${p.count} × ${format(p.plate)}`] : Array.from({ length: p.count }, () => format(p.plate)))).join(' + ')
}
