# VER-3: Gegenprüfung «Veränderung hält an»

Stand 23.12.2026, geprüft: `GESTUETZTE-VERAENDERUNG.md` auf 89e4aa46. Rechnung: `python3 scripts/forschung/gestuetztPruefung.py` (eigene Umsetzung, 40 000 Reihen je Zeile).
Abgleich mit dem Code der App an 600 Reihen: 1 von 4800 Urteilen weicht ab, 581 von 581 Bestätigungen sind gleich.

## Urteil

**Nein zur Regel im vorgeschlagenen Wortlaut. Ja zur Regel unten**, für Verbesserung und Rückgang gleich. Das bestehende Urteil bleibt unberührt.

## Regel

Für die jüngste Messung k erscheint die Angabe, wenn

1. eine der **vier Messungen vor k** (je Tag eine) nach der **eigenen Streuung** «besser» oder «schlechter» war; bei mehreren gilt die jüngste, die Bedingung 2 erfüllt,
2. **jede** Messung seither, k eingeschlossen, für sich allein in derselben Richtung über der Grenze **dieser Meldung** liegt, gegen deren Vergleichswert und unter denselben Bedingungen,
3. das heutige Urteil nicht in die Gegenrichtung zeigt.

Nicht als Aussage über den **Vergleich mit der ersten Messung** verwenden (Jahr, Nachweis, Anfangsvergleich, Ziel): dort nicht als «gesunken» oder «gestiegen» zählen. Als eigener Satz mit Datum darf die Angabe daneben stehen; das behebt den Eindruck «nichts verändert», ohne etwas über den Anfang zu behaupten. Nicht zeigen bei Urteilen aus **veröffentlichtem Messfehler**.

Text: «Seit {{datum}} liegen alle Messungen deutlich über deinem früheren Wert» (beziehungsweise «unter»; bei Zeiten ist «besser» der kleinere Wert). Datum und früherer Wert gehören zur Meldung aus 1. Nicht «bestätigt», «bewiesen» oder «dauerhaft».

## Abweichungen vom Vorschlag und Gründe

| Vorschlag | Befund | Regel |
|---|---|---|
| gilt auch gegen den Anfang | nach Aufbau und Rückgang lag die letzte Messung bei 74 bis 97 % der Angaben «gesunken» **höher** als die erste (Aufbau 6, Rückgang 5 oder 3 Abweichungen) | dort kein Urteil, höchstens der Satz mit Datum |
| nur Folgemessung und jüngste über der Grenze | nach einem Sprung um 5 fehlt in rund 2 % der Messungen eine dazwischen; «weitere Messungen stützen das» wäre falsch | lückenlos |
| Gegenurteil nicht geregelt | selten (höchstens 0,2 %), aber zwei widersprechende Sätze | Angabe entfällt |
| veröffentlichter Messfehler nicht gerechnet | stimmt er, 1,0 bis 1,3 % falsche Angaben; ist die eigene Schwankung 1,5-mal so gross, 6 bis 9 % | nur eigene Streuung |
| «der letzten vier Messungen» | offen, ob die jüngste mitzählt; zählt sie mit, fällt die Angabe eine Messung früher weg | vier **vor** der jüngsten |

## Ergebnis der Regel (Prozent aller Reihen)

Massstäbe, vor dem Rechnen festgelegt und eigene Setzung: ohne Änderung höchstens 2,5 % je Messung, nach voller Rückkehr höchstens 5 %, falsche Richtung höchstens 0,5 %.

| Ohne echte Änderung, Messung 6 / 9 / 13 / 20 | Angabe |
|---|---|
| Normalverteilung | 0,7 / 0,9 / 0,7 / 0,5 |
| schwere Ränder, schief, einzelne schlechte Tage | 0,5 bis 1,3 |
| zusammenhängende Messungen, Korrelation 0,3 | 1,6 / 2,6 / 2,8 / 2,8 |
| zusammenhängende Messungen, Korrelation 0,6 | 2,9 / 7,0 / 8,5 / 9,7 |

| Bleibender Sprung nach 8 Messungen | 2. neue | 3. | 4. | 5. | 6. |
|---|---|---|---|---|---|
| +2 Abweichungen | 16 | 14 | 10 | 7 | 2 |
| +3 | 42 | 38 | 32 | 25 | 3 |
| +5 | 90 | 88 | 85 | 83 | 7 |
| −3 | 43 | 38 | 32 | 25 | 3 |
| −5 | 90 | 88 | 85 | 82 | 8 |

- Verbesserung und Rückgang verhalten sich gleich. Falsche Richtung: höchstens 0,1 %.
- Nach voller Rückkehr: 2,3 bis 2,6 % bei der ersten Messung danach, höchstens 0,4 % bei der zweiten.
- Nach halber Rückkehr von einem Sprung um 5: rund 44 % bei der ersten Messung danach. Das ist richtig, denn der Wert liegt weiter über dem alten; die Angabe sagt aber nichts über die Grösse.
- Allmählicher Anstieg um 0,1 bis 0,5 Abweichungen je Messung: 1 bis 15 %. Dafür ist die Angabe nicht gemacht.

## Grenzen

- **Der Massstab von 2,5 % ist bei zusammenhängenden Messungen verfehlt**, knapp bei Korrelation 0,3, deutlich bei 0,6. Dort liegt auch das heutige Urteil zu hoch (bis 13 % statt 5 %). Formschwankungen über Wochen sehen so aus. Darum beschreibt der Text nur, wo die Messungen liegen.
- Geprüft und verworfen: keine Angabe, wenn die Reihe vor der Meldung belegbar zusammenhängt. Das senkt 9,7 auf 2,0 %, nimmt die Angabe aber fast allen, die sich erst aufbauen und dann abfallen (31 bis 93 % sinken auf 0 bis 32 %).
- Fehlende Angabe heisst nicht «keine Veränderung»: Von Sprüngen um 3 Abweichungen erscheint weniger als die Hälfte.
- Ab der sechsten Messung auf dem neuen Niveau verschwindet die Angabe, weil dieses dann der Massstab ist.
- Alles Zufallszahlen, keine echten Messreihen.

## Prüffälle für den Bau

1. Rückgang und Fortschritt je mit 2. bis 5. Messung: Angabe da. 2. Eine Messung dazwischen unter der Grenze: keine Angabe. 3. Volle Rückkehr: keine Angabe. 4. Heutiges Gegenurteil: keine Angabe. 5. Aufbau, dann Rückgang, letzte über der ersten: kein «gesunken» im Jahres- und Anfangsvergleich. 6. Nur veröffentlichter Messfehler: keine Angabe. 7. Zwei Messungen am selben Tag zählen als eine; anderes Gerät oder Protokoll zählt nicht. 8. Test, bei dem weniger besser ist. 9. Bestehende Urteile unverändert.

Die roten Fälle in `tests/gestuetzte-veraenderung.spec.ts` zu Jahr, Nachweis, Anfang und Ziel verlangen, dass der Rückgang dort gezählt wird. Das trägt die Regel nicht; sie sind vor dem Bau anzupassen (Satz mit Datum statt Zählung).
