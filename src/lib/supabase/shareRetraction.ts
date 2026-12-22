import type { StoredData } from '@/lib/store/localStore'
import type { HealthCategory } from '@/lib/store/schema'
import { grantsStanding, mergeConsents, wasEverWithdrawn } from '@/domain/health'
import { mayRun, mergeNotes, type Retraction } from '@/lib/health/shareNotes'
import { sha256Hex } from './calendarFeed'
import { readMemory } from './healthMemory'
import { readServerMeta } from './healthMetaRow'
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
 *   verglichen   was hier als widerrufen, unklar oder gelöscht steht, von welchem
 *                Gerät auch immer, gegen das, was am Konto noch freigegeben ist.
 *
 * WELCHE FREIGABE ER TRIFFT, sagt ihr Umschlag, nicht ihre Zeit: zu jedem ist
 * vermerkt, unter welcher Zusage er entstand (`lib/health/shareNotes.ts`). Eine
 * Freigabe unter der neuen Zusage bleibt, auch wenn der Entzug der alten erst
 * jetzt durchkommt. Einen Umschlag, den hier niemand kennt, sucht das Gerät
 * zuerst auf dem Server.
 *
 * Die Phrase braucht es dafür nicht, und der ausgeschaltete Abgleich hält es
 * nicht auf: gelöscht wird, nichts geht hinaus.
 */
const KEY = 'kydon.health.retract.v1'
/** Wie oft an diesem Konto hier schon ein Entzug vorgemerkt wurde: eine Freigabe, die gerade unterwegs ist, sieht danach nach. */
const COUNT = 'kydon.health.retracted.v1'
/** Freigaben, die die App von sich aus beendet hat, bis der Mensch es gesehen hat. */
const ENDED = 'kydon.health.ended.v1'

interface Pair {
  athleteId: string
  category: HealthCategory
}
export type EndedShare = Pair & { coachId: string }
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
const read = (userId: string) => readList<Retraction>(KEY, userId)
const write = (userId: string, list: Retraction[]) => writeList(KEY, userId, list)

/**
 * Was der Trainer von dieser Kategorie hat, muss weg: ein Widerruf von eben, oder
 * `envelopes`, die ausdrücklich gemeint sind.
 */
export function noteRetraction(athleteId: string, category: HealthCategory, envelopes: string[] = []): void {
  const userId = storedUser()?.id
  if (!userId || !mayLeave('account', userId)) return
  const list = read(userId)
  const known = list.find((p) => same(p, { athleteId, category }))
  const all = [...new Set([...(known?.envelopes ?? []), ...envelopes])]
  write(userId, [...list.filter((p) => p !== known), { athleteId, category, ...(all.length > 0 ? { envelopes: all } : {}) }])
  try {
    localStorage.setItem(`${COUNT}:${userId}`, String(retractionCount(userId) + 1))
  } catch {
    /* Dann entscheidet der nächste Vergleich. */
  }
}
export function retractionCount(userId: string): number {
  try {
    return Number(localStorage.getItem(`${COUNT}:${userId}`)) || 0
  } catch {
    return 0
  }
}

/** Ob für diese Kategorie noch ein Entzug aussteht. Solange gibt es keine neue Freigabe: er träfe sie. */
export const retractionPending = (athleteId: string, category: HealthCategory): boolean => read(storedUser()?.id ?? '').some((p) => same(p, { athleteId, category }))

/** Welche Freigaben die App beendet hat, ohne dass hier jemand widerrufen hat. */
export const endedShares = (): EndedShare[] => readList<EndedShare>(ENDED, storedUser()?.id ?? '')
/** Gesehen, oder neu freigegeben. */
export function dismissEnded(athleteId: string, category: HealthCategory, coachId?: string): void {
  const userId = storedUser()?.id
  if (userId) writeList(ENDED, userId, readList<EndedShare>(ENDED, userId).filter((e) => !same(e, { athleteId, category }) || (coachId != null && e.coachId !== coachId)))
}

interface ShareHead {
  coach_id: string
  athlete_id: string
  category: string
  envelope: string
  updated_at: string
}

type Store = Pick<StoredData, 'athletes' | 'deletions'>

/** Was am Bestand entscheidet, ob eine Freigabe weg muss: ändert es sich, ist nachzusehen. */
export const withdrawalsOf = (store: Store): string =>
  [
    ...store.athletes.flatMap((a) => a.health.consents.flatMap((c) => (wasEverWithdrawn(c) ? [`${a.id}/${c.category}/${JSON.stringify([c.withdrawnAt, c.grants, c.withdrawals])}`] : []))),
    ...store.deletions.flatMap((m) => (m.area === 'person' && m.gone ? [m.id] : [])),
  ].join()

/** Nie zwei zugleich: ein verspäteter Entzug träfe sonst eine Freigabe, die danach erteilt wurde. */
let running: Promise<boolean> = Promise.resolve(true)

/** Alles Ausstehende zurückziehen. `false`: es bleibt etwas offen, der nächste Aufruf holt es nach. */
export function retractShares(store: () => Store): Promise<boolean> {
  running = running.then(() => retract(store)).catch(() => false)
  return running
}

async function retract(store: () => Store): Promise<boolean> {
  const userId = storedUser()?.id
  if (!userId) return false
  /** Der Bestand sagt nur etwas über die Freigaben des Kontos, dem er gehört. */
  const own = () => mayLeave('store', userId)
  const asked = read(userId)
  if (asked.length === 0 && !(own() && withdrawalsOf(store()) !== '')) return true
  const out = await outgoing('account')
  if (!out.ok || out.userId !== userId) return false
  const { data, error } = await out.supabase.from('health_shares').select('coach_id, athlete_id, category, envelope, updated_at').eq('owner_id', userId)
  if (error || !Array.isArray(data)) return false

  /** Je Person höchstens einmal nachsehen. `failed`: keine Antwort. */
  const looked = new Map<string, Awaited<ReturnType<typeof readServerMeta>>>()
  const serverMeta = async (athleteId: string) => {
    if (!looked.has(athleteId)) looked.set(athleteId, await readServerMeta(out.supabase, userId, athleteId))
    return looked.get(athleteId)!
  }
  /** Ob sie weg muss, und ob es dafür hier keinen Widerruf gibt. `null`: im Augenblick nicht zu sagen. */
  const judge = async (share: ShareHead): Promise<{ ends: boolean; unasked?: boolean } | null> => {
    const { athlete_id: athleteId, category } = share
    const pending = read(userId).find((p) => p.athleteId === athleteId && p.category === category)
    const athlete = own() ? store().athletes.find((a) => a.id === athleteId) : undefined
    if (own() && !athlete && store().deletions.some((m) => m.area === 'person' && m.id === athleteId && m.gone)) return { ends: true }
    if (!athlete && !pending) return { ends: false }
    const memory = readMemory(userId)[athleteId]
    let consents = mergeConsents(athlete?.health.consents ?? [], memory?.consents ?? [])
    let notes = memory?.shares ?? []
    const e = await sha256Hex(share.envelope)
    const known = () => notes.some((n) => n.e === e)
    const suspect = () => pending != null || wasEverWithdrawn(consents.find((c) => c.category === category))
    if (!known() && suspect()) {
      const there = await serverMeta(athleteId)
      if (there === 'failed') return null
      if (there) {
        consents = mergeConsents(consents, there.meta.consents)
        notes = mergeNotes(notes, there.meta.shares)
      }
    }
    if (mayRun(consents, { e, category }, notes, pending)) return { ends: false }
    // Der eigene Widerruf erklärt sich selbst; alles andere gehört gesagt.
    const consent = consents.find((c) => c.category === category)
    const its = notes.find((n) => n.e === e)
    const withdrawn = its ? grantsStanding(consent, its.grants).includes('ended') : pending != null && !pending.envelopes
    return { ends: true, unasked: !withdrawn }
  }

  let done = true
  const open = new Set<string>()
  for (const share of data as ShareHead[]) {
    const verdict = await judge(share)
    if (verdict && !verdict.ends) continue
    // Nur diese Abschrift: eine inzwischen neu erteilte ist eine andere.
    const dropped =
      verdict &&
      (await out.send((db) =>
        db.from('health_shares').delete().eq('owner_id', userId).eq('coach_id', share.coach_id).eq('athlete_id', share.athlete_id).eq('category', share.category).eq('updated_at', share.updated_at),
      ))
    if (!dropped || dropped.error) {
      done = false
      open.add(`${share.athlete_id}/${share.category}`)
    } else if (verdict.unasked) {
      const ended = { athleteId: share.athlete_id, category: share.category as HealthCategory, coachId: share.coach_id }
      writeList(ENDED, userId, [...readList<EndedShare>(ENDED, userId).filter((x) => !same(x, ended) || x.coachId !== ended.coachId), ended])
    }
  }
  // Erledigt ist, was beim Lesen der Freigaben schon vorgemerkt war und wovon nichts offen blieb.
  const before = new Set(asked.map((p) => JSON.stringify(p)))
  write(userId, read(userId).filter((p) => open.has(`${p.athleteId}/${p.category}`) || !before.has(JSON.stringify(p))))
  return done && read(userId).length === 0
}
