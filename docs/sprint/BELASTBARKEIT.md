# Belastbarkeit: fachliche Vorgabe

Stand 23.12.2026, Grundlage `cloud/basis-5`. Gebaut wird von der Sitzung Training, geprüft von der Sitzung Bewertung.

**Kern:** Die Mischzahl (`confidenceScore`) und die Stufe daraus (`dataConfidence`) entfallen überall. An ihre Stelle tritt je Test eine Liste benannter Lücken. Eine Stufe für das ganze Profil gibt es nicht mehr.

## Warum

Nachgerechnet am Plantor, 53 Sportarten mit Pflichtbereichen. Es gibt den Plan frei bei:

| Datenlage je Pflichtbereich | frei |
|---|---|
| zwei verschiedene Tests, je einmal gemessen | 53 von 53 |
| derselbe Test zweimal in einer Stunde | 53 von 53 |
| eine Messung 16 Monate alt, eine von gestern | 53 von 53 |
| jede Messung als «nicht maximal» beanstandet | 39 von 53 |

In den 14 übrigen Fällen hält nur die Gesamtstufe das Tor zu. Sie darf darum nicht ersatzlos wegfallen.

## Lücken je Test

Geprüft in dieser Reihenfolge; alle zutreffenden werden genannt.

| Lücke | Bedingung | vorhandene Grundlage |
|---|---|---|
| nicht gemessen | kein Ergebnis mit Wert | – |
| nicht verwertbar | `questionable`, oder mit nichts vergleichbar; Grund nennen | `assessQuality`, `incomparableReason` |
| Verfahren weicht ab | frühere Messungen da, aber keine nach demselben Verfahren | `comparableResults`, `otherProtocolCount` |
| keine Wiederholung | nur ein Messtag mit verwertbarer, vergleichbarer Messung | `onePerDay` |
| zu alt | die jüngste Messung liegt über der Grenze; Tage und Grenze nennen. Das Alter der Wiederholung wird immer genannt, zählt aber nicht als Lücke | `resolveMaxAge`, am Tor `GATE_MAX_AGE_DAYS` |
| Schwankung unbekannt | weder eigene Streuung noch veröffentlichter Messfehler | `missingForError`, `change.ts` |
| keine passende Gruppe | kein Fremdvergleich möglich | `evaluateResult` |

Fehlendes Alter oder Geschlecht macht eine Messung nicht unverwertbar, es verhindert nur den Fremdvergleich.

## Was wo steht

- **Vor dem Plan:** Ein Pflichtbereich zählt, wenn mindestens ein Test darin keine der ersten fünf Lücken hat. Alle Pflichtbereiche zählen: Verordnen. Mindestens die Hälfte: Analysieren. Sonst: Erklären. Statt «Datenzuverlässigkeit insgesamt» steht je Bereich die Lücke und was sie schliesst, zum Beispiel «Standweitsprung: einmal gemessen. Eine zweite Messung an einem anderen Tag fehlt.» Unbekannte Schwankung und fehlende Gruppe werden genannt, sperren aber nicht.
- **Fragen an KYDON, Montagsbrief, Heute, Leistung:** nur Anzahlen über die Kerntests der Sportart, ohne Stufe: «4 von 6 Kerntests gemessen. 2 ohne Wiederholung, 1 zu alt, 3 ohne passende Vergleichsgruppe.» Ohne Sportart zählen die gemessenen Tests. Jede Zahl ist abzählbar und geht so durch den Zahlenwächter.
- **Analyse, Bericht, Einseiter, Trainerliste:** dieselbe Zeile statt «N / 100» und «N %».
- **Trainerhinweis «Datenlage dünn»:** erscheint, wenn kein Kerntest frei von den ersten fünf Lücken ist. Er nennt die häufigste Lücke statt «dünn». Die Grenze 60 entfällt.

## Stufe, nur für die Aussage zu einem Test

Doktrin §10 verlangt vier Stufen für eine konkrete Aussage. Sie folgen allein aus den Lücken; der Grund steht immer daneben.

| Stufe | Bedingung |
|---|---|
| unzureichend | nicht gemessen oder nicht verwertbar |
| gering | verwertbar, aber Verfahren weicht ab, keine Wiederholung oder zu alt |
| mittel | keine der ersten fünf Lücken, Schwankung unbekannt |
| hoch | auch die Schwankung ist bekannt |

Die fehlende Gruppe senkt die Stufe nicht: Sie betrifft nur den Fremdvergleich, und den gibt es dann nicht. Wo kein Platz für den Grund ist, entfällt die Stufe.

## Selbst gesetzte Grenzen

Ohne Quelle, in der App als KYDON-Regel zu kennzeichnen: zwei Messtage, 120 Tage, die Hälfte der Pflichtbereiche, ein Kerntest beim Trainerhinweis, die Zuordnung der Stufen. Nichts davon darf als wissenschaftlich gelten.

## Alter der Wiederholung (entschieden)

Entscheid der Koordination vom 23.12.: Am Plantor muss nur die jüngste Messung höchstens 120 Tage alt sein, so wie es `docs/training-engine.md` festlegt. Neu ist, dass beide Messungen vom selben Test, nach vergleichbarem Verfahren, von zwei Tagen stammen und verwertbar sein müssen. Eine Altersgrenze auch für die ältere wäre neu und ohne Quelle. Ihr Alter steht deshalb dabei: Sie zeigt, dass der Test wiederholt wurde, nicht, dass der heutige Wert stimmt. Laufende Pläne bleiben unberührt.

## Prüffälle

1. In allen 53 Sportarten: Zwei verschiedene Tests je einmal, derselbe Test zweimal in einer Stunde und nur beanstandete Messungen geben den Plan nicht frei. Eine Messung 16 Monate alt und eine von gestern gibt ihn nur frei, wenn es derselbe Test nach vergleichbarem Verfahren ist; das Alter der älteren steht dabei.
2. Eine frische Messung an einem Test ändert die Angaben zu keinem anderen Test.
3. Jüngste Messung genau 120 Tage alt zählt noch, 121 nicht mehr.
4. Fehlendes Geburtsdatum sperrt den Plan nicht.
5. Keine Anzeige enthält noch «/ 100» oder Prozent zur Belastbarkeit; `confidenceScore` und `THIN_DATA_CONFIDENCE` kommen im Code nicht mehr vor.
