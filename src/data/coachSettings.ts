/**
 * Einstellungen des KYDON-Coach (Planempfehlung nach dem Bewertungstor,
 * Trainingsbibliothek Bereich 10).
 *
 * HÖCHSTALTER JE TEST — EINE PRODUKTEINSTELLUNG, KEIN NORMWERT.
 * Wie alt eine Messung höchstens sein darf, damit die Empfehlung sie nutzt.
 * Es gibt dafür keine Literaturzahl; die Zahl beantwortet die Frage «zeigt
 * diese Messung noch den heutigen Stand?», und das hängt am Test und am
 * Trainingsrhythmus, nicht an einer Population.
 *
 * Standard 120 Tage, aus zwei Gründen:
 *  1. Es ist dieselbe Grenze wie im Bewertungstor (`GATE_MAX_AGE_DAYS` in
 *     `domain/planGate.ts`). Wäre sie hier kürzer, sagte das Tor «ausreichend»
 *     und die Empfehlung «zu alt» über dieselbe Messung; wäre sie länger,
 *     nutzte die Empfehlung, was das Tor schon verworfen hat.
 *  2. 120 Tage decken einen der Bibliothekspläne (8–12 Wochen) samt
 *     Messung am Blockende und einigen Wochen Spielraum ab: eine Messung aus
 *     dem letzten Block zählt, eine aus dem vorletzten nicht mehr.
 * Teil der fachlichen Prüfung; sichtbar als Produktfestlegung gekennzeichnet.
 *
 * Je Test hinterlegbar: ein Eintrag in `TEST_MAX_AGE_DAYS` (Slug → Tage)
 * ersetzt den Standard für diesen Test. Leer heißt: überall 120 Tage. Wer
 * einen Eintrag ergänzt, schreibt den Grund daneben.
 */
export const DEFAULT_TEST_MAX_AGE_DAYS = 120

export const TEST_MAX_AGE_DAYS: Record<string, number> = {}

/**
 * Pflichttests je Profil: die Kerntests der Sportart (`role: 'core'` in
 * `sportProfiles.ts`), dieselbe Quelle wie «5 von 6 Kerntests» auf Heute.
 * Höchstens sechs — so viele trägt das umfangreichste Profil; Profile mit
 * weniger Kerntests haben entsprechend weniger Pflichttests (es wird keiner
 * erfunden, um auf sechs zu kommen).
 */
export const MAX_REQUIRED_TESTS = 6
