// Neutrale Projektkennungen für Personen in gemeinsam sichtbaren Dokumenten.
//
// Die Originalkennungen der Datensätze (z. B. S01…S07, subject_001…) stehen nur in
// lokalen Daten und in der Testsperre (lib/aufteilung.json). Für die Doku-Ausgabe
// (docs/r13/datensaetze.json, Register) werden sie durch PRJ-<Datensatz>-<Nr.> ersetzt.
//
// Die Zuordnung alt → neu liegt AUSSCHLIESSLICH lokal (Dateizugriff über lib/zuordnung-gate.mjs,
// Rechte 600, nie ins Repo). Sie wird beim ersten Lauf einmalig zufällig erzeugt und danach
// wiederverwendet, damit alle Ausgaben eines Datensatzes dieselben neuen Kennungen tragen.

import { randomInt } from 'node:crypto'
import { leseZuordnung, schreibeZuordnung, zuordnungsPfad } from './zuordnung-gate.mjs'

// Muster der Originalkennungen je Datensatz (kurz). Nur diese Muster werden ersetzt.
export const KENNUNG_MUSTER = {
  B: /\bS0[1-7]\b/g,
  A: /\bsubject_\d{3}\b/g,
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

// Lädt die lokale Zuordnung oder legt sie einmalig an. Dateizugriff nur über das Gate.
export function ladeOderAnlegen(kennung, kurz, alte, { daten, zufall } = {}) {
  const vorhanden = leseZuordnung(kennung, daten)
  if (vorhanden) {
    for (const a of alte) if (!(a in vorhanden)) throw new Error(`Originalkennung ohne Zuordnung in ${zuordnungsPfad(kennung, daten)}`)
    return vorhanden
  }
  const zuordnung = baueZuordnung(kurz, alte, { zufall })
  schreibeZuordnung(kennung, zuordnung, daten)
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

