import { getSupabase, isSupabaseConfigured } from '@/lib/supabase/client'
import { outgoing } from '@/lib/supabase/outgoing'
import { storedUser } from '@/lib/supabase/session'
import { COACH_RANK, type CoachTierId } from '@/data/pricing'

/**
 * Was der Server über den Trainerbestand weiss: Stufe, Zählstand, Frist,
 * Team. Eine Quelle (`my_coach_status`), damit Zählung und Frist nicht auf
 * dem Gerät entstehen — das Gerät könnte sonst seine eigene Rechnung
 * vorlegen.
 *
 * Der letzte Stand liegt im Speicher, damit Hinweis und Frist auch in einer
 * Halle ohne Netz stimmen. Ein Funkloch hebt keine Frist auf und setzt keine.
 */

export const KEY = 'kydon.coachStatus.v1'

export type TeamRole = 'owner' | 'coach'

export interface TeamMember {
  userId: string
  role: TeamRole
  name: string
  joinedAt: string
}

export interface TeamInfo {
  id: string
  name: string
  role: TeamRole
  members: TeamMember[]
  openInvites: number
}

export interface CoachStatus {
  /** In wessen Bestand dieses Konto arbeitet — der eigene oder der des Teaminhabers. */
  poolOwner: string
  isOwner: boolean
  tier: CoachTierId
  limit: number
  seats: number
  measured: number
  windowStart: string | null
  overLimitSince: string | null
  autoUpgrade: boolean
  interval: 'yearly' | 'monthly' | 'once' | null
  periodEnd: string | null
  scheduledTier: CoachTierId | null
  hasSubscription: boolean
  team: TeamInfo | null
  checkedAt: string
}

const tierOf = (product: unknown): CoachTierId => {
  const id = typeof product === 'string' ? product : ''
  return (COACH_RANK as readonly string[]).includes(id) && id !== 'coach_free' ? (id as CoachTierId) : 'coach_free'
}

export const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)

export function parseCoachStatus(raw: unknown, checkedAt: string = new Date().toISOString()): CoachStatus | null {
  const r = raw as Record<string, unknown> | null
  if (!r || typeof r !== 'object' || typeof r.pool_owner !== 'string') return null
  const t = r.team as Record<string, unknown> | null
  const team: TeamInfo | null =
    t && typeof t === 'object' && typeof t.id === 'string'
      ? {
          id: t.id,
          name: str(t.name) ?? '',
          role: t.role === 'owner' ? 'owner' : 'coach',
          members: Array.isArray(t.members)
            ? (t.members as Record<string, unknown>[])
                .filter((m) => m && typeof m.user_id === 'string')
                .map((m) => ({ userId: m.user_id as string, role: m.role === 'owner' ? 'owner' : 'coach', name: str(m.name) ?? '', joinedAt: str(m.joined_at) ?? '' }))
            : [],
          openInvites: num(t.open_invites, 0),
        }
      : null
  const interval = r.interval === 'yearly' || r.interval === 'monthly' || r.interval === 'once' ? r.interval : null
  return {
    poolOwner: r.pool_owner,
    isOwner: r.is_owner === true,
    tier: tierOf(r.product),
    limit: num(r.limit, 3),
    seats: num(r.seats, 1),
    measured: num(r.measured, 0),
    windowStart: str(r.window_start),
    overLimitSince: str(r.over_limit_since),
    autoUpgrade: r.auto_upgrade === true,
    interval,
    periodEnd: str(r.period_end),
    scheduledTier: r.scheduled_product ? tierOf(r.scheduled_product) : null,
    hasSubscription: r.has_subscription === true,
    team,
    checkedAt,
  }
}

export function readCoachStatus(): CoachStatus | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { raw?: unknown; checkedAt?: string }
    return parseCoachStatus(parsed.raw, parsed.checkedAt)
  } catch {
    return null
  }
}

/** Frisch vom Server. null = nichts zu holen (kein Projekt, kein Netz, nicht angemeldet). */
export async function fetchCoachStatus(): Promise<CoachStatus | null> {
  if (!isSupabaseConfigured()) return null
  const user = storedUser()?.id
  const supabase = await getSupabase()
  if (!supabase) return null
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) return null
  const { data, error } = await supabase.rpc('my_coach_status')
  // Inzwischen abgemeldet oder ein anderes Konto: es erbte sonst diesen Stand.
  if (error || storedUser()?.id !== user) return null
  const checkedAt = new Date().toISOString()
  const status = parseCoachStatus(data, checkedAt)
  if (status) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ raw: data, checkedAt }))
    } catch {
      /* Ohne Speicher gilt der Stand für diese Sitzung. */
    }
  }
  return status
}

// =============================================================================
// Stufenwechsel
// =============================================================================

export type PlanChangeError =
  | 'not_configured'
  | 'offline'
  | 'not_signed_in'
  | 'no_subscription'
  | 'too_many_members'
  | 'payment_failed'
  | 'already_owned'
  | 'unavailable'
  | 'failed'

/**
 * Was gewechselt werden kann: Trainerstufen und die Athletenstufen mit Abo.
 * Die Plan-Kennung sagt dem Server, welches Abo gemeint ist (change-plan).
 */
export type SwitchablePlan = CoachTierId | 'plus' | 'pro' | 'elite'

export interface PlanChangePreview {
  direction: 'up' | 'down'
  /** null = Stripe hat keine Vorschau geliefert; das Gerät schätzt dann selbst. */
  amountEur: number | null
  effectiveAt: string | null
  interval: 'yearly' | 'monthly'
  periodStart: number | null
  periodEnd: number | null
}

export async function invokeChange(body: Record<string, unknown>): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; reason: PlanChangeError }> {
  if (!isSupabaseConfigured()) return { ok: false, reason: 'not_configured' }
  const out = await outgoing('account')
  if (!out.ok) return { ok: false, reason: out.reason === 'unavailable' ? 'offline' : 'not_signed_in' }
  try {
    const { data, error } = await out.send((supabase) => supabase.functions.invoke('change-plan', { method: 'POST', body }))
    if (error) {
      const ctx = (error as { context?: Response }).context
      const status = ctx?.status
      let code = ''
      try {
        code = ((await ctx?.json()) as { error?: string } | undefined)?.error ?? ''
      } catch {
        /* kein Körper */
      }
      if (status === 401) return { ok: false, reason: 'not_signed_in' }
      if (code === 'no_subscription' || code === 'too_many_members' || code === 'payment_failed' || code === 'already_owned' || code === 'unavailable') return { ok: false, reason: code }
      return { ok: false, reason: 'failed' }
    }
    return { ok: true, data: (data ?? {}) as Record<string, unknown> }
  } catch {
    return { ok: false, reason: 'offline' }
  }
}

export async function applyPlanChange(plan: SwitchablePlan): Promise<{ ok: true } | { ok: false; reason: PlanChangeError }> {
  const r = await invokeChange({ action: 'apply', plan })
  return r.ok ? { ok: true } : r
}

// =============================================================================
// Team
// =============================================================================

export type TeamError =
  | 'offline'
  | 'not_signed_in'
  | 'already_in_team'
  | 'plan_without_team'
  | 'seats_full'
  | 'invite_invalid'
  | 'invite_other_email'
  | 'not_team_owner'
  | 'failed'

export interface TeamInvite {
  id: string
  email: string | null
  expiresAt: string
}

// Erst mit den Bildschirmen gebraucht, steht darum ausserhalb des Startpakets: `teamActions.ts`.
export { clearCoachStatus, previewPlanChange, cancelScheduledChange, createTeam, renameTeam, createTeamInvite, revokeTeamInvite, acceptTeamInvite, removeTeamMember, leaveTeam, dissolveTeam, setAutoUpgrade, listTeamInvites, inviteLink, tokenFromInput, writeCarryChoice, readCarryChoice, clearCarryChoice } from './teamActions'
