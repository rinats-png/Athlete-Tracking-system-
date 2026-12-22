/**
 * t-Verteilung — der eine Ort für den Faktor, der 1,96 ersetzt, sobald die
 * Streuung selbst nur aus wenigen Werten geschätzt ist. Ohne Abhängigkeiten,
 * damit kleine Auswertungen nicht die Laufanalyse mitladen.
 */

/** 97,5-%-Quantile der t-Verteilung für 1…30 Freiheitsgrade (Tabellenwerte). */
const T975 = [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145, 2.131, 2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06, 2.056, 2.052, 2.048, 2.045, 2.042]

/**
 * 97,5-%-Quantil der t-Verteilung (zweiseitig 95 %) für `df` Freiheitsgrade;
 * über 30 die Cornish-Fisher-Näherung (Fehler unter 0,001). NaN unter 1.
 */
export function studentT975(df: number): number {
  if (!(df >= 1)) return NaN
  const d = Math.floor(df)
  if (d <= 30) return T975[d - 1]
  const z = 1.959964
  return z + (z ** 3 + z) / (4 * d) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * d * d)
}
