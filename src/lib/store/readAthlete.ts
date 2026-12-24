import { CURRENT_SCHEMA_VERSION, parseAthlete, parseStoredData, type QuarantineEntry } from './schema'
import type { StoredAthlete } from './localStore'

/**
 * Einen einzelnen Athleten lesen, der nicht aus dem eigenen Bestand kommt:
 * Serverdokument oder Übergabedatei. Ältere Fassungen laufen durch dieselben
 * Migrationen wie der Bestand; Unlesbares kommt mit Rohwert zurück, statt den
 * ganzen Athleten zu kosten oder still zu verschwinden.
 *
 * Ohne unmöglichen Nebenwert Übernommenes steht in `repaired`. Mit
 * `keep` (Serverdokument) wird es gleich festgehalten, weil dort niemand
 * nachfragt; die Übergabe meldet es selbst, unter der neuen Kennung.
 */
export function readAthlete(raw: unknown, version: number, keep = true): { athlete: StoredAthlete | null; quarantine: QuarantineEntry[]; repaired: QuarantineEntry[] } {
  const none = { athlete: null, quarantine: [], repaired: [] }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || typeof (raw as { id?: unknown }).id !== 'string') return none
  if (version > CURRENT_SCHEMA_VERSION) return none
  if (version === CURRENT_SCHEMA_VERSION) {
    const athlete = parseAthlete(raw)
    if (athlete) return { athlete, quarantine: [], repaired: [] }
  }
  // Vor Fassung 5 gab es keine Athletenliste; solche Einzelstände hat nie jemand geschrieben.
  const parsed = parseStoredData({ version: Math.max(version, 5), athletes: [raw], activeAthleteId: (raw as { id: string }).id })
  const { quarantine, repaired } = parsed.report
  if (keep && quarantine.length === 0 && repaired.length > 0) void import('./quarantine').then((m) => m.keepRepaired(repaired))
  return { athlete: parsed.data?.athletes[0] ?? null, quarantine, repaired }
}
