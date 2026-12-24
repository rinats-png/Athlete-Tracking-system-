import type { SupabaseClient } from '@supabase/supabase-js'
import { birthsIn, samePerson } from '@/domain/birth'
import type { StoredAthlete } from '@/lib/store/localStore'
import { FIRST, standing, teamPool } from './healthRowId'
import { storedUser } from './session'
import { readSyncState, writeSyncState } from './syncState'

/**
 * Wer im Team die eigene erste Person ist (`SyncState.self`).
 *
 * DAS MERKMAL SIND IHRE ANLAGEZEITPUNKTE (`domain/birth.ts`). Sie reisen mit der
 * Person in jeden Bestand und bleiben, wenn jemand sie umbenennt oder ihre
 * Einträge ändert; führt das Konto zwei Geräte zusammen, behält sie beide. An
 * ihnen trennt auch der Abgleich zwei Personen gleicher Kennung (`separate` in
 * `sync.ts`). Verglichen wird nichts sonst.
 *
 * VOR JEDEM LAUF NACHGESEHEN: Unter ihrer Kennung kann inzwischen jemand
 * anderes stehen, und das Gerät, das den Bestand mitnimmt, kommt vielleicht erst
 * nach diesem ins Team.
 *
 * Nur bei `ok` darf jemand Gesundheitszeilen anfassen: Ein Widerruf träfe sonst
 * die falschen. `failed`: keine Antwort. `unsure`: eine, die es offen lässt;
 * `self` bleibt dann `null`, und das Gesundheitsprofil sagt, dass der Abgleich ruht.
 */
export type SelfLook = 'ok' | 'failed' | 'unsure'

export async function findSelf(supabase: SupabaseClient, uid: string, read: () => { athletes: StoredAthlete[] }): Promise<SelfLook> {
  const pool = teamPool()
  if (!pool) return 'ok'
  dropWrongSelf(read().athletes)
  const { self, born } = readSyncState()
  if (self && read().athletes.some((a) => a.id === self)) return 'ok'
  const before = standing()
  // Jedes Mal vom Konto: Dort kann inzwischen ein anderes Gerät dazugekommen sein, mit einem weiteren Zeitpunkt.
  const there = await ownBirths(supabase, uid)
  const at = Array.isArray(there) ? [...new Set([...(born ?? []), ...there])] : there.why === 'unsure' && born ? born : there
  const found = !Array.isArray(at) ? at : at.length === 0 ? '' : await namedInTeam(supabase, uid, pool, at)
  if (storedUser()?.id !== uid || standing() !== before || (typeof found !== 'string' && found.why === 'failed')) return 'failed'
  const next = typeof found === 'string' ? found : null
  const known = Array.isArray(at) && at.length > 0 ? at : null
  if (next !== self || String(known) !== String(born)) writeSyncState({ ...readSyncState(), self: next, born: known })
  return next == null ? 'unsure' : 'ok'
}

/** Ruht der Gesundheitsabgleich, weil im Team offen ist, wer die eigene Person ist? Der Bildschirm sagt es dann. */
export const selfUnknown = (): boolean => teamPool() != null && readSyncState().self == null

type NoAnswer = { why: 'failed' | 'unsure' }

/** Die Anlagezeitpunkte der eigenen ersten Person, leer: im eigenen Konto gibt es keine (mehr). */
export async function ownBirths(supabase: SupabaseClient, uid: string): Promise<string[] | NoAnswer> {
  const { data, error } = await supabase.from('athlete_documents').select('createdAt:document->createdAt, origins:document->origins, deleted_at').eq('owner_id', uid).eq('athlete_id', FIRST)
  if (error || !data) return { why: 'failed' }
  if (data[0]) {
    if (data[0].deleted_at) return []
    const births = birthsIn(data[0])
    return births.length > 0 ? births : { why: 'unsure' }
  }
  // Ihr Bestand war nie im Konto, ihre Gesundheitsangaben aber schon: Vielleicht steht sie im Team, und niemand kann es sagen.
  const rows = await supabase.from('health_entries').select('entry_id').eq('owner_id', uid).eq('athlete_id', FIRST).is('deleted_at', null).limit(1)
  return rows.error || !rows.data ? { why: 'failed' } : rows.data.length > 0 ? { why: 'unsure' } : []
}

/**
 * Wer mitgenommen wurde, ehe das eigene Konto von einem zweiten Gerät erfuhr, trägt dessen Zeitpunkt im Team nicht.
 * Er wird hier vermerkt, und der Lauf schreibt ihn an die Person (`separate`). Ohne Antwort beim nächsten Mal.
 */
export async function learnBirths(supabase: SupabaseClient, uid: string): Promise<void> {
  const { self, born } = readSyncState()
  if (!teamPool() || !self || !born) return
  const before = standing()
  const there = await ownBirths(supabase, uid)
  if (!Array.isArray(there) || there.every((at) => born.includes(at)) || storedUser()?.id !== uid || standing() !== before) return
  writeSyncState({ ...readSyncState(), born: [...new Set([...born, ...there])] })
}

/**
 * Unter welcher Kennung im Team steht, wer zu einem dieser Zeitpunkte angelegt wurde. `''`: niemand.
 * Eine neue Kennung trägt sie nur dort: Wer unter derselben auch im eigenen Konto steht, ist jemand anderes, der im
 * selben Augenblick entstand (die Umstellung sehr alter Bestände gab allen denselben).
 */
export async function namedInTeam(supabase: SupabaseClient, uid: string, pool: string, births: string[]): Promise<string | NoAnswer> {
  const people = () => supabase.from('athlete_documents').select('athlete_id').eq('owner_id', pool).is('deleted_at', null)
  // Ein Text als Wert: Eine Liste schriebe der Client als Feld der Datenbank statt als JSON.
  const answers = await Promise.all(births.flatMap((at) => [people().eq('document->>createdAt', at), people().contains('document->origins', JSON.stringify([at]))]))
  if (answers.some((a) => a.error || !a.data)) return { why: 'failed' }
  const ids = [...new Set(answers.flatMap((a) => a.data!.map((row) => String(row.athlete_id))))]
  if (ids.length === 0 || ids.includes(FIRST)) return ids.length === 0 ? '' : FIRST
  const own = await supabase.from('athlete_documents').select('athlete_id').eq('owner_id', uid).in('athlete_id', ids)
  if (own.error || !own.data) return { why: 'failed' }
  const others = new Set(own.data.map((row) => String(row.athlete_id)))
  const left = ids.filter((id) => !others.has(id))
  return left.length > 1 ? { why: 'unsure' } : (left[0] ?? '')
}

/** Steht unter ihrer Kennung jemand anderes, gilt die Zuordnung ab sofort nicht mehr. */
export function dropWrongSelf(athletes: StoredAthlete[]): void {
  const state = readSyncState()
  const here = state.self ? athletes.find((a) => a.id === state.self) : undefined
  if (here && !samePerson(here, state.born ?? [])) writeSyncState({ ...state, self: null })
}
