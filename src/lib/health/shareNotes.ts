import type { HealthCategory } from '@/lib/store/schema'
import type { StoredHealth } from '@/lib/store/localStore'
import { consentFor, grantsStanding, wasEverWithdrawn } from '@/domain/health'

/**
 * Unter welcher Zusage eine laufende Freigabe entstand.
 *
 * Die Zeile in `health_shares` sagt das nicht, und eine ältere App könnte es
 * dort nicht erhalten. Jede Freigabe hat aber einen eigenen Umschlag. Seine
 * Prüfsumme steht mit der Zusage im verschlüsselten Datensatz `meta`, und zwar
 * bevor die Freigabe geschrieben wird: ein Vermerk ohne Zeile schadet nicht,
 * eine Zeile ohne Vermerk gilt als unbekannt. Schreibt eine ältere App die Zeile
 * neu, ist der Umschlag ein anderer und damit ebenfalls unbekannt.
 */
export interface ShareNote {
  /** Prüfsumme des Umschlags (SHA-256). */
  e: string
  category: HealthCategory
  coachId: string
  /** Die Zusagen, unter denen das Freigegebene entstand. */
  grants: string[]
  /** Laufende Nummer je Kategorie und Trainer, statt einer Zeit: die höchste ist die jüngste. */
  n: number
}

/** So viele bleiben je Kategorie und Trainer. Mehr als eine, weil ein Vermerk auch dasteht, wenn die Freigabe danach scheiterte. */
const KEEP = 4

export const isShareNote = (value: unknown): value is ShareNote => {
  const v = value as Partial<ShareNote> | null
  return v != null && typeof v === 'object' && typeof v.e === 'string' && typeof v.category === 'string' && typeof v.coachId === 'string' && typeof v.n === 'number' && Array.isArray(v.grants)
}

/** Zwei Stände der Vermerke: überall dieselben jüngsten, in derselben Reihenfolge. */
export function mergeNotes(...lists: (ShareNote[] | undefined)[]): ShareNote[] {
  const all = new Map(lists.flatMap((l) => l ?? []).map((note) => [note.e, note]))
  const sorted = [...all.values()].sort((a, b) => b.n - a.n || (a.e < b.e ? -1 : 1))
  const count = new Map<string, number>()
  return sorted.filter(({ category, coachId }) => {
    const pair = `${category}/${coachId}`
    count.set(pair, (count.get(pair) ?? 0) + 1)
    return count.get(pair)! <= KEEP
  })
}
export const sameNotes = (a: ShareNote[] | undefined, b: ShareNote[] | undefined): boolean => JSON.stringify(mergeNotes(a)) === JSON.stringify(mergeNotes(b))

/** Die Zusagen hinter dem, was jetzt freigegeben würde. */
export function grantsBehind(health: StoredHealth, category: HealthCategory, entries: { grant?: string }[]): string[] {
  const { grantedAt } = consentFor(health, category)
  return [...new Set([...entries.flatMap((e) => (e.grant ? [e.grant] : [])), ...(grantedAt ? [grantedAt] : [])])]
}

/** Ein ausstehender Entzug: die Zusagen, die er trifft, und die Freigaben, die er ausdrücklich meint. */
export interface Retraction {
  athleteId: string
  category: HealthCategory
  /** Prüfsummen der Freigaben, die in jedem Fall gehen. */
  envelopes?: string[]
}

/**
 * Ob eine laufende Freigabe noch sein darf.
 *
 * Eine bekannte: solange jede Zusage gilt, unter der sie entstand. Eine
 * unbekannte: nur, solange in der Kategorie nie etwas widerrufen oder unklar war
 * und kein Entzug aussteht. Eine Freigabe zu viel zurückgezogen lässt sich neu
 * erteilen, eine zu wenig nicht ungelesen machen.
 */
export function mayRun(consents: StoredHealth['consents'], share: { e: string; category: string }, notes: ShareNote[], pending: Retraction | undefined): boolean {
  const consent = consents.find((c) => c.category === share.category)
  const note = notes.find((n) => n.e === share.e)
  if (!note) return !pending && !wasEverWithdrawn(consent)
  return pending?.envelopes?.includes(share.e) !== true && grantsStanding(consent, note.grants).every((s) => s === 'valid')
}
