import { exportData, type StoredAthlete } from './localStore'
import { STORAGE_PREFIX } from './migrateStorage'
import { emptyData, parseAthlete } from './schema'

/**
 * Was eine Wahl in der Rückfrage des Abgleichs ersetzt, liegt vorher hier: der
 * Serverstand beim Hochladen, der Stand dieses Geräts beim Holen. Unter dem
 * gemeinsamen Präfix, damit «Alle Daten löschen» die Kopien mitnimmt.
 */
const KEY = `${STORAGE_PREFIX}sync.replaced.v1`
/** Mehr Kopien sammelt kein Mensch an; der Speicher gehört zuerst den Messwerten. */
const LIMIT = 10

export interface ReplacedCopy {
  /** Das angemeldete Konto. */
  owner: string
  /** Aus welchem Bestand: das eigene Konto oder ein Team. */
  pool: string
  at: string
  side: 'server' | 'local'
  athlete: unknown
}

export function readReplaced(): ReplacedCopy[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown
    return Array.isArray(value) ? (value as ReplacedCopy[]) : []
  } catch {
    return []
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** `false`: Die Kopie liegt nicht. Dann darf nichts ersetzt werden. */
export function keepReplaced(copy: Omit<ReplacedCopy, 'at'>): boolean {
  const list = readReplaced()
  if (list.some((c) => c.owner === copy.owner && c.pool === copy.pool && c.side === copy.side && same(c.athlete, copy.athlete))) return true
  try {
    localStorage.setItem(KEY, JSON.stringify([...list, { ...copy, at: new Date().toISOString() }].slice(-LIMIT)))
    return true
  } catch {
    return false
  }
}

/** Liegt genau dieser Stand des Geräts gesichert? Nur dann darf der vom Server ihn ersetzen. */
export const isKept = (athlete: StoredAthlete): boolean => readReplaced().some((c) => c.side === 'local' && same(c.athlete, athlete))

/** Kontowechsel, Teamaustritt, neuer Bestand: Was nicht bleiben darf, geht. */
export function dropReplaced(keep: (c: ReplacedCopy) => boolean = () => false): void {
  const list = readReplaced()
  const rest = list.filter(keep)
  if (rest.length === list.length) return
  try {
    if (rest.length > 0) localStorage.setItem(KEY, JSON.stringify(rest))
    else localStorage.removeItem(KEY)
  } catch {
    /* Ohne Speicher liegt auch keine Kopie. */
  }
}

/** Die Kopie als Datei im Exportformat: lässt sich im Profil wieder einlesen. */
export function replacedFile(copy: ReplacedCopy): string {
  const athlete = (parseAthlete(copy.athlete) ?? copy.athlete) as StoredAthlete
  return exportData({ ...emptyData(), athletes: [athlete], activeAthleteId: athlete.id })
}
