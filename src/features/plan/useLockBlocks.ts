import { useEffect, useMemo, useState } from 'react'
import { withReports } from '@/domain/pendingReport'
import { onPendingReportsChange, ownPendingReports } from '@/lib/pendingReports'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredTrainingBlock } from '@/lib/store/localStore'

/** Die Blöcke des gewählten Athleten samt noch nicht gespeicherten Beschwerden: was jede Sperre lesen muss. */
export function useLockBlocks(): StoredTrainingBlock[] {
  const { trainingBlocks, activeAthleteId } = useAppData()
  const [reports, setReports] = useState(ownPendingReports)
  useEffect(() => onPendingReportsChange(() => setReports(ownPendingReports())), [])
  return useMemo(
    // Nie auf einen anderen Athleten übertragen, auch wenn der eigene gelöscht ist.
    () => withReports(trainingBlocks, reports.filter((r) => r.athleteId === activeAthleteId)),
    [trainingBlocks, activeAthleteId, reports],
  )
}
