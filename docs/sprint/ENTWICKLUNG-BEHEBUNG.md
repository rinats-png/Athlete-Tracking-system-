# Persönliche Entwicklung: Behebung der Mängel E-1 bis E-8

Stand 23.12.2026, Zweig `cloud/b-zufall` auf `umbau/pruefung-1330`. Befunde: [ENTWICKLUNG-PRUEFUNG.md](ENTWICKLUNG-PRUEFUNG.md).
Von einer KI erarbeitet. **Nicht abgenommen:** Die Gegenprüfung macht eine Sitzung, die weder geprüft noch gebaut hat.

## Was sich geändert hat

| Nr. | Regel jetzt | Falschmeldung ohne Veränderung, vorher → jetzt |
|---|---|---|
| E-1 | Trendwort und Vorhersage zählen je Tag eine Messung, die letzte | Trendwort 22–34 → 5 %; das Band trifft in 95 statt 80–86 % |
| E-2 | Kamerasätze: letzter Satz je Tag, verglichen mit dem letzten Messtag davor | 10–28 → 3–4 % |
| E-3 | Wirkung einer Entscheidung: grössere der beiden Streuungen; hängen die Tageswerte belegbar zusammen, steht dort nur eine Beobachtung | 7–45 → höchstens 0,2 % |
| E-4 | Der Text nennt die Grenze, an der geurteilt wird | Widerspruch behoben |
| E-5 | Statt einer Gesamtrichtung «1 von 10 Tests besser» | Die Gesamtrichtung gibt es nicht mehr |
| E-6 | Andere Zahl gültiger Versuche: kein Urteil, mit Begründung | 5,7–7,2 → 0 % |
| E-7 | Gerät überall geprüft: Hinweis «Leistungsrückgang», Vorhersage, Ausdauer-Stabilität, Cockpit | Prüffall |
| E-8 | Literaturwert mit t-Wert der Stichprobe, nur innerhalb des Terminabstands der Studie | 6,5 → 5,0 % |

**Grösste Verschlechterung:** nur noch die jüngste Messung je Test, mit der Zahl der verglichenen Tests. Bei zehn Tests erscheint sie ohne Veränderung in rund 20 statt 57–86 % der Fälle. Ganz verschwinden kann das nicht, darum steht die Zahl daneben.

**Gerät nicht angegeben** (gerätegebundene Tests):

- nur bei einer der Messungen angegeben: kein Urteil
- bei beiden nicht angegeben: Urteil mit Hinweis, das Gerät künftig anzugeben
- Beratungshinweis, «Grösste Verschlechterung» und Trainerübersicht: nur mit angegebenem gleichem Gerät

**Über viele Tests** steht die Zahl der beurteilten Tests daneben: Trainerübersicht, Trainernachweis, Jahresrückblick, Wochenrückblick, Leistungsseite, «Frag KYDON», Analyse.

**Trainingslog:** Zwei Einheiten am selben Tag zählen für die Schwankung als eine.

## Bestätigung durch die nächste Messung

- Die erste Meldung bleibt und heisst «noch nicht bestätigt».
- Bestätigt ist sie, wenn das Mittel dieser und der nächsten Messung gegen dieselben vier davor über t · s · √(1/2 + 1/4) liegt.
- Genommen wird die nächste Messung an einem anderen Tag unter gleichen Bedingungen, wie sie kommt. Eine spätere auszusuchen geht nicht.
- Sonst heisst es «nicht bestätigt», nicht «schlechter».

Gerechnet mit acht Messungen vor einer bleibenden Veränderung, 20 000 Läufe je Zeile (`scripts/bestaetigungSim.ts`). Anteil, der spätestens bei der 2. und 6. Messung danach erkannt ist:

| Echte Veränderung | erste Meldung | bestätigt, wie gebaut | verworfen: zwei Meldungen in Folge |
|---|---|---|---|
| keine (Falschmeldung nach oben) | 5 / 13 % | 1,0 / 4,8 % | 0,1 / 0,7 % |
| 0,5 Schwankungsbreiten | 9 / 19 % | 3 / 9 % | 0,6 / 1,7 % |
| 1 Schwankungsbreite | 17 / 27 % | 7 / 16 % | 2 / 4 % |
| 2 Schwankungsbreiten | 40 / 49 % | 27 / 39 % | 9 / 13 % |

**Die App übersieht viel.** Selbst eine Veränderung um zwei Schwankungsbreiten meldet sie nach sechs Messungen nur in der Hälfte der Fälle; bei einer Schwankungsbreite in rund einem Viertel. Ein Grund ist, dass die neuen Messungen nach und nach selbst zu den vier Vergleichswerten werden.
«Keine Veränderung erkennbar» darf deshalb nirgends «keine Veränderung» heissen. Umformuliert: «Stabil» im Verlauf, eine Frage und eine Antwort in «Frag KYDON» und der Satzvergleich der Kamera.

## Grenzen

- Die Prozentzahlen gelten für unabhängige, normalverteilte Messungen. Hängen Messungen über Wochen zusammen, meldet das Trendwort weiter zu oft etwas (24 % bei starkem Zusammenhang, 8 Messungen). Wie stark das bei echten Nutzern ist, wissen wir nicht.
- Die Regel im Cockpit ist sehr vorsichtig und wird kleine Wirkungen fast nie zeigen.
- Die Bestätigung steht am Ergebnis, im Verlauf und auf der Testseite. Berichte, Trainernachweis und Jahresrückblick nennen sie noch nicht.
- Das Wort «belegt» steht noch in mehreren Texten für die erste, unbestätigte Meldung, zum Beispiel in «Frag KYDON».

## Prüfung

- `tests/entwicklung-pruefung.spec.ts`: 20 Fälle; die neun früheren Mängelfälle laufen ohne `test.fail`.
- Angepasst, weil sie die alte Regel beschrieben: `coach-dashboard`, `leistungsbewertung`, `mathematik-a`, `mathematik-d`, `messfehler-verfahren`, `urteil-einheitlich`, `insightEngine`.
- Browserlauf über 74 betroffene Dateien: 1257 bestanden, 35 übersprungen, 2 rot. Der eine (`insightEngine`) beschrieb die alte Geräteregel und ist angepasst; der andere (`langzeit-ui`) bestand allein wiederholt auf diesem und dem Ausgangsstand, er lief unter Last in die Zeitgrenze.
- Nicht gelaufen: der vollständige Gesamtlauf, axe über alle Seiten und die anderen Geräteprofile.
