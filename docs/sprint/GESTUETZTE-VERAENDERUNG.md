# VER-2: Gestützte Veränderung verschwindet

Stand 23.12.2026, Grundlage `cloud/b-veraenderung-lagen` 71781902a. Befund und ursprünglicher Vorschlag; was gebaut wurde, steht am Ende.

## Befund

Cooper-Test, fünfmal rund 2700 m, dann 2200 m: Die App meldet den Rückgang und rät zur Wiederholung. Die Wiederholung ergibt 2190 m. Jetzt meldet die App «innerhalb der üblichen Schwankung». Ein Fortschritt (3200, 3210 m) verschwindet genauso.

Ursache: Der neue Wert geht sofort in die Streuung und in den Vergleichswert ein. Die Bewertung erkennt die Stützung (`previousConfirmation`), aber nur die Seite des einzelnen Ergebnisses liest sie, und nur bei der direkt folgenden Messung.

| Messung auf neuem Niveau | Ergebnis, Woche | Jahr, Anfangsvergleich, Ziel | Richtung der Reihe |
|---|---|---|---|
| 1. | gesunken | gesunken | stabil |
| 2. | innerhalb | innerhalb | sinkend |
| 3. | innerhalb | innerhalb | sinkend |
| 4. bis 6. | innerhalb | gesunken | sinkend |

Mit zwölf statt fünf Messungen davor bleibt der Rückgang in diesem Beispiel auch bei der zweiten sichtbar.

## Betroffene Anzeigen

- **Urteil der jüngsten Messung** (`changeReport`, `judgedChange`, `recentChanges`): Wochenbilanz, Montagsbrief, Wochenbericht, Heute, Leistung, Fragen an KYDON («Was hat sich verändert?», «Warum hat sich nichts verändert?»), Bedeutung am Ergebnis, Einseiter, Hinweise, Warnzeichen, Blockbericht, Trainingsschwerpunkt, Stärken und Entwicklungsmöglichkeiten.
- **Letzte gegen erste Messung** (`judgedBetween`): Jahresrückblick und Jahreskarte, Trainernachweis, Anfangsvergleich in Analyse und Bericht, Testziel, Verlauf.
- **Widerspruch auf einer Seite:** «Deine Entwicklung» sagt «innerhalb» und darunter «Diese Messung liegt ebenfalls deutlich auf derselben Seite».

Durch Fälle belegt sind Woche, Montagsbrief, letzte Veränderungen, Jahr, Nachweis, Anfangsvergleich und Ziel. Die übrigen Stellen sind aus dem Code abgeleitet.

## Vorschlag

Eine zusätzliche Angabe neben dem Urteil, das Urteil selbst bleibt: **gestützte Veränderung hält an**. Sie gilt, wenn

1. eine der letzten vier Messungen (je Tag eine) «besser» oder «schlechter» war und die Messung danach sie stützt (`confirmationOf` = `confirmed`), und
2. die jüngste Messung für sich allein weiter über derselben Grenze liegt, in derselben Richtung, unter denselben Bedingungen.

Sie endet, wenn die Meldung aus den letzten vier Messungen herausfällt. Dann ist das neue Niveau der eigene Massstab. Die vier ist das vorhandene Vergleichsfenster, keine neue Zahl. Anzeige: «Gesunken seit {{datum}}, weitere Messungen stützen das.» Kein «bewiesen». Für den Vergleich mit dem Anfang gilt dieselbe Angabe, sofern der Anfang vor der Meldung liegt.

## Nachgerechnet

Zufallszahlen, Normalverteilung, 4000 Reihen je Zeile, eigene Streuung, Messungen im Abstand von zehn Tagen. Anteil in Prozent aller Reihen.

| Echte Änderung (in typischen Abweichungen) | Messungen davor | neue Messung | heute besser/schlechter | Angabe käme dazu |
|---|---|---|---|---|
| keine | 5 | 2. | 4,3 | 0,7 |
| keine | 8 | 2. | 4,7 | 0,8 |
| keine | 12 | 2. | 4,6 | 0,7 |
| 3 | 8 | 2. | 21,1 | 29,9 |
| 3 | 8 | 3. | 10,3 | 32,3 |
| 5 | 8 | 1. | 94,0 | 0,0 |
| 5 | 8 | 2. | 31,7 | 60,3 |
| 5 | 8 | 3. | 12,3 | 75,5 |
| 5 | 8 | 4. | 2,8 | 79,4 |

Lesart: Selbst eine sehr grosse Änderung nennt die App bei der dritten Messung nur noch in 12 % der Fälle; mit der Angabe wären es rund 88 %. Ohne echte Änderung käme in weniger als 1 % der Reihen eine falsche Angabe dazu. Nicht gerechnet: allmähliche Änderungen, abhängige Messungen, Tests mit veröffentlichtem Messfehler.

## Entscheid und Umsetzung

Laut Koordination am 23.12. vom Betreiber entschieden: bauen nach statistischer Gegenprüfung. Die Gegenprüfung (VER-3, `GESTUETZTE-VERAENDERUNG-GEGENPRUEFUNG.md`) lehnt den Vorschlag oben im Wortlaut ab und gibt eine strengere Regel vor. Gebaut ist diese strengere Regel, nicht der Vorschlag.

- **Rechnung:** `heldChange` in `src/domain/change.ts`. Bestehende Urteile und Zählungen sind unverändert.
- **Anzeige:** «Vom {{from}} bis {{to}} lag jede vergleichbare Messung (je Tag die letzte) deutlich über/unter dem Mittel der {{n}} Messungen vor dem {{from}}.» Bei Tests, bei denen weniger besser ist, steht das dabei. Der Wortlaut weicht vom Text der Gegenprüfung («Seit …») ab, aus der zweiten Prüfung:
  - Alte Ergebnisse und Blockberichte rechnen nur bis zu ihrer Messung. «Seit» wäre dort falsch, sobald spätere Werte zurückkehren; darum steht das Ende immer dabei.
  - Messungen mit anderem Verfahren zählen nicht mit; darum «vergleichbare».
  - Der frühere Wert ist ein Mittel; darum steht das mit der Zahl der Messungen da.
- **Kein Widerspruch daneben:** Steht die Angabe da, entfallen «Eine Veränderung ist nicht belegt» (Blockbericht), «zählt nicht als Veränderung» (Einordnung) und «nicht belegen lässt» (Jahr). Das Leistungsprofil zeigt statt «Noch keine belegte Veränderung» die Angabe. Hält eine Verbesserung an, die im Block begann, nennt der Vorschlag für den nächsten Block den Test nicht unter «keine Verbesserung belegt».
- **Wo:** Ergebnis, Heute, Wochenbilanz, Montagsbrief, Wochenbericht, Fragen an KYDON, Verlauf, Jahresrückblick mit Karte, Anfangsvergleich in Analyse und Bericht, Einseiter, Leistungsprofil, Blockbericht. Beim Vergleich mit dem Anfang nur als Satz, nie als Zählung.
- **Nicht geändert:** Trainernachweis und Testziel (zählen gegen den Anfang), Hinweise, Warnzeichen, Trainingsschwerpunkt. Stärken und Entwicklungsmöglichkeiten liegen auf einem anderen Zweig.
- **Nachgerechnet mit dem Code der App** (Zufallszahlen, 3000 Reihen, 8 Messungen davor, 2. bis 6. neue Messung): Sprung 5 Abweichungen 91/89/86/83/8 %, Sprung 3 43/38/32/26/3 %, ohne Änderung höchstens 1,1 %. Das deckt sich mit der Gegenprüfung.
- **Grenze:** Schwankt die Form über Wochen zusammenhängend, erscheint die Angabe auch ohne bleibende Änderung häufiger (Gegenprüfung: bis 10 %). Sie beschreibt darum nur, wo die Messungen liegen.
