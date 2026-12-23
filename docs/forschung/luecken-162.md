# Tests ohne Auswertung: Bestand und Quellensuche

Stand 23.12.2026, geprüft auf `cloud/integration` (Stand `5fdd2243`). Der Katalog enthält dort **161** Tests, nicht 162.
KI-gelesen und KI-geprüft, von keinem Menschen geprüft. Nichts davon ist eingebaut.

## Ergebnis

- **Streng genommen bekommt nur ein Test keine der fünf Auswertungsarten:** `taaa_test`. Bei den übrigen 160 gibt es ab der zweiten Messung eine Entwicklung und, sobald ein Ziel gesetzt ist, einen Zielvergleich.
- **Leer wirkt das Profil bei der ersten Messung.** Ohne gesetztes Ziel und ohne passenden Fremdvergleich steht dort nichts. Das gilt bei **139** Tests für jeden Menschen, bei den anderen 22 je nach Angaben.
- **Ohne Zusatzangaben hilft auch keiner der 22 Tests:** Jeder hinterlegte Vergleich verlangt mindestens eine Angabe wie Messverfahren, Leistungsniveau, Vorgabe oder Körpergewicht.
- **Von den zehn untersuchten Tests haben zwei eine brauchbare freie Quelle, beide mit Auflagen:** der Lauf über 1,5 Meilen und der 12-Minuten-Lauf, beide nur für junge Männer im Wehrdienst. Für die anderen acht lautet das Ergebnis Nein.
- **Quellen allein füllen das Profil also nicht.** Schneller wirkt es, bei der ersten Messung ein Ziel oder einen Termin für die zweite Messung anzubieten. Das ist ein Vorschlag, keine Quelle ist dafür nötig.

## Teil A: Bestand

### Wie gerechnet wurde

Für jeden Test wurden Messungen erfunden, die zu den hinterlegten Einträgen passen, und mit der App-Funktion `evaluateResult` ausgewertet: einmal mit allen verlangten Angaben, einmal ohne. Dazu eine erste und eine zweite Messung mit gesetztem Ziel.

| Frage | Tests |
|---|---|
| im Katalog | 161 |
| mit mindestens einem hinterlegten Vergleich, der bei passender Person erscheint | 22 |
| ohne jeden Fremdvergleich | 139, davon 5 mit ausdrücklich unzulässigem Vergleich |
| Fremdvergleich ohne Zusatzangaben | 0 |
| Entwicklung nach der ersten Messung | 0 |
| Entwicklung nach der zweiten Messung | 160 |
| Zielvergleich, wenn ein Ziel gesetzt ist | 160 |

**Die 22 Tests mit Fremdvergleich:** `row_2000m`, `back_squat_1rm`, `deadlift_1rm`, `bench_press_1rm`, `standing_broad_jump`, `t_test_agility`, `countermovement_jump`, `squat_jump`, `vertical_jump_reach`, `pull_up_max_reps`, `weighted_pull_up_1rm`, `grip_strength`, `wingate_30s`, `lactate_step_test`, `judogi_chin_up_reps`, `vo2max_ergospirometry`, `shuttle_5x5m`, `fv_profile_ergometer`, `modified_push_up_test`, `bronco_shuttle_1200m`, `seated_med_ball_throw`, `inverted_row_max_reps`.

### Stimmt die Aussage von `auswertungsarten.mjs`?

Zwanzig Tests, gezogen mit festem Startwert (20261223). Jeder wurde mit der App-Funktion nachgerechnet; zusätzlich wurde im Quelltext nachgesehen, ob zu dem Test ein Vergleich hinterlegt ist. Von Hand am Bildschirm geprüft wurde nicht.

| Test | Hinterlegte Vergleiche | App zeigt | Skript stimmt |
|---|---|---|---|
| `weighted_pull_up_1rm` | 2 | Orientierung | ja |
| `countermovement_jump` | 19 | Orientierung | ja |
| `pull_up_max_reps` | 2 | Orientierung | **nein**, das Skript sagt «bedingt» |
| `flying_sprint_20m`, `gpp_circuit`, `shuttle_5_10_5`, `five_bound_test`, `grace`, `stair_climb`, `drop_jump_rsi`, `obstacle_course_sim`, `opener_simulation`, `snatch_1rm`, `mcgill_flexor_endurance`, `illinois_agility`, `swim_100m_backstroke`, `hr_recovery_60s`, `assault_bike_10min_cal`, `strength_5rm`, `critical_speed_run` | je 0 | keinen Fremdvergleich | ja (17) |

**19 von 20 stimmen.** Die Abweichung betrifft über alle Tests gesehen fünf: `vertical_jump_reach`, `pull_up_max_reps`, `judogi_chin_up_reps`, `shuttle_5x5m`, `seated_med_ball_throw`. Das Skript stuft sie als «bedingt» ein, weil beim Ablauf noch etwas zu entscheiden ist. Die App zeigt den Vergleich trotzdem schon. Zu klären ist, was gelten soll: Vergleich zurückhalten oder Übersicht anpassen.

Das Skript zählt Tests, bei denen eine Auswertung möglich ist. Es sagt nicht, ob ein Mensch bei der ersten Messung etwas sieht.

### Welche zehn Tests

Gezählt wurde, in wie vielen Sportprofilen ein Test vorkommt. Nutzungszahlen gibt es nicht.

| Rang | Test | Profile | Behandlung |
|---|---|---|---|
| – | `plank_hold` | 25 | schon bearbeitet, wartet auf die Ablaufentscheidung |
| 1 | `run_1_5_mile` | 19 | untersucht |
| – | `shuttle_5_10_5` | 18 | liegt bei einer anderen Sitzung, siehe Hinweis unter Teil B |
| 2 | `sprint_30m` | 15 | untersucht |
| 3 | `run_5k` | 12 | untersucht |
| 4 | `threshold_run_30min` | 12 | untersucht |
| – | `fatigue_circuit_4x30s` | 12 | Fremdvergleich unzulässig, da frei zusammengestellt |
| 5 | `sprint_10m` | 10 | untersucht |
| – | `farmers_carry` | 10 | schon bearbeitet, Nein |
| 6 | `cooper_12min` | 9 | untersucht |
| 7 | `swim_400m` | 9 | untersucht |
| 8 | `ftp_20min` | 9 | untersucht |
| – | `combat_rounds` | 9 | Fremdvergleich unzulässig |
| 9 | `run_10k` | 8 | untersucht |
| 10 | `ramp_test_bike` | 6 | untersucht |

Mit 6 Profilen liegen fünf Tests gleichauf: `ramp_test_bike`, `swim_css_test`, `sled_drag`, `punch_test_60s`, `assault_bike_10min_cal`. Genommen wurde der Rampentest, weil dafür am ehesten freie Arbeiten zu erwarten waren.

## Teil B: Quellen für die zehn Tests

| Test | Urteil | Beste Quelle |
|---|---|---|
| `run_1_5_mile` | **Ja, mit Auflagen** | Singapur, 212 631 Wehrpflichtige |
| `cooper_12min` | **Ja, mit Auflagen** | Finnland, 10 808 Wehrpflichtige |
| `sprint_30m`, `sprint_10m` | Nein | nur Arbeiten mit abweichendem Start, zu breiter Altersspanne oder Druckfehlern |
| `run_5k`, `run_10k` | Nein | nur Rennergebnisse und kleine Studien |
| `threshold_run_30min` | Nein | kein Treffer mit gleichem Ablauf |
| `swim_400m` | Nein | nur kleine Kindergruppen |
| `ftp_20min` | Nein | nur kleine Gruppen oder geschätzte Werte |
| `ramp_test_bike` | Nein | Stufenhöhe in jeder Quelle anders, in der App nicht festgelegt |

### 1,5 Meilen: Ja, mit Auflagen

[10.3389/fpubh.2023.1076065](https://doi.org/10.3389/fpubh.2023.1076065), CC BY 4.0, Tabelle 1. Männliche Wehrpflichtige in Singapur, je Person die erste Messung. 2,4 km als sechs Runden auf der 400-m-Bahn, so schnell wie möglich, Zeitnahme durch Ausbildungspersonal. Mittel 678 s, Standardabweichung 116 s.

| Fünftel | Laufzeit | n |
|---|---|---|
| 1 (schnellstes) | 451 bis 585 s | 42 611 |
| 2 | 586 bis 643 s | 42 739 |
| 3 | 644 bis 676 s | 42 244 |
| 4 | 677 bis 725 s | 42 797 |
| 5 | 726 bis 1800 s | 42 240 |

Summe 212 631. Die Grenzen sind gezählt, nicht modelliert: Rund 20 % liefen bis 585 s, 40 % bis 643 s, 60 % bis 676 s, 80 % bis 725 s.

Auflagen:

- **Andere Strecke:** Die App verlangt 2,41 km, gelaufen wurden 2,4 km. Das sind 14 m, bei diesem Tempo rund 4 s. Entweder als eigene Variante «2,4 km» führen oder den Unterschied nennen. Nicht umrechnen.
- Nur Männer, Alter beim ersten Test im Mittel 20,7 Jahre (Standardabweichung 1,8). Eine Altersspanne beim Test nennt der Artikel nicht; die Angabe 16 bis 25 Jahre gilt für die frühere BMI-Messung. Keine Altersstufen bilden.
- Der Lauf gehört zu einer Testreihe. Reihenfolge und Aufwärmen sind nicht genannt.
- Zwei Drittel der ursprünglich 627 565 Männer fielen heraus, meist wegen fehlender Daten. Als Beginn nennt der Artikel einmal 1995, sonst 1998.
- Nur als «Wehrpflichtige in Singapur» beschriften, nicht als Bevölkerungsnorm. Werte zwischen den Grenzen nicht zu feineren Prozentangaben ausrechnen.

Geprüft und nicht genommen, alle CC BY 4.0: Polizeianwärter Neuseeland [10.1186/s13102-020-00188-7](https://doi.org/10.1186/s13102-020-00188-7) (243 Personen, Männer und Frauen gemischt, Zwischenzeiten angesagt); Feuerwehrrekruten [10.3390/ijerph182211733](https://doi.org/10.3390/ijerph182211733) (89, nach anderen Tests); US-Polizei [10.1186/s40557-016-0112-5](https://doi.org/10.1186/s40557-016-0112-5) (Lauf um Häuserblocks); Polizeirekruten [10.3390/ijerph15112477](https://doi.org/10.3390/ijerph15112477) (253, nur Mittelwerte).

### 12-Minuten-Lauf: Ja, mit Auflagen

[10.1007/s10266-022-00717-5](https://doi.org/10.1007/s10266-022-00717-5), CC BY 4.0, Tabelle 3. Finnische männliche Wehrpflichtige, Tests zu Beginn des Dienstes 2011.

| Strecke | n | Anteil | Anteil bis hierher |
|---|---|---|---|
| unter 2200 m | 2230 | 20,6 % | 20,6 % |
| 2200 bis 2799 m | 6468 | 59,8 % | 80,5 % |
| 2800 bis 3099 m | 1790 | 16,6 % | 97,0 % |
| über 3099 m | 320 | 3,0 % | 100 % |

Summe 10 808. Das sind gezählte Anteile: Rund jeder Fünfte lief unter 2200 m, rund jeder Fünfte 2800 m oder mehr.

Auflagen:

- Nur Männer am Anfang des Wehrdienstes in Finnland, 2011, im Mittel 19,6 Jahre. Nur drei Grenzen, keine Perzentile dazwischen rechnen. Die Wertungen des Artikels («poor», «excellent») nicht übernehmen.
- Untersucht wurden 13 564 Männer; für 2756 fehlt das Laufergebnis, der Grund ist unbekannt. In den fünf grössten Garnisonen wurde nur jeder Fünfte einbezogen, ohne Gewichtung.
- Den Ablauf beschreibt der Artikel kaum. Eine zweite finnische Arbeit ([10.3390/ijerph18063032](https://doi.org/10.3390/ijerph18063032), CC BY 4.0) nennt für denselben Test im Wehrdienst einen eigenen Tag, 10 bis 15 Minuten Aufwärmen und einen Sportplatz. Dass 2011 genauso gemessen wurde, ist anzunehmen, nicht belegt.

**Italienische Schulkinder, zurückgewiesen trotz passender Lizenz.** [10.7717/peerj.15271](https://doi.org/10.7717/peerj.15271), CC BY 4.0, mit offenen Rohdaten: 9477 Zeilen, 11 bis 14 Jahre. Die Perzentile wären rechenbar. In Geschlecht, Alter, Laufstrecke, Grösse und Gewicht gibt es aber nur **4379** verschiedene Zeilen; 5098 sind Wiederholungen, am häufigsten drei gleiche. Bei zufälliger Paarung der Werte wären rund 91 zu erwarten. Jede Zeile trägt trotzdem eine eigene Kennung. Die Bedingung «eine Zählung je Person» ist damit nicht erfüllt. Auch die im Artikel gedruckten Mittelwerte stammen aus diesen Zeilen und fallen deshalb weg. Woher die Wiederholungen kommen, können nur die Autoren sagen.

Weitere, höchstens als Beobachtungswert ohne Einstufung: Fussball-Schiedsrichter in Ankara [10.1017/jns.2023.47](https://doi.org/10.1017/jns.2023.47), CC BY 4.0, 400-m-Bahn, Ablesung in 50-m-Schritten: Stadtebene 2861 ± 195 m (n 69), nationale Ebene 3003 ± 144 m (n 51). Nicht genommen: Physiotherapiestudierende in Polen [10.1155/2020/7154797](https://doi.org/10.1155/2020/7154797) (217 Männer und 538 Frauen, nach Jahrgang zerlegt, Ablauf nicht beschrieben); Militärpolizei Brasilien [10.3390/ijerph192416948](https://doi.org/10.3390/ijerph192416948) (290, am selben Tag nach Kraftübungen); Korea [10.3390/healthcare13070722](https://doi.org/10.3390/healthcare13070722) (53 Männer und 51 Frauen, Ablauf passt, Gruppe zu klein für Perzentile).

### Sprint 30 m und 10 m: Nein

Die App verlangt Start 0,5 m hinter der ersten Lichtschranke, drei Versuche, bester zählt.

| Quelle | Gruppe | Warum nicht |
|---|---|---|
| [10.3390/life14111448](https://doi.org/10.3390/life14111448), CC BY 4.0 | 197 Nachwuchsfussballer, 12 bis 19 J.; 10 m 1,97 ± 0,15 s, 30 m 4,74 ± 0,43 s | Ablauf passt genau. Einteilung aber nur nach Reife, die nicht erhoben werden darf; der Gesamtwert mischt 12- und 19-Jährige. Messfehler derselben Arbeit schon als unplausibel verworfen |
| [10.1186/s13102-024-00855-z](https://doi.org/10.1186/s13102-024-00855-z), CC BY 4.0 | 647 Fussballer, 11 bis 18 J. | dieselben zwei Gründe |
| [10.1017/jns.2023.47](https://doi.org/10.1017/jns.2023.47), CC BY 4.0 | 120 Schiedsrichter | Start 1 m hinter der Schranke, zwei Versuche |
| [10.1186/s13102-025-01453-3](https://doi.org/10.1186/s13102-025-01453-3), CC BY 4.0 | 109 Fussballerinnen, Marokko | Text und Tabelle nennen verschiedene Messgeräte; Altersgruppen passen nicht zu den genannten Altersgrenzen |
| [10.2478/v10078-011-0077-y](https://doi.org/10.2478/v10078-011-0077-y), CC BY 3.0 | Basketballprofis | Startabstand nicht gefunden; Standardabweichung über 10 m mit 0,8 s offenkundig falsch gedruckt |
| [10.1371/journal.pone.0362757](https://doi.org/10.1371/journal.pone.0362757), CC BY 4.0 | 140 Jugendliche, 10 bis 16 J. | nach Reife eingeteilt, breite Altersspanne, zwei Versuche |
| [10.2478/hukin-2014-0120](https://doi.org/10.2478/hukin-2014-0120), CC BY 3.0 | 42 Fussballer | Lasermessung, Fuss auf der Linie |

**Beifang für `sprint_20m`, nicht vertieft:** Schulkinder in Chile, [10.1016/j.jped.2026.101596](https://doi.org/10.1016/j.jped.2026.101596), CC BY 4.0, 1573 Kinder von 6 bis 17 Jahren, Handstoppuhr, zwei Versuche, **modellierte** Perzentile. Jugendbasketball in Portugal, [10.3389/fspor.2021.629453](https://doi.org/10.3389/fspor.2021.629453), CC BY 4.0, Lichtschranke, P10 bis P90 nach Alter. Beide weichen mit zwei Versuchen vom Ablauf der App ab.

### Hinweis: Pendelsprint 5-10-5

Zählt nicht zu den zehn, liegt bei einer anderen Sitzung. Er war schon durchsucht, als das bekannt wurde. Gefunden wurde nichts Passendes:

- [10.3390/children11040396](https://doi.org/10.3390/children11040396), CC BY 4.0: 304 Schulkinder von 13 bis 14 Jahren. Nach der Beschreibung starten sie am äusseren Kegel, nicht in der Mitte.
- [10.3390/jfmk10010008](https://doi.org/10.3390/jfmk10010008), CC BY 4.0: American Football in Italien, je Position 9 bis 14 Personen.
- [10.3389/fspor.2024.1418713](https://doi.org/10.3389/fspor.2024.1418713) Eishockey: 11 Kinder. Weitere Arbeiten mit höchstens 16 Personen je Gruppe.
- [10.1371/journal.pone.0355501](https://doi.org/10.1371/journal.pone.0355501), CC0: anderer Pendellauf.
- Einzelergebnisse der Football-Sichtungen in den USA: namentlich, Rechte nicht geklärt. Nicht geladen.

### 5 km und 10 km: Nein

- Oslo, 10 km, [10.3390/medicina57040389](https://doi.org/10.3390/medicina57040389), CC BY 4.0: 9932 Frauen und 6383 Männer, Tempo nach Altersgruppe. Rennergebnis eines Volkslaufs, kein Testwert. Die Autoren halten die Teilnehmenden selbst überwiegend für Anfänger.
- Bolder Boulder, [10.7717/peerj.2235](https://doi.org/10.7717/peerj.2235), 191 693 Läufe: Läufe statt Personen, Rennen, Rechte an den Ergebnissen offen.
- Bestenlisten [10.1038/s41598-026-46032-9](https://doi.org/10.1038/s41598-026-46032-9): nur Spitzenleistungen.
- 5 km mit 24 kg Last [10.3390/sports13040129](https://doi.org/10.3390/sports13040129): andere Aufgabe. Übrige Treffer: kleine Trainingsstudien oder selbst berichtete Zeiten.

Wer Rennergebnisse als Orientierung zulassen will, müsste das eigens entscheiden. Oslo wäre dann der beste Anfang.

### 30-Minuten-Lauf: Nein

Zwei Suchen, 29 und 7 Treffer. Keiner beschreibt einen maximalen 30-Minuten-Lauf mit Strecke oder Tempo für eine passende Gruppe.

### 400 m Schwimmen: Nein

- [10.3390/ijerph18031010](https://doi.org/10.3390/ijerph18031010), CC BY 4.0: 34 Kinder, 12,1 ± 1,1 Jahre, vier Zeitpunkte, erster 432 ± 72 s. Jungen und Mädchen zusammen, Bahnlänge nicht gefunden.
- [10.2478/hukin-2022-0056](https://doi.org/10.2478/hukin-2022-0056) und weitere: 14 bis 43 Kinder.
- Spanische Bestenlisten [10.3389/fspor.2025.1631870](https://doi.org/10.3389/fspor.2025.1631870): nur die besten 200 je Altersgruppe, Wettkampf.

### FTP über 20 Minuten: Nein

- Triathlon [10.1016/j.clinsp.2026.100977](https://doi.org/10.1016/j.clinsp.2026.100977), CC BY 4.0: Ablauf passt, 25 Männer und 24 Frauen. Unter der Mindestgrösse 30 je Gruppe.
- Radnachwuchs [10.3390/biology10111196](https://doi.org/10.3390/biology10111196), CC BY 4.0: 61 Personen, FTP nur aus dem Stufentest **geschätzt**, nicht gefahren.
- [10.3390/sports7100217](https://doi.org/10.3390/sports7100217) und [10.3390/jfmk6040088](https://doi.org/10.3390/jfmk6040088): je 11 Fahrer; bei der zweiten 17 der 20 Minuten mit vorgegebener Leistung.

### Rampentest auf dem Rad: Nein

Das Ergebnis hängt davon ab, wie schnell die Leistung steigt. Die App legt Stufenhöhe und Stufendauer nicht fest («protokollabhängig»). Ohne diese Angabe ist kein Vergleich möglich.

- [10.1007/s00421-019-04255-x](https://doi.org/10.1007/s00421-019-04255-x), CC BY 4.0: 31 Männer und 26 Frauen, 19 bis 24 Jahre, Steigerung um 25 W alle 10 s. Das ist ein eigener, viel steilerer Test; die Perzentile sind modelliert.
- [10.1186/s40798-023-00622-3](https://doi.org/10.1186/s40798-023-00622-3), CC BY 4.0: 909 Kinder in Frankreich, im Mittel 11,4 Jahre. Die Stufen von 10, 15 oder 20 W je Minute wurden je Kind gewählt; Belastungstest mit Atemgasmessung.
- [10.3389/fspor.2026.1868914](https://doi.org/10.3389/fspor.2026.1868914), CC BY 4.0: 22 junge Radsportler, Auswertung nach Reife.

## Suchprotokoll

Europe PMC, 23.12.2026, zwei Runden, Filter auf freien Zugang und Lizenz CC BY oder CC0. Je Suche wurden höchstens die ersten 18 Treffer nach Titel gesichtet, rund 70 Volltexte ganz oder an den entscheidenden Stellen gelesen.

| Test | Suchbegriffe (verkürzt), Runde 1 mit Trefferzahl |
|---|---|
| 1,5 Meilen | «1.5-mile run», «2.4 km run» mit percentile/normative (29); dieselben mit fitness, military, police, firefighter (26). Runde 2: recruits, conscripts, women; Singapore |
| 5-10-5 | «pro-agility», «5-10-5», «20-yard shuttle» (152); mit normative/percentile (2308). Runde 2: American football, youth, high school |
| Sprint | «30 m sprint», «10 m sprint» mit normative/percentile im Titel (1); sprint mit reference values im Titel (5). Runde 2: percentile in der Kurzfassung, playing position |
| 5 und 10 km | «5-km time trial» (18); «10-km time trial», «10-km race» (14); race times nach Altersgruppen (2). Runde 2: parkrun, recreational runners |
| 30 Minuten | «30-min time trial», «30-min run» mit threshold (29). Runde 2 (7) |
| 12 Minuten | «Cooper test», «12-min run» (60); mit conscripts, recruits, normative im Titel (14). Runde 2: Finnish, police, referees, students |
| 400 m Schwimmen | «400-m freestyle», «400-m front crawl» (22). Runde 2: young, masters, triathletes |
| FTP | «functional threshold power», «20-min time trial» (37); mit normative/percentile (15). Runde 2: 95 %, W/kg |
| Rampentest | «ramp test», «peak power output» mit normative/percentile im Titel (1); «cycle ergometer» mit reference im Titel (2); «ramp test» bei cyclists (4) |

**Grenzen:** Gezielte Suche, keine systematische Übersicht. Bei langen Trefferlisten, vor allem beim Pendelsprint, blieb der grösste Teil ungesehen. Nur englische Suchbegriffe. Amtliche Tabellen ausserhalb von Europe PMC wurden in dieser Runde nicht gesucht; Tabellen mit Nutzungsvorbehalt wurden nicht umgangen.

## Zweite Lesung

Ein unbeteiligter Agent hat Singapur, Finnland und die italienischen Rohdaten gelesen, ohne die erste Lesung zu kennen. Alle Klassengrenzen, Gruppengrössen und Summen stimmen überein, ebenso die 4379 verschiedenen Zeilen. Beide Lesungen kommen zum selben Urteil. Die übrigen Quellen wurden nur einmal gelesen. Alle DOI und Lizenzen in dieser Datei wurden gegen Europe PMC geprüft.

## Entschieden (Koordination, 23.12.2026)

- 2,4 km wird eine eigene Variante.
- Bei den fünf Tests bleibt der Vergleich nur, wenn die App alle Bedingungen der Quelle abfragt.
- Ziel und zweiter Termin bei der ersten Messung gehen an die Sitzung Profil.

Offen ist der Einbau der beiden Quellen durch die Sitzung Referenzen.
