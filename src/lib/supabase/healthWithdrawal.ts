import { outgoing, type Outgoing } from './outgoing'
import { rowId } from './healthRowId'

/**
 * WIDERRUF DER ZWEITSCHRIFT, wie ihn der Server führt (Migration `health_delete_withdraw`).
 *
 * Löschen und Widerrufen sind zweierlei: Ein Widerruf entfernt jede Zeile und jede Freigabe, und danach nimmt der Server
 * von keinem Gerät etwas an, bis jemand ausdrücklich wieder einwilligt. Was auf dem Gerät liegt, bleibt dort.
 * Kennt der Server die Funktionen nicht (PGRST202), gibt es keinen solchen Widerruf, und alles bleibt beim bisherigen Weg.
 */
type Gate = Pick<Outgoing, 'send'>
interface Withdrawal { athlete_id: string; withdrawn_at: string; lifted_at: string | null }

export interface HealthProof {
  /** Geltender Widerruf für das ganze Konto. */
  at: string | null
  /** Seit wann für diese Person nichts angenommen wird; `null`: es gilt keiner. */
  of: (athleteId: string) => string | null
  /** Was der Server jetzt hält: lebende Einträge und Freigaben. */
  live: number
  shares: number
  /** Kennungen früher gelöschter Einträge, die er während des Widerrufs behält, damit sie danach nicht wieder aufleben. Kein Inhalt. */
  markers: number
}

/** Dieselbe Regel wie `health_withdrawn_at`: Eine Erlaubnis für die Person geht einem älteren Widerruf des Kontos vor. */
export function withdrawnSince(rows: readonly Withdrawal[], id: string): string | null {
  const time = (at: string | null | undefined) => (at ? Date.parse(at) : -Infinity)
  const all = rows.find((w) => w.athlete_id === '' && !w.lifted_at)?.withdrawn_at ?? null
  const own = id === '' ? undefined : rows.find((w) => w.athlete_id === id)
  const mine = own && !own.lifted_at ? own.withdrawn_at : null
  return !own?.lifted_at || time(all) > time(own.lifted_at) ? (time(all) > time(mine) ? all : mine) : mine
}

/** `null`: der Server führt keinen Widerruf. `failed`: keine Antwort; dann geht nichts hinaus. */
export async function healthProof(out: Gate): Promise<HealthProof | null | 'failed'> {
  const { data, error } = await out.send((db) => db.rpc('my_health_state'))
  if (error) return (error as { code?: string }).code === 'PGRST202' ? null : 'failed'
  const { withdrawals, persons, markers } = (data ?? {}) as { markers?: unknown; withdrawals?: Withdrawal[]; persons?: { live: number; shares: number }[] }
  if (!Array.isArray(withdrawals) || !Array.isArray(persons)) return null
  const sum = (key: 'live' | 'shares') => persons.reduce((n, p) => n + Number(p[key]), 0)
  return { at: withdrawnSince(withdrawals, ''), of: (id) => withdrawnSince(withdrawals, rowId(id)), live: sum('live'), shares: sum('shares'), markers: Number(markers ?? 0) }
}

/** Für den Bildschirm. */
export async function readHealthProof(): Promise<HealthProof | null> {
  const out = await outgoing('account')
  const proof = out.ok ? await healthProof(out) : null
  return proof === 'failed' ? null : proof
}

/** Hat der Server etwas abgewiesen, weil ein Widerruf gilt? */
export const refusedByWithdrawal = (error: unknown): boolean => (error as { hint?: unknown } | null)?.hint === 'consent_withdrawn'

const unknown = (error: unknown) => (error as { code?: unknown } | null)?.code === 'PGRST202'

/** Fürs ganze Konto widerrufen. `null`: der Server kennt es nicht. `true` nur, wenn dort nachweislich nichts mehr liegt. */
export async function withdrawHealth(out: Outgoing): Promise<boolean | null> {
  const { data, error } = await out.send((db) => db.rpc('withdraw_health', { p_athlete_id: null }))
  if (error) return unknown(error) ? null : false
  const { status, remaining } = (data ?? {}) as { status?: unknown; remaining?: unknown }
  return status === undefined ? null : status === 'ok' && remaining === 0
}

/** Wieder erlauben, nur auf ausdrücklichen Tipp. `seen`: der Widerruf, der dabei auf dem Bildschirm stand; ein jüngerer gilt weiter. */
export async function allowHealth(seen: string): Promise<boolean> {
  const out = await outgoing('account')
  if (!out.ok) return false
  const { data, error } = await out.send((db) => db.rpc('allow_health', { p_athlete_id: null, p_seen: seen }))
  return !error && ['ok', 'same'].includes(String((data as { status?: unknown } | null)?.status))
}

/**
 * Einen Eintrag am Server löschen, mit Nachweis. Von ihm bleibt nur die verschlüsselte Kennung (`payload`): An ihr erkennen andere
 * Geräte, was gemeint war. Die Funktion vergleicht keine Fassung; das tut der Aufrufer unmittelbar davor. `null`: der Server kennt sie nicht.
 */
export async function eraseEntry(out: Gate, athleteId: string, id: string, payload: string, reason: 'deleted' | 'withdrawn'): Promise<boolean | null> {
  const entry = payload.length > 512 ? { id } : { id, payload }
  const { data, error } = await out.send((db) => db.rpc('delete_health_entries', { p_athlete_id: rowId(athleteId), p_entries: [entry], p_reason: reason, p_share: null }))
  if (error) return unknown(error) ? null : false
  const status = (data as { status?: unknown } | null)?.status
  return status === undefined ? null : status === 'ok'
}

/** Gelöschtes wird ausdrücklich neu erfasst: Der Vermerk fällt, danach legt das nächste Schreiben die Zeile neu an. */
export async function reopenEntries(out: Gate, athleteId: string, ids: string[]): Promise<boolean> {
  const { error } = await out.send((db) => db.rpc('reopen_health_entries', { p_athlete_id: rowId(athleteId), p_ids: ids }))
  return !error || unknown(error)
}

/** Ein Vermerk, dessen Inhalt der Server geleert hat: kein Schaden, es steht nur nichts mehr darin. */
export const EMPTIED = 'v1.'
