/**
 * Skelettmodul: kleine robuste Kennzahlen (Median, Quantil, MAD).
 * Rein: kein React, kein DOM.
 */

/** Quantil q (0..1) mit linearer Interpolation; NaN bei leerer Liste. */
export function quantile(xs: readonly number[], q: number): number {
  if (xs.length === 0) return NaN
  const s = [...xs].sort((a, b) => a - b)
  const pos = Math.min(1, Math.max(0, q)) * (s.length - 1)
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  return s[lo] + (s[hi] - s[lo]) * (pos - lo)
}

export const median = (xs: readonly number[]): number => quantile(xs, 0.5)

/** Mittlere absolute Abweichung vom Median (ohne Faktor 1,4826). */
export function mad(xs: readonly number[]): number {
  if (xs.length === 0) return NaN
  const m = median(xs)
  return median(xs.map((x) => Math.abs(x - m)))
}

export const mean = (xs: readonly number[]): number => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN)

export function rms(xs: readonly number[]): number {
  return xs.length ? Math.sqrt(xs.reduce((s, x) => s + x * x, 0) / xs.length) : NaN
}
