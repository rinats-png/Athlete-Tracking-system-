import type { PerformanceLevel, ScoringDirection, Sex } from '@/types/domain'
import type { MeasurementMethod } from './protocolV1'

/**
 * Die Form eines Referenzwerts — ohne die Werte selbst.
 *
 * Warum eine eigene Datei: die Referenzen sind auf mehrere Dateien verteilt
 * (`references.ts` für den Grundbestand, `referencesBase.ts` für die
 * zweitgelesene Referenzbasis, `referencesExtended.ts` und
 * `referencesWithdrawn.ts` für gesperrte und zurückgezogene Normen). Alle
 * brauchen dieselben Typen, und `references.ts` fügt am Ende die Listen
 * zusammen. Stünden die Typen dort, entstünde ein Ringschluss.
 */

export type ReferenceCohort = 'population' | 'athlete'
export type ReferenceMethod = 'mean_sd' | 'percentiles' | 'bands' | 'anchor' | 'median' | 'mean'
/**
 * Wen eine Referenz abdeckt (Sprintauftrag §9). Mehrere können nebeneinander
 * gelten. Über die Güte sagen sie nichts — die steht in `ReferenceQuality`.
 *
 *   R0  persönliche Entwicklung (eigener Verlauf, keine Norm)
 *   R1  allgemeine Bevölkerung          R2  Bevölkerung nach Alter
 *   R3  Bevölkerung nach Alter und Geschlecht
 *   R4  Sportart    R5  Sportart und Leistungsniveau
 *   R6  Position, Disziplin oder Gewichtsklasse
 *   T   Anforderung einer Organisation (keine Norm)
 */
export type ReferenceCategory = 'R0' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'T'
/** A = Normtabelle/Metaanalyse · B = gute Vergleichsstudie · C/D = Einzelstudie oder indirekt. */
export type ReferenceQuality = 'A' | 'B' | 'C' | 'D'

/**
 * Unter welchen Bedingungen die Werte einer Quelle hier stehen dürfen
 * (Master-Spezifikation, Entscheidung 13). Keine Rechtsauskunft, sondern die
 * Buchführung darüber, was noch geprüft werden muss — die offenen Fälle
 * stehen in docs/referenzlizenzen.md.
 *
 *   cc_by             zweitgelesener Eintrag der Referenzbasis unter CC BY;
 *                     die Namensnennung steht in `source.study`.
 *   open_access       Artikel unter offener Lizenz (PMC-OA, PLoS: CC BY).
 *   public_domain     amtlicher Standard einer Behörde oder eigene Auswertung
 *                     eines gemeinfreien Datenbestands.
 *   published_values  einzelne Kennwerte (Mittel, SD) aus einer Arbeit, mit
 *                     Quelle zitiert — Tatsachen, keine übernommene Tabelle.
 *   published_table   eine ganze Normtabelle aus einer nicht offenen
 *                     Veröffentlichung — Übernahme im Umfang zu prüfen.
 *   unclear           Sekundärquelle, Handbuch, Webseite oder Praxisübliches
 *                     ohne nachvollziehbare Rechtelage — offen.
 */
export type ReferenceLicense = 'cc_by' | 'open_access' | 'public_domain' | 'published_values' | 'published_table' | 'unclear'

export interface ReferenceSource {
  /** Kurzbezeichnung der Arbeit, wie sie im Bericht erscheint. */
  study: string
  /** Stichprobengrösse, soweit angegeben. */
  n: number | null
  /** Rechtelage der übernommenen Werte. */
  license: ReferenceLicense
}

export interface ReferenceBand {
  /** Obergrenze dieses Bandes; null = nach oben offen. */
  upTo: number | null
  label: { de: string; en: string }
}

export interface ReferenceRequirements {
  performanceLevels?: PerformanceLevel[]
  /** Disziplin innerhalb der Sportart (Strecke, Stil). */
  event?: string
  position?: string
  weightClass?: string
  /** Körpergewicht an der Messung: über `above` bis einschliesslich `upTo` (null = offen). Kein Abgleich über den Namen einer Klasse. */
  bodyWeightKg?: { above: number; upTo: number | null }
  /** Messmethoden, unter denen die Werte gelten (Handzeit, Lichtschranke …). */
  methods?: MeasurementMethod[]
  /**
   * Fassungen der App-Anleitung, für die der Vergleich gilt. Eine an der
   * Messung vermerkte Abweichung oder ein Abbruch schliesst den Vergleich aus.
   */
  protocolVersions?: string[]
  /**
   * Eingaben, die genau diesen Wert haben müssen: eine einzelne Wiederholung
   * (`reps: 1`, sonst wäre das 1RM geschätzt) oder das Ballgewicht der Quelle.
   */
  values?: Record<string, number>
}

export interface ReferenceEntry {
  /**
   * Stabile Kennung aus der Referenzbasis. Wo sie steht, ist sie die
   * Regelkennung am Ergebnis; ältere Einträge ohne Basis haben keine und
   * werden über ihre Felder benannt (`ruleIdOf`).
   */
  id?: string
  testSlug: string
  metricKey: string
  cohort: ReferenceCohort
  /** Wie die Gruppe dem Nutzer genannt wird — der wichtigste Teil des Eintrags. */
  cohortLabel: { de: string; en: string }
  categories?: ReferenceCategory[]
  /** Nur bei Athletenkohorten: für welche Disziplinen der Eintrag gilt. */
  disciplineIds?: string[]
  /**
   * Weitere Merkmale, die die Quelle VERLANGT. Der Eintrag gilt nur, wenn sie
   * bekannt sind und passen (`exclusionOf`); fehlt die Angabe hier, unterscheidet
   * die Quelle danach nicht.
   */
  requires?: ReferenceRequirements
  sex: Exclude<Sex, 'other'> | 'all'
  ageMin: number
  ageMax: number
  method: ReferenceMethod
  /**
   * `mean_sd`: Modellperzentil aus Mittel und Streuung.
   * `mean`: die Quelle erlaubt nur den Abstand zum Gruppenmittel. Die Streuung
   * steht als Angabe dabei, wird aber nicht in einen Rang umgerechnet.
   */
  mean?: number
  sd?: number
  /**
   * `percentiles`: Werte zu 10/25/50/75/90/99, in der Richtung der Kennzahl
   * selbst notiert. Bei «kleiner ist besser» ist die Reihe also absteigend
   * (P10 = langsamste Zeit). Die Zuordnung Wert → Perzentil steckt damit
   * schon in den Stützstellen; sie wird nicht noch einmal gedreht.
   */
  values?: number[]
  /** 95-%-Intervall des Medians. Darin unterscheidet sich ein Wert nicht von der Mitte der Gruppe. */
  medianCi?: [number, number]
  /**
   * Welche Perzentile die Werte in `values` bezeichnen. Ohne diese Angabe
   * gilt die Standardreihe 10/25/50/75/90/99.
   *
   * WARUM ES DAS GIBT: manche Quellen berichten andere Stützstellen. Dodds
   * et al. nennen P10 bis P90, Tomkinson et al. P5 bis P95 in Zehnerschritten.
   * Ohne dieses Feld bliebe nur, die fehlenden Ränder zu erfinden oder den
   * Eintrag wegzulassen. Beides wäre schlechter als die Wahrheit: die
   * belegten Stützstellen, dazwischen interpoliert, ausserhalb kein Perzentil.
   */
  percentileAnchors?: number[]
  /**
   * Stützstellen der Quelle, die nach der Prüfung gesperrt sind (Druckfehler).
   * Ihr Wert steht nirgends. Über eine Sperre hinweg wird nicht interpoliert:
   * dort nennt der Vergleich nur den Bereich zwischen den Nachbarn.
   */
  withheldAnchors?: number[]
  /**
   * Raster, auf das der Messwert vor dem Vergleich ABGERUNDET wird. Zählt die
   * Quelle nur volle Stufen, ist eine halbe Stufe der App noch keine weitere.
   */
  valueFloor?: number
  /**
   * `bands`: aufsteigend nach `upTo`; ein Wert gehört zum ersten Band mit
   * `wert <= upTo` (Obergrenze einschliesslich).
   */
  bands?: ReferenceBand[]
  /**
   * Raster der Quelle (`bands`): der Messwert wird VOR dem Vergleich darauf
   * gerundet. Der SJFT-Index steht in den Tabellen auf 0,01 — ein Index von
   * 15,925 ist dort 15,93 und keine Zahl zwischen zwei Stufen.
   */
  bandRounding?: number
  /**
   * Richtung der Kennzahl, wie die Quelle sie führt. Ohne Angabe gilt
   * `directionOf(test, kennzahl)`; mit Angabe muss sie damit übereinstimmen.
   */
  direction?: ScoringDirection
  /**
   * Nur zur Orientierung: das Perzentil wird gezeigt (`orientationPercentile`),
   * trägt aber keine Stufe, kein Profil und keinen Bericht. Gilt, wo das
   * Protokoll der Quelle von dem der App abweicht und der Hinweis dazu in
   * `protocolNote` steht (Griffkraft: Quelle sitzend, App stehend).
   */
  orientationOnly?: boolean
  /**
   * Stützstelle: die Quelle gibt den Wert für genau dieses Alter an. Er gilt
   * nur in diesem Lebensjahr; dazwischen wird nicht geschätzt.
   */
  ageAnchor?: number
  /**
   * Vergleich nur innerhalb des Wettkampffelds: ab 120 Personen nennt er, in
   * welchem Viertel der Angetretenen der Wert liegt. Eine Stufe (Schwach bis
   * Elite) folgt daraus nicht, denn das Feld ist keine Bevölkerung.
   */
  fieldRanking?: boolean
  /**
   * Die Quelle erhebt selbst den Anspruch einer Norm für genau diese Gruppe und dieses
   * Protokoll, und das ist fachlich geprüft. Viele Personen allein genügen nicht: ohne
   * dieses Kennzeichen ist eine Verteilung ein empirischer Vergleich ohne Stufe
   * (`src/domain/evaluation.ts`). Zurzeit trägt es kein Eintrag.
   */
  normative?: boolean
  /**
   * Belegte Untergrenze der Personenzahl, wo `source.n` fehlt oder etwas
   * anderes zählt als Personen. Sie entscheidet, was gezeigt werden darf
   * (`domain/groupSize.ts`); die Begründung steht in `referencesBase.ts`.
   */
  persons?: number
  /** `anchor`: der Bezugswert selbst. */
  anchor?: number
  /** `median`: der publizierte Median der Gruppe. */
  median?: number
  source: ReferenceSource
  quality: ReferenceQuality
  /**
   * Abweichungen zwischen dem Protokoll der Quelle und dem der App. Steht in
   * der Oberfläche am Vergleich — ohne diesen Hinweis wäre ein Feldwert
   * stillschweigend mit einem Laborwert verglichen.
   */
  protocolNote?: { de: string; en: string }
}

/**
 * Eine belegte Norm, deren Fremdvergleich gesperrt ist — ohne Werte.
 *
 * Für die beschriebene Gruppe gibt es eine Quelle, sie darf aber nicht
 * vergleichen: das Protokoll weicht von dem der App ab (`protocol`), die
 * Nutzung ist nicht geklärt (`license`, etwa CC BY-NC) oder der frühere Wert
 * ist nach der Quellenprüfung zurückgezogen (`review`). Bei `sample` ist die
 * Gruppe zu klein oder ihre Personenzahl nicht belegt (`domain/groupSize.ts`). Bei `age` vergleicht
 * die Norm selbst weiterhin, nur für dieses Alter ist ihre Grenze ungeklärt.
 * Gesperrte Werte stehen nirgends im Produkt; die Auswahl nennt statt «keine Referenz» den Grund,
 * und der Wert bleibt mit der Person selbst vergleichbar.
 */
export interface WithheldReference {
  testSlug: string
  metricKeys: string[]
  sex: Exclude<Sex, 'other'> | 'all'
  ageMin: number
  ageMax: number
  disciplineIds?: string[]
  reason: 'protocol' | 'license' | 'review' | 'data_doubt' | 'age' | 'sample'
  /** Kennung der Fundstelle oder des gesperrten Eintrags in der Referenzbasis. */
  basisId: string
}

/** Eine frühere Fassung einer Regel, gültig von `from` (einschliesslich) bis `until` (ausschliesslich). */
export interface ArchivedReference {
  from: string
  until: string
  entry: ReferenceEntry
}

/**
 * Regelkennung am Ergebnis. Einträge der Referenzbasis tragen ihre stabile
 * Kennung; die übrigen werden über ihre Felder benannt.
 */
export function ruleIdOf(entry: ReferenceEntry): string {
  if (entry.id) return entry.id
  return [
    entry.testSlug,
    entry.metricKey,
    entry.cohort,
    (entry.disciplineIds ?? []).join('+'),
    entry.sex,
    `${entry.ageMin}-${entry.ageMax}`,
    entry.method,
    entry.source.study,
    entry.cohortLabel.en,
  ].join('|')
}

/** Ein zurückgezogener Eintrag (`referencesWithdrawn.ts`) — bewusst ohne Feld für Werte. */
export interface WithdrawnReference {
  id: string
  testSlugs: string[]
  metricKeys: string[]
  disciplineIds?: string[]
  sex: WithheldReference['sex']
  ageMin: number
  ageMax: number
  reason: Exclude<WithheldReference['reason'], 'data_doubt' | 'age' | 'sample'>
  /** Die tatsächliche Fundstelle; null, wenn sich keine finden liess. */
  source: { study: string; doi: string | null; url: string | null } | null
  /** Befund der Prüfung. Nur für die Pflege, erscheint nicht in der Oberfläche. */
  note: string
  /** Regelkennungen, unter denen der Eintrag an Ergebnissen gespeichert sein kann. */
  ruleIds: string[]
}

/**
 * Stand des Referenzbestands. Bei jeder Änderung an Werten, Grenzen oder
 * Auswahlregeln hochsetzen — er steht neben der Regelkennung am Ergebnis.
 * Als Zeitpunkt (ISO), damit er sich wie ein Datum lesen und anzeigen lässt.
 * Die Fassungen je Stand hält `referenceBase/staende.generated.ts` fest; der
 * Build bricht ab, wenn eine alte Fassung verloren ginge (`referencesArchive.ts`).
 *
 *   2026-12-22        Auswahl des Kerns (Schema 50)
 *   2026-12-22T07:00  Referenzbasis angebunden, abgelehnte Einträge entfernt
 *   2026-12-22T12:00  Altvergleiche nach der Quellenprüfung zurückgezogen
 *   2026-12-22T13:00  Kraftdreikampf (van den Hoek et al. 2024)
 *   2026-12-22T14:00  SJFT: mit 21 Jahren kein Vergleich, Senioren ab 22
 *   2026-12-22T15:00  VO2max gemessen: Laufband (HUNT3), Fahrrad 55–75 Jahre (AMCOHF)
 *   2026-12-22T16:00  Yo-Yo IR1: Mittelwerte je Sportart und Niveau (Schmitz et al. 2018)
 *   2026-12-22T17:00  Counter Movement Jump: Kontaktmatte (Koivunen), optisch 12–15 Jahre (Lesinski)
 *   2026-12-22T18:00  Standweitsprung 4–16 Jahre (MoMo) und Handball-Nachwuchs (Krichen)
 *   2026-12-22T19:00  SJFT: Junioren bis einschliesslich 21, Senioren ab 22, wie die Quelle
 *   2026-12-22T20:00  Griffkraft an die Körperhaltung gebunden, Fechten zurückgezogen
 *   2026-12-22T23:30  Gruppe C und Welle 2: weitere Tests; Griffkraft nur im genannten Alter und nur
 *                     sitzend, ohne Stufe (Dodds, Tomkinson); was eine Gruppe zeigen darf, folgt ihrer
 *                     Personenzahl; Kraftdreikampf aus OpenPowerlifting statt van den Hoek et al.
 *                     (docs/forschung/EINBAU.md, docs/forschung/GRUPPENGROESSEN.md).
 *                     T21:00 bis T23:00 waren Zwischenstände auf Arbeitszweigen und wurden nie ausgeliefert.
 *   2026-12-23T07:45  Unterarmstütz, Bankdrücken 10RM, 10/5-Sprungtest und Farmer’s Carry ohne Fremdvergleich: der Ablauf der
 *                     Quelle weicht ab, bis zur Entscheidung des Betreibers. T07:30 war ein Zwischenstand auf
 *                     einem Arbeitszweig und wurde nie ausgeliefert.
 *   2026-12-23T13:30  Judogi-Klimmzug ohne Fremdvergleich (die Quelle zählt anders); 5 × 5 m nur mit bestätigter Halle.
 *   2026-12-23T15:30  Zusatzvarianten mit dem Ablauf der Quelle (Unterarmstütz, 10RM, 10/5-Sprungtest, 5-10-5, 2,4 km), TAAA-Test je
 *                     Intervall, Cooper-Test; Klimmzug: Gruppe als vorausgewählt benannt (docs/forschung/EINBAU.md).
 *                     T14:00 und T15:00 waren Zwischenstände auf einem Arbeitszweig und wurden nie ausgeliefert.
 *   2026-12-23T16:00  Griffkraft mit 5 Jahren nur noch mit Median; Hinweis beim Wingate-Test berichtigt.
 *   2026-12-23T16:30  Kein Fremdvergleich mehr, wo die Quelle eine Altersgrenze nicht nennt (docs/forschung/EINBAU.md).
 *   2026-12-23T17:00  Belegte Bereiche zählen in der Reihenfolge so viel wie ein Abstand zur Mitte (Cooper-Test: Finnland 2011 zuerst).
 *   2026-12-23T17:30  Wo KYDON Ablauf oder Leistungsniveau gesetzt hat: nur Orientierung, mit sichtbarem Satz am Vergleich.
 *   2026-12-23T18:00  Handball-Sprung U11 bis U15 ohne Fremdvergleich (kein Stichtag); Name und Hinweise bei 5-10-5, 10RM und VO2max 70+.
 *                     Reihenfolge aus T17:00 gilt nur noch beim Cooper-Test; T17:00 und T17:30 waren Zwischenstände auf einem
 *                     Arbeitszweig und wurden nie ausgeliefert.
 *   2026-12-23T18:30  Squat Jump (Handball, Fussball) wieder als Orientierung, nur 18 bis 34 Jahre, als «Spanne aller Sportarten» benannt.
 *   2026-12-23T19:00  Wingate, Erwachsene wieder frei: Die Quelle nennt 22 bis 39 Jahre, am Original gegengelesen.
 */
export const REFERENCE_VERSION = '2026-12-23T19:00'

/** Die Standardreihe, wenn ein Eintrag keine eigene nennt. */
export const P_ANCHORS = [10, 25, 50, 75, 90, 99] as const
