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
| `plank_hold` | 10.1186/s12889-018-5891-x, CC BY | in Arbeit | nur 8 bis 12 Jahre; Suche nach Werten Erwachsener läuft |
| `farmers_carry` | 10.3390/ijerph192113918, CC BY | in Arbeit | letzter von acht Tests; Suche nach Werten in ausgeruhtem Zustand läuft |

## `taaa_test`: Tritte je Intervall (Frage 17)

**Ja, das Originalprotokoll trägt die Angabe.** Taati et al. 2022, Methods, Abschnitt «Taekwondo-specific
aerobic-anaerobic-agility (TAAA) test»: «Maximum kicks: maximum number of kicks in a 20-s interval»; ebenso der kleinste
Wert und der Mittelwert (Gesamtzahl geteilt durch 6). Die Rohdaten (S3 File) führen `Kick1` bis `Kick6` je Person.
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
aus S3, Streuung als Stichproben-SD, weil die gedruckte Gruppe 17-Jährige enthält.

| Kennzahl | Mittel | SD |
|---|---|---|
| Höchstwert | 13,08 | 1,09 |
| Mittelwert je Intervall | 11,07 | 1,01 |
| kleinster Wert | 9,51 | 1,07 |
| Ermüdungsindex (%) | 5,43 | 1,80 |

Gerechnet aus `Kick1` bis `Kick6`. Die fertige Spalte `Max_Kicks` ist in zwei Zeilen falsch (ID 16 und 47) und ergäbe
13,05 ± 1,07. Früher von uns genannte 13,05 sind damit überholt. Nur Männer, zu wenige für Einordnungen. Die Klassen aus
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

## Verlagsarbeiten (Frage 12)

- 10.1016/j.jsams.2026.03.021 ist selbst die Arbeit zum Schwimm-Stufentest. Keine freie Fassung ausserhalb des Verlags
  gefunden. Laut Kurzfassung nur 24 Personen insgesamt; als Vergleichsgruppe damit ungeeignet, auch mit Volltext.
- 10.1016/j.jbiomech.2026.113575 (Drehmoment des Rumpfes): keine freie Fassung gefunden. Eine verwandte Dissertation hat
  andere Personen und keine offene Lizenz; keine Werte übernommen.
