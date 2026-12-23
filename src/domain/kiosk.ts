import type { StoredAthlete } from '@/lib/store/localStore'

/**
 * Der Kiosk-Modus (Produktdoktrin §16): ein Gerät an der Station, ein Athlet
 * nach dem anderen, bis zu drei Versuche, der beste gültige zählt.
 *
 * Diese Datei kennt keine Oberfläche. Sie macht aus den Eingaben eines
 * Athleten das, was `resultSchema` speichert: alle Versuche im Rohzustand,
 * ungültige markiert (nicht gelöscht), der Leistungswert aus dem besten
 * GÜLTIGEN Versuch. Nichts wird geschätzt: ohne gültigen Versuch gibt es
 * kein Ergebnis.
 */

export interface AttemptInput {
  /** Der Messwert, oder null, solange nichts eingetragen ist. */
  value: number | null
  /** Ob der Versuch gewertet wird. Ungültig bleibt gespeichert, zählt aber nicht. */
  valid: boolean
}

export interface KioskResult {
  /** Alle eingetragenen Versuche, in der Reihenfolge der Eingabe (Rohzustand). */
  attempts: Record<string, number>[]
  /** Indizes in `attempts`, die ungültig sind. */
  invalidIndexes: number[]
  /** Der gewertete Wert (bester gültiger Versuch) als Feldwerte des Tests. */
  values: Record<string, number>
  /** Index des besten gültigen Versuchs in `attempts`. */
  bestIndex: number
}

/** Innerhalb dieser Spanne gilt ein gleicher Eintrag als dieselbe Aktion (Doppeltippen). */
export const REPEAT_SAVE_MS = 10_000

const sameNumbers = (a: Record<string, number>, b: Record<string, number>) =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) => b[k] === v)

/**
 * Ob diese Messung gerade eben schon gespeichert wurde. Ein bewusster
 * Neuversuch hat andere Werte oder kommt später.
 */
export function isRepeatSave(
  results: StoredAthlete['results'],
  next: { testSlug: string; performedAt: string; values: Record<string, number>; attempts: Record<string, number>[] },
  now = Date.now(),
): boolean {
  return results.some(
    (r) =>
      r.testSlug === next.testSlug &&
      r.performedAt === next.performedAt &&
      now - Date.parse(r.createdAt) < REPEAT_SAVE_MS &&
      sameNumbers(r.values, next.values) &&
      r.attempts.length === next.attempts.length &&
      r.attempts.every((attempt, i) => sameNumbers(attempt, next.attempts[i])),
  )
}

// Erst mit den Bildschirmen gebraucht, steht darum ausserhalb des Startpakets: `kioskAttempts.ts`.
export { MAX_ATTEMPTS, kioskSupported, attemptIssues, kioskResult, bestInputIndex, doneOnDay, nextOpen } from './kioskAttempts'
