import { MIN_VISIBILITY } from '@/domain/repCounter'

/**
 * Aufnahmequalität (R12.5): Belichtung, Bildausschnitt, Abstand, Schieflage,
 * Neigung und Höhe der Kamera — aus einem verkleinerten Bild und den
 * Körperpunkten. Rein (keine DOM-, Netz- oder Speicherzugriffe), damit es
 * ohne Kamera prüfbar ist.
 *
 * Was hier steht, sind **Hinweise**, keine Sperren: Die Aufstellhilfe hält
 * an ihren vier Haken fest (Körper, Ansicht, Licht, Stillstand); diese Datei
 * sagt zusätzlich, *warum* die Erkennung leiden könnte.
 *
 * ARBEITSWERTE: Die Schwellen unten (`QUALITY_LIMITS`) haben keine Quelle.
 * Es sind technische Startwerte, die mit dem Echtgeräte-Prüfmodus am Gerät
 * zu kalibrieren sind — dafür landen Helligkeit und Hinweise je Durchgang in
 * der Telemetrie (`quality`), neben dem, was der Mensch als Licht angegeben
 * hat. Keine Aussage über den Menschen, nur über das Bild.
 *
 * Geschätzt (und so angezeigt): Abstand aus dem Bildanteil des Körpers,
 * Kamerahöhe aus der Bildmitte (gilt nur bei waagrechtem Telefon), Neigung
 * aus den Weltpunkten der Erkennung (Tiefe ist die unsicherste Größe des
 * Modells — darum nur gemessen, nicht angemahnt).
 */

/** Ein Punkt der Erkennung in Bildanteilen (x, y), wie `lib/pose` ihn liefert. */
export interface QPoint {
  x: number
  y: number
  visibility?: number
}

/** Weltpunkt (Meter, Ursprung Hüftmitte, Achsen der Kamera). */
export interface QWorldPoint {
  x: number
  y: number
  z: number
  visibility?: number
}

export const QUALITY_LIMITS = {
  /** Mittlere Helligkeit, unter der das Licht nicht reicht — der bisherige Haken «Licht» (0..255). */
  minBrightness: 45,
  /** Pixel ab dieser Helligkeit gelten als ausgefressen (0..255). */
  clipLevel: 245,
  /** Anteil ausgefressener Pixel, ab dem «zu hell» gemeldet wird. */
  overShare: 0.25,
  /** Gegenlicht: Hintergrund mindestens so viel heller als der Körper … */
  backlightDelta: 50,
  /** … und selbst mindestens so hell (0..255). */
  backlightBackground: 150,
  /** Rand, innerhalb dessen ein Körperpunkt als abgeschnitten gilt (Bildanteil). */
  edge: 0.02,
  /** Körper (Nase bis Füße) über diesem Bildanteil: zu nah. */
  nearShare: 0.92,
  /** Körper unter diesem Bildanteil: unnötig weit weg (wenig Bildpunkte je Gelenk). */
  farShare: 0.35,
  /** Schieflage im Bild, ab der «Telefon schief» gemeldet wird (Grad). */
  rollDeg: 10,
  /** Frontal genug: Schulterbreite mindestens dieser Anteil der Rumpflänge … */
  frontalShare: 0.6,
  /** … und Hüftbreite mindestens dieser Anteil. */
  frontalHipShare: 0.3,
  /** Rumpfachse, Schulter- und Hüftlinie dürfen so weit auseinanderliegen und gelten noch als gemeinsam gedreht (Grad). */
  rollAgree: 12,
  /** Darüber ist es die Haltung (Liegen, Seitlage), nicht das Telefon (Grad). */
  rollMax: 45,
} as const

export interface LumaStats {
  /** Mittlere Helligkeit 0..255 (Mittel aus R, G, B — wie der Haken «Licht» bisher). */
  mean: number
  /** Anteil ausgefressener Pixel. */
  brightShare: number
  /** Mittlere Helligkeit im Kasten um den Körper bzw. außerhalb (null: kein Kasten / kein Rest). */
  person: number | null
  background: number | null
}

export interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}

/** Helligkeit eines RGBA-Bildes (z. B. 32 × 24 aus `getImageData`), optional getrennt nach Körperkasten. */
export function lumaStats(data: ArrayLike<number>, width: number, height: number, box: Box | null = null): LumaStats {
  let sum = 0
  let n = 0
  let bright = 0
  let inSum = 0
  let inN = 0
  let outSum = 0
  let outN = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const v = (data[i] + data[i + 1] + data[i + 2]) / 3
      sum += v
      n++
      if (v >= QUALITY_LIMITS.clipLevel) bright++
      if (box) {
        const cx = (x + 0.5) / width
        const cy = (y + 0.5) / height
        if (cx >= box.x0 && cx <= box.x1 && cy >= box.y0 && cy <= box.y1) {
          inSum += v
          inN++
        } else {
          outSum += v
          outN++
        }
      }
    }
  }
  return {
    mean: n > 0 ? sum / n : 0,
    brightShare: n > 0 ? bright / n : 0,
    person: inN > 0 ? inSum / inN : null,
    background: outN > 0 ? outSum / outN : null,
  }
}

const seen = (p: QPoint | undefined): p is QPoint => !!p && (p.visibility ?? 1) >= MIN_VISIBILITY && Number.isFinite(p.x) && Number.isFinite(p.y)
const mid = (a: QPoint | undefined, b: QPoint | undefined): { x: number; y: number } | null => (seen(a) && seen(b) ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null)

/** Kasten um die sichtbaren Körperpunkte, etwas erweitert (Kopf über der Nase, Kleidung), auf das Bild begrenzt. */
export function personBox(lm: readonly QPoint[] | null): Box | null {
  if (!lm) return null
  const pts = lm.filter(seen)
  if (pts.length < 4) return null
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const p of pts) {
    x0 = Math.min(x0, p.x)
    y0 = Math.min(y0, p.y)
    x1 = Math.max(x1, p.x)
    y1 = Math.max(y1, p.y)
  }
  const padX = (x1 - x0) * 0.15
  const padY = (y1 - y0) * 0.1
  const clamp = (v: number) => Math.min(1, Math.max(0, v))
  return { x0: clamp(x0 - padX), y0: clamp(y0 - padY), x1: clamp(x1 + padX), y1: clamp(y1 + padY) }
}

const HEAD = [0, 2, 5, 7, 8]
const FEET = [27, 28, 29, 30, 31, 32]

export interface Framing {
  /** Oberster Kopfpunkt und unterster Fußpunkt (Bildanteile, ausserhalb geschätzt). */
  top: number
  bottom: number
  /** Nase bis Füße als Bildanteil (≈ Körpergröße im Bild). */
  heightShare: number
  cutTop: boolean
  cutBottom: boolean
  cutSide: boolean
  /** Geschätzt aus dem Bildanteil — kein Meterwert. */
  distance: 'near' | 'ok' | 'far'
}

/** Bildausschnitt: Kopf und Füße im Bild? Körper groß genug? Ohne Kopf- oder Fußpunkte null. */
export function framing(lm: readonly QPoint[] | null): Framing | null {
  if (!lm || lm.length < 33) return null
  const head = HEAD.map((i) => lm[i]).filter((p) => p && Number.isFinite(p.y))
  const feet = FEET.map((i) => lm[i]).filter((p) => p && Number.isFinite(p.y))
  if (head.length === 0 || feet.length === 0) return null
  const top = Math.min(...head.map((p) => p.y))
  const bottom = Math.max(...feet.map((p) => p.y))
  const E = QUALITY_LIMITS.edge
  const cutTop = top < E || head.every((p) => !seen(p))
  const cutBottom = bottom > 1 - E || feet.every((p) => !seen(p))
  const xs = lm.filter(seen).map((p) => p.x)
  const cutSide = xs.length > 0 && (Math.min(...xs) < E || Math.max(...xs) > 1 - E)
  const heightShare = Math.max(0, bottom - top)
  const distance = cutTop || cutBottom || heightShare > QUALITY_LIMITS.nearShare ? 'near' : heightShare < QUALITY_LIMITS.farShare ? 'far' : 'ok'
  return { top, bottom, heightShare, cutTop, cutBottom, cutSide, distance }
}

/**
 * Schieflage des Telefons (Grad, positiv = Bild im Uhrzeigersinn gedreht),
 * geschätzt aus drei Linien, die sich bei aufrecht stehender Person mit dem
 * Telefon mitdrehen: Hüftmitte → Schultermitte gegen die Senkrechte,
 * Schulter- und Hüftlinie gegen die Waagrechte. `aspect` = Bildbreite /
 * Bildhöhe (Bildanteile sind nicht quadratisch).
 *
 * null, wenn das Bild es nicht hergibt — dann ist eine schräge Rumpfachse die
 * Haltung, nicht das Telefon (Fund aus dem Prüflauf mit Person: ein Läufer in
 * Vorlage und Dreivierteldrehung meldete «Telefon schief»):
 * - nicht frontal (Schultern schmaler als `frontalShare`, Hüften schmaler als
 *   `frontalHipShare` der Rumpflänge),
 * - die drei Linien weichen mehr als `rollAgree` voneinander ab (Vorlage,
 *   Seitneigung, Drehung),
 * - mehr als `rollMax` (Liegen, Seitlage).
 * Die echte Lage des Telefons kennt nur sein Lagesensor; den nutzt KYDON hier
 * nicht (Berechtigung unter iOS, kein Mehrwert ohne Messung am Gerät).
 */
export function rollDeg(lm: readonly QPoint[] | null, aspect: number): number | null {
  if (!lm) return null
  const s = mid(lm[11], lm[12])
  const h = mid(lm[23], lm[24])
  if (!s || !h) return null
  const dx = (s.x - h.x) * aspect
  const dy = h.y - s.y
  const torso = Math.hypot(dx, dy)
  if (torso < 1e-3) return null
  // Linie von links nach rechts im Bild (gleich, ob Vorder- oder Rückseite zur Kamera): Winkel und Länge.
  const line = (a: QPoint, b: QPoint) => {
    let x = (a.x - b.x) * aspect
    let y = a.y - b.y
    if (x < 0) {
      x = -x
      y = -y
    }
    return { deg: (Math.atan2(y, x) * 180) / Math.PI, len: Math.hypot(x, y) }
  }
  const shoulders = line(lm[11], lm[12])
  const hips = line(lm[23], lm[24])
  if (shoulders.len < QUALITY_LIMITS.frontalShare * torso || hips.len < QUALITY_LIMITS.frontalHipShare * torso) return null
  const angles = [(Math.atan2(dx, dy) * 180) / Math.PI, shoulders.deg, hips.deg]
  if (Math.max(...angles) - Math.min(...angles) > QUALITY_LIMITS.rollAgree) return null
  const roll = (angles[0] + angles[1] + angles[2]) / 3
  return Math.abs(roll) > QUALITY_LIMITS.rollMax ? null : roll
}

/**
 * Neigung der Kamera (Grad, positiv = schaut von oben herab), geschätzt aus
 * den Weltpunkten: Bei aufrechtem Körper zeigt Hüfte → Schulter lotrecht;
 * kippt die Kamera, kippt diese Linie in die Tiefe. Die Tiefe ist die
 * unsicherste Größe der Erkennung — nur zum Messen, nicht zum Mahnen.
 */
export function pitchDeg(world: readonly QWorldPoint[] | null): number | null {
  if (!world || world.length < 25) return null
  const s = [world[11], world[12]]
  const h = [world[23], world[24]]
  if ([...s, ...h].some((p) => !p || !Number.isFinite(p.y) || !Number.isFinite(p.z) || (p.visibility ?? 1) < MIN_VISIBILITY)) return null
  const vy = (s[0].y + s[1].y) / 2 - (h[0].y + h[1].y) / 2
  const vz = (s[0].z + s[1].z) / 2 - (h[0].z + h[1].z) / 2
  if (Math.hypot(vy, vz) < 0.05) return null
  return (Math.atan2(-vz, -vy) * 180) / Math.PI
}

export type HeightBand = 'aboveHead' | 'head' | 'torso' | 'thigh' | 'shin' | 'belowFeet'

/**
 * Höhe der Kamera, geschätzt: Bei waagrechtem Telefon liegt die Bildmitte
 * auf Höhe der Kamera. Welcher Körperabschnitt die Bildmitte kreuzt, sagt
 * also, wo die Kamera etwa steht — ohne Körpermaße anzunehmen.
 */
export function heightBand(lm: readonly QPoint[] | null): HeightBand | null {
  if (!lm) return null
  const nose = seen(lm[0]) ? lm[0].y : null
  const sh = mid(lm[11], lm[12])?.y ?? null
  const hip = mid(lm[23], lm[24])?.y ?? null
  const knee = mid(lm[25], lm[26])?.y ?? null
  const ankle = mid(lm[27], lm[28])?.y ?? null
  // Je Punkt der Abschnitt, der an ihm endet (von oben nach unten).
  const marks: [HeightBand, number | null][] = [['aboveHead', nose], ['head', sh], ['torso', hip], ['thigh', knee], ['shin', ankle]]
  const known = marks.filter((m): m is [HeightBand, number] => m[1] != null)
  if (known.length < 3) return null
  // Der erste Punkt unterhalb der Bildmitte: die Mitte liegt im Abschnitt darüber.
  for (const [band, y] of known) if (y >= 0.5) return band
  return 'belowFeet'
}

export type QualityWarning = 'over' | 'backlight' | 'near' | 'far' | 'tilted' | 'low' | 'high'

export interface CaptureQuality {
  luma: LumaStats | null
  framing: Framing | null
  rollDeg: number | null
  pitchDeg: number | null
  height: HeightBand | null
  /** Hinweise in der Reihenfolge ihrer Wichtigkeit. */
  warnings: QualityWarning[]
}

export function assessCapture(input: { luma: LumaStats | null; lm: readonly QPoint[] | null; world?: readonly QWorldPoint[] | null; aspect: number }): CaptureQuality {
  const L = QUALITY_LIMITS
  const f = framing(input.lm)
  const roll = rollDeg(input.lm, input.aspect)
  const height = heightBand(input.lm)
  const warnings: QualityWarning[] = []
  const l = input.luma
  if (l && l.person != null && l.background != null && l.background - l.person >= L.backlightDelta && l.background >= L.backlightBackground) warnings.push('backlight')
  else if (l && l.brightShare >= L.overShare) warnings.push('over')
  if (f?.distance === 'near') warnings.push('near')
  else if (f?.distance === 'far') warnings.push('far')
  if (roll != null && Math.abs(roll) >= L.rollDeg) warnings.push('tilted')
  if (height === 'belowFeet') warnings.push('low')
  else if (height === 'aboveHead') warnings.push('high')
  return { luma: l, framing: f, rollDeg: roll, pitchDeg: pitchDeg(input.world ?? null), height, warnings }
}
