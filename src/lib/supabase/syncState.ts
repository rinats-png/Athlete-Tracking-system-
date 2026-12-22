/**
 * Abgleichsstand auf dem Gerät (`kydon.sync.v1`). Ohne Netz und ohne
 * Supabase-Client, damit der Bestand ihn im Startpaket nutzen kann.
 */

const STATE_KEY = 'kydon.sync.v1'

export interface SyncState {
  /** Zeitstempel des Servers je Athlet (Dokument), wie zuletzt gesehen. */
  seen: Record<string, string>
  lastSyncedAt: string | null
  /** Bis wann Zeitreihen-Zeilen zuletzt geholt UND geschrieben wurden (Serverzeit). */
  seriesSyncedAt: string | null
  /**
   * Gerätezeit, zu der der zuletzt vollständig geschriebene Bestand gelesen
   * wurde. Was danach geändert wurde, geht beim nächsten Lauf hoch. Die
   * Serverzeit taugt dafür nicht: ein Eintrag von WÄHREND des Laufs ist älter
   * als die Zeilen, die der Lauf selbst schreibt.
   */
  seriesPushedAt: string | null
  /**
   * Schemaversion, mit der die Zeitreihen zuletzt abgeglichen wurden. Eine
   * ältere Fassung legt Zeilen, die sie nicht versteht (ab 50: leeres
   * Satzgewicht, über 100 Wiederholungen), beim Laden in die Quarantäne —
   * und holt sie nie wieder. Deshalb holt die neue Fassung einmal alles.
   */
  seriesSchema: number | null
  /** Athleten, deren Serverstand fremd ist. Solange gesetzt: Dokument nicht schreiben. */
  conflicts: string[]
  /** Gegen welchen Bestand zuletzt abgeglichen wurde (owner_id). null = noch nie. */
  pool: string | null
  /**
   * Lokal gelöschte Athleten, deren Grabstein noch nicht auf dem Server steht
   * (Kennung → Zeitpunkt). Bis dahin darf der Abgleich sie nicht zurückholen.
   */
  deleted: Record<string, string>
  /**
   * Lokal gelöschte Zeitreihen-Einträge, deren Grabstein noch nicht auf dem
   * Server steht. Ausdrücklich vorgemerkt, nie aus «fehlt lokal» abgeleitet:
   * ein zurückgespielter älterer Bestand darf nichts löschen.
   */
  deletedEntries: Record<string, DeletedEntry>
}

export interface DeletedEntry {
  athlete_id: string
  kind: 'diary' | 'workout' | 'decision' | 'meal'
  entry_id: string
  /** Zeitpunkt der Löschung. */
  at: string
}

export const entryKey = (e: { athlete_id: string; kind: string; entry_id: string }): string => `${e.athlete_id}/${e.kind}/${e.entry_id}`

export const EMPTY: SyncState = { seen: {}, lastSyncedAt: null, seriesSyncedAt: null, seriesPushedAt: null, seriesSchema: null, conflicts: [], pool: null, deleted: {}, deletedEntries: {} }

export function readSyncState(): SyncState {
  try {
    const raw = localStorage.getItem(STATE_KEY)
    if (!raw) return EMPTY
    const parsed = JSON.parse(raw) as Partial<SyncState>
    return {
      seen: typeof parsed.seen === 'object' && parsed.seen ? (parsed.seen as Record<string, string>) : {},
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
      seriesSyncedAt: typeof parsed.seriesSyncedAt === 'string' ? parsed.seriesSyncedAt : null,
      seriesPushedAt: typeof parsed.seriesPushedAt === 'string' ? parsed.seriesPushedAt : null,
      seriesSchema: typeof parsed.seriesSchema === 'number' ? parsed.seriesSchema : null,
      conflicts: Array.isArray(parsed.conflicts) ? parsed.conflicts.filter((c) => typeof c === 'string') : [],
      pool: typeof parsed.pool === 'string' ? parsed.pool : null,
      deleted:
        typeof parsed.deleted === 'object' && parsed.deleted
          ? Object.fromEntries(Object.entries(parsed.deleted).filter(([, v]) => typeof v === 'string'))
          : {},
      deletedEntries: typeof parsed.deletedEntries === 'object' && parsed.deletedEntries ? (parsed.deletedEntries as Record<string, DeletedEntry>) : {},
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

/**
 * Einen lokal gelöschten Athleten für den nächsten Abgleich vormerken. Ohne
 * diese Marke hielte der Abgleich das Serverdokument für «auf diesem Gerät
 * noch nicht vorhanden» und holte den Athleten zurück.
 */
export function markAthleteDeleted(athleteId: string, at = new Date().toISOString()): void {
  const state = readSyncState()
  if (state.pool == null && Object.keys(state.seen).length === 0) return // nie abgeglichen: nichts auf dem Server
  writeSyncState({ ...state, deleted: { ...state.deleted, [athleteId]: at } })
}

/** Gelöschte Zeitreihen-Einträge für den nächsten Abgleich vormerken. */
export function markEntriesDeleted(entries: Omit<DeletedEntry, 'at'>[], at = new Date().toISOString()): void {
  if (entries.length === 0) return
  const state = readSyncState()
  // Nie abgeglichen: nichts auf dem Server. Der Besitzer steht schon, während der erste Abgleich läuft.
  if (state.pool == null && Object.keys(state.seen).length === 0 && readSyncOwner() == null) return
  const deletedEntries = { ...state.deletedEntries }
  for (const e of entries) deletedEntries[entryKey(e)] = { ...e, at }
  writeSyncState({ ...state, deletedEntries })
}

/**
 * Zu welchem Konto der Bestand auf diesem Gerät gehört.
 *
 * Der Abgleich läuft von selbst. Meldet sich auf demselben Gerät ein anderes
 * Konto an, ohne den Bestand vorher zu räumen, darf der fremde Bestand nicht
 * in dieses Konto wandern. Die Marke überlebt das Abmelden (der Bestand bleibt
 * ja liegen) und geht erst mit dem Räumen des Geräts (`wipeDevice`).
 */
const OWNER_KEY = 'kydon.sync.user'

export function readSyncOwner(): string | null {
  try {
    return localStorage.getItem(OWNER_KEY)
  } catch {
    return null
  }
}

export function writeSyncOwner(userId: string): void {
  try {
    localStorage.setItem(OWNER_KEY, userId)
  } catch {
    /* Ohne Speicher gilt die Marke für diese Sitzung. */
  }
}

export function clearSyncState(): void {
  try {
    localStorage.removeItem(STATE_KEY)
  } catch {
    /* Nichts zu räumen. */
  }
}
