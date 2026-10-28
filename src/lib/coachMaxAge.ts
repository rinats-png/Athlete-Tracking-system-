import { cleanMaxAgeSettings, type MaxAgeSettings } from '@/domain/testMaxAge'

/**
 * Eingestelltes Höchstalter je Test für den KYDON-Coach
 * (`domain/testMaxAge.ts`).
 *
 * WARUM AUF DEM GERÄT UND NICHT IM LOKALEN BESTAND: Es ist eine Einstellung
 * zur Empfehlung, keine Messung, keine Gesundheitsangabe und nichts, was der
 * Trainer sehen muss. Im Bestand bräuchte sie ein neues Feld und damit eine
 * Migration samt Schemaversion; die ist bewusst nicht gemacht, weil ein
 * anderer Strang gleichzeitig an einer Schemaversion arbeitet (wie bei
 * `kydon.ownBounds.v1`, `lib/ownBounds.ts`). Folge: Die Einstellung geht nicht
 * an den Server und gilt nur auf diesem Gerät; auf einem anderen Gerät gilt
 * der Standard des Produkts (120 Tage), bis sie dort erneut gesetzt ist. Fehlt
 * der Speicher, gilt ebenfalls der Standard — nie «kein Höchstalter».
 * Ins Schema gehört sie zusammen mit den eigenen Grenzen, sobald eine
 * Schemaversion frei ist (`docs/offen.md`).
 */
const STORAGE_KEY = 'kydon.coachMaxAge.v1'

export function readMaxAgeSettings(): MaxAgeSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return cleanMaxAgeSettings(raw ? JSON.parse(raw) : null)
  } catch {
    return cleanMaxAgeSettings(null)
  }
}

export function writeMaxAgeSettings(settings: MaxAgeSettings): void {
  try {
    const clean = cleanMaxAgeSettings(settings)
    if (clean.defaultDays == null && Object.keys(clean.perTest).length === 0) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(clean))
  } catch {
    // Ohne Speicher gilt die Einstellung nur in dieser Sitzung.
  }
}
