# R12.19f – Integrationsprüfung aller R12-Pakete

Stand: 20.12.2026, Grundlage `kydon-redesign` da5fa10 (R12.19a/e zusammengeführt).
Auftrag: `auftrag-r12-19.md` §9. Geprüft wurde, ob jede R12-Funktion vom Algorithmus
bis in den Nutzerablauf durchgezogen ist, und wo Prüfstand und App auseinanderlaufen.

## 1 Stufen

| Kürzel | Stufe |
|---|---|
| K | Konzept |
| A | Algorithmus (in `src/domain`) |
| S | synthetisch geprüft |
| I | in die App integriert (wird im Betrieb aufgerufen) |
| O | über die Oberfläche erreichbar |
| N | im realistischen Nutzerablauf geprüft (Playwright-Ablauf gegen den Prüfbau) |
| R | mit realen Aufnahmen geprüft |
| E | auf Echtgeräten verifiziert |

✓ erreicht · (✓) teilweise · – nicht erreicht · P nur im Prüfmodus (gewollt) · · trifft nicht zu.
**Keine Funktion hat E erreicht**: Die Pixel-Messung (R12.19d, `pixel-test-anleitung.md`) steht aus.

## 2 Funktion × Stufe

| Paket / Funktion | K | A | S | I | O | N | R | E | Beleg |
|---|---|---|---|---|---|---|---|---|---|
| R12.2 Bewegungsmodelle, Zähler 1.1.0 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | (✓) | – | `CameraCounter.tsx:375` `stepSession`; `tests/cameraCounter.spec.ts`; R: MyDeadlift über Benchmark (§4.1) |
| R12.3 Verwechslungsschutz | ✓ | ✓ | ✓ | ✓ | ✓ | (✓) | – | – | Regeln in `motionModels`; `tests/motionModels.spec.ts`, `tests/motion/negativ.spec.ts` |
| R12.4 Skelettmodul (Tracker, Seiten, Güte) | ✓ | ✓ | ✓ | ✓ | (✓) | ✓ | – | – | `motionPipeline.ts:116–139` (`tracked.sided`, `rejected`, `sideSwap`); `tests/motion/einWeg.spec.ts`. Geglättete Anzeigepunkte und Ereignisse ohne Wirkung (§5.3) |
| R12.5 Kameramodus (Modell, Delegat, Auflösung) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | · | – | `lib/camera/settings.ts` `effectiveConfig`; `tests/cameraMode*.spec.ts`; **Kalibrierung jetzt ebenso** (§3.3) |
| R12.6 Biomechanik (36 Merkmale) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | `CameraCounter.tsx:426` `pushBiomechFrame`; Freigabe `tests/biomechRelease.spec.ts` |
| R12.6 Frontzählung `biomech/frontReps` | ✓ | ✓ | ✓ | – | – | – | – | – | nur `tests/biomechSynth.ts`; Einbau ändert die angezeigte Zahl (§5.2) |
| R12.7 Kalibrierung | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | `/plan/kamera/kalibrierung` (`App.tsx:188`), `CalibrationScreen.tsx:185`; `tests/biomechCalibrationUi.spec.ts` |
| R12.8 Technikfeedback live + Satzzusammenfassung | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | `CameraCounter.tsx:30`; `tests/feedbackUi.spec.ts` |
| R12.9 Bewegungsdaten am Satz (Schema 49) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | · | – | `SetLogger.tsx:288`; Verlauf `MotionTrendPanel.tsx:25` (`motionOverview`); `tests/storeSchema49.spec.ts` |
| R12.9 `compareAtLoad`, `comparePhases` | ✓ | ✓ | ✓ | – | – | – | · | – | `motionRecord.ts:542`, `:566`; nur Prüffälle (§5.4) |
| R12.9 Merkmale je Satz (`features`) | ✓ | ✓ | ✓ | ✓ | – | – | · | – | gespeichert (`motionRecord.ts:276`), kein Verlauf (§5.4) |
| R12.10 Laufanalyse (Video) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | (✓) | – | `/training/laufanalyse`, `RunAnalysisScreen.tsx:313`; `tests/gaitProScreen.spec.ts`; Band aus 24 Läufen |
| R12.10 Profi-Kennzahlen `gait.pro` | ✓ | ✓ | ✓ | ✓ | (✓) | ✓ | – | – | gespeichert; **Perspektive und Umgebung jetzt in der Liste** (§3.5); die 30 Kennzahlen weiter nur im Bericht vor dem Speichern |
| R12.11 Hantelweg / VBT | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | `/plan/hantelweg`, `BarPathScreen.tsx:252`; `tests/barPath.spec.ts`; **Last jetzt in der Liste** (§3.5) |
| R12.11 Körper-Hantel-Abgleich `barPathBody.syncBodyBar` | ✓ | ✓ | ✓ | – | – | – | – | – | `barPathBody.ts:82`; im Hantelablauf keine Pose (§5.5) |
| R12.11 Prüfstand `barPathBench` | ✓ | ✓ | ✓ | · | · | · | – | – | gewollt nur Prüfstand |
| R12.12 Sprungdiagnostik | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | `/plan/sprung`, `JumpAnalysisScreen.tsx:269`; `tests/jumpScreen.spec.ts` |
| R12.16/19e Leistung, GPU-Rückfall | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | · | – | `performance.md` §12; `gpuFailedInSession` ungenutzt (§5.6) |
| R12.17/19d Prüfmodus | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | `/profil/pruefmodus`; `tests/deviceCheck*.spec.ts` |
| R12.19a ein Weg (Pipeline, Sitzung) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | (✓) | – | `CameraCounter.tsx:375`, `CalibrationScreen.tsx:185`; jetzt auch Biomech-Prüfstand und Benchmark (§3.1, §3.2) |
| R12.19a Perspektive in vier Stufen | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | `CameraCounter.tsx:379` `stepPerspective` |
| R12.19a räumlich / adaptiv | ✓ | ✓ | ✓ | P | P | P | – | – | `DeviceCheckScreen.tsx:74`; Standard 2D (`raeumlich.md`) |
| R12.19a `prepareSequence` für Videoanalysen | ✓ | ✓ | ✓ | – | – | – | – | – | `motionPipeline.ts:152`; Lauf/Sprung/Hantel nutzen es nicht (§5.1) |
| R12.19b Kennzahlenmodul | ✓ | ✓ | ✓ | · | · | · | (✓) | – | Prüfstand; `kennzahlen.md` |
| R12.19c Tempo / Umfang | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | `CameraCounter.tsx:14` `assessTempo`; `tests/repTempo.spec.ts` |
| R12.19c eigene Referenzwiederholungen | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | `CameraCounter.tsx:581`, `useCalibrations.ts:23`; `tests/referenceRepsUi.spec.ts` |
| R12.19h Auslieferung | ✓ | · | · | ✓ | · | ✓ | · | – | `auslieferungspruefung.md` |
| R12.19i Handabstand (Prüfmodus), Hantelweg eingeschränkt | ✓ | ✓ | ✓ | P | P | ✓ | – | – | `biomechanik.md` §8 |

Nicht als Funktion gezählt: R12.13–R12.15 (Recherche, Datensätze, Abnahmemappe; Stufe 0/K).

## 3 Behoben in R12.19f

### 3.1 Benchmark-Laufzeit rechnete nicht wie die App (Prüfstand ≠ App)
`tools/motion-validation/inference/seite/appAdapter.ts` zählte nach R12.19a weiter mit
`appLandmarks` und `stepCounter`, also **ohne** Skelettmodul, Seitenkorrektur und
verworfene Punkte. `tests/motionValidation/gleichheit.spec.ts` war auf da5fa10 **rot**
(2 Fehlschläge: schräg «Adapter = Prüfstand», Quelltextvergleich). Der Adapter geht jetzt
`stepPipeline` → `points[STANDARD_METHOD]` → `countPrepared`/`stepPerspective`/
`pushBiomechFrame`, wie `CameraCounter`. Der Gleichheitsfall prüft die neuen Aufrufe und
verbietet `appLandmarks(`/`stepCounter(` im Adapter.

Folge für R13: Die gespeicherten MyDeadlift-Ergebnisse (`_ergebnisse/mydeadlift`) gelten
nicht für den App-Weg. Sie sind ohnehin schon auf da5fa10 veraltet: `src/lib/pose.ts` und
`seite/main.ts` (Erkennungsschlüssel) wurden in R12.19e geändert, der Benchmark meldet
«keine Punkte». Der Gleichheitsfall «Reale Ergebnisse» schlägt gegen den geteilten Bestand
deshalb fehl (117 ≠ 123). Gegenprobe an einer Kopie von 10 Dateien mit auf den aktuellen
Stand gesetztem Erkennungsschlüssel: Browser-Neuauswertung (`motion:benchmark`) und Node
stimmen überein, **6/6 grün**; die Wiederholungszahlen dieser 10 Videos sind unverändert.
Den geteilten Datenbereich habe ich nicht angefasst → §6.

### 3.2 Biomechanik-Prüfstand ging am Skelettmodul vorbei
`tests/biomechSynth.ts` (`analyse`) zählte mit `stepCounter` auf Rohpunkten. Jetzt über
`startSession`/`stepSession`/`finishSession` wie die App; die Merkmale bekommen die
vorverarbeiteten Punkte. Ergebnis: 80/80 grün vorher wie nachher, Diagnoseausgaben (u-Werte,
Freigabetabelle) **bytegleich**. Kosten: Laufzeit der Biomech-Prüffälle 12 s → 3,7 min
(stepPipeline ≈ 0,6 ms/Bild gegen Zähler ≈ 0,06 ms/Bild in Node). Prüffall `einWeg.spec.ts`
sichert beides im Quelltext.

### 3.3 Kalibrierung lud eine andere Erkennung als der Satz
`CalibrationScreen` rief `loadPoseDetector()` (immer lite, Frontkamera, 640×480). Wer im
Kameramodus «full» oder die Rückkamera nutzt, bekam Referenzwiederholungen mit Modell lite;
`referenceFor` filtert nach Modell, sie passten also **nie** zum Satz. Jetzt
`effectiveConfig(loadCameraSettings())` wie `CameraCounter` (Modell, Delegat, Kamera,
Auflösung; Spiegelung nur vorn). Prüffall in `einWeg.spec.ts`.

### 3.4 `CALIBRATION_ALGO` und `REFERENCE_ALGO` erhöht (Entscheidung mit Begründung)
- Seit R12.19a laufen Kalibrierung und Referenzwiederholungen über die Vorverarbeitung
  (Seitenzuordnung, verworfene Punkte) und den Zähler 1.1.0, der anders zählt als 1.0.0
  (`MOTION_ALGO_VERSION` wurde erhöht). Alte Datensätze beschreiben andere Größen.
- `algo` wurde bisher nirgends gelesen. Eine Erhöhung allein hätte nichts bewirkt.
- Umsetzung: `CALIBRATION_ALGO = 'kydon-biomech-cal-2'` (in `biomech/types.ts`, damit
  `motionRecord` es ohne Biomechanik im Startpaket lesen kann; vgl. c053c9b),
  `latestCalibration` nimmt nur die laufende Fassung. `REFERENCE_ALGO = 'kydon-refreps-2'`,
  `referenceFor` und neu `currentReferences` (für die Anzeige) ebenso.
- Nichts geht verloren: Alte Datensätze bleiben im Bestand und im Abgleich, gelten als
  veraltet und werden nicht angewandt; `keepCalibrations`/`keepReferences` verdrängen sie
  erst bei einer neuen Kalibrierung. Schema 49 ist unveröffentlicht, echte Nutzer haben
  keine Kalibrierungen.
- Prüffälle: veraltete Datensätze bleiben, werden nicht angewandt, nicht angezeigt, die neue
  ersetzt sie (`referenceReps`, `biomechCalibration`, `biomechCalibrationUi`).

### 3.5 Gespeicherte Werte ohne Anzeige
Lauf: Perspektive und Umgebung (`gait.pro.view`, `.setting`), Hantel: Last (`loadKg`)
wurden gespeichert und nirgends gezeigt. Jetzt in `MotionEntryList`. Neue Texte
`motionLog.bar.load`, `motionLog.gait.view` in 8 Sprachen (checkLocale grün); Prüffall in
`storeSchema49.spec.ts`.

### 3.6 Geprüft und verworfen
- `skeletonFrame` in `src/lib/pose.ts` ist ungenutzt. Nicht entfernt: `pose.ts` gehört zum
  Erkennungsschlüssel des Benchmarks; jede Änderung entwertet alle gespeicherten Punktfolgen
  von R13.
- Telemetrie um Skelett-Ereignisse (Tracking verloren, Personenwechsel) erweitern: Die
  CSV-Spalten des Prüfmodus sind in `deviceCheck*.spec.ts` festgeschrieben, der Export ist
  das Format der Pixel-Prüfung. Nicht ohne Abstimmung mit R12.19d → §6.

## 4 Ähnliche Fälle wie c053c9b (Startpaket)
`tests/r12Performance.spec.ts` grün. Die neue Konstante `CALIBRATION_ALGO` liegt in einer
Blattdatei (`biomech/types.ts`, nur `import type`); `motionRecord` zieht dadurch keine
Biomechanik ins Startpaket. `schema.ts` importiert weiter nur `referenceRecord.ts`.

## 5 Lücken, offen mit Grund

| # | Lücke | Warum nicht selbst behoben |
|---|---|---|
| 5.1 | Videoanalysen (Lauf, Sprung, Hantel) nutzen nicht `prepareSequence`/Skelettmodul | ändert validierte Messketten und Fehlerbänder (Lauf: 24 Läufe); braucht Neuvalidierung |
| 5.2 | Frontzählung (`biomech/frontReps`) nicht verdrahtet | ändert die angezeigte Wiederholungszahl frontal; Produktentscheidung, Freigabe über Kennzahlen |
| 5.3 | Tracker: geglättete Anzeigepunkte (`tracked.image`) ungenutzt, die App zeichnet ungeglättet; Ereignisse lost/resumed/identity/sidesMirrored ohne Anzeige und Telemetrie | Glättung der Anzeige braucht eine Verzögerungsmessung am Telefon; Verhalten bei Personenwechsel ist eine Produktentscheidung; Telemetrie s. §3.6 |
| 5.4 | `compareAtLoad`, `comparePhases` ohne Oberfläche; Merkmale je Satz ohne Verlauf | neue Bildschirme; Doktrin: nur gegen den Messfehler, Merkmale sind nur synthetisch geprüft (Stufe S) |
| 5.5 | `syncBodyBar` ohne Pose im Hantelablauf | zweite Erkennung im Hantelablauf (Leistung, Speicher) |
| 5.6 | ungenutzt: `gpuFailedInSession`, `gaitTimebase.durationFloorS`, `repTempo.setTempo`, `motionSession.restartCounters`, `removeEnergy` (Einzellöschen), mehrere `skeleton`-Hilfen, `skeletonFrame` | Aufräumen ohne Nutzen für den Nutzer; `pose.ts` s. §3.6 |
| 5.7 | Biomechanik: Rauschschätzung über Wiederholungen als Eingabe des Sammlers | eigene Messung nötig (`raeumlich.md` §8) |
| 5.8 | `romRel` 0,5 (R13.20-K) | laut Auftrag nicht einbauen |
| 5.9 | Biomech-Prüffälle 18× langsamer durch den App-Weg | gewollte Gleichheit; ggf. Bildfolgen zwischenspeichern (R12.19g entscheidet) |

## 6 Wartet auf andere

- **R13 / Koordinator:** MyDeadlift neu erkennen und auswerten (`npm run motion:extract`,
  dann `motion:benchmark`), weil die Punkte seit R12.19e veraltet sind und die Auswertung
  seit R12.19f den App-Weg geht. Bis dahin schlägt `gleichheit.spec.ts` «Reale Ergebnisse»
  auf Rechnern mit dem lokalen Datenbereich fehl; alle früheren R13-Zählquoten beschreiben
  den alten Adapter.
- **Betreiber:** §5.2 (Frontzählung), §5.3 (Personenwechsel), Echtgerät für alle Funktionen (Stufe E).

## 7 Prüfung

| Lauf | Ergebnis |
|---|---|
| `npm run lint` | grün |
| `checkLocale` en es fr da nb nl sv | alles stimmig |
| Fachlogik `KYDON_NO_SERVER=1`: `tests/motion/`, referenceReps, biomechCalibration, motionRecord, gleichheit, biomech, biomechWiring, biomechRelease, skeleton* | 272 bestanden, 1 übersprungen (kennzahlen, nur mit `MOTION_KENNZAHLEN=1`), 1 fehlgeschlagen («Reale Ergebnisse», §6) |
| gleichheit gegen Datenkopie (`KYDON_DATEN`) | 6/6 |
| Oberfläche gegen Prüfbau (Port 4231, 2 Worker): storeSchema49, storeSchema48, barPath, biomechCalibrationUi, cameraCounter, cameraMode, cameraModeFake | 115/115 |
| dto.: storeSchema49, biomechCalibrationUi, referenceRepsUi, r12Performance, cameraCounter, barPath | 101/101 |
| Nach letztem Bau (pose.ts unverändert): gaitProScreen, jumpScreen, feedbackUi, runsDashboard, storeSchema49, biomechCalibrationUi, referenceRepsUi, r12Performance | 35/35 |

Prüfbau enthält `mediapipe/vision_wasm_internal.{js,wasm}` und beide Modelle.
