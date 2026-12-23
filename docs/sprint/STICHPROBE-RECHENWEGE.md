# Stichprobe: Rechenwege ohne externen Schlüssel

Teil 1, 23.12.2026. 236 Rechenwege haben keinen Schlüssel im externen Paket. Zuerst geprüft: Wege mit sichtbarem Urteil, Bereich oder Warnung. Gerechnet an `f5facbee`, unabhängig in Python mit eigenem t-Quantil. **Nicht abgenommen.**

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

Geprüft ist damit, ob die Rechnung ihrer Beschreibung folgt, nicht ob die eigenen Schwellen von KYDON (etwa 15 % beim Schlaf) fachlich richtig sind.

## Noch offen

Als Nächstes: Zielfortschritt, Gruppenvergleich und Heatmap, Laufbefunde, Gang- und Hantelbänder, Seitenunterschiede, Hinweisregeln.
