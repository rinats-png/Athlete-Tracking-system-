import { useMemo, useSyncExternalStore } from 'react'
import { useAppData } from '@/lib/store/AppDataProvider'
import { missingEntries, missingToAsk, type MissingEntry } from '@/lib/supabase/healthMissing'
import { healthRunText, onHealthRun } from '@/lib/supabase/healthRun'

/** Was auf diesem Gerät fehlt und im Konto noch liegt: alles (`all`) und wonach jetzt zu fragen ist (`ask`). */
export function useMissing(): { all: MissingEntry[]; ask: MissingEntry[] } {
  const { store, activeAthleteId } = useAppData()
  const known = useSyncExternalStore(onHealthRun, healthRunText)
  const athlete = store.athletes.find((a) => a.id === activeAthleteId)
  // `known`: der Merkstand, aus dem beides gelesen wird.
  return useMemo(() => (athlete && known ? { all: missingEntries(athlete), ask: missingToAsk(athlete) } : { all: [], ask: [] }), [athlete, known])
}
