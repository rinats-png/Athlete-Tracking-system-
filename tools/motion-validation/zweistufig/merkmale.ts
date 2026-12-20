/**
 * Stufe 1 der zweistufigen Erkennung (R13.22-N): Bewegungsmerkmale einer
 * Wiederholung, gerechnet aus den 33 Körperpunkten (x, y, Sichtbarkeit) im
 * Zeitfenster eines Zählzyklus. Rein: keine Regel, keine Schwelle, keine
 * Zuordnung zu einer Übung, keine Dateinamen und keine Referenzlabels als
 * Eingabe. Was eine Übung verlangt, entscheidet erst `stufe1.mjs`.
 *
 * Maßstab: die Rumpflänge im Bild (Schultermitte–Hüftmitte, Median im Fenster),
 * wie in `src/domain/motionModels/signals.ts`. Winkel in Grad (Bildwinkel).
 * Bilder ohne erkannten Punkt eines Merkmals tragen zu diesem nicht bei;
 * fehlt ein Merkmal im ganzen Fenster, ist es `null` (nicht messbar).
 *
 * Punkte (MediaPipe-33): 11/12 Schultern, 23/24 Hüften, 25/26 Knie,
 * 27/28 Knöchel, 29/30 Fersen, 31/32 Fußspitzen (links = ungerade).
 */
export interface Pkt {
  x: number
  y: number
  visibility?: number
}
export interface Bild {
  t: number
  punkte: readonly Pkt[] | null
}

export const MERKMAL_VERSION = 'stufe1-merkmale-v2'
const MIN_SICHT = 0.5

export interface Merkmale {
  /** Bilder im Fenster mit Punkten, und davon mit beiden Knien (Beinmerkmale). */
  bilder: number
  bilderBeide: number
  dauerS: number
  /** Mittlere Sichtbarkeit der benutzten Punkte (Schultern, Hüften, Knie, Knöchel). */
  sicht: number | null
  /** Beinasymmetrie: 90. Perzentil von |Knie links − Knie rechts| (Grad). */
  kniedifferenz: number | null
  /** Kleinerer / größerer Kniewinkelumfang der beiden Beine (0 = nur ein Bein bewegt sich, 1 = gleich). */
  kniePaar: number | null
  /** Umfang des mittleren Kniewinkels (Grad) und sein Minimum. */
  knieUmfang: number | null
  knieMin: number | null
  /** Umfang des mittleren Hüftwinkels (Grad). */
  huefteUmfang: number | null
  /** Umfang der Rumpfneigung (Grad; 90 = aufrecht) und ihr Minimum (stärkste Vorneigung). */
  rumpfUmfang: number | null
  rumpfMin: number | null
  /** Fußkontakt: Knöchelhöhen-Unterschied (Rumpflängen), 90. Perzentil. */
  knoechelDiff: number | null
  /** Größtes Abheben eines Knöchels gegenüber dem Beginn (Rumpflängen), und des anderen (kleiner). */
  abhebenMax: number | null
  abhebenMin: number | null
  /** Abheben, das über mindestens 20 % der Bilder anhält (80. Perzentil des höheren Abhebens je Bild): unempfindlich gegen einzelne Ausreißerbilder. */
  abhebenP80: number | null
  /** Ungleiche Fußbewegung: 90. − 10. Perzentil der Knöchelhöhen-Differenz links − rechts (Rumpflängen). */
  knoechelWechsel: number | null
  /** Sichtbarkeit der schlechter erkannten Körperseite (Hüfte, Knie, Knöchel), Mittel im Fenster. */
  sichtFern: number | null
  /** Hüfte senkt sich: größter Höhenunterschied der Hüftmitte (Rumpflängen). */
  huefteSenkt: number | null
  /** Hüfte wandert waagerecht: Umfang der Hüftmitte in x (Rumpflängen). */
  hueftWeg: number | null
  /** Abstand der Knöchel in x (Rumpflängen), Median: Ausfallschrittstellung. */
  knoechelBreite: number | null
}

const winkel = (a: Pkt, b: Pkt, c: Pkt, asp: number): number => {
  const v1x = (a.x - b.x) * asp
  const v1y = a.y - b.y
  const v2x = (c.x - b.x) * asp
  const v2y = c.y - b.y
  const n = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y)
  if (n === 0) return 180
  return (Math.acos(Math.min(1, Math.max(-1, (v1x * v2x + v1y * v2y) / n))) * 180) / Math.PI
}
const ok = (p: Pkt | undefined): p is Pkt => !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && (p.visibility ?? 1) >= MIN_SICHT
const med = (xs: number[]): number | null => {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const perz = (xs: number[], q: number): number | null => {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]
}
const umfang = (xs: number[]): number | null => (xs.length >= 3 ? Math.max(...xs) - Math.min(...xs) : null)

export function fensterMerkmale(bilder: readonly Bild[], aspect: number, von: number, bis: number): Merkmale | null {
  const fr = bilder.filter((b) => b.punkte && b.t >= von && b.t <= bis)
  if (fr.length < 3) return null
  const kL: number[] = []
  const kR: number[] = []
  const kM: number[] = []
  const hM: number[] = []
  const trunk: number[] = []
  const ankDiff: number[] = []
  const hipY: number[] = []
  const hipX: number[] = []
  const ankX: number[] = []
  const rumpf: number[] = []
  const sichten: number[] = []
  const knDiff: number[] = []
  const ankY: [number[], number[]] = [[], []]
  const ankSeq: ({ t: number; y: number } | null)[][] = [[], []]
  const signDiff: number[] = []
  const seiteSicht: [number[], number[]] = [[], []]
  let beide = 0
  for (const b of fr) {
    const p = b.punkte as readonly Pkt[]
    const [shL, shR, hiL, hiR, knL, knR, anL, anR] = [p[11], p[12], p[23], p[24], p[25], p[26], p[27], p[28]]
    const shM = ok(shL) && ok(shR) ? { x: (shL.x + shR.x) / 2, y: (shL.y + shR.y) / 2 } : ok(shL) ? shL : ok(shR) ? shR : null
    const hiM = ok(hiL) && ok(hiR) ? { x: (hiL.x + hiR.x) / 2, y: (hiL.y + hiR.y) / 2 } : ok(hiL) ? hiL : ok(hiR) ? hiR : null
    let lt: number | null = null
    if (shM && hiM) {
      lt = Math.hypot((shM.x - hiM.x) * aspect, shM.y - hiM.y)
      if (lt > 1e-6) {
        rumpf.push(lt)
        trunk.push((Math.atan2(hiM.y - shM.y, Math.abs((shM.x - hiM.x) * aspect)) * 180) / Math.PI)
      }
    }
    const kl = ok(shL) && ok(hiL) && ok(knL) && ok(anL) ? winkel(hiL, knL, anL, aspect) : null
    const kr = ok(shR) && ok(hiR) && ok(knR) && ok(anR) ? winkel(hiR, knR, anR, aspect) : null
    const hl = ok(shL) && ok(hiL) && ok(knL) ? winkel(shL, hiL, knL, aspect) : null
    const hr = ok(shR) && ok(hiR) && ok(knR) ? winkel(shR, hiR, knR, aspect) : null
    if (kl != null) kL.push(kl)
    if (kr != null) kR.push(kr)
    if (kl != null && kr != null) {
      beide++
      knDiff.push(Math.abs(kl - kr))
    }
    if (kl != null || kr != null) kM.push(kl != null && kr != null ? (kl + kr) / 2 : (kl ?? kr) as number)
    if (hl != null || hr != null) hM.push(hl != null && hr != null ? (hl + hr) / 2 : (hl ?? hr) as number)
    if (hiM) {
      hipY.push(hiM.y)
      hipX.push(hiM.x * aspect)
    }
    const aoks = [ok(anL) ? anL : null, ok(anR) ? anR : null]
    aoks.forEach((a, i) => a && ankY[i].push(a.y))
    ankSeq[0].push(aoks[0] ? { t: b.t, y: aoks[0].y } : null)
    ankSeq[1].push(aoks[1] ? { t: b.t, y: aoks[1].y } : null)
    if (aoks[0] && aoks[1]) signDiff.push(aoks[0].y - aoks[1].y)
    for (const [i, idx] of [[0, [23, 25, 27]], [1, [24, 26, 28]]] as [0 | 1, number[]][]) for (const j of idx) seiteSicht[i].push(p[j]?.visibility ?? 1)
    if (aoks[0] && aoks[1]) {
      ankDiff.push(Math.abs(aoks[0].y - aoks[1].y))
      ankX.push(Math.abs((aoks[0].x - aoks[1].x) * aspect))
    }
    for (const q of [shL, shR, hiL, hiR, knL, knR, anL, anR]) if (q) sichten.push(q.visibility ?? 1)
  }
  const L = med(rumpf)
  if (!L) return null
  // Abheben je Knöchel gegenüber dem Beginn (Median der ersten bis zu 3 erkannten Bilder), nach oben = kleineres y
  const abheben = ankY.map((ys) => (ys.length >= 3 ? (med(ys.slice(0, 3)) as number) - Math.min(...ys) : null)).map((v) => (v == null ? null : v / L))
  const ab = abheben.filter((v): v is number => v != null)
  // je Bild: das höhere Abheben beider Knöchel gegenüber ihrem Beginn; 80. Perzentil über die Bilder
  const basis = ankY.map((ys) => (ys.length >= 3 ? (med(ys.slice(0, 3)) as number) : null))
  const jeBild: number[] = []
  for (let i = 0; i < ankSeq[0].length; i++) {
    const l = [0, 1].map((s2) => (ankSeq[s2][i] && basis[s2] != null ? (basis[s2] as number) - (ankSeq[s2][i] as { y: number }).y : null)).filter((v): v is number => v != null)
    if (l.length) jeBild.push(Math.max(...l) / L)
  }
  const sf = seiteSicht.map((v) => (v.length ? v.reduce((a, c) => a + c, 0) / v.length : null)).filter((v): v is number => v != null)
  const sicht = sichten.length ? sichten.reduce((s, v) => s + v, 0) / sichten.length : null
  const uL = umfang(kL)
  const uR = umfang(kR)
  const rn = (x: number | null) => (x == null ? null : Math.round(x * 1000) / 1000)
  return {
    bilder: fr.length,
    bilderBeide: beide,
    dauerS: Math.round((fr[fr.length - 1].t - fr[0].t) * 100) / 100,
    sicht: rn(sicht),
    kniedifferenz: rn(perz(knDiff, 0.9)),
    kniePaar: uL != null && uR != null && Math.max(uL, uR) > 1 ? rn(Math.min(uL, uR) / Math.max(uL, uR)) : null,
    knieUmfang: rn(umfang(kM)),
    knieMin: rn(kM.length ? Math.min(...kM) : null),
    huefteUmfang: rn(umfang(hM)),
    rumpfUmfang: rn(umfang(trunk)),
    rumpfMin: rn(trunk.length ? Math.min(...trunk) : null),
    knoechelDiff: rn(ankDiff.length ? (perz(ankDiff, 0.9) as number) / L : null),
    abhebenMax: rn(ab.length ? Math.max(...ab) : null),
    abhebenMin: rn(ab.length === 2 ? Math.min(...ab) : null),
    abhebenP80: rn(jeBild.length >= 3 ? perz(jeBild, 0.8) : null),
    knoechelWechsel: rn(signDiff.length >= 3 ? ((perz(signDiff, 0.9) as number) - (perz(signDiff, 0.1) as number)) / L : null),
    sichtFern: rn(sf.length === 2 ? Math.min(...sf) : null),
    huefteSenkt: rn(umfang(hipY) != null ? (umfang(hipY) as number) / L : null),
    hueftWeg: rn(umfang(hipX) != null ? (umfang(hipX) as number) / L : null),
    knoechelBreite: rn(ankX.length ? (med(ankX) as number) / L : null),
  }
}
