import { CURRENT_SCHEMA_VERSION, parseAthlete, parseStoredData, type QuarantineEntry } from './schema'
import type { StoredAthlete } from './localStore'

/**
 * Einen einzelnen Athleten lesen, der nicht aus dem eigenen Bestand kommt:
 * Serverdokument oder Übergabedatei. Ältere Fassungen laufen durch dieselben
 * Migrationen wie der Bestand; Unlesbares kommt mit Rohwert zurück, statt den
 * ganzen Athleten zu kosten oder still zu verschwinden.
 */
export function readAthlete(raw: unknown, version: number): { athlete: StoredAthlete | null; quarantine: QuarantineEntry[] } {
  const none = { athlete: null, quarantine: [] }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || typeof (raw as { id?: unknown }).id !== 'string') return none
  if (version > CURRENT_SCHEMA_VERSION) return none
  if (version === CURRENT_SCHEMA_VERSION) {
    const athlete = parseAthlete(raw)
    if (athlete) return { athlete, quarantine: [] }
  }
  // Vor Fassung 5 gab es keine Athletenliste; solche Einzelstände hat nie jemand geschrieben.
  const parsed = parseStoredData({ version: Math.max(version, 5), athletes: [raw], activeAthleteId: (raw as { id: string }).id })
  return { athlete: parsed.data?.athletes[0] ?? null, quarantine: parsed.report.quarantine }
}
