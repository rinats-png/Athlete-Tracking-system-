import { LIST_OF, newWithdrawals, removedEntries, wasEverWithdrawn } from '@/domain/healthConsent'
import type { StoredData, StoredHealth } from '@/lib/store/localStore'
import type { HealthCategory } from '@/lib/store/schema'
import { isWithdrawal, type Retraction } from '@/lib/health/shareNotes'
import { mayLeave } from './outgoing'
import { setWithReserve, storedUser } from './session'

/**
 * Was an Freigaben noch zurückzuziehen ist, je Konto auf dem Gerät. Es wartet,
 * bis genau dieses Konto Netz hat, auch nach einer neuen Einwilligung und auch,
 * wenn das Gerät inzwischen einen anderen Bestand trägt. Abgearbeitet wird es in
 * `shareRetraction.ts`.
 */
const KEY = 'kydon.health.retract.v1'
/** Wie oft an diesem Konto hier schon ein Widerruf vorgemerkt wurde: eine Freigabe, die gerade unterwegs ist, sieht danach nach. */
const COUNT = 'kydon.health.retracted.v1'
/** Was zuletzt einzeln gelöscht wurde, mit laufender Nummer, für dieselbe Frage. */
const REMOVED = 'kydon.health.removed.v1'
const REMOVED_KEPT = 200
/** Freigaben, die die App von sich aus beendet hat, bis der Mensch es gesehen hat. */
const ENDED = 'kydon.health.ended.v1'
/** Was die App gerade beendet: vor der Anfrage vermerkt, damit der Hinweis nicht fehlt, wenn die Seite vor der Antwort geht. */
const ENDING = 'kydon.health.ending.v1'

interface Pair {
  athleteId: string
  category: HealthCategory
}
/** `why`: ein gelöschter Eintrag stand darin oder konnte darin stehen. Sonst ist unklar, ob die Einwilligung noch gilt. */
export type EndedShare = Pair & { coachId: string; why?: 'entry' }
/** `unsure`: die App wollte sie beenden und bekam keine Antwort. Sie ist weg, aber wer es war, ist nicht bekannt. */
type Ended = EndedShare & { unsure?: true }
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
    else setWithReserve(`${key}:${userId}`, JSON.stringify(list))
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
    if (userId) setWithReserve(`${COUNT}:${userId}`, String(retractionCount(userId) + 1))
  } catch {
    /* Dann entscheidet der nächste Vergleich. */
  }
}
/** Einzelne Einträge sind gelöscht: sie sollen auch aus der Abschrift beim Trainer. */
export function noteRemoval(athleteId: string, category: HealthCategory, ids: string[]): void {
  const userId = note(athleteId, category, (known) => ({ ...(known && isWithdrawal(known) ? { withdrawn: true } : {}), ids: [...new Set([...(known?.ids ?? []), ...ids])] }))
  if (!userId) return
  const list = readList<Removed>(REMOVED, userId)
  const n = removedSoFar(userId) + 1
  writeList(REMOVED, userId, [...list, ...ids.map((id) => ({ athleteId, category, id, n }))].slice(-REMOVED_KEPT))
}
type Removed = Pair & { id: string; n: number }
/** Bis hierher ist gelöscht worden. Vor einer Freigabe gemerkt, damit sie danach nachsehen kann ({@link removedSince}). */
export const removedSoFar = (userId: string): number => Math.max(0, ...readList<Removed>(REMOVED, userId).map((x) => x.n))
export const removedSince = (userId: string, n: number, athleteId: string, category: HealthCategory): string[] =>
  readList<Removed>(REMOVED, userId).flatMap((x) => (x.n > n && same(x, { athleteId, category }) ? [x.id] : []))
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
export const endedShares = (): EndedShare[] => readList<Ended>(ENDED, storedUser()?.id ?? '').filter((e) => !e.unsure)
/** Welche nicht mehr laufen, ohne dass belegt ist, dass es die App war: vielleicht der Mensch selbst, an einem anderen Gerät. */
export const goneShares = (): EndedShare[] => readList<Ended>(ENDED, storedUser()?.id ?? '').filter((e) => e.unsure)
const others = <T extends EndedShare>(list: T[], share: EndedShare): T[] => list.filter((x) => !same(x, share) || x.coachId !== share.coachId)
export const noteEnded = (userId: string, share: Ended): void => writeList(ENDED, userId, [...others(readList<EndedShare>(ENDED, userId), share), share])
/** `at`: welche Fassung der Freigabe gemeint ist. Gezeigt wird davon nichts, bis feststeht, dass sie weg ist. */
export type EndingShare = EndedShare & { at: string }
export const endingShares = (userId: string): EndingShare[] => readList<EndingShare>(ENDING, userId)
export const noteEnding = (userId: string, share: EndingShare): void => writeList(ENDING, userId, [...others(endingShares(userId), share), share])
export const forgetEnding = (userId: string, share: EndedShare): void => writeList(ENDING, userId, others(endingShares(userId), share))
/** Gesehen, oder neu freigegeben. */
export function dismissEnded(athleteId: string, category: HealthCategory, coachId?: string): void {
  const userId = storedUser()?.id
  if (!userId) return
  const stays = (e: EndedShare) => !same(e, { athleteId, category }) || (coachId != null && e.coachId !== coachId)
  writeList(ENDED, userId, readList<EndedShare>(ENDED, userId).filter(stays))
  writeList(ENDING, userId, endingShares(userId).filter(stays))
}

const LISTS = new Set<string>(Object.values(LIST_OF))
/** Was am Bestand entscheidet, ob eine Freigabe weg muss oder kürzer wird: ändert es sich, ist nachzusehen. */
export const withdrawalsOf = (store: Pick<StoredData, 'athletes' | 'deletions'>): string =>
  [
    ...store.athletes.flatMap((a) => a.health.consents.flatMap((c) => (wasEverWithdrawn(c) ? [`${a.id}/${c.category}/${JSON.stringify([c.withdrawnAt, c.grants, c.withdrawals])}`] : []))),
    ...store.athletes.flatMap((a) => a.deletions.flatMap((m) => (m.gone && LISTS.has(m.area) ? [`${a.id}/${m.area}/${m.id}`] : []))),
    ...store.deletions.flatMap((m) => (m.area === 'person' && m.gone ? [m.id] : [])),
  ].join()
