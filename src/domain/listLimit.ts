/**
 * Obergrenzen von Listen ab Bestandsfassung 51: der Speicher lässt das
 * Dreifache dessen zu, was die Bildschirme zulassen. Führt der Abgleich zwei
 * Geräte zusammen, die beide bis zur Grenze gefüllt sind, darf kein Eintrag
 * wegfallen.
 */
export const MERGE_ROOM = 3

/**
 * Eine Liste nach dem Aufnehmen eines Eintrags begrenzen.
 *
 * Verdrängt wird nur, was an der gewöhnlichen Grenze ansteht. War die Liste
 * schon VORHER länger, hat der Abgleich mehrere Geräte zusammengeführt: dann
 * wird nicht gekürzt. Was hier herausfiele, gälte als gelöscht und
 * verschwände auf allen Geräten, ohne dass es jemand wollte.
 */
export function keepWithin<T>(next: T[], before: number, limit: number): T[] {
  return next.slice(0, before > limit ? limit * MERGE_ROOM : limit)
}
