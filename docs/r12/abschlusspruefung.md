# Unabhängige technische Prüfung (R12.18)

Stand: R12.18, Basis `4d6fe27` (nach der Zusammenführung aller R12-Pakete), Schema 49 unverändert. Geprüft wurde
alles aus R12 mit Schwerpunkt Kamera und Analyse: `src/domain/motionModels/`, `repCounter.ts`, `biomech/`,
`feedback/`, `motionRecord.ts`, `skeleton/`, `gait*.ts`, `barPath*.ts`, `jump.ts`, `src/data/cameraExercises.ts`,
`src/features/workout/`, `src/features/motion/`, `src/features/plan/SetLogger.tsx`, `src/lib/videoPose.ts`,
`src/lib/videoFrames.ts`, `schema.ts` und die zugehörigen Prüffälle.

Nicht geändert, weil Paket R12.16 Teil 2 sie bearbeitet: `src/lib/pose.ts`, `src/features/pruefmodus/*`,
`JumpFrameEditor.tsx`, `jumpRun.ts`, `tests/loading.spec.ts`, `tests/r12Performance*.spec.ts`, `performance.md`,
Speicher- und Leckthemen in `CameraCounter.tsx`. Befunde dazu stehen in §3.

Alle Aussagen zu Kamera und Analyse bleiben **Stufe 3 (synthetisch geprüft)**. Keine Aufnahme echter Menschen,
keine Referenzmessung, kein Echtgerät. Ein berechneter Winkel ist keine Technikbewertung.

## 1 Ergebnis in Kürze

| # | Schwere | Befund | Behoben |
|---|---|---|---|
| A | hoch | Prüfstand und Prüfmodus zählten **mit** der Tiefe der Erkennung, die App zählt **ohne**. Die Zahlen aus R12.2b/R12.3 galten für einen Zähler, den die App nicht hat (Überanpassung an den Generator). | ja |
| B | mittel | Ein schneller werdender Satz erschien als «Tempoverlust im Satz bisher −-25 %». | ja |
| C | mittel | Verlauf und Überblick im Trainingsprotokoll verglichen Sätze **verschiedener Ansichten** und meldeten daraus Veränderungen. | ja |
| D | mittel (latent) | Die Umfangs-Kalibrierung (`.rel`) nahm ersatzweise den Umfang einer **anderen Ansicht**. Das widerspricht kalibrierung.md §1. | ja |

Dazu kommen gemeldete Befunde ohne Behebung (§3), die Durchsicht ohne Befund (§4), Stufen und Zustände (§5) und die
Prüfläufe (§6).

## 2 Bestätigte Befunde

### A (hoch) — Prüfstand und Prüfmodus zählten mit Tiefe, die App ohne

**Wo:**
- `src/features/workout/CameraCounter.tsx:301–307` (vorher 301–304): Im Prüfmodus galt `lm = res?.image ?? null`, mit `z`. Ohne Prüfmodus galt `lm = active.detect(v, now)`, nur x, y und Sichtbarkeit (`src/lib/pose.ts`, `detect`).
- `tests/motion/zaehler.ts` (`zaehle`): Der Prüfstand gab dem Zähler die Punkte des Generators mit rauschfreiem `z`.

**Folge:** `frameView` (`src/domain/motionModels/signals.ts`) rechnet mit `z` den Winkel der Schulter- und
Hüftlinie aus. Ohne `z` nimmt es das Verhältnis Schulterbreite zu Rumpflänge, und 45° gilt dann oft als «von vorn».
Damit hatten die schräge Aufstellung in der Verwechslungsmatrix, die Aussage «eigene Regel 100 % (514/514)» und der
Prüfmodus eine Bedingung, die nur im Generator gilt. Der Prüfmodus hat dabei einen anderen Zähler gemessen als den,
mit dem trainiert wird.

**Gegenprobe:** Ein Versuch je Ansicht (Seeds 100–102) zeigt:
- Seitlich und frontal zählen mit und ohne `z` gleich.
- Schräg trifft die eigene Regel mit `z` 71-mal, ohne 48-mal.
- Schräg zählen fremde Regeln mit `z` 29-mal, ohne 37-mal.

Neue Prüffälle in `tests/motion/appPunkte.spec.ts`:
- `appLandmarks` entfernt `z`.
- Der Prüfstand zählt standardmäßig wie mit von Hand entfernter Tiefe. Geprüft für Klimmzug × `shoulder_press` und rumänisches Kreuzheben × `hip_hinge`, schräg, Seed 102; mit `mitTiefe` weicht mindestens einer ab.
- Eine Quellprüfung von `CameraCounter.tsx` stellt sicher, dass der Zähler auch im Prüfmodus `appLandmarks(raw)` bekommt.

Vor der Behebung schlugen 2 der 3 Fälle fehl, danach bestehen alle 3.

**Behebung:**
- `src/domain/repCounter.ts:76`: neu ist `appLandmarks(lm)`. Die Funktion gibt die Punkte so weiter, wie `detect` sie liefert (x, y, Sichtbarkeit).
- `CameraCounter.tsx:301–307`: Der Prüfmodus zählt mit `appLandmarks(raw)`. Die Telemetrie bekommt weiter die Rohpunkte mit Tiefe (`landmarks: raw ?? lm`, Zeile 331).
- `tests/motion/zaehler.ts`: zählt standardmäßig ohne Tiefe. `zaehle(…, { mitTiefe: true })` bleibt nur für die Bewertung von bewegungsmodelle.md §9 Nr. 6 und ist dort eine obere Schranke.
- Der Zähler selbst ist unverändert.

Die Verwechslungsmatrix ist neu gerechnet (`MOTION_MATRIX=1`, 4,7 min, 3 bestanden). Neu geschrieben sind
`docs/r12/verwechslungsmatrix.json` und die Zahlenteile von `docs/r12/validierung.md` §6/§7. Nachträge:
validierung.md §8.8, bewegungsmodelle.md §6.1 und §9 Nr. 6, kamera-architektur.md (Kette: Training mit `detect`,
Prüfmodus mit `detectPose` → `appLandmarks`).

| Kennzahl | vorher (mit Tiefe) | nachher (ohne Tiefe, wie die App) |
|---|---:|---:|
| Teil A eigene Regel, Genauigkeit | 100 % (514/514) | 99,6 % (466/468) |
| Teil A Trefferquote seitlich / frontal / schräg | 69 % / 28 % / 37 % | 69 % / 28 % / 24 % |
| Fremde Zellen mit Zählung / ≥ 50 % / ≥ 90 % | 45 / 11 / 0 | 45 / 11 / 0 (andere Zellen) |
| Teil B «ansicht:schraeg» / «schraeg_hinten» Treffer | 37 % / 38 % | 24 % / 27 % |
| Teil B «kamera:hoch» Treffer / Genauigkeit / exakt | 90 % / 95 % / 18 von 24 | 63 % / 93 % / 11 von 24 |

Was sich in der App tatsächlich ergibt (synthetisch):
- Schräg zählen Hüftbeugen, Bankdrücken, Kettlebell Swing und Crunch nicht mehr: je 16 → 0 von 16, Grund `view`.
- Umsetzen und Stoßen zählt schräg 0 → 16 von 16.
- Schulterdrücken zählt schräg Latzug (67 %), Klimmzug (58 %), Umsetzen und Stoßen (42 %) und Thruster (63 %).
- Schulterdrücken hat schräg 2 Fehlzählungen nach dem Satz.

**Prüffälle:**
- `tests/motion/` (inkl. `appPunkte.spec.ts`, Matrixlauf): bestanden.
- `deviceCheckCamera.spec.ts` (Prüfmodus mit Telemetrie und Export): bestanden.
- `cameraModeFake`, `cameraPersonFake`, `poseLag`: bestanden.

Ob die App die Tiefe weitergeben soll, ist eine Produktentscheidung (§7, Nr. 1).

### B (mittel) — «Tempoverlust −-25 %» bei schneller werdendem Satz

**Wo:** `CameraCounter.tsx:563–570` und `src/features/workout/feedback/SetFeedbackSummary.tsx:26–34` (vorher).
`velocityLossPercent` (`repCounter.ts:698`) ist negativ, wenn die letzte Wiederholung schneller ist als die schnellere
der ersten zwei. Liegt das außerhalb des Messfehlers, setzte die Vorlage `workout.camera.loss`
(«Tempoverlust im Satz bisher −{{percent}} %») den negativen Wert ein. Ergebnis: «−-25 %», und das als *Verlust*.

**Gegenprobe:** `tests/cameraCounter.spec.ts:615`. Kniebeuge mit Konzentrik 1,3 → 0,8 s, Seeds 1–5, alle mit
`percent < −band`. Mit der alten Auswahl schlug der Fall fehl, danach besteht er.

**Behebung:**
- Rein in `src/domain/feedback/summary.ts:71–83`: `lossLine(count, loss)` wählt `lossNone`, `lossUnknown`, `lossNoise`, `loss` oder `gain`.
- `src/features/workout/feedback/hintText.ts:21`: `lossLineText` macht daraus den Text. Zähler und Satzzusammenfassung benutzen dieselbe Funktion; vorher war die Logik doppelt.
- Neuer Text `workout.camera.gain` in allen 8 Sprachen. Deutsch: «Tempo im Satz bisher +{{percent}} % gegenüber dem Satzbeginn (Messfehler ±{{band}} Prozentpunkte) – kein Tempoverlust erkennbar.»
- `checkLocale`: en, fr, es, nl, da, nb, sv «alles stimmig».
- Gespeichert wird unverändert: `loss.pct` darf in Schema 49 negativ sein (`src/lib/store/schema.ts:757`, `pct: finite`). Kein Datenverlust, keine Schemaänderung.

**Prüffälle:** `cameraCounter.spec.ts`, `feedback.spec.ts`, `feedbackUi.spec.ts`: bestanden.

### C (mittel) — Trainingsprotokoll verglich verschiedene Ansichten

**Wo:** `src/domain/motionRecord.ts:433–435` (vorher). `comparableKey` = Regel | Einheit | Fassung | Modell, **ohne
Ansicht**. `motionTrend` und `motionOverview` hängten so einen schrägen Satz an eine Reihe seitlicher Sätze. Winkel
und Umfang im Bild hängen aber von der Ansicht ab. Der Feedback-Verlauf (`toPastSets`) trennte die Ansichten schon.

**Gegenprobe:** `tests/motionRecord.spec.ts:446`. Sechs seitliche Sätze und ein schräger mit kleinerem Umfang ergaben
vorher n = 7, Richtung `lower`, −17,2 %, über der Erkennungsschwelle von 14,1 %. Der Verlauf meldete also eine
Veränderung, die nur aus dem Wechsel der Ansicht kommt. Vorher rot, danach grün.

**Behebung:**
- `motionRecord.ts:439`: Der Schlüssel enthält jetzt `comparableView(m.qual?.view)`.
- Eine unklare Ansicht ergibt `-` und wird nur mit unklarer verglichen.
- Die Doku dazu steht in `docs/r12/bewegungsdaten.md`.
- Gespeicherte Daten bleiben unverändert. Der Schlüssel wird nur beim Lesen gebildet.

**Prüffälle:** `motionRecord.spec.ts` 20/20; `storeSchema49.spec.ts` (Verlaufsfeld im Training): bestanden.

### D (mittel, latent) — Umfangs-Kalibrierung aus einer anderen Ansicht

**Wo:** `src/domain/biomech/collector.ts:109` (vorher):
`rec = (viewCal && viewCal.rom[key] ? viewCal : cals.find((c) => c.rom[key]))`.

Fehlt der Umfang in der Kalibrierung der aktuellen Ansicht, nahm der Code den Umfang **irgendeiner** Ansicht. Das
widerspricht kalibrierung.md §1: «Je Ansicht ein Datensatz … Eine Seitenkalibrierung hilft keinem Frontmerkmal.»

Der bestehende Prüffall bestand aus einem anderen Grund: Die Standkalibrierung hatte gar keinen Umfang. Latent ist
der Befund, weil die Oberfläche heute keine Referenzwiederholungen erfasst (§3, Nr. 3).

**Gegenprobe:** `tests/biomechCalibration.spec.ts:232`. Eine Seitenkalibrierung mit Umfang, umetikettiert auf
`front` und auf einen Seitensatz angewandt, lieferte vorher `knee_flex_max.rel`. Jetzt fehlt der Wert mit Grund
`calibration`. Vorher rot, danach grün.

**Behebung:** `collector.ts:111`, nur noch `viewCal`. Das Tempo (`kind: 'tempo'`) bleibt ansichtsübergreifend, denn
eine Dauer hängt nicht von der Ansicht ab.

**Prüffälle:** `biomechCalibration`, `biomechWiring`, `biomech`: 66 bestanden; `biomechCalibrationUi.spec.ts`:
bestanden.

## 3 Gemeldete Befunde ohne Behebung

1. **Skelettmodul R12.4 nicht in der Kamerakette.**
   - `src/lib/pose.ts:99` `skeletonFrame()` wird nirgends aufgerufen. Tracker, Seitentausch, Personenwechsel und Plausibilität (`src/domain/skeleton`) laufen in der App nicht.
   - Genutzt werden nur Hilfsfunktionen (Median, Quantil, Winkel).
   - In `funktionsmatrix.json` W12 als Lücke eingetragen; kamera-architektur.md heißt die Funktion jetzt «vorbereitet, in der App nicht aufgerufen».
   - status.md Zeile 18 («Skelett an pose.ts») und Zeilen 194–195 («pose.ts liefert … Tiefe … und das Skelettmodul») klingen nach Einbindung. Es gibt aber nur den Adapter. → Koordinator.
2. **status.md Zeile 15:** «eigene Regel 100 % (514/514)» und «Ansicht je Bild mit Tiefe» gelten nur mit Tiefe, die die App nicht weitergibt. Nach A sind es 99,6 % (466/468), schräg 24 % statt 37 %. Ich ändere status.md nicht. → Koordinator.
3. **Teilweise umgesetzt: Kalibrierung mit Referenzwiederholungen.**
   - `CalibrationReference` mit `rom`, `sideDiff` und `tempo` ist in der Domäne fertig und geprüft.
   - Die Oberfläche (`CalibrationScreen.tsx`) erfasst nur die Ausgangsstellung. Die Merkmale `*.rel` sind in der App deshalb nie belegt.
   - kalibrierung.md nennt Stufe 3 ehrlich. Ein Fehler ist es nicht, eine Lücke schon. Produktentscheidung (§7, Nr. 3).
4. **«Tempoverlust» aus Winkelgeschwindigkeit (°/s):**
   - Die Kamera-Satzgeschwindigkeit ist Umfang je Zeit. Wird der Umfang im Satz kleiner, sinkt sie auch bei gleichem Tempo.
   - Die Anzeige nennt das «Tempoverlust». Fachlich vermengt sie Umfang und Tempo.
   - Kein Rechenfehler, die Formel stimmt. Benennung oder Bezug sind eine Produktentscheidung (§7, Nr. 2).
5. **Hantelweg, Kleinigkeit:** Ist die letzte Wiederholung die schnellste, ist der Verlust 0. Die Zeile lautet dann «Tempoverlust im Messfehler (±0)». Kein falscher Wert, nur ein unglücklicher Text. Niedrig, nicht behoben.
6. **`src/lib/pose.ts` (R12.16-Datei):**
   - `detect` gibt `visibility: q.visibility` weiter (kann `undefined` sein); `toResult` setzt `?? 0`.
   - Der Zähler behandelt fehlende Sichtbarkeit wie 1 (`(p.visibility ?? 1)`). Ein Punkt ohne Sichtbarkeit zählt in der App also als sicher, im Prüfmodus (über `toResult`) als unsicher.
   - Klein, aber genau die Art Unterschied wie in A. Gemeldet, nicht geändert.
7. **`CameraCounter.tsx` (R12.16-Datei, Speicher und Lecks dort):**
   - Ich habe nur die Zählpunkte im Prüfmodus (A) und die Tempozeile (B) geändert, zusammen 3 Stellen.
   - Speicher, Puffer und Aufräumen sind unberührt.
8. **Außerhalb von R12, gleiche Fehlerart wie B:**
   - `sportAnalysis.combat.decay` («Letzte gegen erste Runde: −{{pct}} %») mit `decayPct` aus `src/domain/raceSim.ts:160`.
   - Ist die letzte Runde besser, steht «−-5 %». Nicht R12, nicht geändert.

## 4 Durchsicht ohne Befund (in der Reihenfolge der Prüfung)

**Formeln von Hand nachgerechnet:**
- Sprunghöhe h = g·t²/8 und RSI (`jump.ts`), Unsicherheitsbänder, `sideDifference`.
- `change.ts`: TE, Schwelle, «besser/schlechter» nur gegen den Messfehler.
- `comparePhases`: Skalierung.
- Simulation: Zeitanteil.
- `jointAngle` und `inclineAngle` mit Seitenverhältnis-Korrektur; `torsoLength`.
- `frameView`: Einheiten (Breiteneinheiten für `z`).
- Lauf: Kadenz = 120/Doppelschritt und Schrittlänge = v/(Kadenz/60) mit relativem Band; Sperre unter `GAIT_MIN_FPS` = 100.
- Hantelweg: Verlust ≥ 0, weil die schnellste Wiederholung der Bezug ist.
- Helligkeitsschwellen; Kameraneigung (`pitchDeg`) nur aus Weltpunkten im Prüfmodus, nur gemessen, nicht gemahnt.

**Datenübergaben:** Zähler → Modelle (`assessCycle`, `frameView`) → Biomechanik-Sammler → Feedback → `SetFeedbackSummary`
→ `fromCounterSummary` (MotionSetSummaryV1, mit Ansicht) → `SetLogger` (`row.motion`, `onSet(reps, motion)`) →
`motionHistory`, `motionTrend`, `motionOverview` und `toPastSets` → `compareWithHistory`. Durchgehend vorhanden;
der einzige Bruch war die Ansicht im Vergleichsschlüssel (C).

**Schema 49:** Lesen und Schreiben im Kreis geprüft für Lauf-, Hantel- und Sprungeinträge, auch für negative
`loss.pct`.

**Erreichbarkeit:** Sprungbildschirm hinter `absoluteVisible` bzw. Vorschau, Prüfmodus unter `/profil/pruefmodus`,
Kamera unter `/plan/kamera`, Kalibrierung unter `/plan/kamera/kalibrierung`. Alles über die Oberfläche erreichbar.

**Platzhalter:** keine Normwerte ohne Quelle und keine erfundenen Prozentangaben in den geprüften Dateien gefunden.

## 5 Stufen und Zustände

- **Keine Herabstufung eines Zustands.** W12 (Kamerazähler) steht bereits bewusst auf 4: Die künstliche Kamera zeigt keine Person, und auf dem Telefon ist nicht gemessen. M25 (Sprunghöhe per Kamera) steht auf 4 und bleibt dort.
- **W12 berichtigt** (`funktionsmatrix.json`, `.md`):
  - «24 Übungsregeln» statt «20».
  - Zwei Lücken ergänzt: schräge Aufstellung ohne Tiefe; Skelettmodul nicht eingebunden.
  - R12-Vermerk ergänzt.
- **`funktionsmatrix.md`, Spalte «Prüffall»:** Bei E03, V11, V12 und D06 stand ein Nebenfall, etwa «Alle Daten löschen» bei V11 (Export/Import). Jetzt steht dort der tragende Ablauf; die Namen sind gegen `tests/r12-ablauf-*.spec.ts` geprüft. Die JSON war richtig, die Zustände bleiben.
- **Stufen der Kamera- und Analysefunktionen:** überall 3 (synthetisch). Keine Aussage beansprucht 4 bis 6. Die schräge Aufstellung hatte Stufe 3 unter einer Bedingung, die in der App nicht gilt; das ist jetzt mit App-Bedingung neu belegt (validierung.md §8.8).

## 6 Prüfläufe (nach allen Behebungen)

| Lauf | Ergebnis |
|---|---|
| `npm run lint` | Exit 0 |
| `scripts/pruefbau.sh /tmp/kydon-r1218-dist` | Exit 0 |
| Domäne (`KYDON_NO_SERVER=1`): `tests/motion/`, motionModels, cameraCounter, feedback, motionRecord, biomechWiring, biomechCalibration, biomech, jump, barPath, storeSchema48 | 419 bestanden; 5 Bildschirmfälle aus barPath/storeSchema48 brauchen den Bau (nächste Zeile) |
| Bau, 2 Worker: barPath, storeSchema48 | 35 bestanden |
| Bau, 2 Worker: feedbackUi, deviceCheckCamera, deviceCheck, storeSchema49, cameraModeFake, cameraPersonFake, biomechCalibrationUi, cameraFake, workout, poseLag | 49 bestanden |
| Verwechslungsmatrix (`MOTION_MATRIX=1`) | 3 bestanden, 4,7 min, Dokumente neu geschrieben |
| `checkLocale` en fr es nl da nb sv | alles stimmig |

Kein Prüffall wurde abgeschwächt, übersprungen oder entfernt. Die neuen Fälle sind strenger: Sie verlangen die
App-Bedingung (ohne Tiefe), dieselbe Ansicht für Vergleich und Kalibrierung und einen Text ohne doppeltes Vorzeichen.

## 7 Vorgeschlagene Produktentscheidungen

1. **Tiefe an den Zähler geben** (bewegungsmodelle.md §9 Nr. 6).
   - Folge: Schräg trügen Hüftbeugen, Bankdrücken, Swing und Crunch wieder. Schulterdrücken zählt Ziehen von oben schräg seltener.
   - Ob die geschätzte Tiefe der Erkennung dafür ruhig genug ist, zeigen erst reale Aufnahmen; die Zahlen «mit Tiefe» sind eine obere Schranke.
   - Kleinster Schritt: `detect` gibt `z` mit (pose.ts, R12.16), dann Matrix ohne `appLandmarks` neu rechnen und am Echtgerät messen.
   - Bis dahin gilt: Die vier Regeln verlangen in der Aufstellhilfe ohnehin «seitlich» (`view: 'side'` in `cameraExercises.ts`). Schräg sind sie «nicht bewertbar», also nicht falsch gezählt. Das eigentliche Risiko sind die Fremdzählungen von Schulterdrücken bei schräger Aufstellung (§2 A).
2. **«Tempoverlust» der Kamera:**
   - Entweder umbenennen in «Bewegungsgeschwindigkeit im Satz» oder auf die Dauer der Konzentrik beziehen, die vom Umfang unabhängig ist.
   - Kleinster Schritt: nur der Text, die Rechnung bleibt.
3. **Referenzwiederholungen in der Kalibrierung anbieten** (Umfang und Tempo). Ohne sie bleiben `*.rel` in der App leer.
4. **Skelettmodul einbinden oder als «vorbereitet» führen.**
   - Einbinden heißt: `skeletonFrame` vor den Zähler setzen, mit Personenwechsel und Plausibilität.
   - Das ändert, was gezählt wird, und braucht eine neue Matrix.
5. **Text `workout.camera.gain`:** neu in allen 8 Sprachen, als kleinste ehrliche Behebung von B. Wortlaut bitte bestätigen.
