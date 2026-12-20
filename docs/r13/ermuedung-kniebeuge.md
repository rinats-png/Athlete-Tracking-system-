# R13-B · Kniebeugen bis zur Ermüdung als Referenz (Zenodo 23979972)

Stand 2026-12-20. Paket R13-B. Code: `tools/motion-validation/referenz/`,
Aufruf `npm run motion:referenz -- --datensatz m --gruppe entwicklung|kalibrierung|test`,
Prüffälle `npm run motion:referenz:pruefen`. Aggregierte Kennzahlen:
`docs/r13/referenz/m-fatigue-squat-<gruppe>.json`. Rohwerte je Satz und
Wiederholung liegen nur unter `/home/user/kydon-daten/_ergebnisse/r13b/M/`.

**Kurz:** Das ist **keine Kameravalidierung**. Der Datensatz hat keine Videos.
Geprüft wird die nachgelagerte KYDON-Logik (Zähler, Bewegungsmodell, Phasen,
Winkel, Tempo, Ansichtserkennung), und zwar mit dem echten Code aus
`src/domain`, nicht mit einem Nachbau. Die Eingabe sind 3D-Marker, die auf eine
gedachte Handykamera projiziert werden: einmal ohne Rauschen, einmal mit
Rauschen. Fehler der Posenerkennung sind damit **nicht** gemessen.

## 1. Datenlage (geprüft, nicht aus der Beschreibung übernommen)

| Bestandteil | vorhanden | Einzelheiten |
|---|---|---|
| Markerkoordinaten | ja | OptiTrack, 37 Marker, 100 Hz, Meter, keine Lücken (NaN) in den Satzdateien |
| Videos | **nein** | kein Bild- oder Videomaterial im Archiv |
| Kraftmessplatten | ja | 2 Platten, 100 Hz, ungefiltert, je Fuß; Summe für Schwerpunkt und Masse |
| Wiederholungsmarken | ja | Beginn, tiefster Punkt, Ende je Wiederholung (von den Autoren) |
| Maximalkraft (MVC) | ja | Kraftaufnehmer, MVC0–MVC4 zwischen den Zyklen; hier nicht ausgewertet |
| OpenSim-Modell | ja | nicht verwendet |

- 11 Personen, 99 Sätze, 1492 Wiederholungen. 92 Sätze haben 15 Wiederholungen,
  7 Sätze haben 16.
- Protokoll: 3 Zyklen × 3 Sätze × 15 Goblet-Kniebeugen mit der Kurzhantel vor
  der Brust. Die Last (8–25 kg) wählten die Teilnehmenden selbst.
- **Zuschnitt-Artefakt:** Jede Aufnahme beginnt und endet *innerhalb* der ersten
  und der letzten Wiederholung. Im ersten und letzten Bild ist das Knie etwa 15°
  gebeugt, und die Marken grenzen lückenlos aneinander. Für einen Zähler, der
  die Rückkehr in den Stand verlangt, ist die letzte Wiederholung deshalb oft
  unvollständig. Darum ist die **Hauptbasis die inneren Wiederholungen 2 … n−1**.
  Alle Wiederholungen werden zusätzlich ausgewiesen.
- Lizenz CC BY 4.0, siehe §9.

## 2. Verfahren

### 2.1 Aufbereitung (`m_vorbereiten.py`, Python mit `-I`)

- **Marker → MediaPipe-33-Punkte:**
  - Schulter = Akromion; Ellbogen = Olekranon; Handgelenk = Ulnakopf;
  - Hüfte = Trochanter major; Knie = Epicondylus lateralis; Sprunggelenk =
    Malleolus lateralis; Ferse = Calcaneus; Fußspitze = distale Zehe;
  - Nase = Ohrmitte + 0,10 m nach vorn.
- **Zweite Hüftvariante:** Hüftgelenkzentrum nach Harrington 2007 aus den
  Beckenmarkern (`_hjc`).
- **Körperachsen:** aus den Beckenmarkern (vorn, links, oben).
- **Referenzen je Wiederholung:**
  - Autorenmarken;
  - Beckentiefpunkt aus den Markern;
  - Schwerpunktgeschwindigkeit aus der Kraftmessplatte: (Fz/m − g) integriert,
    lineare Driftkorrektur je Wiederholung, Butterworth 4. Ordnung bei 20 Hz;
  - daraus mittlere und höchste konzentrische Geschwindigkeit, exzentrische und
    konzentrische Dauer.

### 2.2 Projektion (`projektion.mjs`)

- **Lochkamera:**
  - Hochformat 1080 × 1920, vertikaler Bildwinkel 65°;
  - 2,5 m Abstand zur Beckenmitte, 1,0 m Höhe;
  - Blick waagerecht auf die Person.
- **Ansichten:** Seite rechts, Seite links, Front, schräg 45°.
- **Sichtbarkeit:**
  - kameranahe Seite 0,95, abgewandte Seite 0,6;
  - z wird wie in der App verworfen (`appLandmarks`).
- **Rauschen („verrauscht“):** Gauß mit σ = 0,004 × Bildhöhe je Koordinate und
  Bild. Der Keim ist fest (FNV-1a aus Satz und Variante), also reproduzierbar.
  Die Größe ist eine Annahme in der Größenordnung von MediaPipe-Jitter und
  **kein gemessener Posenfehler**.
- **„Unverrauscht“:** die reine Geometrie. Sie zeigt, was die Logik bei
  perfekter Pose leistet.
- **Bildrate und Stand:**
  - 30 Bilder/s durch lineare Umtastung der 100-Hz-Marker;
  - zusätzlich 1,5 s Stand am Anfang und Ende (erstes und letztes Bild
    gehalten), damit der Zähler eine Ausgangslage findet;
  - Variante `_ohneStand` zum Vergleich.

### 2.3 KYDON-Code (`bruecke.ts`, mit esbuild gebündelt)

- `startCounter` / `stepCounter` / `finishCounter` / `counterSummary`,
  `cameraVelocityLoss`, `estimateView` und `motionModelFor`, wie in der App
  (Spiegel von `tests/motion/zaehler.ts`).
- Regel `front_squat`: Katalogeintrag für EX_STR_ACC_021_GOBLET_SQUAT, Seite,
  Kniewinkel, Mindestamplitude 35°.
- Vergleichsfunktionen aus `src/domain/motionValidation.ts`:
  - `vergleicheZaehlung` (Zuordnung Ereignis ↔ Marke);
  - `abweichung` (Bias, SD, MAE, P95, Bland-Altman-Grenzen).

### 2.4 Personentrennung und Einfrieren

- `split.mjs`: Mulberry32 + Fisher-Yates, **Seed 20261220**. Gespeichert in
  `split-m.json`.

| Gruppe | Personen |
|---|---|
| Entwicklung | S02 S03 S04 S05 S09 S11 |
| Kalibrierung | S07 S10 |
| Test (gesperrt bis zum Einfrieren) | S01 S06 S08 |

- **Kalibrierung:** Die Kalibriergruppe bestimmt nur feste Zeitversätze, den
  Median je Größe (`kalibrierung-m.json`). Es wurde keine Schwelle in KYDON
  angepasst.
- **Einfrieren:** Das Verfahren wurde mit `--festlegen` eingefroren:
  `verfahren-m.json`, Hash **d470731f1d40d35f**, KYDON-Quellhash
  74b00ff26e5f0407. Der Hash umfasst Auswertecode, Brücke, `src/domain`,
  `src/data` und die Kalibrierdatei. Der Testlauf verweigert sich bei
  abweichendem Hash.
- **Testlauf:** Die Testgruppe wurde **genau einmal** ausgewertet
  (`--test-freigabe`).
- **Offenlegung:** Vor dem Ziehen der Aufteilung wurde eine Satzdatei von S01
  (heute Testperson) für eine **Formatprüfung** geöffnet: Spaltennamen,
  Blickrichtung, Masse aus der Platte. Es fand keine Zählung und kein
  Abgleich mit KYDON statt.

## 3. Ergebnisse – Zählung

Hauptvariante: Seite rechts, 30 Bilder/s, verrauscht, Trochanter-Hüfte.
P/R/F1 je Wiederholung; „exakt“ heißt, die Satzzahl stimmt.

| Gruppe | Personen / Sätze / Wdh. innen | P | R | F1 innen | exakt innen | F1 alle | exakt alle |
|---|---|---|---|---|---|---|---|
| Entwicklung | 6 / 54 / 705 | 1,00 | 0,84 | 0,91 | 33/54 | 0,91 | 24/54 |
| Kalibrierung | 2 / 18 / 237 | 1,00 | 1,00 | 1,00 | 18/18 | 1,00 | 17/18 |
| **Test** | 3 / 27 / 352 | **1,00** | **1,00** | **1,00** | **27/27** | 0,98 | 14/27 |

**Trivialvergleich (Test):**

- Konstante „1“: 0/27 exakt, MAE 14,0.
- Median-Satzlänge „15“: **26/27 exakt**, MAE 0,04.
- Beim festen Protokoll ist die Satzzahl damit kein Leistungsnachweis. Aussagekräftig
  sind P/R/F1 je Wiederholung und die Zeitpunkte.

**Randwiederholungen (Test):**

- Die erste Wiederholung wird in 27/27 Sätzen gezählt.
- Die letzte nur in 14/27. Ursache ist der Zuschnitt (§1), nicht KYDON.

**Schwachstelle Bewegungsmodell (nur Entwicklung):**

- Alle verpassten inneren Wiederholungen wurden vom Modell verworfen
  (`passtNicht:kneeAndHip`, 122 bei verrauscht, 132 bei unverrauscht). Sie
  ballen sich bei S03, S04 und S09 (F1 0,78 / 0,69 / 0,94).
- Die Regel verlangt am Umkehrpunkt Hüftbeugung/Kniebeugung ≥ 0,8.
- Verhältnis in 3D mit Trochanter:
  - unter 0,8 bei 83/705 inneren Wiederholungen;
  - p05 0,76, Median 0,98.
- Mit dem Harrington-Hüftzentrum:
  - unter 0,8 nur noch bei 20/705;
  - Verwerfungen 36 statt 132, F1 innen 0,98 statt 0,90, exakt 47/54 statt 33/54.
- Die Ablehnung hängt also zum Teil an der Definition des Hüftpunkts (MediaPipe
  liegt näher am Gelenkzentrum als der Trochanter). Etwa 3 % echter
  Goblet-Kniebeugen bleiben aber auch dann unter 0,8, aufrechte Kniebeugen mit
  wenig Hüftbeugung.
- Die Testpersonen hatten durchweg Verhältnisse ≥ 0,95. Ihr perfektes Ergebnis
  sagt über diese Schwäche nichts aus.
- **Vorschlag, nicht umgesetzt:** Schwelle `KNEE_AND_HIP` für Kniebeugen mit
  Last vor dem Körper (Goblet, Front) prüfen, etwa 0,7, oder die Anforderung
  auf „Hüfte beugt mit“ beschränken. Grundlage wären die Entwicklungsdaten oben.
  Eine Änderung braucht eine eigene Prüfung gegen Verwechslungen (Hinge,
  Ausfallschritt), deshalb hier nicht in `src` geändert.

**Ansichten (Test, verrauscht):**

| Ansicht | F1 innen / exakt | Verhalten |
|---|---|---|
| Seite links | 1,00 / 27/27 | – |
| 15 Bilder/s | 1,00 / 26/27 | – |
| schräg 45° | 0 gezählt | `nichtBewertbar:view/oblique` |
| Front | 0 gezählt | `nichtBewertbar:view` |

- Schräg und Front sind **gewolltes Verhalten**: Das Modell bewertet Kniebeugen
  nur von der Seite.
- `estimateView`:
  - Seitenbilder: im Test 27 741 „side“ und 10 „unclear“;
  - Frontbilder: in der Entwicklung zu ≈ 100 % „front“.

**Verwechslungen über alle 24 Regeln (Entwicklung):**

- `back_squat`, `front_squat`, `lunge`, `thruster` und `squat_jump` zählen
  dieselben Wiederholungen. Aus Kniewinkel und Hüfte allein sind sie nicht
  unterscheidbar; die Übung wählt die Person.
- Kreuzheben, Hip Hinge, Kettlebell Swing, Hip Thrust, Sit-up, Crunch und alle
  übrigen Regeln zählen 0.

## 4. Ergebnisse – Zeitpunkte und Phasen (Test, 352 innere Wdh.)

| Größe | unverrauscht Bias / MAE / P95 | verrauscht Bias / MAE / P95 |
|---|---|---|
| tiefster Punkt gegen Autorenmarke | +0,5 / 12,7 / 30 ms | +2,6 / 50,5 / 120 ms |
| tiefster Punkt gegen Kraftmessplatte | – | −14,8 / 54,3 ms (MAE) |
| Beginn (Verlassen des Standbands) | – | +276 / 289 ms |
| Zählzeitpunkt gegen Ende | – | −39 / 72 ms |
| Ende | – | −172 / 172 ms |
| exzentrische Dauer | – | −274 / 288 ms |
| konzentrische Dauer | – | −175 / 176 ms |

- **Beginn, Ende und Phasendauern:** Die Versätze sind **Definitionssache**.
  KYDON beginnt eine Wiederholung erst, wenn das Standband verlassen ist, und
  zählt bei 80 % Rückkehr. Die Autoren setzen die Grenzen in den Umkehrpunkt
  oben.
- **Feste Versätze:** Die Versätze aus der Kalibriergruppe verbessern Beginn
  und Ende deutlich: Beginn MAE 127 ms, Ende 78 ms, konzentrisch 96 ms. Die
  exzentrische Dauer bleibt schwach (MAE 133 ms). Die Streuung des
  Phasenbeginns ist im Rauschen also echt und nicht nur Versatz.
- **Keine Drift über den Satz:** Der Fehler am tiefsten Punkt ist in allen
  Positionsgruppen gleich groß: MAE 45 / 51 / 57 / 51 ms für die
  Wiederholungen 2–5 / 6–10 / 11–14 / 15–16. In der Entwicklung waren es
  45–49 ms.

## 5. Ergebnisse – Winkel und Bewegungsumfang (Test)

| Größe | unverrauscht Bias / MAE | verrauscht Bias / MAE |
|---|---|---|
| Kniewinkel je Bild, 2D-App gegen 3D | – / 0,7° | +0,5° / 2,9° (P95 7,2°) |
| Bewegungsumfang (ROM) | +4,4° / 4,4° | +5,8° / 5,9° (P95 11,6°) |
| tiefster Kniewinkel | – | −0,3° / 1,3° |
| Ausgangswinkel oben | – | +5,6° / 5,6° |

- **ROM-Überschätzung:** KYDON überschätzt den Bewegungsumfang systematisch.
  Ursache ist vor allem der obere Winkel (Stand gegen Umkehrpunkt oben), nicht
  der tiefste Punkt; mit Rauschen kommt noch hinzu, dass Extremwerte
  aufgebläht werden.
- **Je Person (Test):** ROM-Bias +5,8° / +7,7° / +4,1°. In der Entwicklung
  reichte er bis +10,9° (S05).

## 6. Ergebnisse – Tempo und Ermüdung (Test)

**Tempo je Wiederholung (Grad/s):**

- gegen die mittlere konzentrische Schwerpunktgeschwindigkeit aus der Platte:
  Spearman im Satz, Median 0,50 (verrauscht) bzw. 0,61 (unverrauscht);
- gegen das Becken: Pearson im Satz, Median 0,55.

**Tempoverlust je Satz (`cameraVelocityLoss`, innere Wiederholungen) gegen die
Platte:**

- verrauscht: MAE 14,3 Prozentpunkte, Bias +11,7;
- unverrauscht: MAE 10,8 Prozentpunkte, Bias +9,1;
- Referenz im KYDON-Band: 16/27 Sätze.

**Ermüdung über die Zyklen (Zyklus 3 gegen Zyklus 1, mittleres Satztempo):**

| Gruppe | KYDON | Platte | gleiche Richtung |
|---|---|---|---|
| Test | −4,5 % | −7,2 % | 3/3 Personen |
| Entwicklung | +6,6 % | +1,4 % | 4/6 Personen |

Einordnung:

- **Was KYDON hier taugt:** die Richtung über Sätze hinweg.
- **Was nicht reicht:** Die Größe des Tempoverlusts innerhalb eines Satzes ist
  nicht auf ±10 Prozentpunkte genau.
- **Die Referenz selbst ist unruhig:** Der Platten-Tempoverlust der inneren
  Wiederholungen lag zwischen −72 % und +29 %, im Median +5 %. Die Personen
  wurden in diesem Protokoll nicht bis zum Abbruch langsamer.

## 7. Fehler nach Kategorien

| Kategorie | Befund |
|---|---|
| Posenerkennung | **nicht gemessen.** Keine Videos; nur ein angenommenes Rauschen (σ = 0,4 % Bildhöhe) |
| Bewegungsregel | `kneeAndHip` verwirft echte Goblet-Kniebeugen mit aufrechtem Oberkörper (Entwicklung: R 0,84; mit HJC 0,94) |
| Wiederholungszählung | P = 1,00 überall; keine Doppelzählung; Fehlzählungen nur über die Regel und am zugeschnittenen Satzende |
| Winkelberechnung | 2D gegen 3D 0,7° ohne, 2,9° mit Rauschen; ROM +4 bis +6° systematisch |
| Zeitliche Auswertung | tiefster Punkt 13 ms (geometrisch) bzw. 51 ms MAE (Rauschen); Phasengrenzen definitionsbedingt versetzt |
| Perspektiverkennung | Seite und Front sicher erkannt; schräg korrekt abgelehnt |

## 8. Was validiert ist und was nicht

**Belegt, gegen eine unabhängige Referenz, für die nachgelagerte Logik bei
Seitenansicht:**

- Zählung von Goblet-Kniebeugen;
- Zeitpunkt des tiefsten Punkts;
- tiefster Kniewinkel;
- Richtung der Ermüdung über Sätze.

**Nur eingeschränkt:**

- ROM: systematisch zu groß;
- Tempoverlust im Satz: grob;
- exzentrische und konzentrische Dauer: nur nach festem Versatz brauchbar.

**Nicht validiert:**

- Posenerkennung aus Video;
- andere Übungen;
- Frontansicht für Kniebeugen;
- Personen mit sehr aufrechter Kniebeuge (Regel, siehe §3);
- echte Kamera-Bildraten und Belichtung.

## 9. Lizenz und Namensnennung

**Datensatz:** Michaud, F. (2026). *Motion capture, ground reaction forces and
knee extension strength during repeated dumbbell squats to fatigue: dataset
and symmetric OpenSim model* (Version 4) [Data set].

- Zenodo, DOI 10.5281/zenodo.23979972. Lizenz **CC BY 4.0**.
- Zugehöriger Artikel: Michaud, Katwal, Porzio, Cuadrado, „Toward Real-Time
  Estimation of Muscle Force and Fatigue During Resistance Training Using a
  Neural Network Surrogate of OpenSim Musculotendon Kinematics“.
- Ethikvotum laut Beschreibung 2023/392.
- Verändert: Marker auf 33 Punkte abgebildet, projiziert und verrauscht;
  Kraftmessplatte gefiltert und integriert.
- Im Repo liegen nur aggregierte Kennzahlen mit Pseudonymen (S01 …).
