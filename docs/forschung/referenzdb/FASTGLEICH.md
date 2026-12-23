# Fast gleiche Zeilen in den Rohdaten

Stand 23.12.2026. KI-Prüfung, nicht menschlich geprüft. Nur Anzahlen und zusammengefasste Werte, keine Rohdaten. Eine Ursache oder Absicht wird nirgends behauptet.

**Ergebnis: Kein eingebauter Wert muss ausgeblendet werden.** Anlass war die Quelle zum Illinois-Test ([Statistikplan](STATISTIKPLAN.md), Nachtrag 15).

## Eingebaute Werte

| Datensatz | Tests in der App | Treffer | Wirkung ohne die Doppelten |
|---|---|---|---|
| Taekwondo, Iran | `t_test_agility` | nein (50 Zeilen, 5 Messspalten) | keine |
| Sportstudierende, Valencia | `countermovement_jump`, `squat_jump` | nein (156 Zeilen, 10 Messspalten) | keine |
| OpenPowerlifting | `back_squat_1rm`, `bench_press_1rm`, `deadlift_1rm` | einzelne: 145 überzählige von 876 271 Starts | 59 von 400 Gruppen verlieren 1 bis 4 Personen. In 9 Gruppen ändern sich einzelne Werte, höchstens um 0,7 %, immer innerhalb des 95-%-Intervalls. Keine Stufe ändert sich |

Zum Kraftdreikampf: 119 der 124 Fälle liegen im selben Wettkampf. Bei 48 stimmt der Name ganz oder teilweise überein, das spricht für Schreibvarianten derselben Person. Bei 76 sind die Namen ganz verschieden; dort kann es Zufall sein,
weil bei Einzelwettkämpfen nur drei Versuche verglichen werden. Die Zahl ist also eine Obergrenze. **Vorschlag:** Die Werte bleiben, wie sie sind.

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
- **Veröffentlichte Mittelwerte und Perzentile** anderer Autoren, die in der App stehen: Dort liegen uns meist keine Rohdaten vor. Die Illinois-Quelle zeigt, dass Doppelte auch in gedruckten Werten stecken können.
- Eine zweite, unabhängige Rechnung dieser Suche fehlt.
