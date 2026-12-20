/**
 * Kameramodell des Bewegungsgenerators (R12.3): Lochkamera eines Telefons.
 *
 * Projiziert die 33 Weltpunkte ins Bild und liefert sie so, wie die
 * Pose-Erkennung sie dem Zähler gibt: x, y normiert auf 0..1 (y nach unten),
 * z als Tiefe relativ zur Hüftmitte im Maßstab von x, `visibility` 0..1.
 *
 * ANNAHMEN (nicht vermessen, mit realen Aufnahmen zu prüfen):
 * - Sichtfeld 60° über die lange Bildseite, quadratische Pixel, keine
 *   Linsenverzeichnung.
 * - Sichtbarkeit: Punkte auf der kameraabgewandten Körperseite werden mit
 *   wachsender Seitlichkeit unsicherer (reine Seitenansicht ≈ 0,45, also
 *   unter der Erkennungsgrenze von 0,5), ihre Lage streut stärker. Punkte
 *   außerhalb des Bildes ≈ 0,1. Explizit verdeckte Punkte 0,05–0,35.
 * - Rauschen: zeitlich korreliertes Zittern je Punkt (Zeitkonstante 0,1 s)
 *   in Anteilen der Körperhöhe im Bild, dazu seltene Ausreißer.
 * Das ist ein Modell der Erkennungsfehler, keine Messung des Erkenners.
 */
import { add, clamp, cross, dot, mul, norm, RAD, sub, v3, type V3, type Zufall } from './mathe'
import { seiteVon } from './koerper'

export interface KameraEinstellung {
  /** Lage um die Person (Grad): 0 = vor der Person, +90 = links von ihr, −90 = rechts, 45 = schräg vorn links. */
  azimut: number
  /** Waagerechter Abstand zum Bezugspunkt (m). */
  abstand: number
  /** Höhe des Objektivs über dem Boden (m). */
  hoehe: number
  /** Neigung nach unten (Grad, negativ = nach oben). */
  neigung: number
  /** Verdrehung um die Blickachse (Grad; Telefon schief). */
  rollen: number
  /** Bildgröße in Pixeln (nur das Seitenverhältnis zählt). */
  breite: number
  hoeheBild: number
  /** Sichtfeld über die lange Bildseite (Grad). */
  sichtfeld: number
}

export const HOCHFORMAT = { breite: 720, hoeheBild: 960 } as const
export const QUERFORMAT = { breite: 960, hoeheBild: 720 } as const

export function kamera(teil: Partial<KameraEinstellung> & { quer?: boolean } = {}): KameraEinstellung {
  const fmt = teil.quer ? QUERFORMAT : HOCHFORMAT
  return { azimut: 90, abstand: 3, hoehe: 1, neigung: 0, rollen: 0, sichtfeld: 60, ...fmt, ...teil }
}

export interface ProjLandmark {
  x: number
  y: number
  /** Wahre relative Tiefe (rauschfrei) — nur theoretische Obergrenze (R12.19a). */
  z: number
  visibility: number
  /** Geschätzte Tiefe nach dem Tiefenrauschmodell (`tiefe.ts`, R12.19a); so liefert sie eine Erkennung. */
  zGeschaetzt?: number
}

interface Rahmen {
  pos: V3
  vor: V3
  rechts: V3
  hoch: V3
  f: number
}

/** Kamerarahmen: Position um den Bezugspunkt (x, z), Blick waagerecht auf ihn, dann geneigt und gerollt. */
export function rahmen(k: KameraEinstellung, bezug: V3, gier = 0): Rahmen {
  const a = (k.azimut + gier) * RAD
  // Azimut 0: Kamera vor der Person (+z), 90: links (+x).
  const pos = v3(bezug.x + Math.sin(a) * k.abstand, k.hoehe, bezug.z + Math.cos(a) * k.abstand)
  let vor = norm(v3(bezug.x - pos.x, 0, bezug.z - pos.z))
  const welthoch = v3(0, 1, 0)
  let rechts = norm(cross(vor, welthoch))
  // Neigen um die Rechts-Achse (nach unten positiv).
  const n = k.neigung * RAD
  vor = norm(add(mul(vor, Math.cos(n)), mul(welthoch, -Math.sin(n))))
  let hoch = norm(cross(rechts, vor))
  // Rollen um die Blickachse.
  const r = k.rollen * RAD
  const r2 = norm(add(mul(rechts, Math.cos(r)), mul(hoch, Math.sin(r))))
  hoch = norm(cross(r2, vor))
  rechts = r2
  const lang = Math.max(k.breite, k.hoeheBild)
  const f = lang / 2 / Math.tan((k.sichtfeld / 2) * RAD)
  return { pos, vor, rechts, hoch, f }
}

export interface Bildpunkt {
  /** Pixel. */
  u: number
  v: number
  /** Tiefe entlang der Blickachse (m). */
  tiefe: number
}

export function projiziere(r: Rahmen, k: KameraEinstellung, p: V3): Bildpunkt {
  const d = sub(p, r.pos)
  const zc = Math.max(0.05, dot(d, r.vor))
  return { u: k.breite / 2 + (r.f * dot(d, r.rechts)) / zc, v: k.hoeheBild / 2 - (r.f * dot(d, r.hoch)) / zc, tiefe: zc }
}

export interface Verdeckung {
  von: number
  bis: number
  punkte: readonly number[]
}

export interface Bildfehler {
  /** Zittern als Anteil der Körperhöhe im Bild (Standardabweichung). */
  rauschen: number
  /** Wahrscheinlichkeit je Punkt und Bild für einen Ausreißer. */
  ausreisser: number
}

export interface Rauschzustand {
  e: { x: number; y: number }[]
  t: number | null
}
export const neuesRauschen = (): Rauschzustand => ({ e: Array.from({ length: 33 }, () => ({ x: 0, y: 0 })), t: null })

/**
 * Ein Bild: Weltpunkte → Körperpunkte wie aus der Pose-Erkennung.
 * `achsen` = Querachsen von Rumpf und Becken (Welt), um die kameraabgewandte Seite zu bestimmen.
 */
export function bild(
  welt: readonly V3[],
  achsen: { rumpfX: V3; beckenX: V3 },
  k: KameraEinstellung,
  r: Rahmen,
  t: number,
  fehler: Bildfehler,
  zustand: Rauschzustand,
  z: Zufall,
  verdeckt: ReadonlySet<number>,
): ProjLandmark[] {
  const bp = welt.map((p) => projiziere(r, k, p))
  const hueftTiefe = (bp[23].tiefe + bp[24].tiefe) / 2
  const ys = bp.map((b) => b.v)
  const koerperPx = Math.max(40, Math.max(...ys) - Math.min(...ys))
  const sigma = fehler.rauschen * koerperPx
  const dt = zustand.t == null ? 1 : Math.max(0, t - zustand.t)
  const rho = Math.exp(-dt / 0.1)
  const neu = Math.sqrt(Math.max(0, 1 - rho * rho))
  zustand.t = t
  // Blickrichtung von der Person zur Kamera.
  const zurKamera = norm(sub(r.pos, mul(add(welt[23], welt[24]), 0.5)))
  const out: ProjLandmark[] = []
  for (let i = 0; i < welt.length; i++) {
    const s = seiteVon(i)
    let vis = 0.97 + 0.02 * z.gauss()
    let streu = 1
    if (s != null) {
      const quer = i >= 23 ? achsen.beckenX : achsen.rumpfX
      const nach = s === 0 ? 1 : -1
      // > 0: Punkt liegt auf der kamerazugewandten Seite.
      const c = nach * dot(quer, zurKamera)
      if (c < 0) {
        vis -= 0.52 * -c
        streu += 2.5 * -c
      }
    }
    const b = bp[i]
    let u = b.u
    let v = b.v
    const e = zustand.e[i]
    e.x = rho * e.x + neu * z.gauss()
    e.y = rho * e.y + neu * z.gauss()
    u += sigma * streu * e.x
    v += sigma * streu * e.y
    if (fehler.ausreisser > 0 && z.chance(fehler.ausreisser)) {
      u += z.gauss() * 0.06 * koerperPx
      v += z.gauss() * 0.06 * koerperPx
    }
    if (verdeckt.has(i)) {
      vis = z.range(0.05, 0.35)
      u += z.gauss() * 0.05 * koerperPx
      v += z.gauss() * 0.05 * koerperPx
    }
    const x = u / k.breite
    const y = v / k.hoeheBild
    if (x < 0 || x > 1 || y < 0 || y > 1) vis = Math.min(vis, z.range(0.03, 0.2))
    out.push({ x, y, z: ((b.tiefe - hueftTiefe) * r.f) / k.breite / Math.max(0.3, hueftTiefe), visibility: clamp(vis, 0, 1) })
  }
  return out
}

/** Seitenverhältnis wie in `CameraCounter` (Breite/Höhe des Videobilds). */
export const seitenverhaeltnis = (k: KameraEinstellung): number => k.breite / k.hoeheBild
