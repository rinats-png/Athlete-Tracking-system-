# R13 – Vergleichsverfahren

Stand 20.12.2026. Teile **Posen** (§1–4) und **optischer Fluss** (§5): Paket R13-X1. Weitere Verfahren (neuronaler
Zähler, DTW, Kombination A–E, Konfidenz) ergänzt R13-X2 in eigenen Abschnitten.

## 0. Grundsätze

- **Nur lokale Validierungsumgebung** (Container, Ort 2 laut `entscheidungen-verarbeitungsort.md`). Kein Teil davon ist
  im App-Bau; nichts in `src/` geändert, keine App-Abhängigkeit. Die Verwendung von RTMPose **im Produkt** bleibt an
  F4/K2 gebunden (`docs/r12/technologievergleich.md` §9.5, §10).
- **RTMPose ist die unabhängige Gegenprüfung der MediaPipe-Punkterkennung** (anderes Modell, andere Trainingsdaten,
  eigener Personendetektor). Ein aus MediaPipe-Punkten gerendertes Skelett ist **keine** Gegenprüfung von MediaPipe.
- **Übereinstimmung zweier Modelle ist keine biomechanische Referenz.** Alle Abweichungen unten sind Unterschiede
  *zwischen* Modellen; welches näher an der Wirklichkeit liegt, entscheiden nur unabhängige Referenzmessungen (Stufe 5).
- **Keine Bildbetrachtung:** Weder Agent noch Koordinator sehen aus Datensatzvideos abgeleitete Bilder (Einzelbilder,
  Fluss-Visualisierungen, Overlays, Diagramme) mit eigenem Bildverständnis an. Alle Prüfungen hier laufen über Zahlen;
  zum Prüfen der Algorithmen dienten nur synthetische Signale (§5.4).
- Keine Videos, Bilder oder Punktdaten im Repository. Ergebnisse liegen unter `/home/user/kydon-daten/_ergebnisse/`.
- MyDeadlift-Testgruppe (S04, S07, 60 Videos) gesperrt: beide Skripte lehnen sie hart ab (Gruppe aus dem Manifest
  und Personenliste).
- Fremde Repositories wurden nicht geklont; gelesen wurden nur Lizenz- und README-Dateien über `raw.githubusercontent.com`.
  Modellgewichte einzeln und bewusst geladen (§1.3).

## 1. Alternative Posen über rtmlib

### 1.1 Installation

venv außerhalb des Repos: `/home/user/kydon-daten/_venv-altpose` (uv, Python 3.12.3), nur CPU-Pakete, gepinnt in
`tools/motion-validation/altpose/requirements.txt`.

| Paket | Version | Lizenz | Zweck |
|---|---|---|---|
| rtmlib | 0.0.16 | Apache-2.0 | Vor-/Nachverarbeitung RTMPose, YOLOX |
| onnxruntime | 1.32.0 | MIT | Inferenz (CPU) |
| opencv-python / -contrib / -headless | 5.1.0.95 | Apache-2.0 | Dekodierung, Fluss (rtmlib zieht -python und -contrib mit) |
| numpy | 2.5.5 | BSD-3-Clause (+0BSD, MIT, Zlib, CC0) | |
| openvino (+ openvino-telemetry) | 2026.5.1 | Apache-2.0 | nur Geschwindigkeitsprüfung; Telemetrie mit `opt_in_out --opt_out` abgeschaltet |
| flatbuffers 26.12.11 · protobuf 7.37.1 · tqdm 4.70.2 · packaging 26.4 | | Apache-2.0 · BSD-3 · MPL-2.0/MIT · Apache-2.0/BSD-2 | Abhängigkeiten |

Kein GPU-Paket, kein PyTorch, kein pickle (Gewichte sind ONNX).

### 1.2 Lizenzen Code und Gewichte

| Baustein | Code | Gewichte und Trainingsdaten | Bewertung |
|---|---|---|---|
| rtmlib | Apache-2.0 | – (lädt fremde Gewichte); README «Commercial Use Statement»: für kommerzielle Nutzung Trainingsdaten prüfen und Datensatzinhaber fragen | Code frei |
| RTMPose (MMPose) | Apache-2.0 | **keine ausdrückliche Gewichtslizenz.** Body7 = AI Challenger, COCO, CrowdPose, Halpe, MPII, PoseTrack18, sub-JHMDB; Halpe26-Modelle zusätzlich Halpe-Fußpunkte. Mehrere Datensätze nur für Forschung/nicht kommerziell | ungeklärt → K2 |
| YOLOX-Detektor (humanart) | Apache-2.0 (YOLOX, MMDet) | **keine ausdrückliche Gewichtslizenz.** COCO + Human-Art; Human-Art laut README nur nach Formular, «for non-commercial purposes» | ungeklärt → K2 |
| ViTPose | Apache-2.0 | MAE-Vortraining CC BY-NC 4.0; schwer | **nicht verwendet** (ausgeschlossen, §9.7 Technologievergleich) |
| DWPose/RTMW (Ganzkörper) | Apache-2.0 | COCO-WholeBody nicht kommerziell | nicht verwendet |

Die Nutzung hier folgt der Koordination (`nachtrag-visuell.md`, Zulässigkeit): nur lokale, interne Bewertung; keine
Weitergabe der Gewichte, keine Produktverwendung.

### 1.3 Gewichte

Eigener Abruf am 20.12.2026 von der **offiziellen OpenMMLab-Ablage** (dieselben URLs, die rtmlib 0.0.16 eingetragen
hat), Ablage `/home/user/kydon-daten/_modelle/rtmlib/{zip,onnx}/`; Metadaten in
`tools/motion-validation/altpose/gewichte.json`. rtmlib lädt sonst automatisch nach `~/.cache/rtmlib/hub` und fällt bei
Fehlern auf `huggingface.co/Tau-J/RTMPose` zurück (Privatkonto des rtmlib-Autors, Bedingungen unklar). Der
automatische Abruf wird nicht benutzt: `altpose.py` verweigert fehlende Gewichte, statt sie zu laden.

| Datei (ONNX) | Quelle (zip) | SHA-256 zip | SHA-256 `end2end.onnx` | Lizenz |
|---|---|---|---|---|
| rtmpose-m Body8-Halpe26, 256×192 (**Hauptlauf**) | `download.openmmlab.com/mmpose/v1/projects/rtmposev1/onnx_sdk/rtmpose-m_simcc-body7_pt-body7-halpe26_700e-256x192-4d3e73dd_20230605.zip` | `55b81170…3088d18` | `26f3a19e61304a600dfb82d1001d41d24343b89fc70a33ffc84657e0b0bf2ecf` | Code Apache-2.0, Gewichte ungeklärt |
| rtmpose-s Body8-Halpe26 | `…/rtmpose-s_simcc-body7_pt-body7-halpe26_700e-256x192-7f134165_20230605.zip` | `0b3d2545…f4fef3a28` | `85c5d669aa0b0c7969799ea9e0620d3b8c1d3c2b6878243e98a1ef8351457986` | dto. |
| rtmpose-m Body7 COCO-17 | `…/rtmpose-m_simcc-body7_pt-body7_420e-256x192-e48f03d0_20230504.zip` | `f7fbb6c5…8b0a741` | `5c0a4bf67953e6d2ac43ce15e77dc9d5d354ae18430a47d2c5963a7bc5683e3c` | dto. |
| YOLOX-tiny Human-Art, 416×416 (**Detektor**) | `…/yolox_tiny_8xb8-300e_humanart-6f3252f9.zip` | `36e09ca5…c4cfc` | `ceb11c07298f95c50d7c5abeb906d03340c85f23aa79e3e66966e7fb6c307250` | Code Apache-2.0, Gewichte ungeklärt |

Volle Prüfsummen der Zips in `gewichte.json`. Entpackt wurde nur `end2end.onnx` und die JSON-Beschreibungen (ohne Pfade).

### 1.4 Modellwahl und Ablauf

- **RTMPose-m Halpe-26** (mit Ferse und Zehen) + **YOLOX-tiny**: kleinstes Paar mit Fußpunkten, das rtmlib für
  «lightweight/balanced» vorsieht. -s und COCO-17 liegen bereit, liefen aber nicht im Vollauf.
- Dekodierung mit OpenCV in voller Auflösung (480×848), Bildzeiten aus ffprobe (`best_effort_timestamp`), jedes Bild genau einmal.
- Detektor im ersten Bild und alle 10 Bilder (wie `PoseTracker` in rtmlib); dazwischen Box aus den Punkten des
  Vorbilds (Konfidenz ≥ 0,3, +25 %). Größte Box = Person. Kein Trackingverlust trat auf (§6).
- ONNX Runtime CPU, `intra_op_num_threads = 2`, `inter_op = 1`, `nice -n 15`, ein Prozess.

## 2. Punktzuordnung COCO-17 / Halpe-26 → MediaPipe-33

`tools/motion-validation/altpose/punktzuordnung.py`. Abgebildet werden nur gleich benannte Gelenke; alle anderen
MediaPipe-Plätze bleiben leer (Sichtbarkeit 0) und gelten für den Zähler als «nicht erkannt».

| MediaPipe | Halpe-26 (COCO-17 = Index 0–16) | Entsprechung |
|---|---|---|
| 0 Nase | 0 nose | gleich |
| 2 / 5 Auge (Mitte) | 1 / 2 eye | gleich (MP hat zusätzlich innen/außen) |
| 7 / 8 Ohr | 3 / 4 ear | Näherung |
| 11–16 Schulter, Ellbogen, Handgelenk L/R | 5–10 | gleich |
| 23 / 24 Hüfte | 11 / 12 hip | **Näherung** (s. u.) |
| 25–28 Knie, Sprunggelenk L/R | 13–16 | gleich |
| 29 / 30 Ferse | 24 / 25 heel | gleich (nur Halpe-26) |
| 31 / 32 Fußspitze (foot_index) | 20 / 21 big_toe | **Näherung** (s. u.) |
| 1, 3, 4, 6, 9, 10, 17–22 (Augenwinkel, Mund, Finger) | – | leer |
| – | 17 head, 18 neck, 19 hip (Mitte), 22/23 small_toe | ungenutzt |

Anatomische Unterschiede (werden **nicht** wegkorrigiert):

- **Hüfte:** COCO-Annotatoren setzen den Hüftpunkt am sichtbaren seitlichen Hüftumriss (ungefähr Trochanter major);
  MediaPipe-Hüftpunkte liegen modellbedingt weiter innen/oben (aus der Topologie des BlazePose-Modells, nicht
  manuell annotiert). Daraus folgt eine erwartbare **systematische Verschiebung** im Hüft- und Rumpfwinkel. Sie wird
  als Bias getrennt ausgewiesen (§6, §7), nicht korrigiert.
- **Zehe:** MediaPipe `foot_index` = Fußspitze; Halpe `big_toe` = Großzehe. Ähnlicher Ort, nicht identisch.
- **Sichtbarkeit:** RTMPose liefert eine SimCC-Konfidenz (Maximum der Verteilung), keine MediaPipe-`visibility`.
  Der Zähler verwirft Punkte unter 0,5 (`MIN_VISIBILITY`). Deshalb zwei Varianten: **roh** (Konfidenz, auf 0..1
  begrenzt) und **schwelle** (1, wenn Konfidenz ≥ 0,3, sonst 0; 0,3 ist der in rtmlib/MMPose übliche Schwellwert).
- **z, Weltkoordinaten, Anwesenheit:** RTMPose 2D liefert keine; z = 0, Welt = null, Anwesenheit = Konfidenz.
  Die Qualitätsprüfung (`assessCapture`) bekommt keine Helligkeit (null).

Ausgabe je Video: `/home/user/kydon-daten/_ergebnisse/<datensatz>/altpose/<modell>/<videohash>.json`, Format
`kydon.benchmark.video.v1` wie R13-P, Herkunft `altpose:rtmpose-m-halpe26`; zusätzlich je Bild Box und Rohpunkte
(Pixel, Konfidenz).

## 3. Zählung durch den produktiven KYDON-Zähler

`tools/motion-validation/altpose/zaehlen.mjs` baut den Zähler nicht nach: Es startet die Benchmark-Seite von R13-P
(`inference/vite.config.mjs`, `inference/seite/main.ts` → `appAdapter.ts`) und ruft
`window.__kydonBenchmark.wiederhole({ bilder, regeln, modell })` – denselben Weg, mit dem R13-P gespeicherte Punkte
neu auswertet (`appLandmarks` → `stepCounter` → `finishCounter` → `counterSummary`, Merkmale, Winkel `bestAngle`).
Regeln aus `inference/konfig/mydeadlift.json`: `deadlift` (Kreuzheben, wie die App sie wählt) und `hip_hinge` (nur zum
Vergleich). In derselben Sitzung laufen auch die **MediaPipe-Punkte von R13-P** durch denselben Codestand
(Variante `mediapipe`), damit sich die Zählungen nur in den Punkten unterscheiden. Fingerabdruck des App-Codes
(`src/domain`, Katalog, Adapter) je Ergebnis (`codeHash`).

Abhängigkeit: Pfad zur R13-P-Laufzeit über `--r13p` bzw. `KYDON_R13P_MV` (Stand R13-P-Worktree, Basis 0f73b1a, bis
zur Zusammenführung von R13-P). So trennt der Vergleich den Anteil von **Punkterkennung** und **Zählregel**:
gleiche Regel, verschiedene Punkte.

## 4. Vergleichsgrößen

`tools/motion-validation/altpose/vergleich.py` liest nur Ergebnisdateien. Je Video:

- Punktabstand je Gelenk, normiert auf die MediaPipe-Rumpflänge (Mitte Schultern – Mitte Hüften), seitenverhältnisgerecht.
- Sichtbarkeit/Konfidenz je Gelenk (Mittel, Anteil ≥ 0,5).
- Hüft-, Kniewinkel und Rumpfneigung **derselben Seite** (die MediaPipe besser sieht) – eigene Rechnung – und die
  **App-Winkel** (`bestAngle`, Seite nach Sichtbarkeit) aus dem produktiven Code; Differenz = Alternativ − MediaPipe.
- Bewegungsumfang (Spanne des Hüft- und Kniewinkels).
- Phasen und Umkehrpunkt (`startT`, `turnT`, `endT` des Zählers), Geschwindigkeit (`speed`), ROM (`romDeg`).
- Trackingverlust (Bilder ohne Person), Seitentausch (links des Alternativmodells näher an rechts von MediaPipe an
  mindestens 2 von Hüfte, Knie, Sprunggelenk).

## 5. Optischer Fluss (ohne Skelett)

`tools/motion-validation/optflow/optflow.py`, OpenCV in derselben venv.

### 5.1 Verfahren

1. **Personenbereich ohne Posenmodell:** zeitliche Standardabweichung der Grauwerte (Bewegungsmaske), Otsu, Öffnen/
   Schließen, größte Komponente, +10 %. Optional `--region altpose` (Vereinigung der RTMPose-Boxen) – dann im Ergebnis
   `unabhaengigVomPosenmodell: false`. Der Hauptlauf nutzt die Bewegungsmaske.
2. **Farnebäck (dicht)** im Bereich je Bildpaar; Mittel der Verschiebung der bewegten Pixel (|Fluss| ≥ 0,5 px):
   vertikale Komponente und Hauptkomponente (SVD von vx, vy).
3. **Lucas-Kanade (pyramidal)** auf Shi-Tomasi-Punkten im Bereich, Neuaussaat alle 15 Bilder oder bei < 20 Punkten;
   Mittel der bewegten Punkte (≥ 0,3 px).
4. Lage = kumulierte Verschiebung, gleitendes Mittel 0,2 s; **Richtungswechsel mit Hysterese** (Zickzack): eine
   Auslenkung zählt ab max(5 % der Bereichshöhe, 30 % der Signalspanne). Zyklen = ⌊Auslenkungen/2⌋. Ergebnis = Median
   der drei Signale, dazu Einigkeit. Die Schwellen sind **vor** dem Lauf gesetzt und nicht an MyDeadlift angepasst.
5. Periodizität: Autokorrelation (erstes Maximum nach dem ersten Nulldurchgang) und FFT der Geschwindigkeit – bei
   ≤ 1 Zyklus je Video nicht aussagekräftig, nur mitgeschrieben.
6. Rechenlast: Analysebreite 180 px, `nice -n 15`, OpenCV einfädig.

### 5.2 TAPNet/TAPIR – Bewertung, nicht installiert

| Punkt | Befund |
|---|---|
| Lizenz | Code und alle veröffentlichten Checkpoints (TAP-Net, TAPIR, BootsTAPIR, TAPNext) Apache-2.0 laut README; TAP-Vid-Annotationen CC BY 4.0 |
| Format der Gewichte | PyTorch `.pt` (pickle) oder JAX `.npy` mit Objekt-Wörterbuch (Laden nur mit `allow_pickle`) → **mit unserer Regel «kein pickle» nicht ladbar** |
| Abhängigkeiten | JAX/Haiku oder PyTorch (mehrere GB), ResNet-18-Rückgrat bei 256×256 je Bild, Abfragen je Punkt über alle Bilder |
| CPU-Kosten | Herstellerdemos laufen auf GPU/Colab; auf 4 geteilten CPU-Kernen (Last 30–60) für 131 × ≈ 110 Bilder nicht vertretbar, zumal RTMPose bereits ≈ 0,3 s je Bild braucht |
| Mehrwert hier | Punktverfolgung über Verdeckung; für eine seitliche Kreuzheben-Wiederholung reicht der klassische Fluss (§7) |

Entscheidung: nicht installiert. Neu prüfen, wenn Gewichte als ONNX/safetensors vorliegen oder eine GPU zur Verfügung steht.

### 5.3 OpenVINO – kurz geprüft

Gleiches ONNX-Modell, 2 Fäden, Zufallseingang (keine Bilddaten): ohne Präzisionshinweis rechnet OpenVINO auf dieser
CPU (AMX/bf16) in bf16 → ≈ 3× schneller, aber SimCC-Ausgaben weichen bis 0,08 ab. Mit `INFERENCE_PRECISION_HINT = f32`
max. Abweichung 6·10⁻⁶ und ≈ 1,4–1,6× schneller als ONNX Runtime (Mikrobenchmark); an einem echten Video max.
1,3 px Punktabweichung, Ende-zu-Ende-Zeit unter wechselnder Fremdlast nicht schneller gemessen. Vollauf daher mit
ONNX Runtime; `altpose.py --backend openvino` steht bereit. (Der Ziel-Laptop i7-11850H hat kein AMX.)

### 5.4 Prüfung der Zählfunktion mit synthetischen Signalen

Ruhe → 0, eine Hebung (Sinus², 60 px) → 1, drei → 3, halbe Bewegung ohne Rückkehr → 0, jeweils mit Rauschen σ = 0,3 px.

## 6. Pilot (10 Entwicklungsvideos)

Auswahl deterministisch: jedes 13. Video der nach Pfad sortierten Entwicklungsliste (5 GB, 3 LLK, 2 PB; S01–S06).
MediaPipe-Punkte von R13-P lagen beim Abschluss für 7 der 10 vor. Alle Zählungen mit demselben App-Codestand
(`codeHash` 55a98634…).

| Verfahren (Regel `deadlift`) | 0 | 1 | > 1 | n |
|---|---|---|---|---|
| MediaPipe (R13-P-Punkte, gleicher Code) | 1 | 6 | 0 | 7 |
| RTMPose-m roh | 1 | 9 | 0 | 10 |
| RTMPose-m schwelle | 2 | 8 | 0 | 10 |
| optischer Fluss (Median der 3 Signale) | 0 | 10 | 0 | 10 |

Regel `hip_hinge` (nur Vergleich): 0 Wiederholungen bei allen Punktfolgen (Regel erwartet Beginn im Stand, wie R13-P).
Die Nullzählungen der Pilotserie sind Ablehnungen durch die Bedingung `hipDominant` (Verhältnis Knie/Hüfte ≤ 0,85) in
zwei LLK-Videos («Knie über Zehen») – eine Regelentscheidung auf anderen Punkten, kein Zählfehler.

Winkel MediaPipe gegen RTMPose (Alternativ − MediaPipe, alle Bilder, gleiche Seite): Hüfte MAE 5,4°, Bias +0,6°,
P95 15,8°; Knie MAE 7,4°, Bias +1,9°, P95 21,8°; Rumpfneigung MAE 3,8°, P95 9,0°. App-Winkel (`bestAngle`) gleich;
App wählte in 100 % der Bilder dieselbe Seite. Trackingverlust 0, Seitentausch im Mittel 1,8 % der Bilder.
Umkehrpunkt (n = 6 mit je 1 Wiederholung): MAE 197 ms. Optischer Fluss: alle drei Signale einig in 10/10.
Pilot bestanden → Vollauf.

## 7. Vollauf (131 Entwicklungsvideos)

Alle 131 Entwicklungsvideos (S01, S02, S03, S05, S06). RTMPose und Fluss: 131/131. **MediaPipe-Punkte von R13-P
lagen erst für 91 vor** (S02 noch gar nicht, S03 teilweise; R13-P rechnet noch). Vergleiche mit MediaPipe beziehen
sich auf diese 91 und werden nach Abschluss von R13-P mit denselben Skripten wiederholt (`zaehlen.mjs` erkennt neue
MediaPipe-Dateien und rechnet nach).

### 7.1 Wiederholungszahl (Datensatzaufbau: je Video genau 1, nicht annotiert)

| Verfahren | Unabhängig von MediaPipe? | 0 | 1 | > 1 | n | genau 1 |
|---|---|---|---|---|---|---|
| MediaPipe-Punkte → KYDON-Zähler `deadlift` | – | 17 | 74 | 0 | 91 | 81 % |
| RTMPose-m roh → KYDON-Zähler | Punkte ja, Regel gleich | 25 | 106 | 0 | 131 | 81 % |
| RTMPose-m schwelle 0,3 → KYDON-Zähler | Punkte ja, Regel gleich | 11 | 120 | 0 | 131 | 92 % |
| Farnebäck vertikal | ja (kein Skelett) | 0 | 131 | 0 | 131 | 100 % |
| Farnebäck Hauptkomponente | ja | 0 | 131 | 0 | 131 | 100 % |
| Lucas-Kanade vertikal | ja | 1 | 130 | 0 | 131 | 99 % |
| Fluss, Median der drei | ja | 0 | 131 | 0 | 131 | 100 % (einig 130/131) |
| `hip_hinge` (alle Punktfolgen) | – | 90/131/130 | 1/0/1 | 0 | | Regel passt nicht zum Datensatz |

Kreuztabelle auf den 91 Videos mit beiden Punktfolgen (MediaPipe, roh, schwelle): (1,1,1) 66 · (0,0,0) 6 ·
(0,0,1) 6 · (0,1,1) 4 · (1,0,1) 4 · (1,0,0) 3 · (0,1,0) 1 · (1,1,0) 1. Keine Doppelzählung in keinem Verfahren.

**Negativ- und Vergleichskontrollen des Flusszählers** (künstlich verändert, getrennt ausgewiesen; jedes 3. Video,
n = 44; `optflow/kontrollen.py`): eingefroren (erstes Bild + Rauschen) 0 erwartet → 44/44 · doppelt
hintereinander 2 erwartet → 44/44 · Zeitlupe (jedes Bild doppelt) 1 → 44/44 · rückwärts 1 → 44/44 · unverändert
1 → 44/44. Ein konstantes «1» bestünde diese Kontrollen nicht. Offen: echte Mehrfachsätze, Teilwiederholungen,
Pausen und fremde Bewegungen (MyDeadlift enthält keine; R13-X2 bzw. weitere Datensätze).

### 7.2 Fehler getrennt nach Ursache (Regel `deadlift`, Nullzählungen)

| Ursache | MediaPipe (n = 91) | RTMPose roh (131) | RTMPose schwelle (131) | Befund |
|---|---|---|---|---|
| **Pose** – Pflichtpunkte fehlen, kein Kandidat | 6 (5 × S03, 1 × S01) | 12 (alle S03; 16–46 % der Bilder mit fehlenden Punkten) | 0 | Person S03 ist für beide Modelle schwierig; bei RTMPose roh liegt es an der Konfidenzskala (Zuordnung, §2), mit Schwelle 0,3 verschwindet es |
| **Regel** – Kandidat, aber Bedingung nicht erfüllt | 11 × `hipDominant` | 11 × `hipDominant`, 2 × `handsBelowKnee` | 11 × `hipDominant` | überwiegend LLK («Knie über Zehen», S06, S01, S03): die Regel lehnt stark kniebetonte Ausführungen ab – Regelentscheidung, auf beiden Punktfolgen ähnlich häufig |
| **Zählung** – mehr/weniger als ein Zyklus bei gültigen Punkten | 0 | 0 | 0 | keine Doppel- oder Teilzählung |
| **Winkel** | s. 7.3 | | | systematische Unterschiede je Person |
| **Zeit** | s. 7.4 | | | |
| **Perspektive** – Ansicht passt (`viewMatches`, je Bild) | 94,8 % | 93,0 % | 93,2 % | Aufstellhilfe hätte freigegeben: 80 % / 84 % / 89 % der Videos |

### 7.3 Winkel (Alternativ − MediaPipe, alle Bilder der 91 Videos)

| Größe | Rechnung | n Bilder | MAE | Bias | P95 | SD |
|---|---|---|---|---|---|---|
| Hüftwinkel | gleiche Seite | 10 401 | 8,8° | +5,7° | 29,5° | 12,1° |
| Kniewinkel | gleiche Seite | 10 401 | 13,5° | +9,9° | 52,0° | 19,4° |
| Rumpfneigung | gleiche Seite | 10 401 | 4,2° | +1,0° | 10,6° | 6,7° |
| Hüftwinkel | App (`bestAngle`) | 10 065 | 8,5° | +5,5° | 27,8° | 11,5° |
| Kniewinkel | App | 9 882 | 11,8° | +8,3° | 43,5° | 16,7° |
| Rumpfwinkel | App (eigene Definition, Vorzeichen umgekehrt) | 10 236 | 4,3° | −0,9° | 10,8° | 6,6° |

Je Person (Median der Video-MAE / Median des Video-Bias, Hüfte · Knie): S01 (44 Videos) 5,2°/+1,1° · 8,3°/+4,1° ·
S05 (30) 7,1°/+5,0° · 6,4°/+4,2° · S06 (30) 10,5°/+9,0° · 16,6°/+15,1° · **S03 (16) 26,8°/+26,8° · 50,4°/+50,2°**.
Die gepoolten Werte werden von S03 dominiert. Bei S03 zeigt MediaPipe Kniewinkelspannen von 124–155° je Video
(RTMPose 46–96°) – für eine Kreuzheben-Wiederholung unplausibel groß; welches Modell richtig liegt, ist ohne
Referenz **nicht** entscheidbar.

**Erwartete Hüftverschiebung (COCO vs. MediaPipe):** Der Bias im Hüftwinkel ist nicht konstant (S01 +1°, S06 +9°,
S03 +27°). Ein rein definitorischer Versatz müsste über Personen ähnlich sein; der Personeneinfluss überwiegt.
Der definitorische Anteil lässt sich hier nicht abtrennen und wird nicht korrigiert. Bewegungsumfang (`romDeg` des
Zählers, 67 Videos mit je 1 Wiederholung in beiden): MAE 5,9°, Bias −3,8°, P95 16°.

### 7.4 Phasen, Zeit, Geschwindigkeit (67 Videos, beide Punktfolgen genau 1 Wiederholung)

| Größe | MAE | Bias (Alt − MP) | P95 |
|---|---|---|---|
| Beginn `startT` | 70 ms | −8 ms | 170 ms |
| Umkehrpunkt `turnT` | 245 ms | +4 ms | 621 ms |
| Ende `endT` | 112 ms | +35 ms | 328 ms |
| Geschwindigkeit `speed` (°/s) | 17,1 | −4,2 | 45,0 |

Fluss gegen Zähler (MediaPipe): oberster Punkt der Fluss-Lage gegen `turnT`, n = 74: MAE 357 ms, Bias −79 ms, P95
871 ms. Die Definitionen unterscheiden sich (Fluss = Lage der bewegten Bildteile, Zähler = Winkelumkehr); nur als
Plausibilitätsprüfung brauchbar.

### 7.5 Punkte, Sichtbarkeit, Trackingverlust, Seitentausch

Punktabstand (Median je Video, dann Median, in Rumpflängen): Schulter 0,06–0,07 · Ellbogen 0,07–0,10 · Handgelenk
0,04–0,13 · Hüfte 0,10 · Knie 0,08–0,11 · Sprunggelenk 0,12 · Ferse 0,14 · Zehe 0,11–0,13. Die kameraferne Seite
(rechts) weicht stärker ab.

Sichtbarkeit (Mittel; Anteil ≥ 0,5) MediaPipe → RTMPose: Hüften 1,00; 1,00 → 0,67–0,69; 1,00 · Knie R 0,50; 0,35 →
0,69; 0,95 · Sprunggelenk R 0,57; 0,45 → 0,73; 0,95. RTMPose-Konfidenzen liegen enger um 0,6–0,8 und auch für
verdeckte Punkte meist ≥ 0,5; MediaPipe trennt sichtbar/verdeckt schärfer. Die Skalen sind nicht vergleichbar.

Trackingverlust (Bilder ohne Person): MediaPipe 7 von 10 408, RTMPose 0. Seitentausch (links/rechts vertauscht an
≥ 2 von Hüfte, Knie, Sprunggelenk): Mittel 10,9 % der Bilder, 39 Videos > 10 %, 5 > 30 %, keines > 50 %; die App
wählte in 99,1 % der Bilder dieselbe Seite. In der reinen Seitenansicht liegen linke und rechte Punkte nahe
beieinander; das Maß überschätzt dort Vertauschungen.

## 8. Laufzeit und Speicher

Gemessen auf dem geteilten Container (Intel Xeon 2,3 GHz, 4 Kerne, Last 30–60 durch parallele Agenten). Absolute
Zeiten sind deshalb Obergrenzen und nicht auf Geräte übertragbar.

| Verfahren | je Bild | je Video (≈ 110 Bilder) | Speicher (max. RSS) | 131 Videos |
|---|---|---|---|---|
| RTMPose-m + YOLOX-tiny (ORT, 2 Fäden, Detektor alle 10 Bilder) | Median 286 ms (Pose 226 ms; Detektoraufruf 402 ms) | Median 26 s | 323 MB | ≈ 66 min |
| dto. Pilot, Detektor in jedem Bild | 586–889 ms | 49–90 s | 326 MB | – |
| MediaPipe lite (R13-P, Browser, gleiche Fremdlast) | Median 161 ms | – | – | – |
| Optischer Fluss (180 px, Farnebäck + LK, 1 Faden) | Median 27 ms | Median 2,4 s | 198 MB | ≈ 5 min |
| Zählung im Browser (`wiederhole`, 3 Punktfolgen je Video) | – | < 1 s | – | ≈ 4 min |

OpenVINO f32 siehe §5.3.

## 9. Grenzen und Unabhängigkeitsgrad

| Verfahren | Unabhängigkeit von MediaPipe | Grenzen |
|---|---|---|
| RTMPose-m Halpe-26 | **hoch** bei den Punkten (anderes Modell, andere Daten, eigener Detektor); Zählregel identisch (gewollt) | keine Referenz; Gewichtsrechte ungeklärt (K2); Konfidenz ≠ MediaPipe-Sichtbarkeit (zwei Varianten); keine z-/Weltkoordinaten; COCO/Halpe-Hüfte anders definiert; Trainingsdaten (COCO u. a.) überlappen möglicherweise mit MediaPipe-Trainingsbildern → nicht vollständig unabhängig |
| Optischer Fluss (Bewegungsmaske) | **vollständig** (kein Posenmodell) | zählt Bewegung, nicht Übung; Schwellen a priori, aber nur an 1-Wiederholungs-Videos und künstlichen Kontrollen geprüft; Kamera muss ruhen; zweite bewegte Person oder Hantelscheiben im Bereich würden mitgezählt; Umkehrzeit anders definiert als im Zähler; Liegestütz/Klimmzug/Sprung ungeprüft |
| Optischer Fluss mit RTMPose-Box (`--region altpose`) | abhängig von RTMPose | nur als Option, nicht im Lauf benutzt |
| Vergleich insgesamt | – | MyDeadlift: 5 Personen, je Video 1 Wiederholung, eine Perspektive, kurze Clips → Wiederholungszahl wenig trennscharf; MediaPipe-Seite erst 91/131; Ergebnisse Stufe 4 (real, Entwicklungsdaten), keine Verallgemeinerung |

Auch zwei übereinstimmende Verfahren können gemeinsam falsch liegen (gleiche Verdeckung, gleiche Regel). Für die
Wiederholungszahl ist der Fluss das unabhängigste Verfahren; für Winkel gibt es hier keine unabhängige Referenz.

## 10. Aufruf

```bash
V=/home/user/kydon-daten/_venv-altpose/bin/python
nice -n 15 $V -I tools/motion-validation/altpose/altpose.py --datensatz mydeadlift --pilot 10   # oder --alle
nice -n 15 $V -I tools/motion-validation/optflow/optflow.py --datensatz mydeadlift --pilot 10   # oder --alle
nice -n 10 node tools/motion-validation/altpose/zaehlen.mjs --datensatz mydeadlift --r13p <R13-P>/tools/motion-validation
$V -I tools/motion-validation/optflow/kontrollen.py --datensatz mydeadlift --jedes 3
$V -I tools/motion-validation/altpose/vergleich.py --datensatz mydeadlift --name alle   # --pilot 10 --name pilot
```
