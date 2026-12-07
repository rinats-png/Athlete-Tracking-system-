import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { SeriesRow } from './series'

export interface AthleteDocumentRow {
  athlete_id: string
  schema_version: number
  document: unknown
  updated_at: string
  device_id: string
  deleted_at: string | null
}

const PAGE_SIZE = 250
const SERIES_COLUMNS = 'athlete_id, kind, entry_id, day, payload, device_id, updated_at, deleted_at'

type ReadPage<T> = { data: T[] | null; error: PostgrestError | null }

async function readPages<T>(load: (after?: T) => PromiseLike<ReadPage<T>>): Promise<ReadPage<T>> {
  const rows: T[] = []
  for (;;) {
    const { data, error } = await load(rows.at(-1))
    if (error || !data) return { data: null, error }
    rows.push(...data)
    if (data.length < PAGE_SIZE) return { data: rows, error: null }
  }
}

export function readAthleteDocuments(supabase: SupabaseClient, owner: string) {
  return readPages<AthleteDocumentRow>((after) => {
    const query = supabase.from('athlete_documents')
      .select('athlete_id, schema_version, document, updated_at, device_id, deleted_at')
      .eq('owner_id', owner)
      .order('athlete_id')
      .limit(PAGE_SIZE)
    return after ? query.gt('athlete_id', after.athlete_id) : query
  })
}

function filterValue(value: string) {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
}

/** Die vollständige Reihenfolge schließt Zeilen mit identischem Zeitstempel ein. */
export function readAthleteSeries(supabase: SupabaseClient, owner: string, since: string | null) {
  return readPages<SeriesRow>((after) => {
    const query = supabase.from('athlete_series').select(SERIES_COLUMNS).eq('owner_id', owner)
      .order('updated_at').order('athlete_id').order('kind').order('entry_id').limit(PAGE_SIZE)
    if (after?.updated_at) {
      const time = filterValue(after.updated_at)
      const athlete = filterValue(after.athlete_id)
      const kind = filterValue(after.kind)
      const entry = filterValue(after.entry_id)
      return query.or([
        `updated_at.gt.${time}`,
        `and(updated_at.eq.${time},athlete_id.gt.${athlete})`,
        `and(updated_at.eq.${time},athlete_id.eq.${athlete},kind.gt.${kind})`,
        `and(updated_at.eq.${time},athlete_id.eq.${athlete},kind.eq.${kind},entry_id.gt.${entry})`,
      ].join(','))
    }
    return since ? query.gte('updated_at', since) : query
  })
}

export function readSeriesRows(supabase: SupabaseClient, owner: string, athlete: string, entryIds: string[]) {
  return supabase.from('athlete_series').select(SERIES_COLUMNS)
    .eq('owner_id', owner).eq('athlete_id', athlete).in('entry_id', entryIds)
}
