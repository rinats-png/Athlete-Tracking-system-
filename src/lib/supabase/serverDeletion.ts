/**
 * WANN IST DER SERVERSTAND GELEERT WORDEN? (Migration B, noch nicht eingespielt)
 *
 * `my_data_deleted_at()` bleibt auch nach «Konto weiter nutzen» stehen. Sieht ein Gerät einen Zeitpunkt, den es
 * nicht kennt, ist sein gemeinsamer Stand hinfällig: fehlende Zeilen sind dann nicht «dort gelöscht». Ohne die
 * Funktion (PGRST202) bleibt alles beim Vermerk `app_metadata.data_deleted`.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { AI_CONSENT_KEY, aiConsentKey, forgetSharedState, hasSynced, readSyncOwner, readSyncState } from './syncState'
import { readSensitiveConsent, writeSensitiveConsent } from '@/lib/sensitiveConsent'
import { storedUser } from './session'
import { askFirst } from './askFirst'

const KEY = 'kydon.data.deletedAt.v1'
let missing = false

/** `fresh`: seit diesem Zeitpunkt hat das Gerät noch nicht abgeglichen. */
export type ServerDeletion = { at: string | null; fresh: boolean } | 'unavailable' | 'failed'

function known(user: string): string | null {
  try {
    return localStorage.getItem(`${KEY}:${user}`)
  } catch {
    return null
  }
}

export async function serverDeletion(supabase: SupabaseClient, user: string): Promise<ServerDeletion> {
  if (missing) return 'unavailable'
  const { data, error } = await supabase.rpc('my_data_deleted_at')
  if (error && error.code !== 'PGRST202') return 'failed'
  if (error || (data !== null && typeof data !== 'string')) {
    missing = true
    return 'unavailable'
  }
  return { at: data, fresh: data != null && data !== known(user) }
}

/** Eine Einwilligung von vor der Löschung gilt nicht mehr. Ein Widerruf bleibt stehen. */
function dropConsents(user: string): void {
  if (readSensitiveConsent().state === 'granted') writeSensitiveConsent({ ...readSensitiveConsent(), state: 'unset', pending: false }, user)
  try {
    for (const key of [aiConsentKey(user), AI_CONSENT_KEY]) {
      if ((JSON.parse(localStorage.getItem(key) ?? 'null') as { state?: string } | null)?.state === 'granted') localStorage.removeItem(key)
    }
  } catch {
    /* Ohne Speicher gibt es nichts, was noch gälte. */
  }
}

/**
 * Unter der Sperre, VOR jedem Abgleich. `null`: keine Auskunft, dieser Lauf unterbleibt.
 *
 * `stamp` ist der Stand der Löschungen aus DERSELBEN Antwort, der Ausgangsstand für den zweiten Blick des Laufs. Fragte
 * der Lauf dafür später noch einmal, hielte er eine Löschung dazwischen für bekannt und leerte das Gerät. `stamp: null`:
 * Ohne Migration B sagt erst die Anmeldung etwas; dann fragt der Lauf selbst.
 */
export async function heedServerDeletion(supabase: SupabaseClient, holdsData: () => boolean): Promise<{ stamp: string | null } | null> {
  const user = storedUser()?.id
  const owner = readSyncOwner()
  if (!user || (owner && owner !== user)) return { stamp: null }
  const seen = await serverDeletion(supabase, user)
  // Ohne gültige Anmeldung sagt der Abgleich selbst, woran es liegt.
  if (seen === 'failed') return (await supabase.auth.getUser()).data.user ? null : { stamp: null }
  if (seen === 'unavailable') return { stamp: null }
  const known = { stamp: stampOf(seen.at) }
  if (!seen.fresh || seen.at == null) return known
  // Ist das Konto noch gesperrt, ruht der Abgleich und der Zeitpunkt bleibt neu: erst entscheidet ein Mensch.
  if ((await supabase.rpc('my_account_deletion')).data === true) return null
  // Hier liegt noch, was dort gelöscht wurde: Von selbst geht es nicht wieder hinauf. Im Bestand eines Teams ist es nicht das
  // eigene, und was nie abgeglichen war, stand dort nie.
  const pool = readSyncState().pool
  if ((pool == null || pool === user) && hasSynced() && holdsData() && !askFirst(user, 'server')) return null
  forgetSharedState()
  dropConsents(user)
  try {
    localStorage.setItem(`${KEY}:${user}`, seen.at)
  } catch {
    /* Dann wird beim nächsten Mal noch einmal vergessen; das entfernt nichts. */
  }
  return known
}

const stampOf = (at: string | null): string => `at:${at}`

/**
 * Stand der Löschungen, wie ihn der Server JETZT kennt. Ein Lauf merkt ihn sich vor dem Lesen und fragt nach den
 * Zeilen noch einmal: Hat er sich geändert, sehen leere Listen nur aus wie «dort gelöscht». Mit Migration B steht
 * der Zeitpunkt in derselben Transaktion wie das Löschen; ohne sie folgt der Vermerk erst kurz danach.
 */
export async function deletionStamp(supabase: SupabaseClient): Promise<string | null> {
  const user = storedUser()?.id
  if (!user) return null
  const seen = await serverDeletion(supabase, user)
  if (seen === 'failed') return null
  if (seen !== 'unavailable') return stampOf(seen.at)
  const { data, error } = await supabase.auth.getUser()
  return error ? null : `flag:${data.user?.app_metadata?.data_deleted === true}`
}
