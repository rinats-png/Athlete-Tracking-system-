# Zusatzvarianten: Testabläufe genau nach der Quelle

Stand 23.12.2026, zu den Betreiberentscheidungen 17, 22 und 25. KI-Lesung am Volltext: zwei unabhängige Auszüge je Test,
Abweichungen am Original nachgesehen. Freigegeben ist damit nichts. Nichts Fehlendes ist ergänzt: Was die Quelle nicht
nennt, steht unter «nicht genannt». Empfehlungen für die App sind Hausregeln und als solche gekennzeichnet.

Für alle Varianten (Hausregeln):

- Bestehende Varianten, ihre Zahlen und Altdaten bleiben unverändert; neue Varianten bekommen neue Zahlen.
- Verlauf, Bestwert und Vergleich je Variante getrennt.
- Ein Vergleich erscheint nur, wenn die Person bestätigt, dass der ganze Ablauf der Quelle eingehalten ist.
- Gruppen unter 120 Personen: nur Mittelwert und Streuung als Beobachtung, kein Rang, keine Note.

## Übersicht

| Test | Quelle | Urteil | Kern |
|---|---|---|---|
| `taaa_test` | 10.1371/journal.pone.0264910, CC BY | lohnt | Tritte je Intervall stehen im Original; der Ablauf der App passt schon |
| `multiple_jump_test` | 10.3390/sports14110482, CC BY | lohnt, mit Messgerät | drei Durchgänge, die fünf besten Sprünge des besten Durchgangs |
| `strength_10rm` | 10.47206/ijsc.v1i1.40, CC BY | lohnt bedingt | Ablauf ist beschreibbar, die Vorbelastung in der Quelle nicht |
| `plank_hold` | 10.3390/app15052722, CC BY (neu) | lohnt, mit Vorbehalt | Erwachsene, eine Verwarnung, Ende beim zweiten Absinken |
| `farmers_carry` | 10.3390/ijerph192113918 und 10.3390/su14116548, CC BY | lohnt nicht | nur nach sieben anderen Tests gemessen; bleibt ausgeblendet |

## `taaa_test`: Tritte je Intervall (Frage 17)

**Ja, das Originalprotokoll trägt die Angabe.** Taati et al. 2022, Methods, Abschnitt «Taekwondo-specific
aerobic-anaerobic-agility (TAAA) test»: «Maximum kicks: maximum number of kicks in a 20-s interval»; ebenso der kleinste
Wert und der Mittelwert (Gesamtzahl geteilt durch 6). Die Rohdaten (Datei `.s003`) führen `Kick1` bis `Kick6` je Person.
Einen Punktwert («TAAA-Score») kennt die Arbeit nicht.

**Ablauf der Quelle:** 6 × 20 s mit 10 s Pause, 4 m zwischen den Linien, wie heute in der App. Sprint zu A, Tritt rechts,
180°-Drehung, Tritt links, Sprint zu B, dort dasselbe. Halbkreistritt (bandal chagi), Beine abwechselnd, Pausen am Start.
Gültig ist ein Tritt hinter der Linie, mit dem Spann, zwischen Nabel und Brustwarzen und mit üblicher Trefferwucht;
beurteilt nach Augenmass, nach einigen Referenztritten vor dem Test.

**Nicht genannt:** Zählweise eines Tritts beim Schlusssignal, Dauer des Aufwärmens, Art des Signals, Bodenbelag,
Wiederholgenauigkeit.

**Vorgabe:**

- Sechs ganzzahlige Felder, gültige Tritte je Intervall 1 bis 6.
- Daraus: Höchstwert, kleinster Wert, Mittelwert = Summe / 6, Ermüdungsindex = (Höchstwert − kleinster Wert) / Summe × 100.
- Nur rechnen, wenn alle sechs Werte vorliegen. Alte Punktwerte bleiben lesbar und werden nie umgerechnet.
- Eine zweite Person zählt und beurteilt die Tritte.

**Beobachtungswerte:** Männer ab 18, roter oder schwarzer Gurt, mindestens drei Jahre Erfahrung, n = 39. Eigene Rechnung
aus der Rohdatendatei `.s003` (Blattname «S2 File-Power Test»), Streuung als Stichproben-SD, weil die gedruckte Gruppe 17-Jährige enthält.

| Kennzahl | Mittel | SD |
|---|---|---|
| Höchstwert | 13,08 | 1,09 |
| Mittelwert je Intervall | 11,07 | 1,01 |
| kleinster Wert | 9,51 | 1,07 |
| Ermüdungsindex (%) | 5,43 | 1,80 |

Gerechnet aus `Kick1` bis `Kick6`. Die fertige Spalte `Max_Kicks` ist in zwei Zeilen falsch (ID 16 und 47) und ergäbe
13,05 ± 1,07. Früher von uns genannte 13,05 sind damit überholt; Wissenschaft 1 hat das unabhängig bestätigt. Nur Männer, zu wenige für Einordnungen. Die Klassen aus
Tabelle 3 nicht übernehmen: Sie enthalten Minderjährige.

## `multiple_jump_test`: 10/5-Test, bester von drei Durchgängen

**Ablauf der Quelle:** 15 min Aufwärmen; davor drei maximale CMJ, 4 min Pause; ein lockerer Probedurchgang. Dann drei
maximale Durchgänge mit 90 s Pause. Je Durchgang ein Gegenbewegungssprung und danach zehn Sprünge, beidbeinig, Hände an den
Hüften, Hüfte und Knie steif, möglichst hoch bei möglichst kurzem Bodenkontakt.

**Wertung:** Der erste Gegenbewegungssprung zählt nicht. Je Sprung RSI = Höhe (m) / Kontaktzeit (s), Höhe aus der Flugzeit.
Je Durchgang das Mittel der fünf Sprünge mit dem höchsten RSI; es zählt der Durchgang mit dem höchsten Wert.

**Gerät:** optisches Kontaktgitter (MuscleLab). Andere Geräte sind in der Quelle nicht verglichen.

**Nicht genannt:** Umgang mit ungültigen Sprüngen, Bodenbelag, Schuhe.

**Vorgabe:** neue Zahl für `jumpForm`, etwa `best_five_of_three_sets`; drei Durchgänge, 90 s Pause. `best_five` bleibt für
einen einzelnen Durchgang und ohne Vergleich. Gerät als Pflichtangabe; Vergleich nur bei optischem Kontaktgitter (Hausregel).

**Beobachtungswerte (RSI, m/s):** Männer 1,20 ± 0,35 (n = 45, 37,2 ± 10,5 Jahre), Frauen 0,91 ± 0,32 (n = 46,
36,8 ± 8,3 Jahre), Freizeitsport.

**Sicherheit:** hohe Sprungbelastung, nur ausgeruht und beschwerdefrei.

## `strength_10rm`: Bankdrücken und sitzendes Frontdrücken

**Ablauf der Quelle:** 5 bis 10 min Aufwärmen mit Dehnen. Startlast selbst gewählt, sicher für 5 bis 8 Wiederholungen. Etwa
3 min Pause, dann mehr Gewicht; mindestens fünf, höchstens acht Sätze. Danach Versuche mit weniger oder mehr Gewicht, bis das
10RM gefunden ist: «the most weight that could be lifted for 10 repetitions with good technique», ausdrücklich nicht bis zum
völligen Versagen. Hilfe durch die Sicherungsperson macht den Versuch ungültig.

**Frontdrücken:** Lehne 75°, Stange vor dem Gesicht bis direkt unter das Kinn, nicht bis zum Schlüsselbein.

**Nicht genannt:** Griffbreite und Umkehrpunkt beim Bankdrücken (nur Verweis auf NSCA), Pause zwischen den Übungen,
kleinster Lastschritt.

**Offene Schwäche:** Fünf Übungen in zufälliger Reihenfolge. Vor dem Bankdrücken lagen also bei jeder Person unterschiedlich
viele andere Übungen. Eine einzelne Messung in der App ist frischer; der Vergleich braucht diesen Hinweis.

**Vorgabe:** geführtes Herantasten wie oben als eigene Angabe; `pressExercise` bekommt eine neue Zahl für das Frontdrücken mit
75°-Lehne. Körpergewicht wird für den Vergleich gebraucht. Vergleich nur für das Drückfeld, nie für die Summe mit Kniebeuge:
Die Quelle hat keine Kniebeuge.

**Vergleichswerte:** Männer 18 bis 25, Studenten, Vortest, acht Klassen nach Körpergewicht (Bankdrücken n = 44 bis 301,
Frontdrücken n = 45 bis 294), Tabellen 7 und 9. Die CSV-Dateien `docs/forschung/welle2/strength_10rm__piper_m_*.csv`
stimmen in allen 208 Werten mit dem Original überein. Die Tabellen 8 und 10 gelten nach 12 Wochen Training und gehören nicht
dazu; einer der beiden Auszüge hatte 76 Werte daraus übernommen, am Original berichtigt. P25 und P75 sind nicht gedruckt.

**Sicherheit:** Sicherungsperson oder Ablagen sind Pflicht.

## `plank_hold`: Unterarmstütz mit einer Verwarnung

Die bisherige Quelle (10.1186/s12889-018-5891-x) hat nur Werte für 8 bis 12 Jahre und zählt jeden Formfehler. Neu gefunden:
**10.3390/app15052722** (CC BY 4.0), Erwachsene von 18 bis 62 Jahren.

**Ablauf der Quelle:** Unterarme auf, Ellbogen 90°, Handflächen flach am Boden, Füsse zusammen. Die Zeit beginnt, wenn die Knie
abheben. Ein Band liegt 3 cm unter den Beckenkämmen. Beim ersten Kontakt gibt es eine Verwarnung, beim zweiten endet der
Test. Maximale Haltezeit, Stoppuhr. Im Aufwärmen dreimal 20 s Unterarmstütz, Mobilisation und zehn Beckenheber.

**Nicht genannt:** Pause zwischen Aufwärmen und Test, Schuhe, Anfeuern, Zahl der Versuche ausdrücklich, n je Geschlecht.

**Vorgabe:** Die Regel wertet nur das Absinken der Hüfte und passt damit besser zur App als die Kinderstudie. `stopRule` 2
(`one_correction`) ist für die Kinderstudie angelegt; deshalb eine neue Zahl, etwa `one_warning_hip_band`. Fussstellung
«zusammen», Band und Aufwärmen gehören zum bestätigten Ablauf.

**Beobachtungswert (Haltezeit, s), Wiederholungssitzung:** Männer und Frauen zusammen 162,72 ± 76,88 (n = 82). Die erste Sitzung
(158,65 ± 72,15) folgte auf Maximalkontraktionen und eignet sich weniger.

**Nur die gedruckte Gesamtzeile verwenden** (Festlegung der Koordination vom 23.12.2026). Die Zeilen nach Geschlecht bleiben draussen,
weil n je Geschlecht nicht gedruckt ist; abgeleitet wären es 51 Männer und 31 Frauen, damit ergibt sich genau die Gesamtzeile. Die Zeilen
nach Alter sind rechnerisch unmöglich (Gesamtstreuung kleiner als beide Teilstreuungen), die Angaben zum Messfehler unbrauchbar. In der
Anzeige muss stehen: Geschlechter gemischt, überwiegend jung, sehr grosse Streuung.

**Weitere Quellen:** 10.3390/ijerph21030274 (CC BY, 296 Feuerwehrmänner) nennt keine genaue Abbruchregel.
10.1186/s12889-025-24711-y (CC BY) trennt nicht nach Geschlecht. 10.2478/hukin-2014-0011 hätte den besten Ablauf mit Perzentilen
je Geschlecht, bleibt aber wegen widersprüchlicher Lizenzangaben gesperrt: Der
Anfrageentwurf steht in [anfragen-leistung.md](../anfragen-leistung.md), Nr. 11; versendet ist nichts.

## `farmers_carry`: keine Zusatzvariante

2 × 18 kg, 4 × 22,86 m, Zeit ab Bewegungsbeginn. Beide freien Arbeiten beschreiben dieselben Lehrgänge derselben Feuerwehr;
das Tragen kam als letzter von acht Tests in rund 90 min. Eine frei nutzbare Messung ausgeruhter Personen wurde nicht gefunden.
Ein Vergleich wäre nur ehrlich, wenn man die ganze Testreihe nachmacht. Das lohnt den Aufwand nicht. Der Test bleibt ohne
Fremdvergleich; der eigene Verlauf bleibt nutzbar.

## Weitere Tests nach Nutzen

Reihenfolge nach Zahl der Personen, die etwas davon hätten, Güte der Daten und Aufwand (Hausregel). «Zweimal gelesen» heisst:
zwei unabhängige Auszüge am Volltext oder an den Rohdaten.

| Rang | Test | Quelle, Lizenz | Gruppe und Werte | Was nötig ist | Gelesen |
|---|---|---|---|---|---|
| 1 | `cooper_12min` | 10.3390/healthcare13070722 mit Korrektur 10.3390/healthcare13101100, CC BY | Erwachsene, im Mittel 35 Jahre: Männer 2683,32 ± 499,40 m (n = 53), Frauen 2264,55 ± 367,21 m (n = 51) | keine Variante; Hinweis 10 min Einlaufen und 400-m-Bahn | zweimal |
| 2 | `cooper_12min` | 10.3389/fpubh.2017.00206, CC BY | Männer um 19 Jahre: 2533,1 ± 336,4 m, Median 2550 (n = 1629) | keine Variante; Ablauf kaum beschrieben, Strecken unter 1200 m ausgeschlossen | zweimal |
| 3 | `trunk_extension_endurance` | 10.7717/peerj.14469, CC BY, Rohdaten | Frauen 20 bis 45 Jahre: 152,8 ± 59,2 s (n = 51) | drei Gurte, Tischkante, Arme vor der Brust festlegen | zweimal |
| 4 | `side_plank_endurance` | dieselbe | Frauen: links 62,4 ± 27,5 s, rechts 60,2 ± 26,9 s (n = 51) | Variante «oberer Fuss vor dem unteren» | zweimal |
| 5 | `burpee_test_3min` | 10.7759/cureus.50710, CC BY | 18 bis 22 Jahre: Männer 66,2 ± 17,0 (n = 70), Frauen 55,7 ± 11,4 (n = 52) | eigene Zählregel; Bewegungsablauf nicht beschrieben, «Haltung statt Tempo» | zweimal |
| 6 | `run_1_5_mile` | 10.1186/1745-6673-6-26, CC BY | FBI-Anwärter: Männer 11,3 ± 1,0 min (n = 2551), Frauen 12,7 ± 1,2 min (n = 649) | nur nach Liegestützen, Sit-ups und 300 m; gleiche Schwäche wie beim Farmers Carry | zweimal |
| 7 | `mcgill_flexor_endurance` | 10.7717/peerj.14469, CC BY, Rohdaten | Frauen: 181,0 ± 101,8 s (n = 51), sehr schief | Variante «Füsse frei», Fussstellung nur aus der Abbildung | zweimal |

Empfehlung: 1 bis 4 angehen, 5 bis 7 zurückstellen. Beim Cooper-Test nennt die Quelle zwei Strecken; hier steht die auf der
Bahn gemessene («Traditional Cooper test»), nicht die der Uhr. Zwischen Laufbandtest und Cooper-Test lagen mindestens drei Tage.
Bei 3, 4 und 7 sind nur 17 Männer in den Daten, also kein Wert für Männer. `ckcuest` ist schon als mögliche Variante geführt;
ein neuer Zweitleser kam nicht an den Volltext.

**Geprüft und verworfen:**

- 10.3390/healthcare11212901 (Cooper, Polizeikadetten): zählt Messungen statt Personen, Altersgruppen wirken vertauscht.
- 10.1038/s41598-023-41803-0 (Cooper, Studierende): Ablauf und Reihenfolge fehlen.
- 10.3390/life16091520 (Ruffier): Ablauf, Pulszeiten und Formel fehlen.
- 10.3390/data11020034 (Hang): Datensatz ist wegen unglaubwürdiger Körpermasse gesperrt, zudem Beugehang.

**Nicht neu gesucht:** `repeated_sprint_bike`, `critical_power_test`, `crawl_30m`, `sprawl_test_60s`, `punch_test_180s`,
`kick_test_60s`, `fencing_endurance_test`, `eccentric_adductor_strength`, `isometric_adduction_single_leg`, `five_bound_test`,
`repeated_jump_15s`, `shuttle_5_10_5`. Dort gilt der bisherige Stand.

## Verlagsarbeiten (Frage 12)

- 10.1016/j.jsams.2026.03.021 ist selbst die Arbeit zum Schwimm-Stufentest. Keine freie Fassung ausserhalb des Verlags
  gefunden. Laut Kurzfassung nur 24 Personen insgesamt; als Vergleichsgruppe damit ungeeignet, auch mit Volltext.
- 10.1016/j.jbiomech.2026.113575 (Drehmoment des Rumpfes): keine freie Fassung gefunden. Eine verwandte Dissertation hat
  andere Personen und keine offene Lizenz; keine Werte übernommen.
