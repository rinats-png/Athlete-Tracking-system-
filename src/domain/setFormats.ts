import { carryForward } from './setLog'

/**
 * Satzformen: wie die Sätze EINER Übung angeordnet sind (docs/training/).
 *
 * Eine Satzform ordnet nur: Zielwiederholungen, Pause nach dem Satz, Anteil
 * der Last. Sie schreibt keine Last vor und bewertet nichts. Was zählt, ist
 * das Eingetragene: 86 von 100 Wiederholungen sind 86, kein Fehlschlag.
 *
 * Alles hier lebt nur im Zwischenstand der laufenden Einheit. Gespeichert
 * werden die Sätze wie immer (`SetLogEntry`), ohne neues Feld im Bestand.
 *
 * Rein: kein React, kein Speicher, keine Uhr.
 */
export const MAX_ROWS = 20

export interface FormatStep {
  /** Zielwiederholungen; `null` = so viele, wie gehen (trägt der Athlet ein). */
  reps: number | null
  /** Pause nach diesem Satz in Sekunden; fehlt = die Pause der Übung. */
  restS?: number
  /** Anteil an der Last des Satzes davor ohne Anteil (Reduktionssatz); fehlt = volle Last. */
  share?: number
}

export interface FormatRow {
  done: boolean
  edited?: boolean
  kind?: 'warmup' | 'drop'
  values: Partial<Record<string, number | null>>
  /** Kennung der Satzform. */
  fmt?: string
  /** Zielwiederholungen dieses Satzes. */
  goal?: number | null
  /** Pause nach diesem Satz; geht der Pause der Übung vor, auch im Supersatz. */
  restS?: number
  share?: number
}

const LOAD_STEP = 2.5
/** Nächste Last darunter im üblichen Schritt; nie 0 und nie mehr als die volle Last. */
export const shareOf = (kg: number, share: number): number => Math.min(kg, Math.max(LOAD_STEP, Math.floor((kg * share) / LOAD_STEP + 1e-9) * LOAD_STEP))

/**
 * Satzform auf eine Übung legen. Erledigte Sätze bleiben, wie sie sind; die
 * Form füllt nur die offenen Zeilen, beginnend dort, wo die Übung steht.
 */
export function applyFormat<R extends FormatRow>(rows: R[], id: string, steps: FormatStep[]): R[] {
  const done = rows.filter((r) => r.done)
  const open = rows.find((r) => !r.done) ?? rows[rows.length - 1]
  if (!open) return rows
  const kg = open.values.weightKg ?? null
  const rest = steps.slice(Math.min(done.length, steps.length - 1), MAX_ROWS)
  const next = rest.map((s) => {
    const { kind: _k, edited: _e, fmt: _f, goal: _g, restS: _r, share: _s, motion: _m, was: _w, ...base } = open as R & { motion?: unknown; was?: unknown }
    const values = { ...open.values }
    if ('reps' in values) values.reps = s.reps
    if ('weightKg' in values && kg != null && s.share != null) values.weightKg = shareOf(kg, s.share)
    return { ...base, done: false, values, fmt: id, goal: s.reps, ...(s.restS != null ? { restS: s.restS } : {}), ...(s.share != null ? { share: s.share, kind: 'drop' as const } : {}) } as unknown as R
  })
  return [...done, ...next].slice(0, MAX_ROWS)
}

/** Satzform lösen: offene Zeilen verlieren Pause, Anteil und Ziel; Zahlen und Erledigtes bleiben. */
export function clearFormat<R extends FormatRow>(rows: R[]): R[] {
  return rows.map((r) => {
    if (r.done || !r.fmt) return r
    const { fmt: _f, goal: _g, restS: _r, share, kind, ...rest } = r
    return { ...rest, ...(kind && share == null ? { kind } : {}) } as R
  })
}

/** Alle Sätze gleich viele Wiederholungen und keine Anteile (10 × 10, 5 × 10). */
const even = (rows: FormatRow[]): boolean => new Set(rows.filter((r) => r.fmt).map((r) => `${r.goal}|${r.share ?? 1}`)).size <= 1

/**
 * Werte des erledigten Satzes weitergeben. Ohne Satzform und bei gleichen
 * Sätzen wie immer (`carryForward`). Sonst wandert nur die Last: die
 * Zielwiederholungen gehören zum Satz, und ein Reduktionssatz rechnet von der
 * vollen Last. Von einem Reduktionssatz geht nichts weiter.
 */
export function carryFormat<R extends FormatRow>(rows: R[], n: number): R[] {
  const from = rows[n]
  if (!from?.fmt || even(rows)) return carryForward(rows, n)
  const kg = from.values.weightKg
  if (!from.done || from.kind === 'warmup' || from.share != null || kg == null) return rows
  return rows.map((r, k) => (k <= n || r.done || r.edited || !('weightKg' in r.values) ? r : { ...r, values: { ...r.values, weightKg: r.share != null ? shareOf(kg, r.share) : kg } }))
}

export interface RepTotal {
  /** Eingetragene Wiederholungen der erledigten Sätze. */
  done: number
  /** Geplante Wiederholungen; `null`, wenn ein Satz kein Ziel hat. */
  plan: number | null
  /** Erledigte Sätze ohne eingetragene Wiederholungen. */
  open: number
}

/** Summe der Wiederholungen, ohne Aufwärmsätze und ohne Urteil. `goal` gilt für Sätze ohne eigenes Ziel. */
export function repTotal(rows: FormatRow[], goal: number | null): RepTotal {
  const work = rows.filter((r) => r.kind !== 'warmup' && 'reps' in r.values)
  const goals = work.map((r) => (r.goal !== undefined ? r.goal : goal))
  return {
    done: work.reduce((sum, r) => sum + (r.done ? (r.values.reps ?? 0) : 0), 0),
    plan: work.length > 0 && goals.every((g) => g != null) ? goals.reduce<number>((sum, g) => sum + (g ?? 0), 0) : null,
    open: work.filter((r) => r.done && r.values.reps == null).length,
  }
}
