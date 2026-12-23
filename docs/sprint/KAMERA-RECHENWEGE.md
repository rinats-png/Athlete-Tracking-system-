# Rechenwege der Kamera (`src/lib/camera`)

Stand 23.12.2026, geprüft an `cloud/b-formeltexte` mit erzeugten Daten und von Hand gerechneten Sollwerten. Behoben danach auf `cloud/b-kamerarechnen-2`: K-1, K-2, K-3 und K-5; K-4 war mit `cloud/b-formelrest` schon behoben. Die Gegenprüfung steht aus. **Nicht abgenommen**: Ohne echte Aufnahmen und Geräte zeigt das nur, dass die Formeln tun, was sie beschreiben, nicht wie gut die Erkennung misst.

## Befunde

**K-1, Takt der Erkennung (leicht; `adaptive.ts`, `createRateGate`; wirkt im Zähler).** Beschrieben sind höchstens 30 und nie unter 15 Erkennungen je Sekunde. Beides gilt nur bei Kameras mit 30 oder 60 Bildern je Sekunde.

| Kamera, Bilder/s | 24 | 25 | 28 | 30 | 35 | 40 | 44 | 50 | 60 |
|---|---|---|---|---|---|---|---|---|---|
| schnelles Gerät (10 ms) | 24 | 25 | 28 | 30 | **35** | **40** | **44** | 25 | 30 |
| sehr langsames Gerät (200 ms) | **12** | **12,5** | **14** | 15 | 17,5 | **13,3** | **14,7** | 16,7 | 15 |

Ursache ist der Spielraum von einem halben Bildabstand. Folge für die Zählung: vermutlich keine, die Lücke von 83 ms liegt unter den 240 ms, die der Zähler überbrückt. Die Zahlen für das langsame Gerät nehmen an, dass die Kamera weiter gleichmässig Bilder liefert. Behoben: Im Mittel sind es höchstens 30 je Sekunde. Fiele die Rate durch Auslassen unter 15, wird nicht ausgelassen (44 Bilder/s: 14,7, auf ein Zehntel Bildabstand genau). Folge: Ein langsames Gerät erkennt bei 24 Bildern/s jetzt jedes Bild und wird dabei mehr belastet; das gehört am Telefon bei wenig Licht nachgemessen.

**K-2, lange Verluste ohne Verlust (leicht; `telemetry.ts`; nur Prüfmodus).** Fehlt die Person schon beim Start des Zählens, zählt das als langer Verlust, aber nicht als Verlust. In einer Folge mit einer Startlücke, einer kurzen und zwei langen Lücken stehen 3 Verluste, davon 3 lang; richtig sind 2 von 3 (oder 3 von 4). Mit nur einer Startlücke stünde «0, davon 1 lang». Die verlorene Zeit stimmt (2,0 s).

**K-3, 720er-Auflösung ohne Nachweis (leicht; `adaptive.ts`, `chooseConfig`; nur nach einem Leistungstest).** Kann die Kamera 1280 × 720 nicht, misst der fünfte Durchgang noch einmal mit 640 × 480. Ist er zufällig 20 % ruhiger, wählt der Test trotzdem «720, deutlich besser». Breite und Höhe werden gemessen, aber nicht verglichen. Beispiel: beide 640 × 480, Unruhe 0,010 und 0,007 ergibt 720. Vorschlag: 720 nur wählen, wenn das Bild tatsächlich grösser war.

**K-4, Median der Unruhe (sehr leicht; `adaptive.ts`, `torsoJitter`).** Bei gerader Zahl von Schritten gilt der grössere der beiden mittleren Werte: 1, 2, 3, 10, 11, 12 ergibt 10 statt 6,5. Bei rund 75 Bildern je Durchgang kaum spürbar. Derselbe Fehler war M-D75.

**K-5, Verzögerung ausserhalb des Suchbereichs (sehr leicht; `lag.ts`; nur in Prüffällen benutzt).** Gesucht wird zwischen −100 und 200 ms. Bei 250 ms steht für den Absprung −99,5 ms und für die Landung 200 ms, ohne Kennzeichen. Erkennbar ist es nur an Verstärkung 0 und Rest 0,19. Vorschlag: am Rand des Bereichs keinen Wert ausgeben.

## Ohne Abweichung

| Datei | Geprüft | Ergebnis |
|---|---|---|
| `noise.ts` | Rauschen aus Differenzen, mit langsamem Schwanken | 0,00302 und 0,00304 bei Soll 0,003 |
| `noise.ts` | Verhältnis bei halb so viel Rauschen und bei vier Glättungen | 0,502 (Soll 0,5); 0,731 / 0,507 / 0,408 / 0,230 (Soll 0,730 / 0,507 / 0,408 / 0,230) |
| `lag.ts` | 0, 30, 80 und 150 ms bei fünf Aufnahmeraten, Verstärkung 0,8 bis 1,3 | auf 0,5 ms genau, Verstärkung auf 0,001; mit Rauschen bis 2,5 ms daneben |
| `lag.ts` | Steighöhe bei 0,5 s Flug | 30,6 cm, wie g·T²/8 |
| `telemetry.ts` | Dauer, Bildraten, ausgelassene Bilder, verlorene Zeit, Quantile | gleich der Handrechnung |
| `energy.ts` | Zeitfenster samt kurzem Rest, Zustandswechsel | richtig; ein Rest unter 0,5 s hat keine Bildrate |
| `quality.ts` | Schieflage −12 bis 30° im Hoch- und Querformat, Neigung 10 und −20° | genau; 50° gilt als Haltung |
| `quality.ts` | Helligkeit, Gegenlicht, Abstand, Kamerahöhe | richtig: nah, fern, zu hoch, zu tief |
| `adaptive.ts` | Echtzeitgrenze, GPU oder CPU | 28 ms ja, 29 ms nein bei 30 Bildern/s; die schnellere gewinnt |
| `deviceCheck.ts` | Fehlzählung, Summen | gelesen, richtig |

`benchmark.ts` ist nur gelesen, weil es eine laufende Kamera braucht. `device.ts`, `settings.ts` und `deviceCheckStore.ts` rechnen keine Messwerte und wurden nicht geprüft. Die Schwellen in `QUALITY_LIMITS` und `RATE_DEFAULTS` haben keine Quelle; so steht es auch in den Dateien.
