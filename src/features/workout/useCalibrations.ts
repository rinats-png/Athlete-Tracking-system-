import { useMemo } from 'react'
import { useAppData } from '@/lib/store/AppDataProvider'
import { latestCalibration } from '@/domain/motionRecord'
import type { BiomechView, CalibrationRecordV1 } from '@/domain/biomech'
import { currentReferences, type ReferenceRepsV1 } from '@/domain/referenceRecord'

/**
 * Kalibrierungen des aktiven Athleten (R12.7) aus der dauerhaften Ablage
 * (R12.9, Schema 49: `athletes[].calibrations`, je Ansicht die jüngsten drei,
 * `keepCalibrations`). Ersetzt die Übergangsablage im Arbeitsspeicher.
 *
 * Der Datensatz enthält keine Bilder und keine Punktfolgen, nur Verhältnisse,
 * Winkel und Dauern. Er liegt im Athletendokument und geht damit mit dem
 * abschaltbaren Kontoabgleich (docs/r12/bewegungsdaten.md).
 */
const VIEWS: readonly BiomechView[] = ['side', 'front', 'oblique']

export function useCalibrations() {
  const { calibrations, saveCalibration, deleteCalibration, referenceReps, saveReferenceReps, deleteReferenceReps } = useAppData()
  // Je Ansicht die jüngste; ältere bleiben für eine spätere Neukalibrierung im Bestand.
  // Nur die aktuelle Fassung (R12.19f, `CALIBRATION_ALGO`); veraltete bleiben im Bestand.
  const latest = useMemo(() => VIEWS.flatMap((v) => latestCalibration(calibrations, v) ?? []), [calibrations])
  const references = useMemo(() => currentReferences(referenceReps), [referenceReps])
  return {
    latest,
    save: (record: CalibrationRecordV1) => saveCalibration(record),
    /** Löscht alle Kalibrierungen dieser Ansicht, auch die älteren. */
    clear: (view: BiomechView) => {
      for (const c of calibrations) if (c.view === view) deleteCalibration(c.id)
    },
    /**
     * Eigene Referenzwiederholungen (R12.19c): je Übung, Ansicht und Modell
     * die jüngste, nur der aktuellen Fassung (`REFERENCE_ALGO`). «Zurücksetzen» löscht genau eine.
     */
    references,
    saveReference: (record: ReferenceRepsV1) => saveReferenceReps(record),
    resetReference: (id: string) => deleteReferenceReps(id),
  }
}
