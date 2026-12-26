/**
 * Welche Geräte hier da sind — für den Ersatz im Training.
 *
 * Auf dem Gerät gespeichert, nicht im Profil, aus demselben Grund wie die
 * Ausrüstung im Testkatalog (`features/tests/EquipmentFilter.tsx`): sie ist
 * eine Eigenschaft des Ortes, nicht des Menschen. Wer im Studio und zu Hause
 * trainiert, hat zwei Ausstattungen und dasselbe Profil.
 *
 * Kennungen wie in der Übungsdatenbank (`eq_barbell` …). Leer = nicht
 * angegeben = kein Filter.
 */
const STORAGE_KEY = 'kydon.gear.v1'
/** Mehrere Orte (K08): der gewählte und die Listen der anderen; `v1` bleibt die Liste des gewählten. */
const PLACE_KEY = 'kydon.gear.place.v1'

export const PLACES = ['gym', 'home', 'travel'] as const
export type Place = (typeof PLACES)[number]

function places(): { active: Place; lists: Partial<Record<Place, string[]>> } {
  try {
    const raw = JSON.parse(localStorage.getItem(PLACE_KEY) ?? 'null') as { active?: unknown; lists?: Partial<Record<Place, string[]>> } | null
    return { active: PLACES.find((x) => x === raw?.active) ?? 'gym', lists: raw?.lists ?? {} }
  } catch {
    return { active: 'gym', lists: {} }
  }
}

export const readPlace = (): Place => places().active

/** Ort wechseln: gilt nur für den Ersatz ab jetzt, Gemessenes und Eingetragenes bleibt. */
export function switchPlace(next: Place): string[] {
  const { active, lists } = places()
  lists[active] = readGear()
  const gear = lists[next] ?? []
  writeGear(gear)
  try {
    localStorage.setItem(PLACE_KEY, JSON.stringify({ active: next, lists }))
  } catch {
    // Ohne Speicher gilt die Auswahl nur für diese Sitzung.
  }
  return readGear()
}

export function readGear(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string' && /^eq_[a-z_]{1,40}$/.test(x)) : []
  } catch {
    return []
  }
}

export function writeGear(gear: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(gear))
  } catch {
    // Ohne Speicher gilt die Auswahl nur für diese Sitzung.
  }
}
