import { newWithdrawals, removedEntries } from '@/domain/healthConsent'
import type { StoredHealth } from '@/lib/store/localStore'
import type { HealthCategory } from '@/lib/store/schema'
import { isWithdrawal, type Retraction } from '@/lib/health/shareNotes'
import { mayLeave } from './outgoing'
import { storedUser } from './session'

/**
 * Was an Freigaben noch zurückzuziehen ist, je Konto auf dem Gerät. Es wartet,
 * bis genau dieses Konto Netz hat, auch nach einer neuen Einwilligung und auch,
 * wenn das Gerät inzwischen einen anderen Bestand trägt. Abgearbeitet wird es in
 * `shareRetraction.ts`.
 */
const KEY = 'kydon.health.retract.v1'
/** Wie oft an diesem Konto hier schon ein Widerruf vorgemerkt wurde: eine Freigabe, die gerade unterwegs ist, sieht danach nach. */
const COUNT = 'kydon.health.retracted.v1'
/** Freigaben, die die App von sich aus beendet hat, bis der Mensch es gesehen hat. */
const ENDED = 'kydon.health.ended.v1'

interface Pair {
  athleteId: string
  category: HealthCategory
}
/** `why`: ein gelöschter Eintrag stand darin oder konnte darin stehen. Sonst ist unklar, ob die Einwilligung noch gilt. */
export type EndedShare = Pair & { coachId: string; why?: 'entry' }
const same = (a: Pair, b: Pair) => a.athleteId === b.athleteId && a.category === b.category

function readList<T extends Pair>(key: string, userId: string): T[] {
  try {
    const list = JSON.parse(localStorage.getItem(`${key}:${userId}`) ?? '[]') as unknown
    return Array.isArray(list) ? (list as Partial<T>[]).filter((p): p is T => typeof p?.athleteId === 'string' && typeof p.category === 'string') : []
  } catch {
    return []
  }
}
function writeList(key: string, userId: string, list: Pair[]): void {
  try {
    if (list.length === 0) localStorage.removeItem(`${key}:${userId}`)
    else localStorage.setItem(`${key}:${userId}`, JSON.stringify(list))
  } catch {
    /* Kein Platz: der Vergleich mit dem Bestand holt es nach. */
  }
}
export const readRetractions = (userId: string) => readList<Retraction>(KEY, userId)
export const writeRetractions = (userId: string, list: Retraction[]) => writeList(KEY, userId, list)

function note(athleteId: string, category: HealthCategory, extra: (known: Retraction | undefined) => Partial<Retraction>): string | null {
  const userId = storedUser()?.id
  if (!userId || !mayLeave('account', userId)) return null
  const list = readRetractions(userId)
  const known = list.find((p) => same(p, { athleteId, category }))
  writeRetractions(userId, [...list.filter((p) => p !== known), { ...known, athleteId, category, ...extra(known) }])
  return userId
}

/**
 * Was der Trainer von dieser Kategorie hat, muss weg: ein Widerruf von eben, oder
 * `envelopes`, die ausdrücklich gemeint sind.
 */
export function noteRetraction(athleteId: string, category: HealthCategory, envelopes: string[] = []): void {
  const userId = note(athleteId, category, (known) => (envelopes.length > 0 ? { envelopes: [...new Set([...(known?.envelopes ?? []), ...envelopes])] } : { withdrawn: true }))
  try {
    if (userId) localStorage.setItem(`${COUNT}:${userId}`, String(retractionCount(userId) + 1))
  } catch {
    /* Dann entscheidet der nächste Vergleich. */
  }
}
/** Einzelne Einträge sind gelöscht: sie sollen auch aus der Abschrift beim Trainer. */
function noteRemoval(athleteId: string, category: HealthCategory, ids: string[]): void {
  note(athleteId, category, (known) => ({ ...(known && isWithdrawal(known) ? { withdrawn: true } : {}), ids: [...new Set([...(known?.ids ?? []), ...ids])] }))
}
/** Nach einer Handlung am Gesundheitsprofil: was davon auch den Trainer betrifft. */
export function noteHealthChange(athleteId: string, before: StoredHealth, after: StoredHealth): void {
  for (const category of newWithdrawals(before, after)) noteRetraction(athleteId, category)
  for (const { category, ids } of removedEntries(before, after)) noteRemoval(athleteId, category, ids)
}
export function retractionCount(userId: string): number {
  try {
    return Number(localStorage.getItem(`${COUNT}:${userId}`)) || 0
  } catch {
    return 0
  }
}

/** Ob für diese Kategorie noch ein Entzug aussteht. Solange gibt es keine neue Freigabe: er träfe sie. */
export const retractionPending = (athleteId: string, category: HealthCategory): boolean =>
  readRetractions(storedUser()?.id ?? '').some((p) => same(p, { athleteId, category }) && (isWithdrawal(p) || p.envelopes != null))

/** Welche Freigaben die App beendet hat, ohne dass hier jemand widerrufen hat. */
export const endedShares = (): EndedShare[] => readList<EndedShare>(ENDED, storedUser()?.id ?? '')
export const noteEnded = (userId: string, share: EndedShare): void => writeList(ENDED, userId, [...readList<EndedShare>(ENDED, userId).filter((x) => !same(x, share) || x.coachId !== share.coachId), share])
/** Gesehen, oder neu freigegeben. */
export function dismissEnded(athleteId: string, category: HealthCategory, coachId?: string): void {
  const userId = storedUser()?.id
  if (userId) writeList(ENDED, userId, readList<EndedShare>(ENDED, userId).filter((e) => !same(e, { athleteId, category }) || (coachId != null && e.coachId !== coachId)))
}
