/**
 * Monotonie nach Foster (Mittel / Standardabweichung der Tageslasten).
 *
 * Bei fast gleicher Belastung wächst der Quotient über alle Grenzen. KYDON-Regel,
 * nicht wissenschaftlich geprüft: streuen die Tage um weniger als 5 % des
 * Mittels, gibt es keinen Wert.
 */
export const MONOTONY_MIN_SPREAD = 0.05

export function monotonyFrom(mean: number, sd: number): number | null {
  return sd > 0 && sd >= MONOTONY_MIN_SPREAD * mean ? mean / sd : null
}
