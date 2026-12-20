/** Kleine Statistik für den Referenzvergleich (R13-B). Rein, ohne Dateien. */

export const mittel = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN)

export function median(xs) {
  if (!xs.length) return NaN
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export function pearson(xs, ys) {
  const n = Math.min(xs.length, ys.length)
  if (n < 3) return null
  const mx = mittel(xs.slice(0, n))
  const my = mittel(ys.slice(0, n))
  let sxy = 0
  let sxx = 0
  let syy = 0
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my)
    sxx += (xs[i] - mx) ** 2
    syy += (ys[i] - my) ** 2
  }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null
}

/** Ränge mit Mittelrang bei Gleichstand. */
export function raenge(xs) {
  const idx = xs.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0])
  const r = new Array(xs.length)
  for (let i = 0; i < idx.length; ) {
    let j = i
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++
    for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2 + 1
    i = j + 1
  }
  return r
}

export const spearman = (xs, ys) => pearson(raenge(xs), raenge(ys))

/** F1 aus Trefferquote und Genauigkeit. */
export const f1 = (p, r) => (p != null && r != null && p + r > 0 ? (2 * p * r) / (p + r) : null)

export const runde = (x, st = 3) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x * 10 ** st) / 10 ** st : x ?? null)

/** Perzentil-Bootstrap des Mittels über Gruppen (Personen), fester Keim. */
export function bootstrapMittel(gruppen, zufall, laeufe = 2000) {
  const werte = gruppen.filter((g) => g.length)
  if (werte.length < 2) return null
  const m = []
  for (let b = 0; b < laeufe; b++) {
    const zug = []
    for (let i = 0; i < werte.length; i++) zug.push(...werte[Math.floor(zufall() * werte.length)])
    m.push(mittel(zug))
  }
  m.sort((a, b) => a - b)
  return { unten: m[Math.floor(0.025 * laeufe)], oben: m[Math.floor(0.975 * laeufe) - 1] }
}
