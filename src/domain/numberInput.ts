/**
 * Getippte Zahlen lesen. Komma und Punkt sind beide Dezimalzeichen. Rein.
 *
 * `null` für leer, `NaN` für alles, was keine eindeutige Zahl ist («1'5»,
 * «1.234,5», «100kg»). Nichts wird gestrichen oder umgedeutet.
 *
 * `whole`: Das Feld kennt keine Nachkommastellen. Dort ist «10.000» für die
 * einen zehntausend, für die anderen zehn — also nicht eindeutig.
 */
export function readNumber(raw: string, whole = false): number | null {
  const text = raw.trim()
  if (text === '') return null
  if (whole && /^-?[1-9]\d{0,2}[.,]\d{3}$/.test(text)) return NaN
  return /^-?(\d+([.,]\d*)?|[.,]\d+)$/.test(text) ? Number(text.replace(',', '.')) : NaN
}

/** Sekunden auf Minuten und Sekunden verteilen. Erst runden, dann teilen: nie 1:60. */
export function splitDuration(value: number | null): { minutes: number | null; seconds: number | null } {
  if (value == null) return { minutes: null, seconds: null }
  const rounded = Math.round(value * 100) / 100
  const minutes = Math.floor(rounded / 60)
  return { minutes, seconds: Math.round((rounded - minutes * 60) * 100) / 100 }
}

/** Minuten × 60 + Sekunden; 1,5 Minuten sind 90 Sekunden. Null, wenn leer oder nicht grösser als null. */
export function joinDuration(minutes: number | null, seconds: number | null): number | null {
  const total = Math.round(((minutes ?? 0) * 60 + (seconds ?? 0)) * 1e6) / 1e6
  return total > 0 && Number.isFinite(total) ? total : null
}
