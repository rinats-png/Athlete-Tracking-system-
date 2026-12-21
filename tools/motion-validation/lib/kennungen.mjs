// Neutrale Projektkennungen für Personen in gemeinsam sichtbaren Dokumenten.
//
// Die Originalkennungen der Datensätze (z. B. S01…S07, subject_001…) stehen nur in
// lokalen Daten und in der Testsperre (lib/aufteilung.json). Für die Doku-Ausgabe
// (docs/r13/datensaetze.json, Register) werden sie durch PRJ-<Datensatz>-<Nr.> ersetzt.
//
// Die Zuordnung alt → neu liegt AUSSCHLIESSLICH lokal unter
//   <KYDON_DATEN>/_zuordnung/kennungen-<kennung>.json   (Dateirechte 600, nie ins Repo)
// Sie wird beim ersten Lauf einmalig zufällig erzeugt und danach wiederverwendet,
// damit alle Ausgaben eines Datensatzes dieselben neuen Kennungen tragen.

import { randomInt } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DATEN_DIR } from './common.mjs'

export const ZUORDNUNG_SCHEMA = 'kydon.kennungen.zuordnung.v1'

// Muster der Originalkennungen je Datensatz (kurz). Nur diese Muster werden ersetzt.
export const KENNUNG_MUSTER = {
  B: /\bS0[1-7]\b/g,
  A: /\bsubject_\d{3}\b/g,
}

export function zuordnungsPfad(kennung, daten = DATEN_DIR) {
  return join(daten, '_zuordnung', `kennungen-${kennung}.json`)
}

// Fisher-Yates mit kryptografischem Zufall. Liefert eine neue Liste, Eingabe bleibt unverändert.
export function mischen(liste) {
  const a = [...liste]
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Neue Kennung: PRJ-<kurz>-<Nr. zweistellig>, z. B. PRJ-B-03.
export function neueKennung(kurz, nr) {
  return `PRJ-${kurz}-${String(nr).padStart(2, '0')}`
}

// Baut eine Zuordnung für die gegebenen Originalkennungen. Die Reihenfolge der neuen
// Nummern ist zufällig, damit aus der Nummerierung keine Rückschlüsse auf die alte Kennung folgen.
export function baueZuordnung(kurz, alte, { zufall = mischen } = {}) {
  const eindeutig = [...new Set(alte)].sort()
  if (eindeutig.length !== alte.length) throw new Error(`Doppelte Originalkennungen bei ${kurz}`)
  const neu = zufall(eindeutig.map((_, i) => neueKennung(kurz, i + 1)))
  return Object.fromEntries(eindeutig.map((a, i) => [a, neu[i]]))
}

// Lädt die lokale Zuordnung oder legt sie einmalig an (Rechte 600, Verzeichnis privat).
export function ladeOderAnlegen(kennung, kurz, alte, { daten = DATEN_DIR, zufall } = {}) {
  const pfad = zuordnungsPfad(kennung, daten)
  if (existsSync(pfad)) {
    const obj = JSON.parse(readFileSync(pfad, 'utf8'))
    if (obj.schema !== ZUORDNUNG_SCHEMA) throw new Error(`Unbekanntes Zuordnungsformat: ${pfad}`)
    for (const a of alte) if (!(a in obj.zuordnung)) throw new Error(`Originalkennung ohne Zuordnung in ${pfad}`)
    return obj.zuordnung
  }
  const zuordnung = baueZuordnung(kurz, alte, { zufall })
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
  return zuordnung
}

// Ersetzt rekursiv alle Schlüssel und Zeichenketten. Gibt Ersatz und Restfunde zurück.
// Ein Original, das nicht in der Zuordnung steht, bricht ab (kein stiller Durchlass).
export function anonymisiere(wert, kurz, zuordnung) {
  const muster = KENNUNG_MUSTER[kurz]
  if (!muster) return wert
  const ersetzeText = (s) => s.replace(muster, (treffer) => {
    if (!(treffer in zuordnung)) throw new Error('Kennung ohne Zuordnung gefunden; Ausgabe abgebrochen')
    return zuordnung[treffer]
  })
  const rek = (x) => {
    if (typeof x === 'string') return ersetzeText(x)
    if (Array.isArray(x)) return x.map(rek)
    if (x && typeof x === 'object') {
      const paare = Object.entries(x).map(([k, v]) => [rek(k), rek(v)])
      // Reine Kennungs-Objekte nach neuer Kennung sortieren, damit die Ausgabe lesbar bleibt.
      const nurKennungen = Object.keys(x).length > 0 && Object.keys(x).every((k) => k in zuordnung)
      if (nurKennungen) paare.sort(([a], [b]) => a.localeCompare(b))
      return Object.fromEntries(paare)
    }
    return x
  }
  return rek(wert)
}

// Zählt je Datensatz, wie viele Einträge jede Kennung hat (Ausgangspunkt für Prüfungen vor/nach Umstellung).
export function gruppenzahlen(map, zuordnung = null) {
  const out = {}
  for (const [k, v] of Object.entries(map)) out[zuordnung?.[k] ?? k] = v
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)))
}

