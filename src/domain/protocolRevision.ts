import { REVISED_PROTOCOLS } from '@/data/protocolV1'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Messungen nach einer früheren Anleitung von Messungen nach der berichtigten
 * trennen. Nichts wird gelöscht oder umgeschrieben; getrennt wird beim Lesen.
 */

/** Die Version, die eine heutige Messung dieses Tests trägt; null: nie berichtigt. */
export const revisedVersionOf = (testSlug: string): string | null => REVISED_PROTOCOLS[testSlug] ?? null

/** Nach der früheren Anleitung gemessen (auch: ohne Versionsangabe). */
export function isOutdatedProtocol(result: Pick<StoredResult, 'testSlug' | 'protocol'>): boolean {
  const current = revisedVersionOf(result.testSlug)
  return current != null && result.protocol?.version !== current
}

/**
 * Die Messungen, die miteinander verglichen werden dürfen: gibt es zu einem
 * Test eine nach der berichtigten Anleitung, fallen die älteren dieses Tests
 * heraus. Gibt es nur ältere, bleiben sie — untereinander sind sie vergleichbar.
 */
export function comparableByProtocol<T extends Pick<StoredResult, 'testSlug' | 'protocol'>>(results: T[]): T[] {
  const renewed = new Set(results.filter((r) => revisedVersionOf(r.testSlug) != null && !isOutdatedProtocol(r) && !r.protocol?.abortReason?.trim()).map((r) => r.testSlug))
  return renewed.size === 0 ? results : results.filter((r) => !renewed.has(r.testSlug) || !isOutdatedProtocol(r))
}

/** Für den Bezug zu EINER Messung: vom selben Test nur die nach derselben Anleitung. */
export function sameProtocolAs<T extends Pick<StoredResult, 'testSlug' | 'protocol'>>(results: T[], result: Pick<StoredResult, 'testSlug' | 'protocol'>): T[] {
  if (revisedVersionOf(result.testSlug) == null) return results
  const outdated = isOutdatedProtocol(result)
  return results.filter((r) => r.testSlug !== result.testSlug || isOutdatedProtocol(r) === outdated)
}
