import type { OlderEntry } from '@/lib/store/localStore'
import { CURRENT_SCHEMA_VERSION } from '@/lib/store/schema'
import type { Conflict, Shared } from '@/domain/syncMerge'
import type { SeriesBase } from '@/domain/syncSeries'
import type { Settling } from '@/domain/heldEntries'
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
  /** Dasselbe für die verschlüsselten Einträge, die dieses Gerät nicht kannte (`healthKnown.ts`). */
  confirmedHealth?: string
  /** Dasselbe für Eingaben älterer Apps, die der Server aufgehoben hat (`heldEntries.ts`). */
  confirmedHeld?: string[]
  /** Ob die Fingerabdrücke dieses Athleten (auch seiner Zeitreihen) gesundheitsnahe Angaben enthalten. */
  sensitive?: boolean
  /** Dort war der Athlet gelöscht, und hier blieb er stehen (Frage oder Sicherung). Seine Zeilen sind seither nicht eingearbeitet, der Lesestand ging aber weiter. */
  skipped?: true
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
  /**
   * Was unterwegs ist: je Athlet das Gesendete, dessen Antwort noch aussteht, als
   * Fingerabdruck. Steht beim nächsten Lesen eine neuere Fassung dort, sagt der
   * Vergleich damit, was davon angekommen ist (`learned` in `syncMerge.ts`).
   */
  sent: Record<string, Sent>
  /** Aufgehobene Eingaben, über die hier entschieden ist und deren Vermerk noch zu löschen ist. */
  settling: Settling
  /** Aufgehobenes, nach dem hier noch nicht gefragt ist, weil zu demselben Eintrag schon etwas offen steht: für den Export. */
  waiting: OlderEntry[]
  /** Im Team gelöschte Personen, die nur der Inhaber endgültig löschen kann: Kennung → Name. */
  ownerOnly: Record<string, string>
}
/** Dokument («Bereich/Kennung») und Zeilen eines Athleten. */
export interface Sent {
  document?: Record<string, Shared>
  series?: Record<string, Shared>
}

export const emptyBase = (pool: string): SyncBase => ({ pool, schema: CURRENT_SCHEMA_VERSION, cursor: null, documents: {}, series: {}, conflicts: [], sent: {}, settling: {}, waiting: [], ownerOnly: {} })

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
      sent: v.sent && typeof v.sent === 'object' ? v.sent : {},
      settling: v.settling && typeof v.settling === 'object' ? v.settling : {},
      waiting: Array.isArray(v.waiting) ? v.waiting : [],
      ownerOnly: v.ownerOnly && typeof v.ownerOnly === 'object' ? v.ownerOnly : {},
    }
  } catch {
    return null
  }
}

/** Aufgehobene Eingaben älterer Apps, über die hier noch niemand entschieden hat: für den Export. */
export function olderEntries(): OlderEntry[] {
  const base = readSyncBase()
  return [...(base?.conflicts ?? []).flatMap((c) => (c.held && c.area !== 'person' ? [{ athleteId: c.athleteId, area: c.area, id: c.id, entry: c.theirs }] : [])), ...(base?.waiting ?? [])]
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
