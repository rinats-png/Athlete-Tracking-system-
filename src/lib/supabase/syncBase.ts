import { CURRENT_SCHEMA_VERSION } from '@/lib/store/schema'
import type { Conflict, Shared } from '@/domain/syncMerge'
import type { SeriesBase } from '@/domain/syncSeries'
import { readSensitiveMode } from '@/lib/sensitiveConsent'
import { BASE_KEY } from './syncState'

/**
 * Der letzte gemeinsame Stand von Gerät und Server (`kydon.sync.base.v1`).
 *
 * Je Datensatz ein Fingerabdruck, dazu die Revision, auf der er steht, und bis
 * zu welcher Revision dieses Gerät gelesen hat. Was vom gemeinsamen Stand
 * abweicht, ist noch zu übertragen: die Warteschlange ist nichts Eigenes, das
 * verloren gehen könnte, sondern dieser Unterschied.
 *
 * Alles in EINEM Schreibvorgang: gelesen bis N, und was dabei gelernt wurde,
 * gehören zusammen. Die offenen Entscheidungen liegen aus demselben Grund hier.
 */

export interface DocumentBase {
  revision: number
  /** Fingerabdruck des eigenen Dokuments nach dem letzten Vergleich. */
  mine: string
  items: Record<string, Shared>
  /** Löschen trotz fremder Änderungen bestätigt: alle Änderungen bis zu dieser Revision sind gesehen. */
  confirmed?: number
  /** Ob die Fingerabdrücke dieses Athleten (auch seiner Zeitreihen) gesundheitsnahe Angaben enthalten. */
  sensitive?: boolean
}

export interface SyncBase {
  /** Zu welchem Bestand (owner_id) dieser Stand gehört. */
  pool: string
  /** Mit welcher Bestandsfassung gelesen wurde: eine neuere liest einmal alles neu. */
  schema: number
  /** Bis zu dieser Revision sind alle Zeitreihen gelesen; `null` = noch nie vollständig. */
  cursor: number | null
  documents: Record<string, DocumentBase>
  series: Record<string, SeriesBase>
  conflicts: Conflict[]
}

export const emptyBase = (pool: string): SyncBase => ({ pool, schema: CURRENT_SCHEMA_VERSION, cursor: null, documents: {}, series: {}, conflicts: [] })

export function readSyncBase(): SyncBase | null {
  try {
    const raw = localStorage.getItem(BASE_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<SyncBase>
    if (typeof v.pool !== 'string' || typeof v.documents !== 'object' || typeof v.series !== 'object' || !v.documents || !v.series) return null
    return {
      pool: v.pool,
      schema: typeof v.schema === 'number' ? v.schema : 0,
      cursor: typeof v.cursor === 'number' ? v.cursor : null,
      // Ältere Stände sagen es nicht: dann gilt, wie dieses Gerät zuletzt abgeglichen hat.
      documents: Object.fromEntries(Object.entries(v.documents).map(([id, d]) => [id, { ...d, sensitive: d.sensitive ?? readSensitiveMode() === 'with' }])),
      series: v.series,
      conflicts: Array.isArray(v.conflicts) ? v.conflicts : [],
    }
  } catch {
    return null
  }
}

/** Gibt zurück, ob gespeichert wurde. Ohne gespeicherten Stand darf nicht geschrieben werden. */
export function writeSyncBase(base: SyncBase): boolean {
  try {
    localStorage.setItem(BASE_KEY, JSON.stringify(base))
    return true
  } catch {
    return false
  }
}
