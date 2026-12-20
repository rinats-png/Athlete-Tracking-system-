/**
 * Auswertung der Belastungstests (R12.19e, docs/r12/performance.md §12).
 *
 * LECK ODER VERZÖGERTE FREIGABE: Gemessen wird nach jedem Zyklus erst nach
 * erzwungener Speicherbereinigung (`HeapProfiler.collectGarbage`) und einer
 * Wartephase. Was der Browser nur später freigibt (Decoder, GPU-Puffer,
 * Speicherbereinigung im Hintergrund), schwankt dann von Zyklus zu Zyklus
 * oder fällt wieder; ein Leck steigt über die Zyklen stetig an. Bewertet wird
 * deshalb der Trend über die Zyklen, nicht der Unterschied zweier Messungen:
 *
 * - Steigung je Zyklus (kleinste Quadrate) mit Standardfehler,
 * - Streuung um die Gerade (Restabweichung),
 * - Anteil steigender Schritte,
 * - Unterschied der Mittel aus dem letzten und dem ersten Viertel.
 *
 * Ein Leck heißt hier: die Steigung liegt deutlich über null (mehr als drei
 * Standardfehler) UND über der Mindeststeigung der Größe, mindestens zwei
 * Drittel der Schritte steigen, und das letzte Viertel liegt um mehr als die
 * doppelte Streuung über dem ersten. Die ersten Zyklen (Einschwingen: erstes
 * Laden von Modell, WASM, Decoder) gehen nicht in den Trend ein.
 *
 * Nur für Prüffälle und Messungen; keine Fachlogik der App.
 */

export interface Trend {
  n: number
  /** Steigung je Zyklus, Einheit der Werte */
  slope: number
  /** Standardfehler der Steigung */
  slopeSe: number
  /** Streuung der Werte um die Gerade */
  residualSd: number
  /** Anteil der Schritte mit Anstieg (0..1); gleich bleibende zählen nicht */
  risingShare: number
  /** Mittel letztes Viertel − Mittel erstes Viertel */
  quarterDiff: number
  first: number
  last: number
  min: number
  max: number
  /** Leck nach der Regel oben */
  leak: boolean
}

/**
 * Trend einer Größe über die Zyklen.
 * @param values Werte je Zyklus, nach GC und Wartephase
 * @param warmup so viele erste Zyklen auslassen
 * @param minSlope Steigung je Zyklus, unter der nichts als Leck gilt (Messauflösung der Größe)
 */
export function trend(values: number[], warmup = 2, minSlope = 0): Trend {
  const y = values.slice(warmup).filter(Number.isFinite)
  const n = y.length
  const x = y.map((_, i) => i)
  const mx = (n - 1) / 2
  const my = n ? y.reduce((s, v) => s + v, 0) / n : NaN
  let sxx = 0
  let sxy = 0
  for (let i = 0; i < n; i++) {
    sxx += (x[i] - mx) ** 2
    sxy += (x[i] - mx) * (y[i] - my)
  }
  const slope = sxx > 0 ? sxy / sxx : 0
  const res = y.map((v, i) => v - (my + slope * (x[i] - mx)))
  const residualSd = n > 2 ? Math.sqrt(res.reduce((s, r) => s + r * r, 0) / (n - 2)) : 0
  const slopeSe = sxx > 0 ? residualSd / Math.sqrt(sxx) : Infinity
  let rising = 0
  for (let i = 1; i < n; i++) if (y[i] > y[i - 1]) rising++
  const risingShare = n > 1 ? rising / (n - 1) : 0
  const q = Math.max(1, Math.floor(n / 4))
  const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length
  const quarterDiff = n ? avg(y.slice(-q)) - avg(y.slice(0, q)) : 0
  const leak = n >= 6 && slope > minSlope && slope > 3 * slopeSe && risingShare >= 2 / 3 && quarterDiff > 2 * residualSd
  return { n, slope, slopeSe, residualSd, risingShare, quarterDiff, first: y[0], last: y[n - 1], min: Math.min(...y), max: Math.max(...y), leak }
}

/** Gerundet für Bericht und JSON. */
export const rund = (t: Trend, digits = 3): Trend => {
  const r = (v: number) => (Number.isFinite(v) ? Math.round(v * 10 ** digits) / 10 ** digits : v)
  return { ...t, slope: r(t.slope), slopeSe: r(t.slopeSe), residualSd: r(t.residualSd), risingShare: r(t.risingShare), quarterDiff: r(t.quarterDiff), first: r(t.first), last: r(t.last), min: r(t.min), max: r(t.max) }
}
