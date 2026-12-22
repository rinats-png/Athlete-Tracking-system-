# Wann sagt die App «besser» oder «schlechter»? — entschieden und umgesetzt

Stand 22.12.2026. Entschieden mit [entscheidungen/LEISTUNGSBEWERTUNG.md](../entscheidungen/LEISTUNGSBEWERTUNG.md), umgesetzt auf
`cloud/p1-bewertung`. Teil A beschreibt die geltende Regel mit ihren Zahlen, Teil B die Vorarbeit (frühere Regel, geprüfte
Varianten). Betrifft E5 und U1/U1b in `docs/r11/sportwissenschaft.md`, B11 in `docs/r11/offene-entscheidungen.md` und die Befunde
1–4 in `docs/forschung/dossiers/B06-messfehler.md`.

# Teil A: Die geltende Regel

**Entwicklung ist ab der zweiten Messung sichtbar, ein Urteil braucht einen Grund.** Vier Aussagen bleiben getrennt
(`src/domain/performanceAssessment.ts`): gemessener Unterschied, vorläufige Richtung, belegte Änderung, Vergleich mit anderen.

| Vergleichbare Messungen | Was zu sehen ist |
|---|---|
| 1 | Ausgangswert, Fremdvergleich (falls belegt), Erklärung, Vorschlag zur Wiederholung |
| 2 | Unterschied zur letzten Messung in der Einheit, Prozent wo sinnvoll, Bestleistung; Einordnung «Noch offen» |
| 3–4 | dazu Kurve, vorläufige Richtung, Hinweis auf wenige Messungen |
| ab 5 | dazu Vergleich mit dem Mittel der vier Messungen davor und ein Urteil gegen die eigene Streuung |

**Urteil** (`src/domain/change.ts`): |x − B| > max(t(0,975; df) · s · √(1 + 1/k), ein Ableseschritt).

- B ist das Mittel der k früheren Messungen (k = 4, bei «letzte Messung» und «Ausgangswert» k = 1). Der beurteilte Wert steckt
  weder in B noch in s.
- s stammt aus den Unterschieden aufeinanderfolgender früherer Messungen, s² = Σd² / (2(m − 1)), df = 2(m − 1)² / (3m − 4), ein Wert
  je Tag. Ein früherer Sprung bläht s so weniger auf als eine gewöhnliche Standardabweichung.
- Ohne vier frühere Messungen an verschiedenen Tagen gibt es kein Urteil. Ausnahme: ein Literaturwert für genau dieses Verfahren und
  diese Gruppe (`src/data/measurementError.ts`), dann 1,96 · √2 · TE, in der Oberfläche als Literaturwert mit Quelle und kleiner
  Gruppe gekennzeichnet. Der Faktor 1,96 · √2 ist eine Festlegung der App.
- Kein Urteil bei Gerätewechsel (stark geräteabhängige Tests), bei Messungen vom selben Tag und bei Streuung null.
- Anderes Protokoll, anderes Verfahren oder andere Last beginnt eine neue Reihe. Eine Pause, die länger ist als die Geltungsdauer
  des Tests, und andere Bedingungen (Ort, Gerät, Tageszeit, Trainingsstand, Temperatur) stehen als Hinweis daneben; sie ändern die
  Rechnung nicht.
- Prozent nur auf Verhältnisskalen, nie von null aus und nie über einen Vorzeichenwechsel.

Dieselbe Funktion urteilt überall: Ergebnis, Verlauf, Analyse, Trainernachweis, Jahresrückblick, Berichte, Hinweise, Einheiten.
«Erste gegen letzte Messung» ist dieselbe Rechnung mit k = 1. Das Trendwort prüft die Steigung aller Messungen gegen ihren eigenen
Fehler, t(n − 2).

## Zahlen zur geltenden Regel

`scripts/aenderungsregelSim.ts`, 40 000 Läufe je Zelle, Tagesstreuung 3 %, unabhängig und normalverteilt, fester Startwert. Zeilen
«App» laufen mit dem Code der App. Spalten: Zahl aller Messungen, die beurteilte eingeschlossen.

| Regel | Kennzahl (%) | 5 | 6 | 8 | 12 | 20 |
|---|---|---|---|---|---|---|
| **Mittel der vier davor** | Fehlalarm (Soll höchstens 5) | 3,6 | 4,0 | 4,4 | 4,7 | 4,8 |
| | Sprung +10 % erkannt | 41,3 | 51,5 | 63,0 | 72,4 | 78,5 |
| | Sprung +20 % erkannt | 88,6 | 96,1 | 99,2 | 99,9 | 100 |
| | +2 % je Messung, letzte ohne Fortschritt: «besser» | 4,0 | 4,8 | 6,0 | 7,6 | 8,5 |
| **Gegen die letzte Messung** | Fehlalarm | 2,6 | 3,1 | 3,4 | 4,1 | 4,5 |
| | Sprung +10 % erkannt | 29,3 | 36,9 | 45,2 | 53,6 | 58,9 |
| **Erste gegen letzte** | Fehlalarm | 2,4 | 3,1 | 3,4 | 4,2 | 4,4 |
| | stetiger Anstieg +10 % / +20 % erkannt | 11,4 / 21,5 | 24,3 / 64,6 | 39,9 / 90,2 | 51,9 / 97,2 | 57,8 / 98,8 |
| **Trendwort** (Steigung) | Fehlalarm | 5,0 | 4,8 | 5,0 | 5,0 | 5,0 |
| | stetiger Anstieg +10 % / +20 % erkannt | 44,1 / 92,1 | 56,2 / 98,2 | 73,1 / 99,9 | 90,4 / 100 | 99,0 / 100 |

- **Streuung aus allen früheren statt nur aus den vieren:** Mit der Standardabweichung der vier allein bleibt die Erkennung bei 53 %
  stehen, auch nach zwanzig Messungen. Mit allen früheren steigt sie auf 78 %. Preis: bei genau fünf Messungen 41 statt 53 %.
- **Wer stetig besser wird**, steht seit vier Messungen über dem eigenen Mittel. «Besser als das Mittel der vier davor» stimmt dann,
  auch wenn die letzte Messung allein nichts Neues bringt (4–9 %).
- **Erste gegen letzte** ist bei fünf und sechs Messungen vorsichtiger als Variante S1 (34 und 42 % bei +10 %), weil die letzte Messung
  nicht in die eigene Schwelle eingeht. Einen stetigen Anstieg findet das Trendwort früher.
- **Ein Urteil bleibt:** Die Schwelle stammt nur aus der Zeit davor. Spätere Messungen ändern es nicht mehr (früher kippten nach einem
  echten Sprung 21–27 %).
- **Zähltest** (10 Wdh., Streuung 0,6, ganze Zahlen): Fehlalarm mit Ableseschritt 0,4–4,6 %, höchstens das Soll.

## Mittel oder Median?

Je Regel auf 5 % Fehlalarm geeicht, vier Vergleichswerte, darunter ein Ausreisser von +15 oder +50 %:

| Regel | Faktor | +10 % erkannt: sauber / +15 / +50 | +20 % erkannt: sauber / +15 / +50 |
|---|---|---|---|
| **Mittel, Standardabweichung** | 3,56 | 53,1 / 0,1 / 0,0 | 96,5 / 4,3 / 0,0 |
| Median, Standardabweichung | 3,59 | 52,4 / 0,1 / 0,0 | 96,1 / 6,6 / 0,0 |
| Median, mittlere absolute Abweichung (MAD) | 9,70 | 34,7 / 12,2 / 12,2 | 75,5 / 37,8 / 37,5 |

Fehlalarme erzeugt ein Ausreisser bei keiner Regel (höchstens 0,7 %). Der Abstand zum wahren Wert: sauber 1,19 (Mittel) gegen 1,30
(Median), mit Ausreisser +15 % 3,75 gegen 1,82, mit +50 % 12,5 gegen 1,8.

**Entschieden: Das Mittel bleibt der Vergleichswert, der Median steht als Hinweis daneben**, sobald unter den vieren ein Wert auffällt
(Dixon-Test für vier Werte, Q > 0,829). Grund: Ohne Ausreisser verliert die robuste Regel ein Drittel der Erkennung, und der Median
allein hilft nicht, weil die Streuung den Ausreisser weiter enthält. Mit Ausreisser schweigt die Mittelregel eher, als falsch zu
urteilen; der Hinweis nennt Wert, Datum, Mittel und Median. Der Dixon-Test findet +50 % in 92 %, +15 % nur in 22 % der Fälle.

## Vorläufige Richtung bei drei und vier Messungen

Genannt wird sie nur, wenn die Gerade in dieselbe Richtung zeigt, egal welche Messung man weglässt.

| | keine Veränderung: «eher besser» / «eher schlechter» | Anstieg +10 % | Anstieg +20 % |
|---|---|---|---|
| 3 Messungen | 16,5 / 16,9 | 76,6 / 0,1 | 98,2 / 0,0 |
| 4 Messungen | 21,4 / 21,2 | 88,8 / 0,1 | 99,8 / 0,0 |

Ohne echte Veränderung nennt sie also in gut einem Drittel der Fälle eine Richtung. Deshalb heisst sie überall «vorläufig», trägt keine
Farbe und zählt nie als Beleg.

## Literaturwerte für den Messfehler

Sie gelten nur am einzelnen Ergebnis, wo Quelle und Gruppe danebenstehen, nicht in Listen, Nachweisen und Berichten.

| Test | Wert | Verwendet? |
|---|---|---|
| `burpee_test_3min` | TE 2,80 Wdh. (Tai 2022) | ja, nur für die Gruppe der Studie |
| `ift_30_15` | TE 0,35 km/h, nur V_IFT (Cheng 2025) | ja, nur Männer aus dem Fussball in der Altersspanne |
| `countermovement_jump` | MDC95 2,79 cm (Kraftmessplatte, n = 11) | nein: Die Studie mittelt die Versuche, die App nimmt den besten |
| `swim_400m` | – | nein: Die Bahnlänge wird nicht erfasst |
| MAS, RSI, 1RM, FTP | – | nein: nach der Zweitlesung nicht als Grenze geeignet |

Quelle: `docs/forschung/zweitlesung/reliabilitaet.md`. **Fachliche Freigabe durch einen Menschen steht aus.** Mit eigener Streuung (ab
vier früheren Messungen) gilt diese, nicht der Literaturwert.

# Teil B: Vorarbeit

**Kurz:** Alle vier Befunde sind in einer eigenen Simulation bestätigt. Das Band der Formvorhersage war ein Rechenfehler und ist
behoben. Zur Regel «besser/schlechter» standen hier drei Fragen mit Empfehlung; Teil A beantwortet sie. «Heute» meint in Teil B die
Regel bis 22.12.2026. Das Vertrauensniveau (95 %) bleibt in allen Varianten gleich.

## Woher die Zahlen kommen

`scripts/aenderungsregelSim.ts`, 40 000 Läufe je Zelle (Formvorhersage 20 000), Tagesstreuung 3 %, unabhängig und
normalverteilt, fester Startwert. «Heute» ist die Regel bis 22.12.2026, die Varianten sind nachgerechnet. Spalten: Zahl aller
Messungen, die beurteilte eingeschlossen. Echte Reihen haben Lerneffekte und Ausreisser; die Zahlen zeigen die Richtung, nicht
die Fehlerrate im Betrieb. Für die Umsetzung braucht es keine neue Quelle, nur das t-Quantil (`src/domain/studentT.ts`).

## Frage 1: Einzelne Messung — womit vergleichen? (ersetzt durch die Entscheidung des Nutzers)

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

## Frage 2: Erste gegen letzte Messung und Trendwort (umgesetzt: gleiche Rechnung wie der Einzelvergleich, Trendwort S3)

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

## Frage 3: Untergrenze der Schwelle (umgesetzt mit dem Eingabeschritt)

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

**Umgesetzt:** Als Schritt gilt der Eingabeschritt des Testkatalogs, bei ganzen Zahlen 1. Er ist grob, wo er das Raster der Hantel ist
(2,5 kg), aber dort lässt sich auch nicht feiner messen. Eine geprüfte Ablesegenauigkeit je Test fehlt weiter. Das Band der
Formvorhersage und `effectReport` haben keine Untergrenze; `effectReport` nimmt Streuung und Schwelle jetzt aus `change.ts`.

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

## Seither erledigt

- Verglichen wird in der Einheit der Messung und ungerundet; gerundet wird nur die Anzeige. Damit fällt auch die Asymmetrie der
  Prozentzahl (5 → 6 sind +20 %, 6 → 5 sind −16,7 %) aus dem Urteil, und eine Messung von null aus lässt sich beurteilen.
