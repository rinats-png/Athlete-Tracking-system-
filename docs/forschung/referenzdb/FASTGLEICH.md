# Fast gleiche Zeilen in den Rohdaten

Stand 23.12.2026. KI-Prüfung, nicht menschlich geprüft. Nur Anzahlen und zusammengefasste Werte, keine Rohdaten. Eine Ursache oder Absicht wird nirgends behauptet.

**Ergebnis: Kein eingebauter Wert muss ausgeblendet werden.** Anlass war die Quelle zum Illinois-Test ([Statistikplan](STATISTIKPLAN.md), Nachtrag 15).

## Eingebaute Werte aus eigener Rechnung

| Datensatz | Tests in der App | Treffer | Wirkung ohne die Doppelten |
|---|---|---|---|
| Taekwondo, Iran | `t_test_agility` | nein (50 Zeilen, 5 Messspalten) | keine |
| Sportstudierende, Valencia | `countermovement_jump`, `squat_jump` | nein (156 Zeilen, 10 Messspalten), aber die Körpergrösse wiederholt sich blockweise | keine; beide Sprünge sind in der App bereits gesperrt |
| OpenPowerlifting | `back_squat_1rm`, `bench_press_1rm`, `deadlift_1rm` | einzelne: 145 überzählige von 876 271 Starts | In 9 bis 14 von 400 Gruppen ändern sich einzelne Werte, höchstens um 0,74 %, immer innerhalb des 95-%-Intervalls. Kein Perzentil fällt weg |

Zum Kraftdreikampf: 119 der 124 Fälle liegen im selben Wettkampf. Bei 48 stimmt der Name ganz oder teilweise überein, das spricht für Schreibvarianten derselben Person. Bei 76 sind die Namen ganz verschieden; dort kann es Zufall sein,
weil bei Einzelwettkämpfen nur drei Versuche verglichen werden. Die Zahl ist also eine Obergrenze. 55 Fälle haben gar keinen eingetragenen Versuch und stützen sich nur auf Körpergewicht und Bestwerte. Die Spanne 9 bis 14 kommt daher,
welcher von zwei Starts am selben Tag bleibt. **Entscheid der Koordination vom 23.12.2026:** Die Werte bleiben, wie sie sind.

**Valencia, Körpergrösse:** In 28 % der Zeilen steht 40 Zeilen weiter dieselbe Grösse (Zufall höchstens 11 %), die längste Folge gleicher Werte ist 6 (Zufall höchstens 5). Gewicht, Sprünge und Haltezeiten wiederholen sich dort nicht.
Es sind also keine doppelten Personen. Der Befund stützt die bestehende Sperre und steht jetzt in der vorbereiteten Rückfrage ([Nr. 10](../anfragen-leistung.md)).

**Zweite Rechnung:** Ein unbeteiligter Agent hat die drei Datensätze mit eigenem Code gerechnet, ohne die erste Suche zu kennen. Treffer und Überzählige stimmen überein (0, 0, 145), und er erhält alle 400 App-Gruppen des Kraftdreikampfs genau.

## Eingebaute gedruckte Werte anderer Autoren

29 Quellen, Stand des Zweigs `cloud/integration` (15c16122). Geprüft ist nur, was frei beiliegt.

| Quelle | Tests in der App | Rohdaten | Ergebnis |
|---|---|---|---|
| Lesinski 2020 | `countermovement_jump` | Beilage, CC BY 4.0 | 704 Zeilen, 15 Messspalten, **0 Treffer**. Gedruckte Perzentile bis auf höchstens 0,5 cm nachgerechnet |
| Kjær 2016 | `modified_push_up_test`, `vertical_jump_reach` | Beilage, CC BY 4.0 | 726 Zeilen, 11 Messspalten, **0 Treffer**. Alle 19 Gruppen mit n, Mittel und Streuung genau nachgerechnet |
| Jiménez-Reyes 2018 | `squat_jump` | Beilage, CC BY 4.0 | 558 Zeilen, 9 Messspalten: 6 Zeilen sind unter verschiedenen Kürzeln gleich. **Keine davon in den zwei App-Gruppen** (Fussball 34, Handball 31), die Werte bleiben gleich |
| Houtkamp 2026 | `vo2max_ergospirometry` | im Archiv OSF, Lizenz ungeprüft | **nicht geprüft:** Der Anbieter lehnt den automatischen Abruf ab; ein Abruf von Hand wäre nötig |
| NCHS 2013 | `inverted_row_max_reps` | öffentlich, mit Nutzungsvereinbarung | nicht geladen, wartet auf den Betreiber |
| Allisse 2025 | `shuttle_5x5m` | Beilage enthält nur Mittelwerte | nicht prüfbar |
| Aandstad 2021, Dodds 2014, Koivunen 2026, Lockie 2022, Nikolaidis und Knechtle 2021, Nowak 2025, Podstawski 2022, Ramos 2021, Ruza 2026, Schwesig 2019, Tomkinson 2024, Wąsacz 2026 | je eigener Test | nur auf Anfrage oder beschränkt | nicht prüfbar |
| Ji 2022, Krichen 2026, Loe 2013, Nikolaidis 2018 (zwei Arbeiten), Pratt 2021, Suszter 2026, Talaber 2022, Tremblay 2018 | je eigener Test | keine Rohdaten beigelegt | nicht prüfbar |
| Piper 2021, Weakley 2026 | `strength_10rm`, `bronco_shuttle_1200m` | nicht im offenen PMC-Bestand | keine Rohdaten gefunden |

## Nicht eingebaute Datensätze

| Datensatz | Tests | Treffer | Wirkung ohne die Doppelten |
|---|---|---|---|
| Irland, Schulen | `plank_hold`, `standing_broad_jump` | **ja: 97 von 1215 Zeilen beteiligt, 59 überzählig** | Median Weitsprung Jungen 1,58 → 1,55 m, die übrigen drei Mediane gleich. Ein Perzentil ändert sich um 5,6 % |
| China, Studierende | `standing_broad_jump`, `run_1000m` | wenige: 2019 7, 2020 32, 2021 36 beteiligte Zeilen von je 11 307 bis 12 282 | 1000 m, Männer 22 Jahre: Median 239 → 240 s; sonst höchstens 0,5 % |
| Fussballschulen, China | `sprint_10m`, `sprint_30m`, `standing_broad_jump` | 2 Paare von 167 Zeilen | Median Weitsprung 2,22 → 2,21 m, sonst gleich |
| U15-Fussball, Kroatien | Sprints, `vertical_jump_reach`, `standing_broad_jump` | 1 Paar von 177 Zeilen, 54 von 58 Messungen gleich, zwei Vereine | Mediane gleich, sonst höchstens 0,2 % |
| Laufzeiten Freizeit | `run_5k`, `run_10k`, `marathon_finish_time` | 1 Paar von 2303 | keine |
| Tschechien, Jugend | `beep_test_20m` | 1 Paar von 1173 | keine |
| Akademie, Schottland | Sprints, `countermovement_jump` | 1 Paar von 2016 | keine |
| Sprung mit Bremsimpuls; Jugendfussball; Ruffier-Dickson; Rugby League U15; Sit-and-Reach Norwegen | je eigener Test | nein | keine |
| 1,5-Meilen-Lauf; Sprung untrainiert, Ecuador; Shuttle-Run Barcelona | je eigener Test | kein Hinweis auf kopierte Blöcke | nicht gerechnet; nur eine Messspalte, einzelne Doppelte sind dort nicht erkennbar |

**Irland** bleibt gesperrt. Der Befund kommt als weiterer Grund zur ungeklärten Häufung bei 180 s hinzu. In den meisten Paaren weicht das Alter ab, in vielen auch die Schule.

## Regel

- **Treffer:** Zwei Zeilen stimmen in mindestens 80 % der bei beiden gefüllten Messspalten überein, bei mindestens fünf solchen Spalten. Kennung, Alter, Geschlecht, Gruppe und Abgeleitetes wie der BMI zählen nicht.
  Welche Spalten je Datensatz zählen, steht in [fastgleich.py](../../../scripts/referenzdb/fastgleich.py).
- **Zufall:** Dieselbe Suche nach dem Mischen jeder Spalte ergab überall 0 Treffer. Das Mischen löst aber auch echte Zusammenhänge auf, etwa zwischen Grösse und Gewicht; einzelne Treffer können also trotzdem Zufall sein.
- **Positivprobe:** Bei der Illinois-Quelle findet die Regel alle 34 bekannten Paare.
- **Kraftdreikampf:** gleiches Geschlecht, gleiches Körpergewicht und dieselben Versuche unter verschiedenen Namen, bei mindestens sechs eingetragenen Versuchen auch über Wettkämpfe hinweg. Sonst nur im selben Wettkampf ([fastgleich_opl.py](../../../scripts/referenzdb/fastgleich_opl.py)).
- **Wirkung:** Je Treffer blieb eine Zeile, dann lief die unveränderte Rechnung neu.

## Nicht geprüft

- **Sprint 40 m** und **Schwimmen (Born)**: wegen offener Rechte zurückgehalten und nicht geladen. Beide sind nicht in der App.
- **26 gedruckte Quellen** in der App, siehe oben. Die Illinois-Quelle zeigt, dass Doppelte auch in gedruckten Werten stecken können.
- Die Datensätze ausserhalb der App und die drei Beilagen sind nur einmal gerechnet.
