/**
 * Gepaarte Statistik für die Konfidenz-Ablation (R13.21-C). Reine Funktionen.
 *
 * - McNemar exakt (zweiseitig, Binomial auf den diskordanten Paaren)
 * - Wilson-Intervall eines Anteils
 * - Newcombe-Intervall der Differenz gepaarter Anteile (Methode 10, Newcombe 1998)
 * - Perzentil-Bootstrap über Personen (Clusterung)
 * - Vorzeichentest über Personen
 * - Leave-One-Subject-Out-Wahl einer Schwelle
 */

const Z95 = 1.959963984540054

/** ln C(n, k) über ln Γ (Lanczos), für Binomialwahrscheinlichkeiten. */
function lnGamma(x) {
  const g = 7
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x)
  x -= 1
  let a = c[0]
  const t = x + g + 0.5
  for (let i = 1; i < g + 2; i++) a += c[i] / (x + i)
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a)
}
const lnC = (n, k) => lnGamma(n + 1) - lnGamma(k + 1) - lnGamma(n - k + 1)

/** P(X ≤ k) für X ~ Bin(n, p). */
export function binomCdf(k, n, p = 0.5) {
  let s = 0
  for (let i = 0; i <= k; i++) s += Math.exp(lnC(n, i) + i * Math.log(p) + (n - i) * Math.log(1 - p))
  return Math.min(1, s)
}

/** Exakter McNemar-Test: b = nur A richtig, c = nur B richtig. Zweiseitig, auf 1 begrenzt. */
export function mcnemarExakt(b, c) {
  const n = b + c
  if (n === 0) return 1
  return Math.min(1, 2 * binomCdf(Math.min(b, c), n))
}

/** Wilson-Intervall (95 %) für k von n. */
export function wilson(k, n, z = Z95) {
  if (n === 0) return [0, 1]
  const p = k / n
  const d = 1 + (z * z) / n
  const m = (p + (z * z) / (2 * n)) / d
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d
  return [Math.max(0, m - h), Math.min(1, m + h)]
}

/**
 * Newcombe (1998) Methode 10: 95 %-Intervall für p_B − p_A gepaarter Anteile.
 * a = beide richtig, b = nur A, c = nur B, d = keiner.
 */
export function newcombeGepaart(a, b, c, d, z = Z95) {
  const n = a + b + c + d
  const p1 = (a + b) / n // A
  const p2 = (a + c) / n // B
  const [l1, u1] = wilson(a + b, n, z)
  const [l2, u2] = wilson(a + c, n, z)
  const diff = p2 - p1
  const nenner = Math.sqrt((a + b) * (c + d) * (a + c) * (b + d))
  let phi = 0
  if (nenner > 0) {
    const ad = a * d - b * c
    const korr = ad > 0 ? Math.max(ad - n / 2, 0) : ad
    phi = korr / nenner
  }
  const dl = Math.sqrt((p2 - l2) ** 2 - 2 * phi * (p2 - l2) * (u1 - p1) + (u1 - p1) ** 2)
  const du = Math.sqrt((u2 - p2) ** 2 - 2 * phi * (u2 - p2) * (p1 - l1) + (p1 - l1) ** 2)
  return [Math.max(-1, diff - dl), Math.min(1, diff + du)]
}

/** Kleiner Zufallsgenerator mit Keim (mulberry32). */
export function zufall(keim) {
  let s = keim >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Gepaarter Vergleich zweier Varianten auf denselben Einheiten.
 * `paare`: [{ person, a: boolean, b: boolean }] (a/b = genau richtig gezählt).
 */
export function gepaart(paare, { ziehungen = 10000, keim = 20261221 } = {}) {
  let a = 0, b = 0, c = 0, d = 0
  for (const p of paare) {
    if (p.a && p.b) a++
    else if (p.a) b++
    else if (p.b) c++
    else d++
  }
  const n = paare.length
  const personen = [...new Set(paare.map((p) => p.person))].sort()
  const jePerson = personen.map((person) => {
    const q = paare.filter((p) => p.person === person)
    const nA = q.filter((p) => p.a).length
    const nB = q.filter((p) => p.b).length
    return { person, n: q.length, a: nA, b: nB, diff: (nB - nA) / q.length }
  })
  // Bootstrap über Personen: Personen mit Zurücklegen ziehen, Differenz der gepoolten Quoten.
  const rnd = zufall(keim)
  const diffs = []
  for (let z = 0; z < ziehungen; z++) {
    let na = 0, nb = 0, nn = 0
    for (let k = 0; k < personen.length; k++) {
      const j = jePerson[Math.floor(rnd() * personen.length)]
      na += j.a
      nb += j.b
      nn += j.n
    }
    diffs.push((nb - na) / nn)
  }
  diffs.sort((x, y) => x - y)
  const q = (p) => diffs[Math.min(diffs.length - 1, Math.max(0, Math.floor(p * diffs.length)))]
  const plus = jePerson.filter((j) => j.diff > 0).length
  const minus = jePerson.filter((j) => j.diff < 0).length
  const vz = plus + minus
  return {
    n,
    A: a + b,
    B: a + c,
    beide: a,
    nurA: b,
    nurB: c,
    keiner: d,
    differenz: (c - b) / n,
    mcnemarP: mcnemarExakt(b, c),
    newcombe95: newcombeGepaart(a, b, c, d),
    bootstrapPersonen95: [q(0.025), q(0.975)],
    jePerson,
    vorzeichen: { plus, minus, gleich: jePerson.length - vz, p: vz ? Math.min(1, 2 * binomCdf(Math.min(plus, minus), vz)) : 1 },
  }
}

/**
 * Wahl einer Schwelle mit Leave-One-Subject-Out. `kurve`: Map τ → Map person →
 * { richtig, n }. Gleichstand: Mitte des besten zusammenhängenden Plateaus
 * (bei mehreren gleich guten Plateaus das längste, dann das niedrigste).
 */
export function waehleSchwelle(kurve, ohne = null) {
  const taus = [...kurve.keys()].sort((x, y) => x - y)
  const wert = taus.map((tau) => {
    let r = 0
    for (const [person, x] of kurve.get(tau)) if (person !== ohne) r += x.richtig
    return r
  })
  const best = Math.max(...wert)
  const plateaus = []
  let start = null
  for (let i = 0; i <= taus.length; i++) {
    if (i < taus.length && wert[i] === best) start ??= i
    else if (start != null) {
      plateaus.push([start, i - 1])
      start = null
    }
  }
  plateaus.sort((x, y) => y[1] - y[0] - (x[1] - x[0]) || x[0] - y[0])
  const [s, e] = plateaus[0]
  return { tau: taus[Math.floor((s + e) / 2)], richtig: best, plateau: [taus[s], taus[e]] }
}

export function losoSchwelle(kurve) {
  const personen = [...new Set([...kurve.values()].flatMap((m) => [...m.keys()]))].sort()
  const falten = personen.map((person) => {
    const w = waehleSchwelle(kurve, person)
    const x = kurve.get(w.tau).get(person) ?? { richtig: 0, n: 0 }
    return { person, tau: w.tau, plateau: w.plateau, richtig: x.richtig, n: x.n }
  })
  return { falten, richtig: falten.reduce((s, f) => s + f.richtig, 0), n: falten.reduce((s, f) => s + f.n, 0) }
}
