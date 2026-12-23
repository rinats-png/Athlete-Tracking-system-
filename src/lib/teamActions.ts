import { isSupabaseConfigured, getSupabase } from '@/lib/supabase/client'
import { outgoing } from '@/lib/supabase/outgoing'
import { KEY, type SwitchablePlan, type PlanChangePreview, type PlanChangeError, invokeChange, str, type TeamError, type TeamInvite } from './coachStatus'

/** Teil von `coachStatus.ts`, den der Start nicht braucht. Von dort weitergereicht. */

export function clearCoachStatus(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* nichts zu räumen */
  }
}

export async function previewPlanChange(plan: SwitchablePlan): Promise<{ ok: true; preview: PlanChangePreview } | { ok: false; reason: PlanChangeError }> {
  const r = await invokeChange({ action: 'preview', plan })
  if (!r.ok) return r
  const d = r.data
  return {
    ok: true,
    preview: {
      direction: d.direction === 'down' ? 'down' : 'up',
      amountEur: typeof d.amountEur === 'number' ? d.amountEur : null,
      effectiveAt: str(d.effectiveAt),
      interval: d.interval === 'monthly' ? 'monthly' : 'yearly',
      periodStart: typeof d.periodStart === 'number' ? d.periodStart : null,
      periodEnd: typeof d.periodEnd === 'number' ? d.periodEnd : null,
    },
  }
}

export async function cancelScheduledChange(): Promise<{ ok: true } | { ok: false; reason: PlanChangeError }> {
  const r = await invokeChange({ action: 'cancel' })
  return r.ok ? { ok: true } : r
}

const TEAM_ERRORS: TeamError[] = ['already_in_team', 'plan_without_team', 'seats_full', 'invite_invalid', 'invite_other_email', 'not_team_owner']

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<{ ok: true; data: T } | { ok: false; reason: TeamError }> {
  if (!isSupabaseConfigured()) return { ok: false, reason: 'offline' }
  const out = await outgoing('account')
  if (!out.ok) return { ok: false, reason: out.reason === 'unavailable' ? 'offline' : 'not_signed_in' }
  const { data, error } = await out.send((supabase) => supabase.rpc(name, args))
  if (error) {
    const known = TEAM_ERRORS.find((code) => error.message?.includes(code))
    return { ok: false, reason: known ?? 'failed' }
  }
  return { ok: true, data: data as T }
}

export const createTeam = (name: string) => rpc<string>('create_team', { p_name: name })

export const renameTeam = (name: string) => rpc<null>('rename_team', { p_name: name })

export const createTeamInvite = (email: string | null) => rpc<string>('create_team_invite', { p_email: email })

export const revokeTeamInvite = (id: string) => rpc<null>('revoke_team_invite', { p_invite_id: id })

export const acceptTeamInvite = (token: string) => rpc<{ team_id: string; owner_id: string; name: string }>('accept_team_invite', { p_token: token.trim() })

export const removeTeamMember = (userId: string) => rpc<null>('remove_team_member', { p_user_id: userId })

export const leaveTeam = () => rpc<null>('leave_team')

export const dissolveTeam = () => rpc<null>('dissolve_team')

export const setAutoUpgrade = (on: boolean) => rpc<null>('set_auto_upgrade', { p_on: on })

/** Offene Einladungen — nur der Inhaber sieht sie (RLS). */
export async function listTeamInvites(): Promise<TeamInvite[]> {
  if (!isSupabaseConfigured()) return []
  const supabase = await getSupabase()
  if (!supabase) return []
  const { data, error } = await supabase
    .from('team_invites')
    .select('id, email, expires_at')
    .is('accepted_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
  if (error || !data) return []
  return (data as { id: string; email: string | null; expires_at: string }[]).map((r) => ({ id: r.id, email: r.email, expiresAt: r.expires_at }))
}

/**
 * Der Link, den der Inhaber weitergibt. Der Code steht im Fragment (#), nicht
 * in der Adresse: Fragmente gehen nicht an den Server, nicht in Zugriffslogs
 * und nicht in den Referer.
 */
export function inviteLink(origin: string, token: string): string {
  return `${origin}/team/beitreten#${token}`
}

/** Den Code aus einem eingefügten Link oder aus dem blanken Code lesen. */
export function tokenFromInput(input: string): string {
  const trimmed = input.trim()
  const hash = trimmed.indexOf('#')
  const token = hash >= 0 ? trimmed.slice(hash + 1) : trimmed
  return /^[0-9a-f]{64}$/i.test(token) ? token.toLowerCase() : ''
}

// =============================================================================
// Übernahme beim Beitritt
// =============================================================================

const CARRY_KEY = 'kydon.team.carry'

/**
 * Was mit dem bisherigen Bestand dieses Geräts beim Beitritt passiert:
 * 'carry' = er geht ins Team und zählt dort; 'keep' = er bleibt im eigenen
 * Konto auf dem Server und verlässt dieses Gerät, bis man das Team verlässt.
 */
export function writeCarryChoice(choice: 'carry' | 'keep'): void {
  try {
    localStorage.setItem(CARRY_KEY, choice)
  } catch {
    /* ohne Speicher: sicherer Weg, nichts mitnehmen */
  }
}

export function readCarryChoice(): 'carry' | 'keep' {
  try {
    return localStorage.getItem(CARRY_KEY) === 'carry' ? 'carry' : 'keep'
  } catch {
    return 'keep'
  }
}

export function clearCarryChoice(): void {
  try {
    localStorage.removeItem(CARRY_KEY)
  } catch {
    /* nichts zu räumen */
  }
}
