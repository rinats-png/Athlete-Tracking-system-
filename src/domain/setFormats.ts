import { carryForward, MAX_SETS_PER_EXERCISE } from './setLog'
import { statusVisible, type PlanMode } from './planMode'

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
export interface FormatStep {
  /** Zielwiederholungen; `null` = so viele, wie gehen (trägt der Athlet ein). */
  reps: number | null
  /** Pause nach diesem Satz in Sekunden; fehlt = die Pause der Übung. */
  restS?: number
  /** Anteil an der Last des Satzes davor ohne Anteil (Reduktionssatz); fehlt = volle Last, 0 = leichtere Stufe ohne Vorschlag, die Last trägt der Athlet ein. */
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
  /** Vor einem Tausch erledigt: gehört zu einer anderen Übung. */
  was?: unknown
  /** Erledigt, und die Form wurde danach gelöst: zählt noch als schon gemacht, gilt aber nicht mehr als gewählt. Nur im Zwischenstand. */
  released?: boolean
}

const LOAD_STEP = 2.5
/** Nächste Last darunter im üblichen Schritt; nie 0 und nie mehr als die volle Last. */
export const shareOf = (kg: number, share: number): number => Math.min(kg, Math.max(LOAD_STEP, Math.floor((kg * share) / LOAD_STEP + 1e-9) * LOAD_STEP))

/** Arbeitssatz mit voller Last, mit der Übung, die jetzt dran ist. */
const plain = (r: FormatRow): boolean => r.kind == null && r.share == null && !r.was

/** Kennung der Satzform: aus den offenen Sätzen, sonst aus dem letzten erledigten Arbeitssatz der jetzigen Übung, der sie noch trägt (ein danach ergänzter Satz nimmt sie nicht weg; eine gelöste Form bleibt weg). */
export function currentFormat(rows: FormatRow[]): string | undefined {
  const mine = rows.filter((r) => !r.was && r.kind !== 'warmup')
  return (mine.find((r) => !r.done && r.fmt) ?? [...mine].reverse().find((r) => r.fmt && !r.released))?.fmt
}

/** Kopie eines Satzes: Zahlen und Satzform ja, Haken, Handeingabe und Bewegungsdaten nein. */
export function copyRow<R extends FormatRow>(row: R): R {
  const { edited: _e, motion: _m, lapsed: _l, short: _s, ticked: _t, was, released, fmt, goal, restS, share, ...rest } = row as R & { motion?: unknown; lapsed?: unknown; short?: unknown; ticked?: unknown }
  const form = was || released ? {} : { ...(fmt ? { fmt } : {}), ...(goal !== undefined ? { goal } : {}), ...(restS != null ? { restS } : {}), ...(share != null ? { share } : {}) }
  return { ...rest, ...form, done: false, values: { ...row.values } } as unknown as R
}

/** Zeilen, die stehen bleiben, und Sätze der Form, die dazukämen; `null`, wenn sich nichts ändert. */
function formatPlan<R extends FormatRow>(rows: R[], id: string, steps: FormatStep[]): { kept: R[]; next: R[] } | null {
  // Dieselbe Form noch einmal angetippt, während sie läuft: nichts Geändertes überschreiben.
  if (currentFormat(rows) === id && rows.some((r) => !r.done && r.fmt === id)) return null
  const kept = rows.filter((r) => r.done || r.kind === 'warmup')
  const base = rows.find((r) => !r.done && plain(r)) ?? rows.filter(plain).pop() ?? rows.find((r) => !r.done) ?? rows[rows.length - 1]
  if (!base) return null
  const kg = base.values.weightKg ?? null
  const did = rows.filter((r) => r.done && r.fmt === id && r.kind !== 'warmup' && !r.was).length
  const replaced = rows.filter((r) => !r.done && r.kind !== 'warmup')
  const next = steps.slice(did % steps.length).map((s, i) => {
    const { kind: _k, ...row } = copyRow<FormatRow>({ ...base, fmt: id, goal: s.reps, restS: s.restS, share: s.share, was: undefined })
    const values = { ...row.values }
    if ('reps' in values) values.reps = s.reps
    // Ohne Vorschlag bleibt die Stufe leer; eine dort schon eingetragene Last bleibt.
    if ('weightKg' in values && s.share === 0) values.weightKg = replaced[i]?.edited ? (replaced[i].values.weightKg ?? null) : null
    else if ('weightKg' in values && kg != null && s.share != null) values.weightKg = shareOf(kg, s.share)
    return { ...row, values, ...(s.share != null ? { kind: 'drop' as const } : {}) } as unknown as R
  })
  // Dieselbe Form wieder gewählt: ihre erledigten Sätze gehören wieder dazu.
  return { kept: kept.map((r) => (r.fmt === id && r.released ? { ...r, released: undefined } : r)), next }
}

/**
 * Passt die Form nicht vollständig unter `max` Zeilen: wie viele Sätze sie
 * braucht und wie viele noch frei sind; sonst `null`.
 */
export function formatShortfall<R extends FormatRow>(rows: R[], id: string, steps: FormatStep[], max = MAX_SETS_PER_EXERCISE): { need: number; free: number } | null {
  const plan = formatPlan(rows, id, steps)
  if (!plan || plan.kept.length + plan.next.length <= max) return null
  return { need: plan.next.length, free: Math.max(0, max - plan.kept.length) }
}

/**
 * Satzform auf eine Übung legen. Erledigte Sätze und Aufwärmsätze bleiben, wie
 * sie sind; die Form ersetzt nur die offenen Arbeitssätze. Angerechnet werden
 * nur erledigte Sätze derselben Form; ist sie durch, beginnt sie von vorn.
 * Passt sie nicht ganz (`formatShortfall`), bleibt alles, wie es ist.
 */
export function applyFormat<R extends FormatRow>(rows: R[], id: string, steps: FormatStep[], max = MAX_SETS_PER_EXERCISE): R[] {
  const plan = formatPlan(rows, id, steps)
  return !plan || formatShortfall(rows, id, steps, max) ? rows : [...plan.kept, ...plan.next]
}

/**
 * Satzform lösen: offene Zeilen verlieren Form, Pause, Anteil und Ziel. Erledigtes
 * bleibt, wie es war, damit dieselbe Form später dort weitergeht; ist alles
 * erledigt, fällt nur die Form weg, das Ziel bleibt für die Summe. Eingetragenes bleibt. Eine vorgeschlagene verringerte Last wird wieder voll.
 */
export function clearFormat<R extends FormatRow>(rows: R[]): R[] {
  let full: number | null = null
  const running = rows.some((r) => !r.done && r.fmt)
  return rows.map((r) => {
    if (plain(r)) full = r.values.weightKg ?? full
    if (!r.fmt) return r
    if (r.done && running) return { ...r, released: true }
    const { fmt: _f, goal, restS: _r, share, kind, ...rest } = r
    if (r.done) return { ...rest, ...(goal !== undefined ? { goal } : {}), ...(kind ? { kind } : {}) } as unknown as R
    // War es ein Vorschlag (oder die Stufe leer), gilt wieder die volle Last; Eingetragenes bleibt.
    const open = share === 0 ? r.values.weightKg == null : share != null && full != null && (!r.edited || r.values.weightKg === shareOf(full, share))
    const values = open && full != null && 'weightKg' in r.values ? { ...r.values, weightKg: full } : r.values
    return { ...rest, values, ...(kind && share == null ? { kind } : {}) } as unknown as R
  })
}

/** Alle Sätze gleich: festes Ziel, gleiche Pause, volle Last (10 × 10, 5 × 10). Offene Ziele und Cluster zählen nicht dazu. */
const even = (rows: FormatRow[]): boolean => {
  const form = rows.filter((r) => r.fmt)
  return form.every((r) => r.goal != null && r.share == null) && new Set(form.map((r) => `${r.goal}|${r.restS}`)).size <= 1
}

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
  return rows.map((r, k) => (k <= n || r.done || r.edited || r.share === 0 || !('weightKg' in r.values) ? r : { ...r, values: { ...r.values, weightKg: r.share != null ? shareOf(kg, r.share) : kg } }))
}

/**
 * Zwischenstand aus der Vorschau, in einem anderen Bau fortgesetzt: ein Anteil
 * schlägt dort keine Last vor (Regel 11). Offene Stufen gehen ohne Anteil
 * weiter, ein nicht angefasster Vorschlag wird leer. Eingetragenes, erledigte
 * Sätze und die Zahl der Sätze bleiben.
 */
export function withoutLoadSuggestions<R extends FormatRow>(rows: R[], mode: PlanMode): R[] {
  if (statusVisible('unreviewed', mode)) return rows
  return rows.map((r) => (r.done || !r.share ? r : { ...r, share: 0, values: !r.edited && 'weightKg' in r.values ? { ...r.values, weightKg: null } : r.values }))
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
