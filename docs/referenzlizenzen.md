# Referenzwerte: Rechtelage je Quelle

Stand: 2026-12-22 · Grundlage: Feld `license` an jeder Referenzquelle
(`src/data/referenceModel.ts`, Master-Spezifikation Entscheidung 13).

Das ist **keine Rechtsauskunft**, sondern die Buchführung darüber, wo die
übernommenen Werte herkommen und was vor einem breiten Vertrieb geprüft
werden muss. Einzelne Kennwerte (Mittelwert, Streuung, Perzentile) sind
Tatsachen und als solche nicht urheberrechtlich geschützt; heikel sind
**ganze Tabellen** aus nicht offenen Veröffentlichungen (Datenbank- und
Tabellenschutz) und **Sekundärquellen**, deren Herkunft nicht nachvollziehbar ist.

## Kategorien

| Wert | Bedeutung | Handlungsbedarf |
|---|---|---|
| `cc_by` | zweitgelesener Eintrag der Referenzbasis (`src/data/referenceBase/`) unter CC BY | Namensnennung steht in `source.study` und damit am Vergleich |
| `open_access` | Artikel unter offener Lizenz (PMC-OA, PLoS: CC BY; J Exerc Rehabil: CC BY-NC) | Quelle nennen. Bei CC BY-NC prüfen, ob die kommerzielle Nutzung der **Werte** (nicht des Textes) berührt ist. |
| `public_domain` | amtlicher Standard einer Behörde | keiner |
| `published_values` | einzelne Kennwerte aus einer Arbeit, mit Quelle zitiert | keiner über die Quellenangabe hinaus |
| `published_table` | ganze Normtabelle aus einer nicht offenen Veröffentlichung | **offen**: Umfang der Übernahme prüfen, ggf. Lizenz anfragen oder auf Stützstellen reduzieren |
| `unclear` | Handbuch, Webseite, Praxisübliches, Sekundärquelle | **offen**: Primärquelle finden oder Eintrag entfernen |

## Offene Fälle

Keine. Von den Altvergleichen ist nur ein Eintrag aktiv, der noch nicht gegen
die Primärquelle geprüft ist:

| Quelle | Tests | Stand |
|---|---|---|
| Fitness Assessment of Fencers | grip_strength (Fechten, Männer) | Arbeit über Europe PMC nicht gefunden (22.12.2026); zurückgezogen, bis eine Quelle vorliegt |

## Nach der Zweitlesung entfernt (22.12.2026)

Diese Werte stehen nicht mehr im Produkt; die Arbeiten sind in der
Referenzbasis nur noch als Fundstelle ohne Zahlen geführt
(`src/data/referenceBase/sources.generated.ts`).

| Quelle | Grund | Ersatz |
|---|---|---|
| Peterman et al. 2019, FRIEND-I (Laufband) | nur zwei Dekaden belegt, vier fortgeschrieben; Tabelle ohne geklärte Nutzung | keiner — nur Fundstelle |
| «Cooper Institute / ACSM, Laufband-Referenztabellen» | in Wahrheit FRIEND 2015 (Kaminsky et al.), abgelehnt | keiner |
| Dodds et al. 2014, Gipfelwerte 51/31 kg | durch die Stützstellen der Tabelle ersetzt | Referenzbasis, CC BY |
| NIH Toolbox US | Nutzung ungeklärt | keiner |
| Meta-Analyse SJFT, 37 Studien (11,73/14,84) | zwei Grenzen mit erfundenem «mittlerem Bereich» | Sterkowicz-Przybycień, Fukuda & Franchini 2019, Referenzbasis, CC BY |
| Agostinho et al. 2018, J Exerc Rehabil (Kadetten, Juniorinnen) | CC BY-NC — keine Produktnutzung | gesperrte Norm: die Auswahl nennt «Nutzung nicht geklärt» |
| SWFT-Würfe (PMC9465761) und SWFT-Index (Handbuch) | Quelle wirft auf eine Puppe, die App am Partner | Marković et al. 2022 in der Referenzbasis, Fremdvergleich gesperrt |
| Allgemeine 30-m-Sprintnormen (brianmac) | Nutzung ungeklärt, keine Grundgesamtheit | keiner |
| Coggan/Allen-Kategoriegrenzen (Zwift) | Praxisstandard, keine Leistungsnorm | keiner |

## Altvergleiche zurückgezogen (22.12.2026)

31 Einträge vergleichen nicht mehr. Sie stehen ohne Zahlen mit ihren
früheren Regelkennungen in `src/data/referencesWithdrawn.ts`; gespeicherte
Ergebnisse bleiben unverändert, ihre Regel gilt als «zurückgezogen», und der
Vergleich mit sich selbst läuft weiter. Zurück ins Produkt kommt ein Wert nur
über die zweitgelesene Referenzbasis, passend nach Alter, Geschlecht und Gruppe.
Dieselben Zahlen sind auch aus den Bewertungstexten der Testbibliothek entfernt.

| Tests | Quelle | Grund | Befund |
|---|---|---|---|
| hand_release_push_up | US Army, Army Fitness Test Score Tables, Stand 1. Juni 2025 | Quellenprüfung | Der Höchstwert gilt nur für einzelne Altersklassen und Spalten der Tabelle, geführt war er für alle von 17 bis 60. |
| sprint_drag_carry | US Army, Army Fitness Test Score Tables, Stand 1. Juni 2025 | Quellenprüfung | Der Höchstwert gilt nur für einzelne Altersklassen und Spalten der Tabelle, geführt war er für alle von 17 bis 60. |
| plank_hold | US Army, Army Fitness Test Score Tables, Stand 1. Juni 2025 | Quellenprüfung | Der Höchstwert gilt nur für einzelne Altersklassen und Spalten der Tabelle, geführt war er für alle von 17 bis 60. |
| run_2_mile | US Army, Army Fitness Test Score Tables, Stand 1. Juni 2025 | Quellenprüfung | Der Höchstwert gilt nur für einzelne Altersklassen und Spalten der Tabelle, geführt war er für alle von 17 bis 60. |
| countermovement_jump | Yánez et al. 2026, J Hum Sport Exerc 21(2):641–652 | Lizenz | War «Kirk (UCLan)» zugeschrieben. CC BY-NC-SA, n = 10, Hände an der Hüfte. |
| squat_jump | Yánez et al. 2026, J Hum Sport Exerc 21(2):641–652 | Lizenz | War «Kirk (UCLan)» zugeschrieben. CC BY-NC-SA, n = 10, Hände an der Hüfte. |
| pull_up_max_reps | Yánez et al. 2026, J Hum Sport Exerc 21(2):641–652 | Lizenz | CC BY-NC-SA, n = 10. Die untere Bandgrenze steht nicht in der Quelle; dort zählen halbe Wiederholungen. |
| vo2max_ergospirometry, cooper_12min, beep_test_20m | Yánez et al. 2026, J Hum Sport Exerc 21(2):641–652 | Lizenz | CC BY-NC-SA, n = 10. Nicht gemessen, sondern mit der ACSM-Gleichung aus der Laufgeschwindigkeit gerechnet; geführt war der Wert als Spiroergometrie. |
| vo2max_ergospirometry, cooper_12min, beep_test_20m | Schick et al. 2010, Biology of Sport, zitiert nach Spanias et al. 2019 | Quellenprüfung | Primärarbeit nicht gelesen; laut Sekundärquelle Amateure, nicht «Wettkampfathleten». |
| gi_grip_hang | Diaz-Lara et al. 2016, zitiert nach Andreato et al. 2017, Sports Med Open 3:9 | Quellenprüfung | Placebobedingung eines Koffeinversuchs; Alter und Ju-Jutsu nicht belegt. |
| gi_grip_hang | Follmer et al. 2015, zitiert nach Andreato et al. 2017, Sports Med Open 3:9 | Quellenprüfung | Original nicht gelesen; Alter und Ju-Jutsu nicht belegt. |
| gi_grip_hang | Franchini, Miarka, Matheus et al. 2011, Arch Budo 7(1):1–4 | Quellenprüfung | Original nicht gelesen. Der Wert der Nationalmannschaft steht nur in einer Übersicht, dort mit einer anderen Quellenangabe; der Wert der Regionalliga ist unbelegt. |
| grip_hang_time | Diaz-Lara et al. 2016, Eur J Sport Sci | Protokoll | Die Quelle greift Stoff, die App misst den Hang an der Stange. |
| sprint_10m | Cinarli et al. 2025, BMC Sports Sci Med Rehabil | Lizenz | CC BY-NC-ND; anderer Startabstand als in der App. |
| cooper_12min | Cooper 1968, JAMA 203:201–204 | Quellenprüfung | Die Stufen sind in der Originalarbeit nicht belegt; Webseiten nennen einander widersprechende Fassungen. |
| ramp_test_bike | Gough et al. 2025, J Sci Cycling 14(1):6 | Quellenprüfung | Der geführte Wert steht nicht in der Quelle; sie nennt eine andere Spitzenleistung und nur Radsportler. |
| swim_css_test | keine Fundstelle gefunden | Quellenprüfung | Keine Primärquelle gefunden. |
| vo2max_ergospirometry, cooper_12min, beep_test_20m | Srivastava et al. 2024, VO2max in Athletes and Nonathletes | Quellenprüfung | Junge Kontrollgruppe einer Hochschule auf dem Fahrradergometer; geführt war sie für alle Erwachsenen bis 120 Jahre und für geschätzte Feldtestwerte. |
| vo2max_ergospirometry, cooper_12min, beep_test_20m | Srivastava et al. 2024, VO2max in Athletes and Nonathletes | Quellenprüfung | Junge Kontrollgruppe einer Hochschule auf dem Fahrradergometer; geführt war sie für alle Erwachsenen bis 120 Jahre und für geschätzte Feldtestwerte. |
| vo2max_ergospirometry, cooper_12min, beep_test_20m | Dugas et al. 2023, Sports 11(12):235 | Quellenprüfung | Gemischter Mittelwert von Läuferinnen und Läufern; daraus folgt kein Perzentil für Mann oder Frau. |
| vo2max_ergospirometry, cooper_12min, beep_test_20m | Franchini et al. 2011, Sports Med | Quellenprüfung | Die Bandgrenzen und die Stufe «Elite» sind nicht belegt. |
| vo2max_ergospirometry, cooper_12min, beep_test_20m | Andreato et al. 2017, Sports Med Open 3:9 | Quellenprüfung | Die Spanne stammt aus Einzelstudien; laut Quelle trennt die VO2max die Leistungsniveaus nicht. |
| vo2max_ergospirometry, cooper_12min, beep_test_20m | Kusnaedi et al. 2024, Bumi Siliwangi Pencak Silat Club | Quellenprüfung | Männliche Jugendliche eines Klubs, mit dem Beep-Test geschätzt; geführt war der Wert für alle ab 16. |
| vo2max_ergospirometry, cooper_12min, beep_test_20m | keine Fundstelle gefunden | Quellenprüfung | Quelle nicht auffindbar. |
| vo2max_ergospirometry, cooper_12min, beep_test_20m | Hagan et al. 1987, Br J Sports Med 21(1):3 | Lizenz | Keine offene Lizenz; das Alter der Gruppe war nicht berücksichtigt. |
| vo2max_ergospirometry, cooper_12min, beep_test_20m | Gough et al. 2025, J Sci Cycling 14(1):6 | Quellenprüfung | Gemessen an erwachsenen Radsportlern im Labor; Alter, Bahn, MTB, Gravel und geschätzte Feldtestwerte sind nicht belegt. |
| vo2max_ergospirometry, cooper_12min, beep_test_20m | El-Ashker & Nasr 2012, zitiert nach Kirk 2014, MSc-Thesis, University of Central Lancashire, Abschnitt 2.2.2 | Quellenprüfung | Nur Sekundärzitat im Literaturteil, keine eigene Messung. |
| vo2max_ergospirometry, cooper_12min, beep_test_20m | zitiert nach Kirk 2014, MSc-Thesis, University of Central Lancashire, Abschnitt 2.2.2 | Quellenprüfung | Nur Sekundärzitat im Literaturteil (über Schick et al. 2010), Primärarbeit unbekannt. |
| vo2max_ergospirometry, cooper_12min, beep_test_20m | Wheeler et al. 2012, zitiert nach Kirk 2014, MSc-Thesis, University of Central Lancashire, Abschnitt 2.2.2 | Quellenprüfung | Nur Sekundärzitat im Literaturteil, Primärarbeit nicht gelesen. |
| vo2max_ergospirometry, cooper_12min, beep_test_20m | Chaabene et al. 2015, Asian J Sports Med | Lizenz | CC BY-NC; die Gruppe war nicht rein männlich. |
| grip_strength | Andreato et al. 2017, Sports Med Open 3:9 | Quellenprüfung | Der geführte Wert samt Gruppengrösse steht nicht in Tabelle 4 der genannten Quelle. |

## Geklärt

### Zweitgelesene Referenzbasis (`cc_by`)

Die Namensnennung steht wörtlich am Eintrag (`nutzung.namensnennung`) und
damit an jedem Vergleich.

| Quelle | Tests | Verwendung |
|---|---|---|
| Dodds et al., Grip Strength across the Life Course (2014), CC BY 4.0 | grip_strength | nur Orientierung, genau 5, 10 und 15 Jahre, sitzend |
| Tomkinson et al. 2025, 69 Länder und Regionen, CC BY | grip_strength | ab 20 nur Orientierung (Quelle sitzend, App stehend) |
| Sterkowicz-Przybycień, Fukuda & Franchini 2019, CC BY | special_judo_fitness_test | Stufe, Männer Junioren 18–20 und Senioren 21+ |
| Marković et al. 2022, J Hum Kinet, CC BY 4.0 | special_wrestling_fitness_test | gesperrt (Protokoll) |

### Einzelne Kennwerte, zitiert (`published_values`)

| Quelle | Tests |
|---|---|
| keine (Fechten-Griffkraft am 22.12.2026 zurückgezogen) | — |

## Pflege

Jede neue Referenzquelle braucht ein `license`. Der Typ erzwingt es; der
Prüffall `tests/referenceLicense.spec.ts` stellt zusätzlich sicher, dass jede
Quelle mit `published_table` oder `unclear` hier unter «Offene Fälle» steht
und jede `cc_by`-Quelle ihre Namensnennung mit Lizenz trägt.

Wird ein Wert zurückgezogen, kommt er mit Grund, Befund und alter
Regelkennung nach `referencesWithdrawn.ts`. `npm run check:refbase` prüft,
dass dort keine Zahl stehen bleibt und keine Kennung zugleich aktiv ist.
