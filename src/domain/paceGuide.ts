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

/** Fenster für das jetzige Tempo und Alter, ab dem die letzte Messung nichts mehr sagt (eigene Festlegungen). */
export const PACE_WINDOW_S = 30
export const PACE_STALE_S = 8
const WINDOW_MIN_M = 20

/** Eine Messung: Zeit der Einheit (s ohne Pausen) und Gesamtstrecke (m) zu dieser Zeit. */
export interface PaceSample {
  t: number
  m: number
}

/** Neue Messung anhängen; aufgehoben wird nur, was für das Fenster noch gebraucht wird. */
export function addSample(samples: readonly PaceSample[], next: PaceSample): PaceSample[] {
  const from = samples.filter((s) => next.t - s.t >= PACE_WINDOW_S).length - 1
  return [...samples.slice(Math.max(0, from)), next]
}

/**
 * Jetziges Tempo in s/km aus den letzten rund 30 s — nicht der Schnitt seit dem
 * Start. `null`, wenn die letzte Messung zu alt ist oder zu wenig Weg darin
 * liegt: ohne neue Punkte wüchse nur die Zeit.
 */
export function currentPace(samples: readonly PaceSample[], nowS: number): number | null {
  const last = samples.at(-1)
  if (!last || nowS - last.t > PACE_STALE_S) return null
  const base = [...samples].reverse().find((s) => last.t - s.t >= PACE_WINDOW_S) ?? samples[0]
  const meters = last.m - base.m
  return meters >= WINDOW_MIN_M ? ((last.t - base.t) / meters) * 1000 : null
}
