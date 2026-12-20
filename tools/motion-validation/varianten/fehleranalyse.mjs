/**
 * Punkt 1 (R13.20-K): gepaarte Fehleranalyse MediaPipe gegen RTMPose für alle
 * 131 MyDeadlift-Entwicklungsvideos, Regel `deadlift` (wie die App sie für
 * Kreuzheben wählt), derselbe App-Code für beide Punktfolgen.
 *
 * Je Video und Punktfolge: Zählung, Ursache (feste Regeln, unten), gebundene
 * Seite und Seitenwechsel, Sichtbarkeit je relevantem Gelenk und Seite,
 * Ansicht, Blickrichtung, kameranahe Seite, Geschwindigkeit, Ausgangsstellung.
 * Gepaart: Vier-Felder-Tafel, McNemar exakt und für Cluster (Person),
 * Wilson-Intervalle, Cluster-Bootstrap der Differenz.
 *
 * Keine kausalen Aussagen: Aufschlüsselungen nennen Zusammenhänge mit
 * Unsicherheit; Ursachen sind regelbasierte Zuordnungen aus dem Zähler.
 */
import { median, mittel, quantil, runde } from './statistik.mjs'

export const GELENKE = ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle', 'heel', 'foot']
const IDX = { shoulder: [11, 12], elbow: [13, 14], wrist: [15, 16], hip: [23, 24], knee: [25, 26], ankle: [27, 28], heel: [29, 30], foot: [31, 32] }
/** Punkte, die die Regel `deadlift` und ihr Bewegungsmodell brauchen (Zählwinkel Hüfte, kneeHipRatio, wristOverKnee). */
export const REGELPUNKTE = ['shoulder', 'hip', 'knee', 'ankle', 'wrist']

/** Sichtbarkeit je Gelenk und Seite: Mittel und Anteil ≥ Schwelle. */
export function sichtbarkeit(bilder, schwelle = 0.5, werte = null) {
  const out = {}
  for (const g of GELENKE)
    for (const s of [0, 1]) {
      const v = []
      bilder.forEach((b, i) => {
        const roh = werte ? werte[i]?.[IDX[g][s]] : b.punkte?.[IDX[g][s]]?.visibility
        v.push(roh == null ? 0 : roh)
      })
      out[`${g}_${s === 0 ? 'L' : 'R'}`] = { mittel: runde(mittel(v)), anteil: runde(v.filter((x) => x >= schwelle).length / Math.max(1, v.length)) }
    }
  return out
}

/** Kameranahe Seite aus der MediaPipe-Tiefe (z kleiner = näher) und Blickrichtung aus Nase gegen Hüftmitte. */
export function lage(bilder) {
  const dz = []
  const blick = []
  for (const b of bilder) {
    const p = b.punkte
    if (!p) continue
    const z = (i) => p[i]?.z
    const d = ['hip', 'shoulder', 'knee'].map((g) => (z(IDX[g][0]) != null && z(IDX[g][1]) != null ? z(IDX[g][0]) - z(IDX[g][1]) : null)).filter((x) => x != null)
    if (d.length) dz.push(mittel(d))
    const nase = p[0]
    const hx = (p[23].x + p[24].x) / 2
    if (nase && (nase.visibility ?? 0) >= 0.5) blick.push(nase.x - hx)
  }
  const m = median(dz)
  return { naheSeite: m == null ? null : m < 0 ? 'L' : 'R', tiefeDiff: runde(m), blick: median(blick) == null ? null : median(blick) > 0 ? 'rechts' : 'links' }
}

/**
 * Ursache einer Zählung (feste Reihenfolge, nur Zählerdaten):
 * richtig · doppelt (Scheinzyklus: erster Zyklus, Umfang < 60 % des größten) bzw. doppelt_sonst ·
 * grenzwert_knapp (abgelehnt, Wert ≤ 0,05 über der Grenze) · grenzwert_deutlich ·
 * verdeckt (nicht beurteilbar wegen verdeckter Merkmalspunkte; welche Punkte fehlten) ·
 * anderes_merkmal · nicht_geschlossen (Video endet vor der Rückkehr) · umfang_zu_klein · kein_winkel.
 */
export function ursache(lauf, regelBild, rueckAnteil = 0.8, minUmfang = 35) {
  const n = lauf.wdh.length
  if (n === 1) return { art: 'richtig' }
  if (n >= 2) {
    const roms = lauf.wdh.map((r) => r.romDeg)
    const schein = lauf.wdh[0].romDeg < 0.6 * Math.max(...roms)
    return { art: schein ? 'doppelt_scheinzyklus' : 'doppelt_sonst', erster: { startT: lauf.wdh[0].startT, endT: lauf.wdh[0].endT, rom: lauf.wdh[0].romDeg }, roms }
  }
  if (lauf.verworfen.length) {
    const c = [...lauf.verworfen].sort((a, b) => b.romDeg - a.romDeg)[0]
    const a = c.assessment
    if (a.verdict === 'rejected') {
      const r = a.requirements.find((q) => q.id === a.reason)
      if (r && r.value != null) {
        const ueber = r.op === 'atMost' ? r.value - r.bound : r.bound - r.value
        return { art: ueber <= 0.05 ? 'grenzwert_knapp' : 'grenzwert_deutlich', merkmal: a.reason, wert: r.value, grenze: r.bound, rom: c.romDeg }
      }
      return { art: 'anderes_merkmal', merkmal: a.reason, rom: c.romDeg }
    }
    if (a.reason === 'occluded') {
      const fehlend = a.requirements.filter((q) => q.value == null && !q.advisory).map((q) => q.id)
      // Welche Punkte waren im Startbild auf beiden Seiten < 0,5 (Merkmale nehmen «start»)?
      const b = regelBild(c.startT)
      const unsichtbar = b ? REGELPUNKTE.filter((g) => IDX[g].every((i) => (b.punkte?.[i]?.visibility ?? 0) < 0.5)) : null
      return { art: 'verdeckt', merkmale: fehlend, startUnsichtbar: unsichtbar, rom: c.romDeg }
    }
    return { art: `nicht_beurteilbar_${a.reason}`, rom: c.romDeg }
  }
  // Kein geschlossener Zyklus: Winkelverlauf prüfen.
  const w = lauf.winkel.filter((x) => x != null)
  if (w.length < 0.5 * lauf.winkel.length) return { art: 'kein_winkel', anteil: runde(w.length / Math.max(1, lauf.winkel.length)) }
  const lo = Math.min(...w)
  const hi = Math.max(...w)
  if (hi - lo < minUmfang) return { art: 'umfang_zu_klein', umfang: runde(hi - lo, 1) }
  // Kreuzheben: Start gebeugt (lo), strecken (hi), zurück bis lo + (1 − 0,8)·Umfang.
  const start = Math.min(...w.slice(0, Math.max(3, Math.round(w.length * 0.4))))
  const noetig = hi - (hi - start) * rueckAnteil
  const ende = w.slice(-5)
  return { art: 'nicht_geschlossen', startWinkel: runde(start, 1), maxWinkel: runde(hi, 1), noetigBis: runde(noetig, 1), endWinkel: ende.map((x) => runde(x, 1)), kleinsterNachMax: runde(Math.min(...w.slice(w.indexOf(hi))), 1) }
}

/** Geschwindigkeit und Ausgangsstellung aus einer Punktfolge (geglätteter Hüftwinkel der App-Seite). */
export function bewegung(lauf) {
  const t = []
  const w = []
  lauf.winkel.forEach((x, i) => {
    if (x != null) {
      t.push(lauf.zeiten[i])
      w.push(x)
    }
  })
  if (w.length < 10) return { dauerS: null, spitzeGradS: null }
  // gleitendes Mittel über 5 Bilder
  const g = w.map((_, i) => mittel(w.slice(Math.max(0, i - 2), i + 3)))
  let spitze = 0
  for (let i = 1; i < g.length; i++) {
    const dt = t[i] - t[i - 1]
    if (dt > 0) spitze = Math.max(spitze, Math.abs(g[i] - g[i - 1]) / dt)
  }
  const iMax = g.indexOf(Math.max(...g))
  const iMin = g.slice(0, Math.max(1, iMax)).indexOf(Math.min(...g.slice(0, Math.max(1, iMax))))
  return { hebenS: runde(t[iMax] - t[iMin], 2), spitzeGradS: runde(spitze, 0) }
}

/** Ausgangsstellung: Merkmalswerte des ersten bewerteten Zyklus (gezählt oder verworfen) und Hüftwinkel im Start. */
export function ausgangsstellung(lauf) {
  const z = lauf.wdh[0] ?? [...lauf.verworfen].sort((a, b) => b.romDeg - a.romDeg)[0] ?? null
  const req = (id) => z?.assessment?.requirements?.find((q) => q.id === id)?.value ?? null
  const w = lauf.winkel.filter((x) => x != null)
  return { kneeHipRatio: req('hipDominant'), wristOverKnee: req('handsBelowKnee'), startHuefte: w.length ? runde(Math.min(...w.slice(0, Math.max(3, Math.round(w.length * 0.4)))), 1) : null }
}

export function klasse(n, wahr = 1) {
  return n === wahr ? 'richtig' : n < wahr ? 'zu_wenig' : 'zu_viel'
}

export function vierFelder(paare) {
  const t = { beide: 0, nurA: 0, nurB: 0, keins: 0 }
  for (const p of paare) {
    if (p.a && p.b) t.beide++
    else if (p.a) t.nurA++
    else if (p.b) t.nurB++
    else t.keins++
  }
  return t
}

export { median, mittel, quantil }
