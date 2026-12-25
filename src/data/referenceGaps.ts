/**
 * Zeilen der Quellübersicht, aus denen sich KEIN Referenzwert bilden liess.
 *
 * Sie stehen hier, damit die Lücke benannt ist statt zu verschwinden — und
 * damit man beim nächsten Quellenzuwachs sieht, wo etwas fehlt.
 *
 * Eigene Datei: Gebraucht werden sie nur am Test, nicht beim Start.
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
