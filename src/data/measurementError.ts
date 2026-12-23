import type { MeasurementMethod } from '@/data/protocolV1'
import type { PerformanceLevel, Sex } from '@/types/domain'

/**
 * Veröffentlichte Messfehler je Test. Sie tragen ein Urteil, bevor sich die
 * eigene Schwankung schätzen lässt, also ab der zweiten Messung.
 *
 * Verwendet wird ein Wert nur nach unabhängiger Zweitlesung und nur, wenn
 * Messverfahren, Variante, Gerät und Gruppe der Messung bekannt sind und zur Quelle
 * passen; ist eines davon unbekannt oder abweichend, gilt er nicht
 * (`publishedErrorFor`, docs/forschung/zweitlesung/reliabilitaet.md). Er steht immer als
 * Literaturwert mit Quelle, Gruppe und Stichprobe da und nur dort, wo dafür
 * Platz ist: am einzelnen Ergebnis. Listen und Nachweise rechnen allein mit
 * der eigenen Schwankung. Sobald die bekannt ist, geht sie vor.
 *
 * ZURZEIT OHNE WIRKUNG: Burpees und 30-15 IFT. Die App fragt bei beiden weder
 * Messverfahren noch Ausführung ab. Die Werte bleiben mit ihrer Bedingung
 * stehen und gelten erst, wenn die Angaben am Ergebnis erfasst werden.
 *
 * Geprüft und weggelassen:
 * - Countermovement-Jump auf der Kraftmessplatte: die Quelle wertet das
 *   Mittel der Versuche im Impulsverfahren, die App den besten und kennt das
 *   Verfahren der Platte nicht; Wiederholung mit nur 11 Personen.
 * - Weitere Werte und was ihnen fehlt: docs/forschung/messfehler/EINBAU-MESSFEHLER.md.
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
  /** Von einer Fachperson geprüft? Zweitgelesen heisst nur: zweimal unabhängig maschinell gelesen. */
  expertReviewed: boolean
  /** Stichprobe der Wiederholung. */
  sample: number
  /** Abstand zwischen den beiden Terminen der Quelle in Tagen, von bis. */
  retestDays: [number, number]
  /** Die Quelle misst nach Eingewöhnung: erst ab so vielen früheren Messungen. */
  minEarlier: number
  /** Wie die Quelle gemessen hat. Muss an jeder Messung des Vergleichs ausdrücklich stehen. */
  procedure: {
    method: MeasurementMethod
    /**
     * Ausführung der Quelle als Angaben in `values` (Varianten und Vorgaben
     * wie `takeOff`, `ballKg`). `{}`: der Test kennt keine. null: die App
     * erfasst ein nötiges Merkmal nicht, der Wert gilt also nie.
     */
    variant: Record<string, number> | null
    /** So viele Versuche je Messung, der beste zählt; 1 = ein einziger Versuch. */
    bestOf: number
  }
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
    expertReviewed: false,
    sample: 20,
    retestDays: [3, 7],
    minEarlier: 2,
    // Ohne Liegestütz und ohne Sprung: so steht es in der Anleitung, am Ergebnis aber nicht.
    procedure: { method: 'rep_count', variant: null, bestOf: 1 },
    group: { sex: null, ageMin: 17, ageMax: 30, levels: ['elite'], disciplineIds: null },
    source: { title: 'Tai et al. 2022, Int J Environ Res Public Health', doi: '10.3390/ijerph19105928', license: 'CC BY 4.0' },
  },
  {
    // TE 0,35 km/h für V_IFT (Tab. 2), 19,5 ± 1,3 Jahre, Abstand 1 Woche; nicht für die geschätzte VO2max.
    id: 'ift_cheng_2025',
    testSlug: 'ift_30_15',
    sem: 0.35,
    review: 'zweitgelesen_mit_auflage',
    expertReviewed: false,
    sample: 20,
    retestDays: [7, 7],
    minEarlier: 2,
    // Rasen im Freien, Ende nach drei verfehlten Zonen in Folge: beides wird nicht erfasst.
    procedure: { method: 'audio_protocol', variant: null, bestOf: 1 },
    group: { sex: 'male', ageMin: 17, ageMax: 22, levels: null, disciplineIds: ['football'] },
    source: { title: 'Cheng et al. 2025, Front Physiol', doi: '10.3389/fphys.2025.1668250', license: 'CC BY 4.0' },
  },
  {
    // SEM 0,97 cm, gedruckt; 17,5 ± 0,9 Jahre, Abstand 7 Tage, gleicher Prüfer, zwei Sitzungen zur Eingewöhnung.
    // Schulliga U19 in Simbabwe: keine Stufe der App entspricht dem, deshalb steht das Niveau im Text statt in `levels`.
    // Quelle: bester von zwei Versuchen, App: von drei. Das Mehr an Versuchen macht die Grenze eher zu weit als zu eng.
    id: 'reach_chiwaridzo_2021',
    testSlug: 'vertical_jump_reach',
    sem: 0.97,
    review: 'zweitgelesen_mit_auflage',
    expertReviewed: false,
    sample: 41,
    retestDays: [7, 7],
    minEarlier: 2,
    procedure: { method: 'reach_height', variant: { takeOff: 1 }, bestOf: 2 },
    group: { sex: 'male', ageMin: 16, ageMax: 18, levels: null, disciplineIds: ['rugby'] },
    source: { title: 'Chiwaridzo et al. 2021, S Afr J Sports Med', doi: '10.17159/2078-516x/2021/v33i1a12220', license: 'CC BY 4.0' },
  },
]
