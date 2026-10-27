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
