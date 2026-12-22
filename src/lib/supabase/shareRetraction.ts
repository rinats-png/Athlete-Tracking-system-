import type { StoredData } from '@/lib/store/localStore'
import type { HealthCategory } from '@/lib/store/schema'
import { isWithdrawn } from '@/domain/health'
import { mayLeave, outgoing } from './outgoing'
import { storedUser } from './session'

/**
 * Freigaben an Trainer zurückziehen, wenn die Einwilligung dahinter weg ist.
 *
 * DER FEHLER, DEN DAS BEHEBT: der Widerruf einer Kategorie leerte den Bestand,
 * aber nicht die Abschrift in `health_shares`. Der Trainer las weiter, und die
 * Zeile, mit der man sie hätte zurückziehen können, verschwand mit.
 *
 * ZWEI WEGE, weil einer allein nicht reicht:
 *   vorgemerkt   der Widerruf auf diesem Gerät, je Konto. Er wartet, bis genau
 *                dieses Konto Netz hat, auch nach einer neuen Einwilligung und
 *                auch, wenn das Gerät inzwischen einen anderen Bestand trägt.
 *   verglichen   was hier als widerrufen oder gelöscht steht, von welchem Gerät
 *                auch immer, gegen das, was am Konto noch freigegeben ist.
 *
 * Die Phrase braucht es dafür nicht, und der ausgeschaltete Abgleich hält es
 * nicht auf: gelöscht wird, nichts geht hinaus.
 */
const KEY = 'kydon.health.retract.v1'
const keyOf = (userId: string) => `${KEY}:${userId}`
interface Pair {
  athleteId: string
  category: HealthCategory
}
const same = (a: Pair, b: Pair) => a.athleteId === b.athleteId && a.category === b.category

function read(userId: string): Pair[] {
  try {
    const list = JSON.parse(localStorage.getItem(keyOf(userId)) ?? '[]') as unknown
    return Array.isArray(list) ? (list as Partial<Pair>[]).filter((p): p is Pair => typeof p?.athleteId === 'string' && typeof p.category === 'string') : []
  } catch {
    return []
  }
}
function write(userId: string, list: Pair[]): void {
  try {
    if (list.length === 0) localStorage.removeItem(keyOf(userId))
    else localStorage.setItem(keyOf(userId), JSON.stringify(list))
  } catch {
    /* Kein Platz: der Vergleich mit dem Bestand holt es nach. */
  }
}

/** Ein Widerruf von eben: was der Trainer davon hat, muss weg. */
export function noteRetraction(athleteId: string, category: HealthCategory): void {
  const userId = storedUser()?.id
  if (userId && mayLeave('account', userId)) write(userId, [...read(userId).filter((p) => !same(p, { athleteId, category })), { athleteId, category }])
}

/** Ob für diese Kategorie noch ein Entzug aussteht. Solange gibt es keine neue Freigabe: er träfe sie. */
export const retractionPending = (athleteId: string, category: HealthCategory): boolean => read(storedUser()?.id ?? '').some((p) => same(p, { athleteId, category }))

interface ShareHead {
  coach_id: string
  athlete_id: string
  category: string
  updated_at: string
}

/** Was am Bestand entscheidet, ob eine Freigabe weg muss: ändert es sich, ist nachzusehen. */
export const withdrawalsOf = (store: Pick<StoredData, 'athletes' | 'deletions'>): string =>
  [
    ...store.athletes.flatMap((a) => a.health.consents.flatMap((c) => (c.withdrawnAt ? [`${a.id}/${c.category}/${c.withdrawnAt}`] : []))),
    ...store.deletions.flatMap((m) => (m.area === 'person' && m.gone ? [m.id] : [])),
  ].join()

/**
 * Ob eine Freigabe nach diesem Bestand nicht mehr sein darf: die Kategorie ist
 * widerrufen, die Abschrift ist älter als der letzte Widerruf, oder die Person
 * ist gelöscht.
 */
export function mustRetract(store: Pick<StoredData, 'athletes' | 'deletions'>, share: Omit<ShareHead, 'coach_id'>): boolean {
  const athlete = store.athletes.find((a) => a.id === share.athlete_id)
  if (!athlete) return store.deletions.some((m) => m.area === 'person' && m.id === share.athlete_id && m.gone)
  const consent = athlete.health.consents.find((c) => c.category === share.category)
  return consent != null && (isWithdrawn(consent) || (consent.withdrawnAt != null && Date.parse(share.updated_at) <= Date.parse(consent.withdrawnAt)))
}

/** Nie zwei zugleich: ein verspäteter Entzug träfe sonst eine Freigabe, die danach erteilt wurde. */
let running: Promise<boolean> = Promise.resolve(true)

/** Alles Ausstehende zurückziehen. `false`: es bleibt etwas offen, der nächste Aufruf holt es nach. */
export function retractShares(store: () => Pick<StoredData, 'athletes' | 'deletions'>): Promise<boolean> {
  running = running.then(() => retract(store)).catch(() => false)
  return running
}

async function retract(store: () => Pick<StoredData, 'athletes' | 'deletions'>): Promise<boolean> {
  const userId = storedUser()?.id
  if (!userId) return false
  /** Der Bestand sagt nur etwas über die Freigaben des Kontos, dem er gehört. */
  const compares = () => mayLeave('store', userId) && withdrawalsOf(store()) !== ''
  if (read(userId).length === 0 && !compares()) return true
  const out = await outgoing('account')
  if (!out.ok || out.userId !== userId) return false

  let done = true
  for (const pair of read(userId)) {
    const { error } = await out.send((db) => db.from('health_shares').delete().eq('owner_id', userId).eq('athlete_id', pair.athleteId).eq('category', pair.category))
    if (error) done = false
    else write(userId, read(userId).filter((p) => !same(p, pair)))
  }
  if (!compares()) return done
  const { data, error } = await out.supabase.from('health_shares').select('coach_id, athlete_id, category, updated_at').eq('owner_id', userId)
  if (error || !Array.isArray(data)) return false
  for (const share of data as ShareHead[]) {
    if (!mayLeave('store', userId) || !mustRetract(store(), share)) continue
    // Nur diese Abschrift: eine inzwischen neu erteilte ist eine andere.
    const { error: failed } = await out.send((db) =>
      db.from('health_shares').delete().eq('owner_id', userId).eq('coach_id', share.coach_id).eq('athlete_id', share.athlete_id).eq('category', share.category).eq('updated_at', share.updated_at),
    )
    if (failed) done = false
  }
  return done
}
