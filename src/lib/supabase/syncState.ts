/**
 * Abgleichsstand auf dem Gerät (`kydon.sync.v1`). Ohne Netz und ohne
 * Supabase-Client, damit der Bestand ihn im Startpaket nutzen kann.
 */

import { SERIES_KINDS, seriesEntryKey, type RemovedSeriesEntry } from './series'

const STATE_KEY = 'kydon.sync.v1'

export type SeriesDeletion = RemovedSeriesEntry & { at: string }

export interface SyncState {
  /** Zeitstempel des Servers je Athlet (Dokument), wie zuletzt gesehen. */
  seen: Record<string, string>
  lastSyncedAt: string | null
  /** Jüngste tatsächlich gelesene Reihenfassung (Serverzeit). */
  seriesSyncedAt: string | null
  /** Beginn des letzten abgeschlossenen Schreibdurchlaufs (Gerätezeit). */
  seriesPushStartedAt: string | null
  seriesDeleted: Record<string, SeriesDeletion>
  /** Athleten, deren Serverstand fremd ist. Solange gesetzt: Dokument nicht schreiben. */
  conflicts: string[]
  /** Gegen welchen Bestand zuletzt abgeglichen wurde (owner_id). null = noch nie. */
  pool: string | null
  /**
   * Lokal gelöschte Athleten, deren Grabstein noch nicht auf dem Server steht
   * (Kennung → Zeitpunkt). Bis dahin darf der Abgleich sie nicht zurückholen.
   */
  deleted: Record<string, string>
}

export const EMPTY: SyncState = {
  seen: {}, lastSyncedAt: null, seriesSyncedAt: null, seriesPushStartedAt: null, seriesDeleted: {}, conflicts: [], pool: null, deleted: {},
}

export function readSyncState(): SyncState {
  try {
    const raw = localStorage.getItem(STATE_KEY)
    if (!raw) return EMPTY
    const parsed = JSON.parse(raw) as Partial<SyncState>
    const seriesPushStartedAt = typeof parsed.seriesPushStartedAt === 'string' ? parsed.seriesPushStartedAt : null
    return {
      seen: typeof parsed.seen === 'object' && parsed.seen ? (parsed.seen as Record<string, string>) : {},
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
      // Alte Stände konnten über eine nie gelesene Serverzeile springen.
      // Beim ersten Lauf mit dem neuen Vertrag wird einmal vollständig gelesen.
      seriesSyncedAt: seriesPushStartedAt && typeof parsed.seriesSyncedAt === 'string' ? parsed.seriesSyncedAt : null,
      seriesPushStartedAt,
      seriesDeleted: Object.fromEntries(Object.values(parsed.seriesDeleted ?? {})
        .filter((entry) => entry && typeof entry.athlete_id === 'string' && typeof entry.entry_id === 'string'
          && typeof entry.day === 'string' && typeof entry.at === 'string' && SERIES_KINDS.includes(entry.kind))
        .map((entry) => [seriesEntryKey(entry), entry])),
      conflicts: Array.isArray(parsed.conflicts) ? parsed.conflicts.filter((c) => typeof c === 'string') : [],
      pool: typeof parsed.pool === 'string' ? parsed.pool : null,
      deleted:
        typeof parsed.deleted === 'object' && parsed.deleted
          ? Object.fromEntries(Object.entries(parsed.deleted).filter(([, v]) => typeof v === 'string'))
          : {},
    }
  } catch {
    return EMPTY
  }
}

export function writeSyncState(state: SyncState): boolean {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

/**
 * Einen lokal gelöschten Athleten für den nächsten Abgleich vormerken. Ohne
 * diese Marke hielte der Abgleich das Serverdokument für «auf diesem Gerät
 * noch nicht vorhanden» und holte den Athleten zurück.
 */
export function markAthleteDeleted(athleteId: string, at = new Date().toISOString()): boolean {
  const state = readSyncState()
  if (state.pool == null && Object.keys(state.seen).length === 0) return true // nie abgeglichen: nichts auf dem Server
  return writeSyncState({ ...state, deleted: { ...state.deleted, [athleteId]: at } })
}

export function markSeriesDeleted(entries: RemovedSeriesEntry[], at = new Date().toISOString()): boolean {
  if (entries.length === 0) return true
  const state = readSyncState()
  if (state.pool == null && Object.keys(state.seen).length === 0) return true
  const seriesDeleted = { ...state.seriesDeleted }
  for (const entry of entries) seriesDeleted[seriesEntryKey(entry)] = { ...entry, at }
  return writeSyncState({ ...state, seriesDeleted })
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

export function writeSyncOwner(userId: string): boolean {
  try {
    localStorage.setItem(OWNER_KEY, userId)
    return true
  } catch {
    return false
  }
}

export function clearSyncState(): void {
  try {
    localStorage.removeItem(STATE_KEY)
  } catch {
    /* Nichts zu räumen. */
  }
}
