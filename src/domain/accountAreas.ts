import { isOwnProfile } from './athleteName'
import type { StoredAthlete } from '@/lib/store/localStore'

/**
 * Konten mit der Rolle «Beides»: ein Konto, zwei Bereiche.
 *
 * Der Athletenbereich zeigt das eigene Profil, der Trainerbereich die
 * betreuten Personen. Das eigene Profil zählt dort nie als Athlet.
 */

export type Area = 'athlete' | 'coach'

type Person = Pick<StoredAthlete, 'id' | 'isSelf' | 'name' | 'archived' | 'results'>

/** Das eigene Profil; unter mehreren das mit Messungen. */
export function ownProfileOf<T extends Person>(athletes: T[]): T | null {
  const own = athletes.filter((a) => !a.archived && isOwnProfile(a))
  return own.find((a) => a.results.length > 0) ?? own[0] ?? null
}

/** Wen der Trainerbereich zeigt: die zuletzt gewählte betreute Person, sonst die erste. */
export function coachTarget(athletes: Person[], last: string | null, active: string): string {
  const managed = athletes.filter((a) => !a.archived && !isOwnProfile(a))
  return (managed.find((a) => a.id === active) ?? managed.find((a) => a.id === last) ?? managed[0])?.id ?? active
}

export interface RoleState {
  role: 'athlete' | 'coach'
  both: boolean
}

export type RoleStep = { kind: 'push' } | { kind: 'adopt'; next: RoleState } | { kind: 'saved' } | { kind: 'none' }

/**
 * Gerät und Server abgleichen.
 *
 * Was hier gewählt wurde und noch nicht angekommen ist, geht hoch. Sonst gilt
 * der Server — bei einem Konto, dessen Stand nie bestätigt war, aber nur, um
 * «Beides» zu übernehmen, nie um etwas zu nehmen. `selfTesting: null` heisst:
 * der Server kennt das Feld noch nicht.
 */
export function roleStep(
  local: RoleState & { state?: 'pending' | 'saved' },
  server: { role: 'athlete' | 'coach'; selfTesting: boolean | null },
): RoleStep {
  if (local.state === 'pending') return { kind: 'push' }
  if (local.state !== 'saved' && local.both) return server.selfTesting === true ? { kind: 'saved' } : { kind: 'push' }
  if (server.selfTesting === true && !local.both) return { kind: 'adopt', next: { role: 'coach', both: true } }
  if (local.state === 'saved' && server.selfTesting != null && (server.role !== local.role || server.selfTesting !== local.both)) {
    return { kind: 'adopt', next: { role: server.role, both: server.selfTesting } }
  }
  return { kind: 'none' }
}
