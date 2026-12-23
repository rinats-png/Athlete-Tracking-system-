# Persönliche Entwicklung: unabhängige Prüfung

Stand 23.12.2026, Zweig `cloud/s-quartile`. Geprüft: `change.ts`, `evaluation.ts` und die Aufrufer auf `cloud/integration` (5fdd2243) und `cloud/b-entwicklung` (6062c83b).
Die Rechenlogik ist auf beiden Ständen gleich, die Prüffälle liefern dort dasselbe Ergebnis. Kein Produktcode geändert, nichts abgenommen, von einer KI erarbeitet.

- Simulation mit den Funktionen der App: `scripts/entwicklungPruefung.ts` (fester Startwert, 20 000 Läufe je Zelle, bei langen Reihen 5000, bei mehreren Tests 1000)
- Prüffälle: `tests/entwicklung-pruefung.spec.ts`, 13 Fälle. 4 halten fest, was stimmt; 9 belegen die acht Mängel (`test.fail`)

## Ergebnis

**Das einzelne Urteil ist richtig gerechnet.** Ohne Veränderung meldet es in 2,5 bis 4,8 % der Fälle etwas, zugesagt sind höchstens 5 %. Mit zwei bis vier Messungen urteilt die App gar nicht.

**Drumherum gibt es acht Mängel.** Die drei schwersten:

- **Mehrere Messungen am selben Tag** machen das Trendwort in 22 bis 34 % der Fälle falsch.
- **Die Wirkung einer Entscheidung** im Cockpit meldet bei träge schwankenden Tageswerten in bis zu 45 % der Fälle eine Änderung, die es nicht gibt.
- **Die Gesamtrichtung eines Athleten** zeigt bei zehn Tests ohne jede Veränderung in 36 bis 38 % der Fälle nach oben oder unten.

## 1. Ist die Grenze richtig?

| Frage | Befund |
|---|---|
| SEM · √2 · 1,96 | Richtig für zwei einzelne Messungen mit bekanntem Messfehler. Gegen ein Mittel aus k Messungen rechnet die App richtig mit √(1 + 1/k) |
| Eigene Schwankung | Richtig: t-Wert statt 1,96, Freiheitsgrade 2(n−1)²/(3n−4). Bei vier früheren Messungen sind das 2,25 |
| Zu enge Grenze bei 2 bis 4 Messungen | Kommt nicht vor: Ein Urteil gibt es erst ab der fünften |
| Beurteilte Messung in der eigenen Grenze | Nein, sie bleibt richtig draussen |
| Ganze Zahlen, z. B. Wiederholungen | Hält: 0 bis 4,9 % |
| Veröffentlichter Messfehler | Leicht zu eng: 6,5 statt 5 %, weil er selbst nur aus 20 Personen stammt (E-8). Heute gilt keiner der beiden Einträge |

## 2. Wie oft meldet die App Zufall?

**Ein Urteil, keine Veränderung (%):**

| Messungen | Mittel der vier | letzte | erste | Trendwort | mindestens eines der vier |
|---|---|---|---|---|---|
| 5 | 3,7 | 2,5 | 2,6 | 5,0 | 8,5 |
| 8 | 4,5 | 3,6 | 3,7 | 4,9 | 10,8 |
| 20 | 4,8 | 4,3 | 4,4 | 5,2 | 13,8 |
| 8, Messungen hängen mässig zusammen (0,3) | 5,9 | 3,5 | 6,1 | 11,5 | 18,1 |
| 8, Messungen hängen stark zusammen (0,6) | 9,0 | 3,5 | 12,4 | 23,9 | 32,1 |
| 8, mit Ausreissern | 6,6 | 5,5 | 5,4 | 4,5 | 12,6 |

«Hängen zusammen» heisst: Auf eine gute Messung folgt eher wieder eine gute, etwa in einer Formphase. Wie stark das bei unseren Nutzern ist, ist nicht bekannt.
Eine solche Phase ist teils eine wirkliche, vorübergehende Änderung; die Zeilen zeigen die Empfindlichkeit, nicht die Fehlerrate im Betrieb.

**Über eine ganze Reihe, keine Veränderung:**

| Messungen | mindestens einmal «besser/schlechter» am Ergebnis | am Trendwort | zwei Messungen in Folge | zufällige Bestleistungen |
|---|---|---|---|---|
| 8 | 16 % | 13 % | 0,5 % | 1,7 |
| 12 | 29 % | 21 % | 1,5 % | 2,1 |
| 20 | 49 % | 28 % | 4 % | 2,6 |
| 40 | 79 % | 43 % | 9 % | 3,3 |

Die 5 % gelten also je Messung, nicht für den ganzen Verlauf. Das ist kein Rechenfehler, steht aber nirgends.

**Über viele Tests, keine Veränderung:**

| Tests × Messungen | «Grösste Verschlechterung» erscheint | mindestens eine «belegte» Änderung erste gegen letzte | Gesamtrichtung nicht «gleich» |
|---|---|---|---|
| 1 × 8 | 7 % | 4 % | 6 % |
| 5 × 8 | 34 % | 18 % | 24 % |
| 10 × 8 | 57 % | 32 % | 38 % |
| 10 × 12 | 86 % | 32 % | 36 % |

**Bester gegen letzten Wert:** Die App urteilt hier zu Recht nicht. Folgt eine Messung auf eine zufällige Bestleistung, heisst sie gegen «Letzte Messung» aber in 12 % der Fälle «schlechter» (12 Messungen), gegen das Mittel der vier nur in 5 %.

## 3. Stimmen die Vergleichspaare?

| Merkmal | Befund |
|---|---|
| Last, Strecke, Verfahren, Variante, Abbruch, Fassung der Anleitung | Getrennt, richtig |
| Einheit | Richtig: je Test eine gespeicherte Einheit, umgerechnet wird nur die Anzeige. Nur gelesen, kein eigener Prüffall |
| Gerät, stark gebunden (Reaktionszeit) | Getrennt, richtig |
| Gerät, gebunden (24 Tests, z. B. Sprunghöhe) | Am Ergebnis und Trendwort richtig: kein Urteil nach einem Wechsel. Der Hinweis «Leistungsrückgang», die Formvorhersage, die Ausdauer-Stabilität und die Wirkung im Cockpit prüfen das Gerät nicht (E-7) |
| Gerät nur bei einer Messung angegeben | Wird verglichen, ohne Hinweis |
| Zahl der Versuche | Wird nicht beachtet (E-6) |
| Untergrund, Temperatur, Tageszeit | Werden verglichen, die Abweichung steht als Hinweis dabei. In Ordnung |

## 4. Mängel und Vorschläge

Kein Vorschlag führt eine neue Schwelle ein. Alle nutzen das vorhandene 95-%-Niveau oder Regeln, die es in der App schon gibt.

| Nr. | Mangel | Beleg | Vorschlag |
|---|---|---|---|
| **E-1** hoch | `testTrend` und `projectForm` zählen Wiederholungen am selben Tag als eigene Messungen | Trendwort falsch in 22 bis 34 statt 5 %. Das Band der Vorhersage trifft in 80 bis 86 statt 95 % | Je Tag eine Messung, wie `onePerDay` beim einzelnen Urteil. Mit einer je Tag stimmen beide (5,1 und 95,0 %) |
| **E-2** hoch | `motionTrend` misst den ersten Kamerasatz eines Tages an der Schwankung zwischen Sätzen desselben Tages | «Höher/niedriger» falsch in 10 bis 28 %, mit einem Satz je Tag 3,7 % | Je Tag einen Wert bilden, dann vergleichen. `comparePhases` zählt Sätze ebenso einzeln, wird heute aber nirgends angezeigt |
| **E-3** hoch | `effectReport` (Wirkung einer Entscheidung) nennt sich vorsichtig, ist es bei träge schwankenden Tageswerten wie dem Gewicht aber nicht | Falsch in 7 bis 14 % (Zusammenhang 0,8) und 43 bis 45 % (0,95) | Die grössere von zwei Streuungen nehmen, wie `blockCompare`: senkt auf 0,5 bis 8,7 %. Ganz gelöst ist es bei 0,95 damit nicht; dort zusätzlich «Beobachtung, kein Beleg» schreiben |
| **E-4** mittel | Derselbe Text nennt die typische Abweichung (±2,7 %), geurteilt wird an einer deutlich grösseren Grenze. «+5,6 %, innerhalb der Schwankung (±2,7 %)» widerspricht sich | Prüffall | Die Grenze anzeigen, an der geurteilt wird |
| **E-5** hoch | `overallTrend` (Liste beim Trainer): Ein einziger von zehn Tests entscheidet über «besser» oder «schlechter» | Falsch in 24 % (5 Tests) und 36 bis 38 % (10 Tests) | Statt einer Richtung die Zahlen nennen: «1 von 10 Tests besser». Oder eine echte Mehrheit verlangen, wie es im Kommentar steht |
| **E-6** mittel | Der beste aus fünf Versuchen wird mit einem einzelnen Versuch verglichen. Mehr Versuche heben den Bestwert ohne jeden Fortschritt | «Besser» in 5,7 bis 7,2 statt rund 2 % | Bei anderer Zahl gültiger Versuche nicht urteilen oder es als abweichende Bedingung nennen |
| **E-7** hoch | Nach einem Gerätewechsel meldet der Hinweis «Leistungsrückgang», während Ergebnis und Trendwort zu Recht schweigen | Prüffall: −10 % nach Wechsel der Sprungmatte | Dieselbe Geräteprüfung wie in `judgeAgainst` |
| **E-8** gering | Veröffentlichter Messfehler: Der Abstand der Studie (3 bis 7 Tage) wird nicht geprüft, obwohl der Kommentar es zusagt; gerechnet wird mit 1,96 | Prüffall mit Probewert, 300 Tage Abstand | Mit dem t-Wert der Stichprobe rechnen (Feld `sample` ist da). Beim Abstand entweder prüfen oder am Urteil nennen |

**Keine Rechenfehler, aber eine Entscheidung wert:**

- **«Grösste Verschlechterung»** sucht die ganze Geschichte aller Tests ab und findet bei zehn Tests fast immer etwas (57 bis 86 %). Nur die jüngste Messung je Test: rund 20 %. Noch sicherer ist die vorhandene Regel des Hinweises, zwei Messungen in Folge zu verlangen.
- **«Belegt» im Trainernachweis und Jahresrückblick:** Bei zehn Tests ist in rund einem Drittel der Fälle mindestens eine Änderung zufällig. Vorschlag: die Zahl der verglichenen Tests danebenstellen («2 von 10») und das Wort «belegt» meiden.
- **Einmal oder bestätigt:** Zwei Messungen in Folge gegen dieselben vier davor senken den Zufall über 20 Messungen von 49 auf 4 %. Vorschlag: nach der ersten «Besser, mehr als die übliche Schwankung», nach der zweiten «bestätigt».
- **Vier Vergleiche zur Auswahl:** Mindestens einer schlägt zufällig in 9 bis 14 % an. Vorschlag: Das Urteil trägt nur der Hauptvergleich, die übrigen zeigen den Abstand.

## Nicht geprüft

- Wie stark Messungen echter Nutzer zusammenhängen. Dafür bräuchte es echte Reihen.
- Wie viele echte Veränderungen die Vorschläge übersehen würden (Trennschärfe). Vor dem Umbau nachrechnen.
- Oberfläche im Browser. Die Texte sind gelesen, nicht im Bild geprüft.
