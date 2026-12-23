# Gegenprüfung R1: gespeicherte unmögliche Werte

Geprüft: nur `0732387e` gegen `dd3a943a`. Kein Produktcode geändert. Nichts ist abgenommen.

**Commit: nein, noch nicht.** Rechnung und Bestand stimmen; im Verlauf verschwinden Ergebnisse aber ohne Hinweis (B1).
**Zweig `cloud/s-korrektur-3`: nein.** Dazu kommen M2 und M3 aus `908a0317` sowie die offenen Teile von Sprungprofil und Koppeltest.

## 1. Grenzen

| Regel | Grenze | Herkunft | Ergebnis |
|---|---|---|---|
| CSS | 400-m-Zeit mindestens das Doppelte der 200-m-Zeit | aus dem Modell (D′ nicht negativ) | richtig |
| CSS | CSS mindestens 70 % des 400-m-Tempos | KYDON, am Schirm so benannt | richtig bis auf den exakten Grenzwert |
| Critical Speed | D′ nicht negativ; mindestens 70 % des Tempos im längsten Lauf | Modell; KYDON, am Schirm so benannt | richtig |
| Koppeltest | Lauf nicht schneller als 2:00 min/km | KYDON; am Schirm steht nur «keine mögliche Laufzeit» | richtig, nicht als eigene Grenze benannt |
| Sprungprofil | Höhe sinkt mit der Last | aus dem Modell | richtig |
| 0/0 | kein Seitenunterschied | mathematisch unbestimmt | richtig |
| Cooper | Strecke über 504,9 m | Nullstelle der Geraden | richtig; 505 m ergibt weiter 0,002 ml/kg/min |

Eigene Nachrechnung mit 30 000 Durchgängen, die Hälfte davon bei CSS und Koppeltest dicht an der Grenze: kein unmöglicher Wert blieb stehen. Fälschlich entfernt wurden 12 von 15 649 gültigen CSS-Werten, alle bei t400 = 3,5 · t200 (Rundung im Rechner). Koppeltest, Critical Speed und Cooper: keine falsche Sperre.

Zusätzlich 69 600 Zufallsergebnisse mit der Rechnung von `main` und 92 400 mit der von `1efaecc9` über den Katalog: entfernt wurden nur Werte der genannten Regeln, geändert wurde keiner.

## 2. Bestand

Im Browser geprüft, nachdem die App den Bestand einmal selbst geschrieben hatte:

- nach dreimaligem Lesen von fünf Seiten, nach dem JSON-Export und in der Exportdatei: Byte für Byte gleich,
- nach dem Speichern eines anderen Ergebnisses: die drei übrigen je Byte für Byte gleich,
- zwei gelöschte Ergebnisse aus der Sicherung zurückgespielt: Byte für Byte gleich,
- keine Sichtfelder (`formerly`, `asStored`) in der Exportdatei,
- eingefrorene Eingaben werden nicht verändert; zweimaliges Ableiten ergibt dasselbe.

Wer das alte Ergebnis selbst über «Wert korrigieren» speichert, ersetzt die alte Zahl endgültig, auch ohne Änderung. Der Hinweis auf die frühere Regel ist danach weg.

## 3. Anzeigen

| Stelle | Ergebnis |
|---|---|
| Ergebnis | Grund sichtbar bei CSS, Critical Speed, Sprungprofil, Koppeltest. Bei Cooper und 0/0 nur «nach einer früheren Regel gerechnet», ohne zu sagen, welche Zahl entfallen ist |
| Verlauf, «Meine Werte» | **nein:** fehlt ohne Hinweis (B1) |
| Bestwert, Veränderung | rechnen ohne die entfallenen Werte |
| Bericht | Zeile bleibt mit «—» und «Unvollständig», ohne Grund |
| CSV | Zeile bleibt, Wert leer, `incomplete`; weder Grund noch alte Zahl noch Eingaben |
| Trainervergleich | nimmt den besten noch gültigen Wert, ohne Hinweis |
| Analyse, Jahresrückblick, Gruppenbericht, Heatmap, Nachweis | geöffnet; keine entfallene Zahl gefunden |
| Teilen | nur im Code gelesen: nutzt dieselbe Sicht |

## Befunde

- **B1 · mittel.** `/verlauf/werte` meldet 11 Messungen, listet unter «Alle Ergebnisse» aber 8. Die drei anderen stehen nur unter «Einzelne Ergebnisse löschen», ohne Wert und Grund. `ExcludedNote` überspringt Ergebnisse ohne Wert; der CSS-Verlauf sagt deshalb «3 vergleichbare Messungen» und nennt die vierte nicht.
- **B2 · mittel.** Fehlt eine Pflichteingabe, bleibt die alte Zahl stehen und zählt. CSS 70 s/100 m ohne 200-m-Zeit: Bestleistung, «+28,6 %», «Belastbar», kein Hinweis. Nicht anfassen ist vertretbar; als «nicht nachprüfbar» kennzeichnen und aus Bestwert und Vergleich nehmen.
- **B3 · klein.** Sprungprofil ohne gespeichertes Körpergewicht: Ein gültiger Wert (25,7 W/kg) entfällt mit dem falschen Grund «frühere Regel». Das widerspricht dem Kommentar «Ohne die nötigen Eingaben wird nichts angefasst». Ob solche Bestände vorkommen, ist offen.
- **B4 · klein.** Cooper und 0/0: «Belastbar — Nach einer früheren Regel gerechnet …» nennt die entfallene Kennzahl nicht.
- **B5 · klein.** CSS genau bei 3,5-facher Zeit durch Rundung gesperrt.
- **B6 · offen, nicht Teil von R1.** Alte Ermüdungswerte von 100 % aus unmöglichen Eingaben (erste Hälfte grösser als die Summe) bleiben bei `punch_test_60s`, `kick_test_60s`, `uchi_komi_fitness_test`, `jjapt` und `punch_test_180s` stehen.

## 4. Sprungprofil und Koppeltest aus dem Formelabgleich

- **Sprungprofil: nicht gelöst.** 40 kg/34 cm wird bei 75 kg Körpermasse neu zu 241,5 W/kg gerechnet und gilt als «valid».
- **Koppeltest: nur das Tempo.** Die unmögliche Gesamtzeit 25:00 bleibt Bestleistung, mit «+44,4 %» gegenüber 45:00.

## 5. M2 und M3

`908a0317` ist im Zweig enthalten. M2 und M3 gelten damit weiter; nicht neu geprüft.

## Prüfläufe

Typprüfung und `checkLocale` (sieben Sprachen) ohne Fehler. 176 Prüffälle grün: gespeicherte-werte, abnahme-messalter, durability, formelabgleich, gruppen-pflichtangaben, mathematik-b, abnahme-csv, register-nachpruefung. Die ganze Sammlung lief nicht. Der neue Prüffall deckt Critical Speed, Sprungprofil und Cooper nicht ab.
