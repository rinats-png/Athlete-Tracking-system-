/**
 * Ruhemessung (R12.17 für das Skelettmodul R12.4): Der Mensch steht still,
 * die Kamera erkennt jedes Bild zweimal — im Videomodus (wie der Zähler) und
 * im Einzelbildmodus (jedes Bild für sich). Rein, ohne Kamera prüfbar.
 *
 * 1. **Rauschen je Punkt**: Streuung der Bild-zu-Bild-Differenzen / √2. Das
 *    schätzt die Streuung von weißem Rauschen und ist unempfindlich gegen
 *    langsames Schwanken des Körpers (das Differenzen kaum ändert). Bild-x
 *    in Bildhöhen (× Seitenverhältnis), damit x und y vergleichbar sind; Welt
 *    in Millimetern.
 * 2. **Glättet die Erkennung intern?** Gleiche Bilder, zwei Modi: Ist das
 *    Rauschen im Videomodus deutlich kleiner als im Einzelbildmodus, glättet
 *    die Erkennung über die Zeit (dann im Skelett-Tracker `smooth: false`).
 *    Das Verhältnis ist die Messgröße; `SMOOTHING_HINT` (Arbeitswert ohne
 *    Quelle) trennt nur die Anzeige «spricht für Glättung».
 *
 * Grenzen: Der Einzelbildmodus sucht die Person in jedem Bild neu und kann
 * dabei selbst etwas anders liegen; ein Verhältnis um 1 heißt «kein Hinweis»,
 * nicht «sicher keine Glättung».
 */

export interface NoisePoint {
  x: number
  y: number
  z?: number
  visibility?: number
  presence?: number
}

export interface NoiseFrame {
  /** Bildzeit in ms. */
  t: number
  aspect: number
  /** Videomodus (wie der Zähler). */
  video: readonly NoisePoint[] | null
  /** Weltpunkte des Videomodus (Meter). */
  world: readonly NoisePoint[] | null
  /** Einzelbildmodus, gleiches Bild; null, wenn nicht gemessen oder keine Person. */
  image?: readonly NoisePoint[] | null
}

export interface PointNoise {
  /** Rauschen Bild x/y (Bildhöhen) und z (Modellmaßstab ≈ x), Videomodus. */
  x: number | null
  y: number | null
  z: number | null
  /** Rauschen Welt x/y/z in mm, Videomodus. */
  wx: number | null
  wy: number | null
  wz: number | null
  /** Rauschen Bild x/y im Einzelbildmodus (Bildhöhen). */
  ix: number | null
  iy: number | null
  visibility: number | null
  presence: number | null
}

export interface NoiseSummary {
  frames: number
  durationS: number | null
  /** Anteil der Bilder mit Person (Videomodus). */
  poseShare: number | null
  /** Bilder mit Person in beiden Modi. */
  pairedFrames: number
  /** Je Punkt (33, Reihenfolge der Erkennung). */
  points: PointNoise[]
  /** Median des Bildrauschens (x, y) über Rumpf und Gliedmaßen, Video- und Einzelbildmodus. */
  videoNoise: number | null
  imageNoise: number | null
  /** videoNoise / imageNoise; deutlich unter 1 spricht für Glättung im Videomodus. */
  smoothingRatio: number | null
}

/** Unter diesem Verhältnis zeigt die Seite «spricht für interne Glättung» (Arbeitswert). */
export const SMOOTHING_HINT = 0.7
/** Mindestens so viele Differenzen je Punkt, sonst kein Wert. */
const MIN_DIFFS = 10
/** Punkte für den Vergleich: Schultern bis Knöchel (ohne Gesicht, Hände, Füße — dort ist die Erkennung am unruhigsten). */
const CORE = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]

const diffNoise = (values: (number | null)[]): number | null => {
  const d: number[] = []
  for (let i = 1; i < values.length; i++) {
    const a = values[i - 1]
    const b = values[i]
    if (a != null && b != null && Number.isFinite(a) && Number.isFinite(b)) d.push(b - a)
  }
  if (d.length < MIN_DIFFS) return null
  const mean = d.reduce((s, v) => s + v, 0) / d.length
  const v = d.reduce((s, x) => s + (x - mean) ** 2, 0) / (d.length - 1)
  return Math.sqrt(v) / Math.SQRT2
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : null)

const median = (xs: number[]): number | null => {
  if (xs.length === 0) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** Nur Punkte, die die Erkennung als sichtbar meldet, gehen ins Rauschen ein. */
const ok = (p: NoisePoint | undefined): p is NoisePoint => !!p && (p.visibility ?? 1) >= 0.5

export function summarizeNoise(frames: readonly NoiseFrame[]): NoiseSummary {
  const n = frames.length
  const withPose = frames.filter((f) => f.video).length
  const paired = frames.filter((f) => f.video && f.image).length
  const points: PointNoise[] = []
  for (let i = 0; i < 33; i++) {
    const col = (pick: (f: NoiseFrame) => number | null) => frames.map(pick)
    const vp = (f: NoiseFrame) => (ok(f.video?.[i]) ? f.video![i] : null)
    const ip = (f: NoiseFrame) => (ok(f.image?.[i]) ? f.image![i] : null)
    const wp = (f: NoiseFrame) => (ok(f.video?.[i]) && f.world?.[i] ? f.world[i] : null)
    const vis = frames.map((f) => f.video?.[i]?.visibility).filter((v): v is number => v != null)
    const pres = frames.map((f) => f.video?.[i]?.presence).filter((v): v is number => v != null)
    const mm = (v: number | null) => (v == null ? null : v * 1000)
    points.push({
      x: diffNoise(col((f) => (vp(f) ? vp(f)!.x * f.aspect : null))),
      y: diffNoise(col((f) => vp(f)?.y ?? null)),
      z: diffNoise(col((f) => vp(f)?.z ?? null)),
      wx: mm(diffNoise(col((f) => wp(f)?.x ?? null))),
      wy: mm(diffNoise(col((f) => wp(f)?.y ?? null))),
      wz: mm(diffNoise(col((f) => wp(f)?.z ?? null))),
      ix: diffNoise(col((f) => (ip(f) ? ip(f)!.x * f.aspect : null))),
      iy: diffNoise(col((f) => ip(f)?.y ?? null)),
      visibility: mean(vis),
      presence: mean(pres),
    })
  }
  // Vergleich nur auf denselben Bildern: Video nur dort, wo auch der Einzelbildmodus eine Person fand.
  const pairedFrames = frames.map((f) => (f.video && f.image ? f : { ...f, video: null, image: null }))
  const vCore: number[] = []
  const iCore: number[] = []
  for (const i of CORE) {
    const vx = diffNoise(pairedFrames.map((f) => (ok(f.video?.[i]) && ok(f.image?.[i]) ? f.video![i].x * f.aspect : null)))
    const vy = diffNoise(pairedFrames.map((f) => (ok(f.video?.[i]) && ok(f.image?.[i]) ? f.video![i].y : null)))
    const ix = diffNoise(pairedFrames.map((f) => (ok(f.video?.[i]) && ok(f.image?.[i]) ? f.image![i].x * f.aspect : null)))
    const iy = diffNoise(pairedFrames.map((f) => (ok(f.video?.[i]) && ok(f.image?.[i]) ? f.image![i].y : null)))
    if (vx != null && vy != null && ix != null && iy != null) {
      vCore.push((vx + vy) / 2)
      iCore.push((ix + iy) / 2)
    }
  }
  const videoNoise = median(vCore)
  const imageNoise = median(iCore)
  const t0 = frames[0]?.t
  const t1 = frames[n - 1]?.t
  return {
    frames: n,
    durationS: n > 1 && t1 > t0 ? (t1 - t0) / 1000 : null,
    poseShare: n > 0 ? withPose / n : null,
    pairedFrames: paired,
    points,
    videoNoise,
    imageNoise,
    smoothingRatio: videoNoise != null && imageNoise != null && imageNoise > 0 ? videoNoise / imageNoise : null,
  }
}
