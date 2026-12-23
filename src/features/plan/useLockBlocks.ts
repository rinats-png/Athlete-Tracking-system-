import { useEffect, useMemo, useState } from 'react'
import { withReports } from '@/domain/pendingReport'
import { onPendingReportsChange, readPendingReports } from '@/lib/pendingReports'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredTrainingBlock } from '@/lib/store/localStore'

/** Die Blöcke des gewählten Athleten samt noch nicht gespeicherten Beschwerden: was jede Sperre lesen muss. */
export function useLockBlocks(): StoredTrainingBlock[] {
  const { trainingBlocks, athletes, activeAthleteId } = useAppData()
  const [reports, setReports] = useState(readPendingReports)
  useEffect(() => onPendingReportsChange(() => setReports(readPendingReports())), [])
  return useMemo(
    // Eine Kennung, die es nicht mehr gibt (Abgleich), zählt zum gewählten Athleten.
    () => withReports(trainingBlocks, reports.filter((r) => r.athleteId === activeAthleteId || !athletes.some((a) => a.id === r.athleteId))),
    [trainingBlocks, athletes, activeAthleteId, reports],
  )
}
