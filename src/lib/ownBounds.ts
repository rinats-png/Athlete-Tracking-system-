import { cleanBounds, type OwnBounds } from '@/domain/ownAdaptation'

/**
 * Eigene Grenzen je Position für die Anpassung eigener Pläne
 * (`domain/ownAdaptation.ts`).
 *
 * WARUM AUF DEM GERÄT UND NICHT IM BLOCK: Das Speicherformat des Blocks hat
 * kein Feld dafür, und eine Schemaänderung ist an dieser Stelle bewusst nicht
 * gemacht worden (Version 47 ist von einem anderen Strang belegt). Die Grenzen
 * sind eine Einstellung zur Anpassung, keine Messung und keine
 * Gesundheitsangabe; sie gehen nicht an den Server. Folge: Auf einem anderen
 * Gerät gilt die Kappung ohne Regel, bis die Grenzen dort erneut gesetzt
 * sind. Fehlt der Speicher, gilt ebenfalls die Kappung — nie «keine Grenze».
 *
 * Schlüssel je Block, damit ein neuer Plan nicht die Grenzen des alten erbt.
 */
const STORAGE_KEY = 'kydon.ownBounds.v1'

function readAll(): Record<string, OwnBounds> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : {}
    if (!parsed || typeof parsed !== 'object') return {}
    const out: Record<string, OwnBounds> = {}
    for (const [blockId, b] of Object.entries(parsed as Record<string, unknown>)) out[blockId] = cleanBounds(b)
    return out
  } catch {
    return {}
  }
}

export function readOwnBounds(blockId: string): OwnBounds {
  return readAll()[blockId] ?? {}
}

export function writeOwnBounds(blockId: string, bounds: OwnBounds): void {
  try {
    const all = readAll()
    all[blockId] = cleanBounds(bounds)
    // Höchstens 20 Blöcke: ältere Einträge fallen weg, der Speicher bleibt klein.
    const keys = Object.keys(all)
    for (const k of keys.slice(0, Math.max(0, keys.length - 20))) delete all[k]
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  } catch {
    // Ohne Speicher gelten die Grenzen nur in dieser Sitzung.
  }
}
