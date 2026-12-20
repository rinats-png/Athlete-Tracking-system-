# Datenpipeline und produktive Rechenwege (R13.0, R13.4, R13.5)

*Paket R13-P. Stand 20.12.2026, Basis kydon-redesign `0f73b1a`. R12.19a stellt den Livepfad gerade um
(Skelettmodul im Livepfad). Danach ist dieser Text nachzuführen, und in der Benchmark-Laufzeit ist nur
`tools/motion-validation/inference/seite/appAdapter.ts` umzustellen.*

## 1 Tatsächliche produktive Rechenwege (Aufrufketten)

### 1.1 Kamerazähler, live (`src/features/workout/CameraCounter.tsx`)

1. **Konfiguration**
   - `loadCameraSettings()` → `effectiveConfig()` (`src/lib/camera/settings.ts`).
   - Standard: Modell **lite**, Beschleunigung **auto** (zuerst GPU, bei einem Fehler CPU), Kamera 640 × 480.
   - Ein Leistungstest im Prüfmodus kann **full**, CPU oder 720 setzen, je Gerät und Browser.
2. **Laden:** `loadPoseDetector({ model, delegate })` (`src/lib/pose.ts`).
   - Das Modell kommt als Bytes aus `/models/pose_landmarker_<model>.task`, das WebAssembly aus `/mediapipe/`.
   - `PoseLandmarker` läuft im Modus `VIDEO` mit `numPoses: 1`.
   - Das Nutzungsprotokoll der Bibliothek wird stillgelegt.
3. **Bildtakt:** `requestVideoFrameCallback` liefert den Zeitstempel: Aufnahmezeit, wo der Browser sie nennt, sonst Rückrufzeit. Ohne Bild-Rückruf gilt `requestAnimationFrame`.
   - Der Ratenbegrenzer `createRateGate()` (`src/lib/camera/adaptive.ts`, höchstens 30 und mindestens 15 Bilder/s, Last 0,85) kann Bilder auslassen.
4. **Erkennung, genau eine je Bild:**
   - ohne Prüfmodus: `detector.detect(video, now)` → `flatPoints` (x, y, Sichtbarkeit, **ohne z**)
   - mit Prüfmodus: `detector.detectPose(video, now)` → `raw = res.image` (mit z), `lm = appLandmarks(raw)`
   - Beide Wege ergeben dieselben Punkte für den Zähler (R12.18; Prüffall `tests/motionValidation/gleichheit.spec.ts`).
   - Nach 3 GPU-Fehlern in Folge wird mit der CPU neu geladen.
5. **Aufstellhilfe** (Bühne `setup`):
   - Haken: `missingPoints(rule, lm)`, `estimateView(lm, aspect)` mit `viewMatches(rule.view, …)`, Licht über `lumaStats` (32 × 24) gegen `QUALITY_LIMITS.minBrightness`, ruhig (Hüftmitte < 0,02).
   - Sind alle Haken 1,5 s lang erfüllt, beginnt das Zählen. «Ohne Haken zählen» überspringt sie; dann gibt es keine Urteile.
   - `assessCapture()` liefert Hinweise, alle 250 ms.
6. **Zählen** (Bühne `counting`):
   - `stepCounter(counter, now/1000, lm, aspect)` (`src/domain/repCounter.ts`)
     - `boundAngle`: Seite gebunden
     - `stepStream`: Ausreißer heraus, zweiseitig geglättet (`DEFAULT_STREAM`)
     - `stepReps`: Zustandsautomat, Mindestumfang, Bedingungen und Bewertung durch `motionModels`
   - Merkmale: `startBiomech(rule, calib)` → `pushBiomechFrame(bio, t, lm, null, aspect)` → `collectNewReps(bio, reps)` (`src/domain/biomech`).
7. **Satzende** (`finish`):
   - `finishCounter` → `collectNewReps` → `setObservations`
   - `counterSummary` → `fromCounterSummary` (`kydon.bewegung.v1`, `src/domain/motionRecord.ts`) mit `cameraVelocityLoss`
8. **Regelwahl:** `cameraRuleFor(Bibliotheks-Id)` (nur der Katalog `src/data/cameraExercises.ts`).
   - Kreuzheben, Sumo und Snatch-Grip → `deadlift`
   - Rumänisches Kreuzheben und Good Morning → `hip_hinge`

**Nicht im Livepfad (Stand `0f73b1a`):** Das Skelettmodul `src/domain/skeleton` (Tracker, Filter, Seitentausch) läuft
nicht vor dem Zähler. Es wird nur in `biomech/*` und in `pose.ts` (`skeletonFrame`) benutzt. Die Glättung des Zählers
liegt in `repCounter` (`stepStream`). Genau das ändert R12.19a.

### 1.2 Videoanalysen aus einer Datei

| Analyse | Lader / Modell | Bildleser | Fachlogik |
|---|---|---|---|
| Laufanalyse (`RunAnalysisScreen.tsx`) | `loadVideoPoseDetector('full')`, VIDEO, auto | `readVideoPoses` (`src/lib/videoPose.ts`): Bild-Rückruf mit Halt je Bild, `mediaTime`; ohne Rückruf Suchen in Schritten von 1/30 s; `detectorClock`, `detectOrDiscard` | `analyzeGait` (`src/domain/gait.ts`, `GAIT_ANALYSIS_VERSION`) |
| Sprung (`JumpAnalysisScreen.tsx`, `jumpRun.ts`) | `loadVideoPoseDetector('full')` | `eachFrame` (`src/lib/videoFrames.ts`), `detectOrDiscard` | `src/domain/jump.ts` (`JUMP_ANALYSIS_VERSION`) |
| Hantelweg (`barPathRun.ts`) | ohne Posenmodell | `eachFrame` | `analyzeBarPath` (`src/domain/barPath.ts`, `BAR_PATH_ANALYSIS_VERSION`) |

Eine Wiederholungszählung aus einer Videodatei gibt es in der App nicht. Gezählt wird nur live. Die Benchmark-Laufzeit
bildet deshalb für Videos den **Livepfad des Kamerazählers** nach und behandelt jedes Videobild wie ein Kamerabild.

## 2 Benchmark-Laufzeit (R13.5)

`tools/motion-validation/inference/`. Nur für die Entwicklung: eigene Vite-Wurzel `inference/seite/`, nie im
Produktionsbau (Prüffall `tests/motionValidation/produktionsbau.spec.ts`).

Ablauf je Video:

1. **`laufzeit.mjs` (Node):**
   - liest das Manifest und wählt die Videos aus (`lib/auswahl.mjs`, Testgruppe gesperrt)
   - holt mit `ffprobe` die echten Bildzeitstempel (pts)
   - startet einen Vite-Entwicklungsserver mit derselben `public/` (Modelle, WebAssembly) und demselben Alias `@` → `src`
   - startet Chromium über Playwright: 1 Browser, 1 Seite, 1 Video zur Zeit
2. **Auftrag an die Seite** (`seitenAuftrag`): nur eine undurchsichtige Adresse `/__video/<token>`, die pts und die
   Benchmark-Konfiguration. Kein Dateiname, kein Label, keine Person.
3. **Seite (`main.ts`):**
   - **Dekodieren** bildgenau: suchen auf die Mitte des Darstellungsintervalls jedes Bildes. Zeitstempel ist die
     `mediaTime` des tatsächlich gezeigten Bildes (Bild-Rückruf); die Abweichung zu ffprobe wird festgehalten.
     Alternative `--dekodierung abspielen`: Halt je Bild wie `eachFrame`.
   - Analysegröße wie die Kamerastufe der App: Stufe 480 bedeutet in 640 × 480 eingepasst; alternativ 720 oder Original.
   - **Leistungsstufen:** Höchstbildrate, zufällig ausgelassene Bilder (mit Startwert), Ratenbegrenzer der App mit
     simulierter Gerätezeit, CPU-Drosselung über CDP.
4. **Adapter (`appAdapter.ts`, einzige Stelle mit produktivem Code):**
   - `loadPoseDetector({ model, delegate, mode: 'VIDEO' })`
   - je Bild `detectPose`, also genau eine Erkennung
   - `appLandmarks`, `stepCounter`, `pushBiomechFrame`/`collectNewReps`, Haken der Aufstellhilfe (nur beobachtet),
     alle 250 ms `assessCapture`, `bestAngle` für Hüfte, Knie und Rumpf
   - am Ende wie `finish()`: `finishCounter`, `collectNewReps`, `counterSummary`, `fromCounterSummary`
5. **Ergebnis** `<KYDON_DATEN>/_ergebnisse/<datensatz>/<videohash>.json` (`kydon.benchmark.video.v1`):
   - Rohpunkte je Bild `[x, y, z, Sichtbarkeit, (Anwesenheit)]` und Weltpunkte, Helligkeit, Rechenzeit
   - Auswertung je Regel; die App-Sicht ist `appLandmarks(raw)` und wird bei jeder Auswertung daraus gebildet
6. **Zwischenspeicher-Schlüssel:**
   - Erkennung: Videohash + Code-Hash (`pose.ts`, `main.ts`) + tasks-vision + Modell-SHA-256 + Konfiguration
   - Auswertung: Code-Hash (`src/domain/**`, Regelkatalog, Kameraqualität, Adapter) + Regeln
   - Ändert sich nur die Auswertung, rechnet `motion:benchmark` die gespeicherten Punkte neu aus, ohne neue Erkennung.

Bewusste Abweichungen vom Livebetrieb (Konfiguration statt Bedienung):

- **Gezählt wird ab dem ersten Bild** wie nach «Ohne Haken zählen». Wann die Aufstellhilfe frei gegeben hätte, steht
  im Ergebnis (`aufstellhilfeFrei`).
- **Beschleunigung CPU statt auto:** Das kopflose Chromium hat keine GPU. Die WebGL-Software ist rund 4,5-mal
  langsamer und nicht das, was ein Telefon rechnet. Die CPU-Erkennung ist zudem bitgleich reproduzierbar (Prüffall
  `realerAblauf.spec.ts`).
- **Analysegröße** in 640 × 480 eingepasst wie die Kamerastufe 480. Ein Telefon liefert live 4:3, die Videos sind
  hochkant 9:16. Die Erkennung skaliert intern ohnehin auf ihre Eingangsgröße.
- **Kein Ratenbegrenzer** im Standard: Offline werden alle Bilder erkannt. `--geraet-ms` simuliert ein langsames Gerät.

## 3 Befehle

| Befehl | Paket | Inhalt |
|---|---|---|
| `motion:sources`, `motion:download`, `motion:verify` | R13-D | Quellen, Laden, Prüfsummen |
| `motion:baseline` | R13-P | `docs/r13/benchmark-baseline.json` |
| `motion:import -- --datensatz <id>` | R13-P | Manifest `<KYDON_DATEN>/_manifeste/<id>.json` (Formaterkennung, Gruppen, Duplikate) |
| `motion:extract -- --datensatz <id>` | R13-P | Erkennung und Auswertung (Benchmark-Laufzeit) |
| `motion:benchmark -- --datensatz <id>` | R13-P | gespeicherte Punkte mit aktuellem Code neu auswerten |
| `motion:report -- --datensatz <id>` | R13-P | aggregierte, anonyme Ergebnisse nach `docs/r13/<id>-ergebnisse.json` |
| `motion:all -- --datensatz <id>` | R13-P | alle vorhandenen Schritte nacheinander |
| `motion:compare -- stichprobe|erkennen|auswerten|einfrieren|doku` | R13-M | reale Verwechslungsmatrix Multi-View (A): Erkennung unter `flock _rechenlauf.lock`, Zwischenspeicher je Video und Modell `_ergebnisse/r13m/posen/<modell>-<delegate>-<auflösung>-<dekodierung>/multiview/<sha256>.json`; siehe `verwechslungsmatrix-real.md` |

Optionen von extract und benchmark: `--nur`, `--limit`, `--neu`, `--endtest` (nur zur Endbewertung), `--modell`,
`--delegate`, `--aufloesung`, `--dekodierung`, `--fps`, `--auslassen`, `--seed`, `--geraet-ms`, `--drosselung`,
`--video <datei>` (Einzelvideo ohne Manifest), `--ausgabe`.

Fehlerprotokoll: `_ergebnisse/<id>/_fehler.jsonl`. Laufbericht: `_ergebnisse/<id>/_lauf-<schritt>-<zeit>.json`.

## 4 Importformate (Stand)

Die Formaterkennung arbeitet am Inhalt (`importers/formate.mjs`):

| Art | Formate | Stand |
|---|---|---|
| Video | MP4, MOV, WebM, MKV, AVI | Metadaten und pts über ffprobe |
| Tabelle | CSV, TSV | Semikolon und Dezimalkomma werden erkannt |
| JSON | JSON | über `JSON.parse` |
| Bewegung, Matrix | C3D, TRC, MAT, HDF5, NPY | nur erkannt, mit Kopfdaten (NPY: dtype; Objekt-dtype wird markiert und abgelehnt); Leser folgen mit den Datensätzen |
| Archiv | ZIP, NPZ, GZIP | nur erkannt; das sichere Entpacken liegt bei R13-D |

Unsichere Deserialisierung findet nicht statt: kein pickle, keine Objekt-Arrays, keine fremden Skripte.

## Protokoll: Schlüssel einmalig neu gesetzt (2026-12-20)

Der Zwischenspeicher prüft den Erkennungsschlüssel (Videohash, Code von `pose.ts` und `seite/main.ts`,
Modell, Konfiguration). Zweimal wurde er ohne neue Erkennung angepasst, weil sich der Erkennungsweg
nachweislich nicht geändert hatte:

1. `seite/typen.ts` (nur Typen) wurde aus der Schlüsselliste genommen. `pose.ts` und `main.ts` waren vor
   Laufbeginn zuletzt geändert worden.
2. Nach der Zusammenführung mit R12.19c kam in `pose.ts` nur ein Prüfstand-Haken hinzu
   (`__KYDON_POSE_REPLAY__`), den der Benchmark nie setzt.

Jede betroffene Ergebnisdatei trägt das Feld `umgeschluesselt` mit Zeit und Grund. Der Auswertungsschlüssel
wurde nicht übernommen: alle 131 Videos liefen danach mit dem zusammengeführten App-Code neu durch den Zähler
(`motion:benchmark`, «neu ausgewertet 131»). Das Ergebnis blieb unverändert.

Seit diesem Stand bricht ein Lauf ab, wenn die Benchmark-Seite nicht startet (zum Beispiel weil der Port
belegt ist). Vorher wurde jedes Video einzeln als Fehler gezählt.
