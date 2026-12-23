/**
 * LÖSCHSCHUTZ (Migration B, noch nicht eingespielt): Brach «Konto löschen» zwischen Vermerk und Ende ab, nimmt
 * das Konto nichts mehr an. Dann ruht der Abgleich, und ein Mensch entscheidet: erneut löschen oder das Konto
 * weiter nutzen. Kennt der Server die Funktionen nicht, ist nichts vorgemerkt und nichts ändert sich.
 */
import { getSupabase } from './client'
import { readDeletion } from './deletionNote'
import { outgoing } from './outgoing'
import { serverDeletion } from './serverDeletion'
import { hasStoredSession, storedUser } from './session'
import { forgetSharedState } from './syncState'

/** `kept`: soweit feststellbar liegen die Daten noch auf dem Server. `gone`: sie sind gelöscht. */
export type PendingDeletion = { user: string; data: 'kept' | 'gone' }

const CHANGED = 'kydon.deletion.pending'
/** «Konto weiter nutzen» ist geschehen: offene Meldungen zum Löschversuch sind überholt. */
export const RESUMED = 'kydon.deletion.resumed'
/** Der Server kennt die Funktion nicht: in dieser Sitzung nicht noch einmal fragen. */
let unknown = false
/** Einmal je Sitzung gefragt; neu nach einem Löschversuch oder wenn die Frage nicht durchkam. */
let answer: Promise<PendingDeletion | null> | null = null

async function ask(): Promise<PendingDeletion | null> {
  const supabase = await getSupabase()
  if (!supabase || unknown || !hasStoredSession() || navigator.onLine === false) throw new Error('offen')
  const { data, error } = await supabase.rpc('my_account_deletion')
  if (error) {
    if (error.code !== 'PGRST202') throw error
    unknown = true
    return null
  }
  if (data !== true) return null
  const user = (await supabase.auth.getUser()).data.user
  if (!user) throw new Error('offen')
  const note = readDeletion()
  const seen = await serverDeletion(supabase, user.id)
  const marked = typeof seen === 'object' ? seen.fresh : user.app_metadata?.data_deleted === true
  const gone = marked || (note?.user === user.id && note.partial === true && !note.resumed)
  return { user: user.id, data: gone ? 'gone' : 'kept' }
}

export function pendingDeletion(): Promise<PendingDeletion | null> {
  answer ??= ask().catch(() => {
    answer = null
    return null
  })
  return answer
}

/** Nach einem Löschversuch: neu fragen und die Anzeige benachrichtigen. */
export function recheckDeletion(): void {
  answer = null
  window.dispatchEvent(new Event(CHANGED))
}

export function onDeletionRecheck(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener)
  return () => window.removeEventListener(CHANGED, listener)
}

/** «Konto weiter nutzen», nur auf ausdrücklichen Tipp. Den Abgleich schaltet das nicht ein, falls er aus ist. */
export async function resumeAccount(): Promise<boolean> {
  try {
    const out = await outgoing('account')
    if (!out.ok) return false
    const { supabase } = out
    const { error } = await out.send((client) => client.rpc('resume_account'))
    if (error) return false
    // Gibt es den Zeitpunkt nicht, weiss dieses Gerät nicht, ob Daten fehlen: nichts gilt als «dort gelöscht».
    const user = storedUser()?.id
    const seen = user ? await serverDeletion(supabase, user) : 'unavailable'
    if (typeof seen !== 'object') forgetSharedState()
    recheckDeletion()
    window.dispatchEvent(new Event(RESUMED))
    return true
  } catch {
    return false
  }
}
