# Reale Verwechslungsmatrix – Datensatz A Multi-View (R13-M, R13.10)

Stand 20.12.2026 · Paket R13-M · **Stufe 4 (reale Aufnahmen), keine unabhängige Referenz.**

**Kennzeichnung der Testgruppe A: vorzeitig ausgewertet – keine unabhängige Endbewertung.** Die Testgruppe darf nicht
mehr als unangetastete unabhängige Testgruppe bezeichnet werden. Ihre Ergebnisse dienen Entwicklung und Regression.
Alle Ausgaben aus der Testgruppe tragen diese Kennzeichnung (Matrix-JSON, Dashboard, Bericht). Die Übersicht je Übung
und der Reifegrad stehen in Abschnitt 10.
Daten: `docs/r13/verwechslungsmatrix-real.json` (aggregiert, nur Personenzahlen). Rohwerte je Video nur lokal unter
`/home/user/kydon-daten/_ergebnisse/r13m/`. Befehl: `npm run motion:compare` (Code `tools/motion-validation/matrix-real/`).

**Was hier gemessen ist:** welche KYDON-Kamera-Regel bei welcher *tatsächlich ausgeführten* Übung Wiederholungen zählt –
mit dem echten App-Code (Benchmark-Laufzeit, `docs/r13/datenpipeline.md`), jede der 24 Regeln über jedes Video.
**Was nicht:** ob die *Anzahl* stimmt. Der Datensatz hat keine Wiederholungsmarken; es gibt deshalb je Paar
(Video × Regel) nur «zählt / zählt nicht» und die gezählte Anzahl. Referenzzahlen wurden nicht erfunden.

## 1 Datensatz, Zuordnung, Ausschluss

Multi-View Fitness (Mendeley 10.17632/kgbb3yn47p.3, CC BY 4.0): 26 Personen, 7 Übungen, je «good»/«bad», drei
Ansichten (frontal, seitlich, diagonal), Smartphone im Studio, 15 fps, Hochformat überwiegend 810 × 1440. Die
Übungen sind im Originaleintrag benannt (nicht aus Bildern abgeleitet; kein Agent hat Bilder angesehen):

| Datensatz | Übung laut Eintrag | KYDON-Regel (eigen) | verwandt (Fehlzählung naheliegend) |
|---|---|---|---|
| abs | Seitbeuge mit Kurzhantel stehend | **keine → Negativkontrolle** | – |
| back | vorgebeugtes Kurzhantelrudern | `bent_over_row` | `seated_cable_row`, `hip_hinge` |
| bicep_curl | Bizepscurl wechselseitig | `biceps_curl` | – |
| push_up | Liegestütz | `push_up` | `bench_press`, `dip` |
| shoulder | Schulterdrücken Kurzhanteln stehend | `shoulder_press` | `lat_pulldown`, `pull_up`, `thruster`, `kettlebell_clean_press`, `clean_and_jerk` |
| squat | Kniebeuge ohne Last | `back_squat`, `front_squat` | `thruster`, `squat_jump`, `lunge` |
| tricep | Trizepsstrecken über Kopf | **keine → Negativkontrolle** | `shoulder_press`, `biceps_curl` |

Die Bibliothek kennt keine Kniebeuge ohne Last; beide Kniebeuge-Regeln gelten als eigen. Alle übrigen Regeln sind
fremd; jede ihrer Zählungen ist falsch. Zuordnung: `matrix-real/zuordnung.mjs` (wird erst in der Auswertung
angelegt; die Erkennung sieht weder Übung noch Ansicht, `lib/auswahl.mjs` `seitenAuftrag`).

**Ausschluss widersprüchlicher Duplikate:** 33 Gruppen gleicher Dateien (gleicher SHA-256) liegen unter
verschiedenen Labels (R13-D). Alle Mitglieder sind ausgeschlossen: **67 Videos**, z. B. dieselbe Datei als
Schulterdrücken einer Person und Trizepsstrecken einer anderen. Beleg: `ausschluss.gruppenListe` im Manifest
`<KYDON_DATEN>/_manifeste/multiview.json` (lokal, mit Dateinamen); Prüffall `matrixReal.spec.ts`. Verbleiben
975 Videos. Ein Ordner/Dateiname-Widerspruch (`bicep` im Ordner `bicep_curl`) wird nach dem Dateinamen gelesen.

## 2 Personentrennung, Stichprobe, Rechenzeit

- **Trennung nach Personen**, fester Startwert `R13-M/A-multiview/2026-12-20` (`importers/multiview.mjs`): Ordnung
  nach SHA-256(Startwert + Person); 8 Personen Test (322 Videos, gesperrt), 5 Kalibrierung (170), 13 Entwicklung (483).
  Alle Ansichten einer Aufnahme gehören zur selben Person und Gruppe. Die Testpersonen sind in
  `sources/quellen.json` (`sperre`) und in `lib/auswahl.mjs` gesperrt; der Importer öffnet **kein** Video
  (Pfad, Größe, SHA-256 aus dem Inventar von R13-D; Fingerabdrücke und ffprobe-Werte werden nicht gelesen).
- **Stichprobe** (`matrix-real/stichprobe.mjs`, Startwert `R13-M/stichprobe/2026-12-20`): je Gruppe die ersten
  Personen derselben festen Ordnung; je Person × Übung **ein** Aufnahmeereignis (good/bad nach Startwert) mit allen
  vorhandenen Ansichten → je Person × Übung × Ansicht höchstens 1 Video. Geplant 6/2/3 Personen; nach den ersten
  16 Videos wegen der gemessenen Rechenzeit auf **4/1/3** verkleinert (nur Rechenzeit, kein Ergebnis; die Personen
  sind ein Anfang derselben Ordnung).
- **Rechenzeit:** bildgenaues Suchen kostete hier 305 s je Video (H.264, lange Bildgruppen, 810 × 1440), Abspielen
  mit Halt je Bild (wie `videoFrames.eachFrame` der App) 67 s bei 0 ausgelassenen Bildern. Verwendet:
  **`--dekodierung abspielen`**. In der Zeitprobe änderte das die Zählung einzelner fremder Regeln um ±1
  (z. B. `deadlift` 4 → 5) bei 484 statt 485 Bildern. Gesamt 153 Stichprobenvideos (Entwicklung 73, Kalibrierung 21, Test 59) (+ 4 Zeitproben/vor der Verkleinerung) ≈ 3 h reine Rechenzeit; jede Erkennung
  unter `flock /home/user/kydon-daten/_rechenlauf.lock` (Regel R13.20).
- **Zwischenspeicher je Video und Modell** (auch für R13.20-H):
  `/home/user/kydon-daten/_ergebnisse/r13m/posen/lite-CPU-480-abspielen/multiview/<sha256>.json`
  (`kydon.benchmark.video.v1`: Rohpunkte mit z und Weltpunkten je Bild, Zeitstempel, Helligkeit, Auswertung aller
  24 Regeln). Neu zählen ohne neue Erkennung: `npm run motion:benchmark -- --datensatz multiview --dekodierung
  abspielen --ausgabe /home/user/kydon-daten/_ergebnisse/r13m/posen/lite-CPU-480-abspielen`.
- **Verfahren eingefroren** vor dem Test (`matrix-real/eingefroren.json`, Hash über Zuordnung, Stichprobe,
  Auswertung, Konfiguration, Importer, Auswahl und den ganzen Auswertungscode `src/domain/**` u. a.). Die Testgruppe
  wird nur mit `--endtest` und unverändertem Hash erkannt und **genau einmal** ausgewertet (Marke
  `_ergebnisse/r13m/endtest-ausgewertet.json`). Keine Testdatei wurde vorher geöffnet, auch nicht von Hand.

| Gruppe | Personen | Videos | frontal / seitlich / diagonal | good / bad | Bilder |
|---|---:|---:|---|---|---:|
| Entwicklung | 4 | 73 | 24 / 23 / 26 | 44 / 29 | 30 704 |
| Kalibrierung | 1 | 21 | 7 / 7 / 7 | 12 / 9 | 10 085 |
| Test (einmal, am Ende) | 3 | 59 | 21 / 18 / 20 | 31 / 28 | 24 922 |

Die Kalibrierungsgruppe diente nur als Wiederholung der Entwicklungsbefunde an einer weiteren Person. **Es wurde
kein Parameter eingestellt** (src unverändert), auf keine Person und kein Video abgestimmt.

## 3 Matrix (Entwicklung + Kalibrierung, 94 Videos, 5 Personen, alle Ansichten)

Zelle = Videos, in denen die Regel ≥ 1 Wiederholung zählt (fett: eigene Regel). Spalten ohne jede Zählung
(`pull_up` nur 1×, `bench_press`, `sit_up`, `crunch`, `jumping_jack`, `hip_thrust`, `clean_and_jerk`) weggelassen
bzw. unten genannt.

| ausgeführt (Videos) | back_squat | front_squat | deadlift | hip_hinge | lunge | push_up | dip | lat_pulldown | bent_over_row | shoulder_press | biceps_curl | thruster | kettlebell_swing | squat_jump | butterfly |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| abs (14) | · | · | 2 | 5 | · | · | · | · | 1 | · | 4 | 1 | 5 | · | · |
| back (12) | · | · | 6 | 5 | · | 3 | · | · | **5** | · | · | · | 2 | · | · |
| bicep_curl (12) | 1 | · | · | 1 | 1 | · | · | · | 1 | · | **2** | 1 | 1 | 1 | 2 |
| push_up (12) | 1 | · | · | 1 | 1 | **4** | · | · | 6 | · | · | · | 1 | 1 | · |
| shoulder (15) | · | · | · | 1 | · | · | · | 10 | · | **8** | 2 | · | 1 | · | · |
| squat (15) | **5** | **5** | 2 | 4 | 5 | 1 | 2 | · | 2 | · | · | 4 | 4 | 5 | · |
| tricep (14) | · | · | · | · | 1 | 2 | · | 7 | 2 | 2 | · | · | · | · | · |

Außerdem: `pull_up` zählt 1 Trizeps-Video, `seated_cable_row` 1 Trizeps-Video,
`kettlebell_clean_press` 1 Liegestütz-Video.

**Kernzahlen (ohne Aufstellhilfe, wie nach «Ohne Haken zählen»):**

- Fremde Paare (ausgeführt × fremde Regel): **45 von 162 zählen mindestens einmal**; 24 in über 10 % der Videos,
  4 in mindestens 50 %. 114 Video-Regel-Paare mit Fehlzählung, davon 33 in einer Ansicht, die die Regel gar nicht
  bewertet.
- Häufigste Fehlzählungen: Schulterdrücken → `lat_pulldown` 10/15 Videos (119 Wdh.), Trizepsstrecken →
  `lat_pulldown` 7/14 (56), Liegestütz → `bent_over_row` 6/12 (48), Rudern → `deadlift` 6/12, Rudern → `hip_hinge`
  5/12, Seitbeuge → `hip_hinge` 5/14 und `kettlebell_swing` 5/14, Kniebeuge → `lunge` und `squat_jump` je 5/15.
- **Negativkontrollen** (Übungen ohne KYDON-Regel): Seitbeuge 6 von 14 Videos mit irgendeiner Zählung (6 Regeln,
  55 Wdh.), Trizepsstrecken 10 von 14 (7 Regeln, 97 Wdh.). Soll: 0.

**Je eigener Regel, Video-Ebene** (Trefferquote = eigene Videos mit Zählung; Präzision = eigene / alle Videos mit
Zählung dieser Regel; «Obergrenze Wdh.» = eigene / alle gezählten Wiederholungen – eine Obergrenze, weil auch eigene
Zählungen falsch sein können; Baseline «zählt immer» = Anteil eigener Videos):

| Regel | Ansicht | eigene Videos (unterstützt) | Trefferquote | Präzision | Obergrenze Wdh. | Baseline «immer» | Trefferquote alle Ansichten |
|---|---|---:|---:|---:|---:|---:|---:|
| back_squat | seitlich | 5 | 80 % | 80 % | 97 % | 17 % | 5/15 |
| front_squat | seitlich | 5 | 80 % | 100 % | 100 % | 17 % | 5/15 |
| push_up | seitlich | 4 | 100 % | 40 % | 58 % | 13 % | 4/12 |
| bent_over_row | seitlich | 4 | 100 % | 31 % | 42 % | 13 % | 5/12 |
| shoulder_press | frontal | 5 | 80 % | 67 % | 77 % | 16 % | 8/15 |
| biceps_curl | seitlich | 2 | 50 % | 17 % | 12 % | 7 % | 2/12 |

Anzahl der eigenen Regel je Video (unterstützte Ansicht, ohne Referenz nur Verteilung): Rudern Median 13,5 (10–15),
Liegestütz 10,5 (7–18), Schulterdrücken 12 (0–15), Kniebeuge `back_squat` 6 (0–12), `front_squat` 1 (0–11),
Bizepscurl 1 (0–2). Dass `front_squat` bei derselben Kniebeuge meist nur 1 zählt, `back_squat` 6–12, ist ohne
Referenz kein Fehlerbeweis, zeigt aber, dass beide Regeln dieselbe Ausführung sehr verschieden bewerten.

**Mit Aufstellhilfe** (nur Wiederholungen nach der Freigabe: Körper, Ansicht, Licht, 1,5 s ruhig): Fehlzählungen
fallen von 114 auf 20 Video-Regel-Paare (14 fremde Paare), aber auch die eigenen Regeln zählen fast nie (z. B.
`back_squat` 1/15, `push_up` 1/12, `biceps_curl` 0/12). Ursache: die Videos beginnen meist schon in Bewegung, die
Freigabe kommt spät oder nie. Das ist ein Merkmal der Aufnahmen, kein Beleg für die Aufstellhilfe.

## 4 Fehler getrennt nach Art

| Fehlerart | Befund (Entwicklung + Kalibrierung) |
|---|---|
| Posenerkennung | 3,4 % der 40 789 Bilder ohne Person; 1 Video über 50 % ohne Person. Kein Übersehen der eigenen Regel allein durch fehlende Punkte (Kriterium: Regelpunkte in > 50 % der Bilder fehlend). Erkennung 27 ms je Bild (Median, CPU, lite). |
| Bewegungsregel | **Fehlzählungen sind der Hauptfehler**: 114 Video-Regel-Paare (s. o.). Übersehen durch Ablehnung: 2 (Bizepscurl wechselseitig: `armAtSide` 6×; Schulterdrücken: `handsOverhead` 1×). |
| Wiederholungszählung | 2 Übersehen ohne geschlossenen Zyklus (Kniebeuge seitlich, beide Kniebeuge-Regeln, eine Person). Anzahl ohne Referenz nicht prüfbar. |
| Winkelberechnung | **nicht bewertbar** (keine unabhängige Referenz). Hinweis aus den Ansichten: Umfang des Zählwinkels der eigenen Regel hängt stark von der Ansicht ab – Schulterdrücken frontal 111°, diagonal 133°; Kniebeuge seitlich 108°, diagonal 170° (2D-Projektion). |
| zeitliche Auswertung | 221 eigene Wiederholungen, 86 % mit belastbarer Zeit (`timed`), keine kürzer als 0,5 s, Dauer Median 1,5 s; 1 ausgelassenes Bild in 94 Videos. Keine Zeitreferenz. |
| Perspektiverkennung | s. §5 |

Triviale Baselines: «zählt nie» → 0 Fehlzählungen und Trefferquote 0; «zählt immer» → Trefferquote 100 % und
Präzision gleich dem Anteil eigener Videos (7–17 %). Jede Regel liegt bei der Präzision über «immer», die
Zug-/Druckregeln (`bent_over_row`, `push_up`, `biceps_curl`) aber nur wenig.

## 5 Perspektiverkennung real (`estimateView`, Mehrheit der Bilder je Video)

| Datensatzansicht \ erkannt | frontal | seitlich | unklar |
|---|---:|---:|---:|
| frontal (31) | **27** | 0 | 4 |
| seitlich (30) | 0 | **29** | 1 |
| diagonal (33) | 20 | 1 | **12** |

Seitlich als seitlich 96,7 %, frontal als frontal 87,1 %, nie seitlich ↔ frontal vertauscht. **Diagonal wird
überwiegend als frontal erkannt** (20/33); erwartet ist «unklar», weil keine Regel diagonal bewertet. Video-
Genauigkeit 72,3 % (Baseline «häufigste Ansicht» 35,1 %), Bild-Genauigkeit 63,4 %. Folge: Bei schräger Kamera kann
die Aufstellhilfe eine frontale Regel (`shoulder_press`, `lat_pulldown`) freigeben. Die Schwellen
(`VIEW_FRONT_MIN`, `VIEW_SIDE_MAX`) wurden nicht verändert.

## 6 Testgruppe A: vorzeitig ausgewertet – keine unabhängige Endbewertung

Eingefroren 20.12.2026 16:27 UTC, Hash `adc2f672e379…` (Commit `87ca99a`); Erkennung und Auswertung der Testgruppe
mit unverändertem Hash, einmal ausgewertet (17:50 UTC, Sperrmarke `endtest-ausgewertet.json`). 3 Personen, 59 Videos,
0 ohne Ergebnis. **Dieser Lauf ist eine Entwicklungs- und Diagnoseauswertung, keine unabhängige Endbewertung**: die
Testgruppe ist verbraucht und wird für Entwicklung und Regression genutzt. Eine erneute Erkennung oder Auswertung
dieser Videos ist ausgeschlossen (Sperre in `index.mjs`); die Abschnitte 10.x arbeiten nur mit gespeicherten Proben.

| ausgeführt (Videos) | back_squat | front_squat | deadlift | hip_hinge | lunge | push_up | lat_pulldown | bent_over_row | shoulder_press | biceps_curl | thruster | kettlebell_swing | squat_jump | butterfly |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| abs (9) | · | · | 1 | 1 | · | · | · | 1 | · | 1 | · | 1 | · | · |
| back (8) | 1 | · | 2 | 3 | · | 1 | · | **3** | · | 1 | · | 3 | 1 | · |
| bicep_curl (9) | · | · | 1 | 1 | · | · | · | 1 | · | **3** | · | 1 | · | · |
| push_up (9) | · | · | 1 | 2 | · | **2** | · | 2 | · | · | · | 1 | · | · |
| shoulder (7) | · | · | · | · | · | · | 5 | · | **4** | · | · | · | · | 2 |
| squat (9) | **4** | **4** | 1 | 2 | 4 | · | · | 1 | · | · | 4 | 2 | 4 | 2 |
| tricep (8) | · | · | · | · | · | · | 5 | 1 | 2 | 1 | · | · | · | 1 |

- Fremde Paare mit Zählung **35 von 162** (Entwicklung + Kalibrierung: 45/162); 2 in ≥ 50 % der Videos.
  64 Video-Regel-Paare mit Fehlzählung, 24 davon in nicht bewerteter Ansicht. Mit Aufstellhilfe: 24 (20 Paare).
- Stärkste Verwechslungen bestätigt: Schulterdrücken → `lat_pulldown` 5/7 Videos (43 Wdh.), Trizepsstrecken →
  `lat_pulldown` 5/8 (45), Kniebeuge → `lunge`, `thruster`, `squat_jump` je 4/9.
- Negativkontrollen: Seitbeuge 2 von 9 Videos mit Zählung (15 Wdh.), Trizepsstrecken 7 von 8 (54 Wdh.).

| Regel | eigene Videos (unterstützt) | Trefferquote | Präzision | Obergrenze Wdh. | Baseline «immer» |
|---|---:|---:|---:|---:|---:|
| back_squat | 3 | 100 % | 75 % | 97 % | 17 % |
| front_squat | 3 | 100 % | 100 % | 100 % | 17 % |
| push_up | 3 | 67 % | 67 % | 85 % | 17 % |
| bent_over_row | 3 | 67 % | 29 % | 38 % | 17 % |
| shoulder_press | 3 | 100 % | 75 % | 84 % | 14 % |
| biceps_curl | 3 | 100 % | 50 % | 79 % | 17 % |

Fehlerarten (Test): Posenerkennung 1,2 % Bilder ohne Person, kein Übersehen dadurch; Bewegungsregel: 2 Übersehen
durch Ablehnung (`trunkInclined` 11×, `armAway` 4× – Rudern und Liegestütz), 64 Fehlzählungspaare; Zählung: 0
Übersehen ohne Zyklus; Winkel nicht bewertbar; Zeit: 131 eigene Wdh., 93 % belastbar, keine < 0,5 s;
Perspektive: Video 83,1 % (Baseline 35,6 %), Bild 70,3 %; seitlich 16/18, frontal 17/21, **diagonal 16/20 als
«unklar»** – anders als in Entwicklung + Kalibrierung (12/33). Die Diagonale hängt also stark von Person bzw.
Aufstellung ab; bei Trizepsstrecken stimmt die Ansicht nur in 3/8 Videos.

Abgleich synthetisch (Test): wieder **6 bestätigt, 0 nur synthetisch**, 19 nur real (überwiegend die Hüftregeln
`deadlift`, `hip_hinge`, `kettlebell_swing` und `butterfly` bei Schulterdrücken/Kniebeuge).

**Bewertung:** Die Befunde der Entwicklung wiederholen sich an drei neuen Personen: Die eigenen Regeln zählen in der
unterstützten Ansicht meist (Trefferquote je Video 67–100 %, n = 3 je Regel), aber jede fremde Regel mit ähnlichem
Gelenkmuster zählt mit. Die Präzision je Video liegt für `bent_over_row` bei 29 %, für die Kniebeuge-Regeln bei
75–100 %. Die Zielwerte (Präzision ≥ 98 %) sind real **nicht** erreicht; für die Anzahl gibt es keine Aussage.

## 7 Abgleich mit der synthetischen Matrix (R12.19b, Prüfdaten)

Vergleich je Paar mit synthetischer Gegenbewegung (Kniebeuge, Liegestütz, Rudern vorgebeugt, Bizepscurl,
Schulterdrücken; Seitbeuge und Trizepsstrecken haben keine). Auffällig = synthetische Quote (Zählungen/wahre Wdh.)
bzw. realer Anteil der Videos mit Zählung ≥ 10 %. Die Maße sind verschieden; verglichen wird nur «auffällig ja/nein».

- **Bestätigt (6):** Schulterdrücken → `lat_pulldown` (syn. 43 %, real 67 % der Videos), Liegestütz →
  `bent_over_row` (50 % / 50 %), Rudern → `push_up` (49 % / 25 %), Kniebeuge → `lunge` (50 % / 33 %),
  → `squat_jump` (49 % / 33 %), → `thruster` (17 % / 27 %).
- **Nur synthetisch: 0.** Jede synthetisch auffällige Verwechslung dieser fünf Übungen tritt real auf.
- **Nur real (10):** Rudern → `deadlift` (syn. 0 %, real 50 %), → `hip_hinge` (7 % / 42 %), → `kettlebell_swing`
  (1 % / 17 %); Kniebeuge → `hip_hinge`, `kettlebell_swing` (je 0 % / 27 %), → `deadlift`, `dip`, `bent_over_row`
  (je ≈ 0 % / 13 %); Schulterdrücken → `biceps_curl` (0 % / 13 %); Bizepscurl → `butterfly` (0 % / 17 %).
  Die synthetische Matrix **unterschätzt** vor allem die Hüftregeln (`deadlift`, `hip_hinge`, `kettlebell_swing`):
  reale Körper bewegen die Hüfte auch bei Rudern, Kniebeuge und Seitbeuge genug, um Zyklen zu schließen.

## 8 Befunde an die Fachlogik (Vorschläge, src unverändert)

1. **`lat_pulldown` zählt Schulterdrücken und Trizepsstrecken** (bekanntes Paar, real bestätigt, stärkste
   Verwechslung). Beide haben Ellbogenbeugung mit Händen über dem Kopf; die Richtung (Zug von oben vs. Druck nach
   oben) unterscheidet die Regel offenbar nicht. Kandidat: erste Phase/Startstellung (gestreckte Arme oben vs.
   Hände an den Schultern) als Bedingung.
2. **Hüftregeln (`deadlift`, `hip_hinge`, `kettlebell_swing`) zählen Fremdbewegungen** im Stand und in Vorneigung
   (Rudern, Seitbeuge, Kniebeuge). Kandidat: Mindestumfang relativ zur Rumpflänge oder Hantelweg; erst an
   Entwicklungsdaten mit Wiederholungsmarken festlegen.
3. **`bent_over_row` ↔ `push_up`** in beide Richtungen: gleiche Ellbogenbewegung, unterschiedliche Lage des Rumpfs
   (waagrecht liegend vs. vorgebeugt stehend). Die Lage der Füße/Hände zum Boden wäre beobachtbar.
4. **`biceps_curl` und wechselseitiger Curl:** die Regel lehnt mit `armAtSide` ab bzw. zählt 0–2. Wechselseitige
   Ausführung ist im Katalog nicht beschrieben – Regel für beidarmig gleichzeitig.
5. **Diagonale Kamera wird als frontal erkannt** (20/33). Kandidat: dritte Klasse «schräg» schärfer abgrenzen.
6. **Negativkontrollen zählen** (Seitbeuge, Trizepsstrecken). Eine vorgelagerte Prüfung «Bewegung mit gewählter
   Übung vereinbar?» (R13.7) hätte hier Wirkung; die Regeln allein grenzen nicht ab.

## 9 Grenzen

- Keine Wiederholungsmarken: Anzahl, Doppel- und Teilzählung der eigenen Regel sind **nicht** bewertet; eine
  eigene Zählung ≥ 1 kann trotzdem falsch sein. Präzision und Trefferquote gelten je Video.
- Kleine Stichprobe: 5 Personen in Entwicklung/Kalibrierung, je Zelle 2–5 Videos in unterstützter Ansicht.
- Die drei Ansichten eines Ereignisses sind nach den Dauern meist **nicht** gleichzeitig aufgenommen (nur 8 von 33
  Ereignissen mit Dauern ±1 s); die eigene Regel zählt nur in 4 von 23 Ereignissen in allen Ansichten gleich. Die
  Ansichten sind deshalb kein Ersatz für eine Referenzzählung.
- Gezählt ab dem ersten Bild (wie «Ohne Haken zählen»); Aufstellhilfe nur ausgewertet, nicht wirksam.
- Erkennung CPU, Modell lite, Analyse 270 × 480 (in 640 × 480 eingepasst), Dekodierung «abspielen».
- Optischer Fluss als KYDON-unabhängige Hilfszählung wurde **nicht** gerechnet (Rechenbudget); offen.

## 10 Übersicht je Übung, Reifegrad A–E, Trizepsstrecken (R13-M, Aufträge B und C)

Daten: `docs/r13/verwechslungsmatrix-real-uebungen.json` (aggregiert, ohne Personenkennungen), gebaut von `npm run motion:compare -- doku`
aus den gespeicherten Proben (Entwicklung + Kalibrierung 94 Videos, Testgruppe A 59 Videos; **vorzeitig ausgewertet**).
Im Dashboard: Art `verwechslungsuebungen` und die vollständige Heatmap `verwechslungsmatrix`.

**Wiederholungsmarken: keine.** Der Datensatz hat keine Wiederholungsmarken und keine belegte Wiederholungsreferenz.
Deshalb sind **Präzision, Recall, F1 und die exakte Satztrefferquote in jeder Zeile nicht bestimmbar**. Angegeben wird
nur die Videoebene: «eigene Zählung» = Video, in dem die Regel der ausgeführten Übung ≥ 1 Wiederholung zählt (kein Recall),
«fremde Zählung» = Video, in dem eine fremde Regel ≥ 1 zählt (keine Präzision). Anteile mit Wilson-Intervall (95 %).

### 10.1 Einzelübungen

| Kennung | Übung | Personen | Videos | gut / schlecht | eigene Regel | eigene Zählung je Video (Wilson) | fremde Zählung je Video (Wilson) | häufigste Verwechslungen (Videos / Wdh.) | Fehlerarten übersehen | Reifegrad |
|---|---|---|---|---|---|---|---|---|---|---|
| abs | Seitbeuge mit Kurzhantel stehend | 8 | 23 | 6/17 | – (keine KYDON-Regel) | – | 35 % (19–55, 8/23) | hip_hinge 6/28, kettlebell_swing 6/15, biceps_curl 5/11 | – | D |
| back | vorgebeugtes Kurzhantelrudern | 7 | 20 | 15/5 | bent_over_row | 40 % (22–61, 8/20) | 50 % (30–70, 10/20) | deadlift 8/27, hip_hinge 8/23, kettlebell_swing 5/13 | Perspektive 10, Regel 1, Zählung 1 | D |
| bicep_curl | Bizepscurl wechselseitig, Kurzhantel | 8 | 21 | 11/10 | biceps_curl | 24 % (11–45, 5/21) | 14 % (5–35, 3/21) | butterfly 2/5, hip_hinge 2/4, kettlebell_swing 2/4 | Perspektive 15, Regel 1 | D |
| push_up | Liegestütz | 7 | 21 | 18/3 | push_up | 29 % (14–50, 6/21) | 52 % (32–72, 11/21) | bent_over_row 8/70, hip_hinge 3/3, kettlebell_swing 2/2 | Perspektive 7, Pose 7, Regel 1 | D |
| shoulder | Schulterdrücken mit Kurzhanteln stehend | 8 | 22 | 14/8 | shoulder_press | 55 % (35–73, 12/22) | 82 % (62–93, 18/22) | lat_pulldown 15/162, biceps_curl 2/8, butterfly 2/7 | Perspektive 9, Regel 1 | D |
| squat | Kniebeuge ohne Last | 8 | 24 | 9/15 | back_squat, front_squat | 38 % (21–57, 9/24) | 54 % (35–72, 13/24) | lunge 9/67, squat_jump 9/63, thruster 8/56 | Perspektive 14, Zählung 1 | D |
| tricep | Trizepsstrecken über Kopf, Kurzhantel | 8 | 22 | 14/8 | – (keine KYDON-Regel) | – | 77 % (57–90, 17/22) | lat_pulldown 12/101, shoulder_press 4/17, bent_over_row 3/17 | – | D |

Präzision, Recall, F1 und Satztrefferquote: **nicht bestimmbar** (keine Wiederholungsmarken) in allen Zeilen.
Die Zählungen sind Wiederholungen, nicht Referenzen. «Fehlerarten übersehen» ist die Ursache, warum die eigene Regel
in einem Video gar nicht zählte (Perspektive = Ansicht nicht unterstützt; Pose = Regelpunkte fehlen; Regel = Zyklus
durch ein Merkmal abgelehnt; Zählung = kein Zyklus geschlossen).

### 10.2 Eigene Zählung nach Kameraansicht

Die Regeln bewerten nur ihre Ansicht (`REGEL_ANSICHT`). In der nicht unterstützten Ansicht zählt die Regel nicht; das ist
ein Ergebnis der Ansichtsprüfung, kein Fehler der Zählung.

| Übung | Ansicht | Videos | eigene Zählung | Anteil |
|---|---|---|---|---|
| back | seitlich | 7 | 6 | 86 % |
| bicep_curl | seitlich | 5 | 4 | 80 % |
| push_up | seitlich | 7 | 6 | 86 % |
| shoulder | frontal | 8 | 7 | 88 % |
| squat | seitlich | 8 | 7 | 88 % |

Frontal- bzw. seitlich-Labels mit Ansicht «diagonal» werden bei keiner Regel bewertet. Die Zahlen je Ansicht beruhen auf
4–8 Videos je Zelle und sind keine belastbaren Untergrenzen.

### 10.3 Kriterien für den Reifegrad (Festlegung vor der Auswertung)

Die Schwellen stehen in `tools/motion-validation/matrix-real/uebungen.mjs` (`ZIELE`). Sie sind Festlegungen dieses Pakets,
keine Normwerte und keine Quelle; sie wurden vor der Auswertung dieser Übersicht festgelegt.

| Stufe | Bedeutung | Bedingungen |
|---|---|---|
| A | ausreichend belegte automatische Zählung | Wiederholungsmarken vorhanden; Videos ≥ 30, Personen ≥ 5; Präzision- und Recall-Untergrenze (Wilson) ≥ 0,9; ≥ 2 Ansichten mit je ≥ 5 Videos; ≥ 30 Negativvideos |
| B | automatische Zählung mit Bestätigung bei Unsicherheit | Wiederholungsmarken vorhanden; Videos ≥ 20, Personen ≥ 4; Präzision- und Recall-Untergrenze ≥ 0,75; ≥ 2 Ansichten mit je ≥ 5 Videos |
| C | nur Vorschlagsmodus | eigene Regel vorhanden; Videos ≥ 10, Personen ≥ 3; Untergrenze des Videoanteils mit eigener Zählung ≥ 0,5 |
| D | nur manuelle Erfassung | Umfang ausreichend, aber keine eigene Regel, oder Untergrenze < 0,5 |
| E | noch nicht ausreichend untersucht | Videos < 10 oder Personen < 3 |

**Folgerung:** Ohne Wiederholungsmarken ist A und B nicht erreichbar; das ist im Code erzwungen (Prüffall).
Mit den Gesamtzahlen (alle Ansichten) liegt die Untergrenze des Videoanteils bei allen Übungen unter 0,5, daher **D** für
alle sieben Übungen. Eine hohe Trefferquote bei wenigen Videos ergibt nie A; das ist im Prüffall festgehalten.

**Sensitivität (offen, nicht umgesetzt):** Würde man nur die unterstützte Ansicht zählen, läge die Untergrenze bei
`shoulder` (7 von 8 Videos) und `squat` (7 von 8) knapp über 0,5, bei `back` und `push_up` (je 6 von 7) knapp darunter
(≈ 0,49). Bei 7–8 Videos je Ansicht ist das keine belastbare Grundlage für C. Die Gesamtwertung bleibt deshalb D. Ob die
Kriterien auf die unterstützte Ansicht umgestellt werden, ist eine Fachentscheidung und nicht Teil dieser Übersicht.

### 10.4 Trizepsstrecken: Fehlzählungen (Testgruppe A und Entwicklung)

Die Übung hat keine KYDON-Regel (Negativkontrolle). Jede Zählung ist daher eine Fehlzählung.

- Ergebnis: **17 von 22 Videos** mit mindestens einer fremden Zählung (Untergrenze 57 %). Davon Entwicklung + Kalibrierung
  10 von 14, Testgruppe A (vorzeitig ausgewertet) **7 von 8**. Die Zahl «sieben von acht» aus dem Auftrag bezieht sich auf
  die Testgruppe A; die übrige Aufteilung steht hier daneben.
- Die Zahl «fehlerhaft» bezieht sich hier auf die Fehlzählung, nicht auf das Qualitätslabel. In der Testgruppe A
  sind drei Videos als «schlecht» gelabelt; zwei davon zählen fremd, eines nicht. Auch alle fünf «gut» gelabelten
  Videos der Testgruppe A zählen fremd. Das Qualitätslabel erklärt die Fehlzählungen nicht.
- Regeln, die zählen: `lat_pulldown` in 12 Videos (101 Wdh.), `shoulder_press` in 4, `bent_over_row` in 3, sowie je 1–2 bei
  `push_up`, `pull_up`, `seated_cable_row`, `lunge`, `butterfly`, `biceps_curl`.
- Merkmal: Videos mit Fehlzählung haben im Mittel einen Anteil «Ansicht unklar» von 0,56, ohne Fehlzählung 0,24. Die
  Ansicht ist also bei den Fehlzählungen seltener eindeutig.
- Erklärung (Hypothese, **nicht am Bild geprüft**): `lat_pulldown` und `shoulder_press` sind frontale Regeln. Die
  Trizepsstreckung bewegt die Hände über den Kopf, also dieselbe vertikale Hand- und Ellbogenbewegung, auf die diese Regeln
  achten. Das passt zur Verwechslungsrichtung, ist aber mit diesen Daten nicht trennbar.

### 10.5 Änderungen gegenüber der Vorläufersicht

- Die Testgruppe A ist als «vorzeitig ausgewertet – keine unabhängige Endbewertung» gekennzeichnet (Matrix-JSON,
  Dashboard, Bericht). Die Überschrift «Endtest» wurde in Abschnitt 6 entsprechend ersetzt.
- Es gibt keine neue Erkennung und keine erneute Auswertung der Testgruppe. Die Übersicht rechnet nur mit den gespeicherten
  Proben (`proben-*.json`, lokal unter `_ergebnisse/r13m/`).
