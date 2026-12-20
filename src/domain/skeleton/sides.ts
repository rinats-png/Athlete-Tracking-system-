/**
 * Skelettmodul: Links-rechts-Zuordnung, Seitenverwechslungen erkennen und korrigieren.
 *
 * DAS PROBLEM: Die Erkennung entscheidet in jedem Bild neu, welcher Arm der
 * linke ist. In der Seitenansicht, beim Umdrehen und beim Kreuzen der Beine
 * im Lauf kippt diese Zuordnung gelegentlich für ein oder mehrere Bilder:
 * ganz (alle Punkte) oder nur für eine Gliedmaßengruppe (Beine, Arme). Für
 * eine Zählung ist das oft egal, für einen Seitenvergleich (links/rechts,
 * Asymmetrie) und jede Bahn verfälscht es das Ergebnis.
 *
 * VERFAHREN (Bahn + Anatomie, wie die Fußpunkt-Reparatur in
 * `domain/gait.ts`, hier für alle Gruppen und fortlaufend):
 * 1. Bahn: Für jeden Punkt wird die Lage im neuen Bild aus den letzten zwei
 *    angenommenen Lagen über die echten Zeitabstände fortgeschrieben.
 *    Kosten «behalten» = Abstand der gemeldeten Punkte zu ihrer eigenen
 *    Vorhersage, Kosten «tauschen» = Abstand zur Vorhersage der Gegenseite.
 *    Liefert die Erkennung Tiefe (z), geht sie mit geringerem Gewicht ein
 *    (`depthWeight`): In der Seitenansicht liegen linke und rechte Schulter
 *    im Bild fast übereinander und unterscheiden sich nur in der Tiefe.
 * 2. Anatomie (nur Teilgruppen): Bei getauschten Ellbogen/Knien passt die
 *    Länge zum festen Nachbarn (Schulter/Hüfte) schlechter.
 * 3. Getauscht wird nur bei deutlichem Vorteil (`maxCostRatio`) UND einem
 *    Mindestgewinn je Paar in Rumpflängen (`minGainTrunk`); im Zweifel
 *    (Beine kreuzen sich gerade, beide Lösungen gleich gut) bleibt es, wie
 *    die Erkennung es meldet. Zuerst wird der ganze Körper geprüft — aber
 *    nur getauscht, wenn auch der Rumpf (Schultern, Hüften) für sich den
 *    Tausch stützt; sonst würde ein reiner Beintausch in der Seitenansicht
 *    den Rumpf mitkippen (gefunden im synthetischen Trackerlauf). Danach
 *    jede Gruppe einzeln. Ohne Tiefe ist ein Rumpftausch in der
 *    Seitenansicht darum nicht entscheidbar und bleibt stehen.
 *
 * GRENZE: Die Korrektur sichert STETIGKEIT, nicht die anatomische Wahrheit.
 * War schon das erste Bild vertauscht, bleibt es vertauscht. Dafür gibt es
 * die Gegenprobe `sideConsistency` (Blickrichtung gegen Lage der Schultern),
 * die aber auf der geschätzten Tiefe beruht.
 *
 * Schwellen sind Erkennungsparameter, an künstlichen Daten geprüft
 * (`tests/skeleton.spec.ts`), nicht an echten Aufnahmen.
 *
 * Rein: kein React, kein DOM.
 */
import { add2, dist2, scale2, sub2, toIso2, type Vec2 } from './geometry'
import { LM, SIDE_GROUPS, type SideGroup, type SkeletonFrame } from './landmarks'
import { DEFAULT_QUALITY, isUsable, type QualityParams } from './quality'
import type { SegmentId } from './segments'

export interface SwapParams {
  /** Getauscht wird nur, wenn «tauschen» weniger als diesen Anteil von «behalten» kostet. */
  maxCostRatio: number
  /** …und der Gewinn je Punktpaar mindestens so viele Rumpflängen beträgt. */
  minGainTrunk: number
  /** Gewicht der Anatomie (Länge zum festen Nachbarn) gegenüber der Bahn, nur für Teilgruppen. */
  anatomyWeight: number
  /** Gewicht der geschätzten Tiefe im Abstand (0 = nur Bild-x/y). */
  depthWeight: number
}

export const DEFAULT_SWAP: SwapParams = { maxCostRatio: 0.5, minGainTrunk: 0.1, anatomyWeight: 0.5, depthWeight: 0.5 }

/** Letzte angenommene Lage eines Punkts (isotrope Bildeinheiten; z geschätzt oder null). */
export interface TrackPoint {
  p: Vec2
  z: number | null
  t: number
}

/** Vorhergesagte Lage (isotrop), z nur, wenn beide Lagen Tiefe hatten. */
export type PredictedPoint = Vec2 & { z: number | null }

/**
 * Lage zur Zeit t aus den letzten zwei Lagen fortgeschrieben (gleichförmig);
 * mit nur einer Lage: diese. Älter als `maxAgeS`: unbekannt.
 */
export function predictPoint(last: TrackPoint | null, before: TrackPoint | null, t: number, maxAgeS = Infinity): PredictedPoint | null {
  if (!last || t - last.t > maxAgeS) return null
  if (!before || !(last.t > before.t)) return { ...last.p, z: last.z }
  const k = (t - last.t) / (last.t - before.t)
  const p = add2(last.p, scale2(sub2(last.p, before.p), k))
  const z = last.z != null && before.z != null ? last.z + (last.z - before.z) * k : last.z
  return { ...p, z }
}

/** Abstand Beobachtung ↔ Vorhersage; Tiefe nur, wenn beide sie haben, gewichtet. */
function gap(o: PredictedPoint, p: PredictedPoint, depthWeight: number): number {
  const d = dist2(o, p)
  if (o.z == null || p.z == null || depthWeight <= 0) return d
  const dz = depthWeight * (o.z - p.z)
  return Math.sqrt(d * d + dz * dz)
}

/** Einen Rahmen mit getauschten Seiten der genannten Gruppen (Bild- und Weltpunkte). */
export function swapGroups(frame: SkeletonFrame, groups: readonly SideGroup[]): SkeletonFrame {
  if (groups.length === 0) return frame
  const image = [...frame.image]
  const world = frame.world ? [...frame.world] : null
  for (const g of groups) {
    for (const [l, r] of SIDE_GROUPS[g]) {
      ;[image[l], image[r]] = [image[r], image[l]]
      if (world) [world[l], world[r]] = [world[r], world[l]]
    }
  }
  return { ...frame, image, world }
}

export interface SwapCost {
  /** Anzahl Paare, für die beide Punkte und beide Vorhersagen vorliegen. */
  pairs: number
  /** Kosten ohne/mit Tausch in Rumpflängen. */
  keep: number
  swap: number
}

/** Ankerpunkt und Segment je Gruppe für die Anatomie (Länge zum Nachbarn, der nicht mitgetauscht wird). */
const ANATOMY: Partial<Record<SideGroup, { anchor: readonly [number, number]; joint: readonly [number, number]; seg: readonly [SegmentId, SegmentId] }>> = {
  arms: { anchor: [LM.leftShoulder, LM.rightShoulder], joint: [LM.leftElbow, LM.rightElbow], seg: ['upperArmL', 'upperArmR'] },
  legs: { anchor: [LM.leftHip, LM.rightHip], joint: [LM.leftKnee, LM.rightKnee], seg: ['thighL', 'thighR'] },
}

/**
 * Kosten «behalten» und «tauschen» für die genannten Gruppen. Nur messbare
 * Punkte zählen. `lengths` (Bezugslängen der Person, optional) schaltet die
 * Anatomie für Teilgruppen zu.
 */
export function swapCost(
  frame: SkeletonFrame,
  prediction: readonly (PredictedPoint | null)[],
  groups: readonly SideGroup[],
  scale: number,
  opts: { params?: SwapParams; quality?: QualityParams; lengths?: Partial<Record<SegmentId, number>> } = {},
): SwapCost {
  const params = opts.params ?? DEFAULT_SWAP
  const quality = opts.quality ?? DEFAULT_QUALITY
  const at = (i: number): PredictedPoint | null => {
    const p = frame.image[i]
    return isUsable(p, quality) ? { ...toIso2(p, frame.aspect), z: p.z == null ? null : p.z * frame.aspect } : null
  }
  const w = params.depthWeight
  let pairs = 0
  let keep = 0
  let swap = 0
  for (const g of groups) {
    for (const [l, r] of SIDE_GROUPS[g]) {
      const ol = at(l)
      const or = at(r)
      const pl = prediction[l]
      const pr = prediction[r]
      if (!ol || !or || !pl || !pr) continue
      pairs++
      keep += gap(ol, pl, w) + gap(or, pr, w)
      swap += gap(or, pl, w) + gap(ol, pr, w)
    }
    const an = ANATOMY[g]
    const lens = opts.lengths
    if (an && lens && groups.length === 1 && params.anatomyWeight > 0) {
      const [al, ar] = an.anchor.map(at)
      const [jl, jr] = an.joint.map(at)
      const [rl, rr] = an.seg.map((s) => lens[s])
      if (al && ar && jl && jr && rl && rr) {
        const k = Math.abs(dist2(al, jl) - rl) + Math.abs(dist2(ar, jr) - rr)
        const s = Math.abs(dist2(al, jr) - rl) + Math.abs(dist2(ar, jl) - rr)
        keep += params.anatomyWeight * k
        swap += params.anatomyWeight * s
      }
    }
  }
  const k = scale > 0 ? 1 / scale : 1
  return { pairs, keep: keep * k, swap: swap * k }
}

export function shouldSwap(c: SwapCost, params: SwapParams = DEFAULT_SWAP): boolean {
  return c.pairs > 0 && c.swap < params.maxCostRatio * c.keep && (c.keep - c.swap) / c.pairs >= params.minGainTrunk
}

export interface SideCorrection {
  frame: SkeletonFrame
  /** Ganzer Körper getauscht. */
  whole: boolean
  /** Danach einzeln getauschte Gruppen. */
  groups: SideGroup[]
}

const ALL: readonly SideGroup[] = ['torso', 'arms', 'legs', 'face']
const PARTIAL: readonly SideGroup[] = ['arms', 'legs', 'face']

/**
 * Seiten eines neuen Rahmens gegen die Vorhersage korrigieren: erst ganz,
 * dann je Gruppe. Ohne Vorhersage (erstes Bild, nach Verlust) unverändert.
 */
export function correctSides(
  frame: SkeletonFrame,
  prediction: readonly (PredictedPoint | null)[],
  scale: number,
  opts: { params?: SwapParams; quality?: QualityParams; lengths?: Partial<Record<SegmentId, number>> } = {},
): SideCorrection {
  const params = opts.params ?? DEFAULT_SWAP
  let f = frame
  const torso = swapCost(f, prediction, ['torso'], scale, { ...opts, lengths: undefined })
  const whole = shouldSwap(swapCost(f, prediction, ALL, scale, { ...opts, lengths: undefined }), params) && (torso.pairs === 0 || shouldSwap(torso, params))
  if (whole) f = swapGroups(f, ALL)
  const groups: SideGroup[] = []
  for (const g of PARTIAL) {
    if (shouldSwap(swapCost(f, prediction, [g], scale, opts), params)) {
      f = swapGroups(f, [g])
      groups.push(g)
    }
  }
  return { frame: f, whole, groups }
}

// --- Gegenprobe: Blickrichtung gegen Lage der Schultern ----------------------------------

export type Facing = 'towardCamera' | 'awayFromCamera' | 'unknown'

/**
 * Blickrichtung aus der GESCHÄTZTEN Tiefe: Die Nase liegt vor den Ohren; ist
 * sie näher an der Kamera (kleineres z) als die Ohrenmitte, blickt die Person
 * zur Kamera. Unabhängig von der Links-rechts-Zuordnung (Nase und
 * Ohrenmitte sind symmetrisch). Unter `minDepthShare` × Schulterbreite
 * Tiefenunterschied: unbekannt. Beruht auf der Tiefenschätzung des Modells.
 */
export function estimateFacing(frame: SkeletonFrame, minDepthShare = 0.15): Facing {
  const n = frame.image[LM.nose]
  const el = frame.image[LM.leftEar]
  const er = frame.image[LM.rightEar]
  const sl = frame.image[LM.leftShoulder]
  const sr = frame.image[LM.rightShoulder]
  if (!n || !el || !er || !sl || !sr || n.z == null || el.z == null || er.z == null) return 'unknown'
  const width = Math.abs(sl.x - sr.x)
  const d = (el.z + er.z) / 2 - n.z
  if (!(width > 0) || Math.abs(d) < minDepthShare * width) return 'unknown'
  return d > 0 ? 'towardCamera' : 'awayFromCamera'
}

export type SideConsistency = 'consistent' | 'mirrored' | 'unknown'

/**
 * Passt die Links-rechts-Zuordnung zur Blickrichtung? Blickt die Person zur
 * Kamera, liegt ihre linke Schulter im ungespiegelten Bild rechts. Nur in
 * Front- oder Rückansicht prüfbar (Schulterbreite ≥ `minWidthShare` ×
 * Rumpflänge, wie `estimateView` in `repCounter`). «mirrored» über viele
 * Bilder heißt meist: die Pipeline gibt ein gespiegeltes Bild an die
 * Erkennung — oder die Erkennung hat die Seiten von Anfang an vertauscht.
 */
export function sideConsistency(frame: SkeletonFrame, quality: QualityParams = DEFAULT_QUALITY, minWidthShare = 0.5): SideConsistency {
  const pts = [LM.leftShoulder, LM.rightShoulder, LM.leftHip, LM.rightHip].map((i) => frame.image[i])
  if (!pts.every((p) => isUsable(p, quality))) return 'unknown'
  const [sl, sr, hl, hr] = pts.map((p) => toIso2(p!, frame.aspect))
  const trunk = dist2({ x: (sl.x + sr.x) / 2, y: (sl.y + sr.y) / 2 }, { x: (hl.x + hr.x) / 2, y: (hl.y + hr.y) / 2 })
  if (!(trunk > 0) || dist2(sl, sr) / trunk < minWidthShare) return 'unknown'
  const facing = estimateFacing(frame)
  if (facing === 'unknown') return 'unknown'
  const leftOnImageRight = sl.x > sr.x
  return leftOnImageRight === (facing === 'towardCamera') ? 'consistent' : 'mirrored'
}
