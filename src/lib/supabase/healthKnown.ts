import type { SupabaseClient } from '@supabase/supabase-js'
import { hashOf } from '@/domain/syncRecords'
import { readMemory } from './healthMemory'
import { rowId } from './healthRowId'
import { readHealthRun } from './healthRun'

/**
 * Welche Gesundheitszeilen einer Person dieses Gerät kennt.
 *
 * DER FEHLER, DEN DAS BEHEBT: wer eine Person löscht, löscht auch ihre
 * verschlüsselten Einträge. Geprüft war davor nur, ob am Dokument und an den
 * Trainingszeilen etwas Unbekanntes steht; ein Laborbefund, den ein anderes
 * Gerät erfasst hatte, ging mit, ohne dass jemand davon wusste.
 *
 * DAFÜR BRAUCHT ES WEDER PHRASE NOCH EINWILLIGUNG: verglichen werden nur
 * Kennung und Zeitpunkt der Zeilen, nie ihr Inhalt.
 */
export interface HealthSeen {
  /** Zeitpunkt der jüngsten lebenden Zeile; `''` = keine. Er kommt vom Server und sagt, was beim Löschen dastand. */
  upTo: string
  /** Fingerabdruck der Zeilen, die dieses Gerät nicht oder nicht so kennt; `''` = keine. */
  unknown: string
  /** Alle lebenden Zeilen dieser Antwort; `keep`: die mit den Einwilligungen, alle anderen leert der Server sofort. `delete_person` löscht nur, wenn beim Löschen genau diese dastehen. */
  rows: { id: string; at: string; keep?: true }[]
}
export const NOTHING: HealthSeen = { upTo: '', unknown: '', rows: [] }

const PAGE = 1000

/** `null`: keine Antwort. */
export async function healthSeen(supabase: SupabaseClient, uid: string, athleteId: string): Promise<HealthSeen | null> {
  const known = readHealthRun()[athleteId]
  const metaId = readMemory(uid)[athleteId]?.key
  const unknown: string[] = []
  const rows: HealthSeen['rows'] = []
  let upTo = ''
  let n = 0
  // Jede Seite beginnt hinter der letzten Zeile: nach Position gelesen fiele eine aus, wenn dazwischen eine geht.
  let last: string | null = null
  for (;;) {
    const query = supabase.from('health_entries').select('entry_id, updated_at').eq('owner_id', uid).eq('athlete_id', rowId(athleteId)).is('deleted_at', null)
    const { data, error }: { data: { entry_id: string; updated_at: string }[] | null; error: unknown } = await (last == null ? query : query.gt('entry_id', last)).order('entry_id').limit(PAGE)
    if (error || !data) return null
    if (data.length === 0) break
    n += data.length
    last = data[data.length - 1].entry_id
    for (const row of data) {
      rows.push({ id: row.entry_id, at: row.updated_at, ...(row.entry_id === metaId ? { keep: true } : {}) })
      if (row.updated_at > upTo) upTo = row.updated_at
      // Die Zeile mit den Einwilligungen schreibt jeder Abgleich nach: sie ist keine Angabe, die jemand vermissen wird.
      if (row.entry_id !== metaId && row.updated_at !== known?.meta?.at && known?.rows[row.entry_id]?.at !== row.updated_at) unknown.push(`${row.entry_id}@${row.updated_at}`)
    }
  }
  // Ein Gerät, das nie abgeglichen hat, erkennt die Zeile mit den Einwilligungen nicht. Steht nur eine da, ist es diese.
  return { upTo, unknown: unknown.length === 0 || (n === 1 && !metaId) ? '' : hashOf(unknown), rows }
}

/** Ob hier Einträge liegen, die nach `upTo` auf den Server kamen: wer damals löschte, hat sie nicht gesehen. */
export const healthAfter = (athleteId: string, upTo: string): boolean => Object.values(readHealthRun()[athleteId]?.rows ?? {}).some((row) => row.mine !== '' && row.at > upTo)
