import type { SupabaseClient } from '@supabase/supabase-js'

/** So viele auf einmal, ohne Inhalt. Mit Inhalt kann eine Zeile Megabytes gross sein (`WITH_PAYLOAD`). */
const HEADS = 500
export const WITH_PAYLOAD = 20

/** Der Primärschlüssel von `health_shares`. */
const KEY = ['owner_id', 'coach_id', 'athlete_id', 'category'] as const

const quoted = (value: unknown) => `"${String(value).replace(/[\\"]/g, '\\$&')}"`

/**
 * Alle Freigaben, die ein Konto erteilt oder erhalten hat. `complete: false`: es kann weitere geben.
 *
 * Der Dienst gibt höchstens 1000 Zeilen heraus und sagt es nicht. Ohne Seiten blieb nach einem Widerruf eine Abschrift
 * beim Trainer, und der Entzug galt als erledigt. Jede Seite beginnt nach der letzten Zeile, wie im Abgleich
 * (`sync.ts`), und nicht an ihrer Stelle: verschwindet dazwischen eine, fiele sonst eine andere aus. Fertig ist es erst
 * mit einer leeren Seite, denn wie viele der Dienst höchstens gibt, weiss die App nicht.
 */
export async function allShares<T extends object>(supabase: SupabaseClient, side: 'owner_id' | 'coach_id', uid: string, columns: string, page = HEADS): Promise<{ rows: T[]; complete: boolean }> {
  const keys = KEY.filter((k) => k !== side)
  const at = (row: T, k: string) => (row as Record<string, unknown>)[k]
  const rows: T[] = []
  const seen = new Set<string>()
  for (;;) {
    let query = supabase.from('health_shares').select(columns).eq(side, uid)
    const last = rows.at(-1)
    // Nach der letzten: gleich bis zu einer Spalte und in ihr grösser.
    if (last) query = query.or(keys.map((k, i) => `and(${[...keys.slice(0, i).map((p) => `${p}.eq.${quoted(at(last, p))}`), `${k}.gt.${quoted(at(last, k))}`].join(',')})`).join(','))
    for (const k of keys) query = query.order(k)
    const { data, error } = await query.limit(page)
    if (error || !Array.isArray(data)) return { rows, complete: false }
    if (data.length === 0) return { rows, complete: true }
    const fresh = (data as unknown as T[]).filter((row) => {
      const id = JSON.stringify(keys.map((k) => at(row, k)))
      return !seen.has(id) && seen.add(id)
    })
    // Kommt nur Bekanntes, liefe das ewig.
    if (fresh.length === 0) return { rows, complete: false }
    rows.push(...fresh)
  }
}
