import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { athleteNames } from '@/domain/athleteName'
import type { StoredAthlete } from '@/lib/store/localStore'
import { useAppData } from '@/lib/store/AppDataProvider'

/**
 * Je Bestand einmal rechnen: der Haken steht auch in jeder Zeile einer Liste,
 * sonst wüchse die Arbeit mit dem Quadrat der Personenzahl.
 */
const CACHE = new WeakMap<StoredAthlete[], Map<string, Map<string, string>>>()

function namesFor(athletes: StoredAthlete[], unnamed: string): Map<string, string> {
  let byLabel = CACHE.get(athletes)
  if (!byLabel) CACHE.set(athletes, (byLabel = new Map()))
  let names = byLabel.get(unnamed)
  if (!names) byLabel.set(unnamed, (names = athleteNames(athletes, unnamed)))
  return names
}

/** Der Anzeigename zu einer Personen-ID — auf jedem Trainerbildschirm derselbe. */
export function useAthleteNames(): (id: string) => string {
  const { athletes, gone } = useAppData()
  const { t } = useTranslation()
  const unnamed = t('coach.unnamed')
  const names = useMemo(() => namesFor(athletes, unnamed), [athletes, unnamed])
  // Auch wer inzwischen verschwunden ist, hat an einer offenen Eingabe noch seinen Namen.
  return useCallback((id) => names.get(id) || gone.people.find((p) => p.id === id)?.name.trim() || unnamed, [names, gone.people, unnamed])
}
