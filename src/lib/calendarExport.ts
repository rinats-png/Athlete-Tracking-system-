import { parseExportRecord, type ExportRecord } from '@/lib/export/icsSync'

/**
 * Merkzettel des letzten Kalenderexports auf diesem Gerät
 * (`kydon.calendar.export.v1`, `lib/export/icsSync.ts`): Fingerabdruck,
 * Änderungszähler und Inhalt je exportiertem Termin.
 *
 * Kein Fachdatum und kein Schemafeld: er beschreibt, was in DIESEM
 * Gerätekalender steht, und gilt nur hier — darum kein Abgleich. Fehlt er
 * (privater Modus, anderes Gerät), beginnt der nächste Export bei Zähler 0;
 * die UIDs bleiben dieselben, ein Kalender ersetzt die Termine trotzdem, nur
 * Absagen früher exportierter Einheiten kennt die App dann nicht.
 */
const KEY = 'kydon.calendar.export.v1'

export function readExportRecord(): ExportRecord | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? parseExportRecord(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export function writeExportRecord(record: ExportRecord): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(record))
  } catch {
    /* ohne Speicher erkennt die App spätere Änderungen nicht; die Datei stimmt trotzdem */
  }
}
