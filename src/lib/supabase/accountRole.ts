import { getSupabase } from './client'
import { mayLeave } from './outgoing'

/**
 * Die Rolle in der Kontozeile (`accounts.role`, `accounts.self_testing`).
 *
 * Ohne die Migration 20261222120000 kennt der Server `self_testing` nicht:
 * dann geht nur `role`, und «vollständig gespeichert» meldet false, solange
 * «Beides» noch fehlt. Nichts hier wirft, und nichts blockiert die App.
 */

export interface ServerRole {
  role: 'athlete' | 'coach'
  /** null = der Server kennt das Feld (noch) nicht. */
  selfTesting: boolean | null
}

const TIMEOUT_MS = 4000

const asRole = (value: unknown): ServerRole['role'] => (value === 'coach' ? 'coach' : 'athlete')

async function session() {
  const supabase = await getSupabase()
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session ? { supabase, user: data.session.user } : null
}

/** Der Stand vom Server; ohne Antwort das, was die Registrierung mitgab, sonst null. */
export async function readServerRole(): Promise<ServerRole | null> {
  try {
    const now = await session()
    if (!now) return null
    const read = (columns: string) =>
      now.supabase.from('accounts').select(columns).eq('id', now.user.id).abortSignal(AbortSignal.timeout(TIMEOUT_MS)).retry(false).maybeSingle<{ role?: unknown; self_testing?: unknown }>()
    const meta = (now.user.user_metadata ?? {}) as { role?: unknown; self_testing?: unknown }
    const registeredBoth = meta.self_testing === true ? true : null

    const full = await read('role, self_testing')
    if (!full.error && full.data) return { role: asRole(full.data.role), selfTesting: full.data.self_testing === true }
    const basic = await read('role')
    if (!basic.error && basic.data) return { role: asRole(basic.data.role), selfTesting: registeredBoth }
    return meta.role === 'coach' ? { role: 'coach', selfTesting: registeredBoth } : null
  } catch {
    return null
  }
}

/** Die hier gewählte Rolle speichern. true = steht vollständig auf dem Server. */
export async function writeServerRole(role: ServerRole['role'], selfTesting: boolean): Promise<boolean> {
  try {
    const now = await session()
    if (!now) return false
    // Ein Reiter, der noch ein anderes Konto zeigt, ändert die Rolle des angemeldeten nicht.
    const may = () => mayLeave('account', now.user.id)
    const write = async (values: Record<string, unknown>) => {
      if (!may()) return false
      const { data, error } = await now.supabase.from('accounts').update(values).eq('id', now.user.id).select('id').abortSignal(AbortSignal.timeout(TIMEOUT_MS)).maybeSingle()
      return !error && data != null
    }
    let complete = await write({ role, self_testing: selfTesting })
    // Alte Datenbank: wenigstens die Rolle — ein zweites Gerät findet den Trainerbereich.
    const written = complete || (await write({ role }))
    if (!selfTesting) complete = written
    // Die Trainer-Verknüpfung prüft `profiles.is_coach` (Selbstauskunft, wie bei der Registrierung).
    if (written && may()) await now.supabase.from('profiles').update({ is_coach: role === 'coach' }).eq('id', now.user.id)
    return complete
  } catch {
    return false
  }
}
