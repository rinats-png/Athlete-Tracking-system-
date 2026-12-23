# Gegenprüfung `cloud/b-zufall`, Stand 57ed391a

23.12.2026, durch eine Sitzung, die nicht mitgebaut hat. Vergleich mit dem Stand davor (3bb37487).
Teil 1 der Simulation (Abschnitte A bis H) ist vor dem Lesen des Codes geschrieben. Nur der Aufruf der Gesamtrichtung in G wurde danach angepasst, weil es die Funktion nicht mehr gibt. Teil 2 (I bis N) entstand nach dem Lesen.

**Ergebnis: Die Regel hält, was sie verspricht, für ein Ergebnis und für den Verlauf eines Tests. Übernehmen, aber vorher zwei Punkte beheben: den Hinweis «Braucht Aufmerksamkeit» und das Wort «Bestätigt».**

## Unter reinem Zufall

| Lage | vorher | jetzt |
|---|---|---|
| Verlauf, eine Messung je Tag | 4 bis 5 % | 4 bis 5 % |
| Verlauf, mehrere Messungen je Tag | 10 bis 34 % | 5 bis 6 % |
| Gerät nur einmal angegeben, Sprunghöhe: Verlauf | rund 82 % | 6 % |
| Entscheidung, neues Gerät (+3 SD), Sprunghöhe | 32 % | kein Urteil |
| Zuletzt 5 statt 2 Versuche | 5 % | kein Urteil |
| «Grösste Verschlechterung», 10 Tests | 59 % | 21 % |
| «Braucht Aufmerksamkeit: Verlauf fallend», 10 Tests | 18 % | 18 % |
| Entscheidung, grobe Skala (Streuung 0,3 Schritte, 4 oder 8 davor) | 11 und 8 % | 12 und 7 % |

Bei vielen Tests erscheint weiter oft irgendeine Meldung: bei 10 Tests zu 41 % am Ergebnis. Das folgt aus 5 % je Test. «x von y» macht es sichtbar.
Ähneln sich benachbarte Tage (Zusammenhang 0,5), meldet der Verlauf in 18 bis 25 % der Fälle fälschlich etwas. Das nennt der Bericht der Sitzung als Grenze.

## Echte Veränderung von zwei Standardabweichungen

Eine einzelne Messung erkennt sie in rund 30 % der Fälle. Bleibt die Veränderung, erkennt der Verlauf sie spätestens nach der vierten neuen Messung zu 59 %, nach der sechsten zu 81 %, nach der zehnten zu 96 % (8 Messungen davor).
Das ist unverändert und bei 5 % Fehlalarm nicht wesentlich besser möglich. «Sollen erkannt werden» gilt also für den Verlauf, nicht für die einzelne Messung.

## Befunde

1. **«Braucht Aufmerksamkeit» (mittel, bestand schon vorher).** `src/domain/coach.ts:145` setzt den Hinweis, sobald mehr Tests fallen als steigen. Ohne jede Veränderung trifft das bei 5 Tests 10 %, bei 10 Tests 18 % und bei 20 Tests 30 % der Athleten. Es ist dieselbe Mehrheitsregel, die der Zweig als Gesamtrichtung abgeschafft hat. Vorschlag: nur bei einem bestätigten Rückgang, sonst nur «x von y».
2. **«Bestätigt» sagt zu viel (mittel, neu).** Eine Zufallsmeldung wird in 45 % der Fälle «bestätigt». Ein einmaliger Ausreisser von 4 SD, nach dem der Wert zurückkehrt, in 55 %. Am Bildschirm: 2600 m im Mittel, einmal 2990 m, danach 2606 m. Die App schreibt «Bestätigt: Auch zusammen mit der nächsten Messung ist der Unterschied grösser». Der Ausreisser trägt das Mittel allein. Vorschlag: Zusätzlich muss die nächste Messung selbst in dieselbe Richtung über die halbe Grenze gehen.

   | Bestätigt von den Meldungen | wie gebaut | mit Zusatzbedingung |
   |---|---|---|
   | nichts verändert | 48 % | 34 % |
   | einmalig +2 SD | 45 % | 21 % |
   | einmalig +4 SD | 56 % | 15 % |
   | bleibend +2 SD | 92 % | 84 % |
   | bleibend +3 SD | 98 % | 95 % |

   Diese Tabelle stammt aus einer eigenen, vereinfachten Rechnung, daher die kleinen Abweichungen von den Zahlen oben.
3. **Wirkung einer Entscheidung bei grober Skala (klein).** `effectReport` kennt den Ableseschritt nicht. Die übrige Regel berücksichtigt ihn.
4. **Jahresrückblick widerspricht sich (klein, alter Text).** «In diesem Jahr liegt keine Veränderung über deiner üblichen Schwankung» steht direkt über «Grösster Rückgang über deiner üblichen Schwankung: −6,2 %». Der erste Satz erscheint immer, wenn es keine Verbesserung gibt (`noGain`).
5. **Wiederholen am selben Tag (Hinweis).** Wer fünfmal misst, sieht ohne Veränderung zu 13 % mindestens eine Meldung. Es zählt aber am Ende nur die letzte Messung (4 %).

## Bildschirm

Zwölf Verläufe deutsch, zehn davon auch englisch: noch nicht bestätigt, bestätigt, nicht bestätigt, Ausreisser, anderes Gerät, Gerät fehlt, andere Versuchszahl, zu wenige Messungen, fallender Verlauf. Ausser den Befunden 2 und 4 stimmt jeder Text mit der Rechnung überein. «Dein Jahr» zeigt «besser: 0 von 2, schlechter: 1 von 2».
Nicht gesehen: die Trainerübersicht mit mehreren Athleten, dort nur gerechnet und über die Prüffälle; die übrigen sechs Sprachen.

## Prüfläufe

Typprüfung und sieben Sprachdateien ohne Befund. Acht betroffene Prüfdateien, darunter `entwicklung-pruefung`: 247 bestanden. Die ganze Suite lief hier nicht.

Skripte: `scripts/forschung/zufallspruefung.mjs` und `zufallspruefung-2.mjs`, Aufruf mit dem Arbeitsbaum als erstem Wert. Ausgaben: `docs/forschung/zufall/`.
