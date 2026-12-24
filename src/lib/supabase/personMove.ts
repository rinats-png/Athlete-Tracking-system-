import { newId } from '@/lib/store/localStore'
import { outgoing } from './outgoing'

/**
 * PERSON IM FALSCHEN KONTO (Migration `person_move`): Das bisherige Konto bietet sie mit einem Einmalcode an, das richtige
 * sieht den Namen und beantragt. Umgezogen wird erst, wenn der Betreiber geprüft und genehmigt hat; kein Aufruf hier bewegt etwas.
 * Gesundheitsangaben ziehen nicht mit, sie sind mit der Phrase des bisherigen Kontos verschlüsselt.
 */
const PROBLEMS = ['gone', 'code', 'same', 'team', 'person', 'health', 'held', 'consent', 'place'] as const
/** `unavailable`: der Server kennt den Weg nicht. `failed`: keine Antwort; ob etwas geschah, zeigt der nächste Abgleich. */
export type MoveProblem = (typeof PROBLEMS)[number] | 'unavailable' | 'failed'
type Answer<T> = ({ ok: true } & T) | { ok: false; reason: MoveProblem }

async function ask<T>(name: string, args: Record<string, unknown>): Promise<Answer<T>> {
  const out = await outgoing('store')
  if (!out.ok) return { ok: false, reason: 'failed' }
  const { data, error } = await out.send((db) => db.rpc(name, args))
  if (error) return { ok: false, reason: (error as { code?: string }).code === 'PGRST202' ? 'unavailable' : 'failed' }
  const { status, why, ...rest } = (data ?? {}) as { status?: string; why?: string }
  if (status === 'ok' || status === 'requested') return { ok: true, ...(rest as T) }
  const reason = PROBLEMS.find((p) => p === (status === 'conflict' ? why : status))
  return { ok: false, reason: reason ?? 'failed' }
}

export const offerPerson = (athleteId: string, dropHealth: boolean) => ask<{ code: string; expires_at: string }>('offer_person', { p_athlete_id: athleteId, p_drop_health: dropHealth })
export const cancelOffer = (athleteId: string) => ask<object>('cancel_person_offer', { p_athlete_id: athleteId })

export interface MovePreview { name: string; series: number; athlete_id: string; /** Es gehören gesundheitsnahe Angaben dazu: Annehmen geht nur mit gültiger Zusage in diesem Konto. */ sensitive?: boolean }
export const previewMove = (code: string) => ask<MovePreview>('preview_person_move', { p_code: code.trim() })

/** Der Platz ist hier frei gewählt: Jede erste Person heisst `athlete-1`, und auf dem eigenen steht schon jemand. */
export const requestPerson = (code: string) => ask<{ move: string; expires_at: string }>('request_person_move', { p_code: code.trim(), p_athlete_id: newId() })
export const withdrawRequest = (move: string) => ask<object>('withdraw_person_request', { p_move: move })

interface MoveRow { id: string; person_uid: string; from_owner: string; from_athlete: string; offered_at: string; expires_at: string; requested_at: string | null; accepted_at: string | null; rejected_at: string | null; cancelled_at: string | null }
export type MoveState = 'offered' | 'waiting' | 'moved' | 'rejected' | 'expired'
export interface Move { id: string; personUid: string; athleteId: string; mine: boolean; state: MoveState; until: string }

/** Zurückgezogenes und nie Beantragtes, das abgelaufen ist, gehört niemandem mehr gezeigt. */
export function moveState(m: MoveRow, now = Date.now()): MoveState | null {
  if (m.accepted_at) return 'moved'
  if (m.rejected_at) return 'rejected'
  if (m.cancelled_at) return null
  const over = Date.parse(m.expires_at) <= now
  return m.requested_at ? (over ? 'expired' : 'waiting') : over ? null : 'offered'
}

/** Die jüngsten Umzüge dieses Kontos, von beiden Seiten. `null`: keine Antwort, oder der Server kennt sie nicht. */
export async function readMoves(): Promise<Move[] | null> {
  const out = await outgoing('account')
  if (!out.ok) return null
  const { data, error } = await out.supabase
    .from('person_moves')
    .select('id, person_uid, from_owner, from_athlete, offered_at, expires_at, requested_at, accepted_at, rejected_at, cancelled_at')
    .order('offered_at', { ascending: false })
    .limit(20)
  if (error || !data) return null
  return (data as MoveRow[]).flatMap((m) => {
    const state = moveState(m)
    return state ? [{ id: m.id, personUid: m.person_uid, athleteId: m.from_athlete, mine: m.from_owner === out.userId, state, until: m.expires_at }] : []
  })
}
