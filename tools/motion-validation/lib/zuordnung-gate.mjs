// Zugriff auf die lokale Kennungszuordnung (Identitätsdatei, keine Messdaten).
// Die Datei liegt im Datenbereich, enthält aber nur Zuordnungen neutraler Kennungen zu
// Originalkennungen, keine Messwerte. Sie wird deshalb nur über dieses Modul gelesen und
// geschrieben. Das Modul importiert die zentrale Testsperre (lib/testsperre.mjs), damit die
// Verdrahtungsprüfung den Zugriff als gesperrt erkennt.
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from 'node:fs'
import { join } from 'node:path'
import { datenDirStandard } from './testsperre.mjs'

export const ZUORDNUNG_SCHEMA = 'kydon.kennungen.zuordnung.v1'

export function zuordnungsPfad(kennung, daten = datenDirStandard()) {
  return join(daten, '_zuordnung', `kennungen-${kennung}.json`)
}

// Liefert die gespeicherte Zuordnung oder null, wenn keine Datei existiert.
export function leseZuordnung(kennung, daten = datenDirStandard()) {
  const pfad = zuordnungsPfad(kennung, daten)
  if (!existsSync(pfad)) return null
  const obj = JSON.parse(readFileSync(pfad, 'utf8'))
  if (obj.schema !== ZUORDNUNG_SCHEMA) throw new Error(`Unbekanntes Zuordnungsformat: ${pfad}`)
  return obj.zuordnung
}

// Schreibt die Zuordnung mit Rechten 600 in ein privates Verzeichnis.
export function schreibeZuordnung(kennung, zuordnung, daten = datenDirStandard()) {
  const pfad = zuordnungsPfad(kennung, daten)
  const obj = {
    schema: ZUORDNUNG_SCHEMA,
    kennung,
    erzeugt: new Date().toISOString(),
    hinweis: 'Nur lokal. Nicht ins Repository übernehmen. Verknüpft neutrale Projektkennungen mit den Originalkennungen des Datensatzes.',
    zuordnung,
  }
  mkdirSync(join(daten, '_zuordnung'), { recursive: true, mode: 0o700 })
  writeFileSync(pfad, JSON.stringify(obj, null, 2) + '\n', { mode: 0o600 })
  chmodSync(pfad, 0o600)
  return pfad
}
