import type { SupabaseClient } from '@supabase/supabase-js'
import type { StoredAthlete } from '@/lib/store/localStore'
import { FIRST, standing, teamPool } from './healthRowId'
import { storedUser } from './session'
import { readSyncState, writeSyncState } from './syncState'

/**
 * Wer im Team die eigene erste Person ist (`SyncState.self`).
 *
 * DAS MERKMAL IST IHR ANLAGEZEITPUNKT (`createdAt`). Er entsteht einmal, reist
 * mit der Person in jeden Bestand und bleibt, wenn jemand sie umbenennt oder
 * ihre Einträge ändert; an ihm trennt auch der Abgleich zwei Personen gleicher
 * Kennung (`separate` in `sync.ts`). Verglichen wird nichts sonst.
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
  const at = born ?? (await bornAt(supabase, uid))
  const found = typeof at === 'string' ? (at === '' ? '' : await namedInTeam(supabase, uid, pool, at)) : at
  if (storedUser()?.id !== uid || standing() !== before || (typeof found !== 'string' && found.why === 'failed')) return 'failed'
  const next = typeof found === 'string' ? found : null
  const known = typeof at === 'string' && at !== '' ? at : null
  if (next !== self || known !== born) writeSyncState({ ...readSyncState(), self: next, born: known })
  return next == null ? 'unsure' : 'ok'
}

/** Ruht der Gesundheitsabgleich, weil im Team offen ist, wer die eigene Person ist? Der Bildschirm sagt es dann. */
export const selfUnknown = (): boolean => teamPool() != null && readSyncState().self == null

type NoAnswer = { why: 'failed' | 'unsure' }

/** Der Anlagezeitpunkt der eigenen ersten Person, `''`: im eigenen Konto gibt es keine (mehr). */
async function bornAt(supabase: SupabaseClient, uid: string): Promise<string | NoAnswer> {
  const { data, error } = await supabase.from('athlete_documents').select('document, deleted_at').eq('owner_id', uid).eq('athlete_id', FIRST)
  if (error || !data) return { why: 'failed' }
  if (data[0]) {
    if (data[0].deleted_at) return ''
    const at = (data[0].document as { createdAt?: unknown } | null)?.createdAt
    return typeof at === 'string' && at !== '' ? at : { why: 'unsure' }
  }
  // Ihr Bestand war nie im Konto, ihre Gesundheitsangaben aber schon: Vielleicht steht sie im Team, und niemand kann es sagen.
  const rows = await supabase.from('health_entries').select('entry_id').eq('owner_id', uid).eq('athlete_id', FIRST).is('deleted_at', null).limit(1)
  return rows.error || !rows.data ? { why: 'failed' } : rows.data.length > 0 ? { why: 'unsure' } : ''
}

/**
 * Unter welcher Kennung im Team steht, wer zu diesem Zeitpunkt angelegt wurde. `''`: niemand.
 * Eine neue Kennung trägt sie nur dort: Wer unter derselben auch im eigenen Konto steht, ist jemand anderes, der im
 * selben Augenblick entstand (die Umstellung sehr alter Bestände gab allen denselben).
 */
export async function namedInTeam(supabase: SupabaseClient, uid: string, pool: string, at: string): Promise<string | NoAnswer> {
  const { data, error } = await supabase.from('athlete_documents').select('athlete_id').eq('owner_id', pool).is('deleted_at', null).eq('document->>createdAt', at)
  if (error || !data) return { why: 'failed' }
  const ids = data.map((row) => String(row.athlete_id))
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
  if (here && here.createdAt !== state.born) writeSyncState({ ...state, self: null })
}
