/**
 * Skelettmodul: möglicher Personenwechsel nach einem Trackingverlust.
 *
 * Die Erkennung sucht EINE Person (`numPoses: 1`). Verschwindet die
 * trainierende Person kurz aus dem Bild und tritt jemand anderes hinein,
 * würde die Analyse ohne Prüfung einfach weiterrechnen — mit den Werten
 * eines anderen Körpers. Darum wird nach jedem Verlust geprüft:
 *
 * - Position: Ist die Hüftmitte weiter gesprungen, als man in der Lücke
 *   gehen kann (`maxWalkTrunkPerS` × Lücke + `jumpAllowanceTrunk`,
 *   Rumpflängen)? Starkes Zeichen.
 * - Größe im Bild: Hat sich die Rumpflänge im Bild stark verändert
 *   (`maxScaleRatio`)? Schwaches Zeichen (die Person kann näher gekommen sein).
 * - Proportionen: Weichen die relativen Segmentlängen (Segment ÷ Rumpf) ab?
 *   In Weltkoordinaten ein starkes Zeichen, im Bild ein schwaches (die
 *   Bildlängen hängen von Haltung und Blickwinkel ab).
 *
 * Ergebnis ist nie «andere Person», sondern «möglicher Personenwechsel» mit
 * Gründen. Die Proportionssignatur trennt Personen nur grob — das Modell
 * schätzt Proportionen aus einem Bild und kann zu mittleren Werten neigen.
 * Sie ist KEIN Identitätsnachweis und wird nicht gespeichert (nur im
 * Speicher während der Aufnahme).
 *
 * Schwellen sind Erkennungsparameter, an künstlichen Daten geprüft.
 *
 * Rein: kein React, kein DOM.
 */
import { dist2, type Vec2 } from './geometry'
import { REFERENCE_SEGMENT, type ProportionProfile, type SegmentId } from './segments'
import { median } from './stats'

export interface IdentityParams {
  /** Geh-Tempo in Rumpflängen je Sekunde, das in einer Lücke höchstens zurückgelegt wird. */
  maxWalkTrunkPerS: number
  /** Zuschlag für Rauschen und Neuaufsetzen (Rumpflängen). */
  jumpAllowanceTrunk: number
  /** Größenänderung im Bild (Faktor), ab der sie als Zeichen zählt. */
  maxScaleRatio: number
  /** Median |ln(Proportion nachher / vorher)| über die Segmente, ab dem er zählt (Welt). */
  maxProportionDiffWorld: number
  /** Dasselbe im Bild (2D, schwaches Zeichen). */
  maxProportionDiff2d: number
  /** Mindestzahl gemeinsamer Segmente für einen Proportionsvergleich. */
  minSegments: number
}

export const DEFAULT_IDENTITY: IdentityParams = {
  maxWalkTrunkPerS: 3,
  jumpAllowanceTrunk: 0.75,
  maxScaleRatio: 1.35,
  maxProportionDiffWorld: 0.12,
  maxProportionDiff2d: 0.2,
  minSegments: 4,
}

/** Was vor dem Verlust bzw. nach dem Wiederfinden über die Person bekannt ist. */
export interface IdentitySnapshot {
  t: number
  /** Hüftmitte in isotropen Bildeinheiten. */
  hip: Vec2 | null
  /** Rumpflänge im Bild (isotrop). */
  scale: number | null
  profile2d: ProportionProfile | null
  profileWorld: ProportionProfile | null
}

export type IdentityVerdict = 'same' | 'possibleChange' | 'unknown'
export type IdentityReason = 'position' | 'scale' | 'proportionsWorld' | 'proportions2d'

export interface IdentityCheck {
  verdict: IdentityVerdict
  reasons: IdentityReason[]
  gapS: number
  /** Weg der Hüftmitte und erlaubter Weg in Rumpflängen. */
  jumpTrunk: number | null
  allowedTrunk: number | null
  /** Größenverhältnis im Bild (≥ 1). */
  scaleRatio: number | null
  proportionDiffWorld: number | null
  proportionDiff2d: number | null
}

/**
 * Abstand zweier Proportionsprofile: Median über die gemeinsamen Segmente
 * (ohne Bezugssegment) von |ln(relativ_b / relativ_a)|. 0 = gleiche
 * Proportionen; 0,1 ≈ 10 % Unterschied. Null bei zu wenigen Segmenten.
 */
export function proportionDistance(a: ProportionProfile, b: ProportionProfile, minSegments = DEFAULT_IDENTITY.minSegments): number | null {
  const diffs: number[] = []
  for (const id of Object.keys(a.relative) as SegmentId[]) {
    if (id === REFERENCE_SEGMENT) continue
    const ra = a.relative[id]
    const rb = b.relative[id]
    if (ra != null && rb != null && ra > 0 && rb > 0) diffs.push(Math.abs(Math.log(rb / ra)))
  }
  return diffs.length >= minSegments ? median(diffs) : null
}

export function compareIdentity(before: IdentitySnapshot, after: IdentitySnapshot, params: IdentityParams = DEFAULT_IDENTITY): IdentityCheck {
  const gapS = Math.max(0, after.t - before.t)
  const reasons: IdentityReason[] = []
  let jumpTrunk: number | null = null
  let allowedTrunk: number | null = null
  const scale = before.scale != null && after.scale != null ? Math.max(before.scale, after.scale) : (before.scale ?? after.scale)
  if (before.hip && after.hip && scale != null && scale > 0) {
    jumpTrunk = dist2(before.hip, after.hip) / scale
    allowedTrunk = params.maxWalkTrunkPerS * gapS + params.jumpAllowanceTrunk
    if (jumpTrunk > allowedTrunk) reasons.push('position')
  }
  let scaleRatio: number | null = null
  if (before.scale != null && after.scale != null && before.scale > 0 && after.scale > 0) {
    scaleRatio = Math.max(before.scale, after.scale) / Math.min(before.scale, after.scale)
    if (scaleRatio > params.maxScaleRatio) reasons.push('scale')
  }
  const proportionDiffWorld = before.profileWorld && after.profileWorld ? proportionDistance(before.profileWorld, after.profileWorld, params.minSegments) : null
  if (proportionDiffWorld != null && proportionDiffWorld > params.maxProportionDiffWorld) reasons.push('proportionsWorld')
  const proportionDiff2d = before.profile2d && after.profile2d ? proportionDistance(before.profile2d, after.profile2d, params.minSegments) : null
  if (proportionDiff2d != null && proportionDiff2d > params.maxProportionDiff2d) reasons.push('proportions2d')

  const strong = reasons.includes('position') || reasons.includes('proportionsWorld')
  const weak = reasons.filter((r) => r === 'scale' || r === 'proportions2d').length
  const anyCompared = jumpTrunk != null || scaleRatio != null || proportionDiffWorld != null || proportionDiff2d != null
  const verdict: IdentityVerdict = strong || weak >= 2 ? 'possibleChange' : anyCompared ? 'same' : 'unknown'
  return { verdict, reasons, gapS, jumpTrunk, allowedTrunk, scaleRatio, proportionDiffWorld, proportionDiff2d }
}
