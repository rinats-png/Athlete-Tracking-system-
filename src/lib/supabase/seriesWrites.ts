import type { SupabaseClient } from '@supabase/supabase-js'
import { payloadTime, seriesEntryKey, type SeriesRow } from './series'
import { readSeriesRows } from './syncReads'
import type { SeriesDeletion } from './syncState'

const BATCH_SIZE = 200
const READ_BATCH_SIZE = 40

/** JSONB ordnet Objektschlüssel anders als der Browser. Listen behalten ihre Reihenfolge. */
export function sameJson(left: unknown, right: unknown): boolean {
  const normalize = (_key: string, value: unknown) => {
    if (value == null || typeof value !== 'object' || Array.isArray(value)) return value
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
  }
  return JSON.stringify(left, normalize) === JSON.stringify(right, normalize)
}

export async function writeSeriesChanges(
  supabase: SupabaseClient,
  owner: string,
  athlete: string,
  device: string,
  upserts: SeriesRow[],
  deletions: SeriesDeletion[],
  rewriteSensitive: boolean,
): Promise<{ ok: boolean; written: number }> {
  const byKey = new Map<string, SeriesRow>()
  const ids = [...new Set([...upserts, ...deletions].map((row) => row.entry_id))]
  for (let i = 0; i < ids.length; i += READ_BATCH_SIZE) {
    const { data, error } = await readSeriesRows(supabase, owner, athlete, ids.slice(i, i + READ_BATCH_SIZE))
    if (error || !data) return { ok: false, written: 0 }
    for (const row of data as SeriesRow[]) byKey.set(seriesEntryKey(row), row)
  }

  const changes: SeriesRow[] = upserts.map((row) => ({ ...row, deleted_at: null }))
  for (const { at, ...entry } of deletions) changes.push({ ...entry, deleted_at: at, device_id: device, payload: {} })

  let written = 0
  const insert: SeriesRow[] = []
  for (const row of changes) {
    const previous = byKey.get(seriesEntryKey(row))
    if (!previous) {
      insert.push(row)
      continue
    }
    // Ein einmal gelöschter Eintrag bleibt gelöscht. Eine Neuanlage trägt eine neue ID.
    if (previous.deleted_at) continue
    if (!previous.updated_at) return { ok: false, written }
    if (!row.deleted_at) {
      if (previous.day === row.day && sameJson(previous.payload, row.payload)) continue
      const localTime = payloadTime(row.payload)
      const remoteTime = payloadTime(previous.payload)
      if (Number.isFinite(remoteTime) && (localTime < remoteTime
        || (!rewriteSensitive && localTime === remoteTime) || !Number.isFinite(localTime))) continue
    }

    const { data, error } = await supabase.from('athlete_series')
      .update({ day: row.day, payload: row.payload, device_id: device, deleted_at: row.deleted_at })
      .eq('owner_id', owner).eq('athlete_id', athlete).eq('kind', row.kind).eq('entry_id', row.entry_id)
      .eq('updated_at', previous.updated_at).is('deleted_at', null)
      .select('entry_id').maybeSingle()
    // Eine zwischenzeitliche Änderung wurde nicht überschrieben; der nächste Lauf liest sie.
    if (error || !data) return { ok: false, written }
    written += 1
  }

  for (let i = 0; i < insert.length; i += BATCH_SIZE) {
    const batch = insert.slice(i, i + BATCH_SIZE).map((row) => ({ owner_id: owner, ...row }))
    const { error } = await supabase.from('athlete_series').insert(batch)
    // Ein zeitgleicher Insert verliert keinen Stand. Beim Wiederholen liegt eine Fassung zum Vergleich vor.
    if (error) return { ok: false, written }
    written += batch.length
  }
  return { ok: true, written }
}
