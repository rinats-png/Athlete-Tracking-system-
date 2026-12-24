/** Der Stand des Dokumentenabgleichs auf diesem Gerät. Eigene Datei, damit ihn auch lesen kann, wer den Abgleich selbst nicht braucht. */

const STATE_KEY = 'kydon.sync.v1'

export interface SyncState {
  /** Zeitstempel des Servers je Athlet (Dokument), wie zuletzt gesehen. */
  seen: Record<string, string>
  lastSyncedAt: string | null
  /** Bis wann Zeitreihen-Zeilen zuletzt geholt UND geschrieben wurden (Serverzeit). */
  seriesSyncedAt: string | null
  /** Athleten, deren Serverstand fremd ist. Solange gesetzt: Dokument nicht schreiben. */
  conflicts: string[]
  /** Hier vorhanden, auf dem Server inzwischen gelöscht. Geht nicht von selbst wieder hinauf. */
  gone: string[]
  /** Gegen welchen Bestand zuletzt abgeglichen wurde (owner_id). null = noch nie. */
  pool: string | null
}

export const EMPTY: SyncState = { seen: {}, lastSyncedAt: null, seriesSyncedAt: null, conflicts: [], gone: [], pool: null }

export function readSyncState(): SyncState {
  try {
    const raw = localStorage.getItem(STATE_KEY)
    if (!raw) return EMPTY
    const parsed = JSON.parse(raw) as Partial<SyncState>
    return {
      seen: typeof parsed.seen === 'object' && parsed.seen ? (parsed.seen as Record<string, string>) : {},
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
      seriesSyncedAt: typeof parsed.seriesSyncedAt === 'string' ? parsed.seriesSyncedAt : null,
      conflicts: Array.isArray(parsed.conflicts) ? parsed.conflicts.filter((c) => typeof c === 'string') : [],
      gone: Array.isArray(parsed.gone) ? parsed.gone.filter((c) => typeof c === 'string') : [],
      pool: typeof parsed.pool === 'string' ? parsed.pool : null,
    }
  } catch {
    return EMPTY
  }
}

export function writeSyncState(state: SyncState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state))
  } catch {
    /* Ohne Speicher gilt der Stand für diese Sitzung. */
  }
}

export function clearSyncState(): void {
  try {
    localStorage.removeItem(STATE_KEY)
  } catch {
    /* Nichts zu räumen. */
  }
}
