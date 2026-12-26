import type { SupabaseClient } from '@supabase/supabase-js'
import { isSupabaseConfigured } from './client'
import { outgoing, type Carries, type Outgoing } from './outgoing'
import { parseReportedSets, type ReportedMove, type ReportedSet } from '@/domain/assignmentReport'

/**
 * Zugewiesene Pläne über das Netz (Migration 20261005100000_plan_assignments).
 *
 * Alles Schreibende läuft über Funktionen des Servers, die Verknüpfung, Rolle
 * und Zustand prüfen. Fehlt das Konto oder das Netz, passiert nichts und der
 * Aufrufer bekommt «nicht geklappt»; der Plan auf dem Gerät bleibt unberührt.
 */
export type AssignResult<T = void> = { ok: true; value: T } | { ok: false; reason: 'unavailable' | 'not_signed_in' | 'failed' }

export type AssignmentStatus = 'offered' | 'accepted' | 'declined' | 'withdrawn'
export interface Assignment {
  id: string
  athleteId: string
  name: string
  status: AssignmentStatus
  shareDone: boolean
  shareResults: boolean
  shareHr: boolean
  /**
   * «Verschiebungen und Sätze an den Trainer melden» (Migration 20261027100000).
   * `false` auch dann, wenn der Server die Spalte noch nicht kennt.
   */
  shareDetails: boolean
  /**
   * «Sätze» steht auf dem Server an, aber ohne eigene Handlung der Person
   * (Vorauswahl vor Migration 20261223190000). Gilt nicht, wird neu erfragt.
   */
  detailsUnclear: boolean
  createdAt: string
  /** Nur beim Athleten gelesen; der Trainer braucht ihn nicht zurück. */
  payload?: unknown
}
export interface Shares {
  done: boolean
  results: boolean
  hr: boolean
}
/** Was die Person gerade gesagt hat; `null` = dazu nichts, der Stand auf dem Server bleibt. */
export type SharesSaid = { [K in keyof Shares]: boolean | null }
export interface LinkedAthlete {
  athleteId: string
  name: string
}
export interface ProgressRow {
  key: string
  day: string
  durationMin: number | null
  rpe: number | null
  avgHr: number | null
  maxHr: number | null
  /** Geplanter Tag, wenn an einem anderen Tag trainiert wurde (nur mit Freigabe «Verschiebungen und Sätze»). */
  plannedDay: string | null
  /** Erfasste Sätze (nur mit derselben Freigabe). */
  sets: ReportedSet[]
}

async function ready(carries: Carries): Promise<Outgoing | { ok: false; reason: 'unavailable' | 'not_signed_in' | 'failed' }> {
  if (!isSupabaseConfigured()) return fail('unavailable')
  const out = await outgoing(carries)
  return out.ok ? out : fail(out.reason === 'foreign' ? 'failed' : out.reason)
}

const fail = (reason: 'unavailable' | 'not_signed_in' | 'failed'): { ok: false; reason: typeof reason } => ({ ok: false, reason })

type Row = { id: string; athlete_id: string; name: string; status: AssignmentStatus; share_done: boolean; share_results: boolean; share_hr: boolean; share_details?: boolean; share_details_confirmed_at?: string | null; created_at: string; payload?: unknown }
/** `undefined`: der Server kennt die Bestätigung noch nicht, dann bleibt es beim alten Verhalten. */
const unclear = (r: Row) => r.share_details === true && r.share_details_confirmed_at === null
const toAssignment = (r: Row, withPayload: boolean): Assignment => ({ id: r.id, athleteId: r.athlete_id, name: r.name, status: r.status, shareDone: r.share_done, shareResults: r.share_results, shareHr: r.share_hr, shareDetails: r.share_details === true && !unclear(r), detailsUnclear: unclear(r), createdAt: r.created_at, ...(withPayload ? { payload: r.payload } : {}) })

const COLUMNS = 'id, athlete_id, name, status, share_done, share_results, share_hr, created_at'

/**
 * Zuweisungen lesen, mit der Freigabe «Verschiebungen und Sätze». Kennt der
 * Server die Spalte noch nicht (Migration nicht eingespielt), noch einmal
 * ohne sie — sonst fiele die ganze Liste aus.
 */
async function selectAssignments(supabase: SupabaseClient, columns: string, filter: (q: any) => any, limit: number): Promise<Row[] | null> {
  for (const cols of [`${columns}, share_details, share_details_confirmed_at`, `${columns}, share_details`, columns]) {
    const { data, error } = await filter(supabase.from('plan_assignments').select(cols)).order('created_at', { ascending: false }).limit(limit)
    if (!error && Array.isArray(data)) return data as Row[]
  }
  return null
}

/** Athlet: Zuweisungen an mich (Angebote und angenommene). */
export async function fetchMyAssignments(): Promise<AssignResult<Assignment[]>> {
  const r = await ready('account')
  if (!r.ok) return r
  const rows = await selectAssignments(r.supabase, `${COLUMNS}, payload`, (q) => q.in('status', ['offered', 'accepted']), 20)
  return rows ? { ok: true, value: rows.map((x) => toAssignment(x, true)) } : fail('failed')
}

export async function respondAssignment(id: string, accept: boolean, shares: Shares): Promise<AssignResult<boolean>> {
  const r = await ready(accept ? 'store' : 'account')
  if (!r.ok) return r
  const { data, error } = await r.send((supabase) => supabase.rpc('respond_plan_assignment', { p_id: id, p_accept: accept, p_share_done: shares.done, p_share_results: shares.results, p_share_hr: shares.hr }))
  return error ? fail('failed') : { ok: true, value: data === true }
}

export async function setShares(id: string, shares: Shares): Promise<AssignResult<boolean>> {
  const r = await ready('account')
  if (!r.ok) return r
  const { data, error } = await r.send((supabase) => supabase.rpc('set_plan_assignment_share', { p_id: id, p_done: shares.done, p_results: shares.results, p_hr: shares.hr }))
  return error ? fail('failed') : { ok: true, value: data === true }
}

/** Fassung des Erklärtexts zu den Freigaben (offers.basis, offers.detailsNote); bei jeder Textänderung anheben. */
export const SHARE_TEXT_VERSION = '2026-12-23'

/**
 * Athlet: Freigaben setzen, mit Nachweis. `null` = dazu nichts gesagt, der
 * Stand auf dem Server bleibt: Der Bildschirm kann älter sein, und was anderswo
 * widerrufen wurde, darf nicht wieder angehen (TRF-a). `value: false` = wirkt
 * nicht (z. B. «erledigt» inzwischen aus). Kennt der Server die Funktion noch
 * nicht, gehen die alten Aufrufe raus, ergänzt um den frisch gelesenen Stand.
 */
export async function setAllShares(id: string, shares: SharesSaid, details: boolean | null): Promise<AssignResult<boolean>> {
  const out = await ready('account')
  if (!out.ok) return out
  const { data, error } = await out.send((supabase) => supabase.rpc('set_plan_shares', { p_id: id, p_done: shares.done, p_results: shares.results, p_hr: shares.hr, p_details: details, p_text: SHARE_TEXT_VERSION }))
  if (!error) return { ok: true, value: data === true }
  if ((error as { code?: string }).code !== 'PGRST202') return fail('failed')
  const { done, results, hr } = shares
  const baseSaid = done !== null || results !== null || hr !== null
  let full: Shares
  if (done !== null && results !== null && hr !== null) full = { done, results, hr }
  else {
    const now = await fetchMyAssignments()
    if (!now.ok) return now
    const a = now.value.find((x) => x.id === id && x.status === 'accepted')
    if (!a) return { ok: true, value: false }
    full = { done: done ?? a.shareDone, results: results ?? a.shareResults, hr: hr ?? a.shareHr }
    if (!full.done && done === null && (results || hr || details)) return { ok: true, value: false }
  }
  if (baseSaid) {
    const base = await setShares(id, full)
    if (!base.ok || !base.value) return base
  }
  return details === null ? { ok: true, value: baseSaid } : setDetailsShare(id, full.done && details)
}

/**
 * Erledigte Einheit melden. `details` (geplanter Tag, Sätze) nur mit der
 * Freigabe «Verschiebungen und Sätze»; ohne sie geht der alte Aufruf raus,
 * den auch ein Server ohne Migration 20261027100000 versteht.
 */
export async function reportCompletion(id: string, c: { key: string; day: string; durationMin: number; rpe: number; avgHr: number | null; maxHr: number | null }, details?: { plannedDay: string | null; sets: ReportedSet[] }): Promise<AssignResult<boolean>> {
  const r = await ready('store')
  if (!r.ok) return r
  const base = { p_id: id, p_key: c.key, p_day: c.day, p_duration: c.durationMin, p_rpe: c.rpe, p_avg: c.avgHr, p_max: c.maxHr }
  const { data, error } = await r.send((supabase) => supabase.rpc('report_plan_completion', details ? { ...base, p_planned: details.plannedDay, p_sets: details.sets } : base))
  return error ? fail('failed') : { ok: true, value: data === true }
}

/** Athlet: Freigabe «Verschiebungen und Sätze» ein/aus. Aus löscht auf dem Server, was schon gemeldet war. */
export async function setDetailsShare(id: string, on: boolean): Promise<AssignResult<boolean>> {
  const r = await ready('account')
  if (!r.ok) return r
  const { data, error } = await r.send((supabase) => supabase.rpc('set_plan_assignment_details', { p_id: id, p_on: on }))
  return error ? fail('failed') : { ok: true, value: data === true }
}

/** Athlet: alle Verschiebungen des Blocks melden (ersetzt die vorige Liste). */
export async function reportMoves(id: string, moves: ReportedMove[]): Promise<AssignResult<boolean>> {
  const r = await ready('store')
  if (!r.ok) return r
  const { data, error } = await r.send((supabase) => supabase.rpc('report_plan_moves', { p_id: id, p_moves: moves }))
  return error ? fail('failed') : { ok: true, value: data === true }
}

/** Trainer: verschobene Termine einer Zuweisung (nur mit Freigabe «Verschiebungen und Sätze»). */
export async function fetchMoves(id: string): Promise<AssignResult<ReportedMove[]>> {
  const r = await ready('account')
  if (!r.ok) return r
  const { data, error } = await r.supabase.rpc('coach_plan_moves', { p_id: id })
  if (error || !Array.isArray(data)) return fail('failed')
  return { ok: true, value: (data as { session_key: string; from_day: string; to_day: string; time: string | null }[]).map((x) => ({ key: x.session_key, from: x.from_day, to: x.to_day, time: x.time ?? null })) }
}

/** Trainer: die mit mir aktiv verbundenen Athleten, die ein Konto haben. */
export async function fetchLinkedAthletes(): Promise<AssignResult<LinkedAthlete[]>> {
  const r = await ready('account')
  if (!r.ok) return r
  // In Seiten (K10): ohne Bereich liefert der Server höchstens 1000 Zeilen und schneidet still ab.
  // Ende, sobald eine Seite nichts Neues mehr bringt.
  const byAthlete = new Map<string, unknown>()
  for (let from = 0; ; ) {
    const page = await r.supabase.from('coach_athlete_links').select('athlete_id, athletes(first_name, last_name, user_id)').eq('status', 'active').order('athlete_id').range(from, from + 499)
    if (page.error || !Array.isArray(page.data)) return fail('failed')
    const before = byAthlete.size
    for (const row of page.data as unknown as { athlete_id: string }[]) byAthlete.set(row.athlete_id, row)
    if (byAthlete.size === before) break
    from += page.data.length
  }
  const data = [...byAthlete.values()]
  const list: LinkedAthlete[] = []
  for (const row of data as unknown as { athlete_id: string; athletes: { first_name: string | null; last_name: string | null; user_id: string | null } | { first_name: string | null; last_name: string | null; user_id: string | null }[] | null }[]) {
    const a = Array.isArray(row.athletes) ? row.athletes[0] : row.athletes
    if (!a?.user_id) continue
    list.push({ athleteId: row.athlete_id, name: [a.first_name, a.last_name].filter(Boolean).join(' ') })
  }
  return { ok: true, value: list }
}

export async function fetchCoachAssignments(): Promise<AssignResult<Assignment[]>> {
  const r = await ready('account')
  if (!r.ok) return r
  const rows = await selectAssignments(r.supabase, COLUMNS, (q) => q, 50)
  return rows ? { ok: true, value: rows.map((x) => toAssignment(x, false)) } : fail('failed')
}

/** `consentAttested`: der Trainer bestätigt, dass der Athlet volljährig ist oder die Einwilligung der Eltern vorliegt. */
export async function offerAssignment(athleteId: string, name: string, payload: unknown, consentAttested: boolean): Promise<AssignResult<string>> {
  const r = await ready('store')
  if (!r.ok) return r
  const { data, error } = await r.send((supabase) => supabase.rpc('offer_plan_assignment', { p_athlete_id: athleteId, p_name: name, p_payload: payload, p_consent_attested: consentAttested }))
  return error || typeof data !== 'string' ? fail('failed') : { ok: true, value: data }
}

export async function withdrawAssignment(id: string): Promise<AssignResult<boolean>> {
  const r = await ready('account')
  if (!r.ok) return r
  const { data, error } = await r.send((supabase) => supabase.rpc('withdraw_plan_assignment', { p_id: id }))
  return error ? fail('failed') : { ok: true, value: data === true }
}

export async function fetchProgress(id: string): Promise<AssignResult<ProgressRow[]>> {
  const r = await ready('account')
  if (!r.ok) return r
  const { data, error } = await r.supabase.rpc('coach_plan_progress', { p_id: id })
  if (error || !Array.isArray(data)) return fail('failed')
  return { ok: true, value: (data as { session_key: string; day: string; duration_min: number | null; rpe: number | null; avg_hr: number | null; max_hr: number | null; planned_day?: string | null; sets?: unknown }[]).map((x) => ({ key: x.session_key, day: x.day, durationMin: x.duration_min, rpe: x.rpe, avgHr: x.avg_hr, maxHr: x.max_hr, plannedDay: x.planned_day ?? null, sets: parseReportedSets(x.sets) })) }
}
