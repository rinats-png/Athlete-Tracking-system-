import type { PerformanceLevel, Sex } from '@/types/domain'

/**
 * Veröffentlichte Messfehler je Test. Sie tragen ein Urteil, bevor sich die
 * eigene Schwankung schätzen lässt, also ab der zweiten Messung.
 *
 * Verwendet wird ein Wert nur nach unabhängiger Zweitlesung, nur beim selben
 * Verfahren und nur für die Gruppe der Quelle; fehlt eine Angabe, gilt er
 * nicht (docs/forschung/zweitlesung/reliabilitaet.md). Er steht immer als
 * Literaturwert mit Quelle, Gruppe und Stichprobe da und nur dort, wo dafür
 * Platz ist: am einzelnen Ergebnis. Listen und Nachweise rechnen allein mit
 * der eigenen Schwankung. Sobald die bekannt ist, geht sie vor.
 *
 * Geprüft und weggelassen:
 * - Countermovement-Jump auf der Kraftmessplatte: die Quelle wertet das
 *   Mittel der Versuche im Impulsverfahren, die App den besten und kennt das
 *   Verfahren der Platte nicht; Wiederholung mit nur 11 Personen.
 * - 400 m Kraul: gilt für die 25-m-Bahn, die App erfasst die Bahnlänge nicht.
 */
export interface PublishedError {
  /** Kennung, zugleich Schlüssel des Textes zur Gruppe (`development.literature.*`). */
  id: string
  testSlug: string
  /** Typischer Fehler EINER Messung (Standardfehler) in der Einheit der Hauptkennzahl. */
  sem: number
  /** Prüfstatus wie in der Referenzbasis (`referenceBase/schema.ts`). */
  review: 'einfach_gelesen' | 'zweitgelesen_mit_auflage' | 'zweitgelesen'
  /** Stichprobe der Wiederholung. */
  sample: number
  /** Die Quelle misst nach Eingewöhnung: erst ab so vielen früheren Messungen. */
  minEarlier: number
  /** Alter: Mittel der Quelle ± 2 Standardabweichungen, auf ganze Jahre nach innen. Festlegung der App. */
  group: { sex: Sex | null; ageMin: number; ageMax: number; levels: PerformanceLevel[] | null; disciplineIds: string[] | null }
  source: { title: string; doi: string; license: string }
}

export const PUBLISHED_ERRORS: PublishedError[] = [
  {
    // TEM 2,80 Wdh. (Tab. 3), 22,7 ± 4,0 Jahre (Einschluss ab 17), Abstand 3–7 Tage. «Nationales Niveau» entspricht nur der obersten Stufe der App.
    id: 'burpee_tai_2022',
    testSlug: 'burpee_test_3min',
    sem: 2.8,
    review: 'zweitgelesen_mit_auflage',
    sample: 20,
    minEarlier: 2,
    group: { sex: null, ageMin: 17, ageMax: 30, levels: ['elite'], disciplineIds: null },
    source: { title: 'Tai et al. 2022, Int J Environ Res Public Health', doi: '10.3390/ijerph19105928', license: 'CC BY 4.0' },
  },
  {
    // TE 0,35 km/h für V_IFT (Tab. 2), 19,5 ± 1,3 Jahre, Abstand 1 Woche; nicht für die geschätzte VO2max.
    id: 'ift_cheng_2025',
    testSlug: 'ift_30_15',
    sem: 0.35,
    review: 'zweitgelesen_mit_auflage',
    sample: 20,
    minEarlier: 2,
    group: { sex: 'male', ageMin: 17, ageMax: 22, levels: null, disciplineIds: ['football'] },
    source: { title: 'Cheng et al. 2025, Front Physiol', doi: '10.3389/fphys.2025.1668250', license: 'CC BY 4.0' },
  },
]
