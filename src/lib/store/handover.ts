import { CURRENT_SCHEMA_VERSION, newId } from '@/lib/store/localStore'
import type { StoredAthlete, StoredData } from '@/lib/store/localStore'
import { readAthlete } from '@/lib/store/readAthlete'
import type { QuarantineEntry } from '@/lib/store/schema'
import { fromFile, withoutHeld } from '@/domain/healthConsent'

/**
 * Übergabe eines einzelnen Athleten.
 *
 * DER GRUND, WARUM ES DAS GIBT: wechselt jemand den Verein oder den Trainer,
 * gehört seine Historie ihm und nicht dem Gerät, auf dem sie entstanden ist
 * (§32). Ohne diesen Weg beginnt er beim neuen Trainer bei null — und drei
 * Jahre Messungen sind verloren, obwohl die Datei danebenliegt.
 *
 * Bewusst ein EIGENES Format neben dem vollständigen Export: der
 * vollständige Export ersetzt beim Einlesen den gesamten Bestand. Genau das
 * darf eine Übergabe nicht tun — der neue Trainer hat schon Athleten, und
 * die dürfen dabei nicht verschwinden.
 */

export const HANDOVER_FORMAT = 'KYDON_ATHLETE_HANDOVER'
/** Übergabedateien aus der Zeit vor der Umbenennung bleiben einlesbar. */
const LEGACY_HANDOVER_FORMATS: readonly string[] = ['BASELINE_ATHLETE_HANDOVER']

export interface HandoverEnvelope {
  format: typeof HANDOVER_FORMAT | 'BASELINE_ATHLETE_HANDOVER'
  schemaVersion: number
  createdAt: string
  athlete: StoredAthlete
}

export function exportAthlete(store: StoredData, athleteId: string): string | null {
  const athlete = store.athletes.find((a) => a.id === athleteId)
  if (!athlete) return null
  const envelope: HandoverEnvelope = {
    format: HANDOVER_FORMAT,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    // Die Marke des abgebenden Geräts bleibt draussen: sie gehört dem
    // Trainer, nicht dem Athleten. Draussen bleibt auch, wofür unklar ist,
    // ob die Einwilligung noch gilt.
    athlete: { ...athlete, health: withoutHeld(athlete.health) },
  }
  return JSON.stringify(envelope, null, 2)
}

export type HandoverError =
  | 'invalid_json'
  | 'unknown_format'
  | 'newer_version'
  | 'no_athlete'
  | null

export interface HandoverOutcome {
  ok: boolean
  /** Der Bestand mit dem ergänzten Athleten. Null bei einem Fehler. */
  data: StoredData | null
  /** Kennung, unter der der Athlet aufgenommen wurde. */
  athleteId: string | null
  /** Wie viele Messwerte mitgekommen sind. */
  results: number
  /** Was sich nicht lesen liess, mit Rohwert — gehört in die Quarantäne, nicht in den Papierkorb. */
  quarantine: QuarantineEntry[]
  /** Übernommen, aber ohne einen unmöglichen Nebenwert. */
  repaired: QuarantineEntry[]
  error: HandoverError
}

/**
 * Nimmt einen übergebenen Athleten auf.
 *
 * Er wird ERGÄNZT, nie ersetzt: trüge die Datei zufällig dieselbe Kennung
 * wie ein vorhandener Athlet, überschriebe ein Ersetzen dessen gesamte
 * Historie. Deshalb bekommt der Aufgenommene in diesem Fall eine neue
 * Kennung — dieselbe Person zweimal zu führen ist ärgerlich, ihre Daten zu
 * verlieren ist nicht wiedergutzumachen (§89).
 */
export function importAthlete(json: string, store: StoredData): HandoverOutcome {
  const fail = (error: HandoverError): HandoverOutcome => ({
    ok: false,
    data: null,
    athleteId: null,
    results: 0,
    quarantine: [],
    repaired: [],
    error,
  })

  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return fail('invalid_json')
  }

  const envelope = parsed as Partial<HandoverEnvelope>
  if (
    !envelope ||
    (envelope.format !== HANDOVER_FORMAT && !LEGACY_HANDOVER_FORMATS.includes(envelope.format ?? ''))
  )
    return fail('unknown_format')
  if (typeof envelope.schemaVersion !== 'number') return fail('unknown_format')
  if (envelope.schemaVersion > CURRENT_SCHEMA_VERSION) return fail('newer_version')
  if (!envelope.athlete || typeof envelope.athlete !== 'object') return fail('no_athlete')

  // Derselbe Weg wie der eigene Bestand: ältere Fassungen anheben, alles prüfen.
  // Ungeprüft übernommen fehlten einer alten Datei ganze Bereiche.
  const { athlete: incoming, quarantine, repaired } = readAthlete(envelope.athlete, envelope.schemaVersion, false)
  if (!incoming) return fail('no_athlete')
  // Auch eine gelöschte Kennung ist vergeben: unter ihr löschte der Abgleich
  // den Aufgenommenen gleich wieder.
  const taken = new Set([...store.athletes.map((a) => a.id), ...store.deletions.filter((m) => m.area === 'person').map((m) => m.id)])
  const athlete: StoredAthlete = {
    ...incoming,
    id: taken.has(incoming.id) ? newId() : incoming.id,
    // Ein übergebener Athlet ist nicht archiviert — sonst käme er an und
    // wäre unsichtbar.
    archived: false,
    // Die Datei kann älter sein als ein Widerruf: gefragt wird, bevor etwas gilt.
    health: fromFile(incoming.health),
  }

  // Unter der Kennung, die der Aufgenommene hier trägt: «athlete-1» aus der
  // Datei ist nicht die eigene «athlete-1».
  const here = (e: QuarantineEntry): QuarantineEntry =>
    e.id === incoming.id || e.id.startsWith(`${incoming.id}/`) ? { ...e, id: athlete.id + e.id.slice(incoming.id.length) } : e

  return {
    ok: true,
    data: { ...store, athletes: [...store.athletes, athlete] },
    athleteId: athlete.id,
    results: athlete.results?.length ?? 0,
    quarantine: quarantine.map(here),
    repaired: repaired.map(here),
    error: null,
  }
}
