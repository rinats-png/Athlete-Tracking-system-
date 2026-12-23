# Stichprobe: Rechenwege ohne externen Schlüssel

Teil 1 und 2, 23.12.2026. 271 von 379 Rechenwegen haben keinen Schlüssel im externen Paket. Zuerst geprüft: Wege mit sichtbarem Urteil, Bereich oder Warnung. Teil 1 gerechnet an `f5facbee`, Teil 2 am eigenen Zweig (Stand `ab55f075`), unabhängig in Python mit eigenem t-Quantil. **Nicht abgenommen.**

## Neue Befunde

**S-1, Trend und Vorhersage bei mehreren Messungen am selben Tag (mittel; A-21, A-26, A-27, `analytics.ts`, `formProjection.ts`).** Beide Rechnungen behandeln jede Messung als unabhängig. Messungen eines Tages ähneln sich aber stärker als Messungen verschiedener Tage. Das Einzelurteil in `change.ts` nimmt deshalb je Tag nur eine; Trend und Vorhersage nicht.

Simulation ohne echte Veränderung: Streuung zwischen den Tagen 2 kg, innerhalb eines Tages 1 kg, 3000 Reihen je Zeile.

| Tage | Messungen je Tag | Trend meldet «besser» oder «schlechter» |
|---|---|---|
| 5 | 1 | 4,6 % |
| 5 | 3 | 29,8 % |
| 5 | 5 | 43,8 % |
| 8 | 3 | 26,6 % |

Soll sind rund 5 %. Das 95-%-Band der Vorhersage trifft bei fünf Tagen mit je einer Messung in 95,1 % der Fälle, mit je drei nur in 83,6 %. Betroffen sind nur Reihen mit mehreren gespeicherten Ergebnissen am selben Tag; Versuche innerhalb eines Ergebnisses zählen nicht dazu. Vorschlag: auch hier je Tag eine Messung, nach derselben Regel wie `onePerDay`.

**S-2, Wirkung einer Entscheidung bei gleichen Werten davor (mittel; D-19, `cockpit.ts`, `effectReport`).** Sind alle Werte davor gleich, ist die berechnete Schwankung 0 und die Schwelle auch. Jede kleinste Änderung gilt dann als Wirkung. Beispiel Schlaf: davor 7/7/7/7 h, danach 7 und 7,1 h ergibt «+0,7 %, ausserhalb der Schwankung (±0 %)». Bei Stufenwerten wie Energie oder Stress kommen gleiche Werte leicht vor. `change.ts` gibt in diesem Fall kein Urteil. Vorschlag: hier ebenso, oder mindestens ein Eingabeschritt als Schwelle.

**S-3, Vergleich von Kamerasätzen (leicht; D-50 und der Rückblick nach dem Satz, `motionRecord.ts`, `feedback/history.ts`).** Dieselbe Ursache wie S-1: Mehrere Sätze einer Einheit zählen als unabhängige Werte. Simulation ohne echte Veränderung (vier Einheiten mit je drei Sätzen, Streuung zwischen den Einheiten 2, innerhalb 1): Beim ersten Satz der fünften Einheit steht in 18 % der Fälle «höher» oder «niedriger», bei den folgenden Sätzen in 1 %. Soll sind rund 5 %. Die Aussage ist richtungsneutral, deshalb leicht. Vorschlag: gegen je einen Wert pro Einheit vergleichen.

**S-4, «% des besten Werts» im Gruppenvergleich (leicht; A-51, `groupCompare.ts`).** Der Anteil wird auch für Kennzahlen ohne echten Nullpunkt gerechnet. Beispiele: Dickson-Index −1, 2 und 8 ergibt 100, −50 und −12 %; Index 0 und 5 ergibt 0 % für den Besten. Bei Stufen (Beep-Test 6 gegen 12) stehen 50 %, obwohl das kein halbes Ergebnis ist. Die Ränge stimmen. Vorschlag: den Anteil dort weglassen, wo `hasRatioScale` schon heute keine Prozente zulässt.

**S-5, Termin der nächsten Messung um einen Tag verschoben (leicht; D-26, F-09, `reminders.ts`, `outlook.ts`).** Zwei Ursachen:

- Erinnerungen, Kalender, Kalenderdatei, Bericht und Push-Termin nehmen den UTC-Tag statt des Ortstags. Messung in Los Angeles am 1. Juni um 20:00, Abstand 14 Tage: 16. statt 15. Juni. In Auckland am 2. Juni um 8:00: 15. statt 16. Juni. In Berlin betrifft es nur Messungen kurz nach Mitternacht.
- Die Ergebnisseite nimmt den Ortstag, zählt aber Tage zu 24 Stunden. Liegt die Zeitumstellung dazwischen, kippt eine Messung nahe Mitternacht: 20. März 23:30 plus 14 Tage ergibt 4. statt 3. April.

Beide Stellen können deshalb verschiedene Tage nennen. Vorschlag: an beiden den Ortstag nehmen und Kalendertage zählen (`localDay`, `shiftDay` gibt es schon).

**S-6, Tempoverlust der Hantel gegen die schnellste Wiederholung (leicht; C-67, C-75, `barPath.ts`, `compare`).** Das Band gilt für zwei feste Wiederholungen. Bezug ist aber die schnellste, und das Maximum mehrerer verrauschter Werte liegt von selbst zu hoch. Simulation mit immer gleichem Tempo und 3 % Messfehler, je 20 000 Sätze: Ein Verlust «ausserhalb des Messfehlers» steht bei 3 Wiederholungen in 5 %, bei 5 in 9 %, bei 8 in 13 % und bei 12 in 17 % der Sätze. Bei zwei festen Wiederholungen wären es 2,5 %. Vorschlag: das Band mit der Zahl der Wiederholungen verbreitern.

## Neue Rechenwege seit der Mathematikprüfung

37 Wege stehen neu in [RECHENWEGE-NACHTRAG.md](RECHENWEGE-NACHTRAG.md): 31 nachgerechnet und richtig, einer abweichend (S-5), 5 nur gelesen.

## Bestätigt

| Rechenweg | Fälle | Ergebnis |
|---|---|---|
| A-06 Urteil und Schwelle | 400, davon 257 mit Schwelle | gleich; die Schwelle liegt wie beschrieben höchstens 1,6 % über dem genauen Wert |
| A-08 Reihenurteil | 400 | gleich |
| A-16 Differenz zum Vergleichswert | 400 | gleich |
| A-21 Trend, eine Messung je Tag | 347 | gleich |
| A-26, A-27 Vorhersage und Band, eine Messung je Tag | 295 | gleich, bis auf Rundung |
| A-60 Perzentil zwischen Stützwerten | 1507 | gleich; ausserhalb (665) und bei Quartilen (192) steht wie verlangt keine Einzelzahl |
| A-65 Stufe aus Perzentil | 1507 | gleich |
| C-07 Bereitschaftswert | 400 | gleich |
| C-11 Check-in gegen 28 Tage | 400 | gleich |
| D-18 Cockpit: Schlaf, Energie, Stress | 400 | gleich |
| A-45 Zielfortschritt | 7 Beispiele | richtig: 100 → 110 bei Ziel 120 sind 50 %, Rückschritt 0 %, 119,999 noch nicht erreicht, Zielbereich von beiden Seiten |
| A-51 Rang | 6 Beispiele | richtig, Anteil siehe S-4 |
| C-05 Belastungsverhältnis, heutige Regel | 600, davon 444 mit Wert | gleich |
| C-33 Laufbefunde an ihren Grenzen | 9 | richtig |
| C-74 Gang: 95-%-Band des Mittels | 6000 | trifft in 95,1 % |
| C-74 Gang: erste gegen zweite Hälfte | 6000 | Fehlalarm 4,5 %, Soll 5 % |
| D-48, D-49 Seitenunterschied | 6000 simulierte Sätze | Fehlalarm 4,5 %, Soll 5 % |

Geprüft ist damit, ob die Rechnung ihrer Beschreibung folgt, nicht ob die eigenen Schwellen von KYDON (etwa 15 % beim Schlaf) fachlich richtig sind.

## Noch offen

Nicht unabhängig gerechnet: die Muster der Heatmap an echten Gruppen (A-53, am 22.12. geprüft), die Hinweisregeln (C-76), die Bänder der Hantelbahn an echten Aufnahmen und die übrigen Rechenwege ohne Urteil.

## Nachprüfung von S-4, S-5, S-8 und S-11

23.12.2026, `cloud/b-stichprobe` @ `edb3302d` (Rechnung wie `4179f0b6`). An der Behebung war diese Sitzung nicht beteiligt. **Nicht abgenommen.**

| Punkt | Urteil | Eigene Prüfung |
|---|---|---|
| S-4 | Ja | Dickson-Index −1/2/8 und Beep-Test 6/12 ohne Anteil, Ränge gleich; Kniebeuge 80/100 kg = 80 %, 5 km 1200/1500 s = 80 %, Sprung 30/40 cm = 75 % |
| S-5 | Ja | 15 000 zufällige Messungen in zehn Zeitzonen über ein Jahr, fünf Abstände: Termin, überfällige Tage, Alter und Vorschlag immer gleich der eigenen Kalenderrechnung |
| S-8 | Ja | letzter Blocktag 0, sonst Tage bis dahin, auch über die Umstellung (37) |
| S-11 | Ja | Oberflächenfall gelesen und gelaufen; im alten Bau rot |

Auf `62a28368` (nachgeführt auf `cloud/basis-4`) wiederholt: 15 000 Fälle, 0 Abweichungen, 190 Prüffälle grün. Der Vorschlag der nächsten Messung lief dort nur über die vorhandenen Prüffälle.

Läufe an `edb3302d`: 80 Prüffälle grün. Im alten Bau sind die fünf Oberflächenfälle rot. Der Prüffall zur Testkarte war in `4179f0b6` rot, weil der Person Alter und Geschlecht fehlten; in `680f4ddf` ist das berichtigt.

Nebenbei: Fehlen Alter oder Geschlecht, zeigt die Testkarte «Mit Vorbehalt» und nie «Wieder fällig». Das war schon vorher so.
