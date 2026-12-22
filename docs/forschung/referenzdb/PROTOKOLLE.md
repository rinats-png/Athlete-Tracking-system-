# Messbedingungen der fünf Datensätze und Passung zu den KYDON-Tests

Stand 22.12.2026, KI-Lesung, nicht menschlich geprüft. Stufen nach [STATISTIKPLAN.md](STATISTIKPLAN.md) §9.
Spalte «gelesen»: **V** = selbst gelesen, Volltext; **A** = nur Abstract; **D** = Datei oder Datensatzseite selbst geprüft; **–** = nicht erreichbar.
«Eigene Rechnung» heisst: aus der Datei berechnet, steht so in keiner Quelle.

## Kurzfassung

| Test-ID | Datensatz | Urteil | Wichtigste Bedingung |
|---|---|---|---|
| `sprint_10m`, `sprint_20m`, `sprint_30m` | Olympiatoppen | `variante` | Lichtschranke, Start 0,5 m dahinter; **die Datensatzzeiten enthalten 0,5 s Zuschlag** |
| `flying_sprint_20m` | Olympiatoppen, Abschnitt 20–40 m | `variante` | Anlauf genau 20 m; der Zuschlag hebt sich auf |
| `sprint_10m`, `sprint_20m` | Jugendfussball | `variante` | Start 1 m hinter der Schranke, Kunstrasen, Fussballschuhe |
| `countermovement_jump` | Jugendfussball | `variante` | Kraftplatte, Hände an der Hüfte, bester von 3 |
| kein KYDON-Test (505) | Jugendfussball | `nicht` | `shuttle_5_10_5` ist ein anderer Test |
| `countermovement_jump` | Kozinc | `variante` | Kraftplatte über Impuls, Hände an der Hüfte, **Mittel aus 3** |
| `swim_50m`, `swim_100m`, `swim_400m`, `swim_100m_backstroke`, `_breaststroke`, `_butterfly` | Born 2022 | `wettkampffeld` | Wettkampfzeit, 25-m-Bahn, Alter nach Jahrgang |
| `back_squat_1rm`, `bench_press_1rm`, `deadlift_1rm` | OpenPowerlifting | `wettkampffeld` | im Wettkampf gültig gewertet, Raw, eine Wiederholung, gewogen |

`direkt` erreicht keiner der fünf Datensätze.

## 1. Sprint Olympiatoppen (10.18710/PJONBM)

Massgebend ist Haugen, Breitschädel, Seiler 2019, PLOS ONE, [10.1371/journal.pone.0215551](https://doi.org/10.1371/journal.pone.0215551) («PLOS»): gleiche 666 Personen, und die Arbeit nennt
diese Ablage als Datenquelle. Die README nennt stattdessen die Arbeit zu Handball und Basketball (10.1123/ijspp.2019-0180, 298 Männer); die Datei enthält nur 18 Handballer und 10 Basketballer.

| Merkmal | Befund | Fundstelle | gelesen |
|---|---|---|---|
| Personen | 666 (Text: 235 Frauen, 431 Männer; Tabelle 1 und Datei: 246 und 420, Widerspruch in der Quelle), 23 Sportarten, norwegische Nationalmannschaften, 128 mit WM- oder Olympiamedaille | PLOS, Methods | V |
| Alter | 15,6 bis 39,4 Jahre, 84 Personen unter 18 | Datei, eigene Rechnung | D |
| Zeitraum | 1995–2018; Messjahr je Zeile fehlt | PLOS, Methods; Datei | V, D |
| Startart | Stand, Start aus eigenem Antrieb nach Freigabe | PLOS, Methods | V |
| Auslöser 1995–2011 | Matte 60 × 60 cm unter der Bahn an der Startlinie; Zeit läuft, wenn der **vordere Fuss abhebt** | PLOS, Methods | V |
| Auslöser ab Januar 2011 | Einzelschranke **60 cm vor der Startlinie, 50 cm hoch** | PLOS, Methods | V |
| Alt gegen neu | 40 m: 0,00 ± 0,02 s Unterschied (n = 50) | PLOS, Methods | V |
| **Zuschlag** | **Zu allen Zeiten wurden 0,5 s addiert** (Umrechnung auf «erste Bewegung»); alle dargestellten Zeiten entsprechen Blockstart ohne Reaktionszeit | PLOS, Methods | V |
| Zuschlag auch in der Datei | Ja: Mittel der Datei = Tabelle 1 der Arbeit (Ski alpin Männer 2,04 / 3,30 / 4,48 / 5,64 s) | Datei gegen PLOS Tab. 1 | V, D |
| Zwischenzeiten | Schranken alle 10 m; bis 2011 geteilter Strahl (130 und 150 cm), danach Doppelstrahl | PLOS, Methods | V |
| Bahn | Halle, 40 m, Mondotrack FTS 8 mm | PLOS, Methods | V |
| Schuhe | unklar, in den gelesenen Methoden nicht gefunden | PLOS | V |
| Versuche | alle 3–5 min bis kein Fortschritt mehr; verwendet wird der beste Lauf, je Person einer | PLOS, Methods | V |
| Messfehler | Variationskoeffizient der Sprintzeiten 0,6–2,4 % | PLOS, Methods | V |
| Datenfehler | Eine Zeile mit unmöglicher Zeit, nach Plan ausgeschlossen; bleiben 665 | Datei | D |

**Unterschied zum KYDON-Start.** Die Bibliothek (`testProcedureLibrary.ts`) verlangt bei Lichtschranken: Start **0,5 m hinter der ersten Schranke**. 0,3 m kommt im KYDON-Protokoll nicht vor.

| Vergleich | Grösse | Fundstelle | gelesen |
|---|---|---|---|
| Datei gegen gemessene Zeit | Datei 0,50 s langsamer | PLOS, Methods | V |
| 60 cm (Datei ab 2011) gegen 50 cm (KYDON) | nicht untersucht; nach den Werten der nächsten Zeile grob 0,01–0,02 s schneller (eigene Schätzung) | – | – |
| Startabstand 0,3 / 0,5 / 1,0 m | 5 m in 1,09 / 1,05 / 0,98 s (13 Sportstudenten, Schranke 1 m hoch) | Altmann 2015, 10.1519/jsc.0000000000000865 | A |
| Schranke auf der Startlinie gegen Fussablösung | 0,27 gegen 0,69 s schneller als Blockstart mit Schuss über 40 m, also rund 0,42 s auseinander | Haugen 2012, 10.1519/jsc.0b013e318226030b | A |
| Korrekturfaktoren ab 0,5 m Startabstand | vorhanden, Zahlen nur im Volltext | Haugen 2015, 10.1123/ijspp.2014-0415 | A; Volltext – |
| Startverfahren allgemein | Unterschiede können ein Vielfaches jahrelanger Trainingsfortschritte sein | Haugen & Buchheit 2016, 10.1007/s40279-015-0446-0 | A; Volltext – |

**Urteil `sprint_10m`, `sprint_20m`, `sprint_30m`: `variante`.** Ein KYDON-Wert darf nie gegen die Zeiten der Datei gestellt werden, wie sie dort stehen: Er wirkte rund 0,5 s zu gut. Bedingungen:
1. Lichtschranke, erste Schranke 0,5 m vor der Startlinie, Stand, ohne Anlauf. Andere Abstände, Handzeit und Zeit-Apps: `nicht`.
2. Vom Datensatzwert werden genau 0,50 s abgezogen (Rücknahme des dokumentierten Zuschlags) und das wird angezeigt. Im Statistikplan ist dieser Schritt nicht vorgesehen; er braucht einen Nachtrag. Ohne ihn: `nicht`.
3. Ebene, feste Hallenbahn; bester Versuch.
4. Rest: 10 cm Startabstand, Schrankenhöhe und altes oder neues System je Zeile unbekannt. Deshalb nicht `direkt`.

Widerspruch in der App (schon in Dossier C06 §189 vermerkt): Zeitbeginn «erste Bewegung» gilt nur für Handzeit, bei Schranken zählt der Durchlauf.

**Urteil `flying_sprint_20m`: `variante`** («Abschnitt 20–40 m aus einem 40-m-Sprint»). Der Zuschlag steckt in beiden Zeiten und fällt weg. Bedingungen: Lichtschranken an beiden Enden, Anlauf aus dem Stand **20 m**, die Untergrenze der App.
Bei 30 m Anlauf `nicht`. Ob die Schranken ab 2011 von der Startlinie oder von der ersten Schranke aus gemessen sind (Anlauf 20,0 oder 20,6 m), ist unklar. Grund, eigene Rechnung (n = 665): 388 Personen laufen 30–40 m schneller als 20–30 m, das mittlere Tempo 20–40 m liegt bei 96 % der modellierten Höchstgeschwindigkeit V0.
Der Lauf wurde zudem nach der besten Gesamtleistung gewählt, nicht nach dem besten Abschnitt. Nicht als «maximale Sprintgeschwindigkeit» beschriften.

**Rechte, vor Übernahme klären:** Die Ablage steht unter CC0 1.0 (Dataverse, D). Die Datenerklärung in PLOS sagt aber, die Daten gehörten dem norwegischen Verband, einzelne Personen könnten erkennbar sein,
und die Daten könnten **nicht geteilt** werden, nur auf Anfrage (V). Beides steht gegeneinander. Kleine Gruppen (Sport × Geschlecht) deshalb nicht zeigen.

**Auswahl (für Athleten):** «Verglichen wird mit norwegischen Nationalmannschaftsathleten bei ihrem besten Lauf; ein Platz im unteren Bereich heisst dort noch lange nicht langsam.»

## 2. Jugendfussball (10.5281/zenodo.14518979)

Gefundene Veröffentlichung derselben beiden Urheber: «Efecto de un mesociclo de entrenamiento con sobrecarga excéntrica durante la temporada de competición en jugadores jóvenes de fútbol de élite»,
Tagungsband, 10.12.2025, [10.57910/ipvc-ese-978-989-8756-66-4-art20](https://doi.org/10.57910/ipvc-ese-978-989-8756-66-4-art20) («NG»).
**Zuordnung wahrscheinlich, nicht bewiesen:** gleiche Autoren, Tests, Spalten und Einheiten, aber der Artikel nennt die Ablage nicht, und die Zahlen weichen ab.

| Merkmal | Befund | Fundstelle | gelesen |
|---|---|---|---|
| Personen | Artikel: 21 (Gruppen aber 14 + 5 = 19). Datei: 30 (16 + 14). Mittelwerte stimmen nicht überein | NG, Participantes und Diseño; Datei | V, D |
| Alter | 17,3 ± 0,9 Jahre, U16 bis U19; in der Datei keine Altersspalte | NG, Participantes; Datei | V, D |
| Geschlecht | nicht ausdrücklich genannt (nur «jugadores»), also unklar | NG | V |
| Niveau | Akademie eines spanischen Erstligisten | NG, Participantes | V |
| CMJ | Kraftplatte AMTI AccuPower, Hände während des ganzen Sprungs an der Hüfte, 3 Sprünge, bester; beidbeinig und einbeinig, cm. Impuls oder Flugzeit: unklar | NG, Procedimientos | V |
| Sprint | Microgate-Lichtschranken; vorderer Fuss **1 m hinter der ersten Schranke**; Kunstrasen, Fussballschuhe; 3 Versuche, bester | NG, Procedimientos | V |
| V10, V20, V10-20 | mittlere Geschwindigkeit in **m/s** über 0–10, 0–20 und 10–20 m. Probe: 20/V20 = 10/V10 + 10/V10-20 bis auf höchstens 0,04 s (29 Personen) | NG, Tab. 1; Datei, eigene Rechnung | V, D |
| 505 | klassisch: 15 m Anlauf bis zur Wende, Zeit ab der 10-m-Marke, 5 m hin und 5 m zurück; je Bein 3 Versuche, Sekunden; ob bester oder Mittel zählt: unklar | NG, Procedimientos | V |
| Dateifehler | Einbeinige CMJ nach der Massnahme: rechts = links bei 27 von 30 Personen (davor bei keiner). Wahrscheinlich Kopierfehler; Spalten nicht verwenden | Datei, eigene Rechnung | D |
| Lizenz | Datei CC BY 4.0; für den Artikel keine Lizenzangabe gefunden | Zenodo; NG | D, V |

**Urteile.** `sprint_10m`, `sprint_20m`: `variante` («1 m Vorlauf»), nur mit Lichtschranke, Start 1 m dahinter, Kunstrasen, Fussballschuhen; Zeit = Strecke / Geschwindigkeit. Mit den 0,5 m der App: `nicht`.
`countermovement_jump`: `variante`, nur Kraftplatte, Hände an der Hüfte, bester von 3. Nicht `direkt`, weil Zuordnung und Höhenberechnung offen sind.
505: `nicht`, der Test fehlt im Katalog, und `shuttle_5_10_5` hat andere Strecken und zwei Wenden.
`flying_sprint_20m` aus V10-20: `nicht` (10 m Strecke, 10 m Anlauf). Mit n = 30 liegt der Datensatz ohnehin unter der Mindestzahl 50.

**Auswahl:** «Die Werte stammen von rund 30 Spielern einer einzigen Profi-Akademie; sie zeigen ein Team, nicht den Nachwuchsfussball.»

## 3. CMJ Kozinc (10.5281/zenodo.15525532)

Veröffentlichung: Kozinc, Smajla, Nishiumi, Hirose, Šarabon 2026, Isokinetics and Exercise Science, [10.1177/09593020261446743](https://doi.org/10.1177/09593020261446743) («K»), gelesen über das Repositorium der Universität Primorska. Der Artikel nennt die Ablage.

| Merkmal | Befund | Fundstelle | gelesen |
|---|---|---|---|
| Personen | 206: 151 Basketball, 55 Sportstudierende. 127 Männer, 79 Frauen; ein Satz sagt «male participants», Zahl und Datei widerlegen ihn | K §2.1; Datei | V, D |
| Alter | 17,5 ± 1,8 Jahre; Basketball 13,9–20,7, Studierende 18,9–21,6 | K §2.1; Datei | V, D |
| Niveau | Basketball: National- oder Regionalauswahl; Studierende: aktiv, ohne Wettkampfsport | K §2.1 | V |
| Gerät | Kraftplatte Kistler 9260AA6, 1000 Hz | K §2.2 | V |
| Sprunghöhe | aus Impuls und Abhebegeschwindigkeit, h = v²/2g. Die Datei führt daneben eine Spalte aus der Flugzeit | K §2.3; Datei | V, D |
| Arme, Tiefe | Hände an der Hüfte, Knie etwa 90° | K §2.2 | V |
| Versuche | 3 beidbeinige Sprünge, verwendet wird das **Mittel** | K §2.2 | V |
| Einbeinig | Artikel: dominantes Bein. Datei: Spalten heissen «LEFT» | K §2.2; Datei | V, D |
| Einheit | Meter | Datei | D |
| Lizenz | Datei CC BY 4.0; Artikel CC BY-NC 4.0. Zahlen also nur aus der Datei | Zenodo; Crossref | D |

**Doppelungen.** Laut K §2.1 stammen die Daten aus einem grösseren Projekt mit Verweis auf Kozinc u. a. 2022, 10.1080/17461391.2021.1936654 (770 Personen, davon 58 Sportstudierende; A). Weitere Arbeiten der Gruppe mit slowenischen Basketballern:
10.1371/journal.pone.0256347 (163 Basketballer) und 10.7717/peerj.13439 (196 aus Basketball und Tennis), Stichproben gelesen (V). Überschneidung ist wahrscheinlich, der Umfang unklar. Regel: Datensätze dieser Gruppe nie zusammenzählen. Innerhalb der Datei keine doppelte Person nach Alter, Gewicht und Höhe.

**Urteil `countermovement_jump`: `variante`.** Bedingungen: Kraftplatte mit Berechnung über den Impuls (Matte, Optik, Video, Reichhöhe: `nicht`), Hände an der Hüfte, **Mittel aus drei Sprüngen**. KYDON wertet den höchsten Sprung,
der nie unter dem Mittel liegt; ein KYDON-Bestwert erschiene sonst zu gut. Gruppen nach Geschlecht und Herkunft getrennt lassen.

**Auswahl:** «Verglichen wird mit jungen slowenischen Auswahl-Basketballern und Sportstudierenden, nicht mit der Bevölkerung und nicht mit anderen Sportarten.»

## 4. Schwimmen Born 2022 (10.1038/s41598-022-13837-3)

| Merkmal | Befund | Fundstelle | gelesen |
|---|---|---|---|
| Ein Wert | **Jahresbestzeit** einer Person je Strecke und Lage | Methods, Data collection | V |
| Herkunft | Datenbank des europäischen Verbands LEN; die Quellenangabe führt auf swimrankings.net. 31 645 621 Kurzbahnzeiten, 2003–2019 | Methods, Sample; Ref. 20 | V |
| Bahn | nur 25 m | Methods, Sample | V |
| Start, Zeitnahme | im Artikel nicht beschrieben. Wettkampfresultate; Startblock, Rückenstart aus dem Wasser und elektronische Zeit sind nicht belegt | ganzer Artikel | V |
| Alter | Berechnung nicht ausdrücklich genannt. Diskussion: Am 1. Januar und am 31. Dezember Geborene stehen in derselben Gruppe, also **nach Jahrgang** | Discussion | V |
| Alter in der Datenbank | immer nach Geburtsjahr; Saisonrangliste: Alter am Saisonende. Kurzbahnsaison 1. August bis 31. Juli | FAQ im Wiki von swimrankings.net | V |
| «Jahr» der Jahresbestzeit | Kalenderjahr oder Saison: unklar | – | V |
| Altersgruppen | 10 bis 20 einzeln, dann 21–26. Beginn: 50 m ab 10, 100 m ab 11, 200/400 m ab 12, 800/1500 m ab 13 Jahren | Methods; Datei | V, D |
| Ausschluss | langsamer als 3 Standardabweichungen: 968 770 Zeiten (3,06 %) | Methods | V |
| Modell | LMS (L, M, S je Altersgruppe), Perzentile aus dem z-Wert um den Median. Kubische Splines nur für die Abbildungen | Methods; Datei (Spalten lambda, mu, sigma) | V, D |
| Richtung | C99 = schnellste Seite, also `hoch_ist_besser` | Datei | D |
| Querschnitt | alle Jahresbestzeiten; eine Person zählt in mehreren Jahren und Altersgruppen | Methods | V |
| Längsschnitt | 8205 Personen, 262 071 Jahresbestzeiten: nur wer 2019 im Alter von 21–26 noch startete, mit mindestens einem weiteren Jahr; rückwärts verfolgt | Methods; Abstract | V |
| Lizenz | Artikel CC BY 4.0. Die Zusatzdateien tragen keinen eigenen gefundenen Vermerk; der Artikel zählt sie zu den veröffentlichten Daten | Rights and permissions; Data availability | V |
| Rechte an den Ausgangsdaten | unklar. «Publicly available» ist keine Lizenz; Nutzungsbedingungen von swimrankings.net nicht gefunden, Hauptseite nicht erreichbar (403) | Methods; eigene Abfrage | V, – |

**Urteil für alle sechs Test-IDs: `wettkampffeld`.** Bedingungen:
1. Offizielle Wettkampfzeit auf der **25-m-Bahn**, Bestzeit des Jahres. Trainings- und Handzeiten, 50-m-Bahn, Neopren: `nicht`.
2. Alter als Wettkampfjahr minus Geburtsjahr, nicht Alter am Tag.
3. Lage: `swim_50m` und `swim_100m` sind laut Ablauf Freistil. Beim `swim_400m` nennt der Katalog keine Lage; nur Freistil einordnen, nachfragen.
4. `swim_50m`, `swim_100m` und `swim_400m` haben kein Pflichtfeld für die Bahnlänge (nur die Lagentests). Ohne Angabe: kein Vergleich.
5. Standard ist der **Querschnitt**. Der Längsschnitt vergleicht mit denen, die bis 21–26 dabeiblieben, und muss so heissen.
6. Als `modelliert` kennzeichnen. Lagen über 50 und 200 m sowie 200/800/1500 m Freistil nicht auf diese Tests übertragen.

Nur Modellwerte aus dem CC-BY-Zusatz übernehmen, keine Einzelzeiten aus der Datenbank.

**Auswahl:** «Verglichen wird mit Schwimmern, die in Europa Wettkämpfe auf der 25-m-Bahn bestreiten, und mit ihrer besten Zeit im Jahr, nicht mit Freizeitschwimmern.»

## 5. OpenPowerlifting (Stand 19.12.2026)

| Merkmal | Befund | Fundstelle | gelesen |
|---|---|---|---|
| Ein Wert | `Best3…Kg`: bester gültiger von drei Versuchen; vierte Versuche zählen nicht | README der Datei | V |
| Raw | Knie frei oder Kniehülsen (Sleeves). Bandagen sind «Wraps» | README, Equipment | V |
| Kategorie statt Ausrüstung | Angegeben ist, was **erlaubt** war, nicht, was jemand trug | README, Equipment | V |
| Tested | Resultat zählt als dopinggeprüft; heisst nicht, dass die Person getestet wurde | README, Tested | V |
| Körpergewicht | am Wettkampf erfasst; IPF: Waage frühestens 2 h vor Beginn | README; IPF-Regelwerk 2026 §5 | V |
| Alter | am ersten Wettkampftag; `n,5` = n oder n+1 | README, Age | V |
| Kniebeuge IPF | Oberseite der Beine am Hüftgelenk tiefer als Oberkante der Knie; Start- und Ablagekommando | IPF 2026 §4 | V |
| Bankdrücken IPF | Hantel ruht auf Brust oder Bauch bis «Press»; Kopf, Schultern, Gesäss auf der Bank; Ellbogen auf oder unter Schulterhöhe | IPF 2026 §4.2 | V |
| Kreuzheben IPF | aufrecht, Knie gestreckt, «Down»; Griff frei. Stil (Sumo oder konventionell) in der Datei nicht erfasst | IPF 2026 §4.3; README | V |
| Andere Verbände | Regeln weichen ab; die Regelausführung steht nicht in der Datei | README; nicht einzeln geprüft | V |
| Lizenz | Gemeinfrei erklärt, Nennung erbeten | LICENSE.txt | V |

IPF-Regelwerk: [Fassung ab 1. März 2026](https://www.powerlifting.sport/fileadmin/ipf/data/rules/technical-rules/english/2026_IPF_Technical_Rulebook__effective_01_March_2026__v3.pdf).

**Urteil `back_squat_1rm`, `bench_press_1rm`, `deadlift_1rm`: `wettkampffeld`.** Alle Bedingungen müssen erfüllt sein:
1. Im **Kraftdreikampf-Wettkampf** gültig gewertete Last. Ein Trainingsmaximum: `nicht`, auch wenn es sich nach Wettkampfregeln anfühlte (keine Kampfrichter).
2. `reps` = 1. Aus mehreren Wiederholungen geschätzte Werte (Epley): `nicht`.
3. Raw: höchstens Kniehülsen, Gürtel und Handgelenkbandagen; keine Kniebandagen, Anzüge, Bankdrückhemden, Zughilfen.
4. Gleiche Wettkampfart (Dreikampf oder Einzelwettkampf) und gleiche Kennzeichnung «geprüft» wie die Vergleichsgruppe.
5. Körpergewicht von der Waage des Wettkampfs, nicht aus dem Profil; Geschlecht und Alter am Wettkampftag bekannt.
6. Kreuzheben: Anzeige «Stil nicht getrennt». KYDON führt Sumo als Abweichung, der Datensatz mischt beide.

KYDON erfasst heute weder Wettkampf noch Ausrüstungsklasse noch Kampfrichterwertung als eigenes Feld. Ohne diese Abfrage ist Bedingung 1 nicht prüfbar.

**Verhältnis zur eingebauten Arbeit** (van den Hoek u. a. 2024, [10.1016/j.jsams.2024.07.005](https://doi.org/10.1016/j.jsams.2024.07.005)):

| Merkmal | van den Hoek 2024 | eigene Auswertung nach Statistikplan §7 |
|---|---|---|
| Rohdaten | OpenPowerlifting | OpenPowerlifting |
| Zeitraum | 1968–2022 | ab 2020 |
| Verbände | 15 dopingkontrollierte | alle anerkannten, geprüft und nicht geprüft getrennt |
| Zählung | 809 986 **Einträge**, Personen mehrfach | eine Zeile je Person und Gruppe |
| Wert | nur Last / Körpergewicht, P10–P90 | kg und Last / Körpergewicht |
| Lizenz | **CC BY 4.0** (Crossref, `vor`, seit 10.07.2024; Europe PMC gleich) | gemeinfrei |

Abstract hier selbst gelesen (A), Lizenz selbst abgefragt (D). Zeitraum, Verbände und Druckfehler nach der vorhandenen [Zweitlesung](../zweitlesung/hoek2024.md) (dort Volltext).
Beide sind **keine unabhängigen Belege**: für 2020–2022 überschneiden sie sich. Nie zusammenzählen, nie als gegenseitige Bestätigung zeigen, je Test nur eine Quelle anzeigen.

**Auswahl:** «Verglichen wird mit Menschen, die an Wettkämpfen im Kraftdreikampf antreten, nicht mit allen, die Krafttraining machen.»

## Offen

1. Olympiatoppen: Widerspruch zwischen CC0-Ablage und «cannot be shared» in PLOS. Entscheidet der Betreiber; eine Rückfrage beim Verband wäre eine Kontaktaufnahme und braucht Freigabe.
2. Statistikplan: Nachtrag für den Abzug von 0,50 s.
3. Jugendfussball: ob Artikel und Datei dieselbe Stichprobe beschreiben; Geschlecht.
4. Haugen 2012, 2015, Haugen & Buchheit 2016, Haugen 2019 (IJSPP): Volltexte nicht frei erreichbar, nur Abstracts gelesen.
5. Born: Jahresbegriff, Nutzungsbedingungen der Ausgangsdatenbank.

## Kraft, Sprung und Sprint (Suche vom 22.12.2026)


Gelesen: **V** = Volltext selbst gelesen, **D** = Datei selbst geprüft. «n. g.» = in der Quelle nicht genannt. PMC-Nummern führen zum frei lesbaren Artikel.

| Datensatz, Test | Start, Abstand Schranke | Gerät | Arme, Haltung | Versuche, Wertung | Abbruch, Ungültiges | Urteil | Begründung | Fundstelle |
|---|---|---|---|---|---|---|---|---|
| Ecuador, `vertical_jump_reach` | Anlauf nicht erwähnt | Wand mit cm-Skala | Arm- und Beinschwung, Reichhöhe mit gestrecktem Arm | 3, bester | n. g. | `variante` | Anlauf nicht beschrieben | PMC11188930, Methods, V, D |
| Schottland, `countermovement_jump` | – | MuscleLab-Infrarotmatte, 0,1 cm | Hände an der Hüfte, Tiefe frei | 3 gültige, höchster | falsche Technik (z. B. Knie angezogen) wird wiederholt | `nicht` | Protokoll belegt, aber die Datei enthält 2005/06 offenbar ein anderes Messverfahren (PRUEFUNG.md §6) | Methods der Begleitarbeit 10.1080/02701367.2025.2594709 (V); PMC12091877 (V); D |
| Schottland, `sprint_10m`, `sprint_20m` | ein Fuss vorn, **1 m** hinter der Schranke | Brower, 0,01 s, Halle | – | 3, schnellster; 10 m ist Zwischenzeit; Pause mind. 1:10 min | n. g. | `variante` | 1 m statt 0,5 m Anlauf macht die Zeit kürzer | wie oben |
| Kroatien, `sprint_10m`, `_20m`, `_30m` | 0,5 m hinter der Linie, **Starthaltung n. g.** | Brower, 0,01 s | – | 3 (Datei), schnellster; 10 und 20 m sind Zwischenzeiten; 3 min Pause | n. g. | `variante` | Ausführung nicht beschrieben (Nachtrag 8) | PMC12258587, Methods, V, D |
| Kroatien, `vertical_jump_reach` | Anlauf nicht erwähnt | Wand, Fingerspitzen markiert | seitlich zur Wand, dominante Hand, beidbeinig; Armschwung n. g. | 3 (Datei), bester | Fersen am Boden bei der Reichhöhe | `variante` | Armschwung und Anlauf nicht beschrieben | wie oben |
| Kroatien, `standing_broad_jump` | hinter der Linie | n. g. | Armschwung n. g., Messpunkt n. g. | 3 (Datei), bester | n. g. | `variante` | Messpunkt fehlt | wie oben |
| Kroatien, Medizinball | hinter der Linie, stehend | 3 kg | Hocke, ganzer Körper | 3 | n. g. | `nicht` | KYDON misst im Sitzen | wie oben |
| Fussballschulen China, `sprint_10m`, `sprint_30m` | 0,5 m hinter der Schranke | Brower | – | **2**, bester; mind. 3 min Pause | n. g. | `variante` | zwei statt drei Versuche | PMC9080430, Methods, V, D |
| Fussballschulen China, `standing_broad_jump` | hinter der Linie | Massband | beidbeinig, bis zur nächsten Ferse | **2**, bester | n. g. | `variante` | zwei statt drei Versuche | wie oben |
| Rugby League, `countermovement_jump` | – | Takei-Sprungmesser mit Gurt | Hände an der Hüfte | 3, bester; 60 s Pause | n. g. | `variante` | Messverfahren in KYDON nicht geführt | PMC4880304, Methods, V, D |
| Rugby League, `seated_med_ball_throw` | Rücken an der Wand | 2 kg | sitzend, Beinhaltung n. g. | 3, bester; ab Wand bis Aufprall | n. g. | `variante` | KYDON legt den Nullpunkt nicht fest | wie oben |
| Rugby League, `sprint_10m` | **n. g.** | Brower, 0,01 s | – | 3, bester; 3 min Pause | n. g. | `variante` | Startabstand fehlt | wie oben |
| Irland, `plank_hold` | Zeit ab richtiger Haltung | Stoppuhr, 1 s | Unterarme und Zehen, Füsse zusammen | 1 (nach 5 s Probe) | **eine** Korrektur erlaubt, Ende bei der zweiten Abweichung; Höchstzeit n. g. | `variante` | KYDON endet beim ersten Absinken | PMC7323969; Protokoll 10.1123/pes.2019-0166, Manuskript in der Ablage der Universität Limerick, V, D |
| Irland, `standing_broad_jump` | hinter der Linie | Sprungmatte | Zehen bis Ferse, Armschwung n. g. | **2** (nach 3 Proben), bester | n. g. | `variante` | zwei statt drei Versuche | wie oben |
| Irland, `grip_strength` | – | Takei 5401 digital | Arm **gestreckt** neben dem Körper | 2 je Hand; **Mittel beider Hände** | n. g. | `nicht` | andere Haltung und andere Kennzahl | wie oben |
| Irland, `shuttle_4x10m` | – | Zeit auf 0,1 s | mit **Schwämmen**, beide Füsse über die Linie | n. g. | – | `nicht` | KYDON ohne Gegenstände | wie oben |
| Spanien, `standing_broad_jump` | n. g. | Massband, fester rutschfester Boden | Messpunkt n. g. | **2**, bester | n. g. | `variante` | zwei Versuche, Messpunkt fehlt | PMC8568104, Methods, V, D |
| Spanien, `grip_strength` | – | Takei TKK 5110 | Arm vom Körper gelöst, nicht 90° | 2 je Hand, beste Hand | n. g. | `variante` | Haltung und Versuchszahl weichen ab | wie oben |
| Taiwan, `grip_strength` | – | Jamar hydraulisch | sitzend, Ellbogen 90° | 3 je Hand, laut Artikel Höchstwert; Datei spricht für Mittel | – | `nicht` | Artikel und Datei widersprechen sich | PMC13257985, Methods, V, D |
| Kosovo, Griff, CMJ, Weitsprung, Sprint | rund 0,4 m vor der Startlinie | Jamar, Leonardo-Kraftplatte, Brower | Griff sitzend 90°; CMJ Hände an der Hüfte | 2, bester | n. g. | `nicht` | Geschlecht fehlt in der Datei | PMC5602925, Methods, V, D |
| Jiangxi, `standing_broad_jump` | hinter der Linie | elektronische Matte | bis zur nächsten Ferse | **2**, bester | n. g. | `nicht` | Werte unten abgeschnitten | PMC11482695, Methods, V, D |
| Wenzhou, `standing_broad_jump` | hinter der Linie | elektronische Matte | bis zur nächsten Ferse | **2**, bester | n. g. | `variante` | zwei Versuche, Matte | PMC12554305 mit Verweis auf PMC11482695, V, D |
| Jiangxi und Wenzhou, `pull_up_max_reps` | Hang | Stange | Griffangabe unklar («back hand») | 1 Satz | zählt ab Ellbogen über 90° | `nicht` | Kinn über der Stange nicht genannt | wie oben |
| Tschechien, `modified_push_up_test` | Bauchlage | Tennisball unter der Brust | Beine **gestreckt**, Hände etwas breiter als die Schultern | 1, alle 3 s eine Wiederholung nach Tonspur | falsche Haltung oder Takt verloren | `variante` | KYDON legt Haltung, Tiefe und Takt nicht fest und nennt eine Knieposition | 10.21101/cejph.a7645, Methods, V, D |

#### Rechte, Verein und Jahr in der Datei

| Datensatz | Lizenz am Original | Schule oder Verein in der Datei | Jahr in der Datei |
|---|---|---|---|
| Ecuador | CC BY 4.0 (Artikel, Crossref) | nein | nein; Zeitraum auch im Artikel nicht gefunden |
| Schottland | CC BY 4.0 (Zenodo und PLOS) | ein Verein | ja |
| Kroatien | CC BY 4.0 (Artikel, Crossref) | ja, wird nicht übernommen | nein (Juni 2016) |
| Fussballschulen China | CC BY 4.0 (Artikel) | nein | nein (Herbst 2020) |
| Rugby League | CC BY 4.0 | nein | nein (Juli 2005–2007) |
| Irland | CC BY 4.0 | ja, Schulnummer | nein (11/2018–1/2019) |
| Spanien | CC BY 4.0 (Artikel, Crossref) | nein | nein (11/2018–12/2020) |
| Taiwan | CC BY 4.0 | eine Universität | nein (November 2023) |
| Kosovo | CC BY 4.0 (Artikel) | nein | nein |
| Jiangxi | Artikel CC BY 4.0, Ablage CC0 | nein | nein |
| Wenzhou | CC BY 4.0 (Artikel) | eine Hochschule | ja, ein Blatt je Jahr |
| Tschechien | DataCite CC BY 4.0; das Lizenzfeld der Figshare-Schnittstelle ist derzeit leer | nur Ort | nein (2013–2016) |

Für keinen Datensatz ist eine fremde Ausgangsdatenbank genannt; die Autoren haben selbst gemessen oder Pflichttests der eigenen Einrichtung genutzt.
Kroatien enthält Verein, Geburtsmonat, Alter und Spielposition zusammen, Irland Schulnummern, Tschechien Orte. Namen und volle Geburtsdaten wurden nicht gefunden. Nichts davon übernehmen; Vereine nur als Laufnummer.

#### Auswahlsätze der Varianten

- Fussballschulen China: «Verglichen wird mit ausgewählten Nachwuchsfussballern aus drei Fussballschulen, ohne Torhüter.»
- Rugby League: «Verglichen wird mit Jungen, die für ein englisches Förderprogramm ausgewählt wurden, gemessen 2005 bis 2007.»
- Irland: «Verglichen wird mit 13-Jährigen aus 20 irischen Schulen, nicht mit Sportlern. Die Teilnahme war freiwillig.»
- Spanien: «Verglichen wird mit Jugendlichen aus vier Schulen in Südspanien, zum Teil während der Pandemie gemessen.»
- Taiwan (nur falls geklärt): «Verglichen wird mit freiwilligen Studierenden einer medizinischen Hochschule.»
- Wenzhou: «Verglichen wird mit Studierenden einer chinesischen Fachhochschule im jährlichen Pflichttest, nicht mit Sportlern.»
- Tschechien: «Verglichen wird mit Schülerinnen und Schülern aus 32 Schulen ohne Sportklassen, die freiwillig teilnahmen.»
