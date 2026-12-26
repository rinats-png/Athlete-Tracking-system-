/**
 * Richtungsansage zur eigenen Zielpace (Ergänzungspaket K04).
 *
 * Intern immer Sekunden je Kilometer: kleiner = schneller. Die Zielart sagt,
 * was die Zahl bedeutet. «Obergrenze» und «Untergrenze» meinen die
 * GESCHWINDIGKEIT: `cap` = höchstens so schnell, `floor` = mindestens so
 * schnell, `range` = zwischen `paceS` (schnell) und `slowS` (langsam). Ohne
 * Zielart (Richtwert, älterer Stand) gibt es keine Ansage.
 *
 * Kein Trainingsurteil: verglichen wird nur mit der selbst gewählten Grenze.
 *
 * Rein: kein React, kein Speicher, keine Uhr.
 */
export const PACE_KINDS = ['cap', 'floor', 'range'] as const
export type PaceKind = (typeof PACE_KINDS)[number]

export interface PaceLimit {
  kind: PaceKind
  paceS: number
  /** Nur bei `range`: die langsame Grenze. */
  slowS?: number | null
}

/** Spielraum gegen Flattern an der Grenze — eigene Festlegung der Bedienung. */
export const PACE_SLACK_S = 3
/** Unter dieser Strecke ist die gemessene Pace zu unsicher für eine Ansage (eigene Festlegung). */
export const PACE_MIN_M = 200

export function paceLimit(kind: unknown, paceS: number | null, slowS: number | null = null): PaceLimit | null {
  if (!PACE_KINDS.includes(kind as PaceKind) || paceS == null || !(paceS > 0)) return null
  if (kind !== 'range') return { kind: kind as PaceKind, paceS }
  return slowS != null && slowS > paceS ? { kind: 'range', paceS, slowS } : null
}

/** `slower`: bitte langsamer. `faster`: bitte schneller. `null`: nichts sagen. */
export function paceHint(limit: PaceLimit | null, actualS: number | null, reliable: boolean): 'slower' | 'faster' | null {
  if (!limit || !reliable || actualS == null || !Number.isFinite(actualS) || actualS <= 0) return null
  if (limit.kind !== 'floor' && actualS < limit.paceS - PACE_SLACK_S) return 'slower'
  const slowest = limit.kind === 'floor' ? limit.paceS : limit.kind === 'range' ? (limit.slowS ?? null) : null
  return slowest != null && actualS > slowest + PACE_SLACK_S ? 'faster' : null
}
