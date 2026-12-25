import type { StoredAthlete, StoredData } from '@/lib/store/localStore'
import type { HealthCategory } from '@/lib/store/schema'
import { LIST_OF, grantsStanding, mergeConsents, wasEverWithdrawn } from '@/domain/healthConsent'
import { entryMark, isWithdrawal, mayRun, mergeNotes, type ShareNote } from '@/lib/health/shareNotes'
import { hashOf } from '@/domain/syncRecords'
import { sha256Hex } from './calendarFeed'
import { readMemory } from './healthMemory'
import { readServerMeta } from './healthMetaRow'
import { FIRST, localId, rowId } from './healthRowId'
import { findSelf } from './healthSelf'
import { mayLeave, outgoing } from './outgoing'
import { noteEnded, readRetractions, removedSoFar, withdrawalsOf, writeRetractions } from './retractionQueue'
import { storedUser } from './session'
import { placeCopy } from './shareCopy'

/**
 * Freigaben an Trainer zurückziehen, wenn die Einwilligung dahinter weg ist, und
 * kürzen, wenn ein Eintrag daraus gelöscht ist.
 *
 * DER FEHLER, DEN DAS BEHEBT: Widerruf und Löschen leerten den Bestand, aber
 * nicht die Abschrift in `health_shares`. Der Trainer las weiter, und nach einem
 * Widerruf verschwand auch die Zeile, mit der man sie hätte zurückziehen können.
 *
 * ZWEI WEGE, weil einer allein nicht reicht:
 *   vorgemerkt   der Widerruf oder die Löschung auf diesem Gerät, je Konto
 *                (`retractionQueue.ts`).
 *   verglichen   was hier als widerrufen, unklar oder gelöscht steht, von welchem
 *                Gerät auch immer, gegen das, was am Konto noch freigegeben ist.
 *
 * WELCHE FREIGABE ER TRIFFT, sagt ihr Umschlag, nicht ihre Zeit: zu jedem ist
 * vermerkt, unter welcher Zusage er entstand (`lib/health/shareNotes.ts`). Eine
 * Freigabe unter der neuen Zusage bleibt, auch wenn der Entzug der alten erst
 * jetzt durchkommt. Einen Umschlag, den hier niemand kennt, sucht das Gerät
 * zuerst auf dem Server.
 *
 * GEKÜRZT WIRD, NICHT AUFGEFRISCHT: in die neue Abschrift kommt nur, was schon in
 * der alten stand, in derselben Fassung und unter demselben Datum. Neues oder
 * Geändertes gibt der Mensch frei, nie die App. Lässt sich nicht kürzen (fremder
 * Bestand, kein Schlüssel des Trainers, unbekannter Inhalt), endet die Freigabe,
 * und das Gesundheitsprofil sagt es.
 *
 * Die Phrase braucht es dafür nicht, und der ausgeschaltete Abgleich hält es
 * nicht auf.
 */
interface ShareHead {
  coach_id: string
  athlete_id: string
  category: string
  envelope: string
  updated_at: string
}

type Store = Pick<StoredData, 'athletes' | 'deletions'>

/** Die gelöschten Einträge einer Kategorie, soweit das Gerät davon weiss. */
const removedOf = (athlete: StoredAthlete | undefined, category: string) => (athlete?.deletions ?? []).filter((m) => m.gone && m.area === LIST_OF[category as HealthCategory])

/**
 * `end`: durch den eigenen Widerruf, `unclear`: weil niemand sagen kann, ob die
 * Zusage noch gilt, `entry`: weil Gelöschtes darin stehen kann.
 */
type Verdict = 'stays' | 'end' | 'unclear' | 'entry' | { without: ShareNote }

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
  let asked = readRetractions(userId)
  if (asked.length === 0 && !(own() && withdrawalsOf(store()) !== '')) return true
  const out = await outgoing('account')
  if (!out.ok || out.userId !== userId) return false
  // Wer im Team die eigene Person ist, steht vielleicht erst jetzt fest: Danach heisst sie im Vorgemerkten anders.
  const look = own() ? await findSelf(out.supabase, userId, store) : 'ok'
  if (look === 'failed') return false
  // Ist es offen, gilt trotzdem, was vorgemerkt ist: Es steht unter der Kennung des eigenen Kontos, und angefasst werden nur dessen Freigaben.
  // Darauf zu warten hiesse, dass der Trainer Gelöschtes weiter liest. Warten muss nur der Vergleich mit dem Bestand des Teams.
  const sure = look === 'ok'
  const comparable = () => sure && own()
  asked = readRetractions(userId)
  const { data, error } = await out.supabase.from('health_shares').select('coach_id, athlete_id, category, envelope, updated_at').eq('owner_id', userId)
  if (error || !Array.isArray(data)) return false
  // Ab hier heisst jede Person wie auf diesem Gerät.
  for (const share of data as ShareHead[]) share.athlete_id = localId(share.athlete_id)

  /** Je Person höchstens einmal nachsehen. `failed`: keine Antwort. */
  const looked = new Map<string, Awaited<ReturnType<typeof readServerMeta>>>()
  const serverMeta = async (athleteId: string) => {
    if (!looked.has(athleteId)) looked.set(athleteId, await readServerMeta(out.supabase, userId, athleteId))
    return looked.get(athleteId)!
  }
  /** Was mit einer laufenden Freigabe geschieht. `null`: im Augenblick nicht zu sagen. */
  const judge = async (share: ShareHead): Promise<Verdict | null> => {
    const { athlete_id: athleteId, category } = share
    const pending = readRetractions(userId).find((p) => p.athleteId === athleteId && p.category === category)
    const athlete = comparable() ? store().athletes.find((a) => a.id === athleteId) : undefined
    if (comparable() && !athlete && store().deletions.some((m) => m.area === 'person' && m.id === athleteId && m.gone)) return 'end'
    if (!athlete && !pending) return 'stays'
    const memory = readMemory(userId)[athleteId]
    let consents = mergeConsents(athlete?.health.consents ?? [], memory?.consents ?? [])
    let notes = memory?.shares ?? []
    const e = await sha256Hex(share.envelope)
    const known = () => notes.some((n) => n.e === e)
    const removed = removedOf(athlete, category)
    const suspect = () => pending != null || removed.length > 0 || wasEverWithdrawn(consents.find((c) => c.category === category))
    /** Ob die Liste der Vermerke vollständig ist: ohne Phrase kann ein anderes Gerät einen geschrieben haben, den dieses nicht liest. */
    let certain = known()
    if (!known() && suspect()) {
      const there = await serverMeta(athleteId)
      if (there === 'failed') return null
      if (there) {
        certain = true
        consents = mergeConsents(consents, there.meta.consents)
        notes = mergeNotes(notes, there.meta.shares)
      }
    }
    const its = notes.find((n) => n.e === e)
    if (!mayRun(consents, { e, category }, notes, pending)) {
      // Der eigene Widerruf erklärt sich selbst; alles andere gehört gesagt.
      const withdrawn = its ? grantsStanding(consents.find((c) => c.category === category), its.grants).includes('ended') : isWithdrawal(pending)
      return withdrawn ? 'end' : 'unclear'
    }
    // Was zurückgeholt wurde, ist nicht mehr gelöscht.
    const present = new Set(athlete?.health[LIST_OF[category as HealthCategory]].map((x) => x.id))
    const queued = (pending?.ids ?? []).filter((id) => !present.has(id))
    if (its?.has) {
      const { has } = its
      return [...queued, ...removed.map((m) => m.id)].some((id) => entryMark(id) in has) ? { without: its } : 'stays'
    }
    // Der Inhalt ist unbekannt: weg muss sie, wenn das Gelöschte darin stehen kann.
    const since = its?.at ?? share.updated_at
    return queued.length > 0 || (certain && removed.some((m) => Date.parse(m.at) > Date.parse(since))) ? 'entry' : 'stays'
  }

  /** Die Abschrift ohne das Gelöschte. `end`: das geht hier nicht. */
  const shorten = async (share: ShareHead, { e, has, at }: ShareNote): Promise<'done' | 'open' | 'end'> => {
    const from = await outgoing('store')
    // Wie die Person jetzt dasteht: seit dem Nachsehen kann noch etwas gelöscht worden sein.
    const athlete = comparable() ? store().athletes.find((a) => a.id === share.athlete_id) : undefined
    if (!athlete || !at) return 'end'
    if (!from.ok || from.userId !== userId) return 'open'
    const category = share.category as HealthCategory
    const outcome = await placeCopy(
      from,
      athlete.health,
      { athleteId: athlete.id, category, coachId: share.coach_id, takenAt: at, over: e, since: removedSoFar(userId) },
      (row) => from.send((db) => db.from('health_shares').update(row).eq('owner_id', userId).eq('coach_id', share.coach_id).eq('athlete_id', rowId(athlete.id)).eq('category', category).eq('updated_at', share.updated_at).select('updated_at')),
      (entry) => has?.[entryMark((entry as { id: string }).id)] === hashOf(entry),
    )
    return outcome === 'ok' ? 'done' : outcome === 'no_coach_key' ? 'end' : 'open'
  }

  let done = true
  const open = new Set<string>()
  for (const share of data as ShareHead[]) {
    let verdict = await judge(share)
    if (verdict === 'stays') continue
    let settled = false
    if (verdict && typeof verdict === 'object') {
      const outcome = await shorten(share, verdict.without)
      settled = outcome === 'done'
      verdict = outcome === 'end' ? 'entry' : null
    }
    if (verdict) {
      // Nur diese Abschrift: eine inzwischen neu erteilte ist eine andere.
      const { error: kept } = await out.send((db) =>
        db.from('health_shares').delete().eq('owner_id', userId).eq('coach_id', share.coach_id).eq('athlete_id', rowId(share.athlete_id)).eq('category', share.category).eq('updated_at', share.updated_at),
      )
      settled = !kept
      if (settled && verdict !== 'end') noteEnded(userId, { athleteId: share.athlete_id, category: share.category as HealthCategory, coachId: share.coach_id, ...(verdict === 'entry' ? { why: verdict } : {}) })
    }
    if (settled) continue
    done = false
    open.add(`${share.athlete_id}/${share.category}`)
  }
  // Erledigt ist, was beim Lesen der Freigaben schon vorgemerkt war und wovon nichts offen blieb.
  const before = new Set(asked.map((p) => JSON.stringify(p)))
  // Im Team vorgemerkt, solange offen ist, wer die eigene Person ist: Vielleicht meint es sie, dann gilt es nach der Antwort.
  const waits = (p: { athleteId: string }) => !sure && rowId(p.athleteId) !== FIRST
  writeRetractions(userId, readRetractions(userId).filter((p) => waits(p) || open.has(`${p.athleteId}/${p.category}`) || !before.has(JSON.stringify(p))))
  if (!sure && withdrawalsOf(store()) !== '') return false
  return done && readRetractions(userId).length === 0
}
