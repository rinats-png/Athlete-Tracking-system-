/**
 * Statistik für R13.20-K: Konfidenzintervalle, gepaarte Tests, Cluster nach
 * Person. Rein, ohne Abhängigkeiten; Zufall nur über einen festen Keim.
 */

export const runde = (x, s = 3) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10 ** s) / 10 ** s)

/** Wilson-Intervall (95 %) für k von n. */
export function wilson(k, n, z = 1.959964) {
  if (!n) return { p: null, lo: null, hi: null, k, n }
  const p = k / n
  const d = 1 + (z * z) / n
  const m = (p + (z * z) / (2 * n)) / d
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d
  return { p: runde(p), lo: runde(Math.max(0, m - h)), hi: runde(Math.min(1, m + h)), k, n }
}

function logBinom(n, k) {
  let s = 0
  for (let i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i)
  return s
}

/** Exakter zweiseitiger Binomialtest gegen p = 0,5 (McNemar auf den diskordanten Paaren b, c). */
export function mcnemarExakt(b, c) {
  const n = b + c
  if (n === 0) return { b, c, p: 1 }
  const k = Math.min(b, c)
  let s = 0
  for (let i = 0; i <= k; i++) s += Math.exp(logBinom(n, i) - n * Math.LN2)
  return { b, c, p: runde(Math.min(1, 2 * s), 4) }
}

/**
 * McNemar für gehäufte Daten (Durkalski et al. 2003): Paare innerhalb einer
 * Person sind nicht unabhängig. χ² = (Σ(b_k − c_k))² / Σ(b_k − c_k)², 1 FG.
 * Bei wenigen Clustern (hier 5) nur grob; deshalb zusätzlich je Person.
 */
export function mcnemarCluster(jePerson) {
  let num = 0
  let den = 0
  for (const { b, c } of jePerson) {
    num += b - c
    den += (b - c) ** 2
  }
  if (den === 0) return { chi2: 0, p: 1, cluster: jePerson.length }
  const chi2 = (num * num) / den
  return { chi2: runde(chi2), p: runde(chi2Sf1(chi2), 4), cluster: jePerson.length }
}

/** Überlebensfunktion χ² mit 1 FG: 2·(1 − Φ(√x)). */
export function chi2Sf1(x) {
  return 2 * (1 - phi(Math.sqrt(x)))
}

export function phi(z) {
  // Abramowitz-Stegun 7.1.26
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2)
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2)
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2
}

export function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Cluster-Bootstrap (Personen mit Zurücklegen ziehen) für eine Kennzahl über
 * Einheiten mit `gruppe`. `wert(einheiten)` liefert eine Zahl. 95-%-Perzentilintervall.
 */
export function clusterBootstrap(einheiten, gruppeVon, wert, { b = 2000, seed = 20261220 } = {}) {
  const gruppen = new Map()
  for (const e of einheiten) {
    const g = gruppeVon(e)
    if (!gruppen.has(g)) gruppen.set(g, [])
    gruppen.get(g).push(e)
  }
  const keys = [...gruppen.keys()]
  const rnd = mulberry32(seed)
  const werte = []
  for (let i = 0; i < b; i++) {
    const zug = []
    for (let j = 0; j < keys.length; j++) zug.push(...gruppen.get(keys[Math.floor(rnd() * keys.length)]))
    const w = wert(zug)
    if (w != null && Number.isFinite(w)) werte.push(w)
  }
  werte.sort((x, y) => x - y)
  const q = (p) => werte[Math.min(werte.length - 1, Math.max(0, Math.floor(p * (werte.length - 1))))]
  return { punkt: runde(wert(einheiten)), lo: runde(q(0.025)), hi: runde(q(0.975)), b: werte.length, cluster: keys.length }
}

export const mittel = (xs) => {
  const v = xs.filter((x) => x != null && Number.isFinite(x))
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}

export const median = (xs) => {
  const v = xs.filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b)
  if (!v.length) return null
  const m = v.length >> 1
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2
}

export const quantil = (xs, p) => {
  const v = xs.filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b)
  if (!v.length) return null
  return v[Math.min(v.length - 1, Math.max(0, Math.round(p * (v.length - 1))))]
}

/** Mann-Whitney-U mit Normalnäherung (zweiseitig) und Effektstärke (Wahrscheinlichkeit der Überlegenheit). */
export function mannWhitney(a, b) {
  const x = a.filter(Number.isFinite)
  const y = b.filter(Number.isFinite)
  if (!x.length || !y.length) return { n1: x.length, n2: y.length, p: null, ps: null }
  const all = [...x.map((v) => ({ v, g: 0 })), ...y.map((v) => ({ v, g: 1 }))].sort((p, q) => p.v - q.v)
  const r = new Array(all.length)
  for (let i = 0; i < all.length; ) {
    let j = i
    while (j + 1 < all.length && all[j + 1].v === all[i].v) j++
    for (let k = i; k <= j; k++) r[k] = (i + j) / 2 + 1
    i = j + 1
  }
  let r1 = 0
  all.forEach((e, i) => {
    if (e.g === 0) r1 += r[i]
  })
  const n1 = x.length
  const n2 = y.length
  const u = r1 - (n1 * (n1 + 1)) / 2
  const mu = (n1 * n2) / 2
  const sd = Math.sqrt((n1 * n2 * (n1 + n2 + 1)) / 12)
  const z = sd > 0 ? (u - mu) / sd : 0
  return { n1, n2, u: runde(u), p: runde(2 * (1 - phi(Math.abs(z))), 4), ps: runde(u / (n1 * n2)) }
}

/** Anteil mit Wilson-Intervall als kompakter Text: «103/131 = 78,6 % [70,8–84,8]». */
export function anteilText(k, n) {
  const w = wilson(k, n)
  if (!n) return `${k}/${n}`
  const pr = (x) => (x * 100).toFixed(1).replace('.', ',')
  return `${k}/${n} = ${pr(w.p)} % [${pr(w.lo)}–${pr(w.hi)}]`
}
