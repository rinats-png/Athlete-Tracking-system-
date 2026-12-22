# Offene Entscheidung: Wann sagt die App «besser» oder «schlechter»?

Stand 22.12.2026, Zweig `cloud/p1-aenderung`, Basis `d7813e4`. Betrifft E5 und U1/U1b in `docs/r11/sportwissenschaft.md`,
B11 in `docs/r11/offene-entscheidungen.md` und die Befunde 1–4 in `docs/forschung/dossiers/B06-messfehler.md`.

**Kurz:** Alle vier Befunde sind in einer eigenen Simulation bestätigt. Das Band der Formvorhersage war ein Rechenfehler und ist
behoben. Die Regel «besser/schlechter» ist unverändert; dazu stehen unten drei Fragen mit Empfehlung. Das Vertrauensniveau
(95 %) bleibt in allen Varianten gleich.

## Woher die Zahlen kommen

`scripts/aenderungsregelSim.ts`, 40 000 Läufe je Zelle (Formvorhersage 20 000), Tagesstreuung 3 %, unabhängig und
normalverteilt, fester Startwert. «Heute» läuft mit dem Code der App, die Varianten sind nachgerechnet. Spalten: Zahl aller
Messungen, die beurteilte eingeschlossen. Echte Reihen haben Lerneffekte und Ausreisser; die Zahlen zeigen die Richtung, nicht
die Fehlerrate im Betrieb. Für die Umsetzung braucht es keine neue Quelle, nur das t-Quantil (`src/domain/studentT.ts`).

## Frage 1: Einzelne Messung — womit vergleichen?

Heute steckt die beurteilte Messung in der Streuung, an der sie gemessen wird. Ein Sprung hebt damit seine eigene Schwelle: Bei
vier Messungen wird +20 % seltener erkannt als +10 %. Kommen später zwei Messungen dazu, kippt das Urteil über dieselbe Messung
nach einem echten Sprung in 20–27 % der Fälle.

| Variante | Kennzahl (%) | 4 | 5 | 6 | 8 | 12 | 20 |
|---|---|---|---|---|---|---|---|
| **E0 heute** | Fehlalarm (Soll 5) | 3,8 | 1,4 | 1,3 | 2,3 | 3,6 | 4,3 |
| | +10 % erkannt | 11,4 | 12,0 | 24,0 | 42,2 | 52,5 | 58,2 |
| | +20 % erkannt | 9,5 | 27,9 | 74,3 | 92,2 | 97,0 | 98,6 |
| **E1** beurteilte Messung heraus, Faktor 1,96 bleibt | Fehlalarm | **24,5** | **14,7** | **11,4** | 8,8 | 7,3 | 6,2 |
| | +10 % erkannt | 64,4 | 62,2 | 62,1 | 63,0 | 63,2 | 63,6 |
| **E2** beurteilte Messung heraus, t statt 1,96 | Fehlalarm | 3,9 | 3,5 | 3,3 | 3,7 | 4,3 | 4,7 |
| | +10 % erkannt | 12,2 | 23,0 | 33,0 | 44,9 | 53,2 | 58,4 |
| | +20 % erkannt | 23,9 | 58,8 | 79,7 | 92,4 | 96,9 | 98,7 |
| **E3** gegen die vorige, Streuung der früheren Werte, t | Fehlalarm | 3,6 | 3,4 | 3,2 | 3,4 | 3,9 | 4,2 |
| | +10 % erkannt | 28,1 | 38,4 | 45,5 | 53,0 | 58,8 | 61,7 |
| | +10 % erkannt nach stetigem Anstieg | 23,0 | 24,2 | 21,3 | 12,6 | **1,4** | **0,0** |
| **E4** gegen das Mittel der früheren, t·SD·√(1+1/m) | Fehlalarm | 5,1 | 5,0 | 5,1 | 5,0 | 5,1 | 5,3 |
| | +10 % erkannt | 36,8 | 53,0 | 63,0 | 73,7 | 82,2 | 86,8 |
| | +20 % erkannt | 81,5 | 96,6 | 99,2 | 99,9 | 100 | 100 |
| | +10 % erkannt nach stetigem Anstieg | 35,2 | 50,6 | 61,1 | 71,9 | 79,6 | 80,0 |

**Empfehlung: E4**, mit mindestens vier *früheren* Messungen, also einem Urteil ab der fünften. E4 hält 5 % genau ein, erkennt am
meisten und kippt frühere Urteile nicht. Preis: Die Aussage ändert sich von «gegenüber der letzten Messung» zu «gegenüber deinem
bisherigen Durchschnitt» (Texte in 8 Sprachen), und bei genau vier Messungen steht «noch nicht bekannt». Soll der Vergleich mit der
letzten Messung bleiben, dann E2. Nicht empfohlen: E1 (zu viele Fehlalarme) und E3 (blind bei laufendem Fortschritt).

## Frage 2: Erste gegen letzte Messung und Trendwort

Betrifft Verlauf, Trainernachweis, Jahresrückblick, eigenen Vergleich (`judgeChange` mit erster und letzter Messung) und das
Trendwort (`testTrend`).

| Variante | Kennzahl (%) | 4 | 5 | 6 | 8 | 12 | 20 |
|---|---|---|---|---|---|---|---|
| **S0 heute**, erste gegen letzte | Fehlalarm (Soll 5) | **14,8** | **10,9** | 8,8 | 7,7 | 6,4 | 5,7 |
| | Anstieg +10 % erkannt | 63,0 | 64,0 | 64,4 | 65,2 | 66,5 | 66,8 |
| **S1** erste gegen letzte, t statt 1,96 | Fehlalarm | 3,7 | 3,3 | 3,1 | 3,4 | 3,8 | 4,2 |
| | Anstieg +10 % erkannt | 22,9 | 34,0 | 41,8 | 51,0 | 58,1 | 62,6 |
| | Anstieg +20 % erkannt | 60,7 | 83,0 | 90,7 | 95,8 | 98,2 | 99,2 |
| **S2** wie heute, aber erst ab 8 Messungen | Fehlalarm | – | – | – | 7,7 | 6,6 | 5,9 |
| **T0 heute**, Trendwort | Fehlalarm | **14,2** | 9,8 | 7,1 | 3,9 | 1,4 | 0,2 |
| | Anstieg +10 % erkannt | 59,8 | 60,7 | 61,7 | 63,8 | 67,1 | 71,7 |
| **S3** Steigung aller Messungen gegen ihren eigenen Fehler, t | Fehlalarm | 4,8 | 5,0 | 4,9 | 5,1 | 4,9 | 4,8 |
| | Anstieg +10 % erkannt | 29,7 | 43,5 | 56,2 | 73,3 | 90,5 | 98,9 |

**Empfehlung: S1** überall, wo die App «von … auf …» zeigt, und **S3** für das Trendwort. Preis: Bei vier bis sechs Messungen sagt
die App seltener «besser»; bereits gezeigte Verbesserungen können zu «im Bereich deiner Streuung» werden, auch im Trainernachweis.

## Frage 3: Untergrenze der Schwelle

Bei ganzzahligen Tests (Wiederholungen, Runden) ist die geschätzte Streuung oft null oder fast null; dann zählt eine einzige
Wiederholung als Veränderung. Beispiel 10 Wiederholungen, Streuung 0,6, keine echte Veränderung, Fehlalarm in %:

| Variante | 4 | 5 | 6 | 8 | 12 | 20 |
|---|---|---|---|---|---|---|
| E0 heute / mit Untergrenze | 0,2 / 0,1 | 5,3 / 0,3 | 3,1 / 0,2 | 3,2 / 1,7 | 4,0 / 3,5 | 4,9 / 4,7 |
| E4 / mit Untergrenze | 10,1 / 0,6 | 5,7 / 0,6 | 3,8 / 0,7 | 8,4 / 2,7 | 4,5 / 1,7 | 4,4 / 1,7 |
| S0 heute / mit Untergrenze | 5,0 / 5,1 | **19,3** / 4,8 | **13,6** / 4,9 | 8,1 / 5,0 | 6,1 / 5,4 | 5,9 / 6,0 |

Untergrenze heisst: Die Änderung muss grösser sein als ein Zähl- oder Ableseschritt.

**Empfehlung: ja**, zusammen mit Frage 1 und 2. Vorher ist je Test festzulegen, was ein Schritt ist: `step` im Testkatalog ist ein
Eingaberaster (z. B. 2,5 kg), keine geprüfte Ablesegenauigkeit. Die Untergrenze gilt dann auch für das Band der Formvorhersage und
für `effectReport` (`cockpit.ts`).

## Bereits behoben (Rechenfehler, Niveau unverändert 95 %)

1. **Band der Formvorhersage** (`formProjection.ts`): Es fehlten die Unsicherheit der Geraden und das t-Quantil. Jetzt steht dort
   das Vorhersageintervall der Regression. «Ziel in Reichweite/ausser Reichweite» wird seltener, das Band bei wenigen Messungen
   deutlich breiter. Der Prüfbogen U2 und B11 führen den Punkt noch als offen: **Die fachliche Freigabe steht aus**, der Commit
   ist einzeln zurücknehmbar.

   | Messungen | Stichtag nach × Zeitspanne | Abdeckung vorher → jetzt (Soll 95) | Urteil, obwohl wahrer Wert = Ziel | Breite des Bandes (% vom Wert) |
   |---|---|---|---|---|
   | 4 | 0,25 | 74,1 → 95,2 | 17,4 → 2,7 | 13 → 35 |
   | 4 | 1 | 59,0 → 95,1 | 37,2 → 4,0 | 13 → 53 |
   | 4 | 2 | 44,3 → 95,0 | 54,3 → 4,7 | 13 → 81 |
   | 6 | 1 | 66,2 → 94,8 | 28,7 → 3,7 | 13 → 33 |
   | 10 | 1 | 76,1 → 94,9 | 16,6 → 2,2 | 14 → 24 |

2. **Hinweis «Leistungsrückgang»** (`insightEngine.ts`): Bei gerader Zahl früherer Messungen galt der obere mittlere Wert als
   Median. Tests mit «höher ist besser» wurden dadurch doppelt so oft fälschlich gemeldet wie solche mit «niedriger ist besser»
   (2,1 gegen 1,0 % bei vier früheren Messungen); jetzt sind es beide Male 1,5 %. Die Schwelle ist unverändert.
3. **Beschreibung des typischen Fehlers** (`change.ts`, `formulaRegistry.ts`): «eher zu gross, also vorsichtig» stimmt nicht
   allgemein. Ein Sprung vergrössert ihn (im Mittel 1,2- bis 1,7-fach), ein gleichmässiger Anstieg nicht (1,0-fach).

## Gesehen und nicht geändert

- Die Änderung wird vor dem Vergleich auf 0,1 % gerundet. Das kippt 0,1–0,7 % der Urteile. Dafür passt das Urteil zur gezeigten
  Zahl; `tests/r11-langzeit.spec.ts` prüft genau diese Rechnung. Mit Frage 1 und 2 gemeinsam ändern.
- Prozent ist nicht symmetrisch (5 → 6 sind +20 %, 6 → 5 sind −16,7 %), und nach einer Null ist die Folgedifferenz nicht bestimmt.
  Eine andere Skala oder absolute Schwellen verschieben Urteile und gehören zur selben Entscheidung.
