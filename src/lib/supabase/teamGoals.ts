import { getSupabase, isSupabaseConfigured } from './client'
import { outgoing, type Carries } from './outgoing'
import { syncEnabled } from './syncPreference'

/**
 * Teamziele über das Netz (K13, Migration 20261226100000). Geschrieben wird nur
 * auf eine ausdrückliche Handlung; Einheiten gehen nur hinaus, wenn die eigene
 * Teilnahme auf «sichtbar» steht (der Server verweigert es sonst ohnehin).
 */
export const teamGoalsEnabled = (): boolean => import.meta.env?.VITE_TEAM_GOALS === 'on' && isSupabaseConfigured()

export interface TeamGoal {
  id: string
  name: string
  target: number
  mine: boolean
  member: { visible: boolean; displayName: string } | null
  /** Noch mit dem Trainer des Ziels verbunden. Ohne Verbindung bleibt nur «Austreten». */
  linked: boolean
}
export interface BoardRow { name: string; units: number | null }

export async function fetchTeamGoals(): Promise<TeamGoal[] | null> {
  const supabase = await getSupabase()
  const user = supabase ? (await supabase.auth.getUser()).data.user : null
  if (!supabase || !user) return null
  const goals = await supabase.from('team_goals').select('id, coach_id, name, target_units').order('created_at')
  const members = await supabase.from('team_goal_members').select('goal_id, visible, display_name').eq('user_id', user.id)
  if (goals.error || members.error || !Array.isArray(goals.data) || !Array.isArray(members.data)) return null
  const own = new Map((members.data as { goal_id: string; visible: boolean; display_name: string }[]).map((m) => [m.goal_id, m]))
  return Promise.all((goals.data as { id: string; coach_id: string; name: string; target_units: number }[]).map(async (g) => {
    const m = own.get(g.id)
    const mine = g.coach_id === user.id
    // Ein Ziel ohne Mitgliedschaft zeigt der Server ohnehin nur bei Verbindung.
    const linked = !m || mine || (await supabase.rpc('linked_to_coach', { p_coach: g.coach_id })).data !== false
    return { id: g.id, name: g.name, target: g.target_units, mine, linked, member: m ? { visible: m.visible, displayName: m.display_name } : null }
  }))
}

export async function fetchBoard(goalId: string, week: string): Promise<BoardRow[] | null> {
  const supabase = await getSupabase()
  if (!supabase) return null
  const { data, error } = await supabase.rpc('team_goal_board', { p_goal: goalId, p_week: week })
  if (error || !Array.isArray(data)) return null
  return (data as { display_name: string; units: number | null }[]).map((r) => ({ name: r.display_name, units: r.units }))
}

type Out = Extract<Awaited<ReturnType<typeof outgoing>>, { ok: true }>
/** Vor jedem Aufruf das Tor; geschrieben wird nur über `send` (`outgoing.ts`). */
async function write(carries: Carries, run: (out: Out) => Promise<{ error: unknown }>): Promise<boolean> {
  const out = await outgoing(carries)
  return out.ok && !(await run(out)).error
}

export const createTeamGoal = (name: string, target: number) =>
  write('new', (o) => o.send((s) => s.from('team_goals').insert({ coach_id: o.userId, name, target_units: target })))
export const deleteTeamGoal = (id: string) => write('account', (o) => o.send((s) => s.from('team_goals').delete().eq('id', id)))
/** Beitreten ist privat: sichtbar wird erst, wer das eigens einschaltet. */
export const joinTeamGoal = (id: string) => write('new', (o) => o.send((s) => s.from('team_goal_members').insert({ goal_id: id, user_id: o.userId })))
export const leaveTeamGoal = (id: string) => write('account', (o) => o.send((s) => s.from('team_goal_members').delete().eq('goal_id', id).eq('user_id', o.userId)))
export const setTeamVisibility = (id: string, visible: boolean, displayName: string) =>
  write(visible ? 'new' : 'account', (o) => o.send((s) => s.from('team_goal_members').update({ visible, display_name: displayName.trim().slice(0, 40) }).eq('goal_id', id).eq('user_id', o.userId)))
/** Bei ausgeschaltetem Abgleich geht nichts aus dem Bestand hinaus, auch keine Anzahl. */
export const publishTeamUnits = (id: string, week: string, units: number) =>
  !syncEnabled()
    ? Promise.resolve(true)
    : write('store', (o) => o.send((s) => s.from('team_goal_weeks').upsert({ goal_id: id, user_id: o.userId, week_start: week, units }, { onConflict: 'goal_id,user_id,week_start' })))
export const withdrawTeamUnits = (id: string, week: string) =>
  write('account', (o) => o.send((s) => s.from('team_goal_weeks').delete().eq('goal_id', id).eq('user_id', o.userId).eq('week_start', week)))
