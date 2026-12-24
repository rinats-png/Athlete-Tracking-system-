import type { ServerPart, ServerRow } from '@/domain/trainerDeleted'
import { outgoing } from './outgoing'

/**
 * VON TRAINERN GELÖSCHT (Migration `person_stays`): Der Inhaber eines Teams sieht 90 Tage lang, was ein Trainer in seinem Bestand
 * gelöscht hat, holt es zurück oder löscht es endgültig. Immer der eigene Bestand; das setzt der Server durch, für Trainer gibt es hier nichts.
 */
const DAYS = 90
const MISSING = new Set(['42703', '42P01', 'PGRST204', 'PGRST205'])
/** Mehr zeigt der Bildschirm nicht auf einmal; ist etwas entschieden, rückt der Rest nach. */
const PAGE = 300

export interface TrainerDeleted { rows: ServerRow[]; parts: ServerPart[]; /** Es gibt noch mehr, als hier steht. */ more: boolean }

/** `null`: hier gibt es nichts zu sehen (nicht angemeldet oder ein Server ohne diesen Weg). `'failed'`: keine Antwort. */
export async function readTrainerDeleted(): Promise<TrainerDeleted | null | 'failed'> {
  const out = await outgoing('store')
  if (!out.ok) return null
  const since = new Date(Date.now() - DAYS * 86_400_000).toISOString()
  const [rows, parts] = await Promise.all([
    out.supabase.from('athlete_series').select('athlete_id, kind, entry_id, day, payload, deleted_at').eq('owner_id', out.userId).eq('for_owner', true).gt('deleted_at', since).order('deleted_at', { ascending: false }).order('entry_id').limit(PAGE),
    out.supabase.from('athlete_kept').select('id, athlete_id, kind, entry_id, lost, kept_at').eq('owner_id', out.userId).gt('kept_at', since).order('kept_at', { ascending: false }).order('id').limit(PAGE),
  ])
  const error = rows.error ?? parts.error
  if (error) return MISSING.has((error as { code?: string }).code ?? '') ? null : 'failed'
  return { rows: rows.data as ServerRow[], parts: parts.data as ServerPart[], more: rows.data!.length === PAGE || parts.data!.length === PAGE }
}

export interface Picked { rows: { kind: string; entry_id: string }[]; parts: string[] }

/** `picked` null: alles zu dieser Person. `gone`: die Person ist gelöscht. `none`: es stand nichts mehr da. */
export async function decideTrainerDeleted(action: 'restore' | 'finalize', athleteId: string, picked: Picked | null): Promise<'ok' | 'none' | 'gone' | 'failed'> {
  const out = await outgoing('store')
  if (!out.ok) return 'failed'
  const args = { p_athlete_id: athleteId, p_rows: picked ? picked.rows : null, p_parts: picked ? picked.parts : null }
  const { data, error } = await (action === 'restore' ? out.send((db) => db.rpc('restore_trainer_deleted', args)) : out.send((db) => db.rpc('finalize_trainer_deleted', args)))
  const answer = (data ?? {}) as { status?: string; rows?: number; parts?: number }
  if (error || (answer.status !== 'ok' && answer.status !== 'gone')) return 'failed'
  if (answer.status === 'gone') return 'gone'
  return Number(answer.rows) + Number(answer.parts) > 0 ? 'ok' : 'none'
}
