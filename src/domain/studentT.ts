/**
 * t-Verteilung — der eine Ort für den Faktor, der 1,96 ersetzt, sobald die
 * Streuung selbst nur aus wenigen Werten geschätzt ist. Ohne Abhängigkeiten,
 * damit kleine Auswertungen nicht die Laufanalyse mitladen.
 */

/** Verteilungsfunktion der Normalverteilung (Abramowitz & Stegun 7.1.26, Fehler unter 2 · 10⁻⁷). */
function normalCdf(x: number): number {
  const z = Math.abs(x) / Math.SQRT2
  const k = 1 / (1 + 0.3275911 * z)
  const tail = 0.5 * k * (0.254829592 + k * (-0.284496736 + k * (1.421413741 + k * (-1.453152027 + k * 1.061405429)))) * Math.exp(-z * z)
  return x >= 0 ? 1 - tail : tail
}

const bestOfCache = new Map<number, number>()

/**
 * Ersetzt 1,96, wenn ein Wert gegen den BESTEN von `n` Werten steht (er selbst
 * zählt mit). Das Maximum mehrerer verrauschter Werte liegt von selbst zu hoch:
 * mit 1,96 meldete der Tempoverlust bei gleichbleibendem Tempo in 9 % (5 Werte)
 * bis 17 % (12 Werte) der Sätze einen Verlust, hiermit in 3 bis 4 %
 * (tests/zufall-nachtrag.spec.ts). Gelöst aus P(max − Wert > c · √2) = 2,5 % für `n`
 * unabhängige, gleich genaue, normalverteilte Werte; bei zwei Werten 1,96.
 */
export function bestOfZ975(n: number): number {
  const count = Math.max(2, Math.floor(n))
  const known = bestOfCache.get(count)
  if (known != null) return known
  const exceeds = (c: number) => {
    const step = 0.02
    let p = 0
    for (let x = -8 + step / 2; x < 8; x += step) p += Math.exp((-x * x) / 2) * (1 - normalCdf(x + c * Math.SQRT2) ** (count - 1))
    return (p * step) / Math.sqrt(2 * Math.PI)
  }
  let [low, high] = [1.5, 6]
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2
    if (exceeds(mid) > 0.025) low = mid
    else high = mid
  }
  bestOfCache.set(count, high)
  return high
}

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

/**
 * Dasselbe für gebrochene Freiheitsgrade, zwischen den ganzen Werten linear in
 * 1/df (höchstens 1,5 % über dem genauen Wert). Abgerundet wäre die Schwelle
 * bei 2,25 Freiheitsgraden um 11 % zu hoch.
 */
export function studentT975At(df: number): number {
  const low = Math.floor(df)
  if (!(low >= 1) || low === df) return studentT975(df)
  const [a, b] = [studentT975(low), studentT975(low + 1)]
  return a + ((1 / low - 1 / df) / (1 / low - 1 / (low + 1))) * (b - a)
}

/**
 * Zweiseitige Wahrscheinlichkeit, bei `df` (ganzzahlig) Freiheitsgraden zufällig
 * mindestens den Betrag `t` zu erreichen; geschlossene Reihe nach
 * Abramowitz & Stegun 26.7.3 und 26.7.4. NaN unter einem Freiheitsgrad.
 */
export function studentTTwoSided(t: number, df: number): number {
  const d = Math.floor(df)
  if (!(d >= 1) || Number.isNaN(t)) return NaN
  const theta = Math.atan(Math.abs(t) / Math.sqrt(d))
  const [sin, cos] = [Math.sin(theta), Math.cos(theta)]
  const odd = d % 2 === 1
  // Ungerade: cos + 2/3 cos³ + …; gerade: 1 + 1/2 cos² + ….
  let term = odd ? cos : 1
  let sum = d === 1 ? 0 : term
  for (let k = odd ? 3 : 2; k <= d - 2; k += 2) {
    term *= ((k - 1) / k) * cos * cos
    sum += term
  }
  const inside = odd ? (2 / Math.PI) * (theta + sin * sum) : sin * sum
  return Math.max(0, 1 - inside)
}
