import type { HealthCategory } from '@/lib/store/schema'
import type { StoredHealth } from '@/lib/store/localStore'
import { LIST_OF, consentFor, grantsStanding, wasEverWithdrawn } from '@/domain/healthConsent'
import { fingerprint } from '@/domain/fingerprint'
import { hashOf } from '@/domain/syncRecords'

/**
 * Unter welcher Zusage eine laufende Freigabe entstand, und was darin steht.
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
  /** Von wann die Abschrift ist. */
  at?: string
  /** Was darin steht, als Fingerabdrücke: Eintrag und Fassung. Fehlt es, weiss niemand mehr, was der Trainer liest. */
  has?: Record<string, string>
}

/** So viele bleiben je Kategorie und Trainer. Mehr als eine, weil ein Vermerk auch dasteht, wenn die Freigabe danach scheiterte. */
const KEEP = 4
/** Bei so vielen steht dabei, was darin ist. */
const DETAILED = 2
/** Mehr Einträge würden den Datensatz sprengen; dann gilt der Inhalt als unbekannt. */
const MAX_ENTRIES = 1500

/** Die Fingerabdrücke zum Inhalt einer Abschrift. */
export function contentsOf(entries: unknown[]): Record<string, string> | undefined {
  return entries.length > MAX_ENTRIES ? undefined : Object.fromEntries(entries.map((e) => [entryMark((e as { id: string }).id), hashOf(e)]))
}
export const entryMark = (id: string): string => fingerprint(id)
/** Ob eine neue Abschrift etwas anderes enthielte. `null`: was in der laufenden steht, ist nicht bekannt. */
export function differs(note: ShareNote | undefined, entries: unknown[]): boolean | null {
  const now = contentsOf(entries)
  if (!note?.has || !now) return null
  const { has } = note
  return Object.keys(has).length !== entries.length || Object.entries(now).some(([mark, version]) => has[mark] !== version)
}

export const isShareNote = (value: unknown): value is ShareNote => {
  const v = value as Partial<ShareNote> | null
  return v != null && typeof v === 'object' && typeof v.e === 'string' && typeof v.category === 'string' && typeof v.coachId === 'string' && typeof v.n === 'number' && Array.isArray(v.grants) && (v.has === undefined || (v.has !== null && typeof v.has === 'object'))
}

/** Zwei Stände der Vermerke: überall dieselben jüngsten, in derselben Reihenfolge. */
export function mergeNotes(...lists: (ShareNote[] | undefined)[]): ShareNote[] {
  const all = new Map<string, ShareNote>()
  for (const note of lists.flatMap((l) => l ?? [])) if (!all.get(note.e)?.has) all.set(note.e, note)
  const sorted = [...all.values()].sort((a, b) => b.n - a.n || (a.e < b.e ? -1 : 1))
  const count = new Map<string, number>()
  return sorted.flatMap((note) => {
    const pair = `${note.category}/${note.coachId}`
    const rank = (count.get(pair) ?? 0) + 1
    count.set(pair, rank)
    if (rank > KEEP) return []
    const { has: _, ...head } = note
    return [rank > DETAILED ? head : note]
  })
}
export const sameNotes = (a: ShareNote[] | undefined, b: ShareNote[] | undefined): boolean => JSON.stringify(mergeNotes(a)) === JSON.stringify(mergeNotes(b))

/** Die Zusagen hinter dem, was jetzt freigegeben würde. */
export function grantsBehind(health: StoredHealth, category: HealthCategory): string[] {
  const { grantedAt } = consentFor(health, category)
  const entries: { grant?: string }[] = health[LIST_OF[category]]
  return [...new Set([...entries.flatMap((e) => (e.grant ? [e.grant] : [])), ...(grantedAt ? [grantedAt] : [])])]
}

/** Ein ausstehender Entzug. Nur Person und Kategorie: ein Widerruf. */
export interface Retraction {
  athleteId: string
  category: HealthCategory
  /** Prüfsummen der Freigaben, die in jedem Fall gehen. */
  envelopes?: string[]
  /** Einzeln gelöschte Einträge: sie gehen aus der Abschrift. */
  ids?: string[]
  /** Dazu wurde auch widerrufen. */
  withdrawn?: true
}
export const isWithdrawal = (p: Retraction | undefined): boolean => p != null && (p.withdrawn === true || (!p.envelopes && !p.ids))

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
  if (!note) return !(isWithdrawal(pending) || pending?.envelopes) && !wasEverWithdrawn(consent)
  return pending?.envelopes?.includes(share.e) !== true && grantsStanding(consent, note.grants).every((s) => s === 'valid')
}
