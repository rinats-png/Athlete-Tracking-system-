import { QUARANTINE_KEY, foreignHere } from '@/lib/supabase/syncState'
import { QUARANTINE_MAX_CHARS, repairKey, writeHeld } from './reviveQuarantine'
import { CURRENT_SCHEMA_VERSION, type QuarantineEntry } from './schema'

export interface StoredQuarantineEntry extends QuarantineEntry {
  /** Wann der Eintrag abgewiesen wurde. */
  savedAt: string
  /** Die Schemafassung, an der er gescheitert ist. */
  schemaVersion: number
  /** Geprüft und erledigt: ausgebessert, zurückgeholt oder schon wieder da (`reviveQuarantine.ts`). */
  settledAt?: string
  /** Steht ohne die unmögliche Angabe im Bestand; die Meldung bleibt, bis sie bestätigt ist. */
  repaired?: boolean
  /** Meldung bestätigt. */
  seenAt?: string
}

/**
 * Abgewiesene Rohdaten auf dem Gerät aufheben.
 *
 * Ohne das wäre ein abgewiesener Eintrag beim nächsten Speichern endgültig
 * weg — und abgewiesen wird nicht nur Kaputtes, sondern auch, was an einem
 * Fehler im Schema scheitert. Die Quarantäne hält es fest, bis es nach einer
 * Korrektur wieder eingelesen oder vom Nutzer als Datei gesichert wird.
 *
 * Doppelte (gleiche Art, Kennung und Rohwert) werden nicht erneut abgelegt:
 * solange nichts gespeichert wurde, scheitert derselbe Eintrag bei jedem
 * Start. Passt die Quarantäne nicht mehr in den Speicher, bleibt sie, wie sie
 * war — lieber die älteren Einträge behalten als alle verlieren.
 *
 * SIE GEHÖRT ZUM BESTAND auf diesem Gerät. Geht er, geht sie; macht er dem eines
 * anderen Kontos Platz, wartet sie auf ihres (`handOverKey`). Ausgegeben wird sie
 * nur dem, dem der Bestand gehört: in den Rohwerten steht auch, was auf den
 * Bildschirmen verborgen ist.
 */
export function keepInQuarantine(entries: QuarantineEntry[], now = new Date()): number {
  const existing = readQuarantine()
  const seen = new Set(existing.map((e) => `${e.kind}|${e.id}|${JSON.stringify(e.raw)}`))
  const added: StoredQuarantineEntry[] = []
  for (const entry of entries) {
    const key = `${entry.kind}|${entry.id}|${JSON.stringify(entry.raw)}`
    if (seen.has(key)) continue
    seen.add(key)
    added.push({ ...entry, savedAt: now.toISOString(), schemaVersion: CURRENT_SCHEMA_VERSION })
  }
  if (added.length === 0) return 0
  const text = JSON.stringify([...existing, ...added])
  if (text.length > QUARANTINE_MAX_CHARS) return 0
  try {
    localStorage.setItem(QUARANTINE_KEY, text)
    return added.length
  } catch {
    return 0
  }
}

/**
 * Ausgebessertes aus Import, Athletendatei, Zweitschrift und Serverdokument
 * festhalten: Rohwert und Meldung wie beim eigenen Bestand
 * (`reviveFromQuarantine`). Die Meldung steht spätestens beim nächsten Start.
 */
export function keepRepaired(entries: QuarantineEntry[], now = new Date()): void {
  const existing = readQuarantine()
  const seen = new Set(existing.map(repairKey))
  const at = now.toISOString()
  const added: StoredQuarantineEntry[] = []
  for (const entry of entries) {
    const key = repairKey(entry)
    if (seen.has(key)) continue
    seen.add(key)
    added.push({ ...entry, savedAt: at, schemaVersion: CURRENT_SCHEMA_VERSION, settledAt: at, repaired: true })
  }
  if (added.length > 0) writeHeld(existing, added)
}

export function readQuarantine(): StoredQuarantineEntry[] {
  try {
    const raw = localStorage.getItem(QUARANTINE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as StoredQuarantineEntry[]) : []
  } catch {
    return []
  }
}

/** Die Meldung über ausgebesserte Einträge ist gelesen. Die Rohwerte bleiben liegen. */
export function confirmRepaired(now = new Date()): void {
  try {
    const at = now.toISOString()
    localStorage.setItem(QUARANTINE_KEY, JSON.stringify(readQuarantine().map((e) => (e.repaired && !e.seenAt ? { ...e, seenAt: at } : e))))
  } catch {
    /* Dann steht die Meldung beim nächsten Start noch einmal da. */
  }
}

/** Die Quarantäne als Datei, lesbar ohne die App. */
export function exportQuarantine(appVersion = __APP_VERSION__): string {
  return JSON.stringify(
    {
      format: 'KYDON_QUARANTINE',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      appVersion,
      createdAt: new Date().toISOString(),
      entries: foreignHere() ? [] : readQuarantine(),
    },
    null,
    2,
  )
}
