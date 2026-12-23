import { useEffect, useMemo, useState } from 'react'
import { continuedBy, samePerson } from '@/domain/activeWorkout'
import { localDay } from '@/domain/diary'
import { draftPain, lockingReports, looseReport, withReports } from '@/domain/pendingReport'
import { useActiveWorkout } from '@/lib/activeWorkout'
import { mine } from '@/lib/deviceAccount'
import { onPendingReportsChange, ownPendingReports } from '@/lib/pendingReports'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredTrainingBlock } from '@/lib/store/localStore'

/**
 * Die Blöcke des gewählten Athleten samt noch nicht gespeicherten Beschwerden: was
 * jede Sperre lesen muss. Dazu zählt auch der Haken der laufenden Einheit, solange
 * er gesetzt ist; er wird hier nur gelesen, nie gespeichert oder zugeordnet.
 */
export function useLockBlocks(): StoredTrainingBlock[] {
  const { trainingBlocks, activeAthleteId, athletes } = useAppData()
  const athlete = athletes.find((a) => a.id === activeAthleteId)
  const [reports, setReports] = useState(ownPendingReports)
  useEffect(() => onPendingReportsChange(() => setReports(ownPendingReports())), [])
  const active = useActiveWorkout()
  const draft = draftPain(active) && active != null && mine(active.user) && continuedBy(active, activeAthleteId, athletes)
  return useMemo(
    // Nie auf einen anderen Athleten übertragen, auch wenn der eigene gelöscht ist.
    () => {
      if (!athlete) return trainingBlocks
      const today = localDay()
      const own = reports.filter((r) => samePerson(r, athlete))
      return withReports(trainingBlocks, lockingReports(draft ? [...own, looseReport('draft', athlete, null, today)] : own, today))
    },
    [trainingBlocks, athlete, reports, draft],
  )
}
