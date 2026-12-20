/**
 * Von 3D-Markerpunkten zu Bildpunkten, wie sie die Posenerkennung liefert
 * (R13-B). Reine Funktionen, keine Dateien.
 *
 * KAMERA: Lochkamera, waagerechte Blickrichtung, hochkant 1080 × 1920 Pixel
 * (Seitenverhältnis 0,5625, wie ein Telefon im Hochformat), senkrechter
 * Öffnungswinkel 65°, Abstand 2,5 m zur Beckenmitte am Satzbeginn, Höhe 1,0 m.
 * Das sind Aufstellannahmen, keine Messung eines Geräts. Ansichten:
 *   seite_rechts  Kamera rechts vom Körper (Blick nach links)
 *   seite_links   Kamera links vom Körper
 *   front         Kamera vor dem Körper
 *   schraeg45     Kamera 45° zwischen vorn und rechts
 *
 * AUSGABE je Punkt: x, y normiert 0..1 (x über die Bildbreite, y über die
 * Höhe, y nach unten), z = Tiefe in m vor der Kamera (die App gibt sie nicht
 * weiter, `appLandmarks` entfernt sie), visibility nach Sichtbarkeitsmodell.
 *
 * SICHTBARKEITSMODELL (Annahme): Punkte hinter der Körpermitte (von der
 * Kamera aus) 0,6, davor 0,95 — angelehnt an die Beobachtung im Prüfstand
 * R12.3, dass die abgewandte Seite seitlich deutlich weniger sichtbar ist
 * (`SIDE_SWITCH_VIS` in src/domain/repCounter.ts); nicht an Aufnahmen vermessen.
 *
 * RAUSCHEN («verrauscht»): unabhängiges Gaußrauschen je Punkt, Bild und Achse,
 * σ = 0,004 der Bildhöhe (≈ 8 px bei 1920 px), in Pixeln gleich in x und y.
 * Simulationsannahme ohne Quelle für das tatsächliche Zittern der
 * Posenerkennung; getrennt von «unverrauscht» ausgewiesen.
 */
import { mulberry32 } from './split.mjs'

export const KAMERA = Object.freeze({ breitePx: 1080, hoehePx: 1920, vfovGrad: 65, abstandM: 2.5, hoeheM: 1.0 })
export const SEITENVERHAELTNIS = KAMERA.breitePx / KAMERA.hoehePx
export const RAUSCHEN_SIGMA = 0.004
export const SICHTBAR_NAH = 0.95
export const SICHTBAR_FERN = 0.6
export const ANSICHTEN = ['seite_rechts', 'seite_links', 'front', 'schraeg45']

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a) => mul(a, 1 / Math.hypot(...a))

/** Kamera aus Körperachsen (`achsen` der Vorbereitung) und Ansicht. */
export function kamera(achsen, ansicht, k = KAMERA) {
  const { vorn, links, oben, beckenMitte } = achsen
  const richtung = { seite_rechts: mul(links, -1), seite_links: links, front: vorn, schraeg45: norm(sub(vorn, links)) }[ansicht]
  if (!richtung) throw new Error(`Ansicht ${ansicht} unbekannt`)
  const ziel = [beckenMitte[0], beckenMitte[1], k.hoeheM]
  const pos = add(ziel, mul(richtung, k.abstandM))
  const blick = mul(richtung, -1)
  const rechts = norm(cross(blick, oben))
  const hoch = cross(rechts, blick)
  const f = k.hoehePx / 2 / Math.tan(((k.vfovGrad / 2) * Math.PI) / 180)
  return { pos, blick, rechts, hoch, f, mitte: [beckenMitte[0], beckenMitte[1], beckenMitte[2]], k }
}

/** Ein Bild (33 × [x, y, z] in m) in Bildpunkte. `rausch` = Funktion für N(0,1) oder null. */
export function projiziere(p3, cam, rausch = null) {
  const { pos, blick, rechts, hoch, f, k } = cam
  // Tiefe der Körpermitte in diesem Bild: Mittel der Hüft- und Schulterpunkte.
  const koerper = [11, 12, 23, 24].map((i) => dot(sub(p3[i], pos), blick))
  const tiefeMitte = koerper.reduce((s, x) => s + x, 0) / koerper.length
  return p3.map((p) => {
    const d = sub(p, pos)
    const z = dot(d, blick)
    let u = (f * dot(d, rechts)) / z + k.breitePx / 2
    let v = (-f * dot(d, hoch)) / z + k.hoehePx / 2
    if (rausch) {
      u += rausch() * RAUSCHEN_SIGMA * k.hoehePx
      v += rausch() * RAUSCHEN_SIGMA * k.hoehePx
    }
    return { x: u / k.breitePx, y: v / k.hoehePx, z, visibility: z > tiefeMitte + 0.02 ? SICHTBAR_FERN : SICHTBAR_NAH }
  })
}

/** Normalverteilte Zufallszahlen (Box-Muller) mit festem Keim. */
export function gauss(seed) {
  const r = mulberry32(seed)
  let rest = null
  return () => {
    if (rest != null) {
      const x = rest
      rest = null
      return x
    }
    const u = Math.max(r(), 1e-12)
    const w = r()
    const m = Math.sqrt(-2 * Math.log(u))
    rest = m * Math.sin(2 * Math.PI * w)
    return m * Math.cos(2 * Math.PI * w)
  }
}

/** Keim aus einem Text (FNV-1a), damit jede Probe ihr eigenes, reproduzierbares Rauschen hat. */
export function keim(text) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0
  return h
}

/**
 * 3D-Bilder (100 Hz, Float32Array n × 33 × 3) auf eine Bildrate bringen
 * (lineare Interpolation) und optional eine Standphase vor und nach dem
 * Satz anhängen (erstes bzw. letztes Bild gehalten).
 */
export function zeitreihe(roh, n, t0, fsRoh, fps, standS = 0) {
  const punkt = (k, i) => [roh[(k * 33 + i) * 3], roh[(k * 33 + i) * 3 + 1], roh[(k * 33 + i) * 3 + 2]]
  const bild = (k) => Array.from({ length: 33 }, (_, i) => punkt(k, i))
  const dauer = (n - 1) / fsRoh
  const out = []
  const schritt = 1 / fps
  const nStand = Math.round(standS * fps)
  for (let j = nStand; j > 0; j--) out.push({ t: t0 - j * schritt, p3: bild(0), stand: true })
  const m = Math.floor(dauer * fps + 1e-9)
  for (let j = 0; j <= m; j++) {
    const x = j * schritt * fsRoh
    const k = Math.min(n - 2, Math.floor(x))
    const a = x - k
    const p3 = Array.from({ length: 33 }, (_, i) => {
      const p = punkt(k, i)
      const q = punkt(k + 1, i)
      return [p[0] + (q[0] - p[0]) * a, p[1] + (q[1] - p[1]) * a, p[2] + (q[2] - p[2]) * a]
    })
    out.push({ t: t0 + j * schritt, p3, stand: false })
  }
  const tEnde = out[out.length - 1].t
  for (let j = 1; j <= nStand; j++) out.push({ t: tEnde + j * schritt, p3: bild(n - 1), stand: true })
  return out
}

/** Gelenkwinkel im Raum (Grad) am Punkt b. */
export function winkel3d(a, b, c) {
  const u = sub(a, b)
  const v = sub(c, b)
  const cos = Math.min(1, Math.max(-1, dot(u, v) / (Math.hypot(...u) * Math.hypot(...v))))
  return (Math.acos(cos) * 180) / Math.PI
}

/** Kniewinkel im Raum je Seite (0 = links: 23-25-27, 1 = rechts: 24-26-28). */
export const knie3d = (p3, seite) => (seite === 0 ? winkel3d(p3[23], p3[25], p3[27]) : winkel3d(p3[24], p3[26], p3[28]))
