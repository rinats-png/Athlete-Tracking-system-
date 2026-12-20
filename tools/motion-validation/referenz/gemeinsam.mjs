/**
 * Gemeinsame Bausteine für R13-B2 (ARKit gegen Vicon, FreeMoCap gegen
 * Qualisys). Rein, ohne Dateien. Ergänzt `projektion.mjs`, ohne sie zu
 * ändern (deren Hash gehört zum eingefrorenen Verfahren von R13-B).
 */
import { kamera, projiziere, SEITENVERHAELTNIS, KAMERA } from './projektion.mjs'

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2])
  return [a[0] / l, a[1] / l, a[2] / l]
}

/** Punkte, die beide Systeme wirklich liefern (MediaPipe-Indizes); alle übrigen sind Füller ohne Sichtbarkeit. */
export const ECHT_N = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]

/** Winkel im Raum und im Bild, die verglichen werden: [Name, a, b, c] (Winkel am Punkt b). */
export const WINKEL = [
  ['knie_l', 23, 25, 27],
  ['knie_r', 24, 26, 28],
  ['huefte_l', 11, 23, 25],
  ['huefte_r', 12, 24, 26],
  ['ellbogen_l', 11, 13, 15],
  ['ellbogen_r', 12, 14, 16],
  ['schulter_l', 23, 11, 13],
  ['schulter_r', 24, 12, 14],
]

/**
 * Kamera wie `projektion.kamera`, dazu «links30»: 30° aus der Frontalen zur
 * linken Körperseite gedreht (Aufstellung des zweiten iPads im ARKit-Datensatz)
 * und «seite_links» / «front» unverändert.
 */
export function kameraFuer(achsen, ansicht) {
  if (ansicht === 'links30') {
    const c = Math.cos(Math.PI / 6)
    const s = Math.sin(Math.PI / 6)
    const r = norm([c * achsen.vorn[0] + s * achsen.links[0], c * achsen.vorn[1] + s * achsen.links[1], c * achsen.vorn[2] + s * achsen.links[2]])
    return kamera({ ...achsen, links: r }, 'seite_links')
  }
  return kamera(achsen, ansicht)
}

/** Ein 3D-Bild (33 × [x,y,z]) projizieren; nicht endliche Punkte und Füller bekommen Sichtbarkeit 0. */
export function projiziereSicher(p3, cam, echt, rausch = null) {
  const ok = p3.map((p, i) => echt.includes(i) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[2]))
  // Füller und Lücken bekommen für die Projektion einen endlichen Ersatz (Beckenmitte), danach Sichtbarkeit 0
  const ersatz = Number.isFinite(p3[23]?.[0]) && Number.isFinite(p3[24]?.[0]) ? [(p3[23][0] + p3[24][0]) / 2, (p3[23][1] + p3[24][1]) / 2, (p3[23][2] + p3[24][2]) / 2] : cam.mitte
  const sauber = p3.map((p, i) => (ok[i] ? p : ersatz))
  return projiziere(sauber, cam, rausch).map((q, i) => (ok[i] ? q : { ...q, visibility: 0 }))
}

/** Gelenkwinkel im Raum (Grad) am Punkt b; null bei fehlenden Punkten. */
export function winkel3(a, b, c) {
  if (![a, b, c].every((p) => p && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[2]))) return null
  const u = sub(a, b)
  const v = sub(c, b)
  const n = Math.hypot(...u) * Math.hypot(...v)
  if (!(n > 0)) return null
  return (Math.acos(Math.min(1, Math.max(-1, dot(u, v) / n))) * 180) / Math.PI
}

/** Gelenkwinkel im Bild (Grad) wie `jointAngle` der App (Seitenverhältnis berücksichtigt); null bei unsichtbaren Punkten. */
export function winkel2(a, b, c, aspect = SEITENVERHAELTNIS) {
  if (![a, b, c].every((p) => p && p.visibility > 0 && Number.isFinite(p.x) && Number.isFinite(p.y))) return null
  const v1 = [(a.x - b.x) * aspect, a.y - b.y]
  const v2 = [(c.x - b.x) * aspect, c.y - b.y]
  const n = Math.hypot(...v1) * Math.hypot(...v2)
  if (!(n > 0)) return null
  return (Math.acos(Math.min(1, Math.max(-1, (v1[0] * v2[0] + v1[1] * v2[1]) / n))) * 180) / Math.PI
}

/** Abstand zweier Bildpunkte in Pixeln der angenommenen Kamera. */
export const pxAbstand = (a, b, k = KAMERA) => Math.hypot((a.x - b.x) * k.breitePx, (a.y - b.y) * k.hoehePx)

/** Rumpflänge im Bild (Schultermitte – Hüftmitte) in Pixeln. */
export function rumpfPx(q, k = KAMERA) {
  const s = { x: (q[11].x + q[12].x) / 2, y: (q[11].y + q[12].y) / 2 }
  const h = { x: (q[23].x + q[24].x) / 2, y: (q[23].y + q[24].y) / 2 }
  return pxAbstand(s, h, k)
}

/** Waagerechtes Körpersystem je Bild aus den Hüftpunkten (links, oben = Labor-z, vorn = links × oben). */
export function koerperSystem(p3, oben = [0, 0, 1]) {
  const l = sub(p3[23], p3[24])
  const h = dot(l, oben)
  const links = norm([l[0] - h * oben[0], l[1] - h * oben[1], l[2] - h * oben[2]])
  const vorn = [links[1] * oben[2] - links[2] * oben[1], links[2] * oben[0] - links[0] * oben[2], links[0] * oben[1] - links[1] * oben[0]]
  return { vorn, links, oben }
}

/** Vektor im Körpersystem ausdrücken: [vorn, links, oben]. */
export const imKoerper = (v, ks) => [dot(v, ks.vorn), dot(v, ks.links), dot(v, ks.oben)]

/** Sammler für Abweichungen nach Schlüssel (vorzeichenbehaftet), mit Personenzuordnung. */
export class Sammler {
  constructor() {
    this.werte = new Map()
  }
  add(schluessel, person, wert) {
    if (wert == null || !Number.isFinite(wert)) return
    let e = this.werte.get(schluessel)
    if (!e) this.werte.set(schluessel, (e = { d: [], p: new Map() }))
    e.d.push(wert)
    e.p.set(person, (e.p.get(person) ?? 0) + 1)
  }
  /** Kennzahlen je Schlüssel: n, Personen, Bias, SD, MAE, RMSE, P95 des Betrags. */
  zusammen(runde) {
    const out = {}
    for (const [k, e] of [...this.werte].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const d = e.d
      const n = d.length
      const m = d.reduce((s, x) => s + x, 0) / n
      const sd = n > 1 ? Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1)) : null
      const abs = d.map(Math.abs).sort((a, b) => a - b)
      out[k] = { n, personen: e.p.size, bias: runde(m), sd: runde(sd), mae: runde(abs.reduce((s, x) => s + x, 0) / n), rmse: runde(Math.sqrt(d.reduce((s, x) => s + x * x, 0) / n)), p95: runde(abs[Math.min(n - 1, Math.floor(0.95 * n))]) }
    }
    return out
  }
}
