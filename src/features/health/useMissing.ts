import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { HealthKeys } from '@/lib/health/crypto'
import { useAppData } from '@/lib/store/AppDataProvider'
import { missingEntries, missingToAsk, type MissingEntry } from '@/lib/supabase/healthMissing'
import { healthRunText, onHealthRun } from '@/lib/supabase/healthRun'
import { readHealthRows } from '@/lib/supabase/healthSync'

/** Was auf diesem Gerät fehlt und im Konto noch liegt: alles (`all`) und wonach jetzt zu fragen ist (`ask`). */
export function useMissing(): { all: MissingEntry[]; ask: MissingEntry[] } {
  const { store, activeAthleteId } = useAppData()
  const known = useSyncExternalStore(onHealthRun, healthRunText)
  const athlete = store.athletes.find((a) => a.id === activeAthleteId)
  // `known`: der Merkstand, aus dem beides gelesen wird.
  return useMemo(() => (athlete && known ? { all: missingEntries(athlete), ask: missingToAsk(athlete) } : { all: [], ask: [] }), [athlete, known])
}

/** So lange wartet die Frage auf den Server, bevor sie ohne den Inhalt fragt. */
const READ_MS = 5000

/**
 * Was in den fehlenden Einträgen steht, vom Server geholt, solange die Frage zu
 * sehen ist, und nirgends abgelegt. `null`: noch unterwegs. Gibt es keine Antwort
 * oder steht dort inzwischen eine andere Fassung, fehlt der Eintrag in der Liste.
 */
export function useMissingContent(ask: MissingEntry[], keys: HealthKeys): ReadonlyMap<string, unknown> | null {
  const { activeAthleteId } = useAppData()
  const [read, setRead] = useState<ReadonlyMap<string, { at: string; data: unknown }>>(new Map())
  useEffect(() => {
    const open = ask.filter((m) => read.get(m.row)?.at !== m.at)
    if (open.length === 0) return
    let live = true
    const late = new Promise<null>((resolve) => setTimeout(resolve, READ_MS, null))
    void Promise.race([readHealthRows(keys, activeAthleteId, open.map((m) => m.row)).catch(() => null), late]).then((rows) => {
      const dataOf = ({ row, at }: MissingEntry) => (rows?.get(row)?.at === at ? rows.get(row)!.data : null)
      if (live) setRead((before) => new Map([...before, ...open.map((m) => [m.row, { at: m.at, data: dataOf(m) }] as const)]))
    })
    return () => {
      live = false
    }
  }, [ask, keys, activeAthleteId, read])
  return useMemo(() => (ask.every((m) => read.get(m.row)?.at === m.at) ? new Map(ask.flatMap((m) => (read.get(m.row)!.data != null ? [[m.row, read.get(m.row)!.data] as const] : []))) : null), [ask, read])
}
