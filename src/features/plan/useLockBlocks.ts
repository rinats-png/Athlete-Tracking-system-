import { useEffect, useMemo, useState } from 'react'
import { samePerson } from '@/domain/activeWorkout'
import { localDay } from '@/domain/diary'
import { lockingReports, withReports } from '@/domain/pendingReport'
import { onPendingReportsChange, ownPendingReports } from '@/lib/pendingReports'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredTrainingBlock } from '@/lib/store/localStore'

/**
 * Die Blöcke des gewählten Athleten samt noch nicht gespeicherten Beschwerden: was
 * jede Sperre lesen muss. Der noch nicht gespeicherte Haken des Players liegt
 * unter denselben Meldungen (`painTick.ts`); der Zwischenstand einer Uhr oder
 * Einheit wird dafür nicht gelesen.
 */
export function useLockBlocks(): StoredTrainingBlock[] {
  const { trainingBlocks, activeAthleteId, athletes } = useAppData()
  const athlete = athletes.find((a) => a.id === activeAthleteId)
  const [reports, setReports] = useState(ownPendingReports)
  useEffect(() => onPendingReportsChange(() => setReports(ownPendingReports())), [])
  return useMemo(
    // Nie auf einen anderen Athleten übertragen, auch wenn der eigene gelöscht ist.
    () => {
      if (!athlete) return trainingBlocks
      const today = localDay()
      const own = reports.filter((r) => samePerson(r, athlete))
      return withReports(trainingBlocks, lockingReports(own, today))
    },
    [trainingBlocks, athlete, reports],
  )
}
