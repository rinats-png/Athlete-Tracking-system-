import type { ServerMeta } from '@/lib/health/sync'
import { HEALTH_SYNC_KEY as STATE_KEY } from './syncState'

/**
 * Was dieses Gerät vom Server weiss, je Athlet und Zeile — kein Zeitpunkt des
 * letzten Laufs. Eine Zeile gilt als neu, wenn ihr `updated_at` ein anderes ist
 * als das gemerkte; so fehlt auch keine, die in der Lücke zwischen Lesen und
 * Merken kam, und die Uhr des Geräts spielt nicht mit. `updated_at` setzt der
 * Server bei jeder Änderung selbst (`touch_updated_at`).
 */
export interface KnownRow {
  /** `updated_at` der Zeile. */
  at: string
  /** Welche Fassung des Eintrags darin steht: dessen `updatedAt`; `''`: gelöscht. */
  mine: string
}
export interface Known {
  meta: ServerMeta | null
  rows: Record<string, KnownRow>
  /** Die Person ist gelöscht und auf dem Server geräumt (`healthPerson.ts`). Kommt sie zurück, entfällt das. */
  gone?: true
}
export type HealthRun = Record<string, Known>

/** Ein Stand von vor dieser Fassung (`{ at, local, merged }`) sagt nichts über einzelne Zeilen: er gilt als keiner. */
export function readHealthRun(): HealthRun {
  try {
    const run = JSON.parse(localStorage.getItem(STATE_KEY) ?? 'null') as { athletes?: HealthRun } | null
    return run?.athletes ?? {}
  } catch {
    return {}
  }
}

export function writeHealthRun(run: HealthRun | null): void {
  try {
    if (run == null) localStorage.removeItem(STATE_KEY)
    else localStorage.setItem(STATE_KEY, JSON.stringify({ athletes: run }))
  } catch {
    /* Ohne Speicher gilt der Stand für diese Sitzung. */
  }
}
