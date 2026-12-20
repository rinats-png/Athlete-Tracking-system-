/**
 * Hantel und Körper im selben Video, gemeinsam über die Zeit (R12.11,
 * Untersuchung; docs/r12/hantelanalyse.md §6).
 *
 * Reine Rechnung. Eingabe: das Ergebnis der Hantelauswertung (Zeitreihe in
 * der Scheibenebene) und je Videobild die Körperpunkte (MediaPipe-Reihenfolge,
 * 33 Punkte in Bildanteilen 0..1 mit Sichtbarkeit) — aus DENSELBEN Bildern
 * gelesen, also ohne Uhrenabgleich.
 *
 * WAS BELASTBAR IST und deshalb hier steht: ZEITBEZÜGE. Beide Reihen haben
 * dieselben Bildzeitpunkte; der Zeitpunkt eines Extrems hängt weder am
 * Maßstab noch an der Tiefe im Raum. Gerechnet wird je Wiederholung der
 * Zeitversatz zwischen dem tiefsten Punkt der Hüfte und dem tiefsten Punkt
 * der Hantel (Umkehr unten), auf ein Bild genau (Auflösung, kein Fehlerband).
 *
 * WAS NICHT BELASTBAR IST und deshalb fehlt: Abstände zwischen Hantel und
 * Körper in cm (die Scheibe liegt eine halbe Stangenlänge vor der
 * Körpermitte — anderer Maßstab, Perspektive je nach Lage im Bild),
 * Gelenkwinkel als anatomische Winkel (2D-Bildwinkel, R12.6) und jede
 * Bewertung («zu früh», «falsch»): dafür fehlen geprüfte Regeln.
 */

import { MAX_REP_GAP_S, MIN_REP_COVERAGE, type BarPathResult } from '@/domain/barPath'

export interface BodyPoint {
  x: number
  y: number
  visibility: number
}

/** Körperpunkte eines Videobilds (null: keine Person erkannt). */
export interface BodyFrame {
  t: number
  points: BodyPoint[] | null
}

export interface BodyBarRep {
  index: number
  /** Tiefster Punkt der Hantel (s im Video, auf Bruchteile eines Bildes eingepasst). */
  barLowS: number
  /** Tiefster Punkt der Hüfte (s), null ohne genug sichtbare Hüfte. */
  hipLowS: number | null
  /** Hüfte minus Hantel, s (positiv: die Hüfte erreicht ihren tiefsten Punkt später). */
  offsetS: number | null
  /** Auflösung: ein Bildabstand (s). Unterschiede darunter sind nicht zu unterscheiden. */
  resolutionS: number
  /** Warum kein Versatz. */
  omit: 'hipHidden' | null
}

/** Mindestsichtbarkeit eines Körperpunkts (wie im Kamerazähler, docs/r11/bewegungsanalyse.md). */
export const BODY_MIN_VISIBILITY = 0.5
const LEFT_HIP = 23
const RIGHT_HIP = 24

/** Höhe der Hüfte im Bild (Anteil, nach unten wachsend): Mittel der sichtbaren Hüftpunkte. */
export function hipY(points: BodyPoint[] | null): number | null {
  if (!points || points.length < 25) return null
  const vis = [points[LEFT_HIP], points[RIGHT_HIP]].filter((p) => p && p.visibility >= BODY_MIN_VISIBILITY)
  if (!vis.length) return null
  return vis.reduce((s, p) => s + p.y, 0) / vis.length
}

/** Zeit des Extrems bei Index i, mit einer Parabel durch die Nachbarn auf Bruchteile eines Bildes eingepasst. */
function refineExtremum(t: number[], v: number[], i: number): number {
  if (i <= 0 || i >= v.length - 1) return t[i]
  const a = v[i - 1], b = v[i], c = v[i + 1]
  const den = a - 2 * b + c
  if (!Number.isFinite(den) || den === 0) return t[i]
  const off = Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / den))
  const dt = off >= 0 ? t[i + 1] - t[i] : t[i] - t[i - 1]
  return t[i] + off * dt
}

/**
 * Je gemessener Wiederholung der Zeitversatz der Umkehr unten zwischen Hüfte
 * und Hantel. Fenster: vom Beginn der Abwärtsbewegung (bzw. eine
 * Phasendauer vor dem tiefsten Punkt) bis zum Ende der Konzentrik. Die
 * Hüfte braucht im Fenster dieselbe Abdeckung wie die Scheibe
 * (`MIN_REP_COVERAGE`, `MAX_REP_GAP_S`).
 */
export function syncBodyBar(result: Pick<BarPathResult, 'reps' | 'series' | 'fps'>, body: BodyFrame[]): BodyBarRep[] {
  const { t, y } = result.series
  const resolutionS = Number.isFinite(result.fps) && result.fps > 0 ? 1 / result.fps : NaN
  const bt = body.map((b) => b.t)
  const hy = body.map((b) => hipY(b.points))
  const out: BodyBarRep[] = []
  for (const r of result.reps) {
    if (r.velocityOk === false || !t.length) continue
    const back = r.eccentricS ?? Math.max(0.3, r.endS - r.startS)
    const from = r.bottomS - back
    const to = r.endS
    // Hantel: tiefster Punkt der Bahn im Fenster (y oben positiv → Minimum).
    let ib = -1
    for (let i = 0; i < t.length; i++) if (t[i] >= from && t[i] <= to && (ib < 0 || y[i] < y[ib])) ib = i
    if (ib < 0) continue
    const barLowS = refineExtremum(t, y, ib)
    // Hüfte: tiefster Punkt im Bild (y nach unten → Maximum), nur gesehene Bilder.
    let n = 0
    let seen = 0
    let ih = -1
    let prev = NaN
    let maxGap = 0
    for (let i = 0; i < bt.length; i++) {
      if (bt[i] < from || bt[i] > to) continue
      n++
      const v = hy[i]
      if (v == null) continue
      seen++
      if (!Number.isNaN(prev)) maxGap = Math.max(maxGap, bt[i] - prev)
      prev = bt[i]
      if (ih < 0 || v > hy[ih]!) ih = i
    }
    const ok = n > 0 && seen / n >= MIN_REP_COVERAGE && maxGap <= MAX_REP_GAP_S + 1e-9 && ih >= 0
    let hipLowS: number | null = null
    if (ok) {
      // Einpassen nur, wenn beide Nachbarn gesehen sind; sonst das Bild selbst.
      const a = hy[ih - 1]
      const c = hy[ih + 1]
      hipLowS = a != null && c != null ? refineExtremum(bt, hy as number[], ih) : bt[ih]
    }
    out.push({ index: r.index, barLowS, hipLowS, offsetS: hipLowS == null ? null : hipLowS - barLowS, resolutionS, omit: ok ? null : 'hipHidden' })
  }
  return out
}
