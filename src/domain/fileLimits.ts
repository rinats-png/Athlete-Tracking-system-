/**
 * Grösste Datei, die ein Import einliest (Sicherung, Trainer-Übergabe,
 * CSV-Tabellen, Trainingslog). Der lokale Speicher fasst ohnehin nur
 * wenige MB; die Grenze verhindert, dass eine versehentlich gewählte
 * Riesendatei vollständig in den Arbeitsspeicher gelesen wird und den Tab
 * einfriert (R11.10, Befund S-10). Ein Strong-Export über zehn Jahre liegt
 * unter 10 MB.
 */
export const IMPORT_FILE_MAX_BYTES = 25 * 1024 * 1024

export const importFileTooBig = (size: number): boolean => size > IMPORT_FILE_MAX_BYTES
