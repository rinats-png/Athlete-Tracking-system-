import { incomparableReason } from '@/domain/protocolMatch'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Was in eine Auswertung nicht einfliesst, und warum. Jede Auswertung über
 * Ergebnisse nennt diese Zahlen, damit die gezeigte Anzahl den wirklich
 * verwendeten entspricht.
 */
export interface Excluded {
  /** Ohne gültigen Wert: ungültig oder nach heutiger Regel nicht berechenbar. */
  noValue: number
  /** Mit Wert, aber mit nichts vergleichbar (`incomparableReason`). */
  incomparable: number
  /** Nach früherer Anleitung gemessen. */
  outdated: number
  /** Anderes oder fehlendes Messverfahren, andere Vorgaben. */
  method: number
  /** `incomparable` nach Grund aufgeteilt. */
  why?: Partial<Record<IncomparableKind, number>>
}

export type IncomparableKind = 'missingCondition' | 'unverifiable' | 'brickTotal' | 'fvUncertain' | 'impossible'

export function incomparableKind(result: StoredResult): IncomparableKind | null {
  const reason = incomparableReason(result)
  if (!reason) return null
  const short = reason.replace('quality.', '')
  return short === 'missingCondition' || short === 'unverifiable' || short === 'brickTotal' || short === 'fvUncertain' ? short : 'impossible'
}

/** Zählt ein Ergebnis, das aus dem Grund `key` nicht einfliesst. */
export function exclude(excluded: Excluded, key: 'noValue' | 'incomparable' | 'outdated' | 'method', result: StoredResult): void {
  excluded[key]++
  const kind = key === 'incomparable' ? incomparableKind(result) : null
  if (kind) excluded.why = { ...excluded.why, [kind]: (excluded.why?.[kind] ?? 0) + 1 }
}

export const nothingExcluded = (): Excluded => ({ noValue: 0, incomparable: 0, outdated: 0, method: 0 })

/** Warum ein Ergebnis für sich allein in keine Auswertung gehört; null = verwendbar. */
export function unusableReason(result: StoredResult): 'noValue' | 'incomparable' | null {
  if (result.score == null) return 'noValue'
  return incomparableReason(result) ? 'incomparable' : null
}
