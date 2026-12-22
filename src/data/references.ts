import type { ScoringDirection, Sex } from '@/types/domain'
import { quarterOf, shownOf, type GroupCenter, type Quarter, type ShownReference } from '../domain/groupSize.ts'
import { type ReferenceBand, type ReferenceEntry, type WithheldReference } from './referenceModel.ts'
import { BASIS_REFERENCES, BASIS_WITHHELD } from './referencesBase.ts'
import { EXTENDED_WITHHELD } from './referencesExtended.ts'
import { WITHDRAWN_WITHHELD } from './referencesWithdrawn.ts'

// Endung `.ts`, weil `scripts/checkReferenceBase.mjs` den Bestand direkt mit Node lädt.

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
 * SECHS METHODEN, WEIL DIE QUELLEN SECHS FORMEN HABEN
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
 *   `mean`         Mittelwert (und Streuung) einer benannten Gruppe, bei der
 *                  ein gerechnetes Perzentil nicht zulässig ist. Gezeigt wird
 *                  der Abstand zum Mittel in Prozent, KEINE Stufe.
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

/**
 * Grundbestand. Nach der Quellenprüfung vom 22.12.2026 steht hier nur noch,
 * was sie nicht beanstandet hat; alles übrige ist zurückgezogen und mit Grund
 * in `referencesWithdrawn.ts` geführt. Griffkraft und SJFT kommen aus der
 * Referenzbasis (`referencesBase.ts`).
 */
const BASE_REFERENCES: ReferenceEntry[] = []

/**
 * Alle Referenzwerte: der Grundbestand und die zweitgelesene Referenzbasis.
 * Eine Liste, weil die Auswertung nicht wissen muss, aus welcher Datei ein
 * Eintrag stammt — die Quelle steht am Eintrag. Die Reihenfolge trägt keine
 * Bedeutung: die Auswahl (`domain/referenceSelection.ts`) ordnet selbst.
 */
export const REFERENCES: ReferenceEntry[] = [...BASE_REFERENCES, ...BASIS_REFERENCES]

/**
 * Normen ohne Fremdvergleich (Protokoll weicht ab, Lizenz offen, zurückgezogen).
 * Ohne Werte — die Auswahl nennt damit den Grund statt «keine Referenz».
 */
export const WITHHELD_REFERENCES: WithheldReference[] = [...BASIS_WITHHELD, ...EXTENDED_WITHHELD, ...WITHDRAWN_WITHHELD]

// Protokoll vor Lizenz: ein Protokollunterschied bleibt, auch wenn die Lizenz geklärt wird.
const GRUND_RANG: Record<WithheldReference['reason'], number> = { protocol: 0, license: 1, age: 2, sample: 3, data_doubt: 4, review: 5 }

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
  return passend.sort((a, b) => GRUND_RANG[a.reason] - GRUND_RANG[b.reason] || (a.basisId < b.basisId ? -1 : 1))[0] ?? null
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
    subject: 'Counter Movement Jump: nur je Messverfahren',
    reason:
      'Verglichen wird nur bei gleichem Messverfahren: Kontaktmatte ab 21 Jahren (Koivunen et al. 2026, Abstand zum Mittel), optische Messung für Nachwuchs von 12 bis 15 Jahren (Lesinski et al. 2020, Orientierung). Für Kraftmessplatte, Video und Reichhöhe gibt es keine freigegebene Quelle. Die Normwerte von Hildebrandt et al. 2015 (doi:10.1007/s00167-015-3529-4) stehen nur in den Tabellen der Druckfassung.',
  },
  {
    subject: 'FRIEND-Register, Fahrradergometer (Kaminsky et al. 2016)',
    reason:
      'Belegt sind nur die Dekaden 20–29 und 70–79. Eine Fortschreibung dazwischen ergäbe 14 % Abfall je Dekade, die Arbeit berichtet rund 10 % — die eigene Rechnung widerspräche also der Quelle. Für die gemessene VO2max auf dem Fahrrad gilt nur Houtkamp et al. 2026 (55–75 Jahre).',
  },
  {
    subject: 'Griffkraft Erwachsene: nur Orientierung',
    reason:
      'Ab 20 Jahren gilt Tomkinson et al. 2025 (69 Länder, Perzentile P5–P95). Die Quelle ist auf das Protokoll «sitzend, hydraulisches Dynamometer» harmonisiert, das Gerät erfasst die App nicht. Das Perzentil steht deshalb nur bei sitzender Messung und nur zur Orientierung da — ohne Stufe, ohne Profil und ohne Bericht. Stehend mit gestrecktem Arm gilt Pratt et al. 2021 (Irland), ebenfalls zur Orientierung. Stehend mit gebeugtem Ellbogen, die Haltung der Anleitung, passt zu keiner geprüften Quelle. Unter 20 Jahren nennt Dodds et al. 2014 Werte nur für genau 5, 10 und 15 Jahre; dazwischen gibt es keinen Vergleich.',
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
      'Der Höchstwert der Tabelle hängt von Altersklasse und Spalte ab und gilt für ein DREI-Wiederholungs-Maximum am Hex-Bar. Diese App führt das Einer-Maximum am Langhantel-Kreuzheben. Beide Zahlen heissen «Kreuzheben» und sind nicht dasselbe: ein Dreier-Maximum liegt rund zehn Prozent unter dem Einer-Maximum, und der Hex-Bar hebt das Ergebnis noch einmal. Der Bezugswert kommt, sobald die App das Dreier-Maximum als eigenen Test führt.',
  },
  {
    subject: 'Judogi-Klimmzug (isometrisch und dynamisch)',
    reason:
      'Die Quelle nennt Fünf-Stufen-Tabellen (Agostinho et al. 2018), steht aber unter CC BY-NC und damit nicht in einer Produktnutzung. Der Test bleibt mit dir selbst vergleichbar.',
  },
  {
    subject: 'Karate KSAT und Taekwondo TAAA-Test',
    reason:
      'Beide Tests sind validiert und ihre Kennwerte beziffert. Die vorliegende Quelle beschreibt die Protokolle aber nicht in der Genauigkeit, die eine wiederholbare Anleitung braucht — und ein Test, dessen Ablauf zwei Menschen verschieden ausführen, misst die Ausführung statt der Leistung.',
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
      'Die Quellen beschreiben Unterschiede zwischen Leistungsgruppen, ohne die Gruppenwerte zu beziffern.',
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
      'Für den 20-m-Shuttle-Run gibt es die grösste Normerhebung, die dieser Katalog kennt: 1.142.026 Kinder und Jugendliche von 9 bis 17 Jahren aus 50 Ländern, mit geschlechts- und altersgetrennten Zentilen. Die Zentiltabellen stehen nur in der Druckfassung; ein frei zugänglicher Volltext liegt nicht vor. Abgeschriebene oder geschätzte Zentile wären erfundene Werte mit einem echten Quellennamen darüber — das ist schlimmer als eine Lücke. Die Norm gilt ausserdem nur bis 17 Jahre; für Erwachsene beantwortet sie die Frage nicht. Für 10 bis 18 Jahre zeigt die App stattdessen Werte von Schulkindern aus Galicien, nur zur Orientierung.',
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
    subject: 'Kniebeuge, Bankdrücken, Kreuzheben: Vergleich nur mit dem Wettkampffeld',
    testSlugs: ['back_squat_1rm', 'bench_press_1rm', 'deadlift_1rm'],
    reason:
      'Die hinterlegten Werte stammen aus Wettkampfergebnissen im Kraftdreikampf ohne Stützausrüstung (OpenPowerlifting, eigene Auswertung, jede Person einmal). Sie sagen, wo jemand unter Angetretenen steht, nicht in der Bevölkerung und nicht unter Trainierenden allgemein. Sie erscheinen deshalb nur mit Sportart Kraftdreikampf ab 20 Jahren, für ein im Wettkampf gehobenes Einer-Maximum. Die Tabellen von van den Hoek et al. 2024 zählen Wettkampfeinträge und dieselbe Person mehrfach; sie werden nicht mehr verglichen. Für alle anderen fehlt eine freie, passende Quelle.',
    source: {
      study:
        'van den Hoek et al. 2024, J Sci Med Sport 27:734 — Perzentile aus Wettkampfeinträgen im Kraftdreikampf ohne Ausrüstung',
      doi: '10.1016/j.jsams.2024.07.005',
    },
  },
  {
    subject: 'Rudern 2000 m — keine allgemeine Norm gefunden',
    testSlugs: ['row_2000m', 'row_1000m', 'ski_erg_1000m'],
    reason:
      'Frei nutzbar sind nur zwei kleine Gruppen: Vereinsruderer von 15 bis 18 Jahren aus Ungarn und Teilnehmer einer internationalen Regatta. Die App zeigt deren Mittelwert, wo Alter, Geschlecht und Niveau passen. Eine Norm für alle anderen fehlt. Was es sonst gibt, sind Herstellerranglisten: grosse Bestände selbst eingetragener Zeiten ohne Prüfung, ohne beschriebene Grundgesamtheit und mit einer offensichtlichen Verzerrung — wer eine schlechte Zeit rudert, trägt sie seltener ein. Daraus ein Perzentil zu bilden hiesse, eine Selbstauswahl als Bevölkerung auszugeben.',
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
  /** Nur bei `mean`: Abstand zum Gruppenmittel in Prozent, vorzeichenrichtig zur Leistung. */
  percentFromMean?: number | null
  /**
   * Nur bei `percentiles`, wenn sich kein Perzentil angeben lässt: der Wert
   * liegt ausserhalb der belegten Reihe (`to: null` = über dem höchsten,
   * `from: null` = unter dem tiefsten Perzentil) oder zwischen den Nachbarn
   * einer gesperrten Stützstelle. Trägt keine Stufe.
   */
  percentileRange?: { from: number | null; to: number | null } | null
  /** Was die Grösse der Gruppe zu zeigen erlaubt; `null`: nichts, dann sind auch alle übrigen Angaben leer. */
  shown: ShownReference | null
  /** Nur unter 50 Personen: der Mittelpunkt der Gruppe allein, ohne Abstand und ohne Rang. */
  smallSample?: GroupCenter | null
  /** Unter 120 Personen: der Wert liegt im 95-%-Intervall des Medians. Dann steht kein Abstand da. */
  nearCenter?: boolean
  /** Nur bei `fieldRanking` ab 120 Personen: Viertel innerhalb des Wettkampffelds. */
  quarter?: Quarter | null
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
  // Niveau, Position oder Messmethode kennt diese Suche nicht — dann kein Treffer.
  if (entry.requires) return false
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

  return REFERENCES.filter((entry) => matches(entry, testSlug, metricKey, sex, age, disciplineId)).map((entry) =>
    compareToEntry(entry, value, passedDirection),
  )
}

/**
 * Der Vergleich eines Messwerts mit genau einer Referenz — ob sie zur Person
 * passt, ist schon entschieden. Was dabei herauskommt, begrenzt die Grösse der
 * Gruppe (`domain/groupSize.ts`); alle Anzeigen lesen nur dieses Ergebnis.
 */
export function compareToEntry(entry: ReferenceEntry, measured: number, passedDirection: ScoringDirection): ReferenceComparison {
  const value = entry.valueFloor ? Math.floor(Number((measured / entry.valueFloor).toFixed(9))) * entry.valueFloor : measured
  // Die Richtung der Quelle gilt vor der übergebenen; sie stimmen überein
  // (Prüffall), aber der Eintrag weiss es genauer.
  const lower = (entry.direction ?? passedDirection) === 'lower_is_better'
  const shown = shownOf(entry)
  const result: ReferenceComparison = {
    entry, shown, percentile: null, percentileRange: null, sdFromMean: null, band: null, percentOfAnchor: null, percentFromMedian: null, percentFromMean: null,
  }
  if (!shown) return result
  const ci = shown.tier === 'orientation' || shown.tier === 'median' ? entry.medianCi : undefined
  if (ci) result.nearCenter = value >= ci[0] && value <= ci[1]
  if (shown.tier === 'orientation') return { ...result, smallSample: shown.center }

  let percentile: number | null = null
  if (entry.method === 'mean_sd' && entry.mean != null && entry.sd) {
    // Steht nicht im Bestand (Bauprüfung): aus Mittel und Streuung wird kein Perzentil gerechnet.
    // Vorzeichen zur Leistung drehen: bei «kleiner ist besser» liegt ein
    // Wert UNTER dem Mittel über dem Mittel im Sinne der Leistung.
    const raw = (value - entry.mean) / entry.sd
    result.sdFromMean = lower ? -raw : raw
    // Modellperzentil (Normalverteilung angenommen): nie P0 oder P100.
    percentile = Math.min(99, Math.max(1, normalCdf(result.sdFromMean) * 100))
  } else if (shown.percentiles.length) {
    const place = placeInPercentiles(shown.percentiles, value, entry.withheldAnchors)
    if (shown.tier === 'quartiles') {
      // Quartile sagen, in welchem Viertel der Wert liegt, nicht wo darin.
      const quarter = place.percentile == null ? null : quarterOf(place.percentile)
      result.percentileRange = quarter == null ? place.range : { from: quarter === 1 ? null : (quarter - 1) * 25, to: quarter === 4 ? null : quarter * 25 }
    } else {
      percentile = place.percentile
      result.percentileRange = place.range
    }
    if (entry.fieldRanking) {
      // Unter dem tiefsten und über dem höchsten Perzentil liegt das äusserste Viertel.
      const range = result.percentileRange
      result.quarter = percentile != null ? quarterOf(percentile) : range?.from != null ? quarterOf(range.from) : range?.to != null ? 1 : null
    }
  } else if (shown.bands.length) {
    const v = roundTo(value, entry.bandRounding)
    result.band = shown.bands.find((b) => b.upTo == null || v <= b.upTo) ?? null
  } else if (entry.method === 'anchor' && entry.anchor) {
    result.percentOfAnchor = (value / entry.anchor) * 100
  } else if (shown.center?.value && !result.nearCenter) {
    const raw = ((value - shown.center.value) / shown.center.value) * 100
    result[shown.center.kind === 'median' ? 'percentFromMedian' : 'percentFromMean'] = lower ? -raw : raw
  }

  // Nur zur Orientierung: das Perzentil wandert in ein eigenes Feld.
  // Stufe, Profil und Bericht lesen `percentile` und `band` — dort steht nichts.
  if (entry.orientationOnly) return { ...result, percentile: null, orientationPercentile: percentile, sdFromMean: null, band: null }
  return { ...result, percentile }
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
 * Platz eines Werts in der Perzentilreihe: lineare Interpolation zwischen
 * Stützstellen, die in der Quelle benachbart sind.
 *
 * Nur im belegten Bereich: unterhalb der ersten und oberhalb der letzten
 * Stützstelle sagt die Quelle nichts, dort gibt es kein Perzentil. Klemmen
 * hiesse, einen Randwert als gemessene Einordnung auszugeben. Dasselbe gilt
 * über eine gesperrte Stützstelle hinweg. In beiden Fällen steht statt des
 * Perzentils der Bereich da, der belegt ist («über P90»).
 */
function placeInPercentiles(
  shown: ShownReference['percentiles'], value: number, withheld: number[] | undefined,
): { percentile: number | null; range: ReferenceComparison['percentileRange'] } {
  const anchors = shown.map(({ p, value: v }) => ({ value: v, percentile: p }))
  const sorted = [...anchors].sort((a, b) => a.value - b.value)
  const lower = [...sorted].reverse().find((a) => a.value <= value)
  const upper = sorted.find((a) => a.value >= value)
  if (!lower || !upper) {
    const edge = (lower ?? upper)?.percentile
    if (edge == null) return { percentile: null, range: null }
    // Welche Seite das ist, sagen die Perzentile selbst — auch bei «kleiner ist besser».
    const top = edge === Math.max(...anchors.map((a) => a.percentile))
    return { percentile: null, range: top ? { from: edge, to: null } : { from: null, to: edge } }
  }
  if (upper.value === lower.value) return { percentile: Math.max(lower.percentile, upper.percentile), range: null }
  const from = Math.min(lower.percentile, upper.percentile)
  const to = Math.max(lower.percentile, upper.percentile)
  if (withheld?.some((p) => p > from && p < to)) return { percentile: null, range: { from, to } }
  const share = (value - lower.value) / (upper.value - lower.value)
  return { percentile: lower.percentile + share * (upper.percentile - lower.percentile), range: null }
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
