/**
 * Skelettmodul: anatomisch unplausible Sprünge erkennen.
 *
 * Zwei Prüfungen, beide auf die PERSON bezogen (Rumpflängen), nicht auf
 * Pixel oder pauschale Körpermaße:
 *
 * 1. Segmentlängen-Konstanz. Ein Knochen ändert seine Länge nicht.
 *    - Bild (2D): durch Verkürzung darf ein Segment beliebig KÜRZER
 *      erscheinen, aber kaum länger als seine Bezugslänge (oberes Quantil
 *      der letzten Sekunden, `segments.ts`). Erlaubt ist ein Zuschlag für
 *      Perspektive und Rauschen (`maxLonger2d`).
 *    - Welt (3D, geschätzt): Abweichung nach beiden Seiten begrenzt
 *      (`maxDeviationWorld`), mindestens aber `worldSpreadFactor` × die
 *      beobachtete Streuung desselben Segments (MAD ÷ Median im Profil).
 *      Grund: die geschätzte Tiefe rauscht stärker als die Bildlage; ein
 *      Segment, das überwiegend in Blickrichtung liegt (Hüftbreite in der
 *      Seitenansicht), schwankt dann allein durch die Schätzung. Was die
 *      Messung selbst nicht auflösen kann, wird nicht verworfen.
 *      (Im Bild gilt das nicht: dort enthält die Streuung die Verkürzung
 *      durch Bewegung und würde die Prüfung aushebeln.)
 *    Unter `minExcessTrunk` Rumpflängen Abweichung wird nie verworfen.
 * 2. Geschwindigkeitsgrenze. Ein Punkt, der sich zwischen zwei Bildern
 *    schneller bewegt als `maxSpeedTrunkPerS` Rumpflängen je Sekunde, ist
 *    eine Fehlerkennung (typisch: ein Handgelenk springt auf das andere
 *    Handgelenk oder ins Leere). Kleine Sprünge unter `minJumpTrunk` werden
 *    nie verworfen (Rauschen bei hoher Bildrate).
 *
 * ALLE GRENZEN SIND ERKENNUNGSPARAMETER, KEINE PHYSIOLOGISCHEN GRENZWERTE.
 * Sie sind großzügig gewählt, damit gewöhnliche Trainingsbewegungen nicht
 * verworfen werden, und nur an künstlichen Daten geprüft. Für Wurf- und
 * Schlagbewegungen kann die Geschwindigkeitsgrenze zu eng sein — dann aus
 * dem Bewegungsmodell (R12.2) höher setzen.
 *
 * Rein: kein React, kein DOM.
 */
import { dist2, type Vec2 } from './geometry'
import type { SkeletonFrame } from './landmarks'
import { DEFAULT_QUALITY, type QualityParams } from './quality'
import { endIndices, SEGMENTS, segmentLength, type ProportionProfile, type SegmentId } from './segments'

export interface PlausibilityParams {
  /** Höchstgeschwindigkeit eines Punkts in Rumpflängen je Sekunde (Erkennungsparameter). */
  maxSpeedTrunkPerS: number
  /** Sprünge unter diesem Weg (Rumpflängen) gelten immer als plausibel. */
  minJumpTrunk: number
  /** Bild: zulässiger Überschuss über die Bezugslänge (Anteil). */
  maxLonger2d: number
  /** Welt: zulässige relative Abweichung von der Bezugslänge nach beiden Seiten. */
  maxDeviationWorld: number
  /**
   * Abweichungen unter diesem Betrag (Rumpflängen) gelten immer als
   * plausibel. Ohne diese Untergrenze würden kurze oder verkürzt gesehene
   * Segmente (Hüftbreite in der Seitenansicht: wenige Pixel) allein durch
   * Rauschen ständig «zu lang» (gefunden im synthetischen Trackerlauf).
   */
  minExcessTrunk: number
  /** Welt: Vielfaches der beobachteten relativen Streuung (MAD ÷ Median) eines Segments, das immer als plausibel gilt. */
  worldSpreadFactor: number
}

export const DEFAULT_PLAUSIBILITY: PlausibilityParams = { maxSpeedTrunkPerS: 40, minJumpTrunk: 0.25, maxLonger2d: 0.3, maxDeviationWorld: 0.3, minExcessTrunk: 0.15, worldSpreadFactor: 8 }

export interface SegmentCheck {
  id: SegmentId
  length: number
  reference: number
  /** Länge ÷ Bezugslänge. */
  ratio: number
  ok: boolean
}

/** Segmentlängen eines Rahmens gegen das Profil derselben Person prüfen (Raum = Raum des Profils). */
export function checkSegments(frame: SkeletonFrame, profile: ProportionProfile, params: PlausibilityParams = DEFAULT_PLAUSIBILITY, quality: QualityParams = DEFAULT_QUALITY): SegmentCheck[] {
  const out: SegmentCheck[] = []
  for (const id of Object.keys(profile.lengths) as SegmentId[]) {
    const reference = profile.lengths[id] as number
    if (!(reference > 0)) continue
    const length = segmentLength(frame, id, profile.space, quality)
    if (length == null) continue
    const ratio = length / reference
    const floor = params.minExcessTrunk * (profile.reference ?? 0)
    const spread = profile.spread[id]
    const tolWorld = Math.max(params.maxDeviationWorld, spread != null && Number.isFinite(spread) ? params.worldSpreadFactor * spread : 0)
    const ok = profile.space === 'image2d' ? ratio <= 1 + params.maxLonger2d || length - reference <= floor : Math.abs(ratio - 1) <= tolWorld || Math.abs(length - reference) <= floor
    out.push({ id, length, reference, ratio, ok })
  }
  return out
}

/** Geschwindigkeit eines Punkts zwischen zwei Bildern in Rumpflängen je Sekunde; null bei Δt ≤ 0. */
export function jumpSpeed(prev: Vec2, prevT: number, cur: Vec2, t: number, scale: number): number | null {
  const dt = t - prevT
  if (!(dt > 0) || !(scale > 0)) return null
  return dist2(prev, cur) / scale / dt
}

/** Ob ein Sprung unplausibel ist (s. Kopf der Datei). */
export function isImplausibleJump(prev: Vec2, prevT: number, cur: Vec2, t: number, scale: number, params: PlausibilityParams = DEFAULT_PLAUSIBILITY): boolean {
  if (!(scale > 0)) return false
  if (dist2(prev, cur) / scale < params.minJumpTrunk) return false
  const v = jumpSpeed(prev, prevT, cur, t, scale)
  return v != null && v > params.maxSpeedTrunkPerS
}

/**
 * Welcher Punkt ist schuld an einem zu langen Segment? Der Endpunkt, der sich
 * seit dem letzten angenommenen Bild am weitesten bewegt hat (`displacement`
 * je Index, Rumpflängen; null = unbekannt). Ohne Bewegungsangabe wird nichts
 * verworfen — lieber ein unsicherer Wert mit Kennzeichnung als ein
 * willkürlich gelöschter. Segmente mit Mittelpunkt (Rumpf) beschuldigen nie.
 */
export function blameSegments(checks: readonly SegmentCheck[], displacement: readonly (number | null)[]): number[] {
  const out = new Set<number>()
  for (const c of checks) {
    if (c.ok) continue
    const s = SEGMENTS[c.id]
    if (typeof s.from !== 'number' || typeof s.to !== 'number') continue
    const cand = [...endIndices(s.from), ...endIndices(s.to)].filter((i) => displacement[i] != null)
    if (cand.length === 0) continue
    const worst = cand.reduce((a, b) => ((displacement[b] as number) > (displacement[a] as number) ? b : a))
    out.add(worst)
  }
  return [...out]
}
