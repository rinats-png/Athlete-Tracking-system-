import { newId } from '@/lib/store/localStore'
import { outgoing } from './outgoing'

/**
 * PERSON IM FALSCHEN KONTO (Migration `person_move`): Das bisherige Konto bietet sie mit einem Einmalcode an, das richtige
 * sieht den Namen und nimmt an. Es wird nie zusammengeführt; bei jeder anderen Antwort als «ok» hat der Server nichts geändert.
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
  if (status === 'ok') return { ok: true, ...(rest as T) }
  const reason = PROBLEMS.find((p) => p === (status === 'conflict' ? why : status))
  return { ok: false, reason: reason ?? 'failed' }
}

export const offerPerson = (athleteId: string, dropHealth: boolean) => ask<{ code: string; expires_at: string }>('offer_person', { p_athlete_id: athleteId, p_drop_health: dropHealth })
export const cancelOffer = (athleteId: string) => ask<object>('cancel_person_offer', { p_athlete_id: athleteId })

export interface MovePreview { name: string; series: number; athlete_id: string; /** Es gehören gesundheitsnahe Angaben dazu: Annehmen geht nur mit gültiger Zusage in diesem Konto. */ sensitive?: boolean }
export const previewMove = (code: string) => ask<MovePreview>('preview_person_move', { p_code: code.trim() })

/** Der Platz ist hier frei gewählt: Jede erste Person heisst `athlete-1`, und auf dem eigenen steht schon jemand. */
export const acceptPerson = (code: string) => ask<{ athlete_id: string }>('accept_person', { p_code: code.trim(), p_athlete_id: newId() })
