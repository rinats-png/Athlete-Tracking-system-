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

Zwölf Verläufe deutsch, neun davon auch englisch: noch nicht bestätigt, bestätigt, nicht bestätigt, Ausreisser, anderes Gerät, Gerät fehlt, andere Versuchszahl, zu wenige Messungen, fallender Verlauf. Ausser den Befunden 2 und 4 stimmt jeder Text mit der Rechnung überein. «Dein Jahr» zeigt «besser: 0 von 2, schlechter: 1 von 2».
Nicht gesehen: die Trainerübersicht mit mehreren Athleten, dort nur gerechnet und über die Prüffälle; die übrigen sechs Sprachen.

## Prüfläufe

Typprüfung und sieben Sprachdateien ohne Befund. Acht betroffene Prüfdateien, darunter `entwicklung-pruefung`: 247 bestanden. Die ganze Suite lief hier nicht.

Skripte: `scripts/forschung/zufallspruefung.mjs` und `zufallspruefung-2.mjs`, Aufruf mit dem Arbeitsbaum als erstem Wert. Ausgaben: `docs/forschung/zufall/`.

# Nachprüfung, Stand f777d6a2

23.12.2026, dieselbe unbeteiligte Sitzung. Skript `scripts/forschung/zufallspruefung-3.mjs`, Ausgaben mit `f777d6a2` im Namen.

**Ergebnis: Die neuen Rechnungen stimmen. Zwei Punkte vom ersten Bericht sind unverändert offen und sollten vor der Übernahme behoben sein, dazu kommen zwei kleine Stellen.**

## Die vier Fragen

**1. Meldungen, wenn sich nichts geändert hat**

| Stelle | Anteil |
|---|---|
| Einzelurteil und Verlauf, eine Messung je Tag | 4 bis 5 % |
| Vorhersageband, 4 bis 15 Messtage, 24 Lagen | wirklicher Wert in 94,1 bis 95,4 % im Band (Soll 95 %) |
| Cockpit, grobe Skala, 4 bis 20 Werte davor | höchstens 0,2 % (vorher bis 12 %), sonst kein Urteil |
| Kamerasätze, 5 bis 15 Tage | 2,1 bis 4,5 % |
| Kamera, zwei Zeiträume | 3,8 bis 4,1 % |
| Hantel, letzte gegen schnellste Wiederholung, 2 bis 12 Wiederholungen | 3,1 bis 3,7 % |

Der Faktor der Hantel ist mit eigener Verlosung bestätigt (Abweichung unter 0,02). Bei ungleich genauen Wiederholungen bleibt er brauchbar (2,6 bis 3,4 %). Einen echten Verlust von 10 % meldet er in rund zwei Dritteln der Fälle, einen von 20 % praktisch immer (Messfehler 3 %).

**2. Schwelle der Bestätigung.** Die Formel ist richtig: Ohne Vorauswahl überschreitet das Mittel zweier Messungen sie in 3,8 bis 4,8 % der Fälle. Nach einer Meldung ist die erste Messung aber schon auffällig. Darum wird eine Zufallsmeldung in 45 % der Fälle bestätigt, ein einmaliger Ausreisser von 4 SD in 55 %. Das ist Befund 2 oben; der Text ist gleich geblieben.

**3. Gerät nur bei einer Messung angegeben.** Ergebnis, Verlauf, Vorhersage und «Grösste Verschlechterung» urteilen dann nicht (alle drei Gerätestufen gerechnet). Ausnahme: der Seitenvergleich im 505-Test (`src/domain/sideDifference.ts`, `sameEquipment`). Er behandelt eine fehlende Angabe als gleiches Gerät und meldet «links langsamer», obwohl das Ergebnis selbst kein Urteil gibt. Klein, weil beide Seiten immer mit demselben Gerät gemessen sind; nur die Schwankung stammt vom anderen.

**4. «Keine Veränderung».** Eine Stelle bleibt: Startseite, `welcome.halo.missionBody`, «unter dem eigenen Messfehler gibt es keine Veränderung», deutsch und englisch gleich. Richtig wäre: ist keine Veränderung belegt. Die übrigen Treffer nennen die Schwankung oder meinen etwas anderes. Geprüft in Deutsch und Englisch.

## Weiter offen aus dem ersten Bericht

1. **«Braucht Aufmerksamkeit»** (`src/domain/coach.ts:145`): unverändert. Ohne jede Veränderung trifft es bei 5, 10 und 20 Tests 10, 18 und 30 % der Athleten.
2. **«Bestätigt»**: Regel und Text unverändert.

Hinweis zur Hantel: In der Liste der Wiederholungen steht «≈» nur bei Werten im Messfehler. Bei 8 bis 12 gleich schnellen Wiederholungen fehlt es bei mindestens einer in 21 bis 29 % der Sätze. Das Band gilt für eine Wiederholung, nicht für alle zusammen.

## Prüfläufe

Typprüfung und sieben Sprachdateien ohne Befund. 22 betroffene Prüfdateien: 481 bestanden, darunter zwei bekannte, erwartete Fehlschläge (B-05, B-58). Die ganze Suite, axe und andere Geräteprofile liefen auch hier nicht. Am Bildschirm habe ich diesmal nichts von Hand angesehen.

# Wie viel erkennt KYDON? Eine Zahl

Die 81 % aus dem ersten Bericht und «rund die Hälfte» der Sitzung Bewertung A widersprechen sich nicht. Sie messen Verschiedenes:

| 8 Messungen davor, dann bleibend 2 SD anders | bei der 6. neuen Messung | irgendwann bis zur 6. |
|---|---|---|
| Urteil am einzelnen Ergebnis («besser als die vier davor») | 2 % | 48 % (Bewertung A: 49 %) |
| Trendwort im Verlauf | **76 %** | 81 % |

Das Einzelurteil verstummt, weil die neuen Messungen selbst zu den Vergleichswerten werden. An der Fassung liegt der Unterschied nicht: Die 81 % ergeben sich bei 57ed391a und f777d6a2 gleich.

**Zu verwenden: 76 %, also rund drei von vier.** Annahmen: Trendwort im Verlauf, 8 Messungen vor und 6 nach der Veränderung, eine je Tag, alle in gleichem Abstand, die Veränderung kommt auf einmal und bleibt. SD ist die Streuung einer einzelnen Messung derselben Person von Tag zu Tag, nicht die Streuung zwischen Personen. Messungen unabhängig und normalverteilt. Ohne Veränderung steht dort zu 5 % ein falsches Trendwort. 3000 Läufe, Ungenauigkeit rund 1,5 Punkte.
Mit nur 4 Messungen davor sind es 54 %. Bei 1 SD sind es mit 8 davor 29 %.

Vorschlag für den Text der App: «Verändert sich dein Wert auf Dauer um das Doppelte deiner typischen Abweichung, zeigt der Verlauf das nach sechs weiteren Messungen in rund drei von vier Fällen. Vorausgesetzt sind acht Messungen davor. Kleinere Veränderungen bleiben oft unerkannt.»

Skript `scripts/forschung/zufall-erkennung.mjs`, Ausgabe `zufall/erkennung-f777d6a2.txt`.

# Zwischenstand c7d8b159

23.12.2026. Ein weiterer Stand ist angekündigt (die nächste Messung muss über die ganze Grenze gehen); das Urteil folgt dort. Prüffälle und Bildschirm stehen für diese Fassung noch aus.

- **«Braucht Aufmerksamkeit»: behoben.** Ohne Veränderung bei 1 bis 20 Tests 2,2 bis 3,1 % der Athleten (vorher bis 30 %). Die neue Wahrscheinlichkeitsrechnung stimmt mit einer eigenen Integration überein (Abweichung höchstens 0,00004).
  Der Preis: Fällt bei 10 Tests ein einziger stetig um 5 SD, erscheint der Hinweis zu 63 %, bei 3 SD zu 20 %. Fallen alle zehn um 3 SD, sind es 88 %.
- **«Bestätigt»: Regel und Text geändert.** Ein einmaliger Ausreisser von 4 SD gilt noch in 14 % der Fälle als gestützt (vorher 55 %), eine Zufallsmeldung in 32 % (45 %), eine bleibende Veränderung von 2 SD in 85 % (92 %). Der Text sagt «spricht für eine Veränderung, beweist sie aber nicht».
- **505-Seitenvergleich und Startseite: behoben**, der Satz der Startseite in acht Sprachen.
- **Übrige Rechnungen:** unverändert gegenüber f777d6a2.
- **Klein, Text davor:** «Noch nicht bestätigt. Erst die nächste Messung … zeigt, ob der Unterschied bleibt.» Das verspricht noch die Bestätigung, die es danach nicht mehr gibt.
- **Klein, Bericht der Sitzung:** «Cockpit bei grober Skala 7 bis 12 % Falschmeldungen» ist überholt. Seit es bei gleichen Werten davor kein Urteil gibt, sind es höchstens 0,2 %.

# Urteil am Stand 0b993952

23.12.2026, KI-Prüfung, Unterschied zu c7d8b159. **Regel und Rechnung sind in Ordnung. Vor der Übernahme ist ein Satz zu ändern** (Befund 1).

## Die drei Fragen

1. **Regel zulässig: ja.** Die nächste Messung wird für sich allein gegen denselben Vergleichswert und dieselbe Grenze geprüft wie die erste. Das erfüllt Regel 7. Ihre Einordnung widerspricht dem Satz an der ersten Messung nie: In keinem Lauf hiess die nächste Messung selbst «besser», während die erste als nicht gestützt galt.
2. **Erklärung im Verlauf: stimmt**, in acht Sprachen vorhanden, zugeklappt. Nachgerechnet 75 bis 76 % bei der sechsten neuen Messung, 28 bis 29 % bei einer statt zwei Abweichungen, 5 % ohne Veränderung.
3. **Anteile: bestätigt**, zweimal gerechnet: mit dem Code der App und aus der Beschreibung neu geschrieben, ohne ihn.

| Lage (4 / 8 Messungen davor) | Bericht der Sitzung | mit der App | ohne Code der App |
|---|---|---|---|
| nichts verändert | 20 / 14 % | 21 / 12 % | 20 / 12 % (grosser Lauf: 21 / 13 %) |
| Ausreisser, 4 Schwankungsbreiten | 4 / 3 % | 3 / 3 % | 4 / 3 % |
| bleibend 2 | 54 / 52 % | 55 / 53 % | 55 / 52 % |
| bleibend 3 | 69 / 73 % | 69 / 73 % | 70 / 72 % |

Auch die Tabelle «spätestens bei der 2. und 6. Messung» stimmt auf höchstens 2 Prozentpunkte.

## Befunde

1. **Vor der Übernahme: «stützt den Unterschied nicht» sagt zu viel.** Bei einer echten, bleibenden Veränderung um zwei Schwankungsbreiten erscheint der Satz in 59 % der Meldungen, oft neben dem Trendwort «besser» (42 % dieser Fälle). Beispiel am Bildschirm: acht Messungen um 2500 m, dann 2600, 2610, 2590 m. Es steht «Richtung der Messreihe: besser» und darunter «Diese Messung stützt den Unterschied nicht». Der Zusatz «Eine kleine Veränderung kann es trotzdem geben» verharmlost: Es kann auch eine grosse sein. Vorschlag:
   - am Ergebnis: «Die nächste Messung liegt für sich allein nicht ausserhalb deiner üblichen Schwankung. Mehr sagt die Richtung der ganzen Messreihe.»
   - an der nächsten Messung: «Die Messung davor lag ausserhalb deiner üblichen Schwankung, diese für sich allein nicht. Mehr sagt die Richtung der ganzen Messreihe.»
2. **Klein:** Der Satz bei «gestützt» beschreibt noch die alte Regel («deutlich auf derselben Seite, und zusammen …»). Falsch ist er nicht. Genauer: «Auch die nächste Messung liegt für sich allein ausserhalb deiner üblichen Schwankung, in derselben Richtung.»
3. **Klein, Bericht und Kommentar:** 13 statt 14 % bei acht Messungen davor. Unter «noch offen» steht weiter «7 bis 12 %» beim Cockpit; das ist überholt (höchstens 0,2 %).

## Übrige Punkte aus c7d8b159

- Cockpit ohne Schwankung davor: kein Urteil. Richtig.
- Tempoverlust der Hantel: Das Band nutzt den Faktor für den Vergleich mit dem besten Wert. Richtig.
- Trendlinie: kommt aus derselben Rechnung wie das Trendwort.

## Prüfläufe

Typprüfung ohne Fehler, sieben Sprachdateien stimmig, 271 Prüffälle aus neun Dateien bestanden, acht Beispielreihen am Bildschirm. Keine Baudateien im Zweig. Nicht geprüft: die ganze Suite.

Nachtrag: Der erste Vorschlag endete mit «Ob sich etwas verändert hat, bleibt offen». Das hätte neben «Richtung der Messreihe: besser» wieder widersprochen und ist ersetzt. Stand 2a3c67ef enthält noch einen Zwischenwortlaut mit demselben Mangel.

# Zuwachs bis fb560d77

23.12.2026, KI-Prüfung, nur der Unterschied zu 0b993952. **Nach einer letzten Textänderung übernehmbar.**

- **Zahl berichtigt:** 21 / 13 % ist richtig. Ein grosser Lauf mit 4 Millionen Reihen ergibt 20,7 / 13,0 %; die 12 % oben waren Rechenrauschen.
- **Verweis auf die Richtung der Messreihe:** erscheint nur, wo sie angezeigt wird, und widerspricht dem Trendwort nicht mehr.
- **Mangel, aus meinem eigenen Vorschlag:** Liegt die nächste Messung weit in der **Gegenrichtung**, ist der Satz falsch. Beispiel 2500, 2520, 2480, 2500, 2600, 2300 m: Oben steht «Schlechter, mehr als die übliche Schwankung», unten «Die Messung davor lag ausserhalb deiner üblichen Schwankung, diese für sich allein nicht». Ohne echte Veränderung betrifft das 5 bis 11 % der Fälle, in denen der Satz erscheint, bei einem Wechsel von +2 auf −2 Schwankungsbreiten rund 40 %.
- **Behebung nur im Text:** «… für sich allein nicht **in derselben Richtung** …». Das ist immer wahr. Wortlaut für acht Sprachen an die Sitzung Bewertung A gegeben.
- Typprüfung ohne Fehler, 108 Prüffälle aus sechs Dateien bestanden, vier Beispielreihen am Bildschirm.
