/**
 * Varianten der Konfidenz-Ablation (R13.21-C): Punktpositionen und
 * Sichtbarkeit getrennt gesetzt. Reine Funktionen, ohne Dateizugriff.
 *
 * Eingabe je Video: die gespeicherten Bildfolgen beider Modelle im Format der
 * Benchmark-Laufzeit (`bilder[i] = { ms, ausgelassen, raw: 33 × [x, y, z, v, …] | null, aspect }`).
 * Ausgabe: Bilder für `zaehler.ts` (`{ t, punkte | null, aspect }`), wie
 * `werteAus` der Benchmark-Seite sie bildet (ausgelassene Bilder fallen weg,
 * t = ms / 1000, Sichtbarkeit aus Feld 3).
 */

/** MediaPipe-Plätze, die RTMPose (Halpe-26) belegt (`altpose/punktzuordnung.py`, ZUORDNUNG). */
export const BELEGT = [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32]
const BELEGT_SET = new Set(BELEGT)

export const SCHWELLEN = Array.from({ length: 18 }, (_, i) => Math.round((i + 1) * 5) / 100) // 0,05 … 0,90

const clamp01 = (v) => Math.max(0, Math.min(1, v))

/** Sichtbarkeits-Abbildungen auf einen Wert (Konfidenz bzw. Sichtbarkeit) 0..1. */
export const ABBILDUNG = {
  roh: () => (v) => clamp01(v),
  schwelle: (tau) => (v) => (v >= tau ? 1 : 0),
  /** Dieselben Punkte über 0,5 wie `schwelle(tau)`, aber abgestuft: min(1, 0,5 · v / tau). */
  skaliert: (tau) => (v) => clamp01((0.5 * v) / tau),
  eins: () => () => 1,
  /**
   * Nachträglich (R13.21-C §2.3): dieselben Punkte wie `schwelle(tau)`, Mittel ≥ 0,9
   * (S3/S4 wie bei der Schwelle aus), aber die Reihenfolge der Konfidenzen bleibt —
   * die Seitenwahl (`bestAngle`: besser sichtbare Seite) entscheidet wie bei «roh».
   */
  rang: (tau) => (v) => (v >= tau ? 0.9 + 0.1 * clamp01(v) : 0),
}

/**
 * Monotone Umskalierung je Gelenk (Quantil-Abgleich): Wert der Quelle →
 * gleiches Quantil der Zielverteilung desselben Gelenks. `quelle`/`ziel`:
 * Map Gelenk → Werte. Verteilungsfunktion der Quelle mit mittlerem Rang
 * (Gleichstände, z. B. viele 1,0), Quantil der Ziels linear interpoliert.
 */
export function quantilAbgleich(quelle, ziel) {
  const tabellen = new Map()
  for (const [j, q] of quelle) {
    const z = ziel.get(j)
    if (!q?.length || !z?.length) continue
    tabellen.set(j, { q: Float64Array.from(q).sort(), z: Float64Array.from(z).sort() })
  }
  const untere = (a, x) => {
    let lo = 0
    let hi = a.length
    while (lo < hi) {
      const m = (lo + hi) >> 1
      if (a[m] < x) lo = m + 1
      else hi = m
    }
    return lo
  }
  const obere = (a, x) => {
    let lo = 0
    let hi = a.length
    while (lo < hi) {
      const m = (lo + hi) >> 1
      if (a[m] <= x) lo = m + 1
      else hi = m
    }
    return lo
  }
  return (j) => {
    const t = tabellen.get(j)
    if (!t) return null
    return (v) => {
      const p = (untere(t.q, v) + obere(t.q, v)) / 2 / t.q.length // mittlerer Rang, 0..1
      const pos = p * (t.z.length - 1)
      const i = Math.floor(pos)
      const f = pos - i
      return i + 1 < t.z.length ? t.z[i] * (1 - f) + t.z[i + 1] * f : t.z[t.z.length - 1]
    }
  }
}

/** Gleiche Bildfolge? (gleiche Zeitstempel, gleiche Auslassungen) — Voraussetzung jedes Kreuztauschs. */
export function gleicheBilder(a, b) {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i].ms - b[i].ms) > 1e-6 || Boolean(a[i].ausgelassen) !== Boolean(b[i].ausgelassen)) return false
  return true
}

/**
 * Eine Variante bilden.
 * @param {object} o
 * @param {Array} o.pos      Bildfolge der Positionsquelle
 * @param {Array} o.vis      Bildfolge der Sichtbarkeitsquelle (dieselben Bilder)
 * @param {(v:number, j:number) => number} o.abb  Abbildung der Sichtbarkeit (je Wert und Gelenk)
 * @param {boolean} o.nurBelegt  nur die 21 von RTMPose belegten Plätze (übrige Sichtbarkeit 0)
 */
export function bildeVariante({ pos, vis, abb, nurBelegt }) {
  const out = []
  for (let i = 0; i < pos.length; i++) {
    const p = pos[i]
    if (p.ausgelassen) continue
    const v = vis[i]
    const t = p.ms / 1000
    if (!p.raw || !v.raw) {
      out.push({ t, punkte: null, aspect: p.aspect })
      continue
    }
    const punkte = p.raw.map((q, j) => {
      const belegt = !nurBelegt || BELEGT_SET.has(j)
      return { x: q[0], y: q[1], visibility: belegt ? abb(v.raw[j][3], j) : 0 }
    })
    out.push({ t, punkte, aspect: p.aspect })
  }
  return out
}

/**
 * Katalog der Varianten (Design §1.2). `quantil`: Abbildung je Gelenk aus
 * `quantilAbgleich` (RTMPose → MediaPipe), oder null, dann fehlt die Variante.
 * Jede Variante: { name, P: 'rt'|'mp', V, bilde(rt, mp) }.
 */
export function katalog({ quantil = null } = {}) {
  const v = []
  const rt = (name, V, abb) => v.push({ name, P: 'rt', V, bilde: (r, m) => bildeVariante({ pos: r, vis: r, abb, nurBelegt: true }) })
  rt('rt-roh', 'roh', ABBILDUNG.roh())
  for (const tau of SCHWELLEN) rt(`rt-schwelle-${tau.toFixed(2)}`, `schwelle ${tau.toFixed(2)}`, ABBILDUNG.schwelle(tau))
  for (const tau of [0.2, 0.3, 0.4]) rt(`rt-skaliert-${tau.toFixed(2)}`, `skaliert ${tau.toFixed(2)}`, ABBILDUNG.skaliert(tau))
  rt('rt-rang-0.30', 'schwelle 0.30, Reihenfolge erhalten', ABBILDUNG.rang(0.3))
  if (quantil) rt('rt-quantil', 'Quantil → MediaPipe', (x, j) => quantil(j)?.(x) ?? 0)
  rt('rt-eins', 'eins', ABBILDUNG.eins())
  v.push({ name: 'rt-mpvis', P: 'rt', V: 'MediaPipe-Sichtbarkeit', bilde: (r, m) => bildeVariante({ pos: r, vis: m, abb: ABBILDUNG.roh(), nurBelegt: true }) })

  v.push({ name: 'mp', P: 'mp', V: 'MediaPipe', bilde: (r, m) => bildeVariante({ pos: m, vis: m, abb: ABBILDUNG.roh(), nurBelegt: false }) })
  v.push({ name: 'mp-teilmenge', P: 'mp', V: 'MediaPipe (21 Plätze)', bilde: (r, m) => bildeVariante({ pos: m, vis: m, abb: ABBILDUNG.roh(), nurBelegt: true }) })
  v.push({ name: 'mp-rtroh', P: 'mp', V: 'RTMPose roh', bilde: (r, m) => bildeVariante({ pos: m, vis: r, abb: ABBILDUNG.roh(), nurBelegt: true }) })
  v.push({ name: 'mp-rtschwelle-0.30', P: 'mp', V: 'RTMPose schwelle 0.30', bilde: (r, m) => bildeVariante({ pos: m, vis: r, abb: ABBILDUNG.schwelle(0.3), nurBelegt: true }) })
  for (const tau of SCHWELLEN) v.push({ name: `mp-schwelle-${tau.toFixed(2)}`, P: 'mp', V: `schwelle ${tau.toFixed(2)}`, bilde: (r, m) => bildeVariante({ pos: m, vis: m, abb: ABBILDUNG.schwelle(tau), nurBelegt: false }) })
  v.push({ name: 'mp-eins', P: 'mp', V: 'eins (21 Plätze)', bilde: (r, m) => bildeVariante({ pos: m, vis: m, abb: ABBILDUNG.eins(), nurBelegt: true }) })
  return v
}
