# Gegenprüfung Formelabgleich, neun Bereiche

Stand 23.12.2026. Geprüft von einer KI-Sitzung, keine fachliche Freigabe, keine Abnahme. Endstand: `908c00a0`, siehe «Endurteil» am Schluss. Die Abschnitte davor beschreiben ältere Stände.

## Stichprobe der Zuordnungsmatrix: Auswahl, festgelegt vor der Prüfung

Die Matrix kennt keine Spalte «Folge für die Anzeige». Als hoch gilt hier:

- jeder Rechenweg mit Registereintrag (die Zahl wird mit Formel angezeigt), und
- weitere, die ein Urteil oder einen der neun Bereiche tragen: A-06, A-07, A-18, A-40, B-23b, B-24a, B-25, B-43b, B-44a, B-44b, C-10, C-11.

Zusammen 85. Dazu 30 der übrigen 257, geordnet nach SHA-256 von «abgleich-2312:» und Nummer, die ersten 30: E-08, D-37, A-54, C-47, C-08, A-10, D-22, C-57, C-36, B-43c, A-56, A-30, B-02a, B-48a, A-32, A-23, D-28, A-48, D-43, A-61, A-69, A-80b, D-30, D-23, A-43, D-17, B-42, A-81, C-60, B-23a.

Zusammen 115 von 342. Geprüft wird je Weg: (a) Datei und Rechnung vorhanden, (b) Beschreibung trifft den Code, (c) Registereintrag richtig, auch das «–», (d) Stand der Mathematikprüfung noch gültig.

## Älterer Zwischenstand zu `ef773cea` (kein Urteil)

Geprüft wurde `ef773cea`. Auf Weisung angehalten; Matrix-Stichprobe, die zwei Sollwerte in `mathematik-b` und das Urteil stehen aus.

### Eigene Rechnung gegen die Quelle

| Punkt | Ergebnis | Stand |
|---|---|---|
| Schwimmschwelle | 20 000 Zufallspaare gegen eine eigene Gerade durch zwei Punkte; zwei Abweichungen genau bei t400 = 2·t200, beide aus der Rundung meiner Rechnung | richtig |
| Sprungprofil | 20 000 Zufallsfälle gegen eigene Ausgleichsgerade: Formel und Reihenfolgesperre stimmen. Der Hinweis hängt aber an der Last statt am Höhenunterschied | teilweise |
| Koppeltest | 5 000 Zufallsfälle stimmen. Unmögliche Gesamtzeiten bleiben im Vergleich und werden Bestleistung | teilweise |
| 0/0 | kein Seitenunterschied bei den drei Tests, die 0 zulassen | richtig |
| HYROX | mit und ohne Roxzone getrennt. Der Grund nennt die Roxzone nicht, nur «anders gemessen (Methode, Ausführung, Protokoll oder Last)» | richtig, Text unklar |
| Grappling, 1RM-Hinweis, Pulswerte, Index | Randwerte wie beschrieben | richtig |

Sprungprofil, 80 kg, Weg 35 cm, 35 cm ohne Last: 40 kg/34 cm ergibt 226,8 W/kg, 20 kg/34,5 cm ergibt 229,2 W/kg, beide ohne Vorbehalt. Zum Vergleich 40 kg/22 cm: 25,7 W/kg.
Ein Messfehler von ±1 cm verschiebt 20 kg/33 cm von 61,2 auf 43,1 oder 116,9 W/kg.

Zu HYROX: Das Regelwerk wurde nicht abgerufen. Dass die Roxzone zur Gesamtzeit gehört, stützt sich auf eine Kurzfassung und auf Tabellenauszüge einer zweiten Arbeit (nach PubMed: [10.1123/ijspp.2026-0098](https://doi.org/10.1123/ijspp.2026-0098), [10.3389/fphys.2026.1847569](https://doi.org/10.3389/fphys.2026.1847569)).

### Alte Ergebnisse ohne Pflichtvorgabe

- Alle bleiben in «Meine Werte», Bericht und CSV. Der Grund steht am Ergebnis; Bericht und CSV nennen nur «unvollständig».
- Widerspruch am Ergebnis: «mit keinem anderen vergleichbar» und zugleich «Das ist dein Ausgangswert … Damit vergleichst du alles».
- Ist das jüngste Ergebnis ohne Last, zeigt die Kurve nur dieses; die vergleichbaren mit Last fallen heraus. Der Verlauf nennt die fehlende Vorgabe nicht.

### Registereintrag `css_pace_s_100m`

Formel und Quelle stimmen (Volltext, nach PubMed: [10.5114/jhk/170882](https://doi.org/10.5114/jhk/170882)). Die Notiz «ohne Schätzfehler» kann als «fehlerfrei» gelesen werden (ebenso fr, es, nl, sv, nb, da); gemeint ist: Der Fehler lässt sich aus zwei Zeiten nicht berechnen. Englisch ist richtig.

### Prüffälle

- Rot: `durability.spec.ts` (61, 136, 163) und `mathematik-c.spec.ts` (2421). `durability` ist auf `9c05b450` grün; `mathematik-c` wurde dort nicht gegengelaufen.
- Grün in getrennten Läufen: 334, 51 und 195 Fälle. Zwei dieser Läufe endeten am Zeitlimit; nicht alle betroffenen Dateien sind gelaufen.
- Typprüfung, `checkLocale` und `zuordnungsmatrix.mjs --pruefen` ohne Fehler.

## Zweite Zufallsstichprobe für `2a28eef3`: Auswahl, festgelegt vor der Prüfung

Aus den 227 Wegen, die nicht in der ersten Auswahl waren, geordnet nach SHA-256 von «abgleich-2a28eef3:» und Nummer, die ersten 40: C-22, A-53, B-34a, A-65, E-02, C-70, D-13, C-07, D-36, D-10, B-08b, C-62, D-47, B-21a, A-80, D-55, D-73, C-65, B-23f, E-24, A-57, C-56, D-32, A-12, B-17f, A-01, A-14, D-42, A-62, B-17d, B-23e, A-68, A-67, A-26, D-26, A-42, C-78, A-71, D-52, A-81b.

## Endurteil für `908c00a0`

Geprüftes von `2a28eef3` gilt weiter, soweit der Code unverändert ist. Neu geprüft: Vermerk am Wert, geänderte Prüffälle, Seilklettern, Probe-Merge.

**Übernahme in die Integration: ja.** Kein Befund mit hoher Folge offen. Bedingung: Wird mit `cloud/s-korrektur-3` zusammengeführt, sind die beiden Textkonflikte und die drei stillen Folgen unten vorher zu lösen.

**Auslieferung: nein.** Offen sind die Entscheidung des Betreibers zum Sprungprofil und zu alten Ergebnissen ohne Pflichtvorgabe, die Fachprüfung der KYDON-Festlegungen und die Punkte unten.

### Ergebnis je Punkt

| Punkt | Ja/Nein | Beleg |
|---|---|---|
| Sprungprofil trägt keinen Vergleich mehr | ja | 25/25,5/24,5/25/34 cm mit 40 kg (28,2 bis 226,8 W/kg): keine Veränderung, Bestleistung, kein Urteil bei der fünften Messung, kein Ziel, kein Rang, kein Gruppenmedian, kein Jahresbestwert. Am Bildschirm geprüft: Ergebnis, Start, Verlauf, Testdetail, Analyse, Jahr, Bericht, Leistungsprofil. Gruppe nur gerechnet. CSV führt den Wert mit `questionable`, ohne Grund |
| Vermerk «Mit Vorbehalt, kein Vergleich» überall neben dem Wert | teilweise | Vorhanden auf Start, Übersicht, Verlauf, Meine Werte, Testdetail, Bericht, Einseiter und Diagnostik. Text zum Weitergeben, Kalender, Batterie, Sport, Stationsliste und Analyse nur im Code gesehen. Es fehlen drei Stellen (unten). Gruppenvergleich und Testtagsbericht lassen solche Werte ganz weg |
| `richtung-alle.spec.ts`: berechtigt | ja | Nicht abgeschwächt: 160 von 161 Tests werden weiter in beiden Richtungen geprüft, jetzt mit Pflichtangaben. Der vierte Fall verlangt, dass nur `fv_profile_jump` ausgenommen ist; eine weitere Ausnahme macht ihn rot |
| Seilklettern: keine Altbestände mit `ropeHeightM` | ja | Das Pflichtfeld hiess im verfügbaren Verlauf immer `heightM`, auch auf `main`. `ropeHeightM` stand nur in Prüffällen, nie in `src`, Migrationen oder Funktionen. Der Verlauf reicht hier nur bis 07.10.2026 zurück; Datenbestände wurden nicht eingesehen |
| Folge für gültige Sprungprofile wird erklärt | teilweise | Auch gültige Profile verlieren jede Entwicklung. Der Grund steht am Ergebnis und im Verlauf, daneben stehen aber drei widersprechende Texte (unten) |
| Ziel nur aus vergleichbaren Messungen | ja | nur unmögliche oder unvollständige: kein Fortschritt; gemischt: Start und Stand aus den vergleichbaren; Gegenrichtung in beiden Richtungen richtig |
| Koppeltest, unmögliche Gesamtzeit | ja | keine Bestleistung, kein Bezug, kein Rang |
| Ohne Pflichtangabe: Grund statt «Ausgangswert», Bezug jüngste vergleichbare | ja | |
| Tragetest nach fester Vorschrift | ja | ohne Zahlen, 36 kg, 18 kg, 91 m und 91,44 m sind gleich. Getrennt bleiben 60 kg, 50 m, andere Ausführung, fehlende Ausführung und eine eingetragene Abweichung («einseitig getragen»). Ein eigenes Feld für einseitiges Tragen gibt es nicht |
| Prüfdaten | ja | In messvarianten, durability, testAufwand und mathematik-c C-18, C-76 sowie mathematik-b B-55 nur Eingaben ergänzt, keine Sollwerte geändert |
| Sollwert B-44 (0/0) | ja | neues Soll richtig: Der Quotient hat den Nenner 0. Das alte Soll war falsch |
| Sollwert B-23 (Koppeltest) | ja | Formel unverändert richtig. Das alte Soll verlangte auch Zahlen für unmögliche Läufe (3,4 % der Zufallsfälle unter 2:00/km). Die Grenze 2:00/km ist eine Festlegung von KYDON |
| Drei Zählweisen getrennt | ja | 54 Registereinträge, 342 Rechenwege, 100 externe Schlüssel sind ausdrücklich nicht gleichgesetzt; 52 ist als älterer Stand erklärt |
| Probe-Merge mit `cloud/s-korrektur-3` @ `05131e5d` | nein, nicht ohne Nacharbeit | siehe «Probe-Merge» |

### Offene Befunde

| Folge | Befund |
|---|---|
| mittel | `/fragen` zeigt den Wert ohne Vermerk und mit falschem Grund: «Einzige Messung: 226.794 W/kg … Für einen Verlauf braucht es eine zweite» und «Unter anderen Bedingungen gemessen und deshalb nicht verglichen: 4». Eine zweite Messung ändert nichts, und die Bedingungen waren gleich (`askKydon.ts`) |
| niedrig | Verlauf, «Deine Journey»: «Erste Messung … FV-Profil Sprung · 28,2» ohne Vermerk |
| niedrig | Einstiegssequenz (`introScenes.ts`) zeigt den Wert ohne Vermerk; nur gerechnet, nicht am Bildschirm gesehen |
| mittel | Verlauf des Sprungprofils nennt für die übrigen Messungen einen falschen Grund: «Nicht in der Kurve, weil anders gemessen (Methode, Ausführung, Protokoll oder Last): 4». Sie wurden gleich gemessen (`ExcludedNote.tsx`). Gleiches gilt für unmögliche Koppeltests |
| mittel | Dieselbe Ergebnisseite sagt «vergleicht ihn aber nicht» und dreimal, der Wert sei mit sich selbst vergleichbar (`no_reference`, `noReference`); das Testdetail sagt es ebenso (`noScience`). Betrifft Sprungprofil und unmöglichen Koppeltest |
| niedrig | Verlauf: «Noch zu wenige Messungen», obwohl weitere nichts ändern. Ein Ziel lässt sich setzen, bleibt aber ohne Fortschritt und ohne Grund |
| niedrig | «Mit Vorbehalt, kein Vergleich» steht auch bei fehlender Pflichtangabe; die Datenqualität nennt dasselbe Ergebnis «Unvollständig» |
| niedrig | Matrix: Zuordnungsfehler unten; `B-34a` steht als «geprüft», der Rechenweg ist aus dem Code entfernt |
| niedrig | Kommentar in `entryHints.ts` nennt 2:11,96 als Weltrekord über 1000 m; er ist nach einer Zweitquelle überholt (2:11,83). Ohne Folge für die Grenze |

### Probe-Merge `908c00a0` + `05131e5d`

- Textkonflikte in `dataQuality.ts` (Importzeile) und `protocolMatch.ts` (Rückgabetyp von `incomparableReason`). In der Wegwerfkopie gelöst: eine Importzeile ohne `missingConditions`, Rückgabetyp mit `quality.fvUncertain` und `quality.unverifiable`. Danach Typprüfung, Sprachdateien und Bau in Ordnung.
- Stille Folge 1: `assessQuality` trägt `quality.unverifiable` doppelt ein (`swim_css_test`, `critical_speed_run`, `fv_profile_jump` ohne Eingaben). Der zweite Block aus `s-korrektur-3` ist nach dem Merge überflüssig; der gemeinsame Block muss dafür `incomplete` setzen, sonst gilt `questionable`.
- Stille Folge 2: Die vier Fälle von `richtung-alle.spec.ts` werden rot, weil `s-korrektur-3` auch bei anderen fehlenden Pflichteingaben nicht vergleicht (`swim_css_test`, `critical_speed_run`). Nötig sind Prüfdaten mit allen Pflichtfeldern, beim Koppeltest mit möglicher Gesamtzeit (3600 s, 5000 m). So sind alle vier grün; die App verhält sich richtig.
- Stille Folge 3: `zuordnungsmatrix.mjs --pruefen` bricht ab, weil C-25 dort behoben ist. Matrix neu erzeugen; nur diese Zeile ändert sich.

### Zuordnungsmatrix

**Ist «geprüft, Stand 22.12.» für Leser klar? Teilweise.** Der Kopf sagt es. Die Spalte heisst aber «Stand auf diesem Zweig», und in der Zeile steht nur «geprüft»; die CSV hat keinen Kopftext. Vorschlag: «geprüft (22.12.)».

Das Skript leitet «behoben» aus einem Prüffall ohne `test.fail` ab, führt die Fälle aber nicht aus. Die 32 gelten, weil `mathematik-*` hier gelaufen und wie erwartet ausgefallen ist.

Die 18 falschen Wege der ersten Auswahl (115 Wege, Stand `020410ed`):

| Weg | Fehlerart | Auf `2a28eef3` und `908c00a0` |
|---|---|---|
| A-72 | Register fehlt: `vo2max_ml_kg_min` (Beep-Test wird dort neu gerechnet) | offen |
| B-11 | Stand veraltet: «abweichend», Mangel behoben | behoben |
| B-25 | Stand veraltet; Register fehlt: `css_pace_s_100m` | Stand behoben, Register offen |
| B-35 | Stand veraltet; Bezeichnung falsch: «ohne Zeitfenster», es gilt 2–15 min; Register fehlt: `d_prime_m` | Stand behoben, Bezeichnung und Register offen |
| B-36 | Bezeichnung falsch: «Gerade durch zwei Läufe», es ist eine Regression über alle passenden; Register fehlt: `d_prime_m` | offen |
| B-39 | Stand veraltet | behoben |
| C-03 | Stand veraltet | behoben |
| C-05 | Stand veraltet | behoben |
| C-10 | Stand veraltet; Register fehlt: `readiness_band` (beschreibt die gleitenden Wochensummen) | Stand behoben, Register offen |
| C-11 | Stand veraltet | behoben |
| C-14 | Stand veraltet | behoben |
| C-15 | Stand veraltet | behoben |
| C-25 | Register fehlt: `run_race_riegel`. Stand «abweichend» ist hier richtig, nach dem Merge behoben | offen |
| C-32 | Stand veraltet | behoben |
| C-41 | Stand veraltet | behoben |
| C-42 | Stand veraltet | behoben |
| E-08 | Stand veraltet | behoben |
| D-28 | Stand veraltet | behoben |

Strittig, nicht gezählt: A-06 und A-10 (`typical_error_percent` enthält Schwelle und Ableseschritt), C-15 (`hrv_rmssd_ms` nennt die Mindestdauer).

| Stichprobe | Wege mit Fehler auf `020410ed` | auf `2a28eef3` und `908c00a0` |
|---|---|---|
| hohe Folge für die Anzeige, 85 bewusst gewählt | 16 (19 %) | 6 (7 %): A-72, B-25, B-35, B-36, C-10, C-25 |
| Zufall, 30 | 2 (7 %) | 0 |
| zweite Zufallsauswahl, 40, vorab festgelegt | – | 1 (2,5 %): B-34a, Rechenweg entfallen |

Nur die Zufallsteile sagen etwas über die übrigen Wege; ein einzelner Fehler in 40 lässt eine breite Spanne zu. Ein Abgleich aller 342 Dateistellen mit dem Code fand als einzige entfernte Funktion `B-34a`; 13 Wege ohne eindeutige Zeile liessen sich so nicht prüfen. In der zweiten Auswahl wurden Datei, Bezeichnung, Register und Stand gelesen, nicht jede Rechnung wiederholt.

### Läufe

- `908c00a0`, betroffene Dateien: 152 wie erwartet, keiner rot.
- `2a28eef3`, 29 betroffene Dateien: 617 wie erwartet, 1 rot (`umbau-w3-ergebnis.spec.ts:81`, falscher Feldname im Prüffall; auf `908c00a0` behoben und grün).
- `2a28eef3`, weitere Dateien: 564 wie erwartet, keiner rot. Den Lauf habe ich in `r12Belastung.spec.ts` abgebrochen; ein Fall unterbrochen, fünf nicht gelaufen.
- Probe-Merge: 414 wie erwartet, 4 rot (`richtung-alle`, siehe oben). Der Rest von `umbau-maengel` und `umbau-w3-ergebnis` lief wegen des Zeitlimits getrennt und ist grün.
- Der ganze Bestand lief nicht, auch nicht in Firefox und WebKit.
- Typprüfung, `checkLocale` in sieben Sprachen und `zuordnungsmatrix.mjs --pruefen` auf dem Zweig ohne Fehler.

## Nachtrag: Zusammenführung `e626340d` und `b3ce3e2c`

Geprüft: `cloud/s-formelpaket` @ `e626340d` (`05131e5d` + `908c00a0` + Integration `676b2643`), dazu kurz `cloud/basis-formel` @ `b3ce3e2c`.

**Übernahme `e626340d` in die Integration: ja.** Es ist nichts verloren gegangen, und kein Prüffall ist durch die Zusammenführung dauerhaft rot geworden.

**`b3ce3e2c`: ja, kein Verlust gefunden.** Vorher zwei kleine Nacharbeiten: Matrix neu erzeugen, Sollwert in `mathe-nachpruefung.spec.ts` R3 anpassen. Kürzer geprüft als `e626340d`.

**Auslieferung: weiter nein** (Gründe oben).

### `e626340d`, Ergebnis je Punkt

| Punkt | Ja/Nein | Beleg |
|---|---|---|
| Dateien «nur Integration» | ja | `formulaRegistry`: alle 54 Einträge Feld für Feld verglichen. `run_vdot`, Gegenrechnung zur Form, `css_pace_s_100m`, `swft_index` und Umfangssprung sind da; die Datei ist also nicht nur Integration. Ersetzt ist nur `swim_technique_score` (Formeltext und Hinweis «Ausgeblendet»). `TestRunScreen`: Pflichtangaben und eigene Feldnamen sind da. In `profileAxes`, `retiredMetrics`, `TrainingFocuses` und `LeverPanel` ersetzt die Integration ältere Fassungen derselben Sache; vier statt zwei Punktwerte sind ausgeblendet |
| Vier Hinweise zum Merge | ja | `incomparableReason` kennt beide Gründe; `quality.unverifiable` steht einmal und mit `incomplete`; `richtung-alle` hat alle Pflichtfelder; die Matrix ist aktuell |
| Sprachdateien | ja | Kein Text der Integration verloren oder verändert, in acht Sprachen. Von den beiden Zweigen weichen 9 und 19 Texte ab (de; sonst 8 und 18), alle durch eine neuere Fassung ersetzt. Der Rat, auf Beschwerden zu achten, steht nicht mehr da |
| Übriger Code | ja | Jede hinzugefügte Zeile der drei Seiten in `src` gesucht; was fehlt, ist durch eine neuere Fassung ersetzt |
| Umfangssprung, Form bei Lücken, jüngstes Rennen, entfallene Ergebnisse | ja | `runMetrics`, `runFinding` und `storedRules` sind gleich wie in `05131e5d`; die dort gemachte Prüfung gilt weiter |
| Sprungprofil, Koppeltest, Ziele | ja | Eigene Rechenfälle gleich wie auf `908c00a0`; am Bildschirm bei 320 px keine Veränderung, Bestleistung oder Ziel |
| Schutz der Integration | ja | 9 660 Zufallsreihen über alle 161 Tests: Urteil, Messfehlerregel, Prozent und Ziel gleich wie auf `676b2643`, ausser bei `fv_profile_jump` und unmöglichem `brick_bike_run`, wie gewollt. Die vier Punktwerte sind ausgeblendet |
| Geänderte Prüffälle | ja | `bewertungsarten` nimmt nur das Sprungprofil aus und ergänzt Pflichtangaben. `register-nachpruefung` I3 verlangt keinen fehlenden Sprung mehr; die Regel prüft `umfangssprung`. `punktwerte-aus` ist geteilt, alle Aussagen sind noch abgedeckt |

### Die fünf schon roten Fälle

Alle fünf sind auf `676b2643` rot, bestätigt.

| Fall | Ursache | Auf `b3ce3e2c` |
|---|---|---|
| `abnahme-ladezeit`, 3 Fälle | **Echter Mangel, niedrig:** Beim Trainer blitzt der Schlüssel `performance.cards.none` auf, weil der Text erst mit dem zweiten Sprachpaket kommt | grün |
| `r12BandWorker:96` | Prüfbau: Die Platzhalter-Serveradresse steht nicht in der Sicherheitsrichtlinie. Kein Hinweis auf einen App-Fehler | nicht gelaufen |
| `umbau-d5:133` | Prüffall ohne Profil, `answer` bricht ab | grün |

### `b3ce3e2c`

- `e626340d` ist enthalten. Alle geänderten Texte beider Seiten, auch der Methodenklassen, sind in acht Sprachen da. Im Code fehlen gegenüber beiden Seiten nur Zeilen aus `superset.ts` (gewollt) und eine umgestellte Zeile in `ResultScreen`, deren Bedingungen erhalten sind.
- **Supersatz:** 20 000 Zufallsfolgen aus Hinzufügen, Löschen, Verbinden und Lösen: 0 falsche Gruppen, wie in `e626340d`. Der Prüffall R3 ist trotzdem rot: Er verlangt die Buchstaben A, B, B; die Fassung der Methoden entfernt den übrig gebliebenen Buchstaben und vergibt danach A, A. Die Gruppe ist richtig, der Sollwert veraltet.
- **Matrix:** `--pruefen` bricht ab, weil der neue Test `straight_punches_30s` in der Schlüsselliste fehlt. Nur diese Zeile ändert sich.
- Urteile, Prozent und Ziele der übrigen 161 Tests gleich wie auf `e626340d`; Typprüfung, Sprachen und Bau in Ordnung.

### Weiter offen (kein Hindernis für die Übernahme)

- Mittel: `/fragen` nennt beim Sprungprofil weiter «Unter anderen Bedingungen gemessen» und «braucht eine zweite»; ebenso bei fehlender Pflichteingabe. Die Datei ist in `b3ce3e2c` unverändert.
- Der falsche Grund im Verlauf war auf `e626340d` am Bildschirm noch da. `e75a69f4` soll ihn beheben; am Bildschirm nicht nachgesehen.

### Läufe

- `e626340d`, 77 Dateien: 1 430 wie erwartet, 6 rot: die fünf oben und `abnahme-trainer-formeln` «axe, dark» (Seite nach 5 s nicht da). Dieser Fall war in drei Wiederholungen grün, auf `676b2643` ebenso; vermutlich Last.
- `676b2643`, drei Dateien: 34 wie erwartet, die fünf rot.
- `b3ce3e2c`: 265 wie erwartet, 1 rot (R3).
- Die Liste der 22 Dateien steht in `GEGENPRUEFUNG-KORREKTUR-3.md` nicht namentlich. Gelaufen sind die dort genannten und die im Zweig geänderten.

### Nicht geprüft

- Volle Prüfsammlung, Firefox und WebKit, Synchronisation, echte Bestände.
- `b3ce3e2c` am Bildschirm, das kleinere Startpaket, der Ergebnisbildschirm und die Methodenklassen fachlich; die neue Reihenfolge im Supersatz (`nextPart`) nur gelesen.
- Übersetzungen durch Muttersprachler.
