import type { BiomechView, CalibrationRecordV1 } from '@/domain/biomech'

/**
 * Kalibrierung der Kamera (R12.7) — Ablage NUR IM ARBEITSSPEICHER.
 *
 * Übergang bis R12.9: Die dauerhafte Ablage gehört ins Schema
 * (`src/lib/store/schema.ts`, Migration, Abgleich) und damit zu R12.9. Bis
 * dahin hält dieses Modul die Datensätze, solange die App offen ist; nach dem
 * Neuladen ist die Kalibrierung weg (gewollt: kein Speicher ohne Schema,
 * kein `localStorage`, nichts verlässt das Gerät).
 *
 * Je Ansicht (seitlich, von vorn) höchstens ein Datensatz; Speichern ersetzt
 * den bisherigen derselben Ansicht. Der Datensatz enthält keine Bilder und
 * keine Punktfolgen, nur Verhältnisse, Winkel und Dauern
 * (`CalibrationRecordV1`, docs/r12/kalibrierung.md).
 *
 * R12.9 ersetzt `load`/`save`/`clear` durch die dauerhafte Ablage; die
 * Aufrufer bleiben gleich.
 */

let records: readonly CalibrationRecordV1[] = []
const listeners = new Set<() => void>()

const emit = () => listeners.forEach((fn) => fn())

export const calibrationStore = {
  /** Alle Datensätze (je Ansicht höchstens einer) bzw. der einer Ansicht. */
  load(): readonly CalibrationRecordV1[] {
    return records
  },
  loadView(view: BiomechView): CalibrationRecordV1 | null {
    return records.find((r) => r.view === view) ?? null
  },
  /** Speichert und ersetzt den Datensatz derselben Ansicht. */
  save(record: CalibrationRecordV1): void {
    records = [...records.filter((r) => r.view !== record.view), record]
    emit()
  },
  /** Löscht eine Ansicht oder alle. */
  clear(view?: BiomechView): void {
    records = view ? records.filter((r) => r.view !== view) : []
    emit()
  },
  /** Für `useSyncExternalStore`: meldet jede Änderung. */
  subscribe(fn: () => void): () => void {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  },
}
