import type { SupabaseClient } from '@supabase/supabase-js'
import { birthsIn, birthsOf, type Born } from '@/domain/birth'
import { emptyHealth, joinHealth } from '@/domain/moveHealth'
import { newId, type StoredAthlete, type StoredData } from '@/lib/store/localStore'
import { keepUnsent } from '@/lib/store/unsent'
import { FIRST, standing, teamPool } from './healthRowId'
import { claimUid, lacksUid, uidOf } from './personUid'
import { storedUser } from './session'
import { readSyncBase } from './syncBase'
import { printOf, readSyncState, writeSyncState } from './syncState'

/**
 * Wer im Team die eigene erste Person ist (`SyncState.self`).
 *
 * DAS MERKMAL IST IHRE PERSONENKENNUNG (`domain/birth.ts`): vom Server vergeben, unveränderlich, und beim Mitnehmen
 * dieselbe wie im eigenen Konto. Verglichen wird nichts sonst, kein Zeitpunkt und kein Name.
 *
 * FRÜHER MITGENOMMENE tragen keine. Steht im Team jemand ohne Kennung, kann es die eigene Person sein, und aus den Daten
 * ist es nicht zu belegen: Dann ruht der Gesundheitsabgleich, und das Gesundheitsprofil fragt (`answerSelf`).
 *
 * DIE ANTWORT IST NIE ENDGÜLTIG: Sie steht nur auf diesem Gerät und schreibt keine Kennung, denn die liesse sich nicht
 * zurücknehmen. Wer sie bestreitet (`disputeSelf`), hält den Gesundheitsabgleich an und meldet es. Berichtigt wird sie nur
 * nach der Prüfung des Betreibers; dafür muss der Server die Zuordnung führen (docs/sprint/SERVERVERTRAG-ZUORDNUNG.md).
 *
 * VOR JEDEM LAUF NACHGESEHEN: Unter ihrer Kennung kann inzwischen jemand
 * anderes stehen, und das Gerät, das den Bestand mitnimmt, kommt vielleicht erst
 * nach diesem ins Team.
 *
 * Nur bei `ok` darf jemand Gesundheitszeilen anfassen: Ein Widerruf träfe sonst
 * die falschen. `failed`: keine Antwort. `unsure`: eine, die es offen lässt;
 * `self` bleibt dann `null`.
 */
export type SelfLook = 'ok' | 'failed' | 'unsure'

export async function findSelf(supabase: SupabaseClient, uid: string, read: () => { athletes: StoredAthlete[] }): Promise<SelfLook> {
  const pool = teamPool()
  if (!pool) return 'ok'
  if (readSyncState().selfWrong) return 'unsure'
  dropWrongSelf(read().athletes)
  const { self, selfUid, selfNobody, selfNot } = readSyncState()
  if (self && read().athletes.some((a) => a.id === self)) return 'ok'
  const before = standing()
  const found = await look(supabase, uid, pool, selfUid, selfNobody, self === '', selfNot)
  if (storedUser()?.id !== uid || standing() !== before || found === 'failed') return 'failed'
  const next = found === 'unsure' ? { self: null, selfUid } : found
  if (next.self !== self || next.selfUid !== selfUid) writeSyncState({ ...readSyncState(), ...next })
  return found === 'unsure' ? 'unsure' : 'ok'
}

async function look(supabase: SupabaseClient, me: string, pool: string, known: string | null, nobody: boolean, settled: boolean, not: string | null): Promise<{ self: string; selfUid: string | null } | 'failed' | 'unsure'> {
  const own = await uidOf(supabase, me, FIRST)
  if (!own.ok && own.why === 'failed') return 'failed'
  const selfUid = known ?? (own.ok && !own.gone ? own.value : null)
  if (selfUid && selfUid !== not) {
    const self = await namedInTeam(supabase, pool, selfUid)
    if (self == null) return 'failed'
    if (self) return { self, selfUid }
  }
  if (nobody || (own.ok && own.gone)) return { self: '', selfUid }
  if (!own.ok) {
    if (own.why === 'column') return 'unsure'
    // Ihr Bestand war nie im Konto, ihre Gesundheitsangaben aber schon: Vielleicht steht sie im Team, und niemand kann es sagen.
    const rows = await supabase.from('health_entries').select('entry_id').eq('owner_id', me).eq('athlete_id', FIRST).is('deleted_at', null).limit(1)
    return rows.error || !rows.data ? 'failed' : rows.data.length > 0 ? 'unsure' : { self: '', selfUid }
  }
  // Ohne Kennung im eigenen Konto: Ein anderes Gerät kann sie mitgenommen haben, ehe dieses sie dort eintrug (`rootSelf`).
  if (!own.value) return 'unsure'
  // Wer unter derselben Kennung auch im eigenen Konto steht, ist jemand anderes: Zufällige Kennungen gibt es nur einmal.
  const unclear = await supabase.from('athlete_documents').select('athlete_id, createdAt:document->createdAt, origins:document->origins').eq('owner_id', pool).is('person_uid', null).is('deleted_at', null).limit(500)
  if (unclear.error || !unclear.data) return 'failed'
  // Stand schon fest, dass sie nicht mitkam, und legt eine ältere App dort seither jemanden an: Wer keinen Anlagezeitpunkt mit ihr
  // gemeinsam hat, ist jemand anderes, und die Frage geht nicht wieder auf. Ohne das ruhte jeder Widerruf für das ganze Team.
  const rows = unclear.data.filter((row) => !(settled && own.births.length > 0 && birthsIn(row).length > 0 && !birthsIn(row).some((at) => own.births.includes(at))))
  const ids = rows.map((row) => String(row.athlete_id)).filter((id) => id !== FIRST)
  let others = new Set<string>()
  for (let i = 0; i < ids.length; i += 50) {
    const mine = await supabase.from('athlete_documents').select('athlete_id').eq('owner_id', me).in('athlete_id', ids.slice(i, i + 50))
    if (mine.error || !mine.data) return 'failed'
    others = new Set([...others, ...mine.data.map((row) => String(row.athlete_id))])
  }
  return rows.some((row) => !others.has(String(row.athlete_id))) ? 'unsure' : { self: '', selfUid }
}

/** Ruht der Gesundheitsabgleich, weil im Team offen ist, wer die eigene Person ist? Der Bildschirm fragt dann. */
export const selfUnknown = (): boolean => teamPool() != null && (readSyncState().self == null || readSyncState().selfWrong)

/** Wer es sein kann: wer im Team schon steht (Ungesendetes kann noch eine andere Kennung bekommen) und keine Personenkennung trägt; ohne solche jeder. */
export function selfCandidates<T extends Born & { id: string }>(athletes: T[]): T[] {
  const base = readSyncBase()
  const there = athletes.filter((a) => base?.pool === teamPool() && base?.documents[a.id])
  const unclear = there.filter((a) => !a.uid)
  return unclear.length > 0 ? unclear : there
}

/** Was hiervon am Bestand zu tun ist (`SyncTarget`). */
interface Store {
  read: () => StoredData
  write: (next: StoredData) => boolean
}

/**
 * Die Antwort auf diese Frage; `null`: niemand davon. `false`: Das ging nicht, oder dort steht belegt jemand anderes. Dann
 * bleibt die Frage offen. An den Server geht nichts als eine fehlende Kennung der eigenen Zeile im eigenen Konto.
 *
 * WAR SIE BESTRITTEN, gilt nur eine vom Betreiber geprüfte Antwort; `chooseSelf` lässt keine eigene durch. Dann lagen die eigenen Gesundheitsangaben auf diesem Gerät bei jemand anderem. Sie gehen mit der Antwort
 * zum richtigen Eintrag; bei «niemand davon» kommen sie als Sicherung ins Profil, denn hier steht dann niemand, zu dem sie
 * gehören. Im eigenen Konto ändert sich nichts.
 */
export async function answerSelf(supabase: SupabaseClient, me: string, store: Store, athleteId: string | null): Promise<boolean> {
  const pool = teamPool()
  if (!pool || storedUser()?.id !== me) return false
  const before = standing()
  const here = () => storedUser()?.id === me && standing() === before
  const { selfWrong, self, selfUid, selfNot } = readSyncState()
  if (selfWrong && self && athleteId === self) {
    writeSyncState({ ...readSyncState(), selfWrong: false })
    return true
  }
  const wrong = selfWrong && self ? store.read().athletes.find((a) => a.id === self) : undefined
  // Belegt durch die Kennung und trotzdem falsch: Sie gilt für diese Frage nicht mehr.
  const not = selfWrong && self && selfUid ? selfUid : selfNot
  if (athleteId == null) {
    if (wrong && carriesHealth(wrong)) {
      const at = new Date().toISOString()
      const data = { ...store.read(), athletes: [wrong], testDays: [], deletions: [], activeAthleteId: wrong.id }
      if (!(await keepUnsent({ at, count: 1, user: me, owner: printOf(me) }, data)) || !here()) return false
    }
    if (!settle(store, { self: '', selfNobody: true, selfWrong: false, selfNot: not, selfSince: null }, wrong, null)) return false
    // Damit die Frage auf den anderen Geräten ausbleibt, wo sonst nichts unklar ist. Misslingt es, fragen sie auch.
    await claimUid(supabase, me, me, FIRST, newId())
    return true
  }
  const [own, there] = [await uidOf(supabase, me, FIRST), await uidOf(supabase, pool, athleteId)]
  if (!there.ok || there.gone || (!own.ok && own.why !== 'missing') || !here()) return false
  const chosen = store.read().athletes.find((a) => a.id === athleteId)
  const mine = own.ok && !own.gone ? own.value : null
  if (!chosen || (mine && there.value && mine !== there.value)) return false
  return settle(store, { self: athleteId, selfUid: there.value, selfNobody: false, selfWrong: false, selfNot: there.value === not ? null : not, selfSince: there.value ? null : chosen.createdAt, selfLoose: false }, wrong, chosen)
}

const carriesHealth = (a: StoredAthlete): boolean => JSON.stringify({ ...a.health, updatedAt: null }) !== JSON.stringify(emptyHealth())

/** Antwort und Bestand gehören zusammen: Geht das eine nicht, bleibt auch das andere. */
function settle(store: Store, answer: Partial<ReturnType<typeof readSyncState>>, from: StoredAthlete | undefined, to: StoredAthlete | null): boolean {
  const old = readSyncState()
  writeSyncState({ ...old, ...answer })
  if (!from || !carriesHealth(from)) return true
  const data = store.read()
  const moved = data.athletes.map((a) => (a.id === from.id ? { ...a, health: emptyHealth() } : a.id === to?.id ? { ...a, health: joinHealth(a.health, from.health) } : a))
  if (store.write({ ...data, athletes: moved })) return true
  writeSyncState(old)
  return false
}

/**
 * Bevor die eigene erste Person ins Team mitgeht: ihre Personenkennung im eigenen Konto. Trägt ihre Zeile noch keine, bekommt
 * sie hier eine. `null`: keine Antwort. `selfUid` leer: Der Server
 * kennt die Spalte nicht. `selfLoose`: Im Konto steht sie noch gar nicht, das holt `rootSelf` nach.
 */
export async function ownUid(supabase: SupabaseClient, me: string, first: Born): Promise<{ selfUid: string; selfLoose: boolean } | null> {
  const own = await uidOf(supabase, me, FIRST)
  const fresh = first.uid ?? newId()
  if (!own.ok) return own.why === 'failed' ? null : own.why === 'column' ? { selfUid: '', selfLoose: false } : { selfUid: fresh, selfLoose: true }
  const selfUid = own.gone ? fresh : (own.value ?? (await claimUid(supabase, me, me, FIRST, fresh)))
  return selfUid ? { selfUid, selfLoose: false } : null
}

/**
 * Was das eigene Konto seither über die mitgenommene Person weiss. Trug sie dort beim Mitnehmen noch keine Zeile, und ein
 * weiteres Gerät hat inzwischen eine angelegt, ohne Kennung: Es ist dieselbe erste Person des Kontos, wie sie es auch wäre,
 * hätten beide zuerst dort abgeglichen. Sie bekommt die Kennung von hier. Steht dort schon eine andere, ist es jemand
 * anderes, und nichts wird übernommen.
 */
export async function rootSelf(supabase: SupabaseClient, me: string): Promise<void> {
  const { self, selfUid, selfLoose, born } = readSyncState()
  if (!teamPool() || !self || !selfUid) return
  const before = standing()
  const here = () => storedUser()?.id === me && standing() === before
  const own = await uidOf(supabase, me, FIRST)
  if (!own.ok || own.gone || !here()) return
  const uid = own.value ?? (selfLoose ? await claimUid(supabase, me, me, FIRST, selfUid) : null)
  if (uid !== selfUid || !here() || (!selfLoose && own.births.every((at) => born.includes(at)))) return
  writeSyncState({ ...readSyncState(), selfLoose: false, born: [...new Set([...born, ...own.births])] })
}

/** Unter welcher Kennung im Team steht, wer diese Personenkennung trägt. `''`: niemand, `null`: keine Antwort. */
export async function namedInTeam(supabase: SupabaseClient, pool: string, uid: string): Promise<string | null> {
  const { data, error } = await supabase.from('athlete_documents').select('athlete_id').eq('owner_id', pool).eq('person_uid', uid).is('deleted_at', null)
  if (lacksUid(error)) return ''
  return error || !data ? null : String(data[0]?.athlete_id ?? '')
}

/** Steht unter ihrer Kennung jemand anderes, gilt die Zuordnung ab sofort nicht mehr. */
export function dropWrongSelf(athletes: StoredAthlete[]): void {
  const state = readSyncState()
  const here = state.self ? athletes.find((a) => a.id === state.self) : undefined
  if (here && !state.selfUid && state.selfSince && !birthsOf(here).includes(state.selfSince)) return writeSyncState({ ...state, self: null, selfSince: null })
  if (!here || !state.selfUid || here.uid === state.selfUid) return
  // Ohne Kennung zählt nur, wer schon mit dem Team abgeglichen ist: Eben Mitgenommene bekommen sie erst im ersten Lauf.
  const base = readSyncBase()
  // Eben mitgenommen, nach einer bestrittenen Zuordnung: Die neue Kennung bekommt sie im ersten Lauf (`separate`).
  if (here.id === FIRST && here.uid === state.selfNot && !base?.documents[FIRST]) return
  if (here.uid || (base?.pool === teamPool() && base?.documents[here.id])) writeSyncState({ ...state, self: null })
}
