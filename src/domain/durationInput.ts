/**
 * Zeiteingabe in Minuten und Sekunden. Rein.
 *
 * Der Wert ist immer Minuten × 60 + Sekunden, auch bei 75 oder 600 Sekunden.
 * Aufgeteilt wird nur für die Anzeige, nie während des Tippens.
 */
export interface DurationParts {
  /** Auch mit Nachkommastellen: 1,5 min sind 90 s. */
  minutes: number | null
  seconds: number | null
}

/** Sekunden auf beide Felder verteilen. Erst runden, dann teilen: 119,999 s sind 2:00, nie 1:60. */
export function splitDuration(value: number | null): DurationParts {
  if (value == null) return { minutes: null, seconds: null }
  const rounded = Math.round(value * 100) / 100
  const minutes = Math.floor(rounded / 60)
  return { minutes, seconds: Math.round((rounded - minutes * 60) * 100) / 100 }
}

/** Summe beider Felder in Sekunden; null, wenn leer, null oder eines der Felder negativ ist. */
export function joinDuration({ minutes, seconds }: DurationParts): number | null {
  const m = minutes ?? 0
  const s = seconds ?? 0
  // 1,15 min sind 69 s, nicht 68,99999999999999.
  const total = Math.round((m * 60 + s) * 1e6) / 1e6
  return m >= 0 && s >= 0 && Number.isFinite(total) && total > 0 ? total : null
}
