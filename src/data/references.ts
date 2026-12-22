import type { ScoringDirection, Sex } from '@/types/domain'
import { P_ANCHORS, type ReferenceBand, type ReferenceEntry, type WithheldReference } from './referenceModel'
import { BASIS_REFERENCES, BASIS_WITHHELD } from './referencesBase'
import { EXTENDED_REFERENCES, EXTENDED_WITHHELD } from './referencesExtended'
import { HANDBOOK_REFERENCES } from './referencesHandbook'

/**
 * Referenzwerte aus publizierten Quellen.
 *
 * WAS SICH GEGENÜBER `norms.ts` ÄNDERT
 *
 * Die alte Belegung war eine einzige, namenlose «Population» mit
 * Perzentilstützstellen, die niemand belegt hatte. Die Quellen, die jetzt
 * vorliegen, sehen anders aus: fast alle liefern Mittelwert und
 * Standardabweichung einer klar benannten Gruppe — «Elite-MMA-Kämpfer,
 * n=?», «nicht-athletische Kontrollen», «Nationalkader Fechten». Damit ein
 * Vergleich etwas aussagt, muss die Gruppe mitgeliefert werden.
 *
 * Deshalb trägt jeder Eintrag hier:
 *   — die KOHORTE (Bevölkerung oder Athleten) und ihre Bezeichnung,
 *   — die METHODE, mit der aus dem Wert eine Einordnung wird,
 *   — die QUELLE mit Stichprobengrösse,
 *   — die DATENQUALITÄT A–D aus der Quellübersicht.
 *
 * VIER METHODEN, WEIL DIE QUELLEN VIER FORMEN HABEN
 *
 *   `mean_sd`      Mittelwert und Streuung. Daraus wird ein Perzentil über die
 *                  Normalverteilung gerechnet — eine ANNAHME, die in der
 *                  Oberfläche als solche steht. Zusätzlich wird der Abstand in
 *                  Standardabweichungen gezeigt, der ohne diese Annahme gilt.
 *   `percentiles`  Echte Stützstellen. Wird linear interpoliert, an den
 *                  Rändern geklemmt statt extrapoliert.
 *   `bands`        Publizierte Klassifikation (etwa der SJFT: «excellent» bis
 *                  «very poor»). Kein Perzentil — die Quelle gibt keines her.
 *   `anchor`       Ein einzelner belegter Bezugswert, etwa der Altersgipfel der
 *                  Griffkraft. Zeigt den Abstand dazu, mehr nicht.
 *   `median`       Der publizierte Median einer benannten Gruppe, ohne
 *                  Streuung. Daraus folgt genau eine Aussage: darüber oder
 *                  darunter, und um wie viel Prozent. KEINE Stufe — für
 *                  «Sehr gut» bräuchte es eine Verteilung, und die gibt die
 *                  Quelle nicht her. Das ist die häufigste Form, in der
 *                  grosse Register ihre Werte berichten.
 *
 * ATHLETENKOHORTEN SIND SPORTARTGEBUNDEN. Ein Wert aus einer
 * Elite-MMA-Stichprobe gilt für MMA und nicht für Rudern. Deshalb schränkt
 * `disciplineIds` ein, wo der Eintrag überhaupt angeboten wird.
 *
 * WAS HIER NICHT STEHT: alles, was die Quelle nur qualitativ sagt
 * («National > Liga signifikant», «Medaillisten besser»). Daraus lässt sich
 * kein Referenzwert bilden, und ein geschätzter wäre schlimmer als keiner.
 * Die betroffenen Zeilen stehen in `REFERENCE_GAPS` mit Grund.
 */

export type {
  ReferenceCohort,
  ReferenceMethod,
  ReferenceQuality,
  ReferenceSource,
  ReferenceBand,
  ReferenceEntry,
  WithheldReference,
} from './referenceModel'


// --- Wiederkehrende Kohortenbezeichnungen -----------------------------------

const CONTROLS = {
  de: 'Nicht-athletische Erwachsene (Kontrollgruppe)',
  en: 'Non-athletic adults (control group)',
}
const ACTIVE = {
  de: 'Aktive gesunde Erwachsene, Ø 40 Jahre',
  en: 'Active healthy adults, mean age 40',
}
const LAB_NOTE = {
  de: 'Quelle misst im Labor (Spiroergometrie). Ein Feldtestwert wie Cooper oder Beep-Test ist eine Schätzung und liegt systematisch daneben.',
  en: 'The source measures in a laboratory (spiroergometry). A field estimate such as Cooper or beep test is an approximation and deviates systematically.',
}

const BASE_REFERENCES: ReferenceEntry[] = [
  // ======================= BEVÖLKERUNG =====================================
  {
    testSlug: '*',
    metricKey: 'vo2max_ml_kg_min',
    cohort: 'population',
    cohortLabel: CONTROLS,
    sex: 'male',
    ageMin: 18,
    ageMax: 120,
    method: 'mean_sd',
    mean: 34.17,
    sd: 2.75,
    source: { study: 'VO2max Athletes vs Nonathletes (Kontrollgruppe)', n: null, license: 'published_values' },
    quality: 'B',
    protocolNote: LAB_NOTE,
  },
  {
    testSlug: '*',
    metricKey: 'vo2max_ml_kg_min',
    cohort: 'population',
    cohortLabel: CONTROLS,
    sex: 'female',
    ageMin: 18,
    ageMax: 120,
    method: 'mean_sd',
    mean: 24.15,
    sd: 5.35,
    source: { study: 'VO2max Athletes vs Nonathletes (Kontrollgruppe)', n: null, license: 'published_values' },
    quality: 'B',
    protocolNote: LAB_NOTE,
  },
  {
    testSlug: '*',
    metricKey: 'vo2max_ml_kg_min',
    cohort: 'population',
    cohortLabel: ACTIVE,
    sex: 'all',
    ageMin: 18,
    ageMax: 120,
    method: 'mean_sd',
    mean: 47.4,
    sd: 6.0,
    source: { study: 'VO2max-Schätzungsvergleich, aktive gesunde Erwachsene', n: 99, license: 'published_values' },
    quality: 'B',
  },
  // Aerobe Kapazität nach Alter: das FRIEND-Register (Peterman et al. 2019)
  // steht nur noch als Fundstelle in der Referenzbasis. Belegt waren dort nur
  // zwei Dekaden, die vier dazwischen waren fortgeschrieben — das ist keine
  // Norm, und die Nutzung der Tabelle ist nicht geklärt.

  // Griffkraft: Perzentile aus der Referenzbasis (`referencesBase.ts`) —
  // Dodds et al. 2014 bis 19 Jahre, Tomkinson et al. 2025 ab 20 nur zur
  // Orientierung. Die früheren Gipfelwerte (Dodds) und die NIH-Toolbox-Anker
  // sind entfernt: die einen ersetzt, die anderen ohne geklärte Nutzung.

  // ======================= KAMPFSPORT ======================================
  // SJFT: die Klassifikation steht jetzt in der Referenzbasis
  // (Sterkowicz-Przybycień, Fukuda & Franchini 2019, Junioren und Senioren,
  // `referencesBase.ts`). Die frühere Fassung mit zwei Grenzen und einem
  // «mittleren Bereich» ist ersetzt.
  {
    testSlug: '*',
    metricKey: 'vo2max_ml_kg_min',
    cohort: 'athlete',
    cohortLabel: { de: 'Judo — Reviewbandbreite', en: 'Judo — review range' },
    disciplineIds: ['judo'],
    sex: 'male',
    ageMin: 16,
    ageMax: 120,
    method: 'bands',
    bands: [
      { upTo: 44, label: { de: 'Unter der Reviewbandbreite', en: 'Below the review range' } },
      { upTo: 60, label: { de: 'Innerhalb der Reviewbandbreite', en: 'Within the review range' } },
      { upTo: null, label: { de: 'Oberes Bandende (Elite)', en: 'Upper end (elite)' } },
    ],
    source: { study: 'Review Physical/Physiological Characteristics Judo', n: null, license: 'published_values' },
    quality: 'B',
    protocolNote: LAB_NOTE,
  },
  {
    testSlug: '*',
    metricKey: 'vo2max_ml_kg_min',
    cohort: 'athlete',
    cohortLabel: { de: 'BJJ — Reviewbandbreite', en: 'BJJ — review range' },
    disciplineIds: ['bjj'],
    sex: 'male',
    ageMin: 16,
    ageMax: 120,
    method: 'bands',
    bands: [
      { upTo: 42, label: { de: 'Unter der Reviewbandbreite', en: 'Below the review range' } },
      { upTo: 52, label: { de: 'Innerhalb der Reviewbandbreite', en: 'Within the review range' } },
      { upTo: null, label: { de: 'Oberes Bandende (Elite)', en: 'Upper end (elite)' } },
    ],
    source: { study: 'Systematic Review BJJ', n: null, license: 'published_values' },
    quality: 'B',
    protocolNote: LAB_NOTE,
  },
  {
    testSlug: 'grip_hang_time',
    metricKey: 'durationSeconds',
    cohort: 'athlete',
    cohortLabel: {
      de: 'BJJ hochklassig — statischer Gi-Griff',
      en: 'High-level BJJ — static gi grip',
    },
    disciplineIds: ['bjj'],
    sex: 'male',
    ageMin: 16,
    ageMax: 120,
    method: 'mean_sd',
    mean: 54.4,
    sd: 13.4,
    source: { study: 'Review-Zitat aus Primärstudie, Gi Grip Endurance', n: null, license: 'published_values' },
    quality: 'C',
    protocolNote: {
      de: 'Die Quelle hält am Judogi, dieser Test an der Reckstange. Der Vergleich ist deshalb nur grob — am Gi ist die Haltezeit üblicherweise kürzer.',
      en: 'The source holds a judogi, this test uses a bar. The comparison is therefore rough — grip times on a gi are usually shorter.',
    },
  },
  {
    testSlug: '*',
    metricKey: 'vo2max_ml_kg_min',
    cohort: 'athlete',
    cohortLabel: { de: 'MMA Elite', en: 'Elite MMA' },
    disciplineIds: ['mma'],
    sex: 'male',
    ageMin: 16,
    ageMax: 120,
    method: 'mean_sd',
    mean: 63.23,
    sd: 5.5,
    source: { study: 'Anthropometric/Physiological Profile Elite MMA', n: null, license: 'published_values' },
    quality: 'C',
    protocolNote: LAB_NOTE,
  },
  {
    testSlug: 'pull_up_max_reps',
    metricKey: 'reps',
    cohort: 'athlete',
    cohortLabel: { de: 'MMA Elite', en: 'Elite MMA' },
    disciplineIds: ['mma'],
    sex: 'male',
    ageMin: 16,
    ageMax: 120,
    method: 'bands',
    // Die Quelle nennt den Mittelwert 11,2 und ein unteres Kohortenende bei
    // 8–9, aber keine Streuung. Ohne SD kein Perzentil.
    bands: [
      { upTo: 8, label: { de: 'Unter dem Kohortenbereich', en: 'Below the cohort range' } },
      { upTo: 11.2, label: { de: 'Im Kohortenbereich', en: 'Within the cohort range' } },
      { upTo: null, label: { de: 'Über dem Kohortenmittel', en: 'Above the cohort mean' } },
    ],
    source: { study: 'Anthropometric/Physiological Profile Elite MMA, Chin-up-Test', n: null, license: 'published_values' },
    quality: 'C',
  },
  {
    testSlug: 'sprint_10m',
    metricKey: 'durationSeconds',
    cohort: 'athlete',
    cohortLabel: { de: 'Karate Elite (Kumite)', en: 'Elite karate (kumite)' },
    disciplineIds: ['karate'],
    sex: 'male',
    ageMin: 16,
    ageMax: 120,
    method: 'mean_sd',
    mean: 1.97,
    sd: 0.06,
    source: { study: 'Maximal Strength/Sprint/Jump Study, Photozellen', n: null, license: 'published_values' },
    quality: 'C',
    protocolNote: {
      de: 'Quelle misst mit Lichtschranken. Handgestoppte Zeiten fallen typischerweise 0,2–0,3 s schneller aus und sind nicht direkt vergleichbar.',
      en: 'The source uses photocells. Hand-timed results are typically 0.2–0.3 s faster and not directly comparable.',
    },
  },
  {
    testSlug: 'grip_strength',
    metricKey: 'gripKg',
    cohort: 'athlete',
    cohortLabel: { de: 'Fechten, nationalteamnah (rechte Hand)', en: 'Fencing, near national team (right hand)' },
    disciplineIds: ['fencing'],
    sex: 'male',
    ageMin: 16,
    ageMax: 120,
    method: 'mean_sd',
    mean: 33.3,
    sd: 9.6,
    source: { study: 'Fitness Assessment of Fencers', n: null, license: 'published_values' },
    quality: 'C',
  },
  {
    testSlug: '*',
    metricKey: 'vo2max_ml_kg_min',
    cohort: 'athlete',
    cohortLabel: { de: 'Pencak Silat, regionale Kaderathleten', en: 'Pencak silat, regional squad athletes' },
    disciplineIds: ['pencak_silat'],
    sex: 'all',
    ageMin: 16,
    ageMax: 120,
    method: 'mean_sd',
    mean: 49.63,
    sd: 4.95,
    source: { study: 'Regionale Studien (u. a. Bumi Siliwangi)', n: null, license: 'unclear' },
    quality: 'C',
  },

  // ======================= AUSDAUER ========================================
  {
    testSlug: '*',
    metricKey: 'vo2max_ml_kg_min',
    cohort: 'athlete',
    cohortLabel: { de: 'Distanzläuferinnen (Marathon)', en: 'Female distance runners (marathon)' },
    disciplineIds: ['marathon', 'half_marathon'],
    sex: 'female',
    ageMin: 16,
    ageMax: 120,
    method: 'mean_sd',
    mean: 56.5,
    sd: 6.2,
    source: { study: 'Marathon Performance in Female Distance Runners', n: 35, license: 'published_values' },
    quality: 'B',
    protocolNote: LAB_NOTE,
  },

  // ======================= RADSPORT ========================================
  {
    testSlug: 'ramp_test_bike',
    metricKey: 'peakPowerW',
    cohort: 'athlete',
    cohortLabel: { de: 'Trainierte Radsportler (maximale Rampenleistung)', en: 'Trained cyclists (maximal aerobic power)' },
    disciplineIds: ['road_race', 'time_trial', 'track_cycling', 'mtb', 'gravel', 'triathlon_olympic', 'triathlon_70_3', 'triathlon_ironman'],
    sex: 'male',
    ageMin: 16,
    ageMax: 120,
    method: 'mean_sd',
    mean: 352,
    sd: 49,
    source: { study: 'Reliability/Validity FTP20', n: 22, license: 'published_values' },
    quality: 'B',
    protocolNote: {
      de: 'Die Quelle nennt die maximale Rampenleistung (MAP). Sie ist der Spitzenwert eines Stufentests und nicht die Schwellenleistung.',
      en: 'The source reports maximal aerobic power (MAP), the peak of a ramp test — not threshold power.',
    },
  },
  {
    testSlug: '*',
    metricKey: 'vo2max_ml_kg_min',
    cohort: 'athlete',
    cohortLabel: { de: 'Trainierte Radsportler', en: 'Trained cyclists' },
    disciplineIds: ['road_race', 'time_trial', 'track_cycling', 'mtb', 'gravel'],
    sex: 'male',
    ageMin: 16,
    ageMax: 120,
    method: 'mean_sd',
    mean: 59.4,
    sd: 5.6,
    source: { study: 'Reliability/Validity FTP20', n: 22, license: 'published_values' },
    quality: 'B',
    protocolNote: LAB_NOTE,
  },
]

/**
 * Alle Referenzwerte: der Grundbestand, die zweitgelesene Referenzbasis und
 * die Ergänzungen aus der erweiterten Quelltabelle. Eine Liste, weil die
 * Auswertung nicht wissen muss, aus welcher Datei ein Eintrag stammt — die
 * Quelle steht am Eintrag. Die Reihenfolge trägt keine Bedeutung: die
 * Auswahl (`domain/referenceSelection.ts`) ordnet selbst.
 */
export const REFERENCES: ReferenceEntry[] = [
  ...BASE_REFERENCES,
  ...BASIS_REFERENCES,
  ...EXTENDED_REFERENCES,
  ...HANDBOOK_REFERENCES,
]

/**
 * Belegte Normen ohne Fremdvergleich (Protokoll weicht ab, Lizenz offen).
 * Ohne Werte — die Auswahl nennt damit den Grund statt «keine Referenz».
 */
export const WITHHELD_REFERENCES: WithheldReference[] = [...BASIS_WITHHELD, ...EXTENDED_WITHHELD]

/** Passt eine gesperrte Norm auf diese Messung? Dieselben Regeln wie bei den Werten. */
export function withheldFor(
  testSlug: string,
  metricKey: string,
  sex: Sex | null,
  age: number | null,
  disciplineId: string | null,
): WithheldReference | null {
  const passend = WITHHELD_REFERENCES.filter(
    (w) =>
      w.testSlug === testSlug &&
      w.metricKeys.includes(metricKey) &&
      (w.sex === 'all' || w.sex === sex) &&
      age != null &&
      age >= w.ageMin &&
      age <= w.ageMax &&
      (!w.disciplineIds || (disciplineId != null && w.disciplineIds.includes(disciplineId))),
  )
  // Protokoll vor Lizenz: ein Protokollunterschied bleibt, auch wenn die Lizenz geklärt wird.
  return passend.sort((a, b) => (a.reason === b.reason ? (a.basisId < b.basisId ? -1 : 1) : a.reason === 'protocol' ? -1 : 1))[0] ?? null
}

/**
 * Zeilen der Quellübersicht, aus denen sich KEIN Referenzwert bilden liess.
 *
 * Sie stehen hier, damit die Lücke benannt ist statt zu verschwinden — und
 * damit man beim nächsten Quellenzuwachs sieht, wo etwas fehlt.
 */

/**
 * Eine Lücke in der Belegung — und was über sie bekannt ist.
 *
 * `testSlugs` und `source` sind später dazugekommen und deshalb freiwillig.
 * Sie machen den Unterschied zwischen zwei sehr verschiedenen Sätzen:
 *
 *   «Für diesen Test liegt keine Referenz vor.»
 *   «Für diesen Test gibt es eine publizierte Referenz — sie steht dort,
 *    und sie ist noch nicht eingepflegt, weil …»
 *
 * Der zweite Satz ist derselbe Befund, aber er führt weiter. Er verlangt
 * allerdings, dass die genannte Arbeit wirklich existiert: `source` trägt
 * deshalb einen DOI und keine Beschreibung aus dem Gedächtnis.
 */
export interface ReferenceGap {
  subject: string
  reason: string
  /** Für welche Tests diese Lücke gilt — dort wird sie angezeigt. */
  testSlugs?: string[]
  /** Die Arbeit, die Normwerte enthält, aber nicht eingepflegt ist. */
  source?: { study: string; doi: string }
}

export const REFERENCE_GAPS: ReferenceGap[] = [
  {
    subject: 'Counter Movement Jump — Bevölkerungsreferenz',
    reason:
      'Hildebrandt et al. 2015 (Knee Surg Sports Traumatol Arthrosc, doi:10.1007/s00167-015-3529-4) haben an 434 gesunden Personen aus Innsbruck Normwerte für den beidbeinigen CMJ nach Alter (10–14, 15–19, 20–29, 30–50) und Geschlecht erhoben und in fünf Stufen um den Mittelwert eingeteilt. Die Mittelwerte und Streuungen stehen nur in den Tabellen der Druckfassung, nicht im frei zugänglichen Volltext. Ohne diese Zahlen liesse sich eine Einordnung nur schätzen — deshalb bleibt der CMJ vorerst ohne Referenz und wird nur mit dir selbst verglichen.',
  },
  {
    subject: 'FRIEND-Register, Fahrradergometer (Kaminsky et al. 2016)',
    reason:
      'Belegt sind nur die Dekaden 20–29 und 70–79. Eine Fortschreibung dazwischen ergäbe 14 % Abfall je Dekade, die Arbeit berichtet rund 10 % — die eigene Rechnung widerspräche also der Quelle. Ausserdem bildet in dieser App kein Radtest die VO2max, sondern Leistung in Watt.',
  },
  {
    subject: 'Griffkraft Erwachsene: nur Orientierung',
    reason:
      'Ab 20 Jahren gilt Tomkinson et al. 2025 (69 Länder, Perzentile P5–P95). Die Quelle ist auf das Protokoll «sitzend, hydraulisches Dynamometer» harmonisiert, die Anleitung der App misst stehend. Das Perzentil steht deshalb nur zur Orientierung mit dem Protokollhinweis da — ohne Stufe, ohne Profil und ohne Bericht. Bis 19 Jahre gelten die Stützstellen von Dodds et al. 2014.',
  },
  {
    subject: 'FRIEND-Register, Laufband (Peterman et al. 2019)',
    reason:
      'Nur als Fundstelle geführt. Belegt waren zwei Dekaden (20–29 und 70–79), die vier dazwischen waren fortgeschrieben, und die Nutzung der Tabelle ist nicht geklärt. Die frühere Zuschreibung «ACSM/Cooper» zu VO2max-Perzentilen war in Wahrheit FRIEND 2015 und ist ebenfalls entfernt.',
  },
  {
    subject: 'SWFT: Fremdvergleich gesperrt (Protokoll)',
    reason:
      'Die Normen von Marković et al. 2022 gelten für Suplex-Würfe auf eine nach Körpermasse gewählte Puppe mit den Pausen der Quelle. Die App lässt am Partner werfen; Würfe und Index sind deshalb nicht vergleichbar. Der Wert bleibt mit dir selbst vergleichbar.',
  },
  {
    subject: 'SJFT Kadetten und Juniorinnen (Agostinho et al. 2018)',
    reason:
      'Die Klassifikationstabellen stehen unter CC BY-NC und damit nicht in einer Produktnutzung. Sie sind nur als Fundstelle geführt; für männliche Junioren ab 18 und Senioren gilt die Metaanalyse von Sterkowicz-Przybycień, Fukuda & Franchini 2019.',
  },
  {
    subject: 'Wrestling SWFT / SWPT, Medaillisten vs. Nicht-Medaillisten',
    reason:
      'Die Quelle berichtet nur Signifikanzen («National > Liga», «Medaillisten besser»), keine Mittelwerte oder Streuungen. Ohne Zahlen kein Referenzwert.',
  },
  {
    subject: 'Boxen: Schlagkraft (Peak Force, W/kg)',
    reason:
      'Für die Schlagkraft liegen inzwischen bezifferte Werte vor (Olympiaboxer Cross 3.427 ± 811 N; Elite über 3.000 N; PowerKube-Leistungen getrennt nach Schlagart und Geschlecht). Sie sind aber ausdrücklich nur innerhalb desselben Messgeräts vergleichbar — dieselbe Quelle nennt für den Jab je nach Gerät 1.212 N und 2.577 N. Ein Vergleich ohne festgehaltenes Messgerät wäre deshalb keine Einordnung, sondern ein Gerätevergleich. Der Test kommt, sobald die App Messgerät und Protokoll als Pflichtangabe am Ergebnis führen kann; bis dahin bleibt die Schlagkraft aussen vor.',
  },
  {
    subject: 'US Army Fitness Test: Kreuzheben (Maximum Deadlift)',
    reason:
      'Der Höchstwert von 350 lbs (158,8 kg) gilt für ein DREI-Wiederholungs-Maximum am Hex-Bar. Diese App führt das Einer-Maximum am Langhantel-Kreuzheben. Beide Zahlen heissen «Kreuzheben» und sind nicht dasselbe: ein Dreier-Maximum liegt rund zehn Prozent unter dem Einer-Maximum, und der Hex-Bar hebt das Ergebnis noch einmal. Der Bezugswert kommt, sobald die App das Dreier-Maximum als eigenen Test führt.',
  },
  {
    subject: 'Judogi-Klimmzug (isometrisch und dynamisch)',
    reason:
      'Die Quelle nennt Fünf-Stufen-Tabellen, die vorliegende Zusammenfassung gibt davon nur die Excellent-Schwellen wieder (Kadetten 90 s isometrisch / 32 Wiederholungen, Junioren 76 s / 31). Ohne die übrigen Stufen bliebe eine Klassifikation, die nur «Excellent» und «alles andere» kennt — dafür fehlt der App ausserdem der Test.',
  },
  {
    subject: 'Karate KSAT und Taekwondo TAAA-Test',
    reason:
      'Beide Tests sind validiert und ihre Kennwerte beziffert (KSAT: Ausbelastungszeit 896 ± 133 s). Die vorliegende Quelle beschreibt die Protokolle aber nicht in der Genauigkeit, die eine wiederholbare Anleitung braucht — und ein Test, dessen Ablauf zwei Menschen verschieden ausführen, misst die Ausführung statt der Leistung. Die VO2max-Werte der jeweiligen Kohorten sind übernommen.',
  },
  {
    subject: 'HYROX-Gesamtzeit und Triathlon-Zielzeiten',
    reason:
      'Für beide liegen umfangreiche Verteilungen vor (HYROX aus über 700.000 Ergebnissen, Triathlon nach Distanz und Altersklasse). Es sind aber Wettkampfergebnisse und keine Testwerte: Streckenprofil, Wetter, Feld und Wechselzeiten gehen mit ein. Diese App misst Tests unter festgelegten Bedingungen; eine Rennzeit als Testwert zu führen, hiesse eine Vergleichbarkeit zu behaupten, die es nicht gibt.',
  },
  {
    subject: 'Fechten: Reaktionszeit',
    reason:
      'Die Quelle beziffert den Unterschied (Elite reagiert im Mittel 66 ms schneller, d = 0,989) und die Gesamtantwortzeit eines Ausfalls (~753 ms), nennt aber keine Gruppenmittelwerte mit Streuung für die Reaktionszeit selbst. Ausserdem braucht der Test ein Reaktionsmessgerät, das die App nicht führt.',
  },
  {
    subject: 'Taekwondo TAIKT, Fechten FET, HYROX-Segmentzeiten',
    reason:
      'Die Quellen beschreiben Unterschiede zwischen Leistungsgruppen, ohne die Gruppenwerte zu beziffern. Für den FET nennt sie eine ROC-Schwelle (≥14,3 min), aber die App führt diesen Test nicht.',
  },
  {
    subject: 'Fechten 5×5-m-Shuttle und Ausfallzeit',
    reason:
      'Bezifferte Werte liegen vor (Elite 12,43 ± 0,95 s), aber das Protokoll ist ein anderes als der 5-10-5-Shuttle dieser App. Ein Vergleich wäre eine stille Protokollverwechslung.',
  },
  {
    subject: 'Pencak Silat Agility 5,63 ± 0,28 s',
    reason:
      'Die Quelle nennt kein bestimmtes Protokoll («Standard Agility-/Shuttle-Protokoll»). Ohne bekanntes Protokoll ist die Zahl nicht zuordenbar.',
  },
  {
    subject: 'Marathon: VO2max nach Zielzeitband',
    reason:
      'Die Bänder sind beschrieben, die zugehörigen VO2max-Werte nicht beziffert.',
  },
  {
    subject: 'Tactical: Behördentests',
    reason:
      'Die Quelle hält ausdrücklich fest, dass es keinen einheitlichen Standardtest gibt und Anforderungen je Organisation festgelegt werden.',
  },
  // --- Belegte Lücken: die Norm existiert, die Zahlen fehlen ---------------
  // Recherchiert über PubMed. Jeder Eintrag trägt einen DOI, damit die Angabe
  // nachprüfbar ist und nicht aus dem Gedächtnis stammt.
  {
    subject: 'Beep-Test (20 m Shuttle Run) — internationale Kinder- und Jugendnormen',
    testSlugs: ['beep_test_20m'],
    reason:
      'Für den 20-m-Shuttle-Run gibt es die grösste Normerhebung, die dieser Katalog kennt: 1.142.026 Kinder und Jugendliche von 9 bis 17 Jahren aus 50 Ländern, mit geschlechts- und altersgetrennten Zentilen. Die Zentiltabellen stehen nur in der Druckfassung; ein frei zugänglicher Volltext liegt nicht vor. Abgeschriebene oder geschätzte Zentile wären erfundene Werte mit einem echten Quellennamen darüber — das ist schlimmer als eine Lücke. Die Norm gilt ausserdem nur bis 17 Jahre; für Erwachsene beantwortet sie die Frage nicht.',
    source: {
      study:
        'Tomkinson et al. 2017, Br J Sports Med 51(21):1545–1554 — internationale 20-m-Shuttle-Run-Normen, n = 1.142.026',
      doi: '10.1136/bjsports-2016-095987',
    },
  },
  {
    subject: 'Sprint 20/30 m — Normen nur für männliche Nachwuchsspieler',
    testSlugs: ['sprint_10m', 'sprint_20m', 'sprint_30m', 'sprint_40yd'],
    reason:
      'Zentile für 5 m und 30 m liegen vor, erhoben an 1.745 Datenpunkten männlicher Nachwuchsspieler (U11–U19) im Fussball. Die Arbeit zeigt zudem, dass die biologische Reife das Ergebnis stärker verschiebt als das Lebensalter: eine Norm nach Lebensalter ordnet spät entwickelte Jugendliche systematisch falsch ein. Eine Zentiltabelle einer Nachwuchs-Kohorte auf alle Sprinter zu übertragen, wäre eine Aussage über Menschen, die die Quelle nicht deckt.',
    source: {
      study:
        'Ruf et al. 2024, Pediatr Exerc Sci 36(4):192–200 — Sprintzentile nach chronologischem und skelettalem Alter',
      doi: '10.1123/pes.2023-0186',
    },
  },
  {
    subject: 'Kraftdreikampf (Kniebeuge, Bankdrücken, Kreuzheben) — keine belegte Normerhebung',
    testSlugs: ['back_squat_1rm', 'bench_press_1rm', 'deadlift_1rm'],
    reason:
      'Gesucht wurde nach einer publizierten Normerhebung für das Einer-Maximum dieser drei Übungen an einer benannten Gruppe. Gefunden wurde nur eine Arbeit zu Para-Powerlifting, die Wettkampfdaten auswertet — ein anderer Sport mit anderen Klassen und anderem Bankdrück-Protokoll. Die grossen frei zugänglichen Bestände (Wettkampfdatenbanken) sind Register von Wettkämpfern, keine Erhebung an einer beschriebenen Grundgesamtheit: wer dort steht, hat sich zum Wettkampf angemeldet. Ein Perzentil daraus sagt, wo jemand unter Wettkämpfern steht, und nicht, wo er steht — solange das nicht danebensteht, wäre es irreführend.',
    source: {
      study:
        'Latella et al. 2026, Int J Sports Physiol Perform — normative Kraftwerte im Para-Powerlifting (anderer Sport, hier nicht übertragbar)',
      doi: '10.1123/ijspp.2026-0062',
    },
  },
  {
    subject: 'Rudern 2000 m — keine publizierte Normerhebung gefunden',
    testSlugs: ['row_2000m', 'row_1000m', 'ski_erg_1000m'],
    reason:
      'Eine Suche nach Referenzwerten für die 2000-m-Ergometerzeit an einer benannten Gruppe blieb ohne Treffer. Was es gibt, sind Herstellerranglisten: grosse Bestände selbst eingetragener Zeiten ohne Prüfung, ohne beschriebene Grundgesamtheit und mit einer offensichtlichen Verzerrung — wer eine schlechte Zeit rudert, trägt sie seltener ein. Daraus ein Perzentil zu bilden hiesse, eine Selbstauswahl als Bevölkerung auszugeben.',
  },
]

// --- Auswertung --------------------------------------------------------------

/** Normalverteilung, kumulativ. Abramowitz & Stegun 7.1.26. */
function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const d = 0.3989422804014327 * Math.exp((-z * z) / 2)
  const p =
    d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return z >= 0 ? 1 - p : p
}

export interface ReferenceComparison {
  entry: ReferenceEntry
  /** 0–100, nur bei `mean_sd` und `percentiles`. Nie bei Einträgen nur zur Orientierung. */
  percentile: number | null
  /**
   * Nur bei `orientationOnly`: das Perzentil der Quelle, das keine Stufe und
   * kein Profil trägt. Steht getrennt, damit kein Verbraucher es versehentlich
   * als Einordnung liest.
   */
  orientationPercentile?: number | null
  /**
   * Abstand zum Mittelwert in Standardabweichungen, VORZEICHENRICHTIG ZUR
   * LEISTUNG: positiv heisst besser als der Gruppenmittelwert, auch bei
   * Tests, bei denen ein kleinerer Wert besser ist.
   */
  sdFromMean: number | null
  /** Nur bei `bands`. */
  band: ReferenceBand | null
  /** Nur bei `anchor`: Anteil am Bezugswert in Prozent. */
  percentOfAnchor: number | null
  /**
   * Nur bei `median`: Abstand zum Median in Prozent, vorzeichenrichtig zur
   * Leistung. Positiv heisst besser als die Hälfte der Gruppe, auch bei
   * Tests, bei denen ein kleinerer Wert besser ist.
   */
  percentFromMedian: number | null
}

function matches(
  entry: ReferenceEntry,
  testSlug: string,
  metricKey: string,
  sex: Sex | null,
  age: number | null,
  disciplineId: string | null,
): boolean {
  if (entry.metricKey !== metricKey) return false
  if (entry.testSlug !== '*' && entry.testSlug !== testSlug) return false
  if (entry.sex !== 'all' && entry.sex !== sex) return false
  // Ohne Alter nur Referenzen ohne Altersgrenze — nie ein Ersatzwert.
  if (age == null) {
    if (entry.ageMin > 0 || entry.ageMax < 120) return false
  } else if (age < entry.ageMin || age > entry.ageMax) return false
  if (entry.disciplineIds && (disciplineId == null || !entry.disciplineIds.includes(disciplineId))) {
    return false
  }
  return true
}

/**
 * Alle passenden Vergleiche zu einem Messwert.
 *
 * Gibt bewusst eine Liste zurück: Bevölkerung und Athletenkohorte sind zwei
 * Antworten auf zwei verschiedene Fragen («Wo stehe ich im Alltag?» und «Wie
 * weit ist es bis zum Wettkampfniveau?»). Die Oberfläche zeigt beide.
 */
export function compareToReferences(
  testSlug: string,
  metricKey: string,
  value: number | null,
  passedDirection: ScoringDirection,
  sex: Sex | null,
  age: number | null,
  disciplineId: string | null,
): ReferenceComparison[] {
  if (value == null || !Number.isFinite(value)) return []

  return REFERENCES.filter((entry) => matches(entry, testSlug, metricKey, sex, age, disciplineId)).map(
    (entry) => {
      // Die Richtung der Quelle gilt vor der übergebenen; sie stimmen überein
      // (Prüffall), aber der Eintrag weiss es genauer.
      const direction = entry.direction ?? passedDirection
      let percentile: number | null = null
      let sdFromMean: number | null = null
      let band: ReferenceBand | null = null
      let percentOfAnchor: number | null = null
      let percentFromMedian: number | null = null

      if (entry.method === 'mean_sd' && entry.mean != null && entry.sd) {
        // Vorzeichen zur Leistung drehen: bei «kleiner ist besser» liegt ein
        // Wert UNTER dem Mittel über dem Mittel im Sinne der Leistung.
        const raw = (value - entry.mean) / entry.sd
        sdFromMean = direction === 'lower_is_better' ? -raw : raw
        // Modellperzentil (Normalverteilung angenommen): nie P0 oder P100.
        percentile = Math.min(99, Math.max(1, normalCdf(sdFromMean) * 100))
      } else if (entry.method === 'percentiles' && entry.values) {
        percentile = interpolate(entry.values, value, entry.percentileAnchors)
      } else if (entry.method === 'bands' && entry.bands) {
        const v = roundTo(value, entry.bandRounding)
        band = entry.bands.find((b) => b.upTo == null || v <= b.upTo) ?? null
      } else if (entry.method === 'anchor' && entry.anchor) {
        percentOfAnchor = (value / entry.anchor) * 100
      } else if (entry.method === 'median' && entry.median) {
        const raw = ((value - entry.median) / entry.median) * 100
        percentFromMedian = direction === 'lower_is_better' ? -raw : raw
      }

      if (entry.orientationOnly) {
        // Nur zur Orientierung: das Perzentil wandert in ein eigenes Feld.
        // Stufe, Profil und Bericht lesen `percentile` — dort steht nichts.
        return { entry, percentile: null, orientationPercentile: percentile, sdFromMean: null, band: null, percentOfAnchor: null, percentFromMedian: null }
      }
      return { entry, percentile, sdFromMean, band, percentOfAnchor, percentFromMedian }
    },
  )
}

/**
 * Auf das Raster der Quelle runden, über ganze Rasterschritte, damit 15,925
 * bei 0,01 sicher 15,93 wird (und nicht 15,92 durch Gleitkommareste).
 */
export function roundTo(value: number, step: number | undefined): number {
  if (!step) return value
  const decimals = Math.max(0, Math.ceil(-Math.log10(step) - 1e-9))
  const steps = Math.round(Number((value / step).toFixed(9)))
  return Number((steps * step).toFixed(decimals))
}

/**
 * Lineare Interpolation zwischen Stützstellen.
 *
 * Nur im belegten Bereich: unterhalb der ersten und oberhalb der letzten
 * Stützstelle sagt die Quelle nichts, dort gibt es kein Perzentil. Klemmen
 * hiesse, einen Randwert als gemessene Einordnung auszugeben.
 */
function interpolate(values: number[], value: number, points?: number[]): number | null {
  const scale = points ?? (P_ANCHORS as readonly number[])
  const anchors = values.map((v, i) => ({ value: v, percentile: scale[i] as number }))
  const sorted = [...anchors].sort((a, b) => a.value - b.value)
  const lower = [...sorted].reverse().find((a) => a.value <= value)
  const upper = sorted.find((a) => a.value >= value)
  if (!lower || !upper) return null
  if (upper.value === lower.value) return Math.max(lower.percentile, upper.percentile)
  const share = (value - lower.value) / (upper.value - lower.value)
  return lower.percentile + share * (upper.percentile - lower.percentile)
}

/**
 * Die belegten Lücken zu einem Test.
 *
 * Damit steht am Test nicht nur «keine Referenz vorhanden», sondern auch,
 * ob es eine Norm gibt und warum sie nicht eingepflegt ist. Der Unterschied
 * ist gross: das eine ist ein Ende, das andere ein Hinweis, wo es weitergeht.
 */
export function gapsForTest(testSlug: string): ReferenceGap[] {
  return REFERENCE_GAPS.filter((gap) => gap.testSlugs?.includes(testSlug))
}
