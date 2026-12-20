# R12.13 – Technologievergleich: Open-Source-Bausteine für Bewegungserkennung und Bewegungsanalyse

Stand: 20.12.2026 · Abrufdatum aller Quellen: **20.12.2026** · Autor: Recherche-Agent R12.13/R12.14
Basis: `kydon-redesign` @ `4ec35fa` · Entwicklungsstufe: **0 (Konzept/Recherche)**

Es wurde **kein Code geändert, nichts installiert, kein Modell und kein Datensatz heruntergeladen**. Gelesen wurden
Lizenzdateien, Paketverzeichnisse, Modellkarten, Dokumentationsseiten und Aufsätze. Die Größen der MediaPipe-Modelldateien
stammen aus den Kopfzeilen des Servers (nur Kopfabfrage, keine Übertragung der Datei).

Das ist **keine Rechtsauskunft** (wie `docs/referenzlizenzen.md`), sondern die Buchführung darüber, was an welcher Quelle
steht und was vor einer Nutzung geklärt werden muss.

---

## 0. Ergebnis in zehn Zeilen

1. **MediaPipe Pose Landmarker bleibt die Basis.** Apache 2.0 für Code und Modell, laut Modellkarte ausdrücklich für „Fitness and repetition counting“ vorgesehen [K-MP], 33 Punkte mit Ferse/Fußspitze, offline im Browser, schon eingebaut.
2. **Keine Alternative hat heute einen belegten Mehrwert für KYDON, der ohne Lizenzklärung zulässig wäre.** COCO-AP (RTMPose, ViTPose, YOLO) und PDJ (MediaPipe) sind nicht vergleichbar; ein unabhängiger Direktvergleich für Kraftübungen wurde nicht gefunden.
3. **Sofort und ohne neue Abhängigkeit:** die bereits gelieferten `presence`-Werte (tasks-vision 1.1.0) nutzen, `lite` gegen `full` auf echten Aufnahmen messen, One-Euro- (live) und nullphasigen Butterworth-Filter (Datei) in `src/domain` ergänzen und gegen die vorhandenen Filter messen.
4. **Aufnahmeregeln aus der Evidenz:** schräg-seitlich statt exakt seitlich [Mundt 2022], Winkel nur der kameranahen Seite [Wade 2023], ganze Person, ≤ 4 m [K-MP], möglichst ≥ 60 Bilder/s für Geschwindigkeiten [S2D, Li 2026].
5. **Mit Freigabe:** Update tasks-vision 1.1.0 → 1.5.0 (Wartung, Pose-Nutzen nicht belegt), `heavy`-Modell nur für Dateianalyse (30,7 MB), WebCodecs + mp4box.js (BSD-3) für bildgenaue Dateianalyse.
6. **RTMPose/ONNX Runtime Web erst nach Gewichtsklärung:** Code Apache 2.0/MIT, aber die Gewichte sind auf Datensätzen mit teils nicht kommerziellen Bedingungen trainiert; rtmlib verweist selbst an die Datensatzinhaber [RD-RTMLIB].
7. **Ausgeschlossen:** OpenPose (nur nicht kommerziell), Ultralytics-YOLO-Pose (AGPL inkl. Modelle), FreeMoCap (AGPL), VideoPose3D (CC BY-NC), OpenCap Monocular (PolyForm NC + SMPL), alles mit SMPL, PoseNet (abgekündigt), SORT (GPL-3), OpenPifPaf (AGPL).
8. **OpenCap, Pose2Sim, Sports2D, OpenSim** sind Labor-/Prüfstandwerkzeuge (Python, Mehrkamera, Cloud bzw. Desktop), keine App-Bausteine; nützlich als Gegenrechnung im Python-Prüfstand.
9. **Der größte Hebel ist nicht ein neues Modell, sondern echte Messung:** Alle Genauigkeitsangaben in KYDON sind bisher synthetisch (Stufe 3). Der Messplan in §9 vergleicht jede Änderung gepaart auf denselben Bildern gegen die MediaPipe-Basis.
10. **Freigaben nötig** (§10): neue Pakete und Modelldateien durch den Koordinator; Gewichts- und Datensatzlizenzen sowie Cloud-Verarbeitung durch den Betreiber (neue Punkte, nicht A1–A18).

---

## 1. Methode, Quellenlage, Grenzen

**Vorgehen.** Je Technik wurden geprüft: Lizenzdatei des Codes (Rohtext aus dem Repository), Bedingungen der Gewichte und
Trainingsdaten (Modellkarte, README, Datensatzseite), letzte Veröffentlichung (npm-/PyPI-Verzeichnis, Release-Seite,
Commit-Seite), Ergebnisqualität (Aufsatz oder Modellkarte) und unabhängige Validierung (PubMed/PMC).

**Wie verlässlich die Abrufe sind.**

| Art | Verfahren | Verlässlichkeit |
|---|---|---|
| Lizenzdateien, READMEs | Rohtext über `raw.githubusercontent.com` | wörtlich gelesen |
| Versionen, Datum, Paketgröße | JSON aus `registry.npmjs.org` und `pypi.org/pypi/<paket>/json` | wörtlich gelesen |
| Browserunterstützung | Rohdaten von MDN `browser-compat-data` | wörtlich gelesen |
| Modellkarten MediaPipe, MoveNet; Lizenz-PDFs | PDF heruntergeladen, Text extrahiert | wörtlich gelesen |
| Aufsätze | arXiv-Schnittstelle (Abstract), PubMed/PMC (Abstract/Volltext), Crossref (Metadaten) | wörtlich gelesen |
| GitHub-Webseiten (Releases, Commits), Projektseiten | Abrufwerkzeug, das Seiten **zusammenfasst** | nicht visuell gegengeprüft; als „Seite“ gekennzeichnet |

**Grenzen – bitte lesen.**

- Die GitHub-Programmierschnittstelle war gesperrt (HTTP 403). Aktivität stammt aus Commit- und Release-Seiten; bei
  einigen Seiten fehlte die Jahreszahl (dann steht „Jahr nicht angezeigt“).
- **Benchmarkmaße sind nicht austauschbar:** COCO-AP (Bildpunkte, Mehrpersonen-Bilder), PDJ (MediaPipe-Modellkarte, eigene
  Testmenge), MPJPE in mm (3D, Human3.6M) und Gelenkwinkelfehler gegen Markersysteme messen Verschiedenes. Herstellerzahlen
  sind keine unabhängige Validierung.
- **Drei Lizenzebenen:** (1) Code, (2) trainierte Gewichte, (3) Trainingsdaten. Eine Apache-2.0-Lizenz des Codes sagt
  nichts über die Gewichte; Gewichte ohne eigene Lizenzangabe erben die Unsicherheit ihrer Trainingsdaten.
- **„Nicht belegt“** heißt: nicht gefunden oder nicht abrufbar; es heißt nicht „gibt es nicht“.
- Geschwindigkeitsangaben stammen von fremder Hardware (Pixel 3, Snapdragon 865, Desktop-GPUs). Für das Zielgerät
  Pixel 10 Pro XL liegt **keine** Messung vor.

---

## 2. Ausgangslage in KYDON (Basis für jeden Vergleich)

| Baustein | Stand im Repository (`4ec35fa`) |
|---|---|
| Posenmodell | `@mediapipe/tasks-vision` **1.1.0** (`package.json`), Modelle `public/models/pose_landmarker_lite.task` (5 777 746 B) und `…_full.task` (9 398 198 B); Größen identisch mit den aktuellen Dateien des Herstellers [F-MP] |
| Ausführung | GPU-Delegat mit Rückfall auf CPU, `numPoses: 1`, Videomodus (`src/lib/pose.ts`) |
| Genutzte Werte | `x`, `y`, `visibility`. **`presence` wird geliefert, aber nicht genutzt** (Feld `presence?: number` in `node_modules/@mediapipe/tasks-vision/vision.d.ts`, Version 1.1.0). Weltkoordinaten ungenutzt (R12.4) |
| Dateianalyse | verstecktes `<video>` + `requestVideoFrameCallback`, sonst Springen in 1/30-s-Schritten; höchstens 15 s (`src/lib/videoFrames.ts`, `src/lib/videoPose.ts`) |
| Glättung | Hampel + Savitzky-Golay für ungleiche Abstände (`src/domain/smoothing.ts`, `gaitSignals.ts`), Kalman + Rauch-Tung-Striebel für den Hantelweg (`src/domain/barPath.ts`) |
| Kopfzeilen | COOP/CORP `same-origin`, **kein COEP** → Seite nicht `crossOriginIsolated` → keine WASM-Threads für Fremdlaufzeiten; CSP erlaubt `wasm-unsafe-eval`; `Permissions-Policy` sperrt Beschleunigungs- und Drehratensensor (`public/_headers`) |
| Validierung | alle Genauigkeitsangaben **synthetisch (Stufe 3)**; RTMPose/YOLOX nur im Python-Prüfstand `bewegungsanalyse/`, Gewichtslizenzen dort als „offen“ vermerkt (`docs/r11/bewegungsanalyse.md`, `bewegungsanalyse/README.md`) |

---

## 3. Quellenkürzel (alle abgerufen 20.12.2026)

**Lizenzdateien** (Rohtext `https://raw.githubusercontent.com/<Repo>/<Zweig>/LICENSE`):

| K | Repository | Ergebnis |
|---|---|---|
| L-MP | google-ai-edge/mediapipe | Apache 2.0 |
| L-TFJS / L-TFJSM | tensorflow/tfjs, tensorflow/tfjs-models | Apache 2.0 |
| L-ORT | microsoft/onnxruntime | MIT |
| L-MMP | open-mmlab/mmpose | Apache 2.0 |
| L-RTMLIB | Tau-J/rtmlib | Apache 2.0 |
| L-VIT | ViTAE-Transformer/ViTPose | Apache 2.0 (Code) |
| L-MAE | facebookresearch/mae | CC BY-NC 4.0 |
| L-DW | IDEA-Research/DWPose | Apache 2.0 |
| L-OP | CMU-Perceptual-Computing-Lab/openpose | „ACADEMIC OR NON-PROFIT ORGANIZATION NONCOMMERCIAL RESEARCH USE ONLY“ |
| L-ULT | ultralytics/ultralytics | AGPL-3.0 |
| L-MB | Walter0807/MotionBERT | Apache 2.0 (Code) |
| L-VP3D | facebookresearch/VideoPose3D | CC BY-NC 4.0 |
| L-OC | stanfordnmbl/opencap-core | Apache 2.0 |
| L-OCM | utahmobl/opencap-monocular | PolyForm Noncommercial 1.0.0 |
| L-OS | opensim-org/opensim-core | Apache 2.0 |
| L-P2S / L-S2D | perfanalytics/pose2sim, davidpagnon/Sports2D | BSD-3-Clause |
| L-FMC | freemocap/freemocap | AGPL-3.0 |
| L-CV | opencv/opencv | Apache 2.0 |
| L-BT | ifzhang/ByteTrack | MIT |
| L-STGCN | yysijie/st-gcn | BSD-artige Lizenz (CUHK) |
| L-SORT | abewley/sort | GPL-3.0 |
| L-PRAC | MiracleDance/PoseRAC | MIT |

**Verzeichnisse, Modellkarten, Dokumentation**

| K | Quelle |
|---|---|
| R-NPM | `https://registry.npmjs.org/<paket>` (Version, Datum, Lizenzfeld, entpackte Größe) |
| R-PYPI | `https://pypi.org/pypi/<paket>/json` |
| K-MP | Modellkarte „BlazePose GHUM 3D“, 16.04.2021: https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf |
| K-MN | Modellkarte MoveNet.SinglePose: https://storage.googleapis.com/movenet/MoveNet.SinglePose%20Model%20Card.pdf |
| D-MP | https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker (Seite) |
| D-MPREL | https://github.com/google-ai-edge/mediapipe/releases (Seite) |
| F-MP | Kopfabfrage `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_{lite,full,heavy}/float16/latest/…task` |
| D-ORT | https://onnxruntime.ai/docs/tutorials/web/ und …/env-flags-and-session-options.html (Seiten) |
| D-LRT | https://ai.google.dev/edge/litert/web (Seite) |
| D-ULT | https://www.ultralytics.com/license (Seite) |
| D-BCD | https://raw.githubusercontent.com/mdn/browser-compat-data/main/ (`api/VideoDecoder`, `api/VideoFrame`, `api/GPU`, `api/MediaStreamTrackProcessor`, `api/HTMLVideoElement`, `api/OffscreenCanvas`, `api/ML`, `api/BatteryManager`, `webassembly/*`) |
| D-SMPL | https://smpl.is.tue.mpg.de/modellicense.html (Seite) |
| RD-RTMPOSE | README `open-mmlab/mmpose/projects/rtmpose/README.md` |
| RD-RTMLIB | README `Tau-J/rtmlib` (Abschnitt „Commercial Use Statement“) |
| RD-VIT, RD-MB, RD-DW, RD-ULT, RD-OC, RD-FMC, RD-VP3D, RD-P2S, RD-S2D | READMEs der jeweiligen Repositories |
| S2D, P2S | https://davidpagnon.github.io/Sports2D/, https://perfanalytics.github.io/pose2sim/ (Seiten) |
| RD-PD, RD-PN | READMEs `tensorflow/tfjs-models/pose-detection`, `…/posenet` |
| A-… | arXiv-Abstracts über `export.arxiv.org`: BlazePose 2006.10204, BlazePose GHUM Holistic 2206.11678, RTMPose 2303.07399, RTMO 2312.07526, ViTPose 2204.12484, MotionBERT 2210.06551, VideoPose3D 1811.11742, YOLO-Pose 2204.06806, OpenPose 1812.08008, ST-GCN 1801.07455, PoseRAC 2303.08450, DWPose 2307.15880, OpenCap Monocular 2603.24733 |

**Unabhängige Studien** (PubMed/PMC, DOI über Crossref bestätigt):

| K | Studie |
|---|---|
| Washabaugh 2022 | Gait Posture 97:188–195, doi:10.1016/j.gaitpost.2022.08.008 |
| Needham 2021 | Sci Rep 11:20673, doi:10.1038/s41598-021-00212-x |
| Wade 2023 | PLoS One 18:e0293917, doi:10.1371/journal.pone.0293917 |
| Menychtas 2023 | Front Rehabil Sci 4:1238134, doi:10.3389/fresc.2023.1238134 |
| Mundt 2022 | Sensors 23(1):78, doi:10.3390/s23010078 |
| Uhlrich 2023 | PLoS Comput Biol 19:e1011462, doi:10.1371/journal.pcbi.1011462 (OpenCap) |
| Das 2026 | Sci Rep, doi:10.1038/s41598-026-55431-x |
| Chen 2026 | Sensors 26(21), doi:10.3390/s26216773 |
| Li 2026 | Sensors 26(5), doi:10.3390/s26051689 |
| Guo 2025 | Sci Rep 15:19961, doi:10.1038/s41598-025-02535-5 |
| Balsalobre 2015 | J Sports Sci 33:1574–1579, doi:10.1080/02640414.2014.996184 |
| Pagnon 2022 | Sensors 22(7):2712, doi:10.3390/s22072712 (nur Metadaten und Angabe der Pose2Sim-Seite gelesen) |

**Filter und Verfahren** (Metadaten über Crossref bestätigt): Casiez 2012 „1 € Filter“, CHI, doi:10.1145/2207676.2208639 ·
Savitzky & Golay 1964, Anal Chem, doi:10.1021/ac60214a047 · Kalman 1960, J Basic Eng, doi:10.1115/1.3662552 ·
Rauch 1965, AIAA J, doi:10.2514/3.3166 · Sakoe & Chiba 1978 (DTW), IEEE TASSP, doi:10.1109/TASSP.1978.1163055.
**Butterworth: keine Primärquelle abgerufen** – nur die Voreinstellung in Sports2D/Pose2Sim ist belegt (§7).

---

## 4. Posenschätzung – Vergleichstabelle

Legende Einstufung: **B** = Basis · **S** = sofort, ohne neue Abhängigkeit · **F** = nur mit Freigabe · **L** = später ·
**X** = ausgeschlossen.

| Technik | Punkte | Ergebnisqualität laut Quelle (Maß!) | Browser/mobil | Code | Gewichte / Trainingsdaten | Letzte Veröffentlichung | Einst. |
|---|---|---|---|---|---|---|---|
| **MediaPipe Pose Landmarker** (BlazePose GHUM 3D) | 33 + Weltkoordinaten (m, Ursprung Hüfte) | PDJ über 14 Regionen: lite 87,0 %, full 91,8 %, heavy 94,2 % [K-MP] | Web (WASM/GPU), Android, iOS, Python [D-MP]; Pixel 3 (TFLite nativ, nicht Browser): lite ≈ 44/49 B/s (CPU/GPU), full ≈ 18/40, heavy ≈ 4/19 [K-MP] | Apache 2.0 [L-MP] | Modellkarte: Apache 2.0; Training u. a. 30 K eingewilligte Bilder + 85 K Fitnessposen [K-MP] | npm 1.5.0 am 18.12.2026 [R-NPM]; KYDON 1.1.0 | **B** |
| MoveNet Lightning/Thunder (TF.js) | 17 (COCO, ohne Fuß) | COCO-val Einzelperson mAP: Lightning 60,5–74,4, Thunder 73,7–82,9 (je nach Hautton); „Active“-Satz 85,7–92,9 / 90,0–95,4 [K-MN] | TF.js; Chrome Intel UHD 620: 39,0 / 64,0 ms [K-MN] | Apache 2.0 [L-TFJSM] | Modellkarte: Apache 2.0; Training COCO (gefiltert) + YouTube-Fitness/Yoga/Tanz [K-MN] | `@tensorflow/tfjs` 4.22.0 (21.10.2024), `pose-detection` 2.1.3 (29.08.2023) [R-NPM] | **L** |
| PoseNet (TF.js) | 17 | – | TF.js | Apache 2.0 | – | README: „deprecated in favor of the new pose-detection package“ [RD-PN] | **X** |
| **RTMPose** (MMPose, rtmlib) | 17 / 26 (Halpe, mit Fuß) / 133 | COCO-AP: t 68,5 · s 72,2 · m 75,8 · l 76,5; Snapdragon 865 (ncnn FP16): 9,0 / 13,9 / 26,4 / 45,4 ms [RD-RTMPOSE]; m > 90 B/s auf i7-11700-CPU [A-2303.07399]. in der Pipeline-Tabelle mit leichtem Personendetektor (RTMDet-nano) Gesamt-AP nur s 68,5 · m 73,2 · l 74,2 [RD-RTMPOSE] | über ONNX Runtime Web denkbar; **braucht Personendetektor** (YOLOX/RTMDet) oder RTMO | Apache 2.0 [L-MMP, L-RTMLIB] | **keine Lizenzangabe zu Gewichten** im README; Body7 = AI Challenger, COCO, CrowdPose, MPII, sub-JHMDB, Halpe, PoseTrack18 [RD-RTMPOSE]; rtmlib: bei kommerzieller Nutzung Datensatzbedingungen prüfen und Inhaber fragen [RD-RTMLIB] | mmpose PyPI 1.3.2 (12.07.2024), letzte Commits Aug. 2025; rtmlib 0.0.16 (04.08.2026) [R-PYPI, Seite] | **F** (nach Klärung) |
| RTMO (einstufig) | 17 | 141 B/s auf V100 [A-2312.07526] | wie RTMPose, ohne Detektor | Apache 2.0 | wie RTMPose | wie mmpose | **L** |
| ViTPose | 17 / 133 | COCO-AP: S 73,8 · B 75,8 · L 78,3 · H 79,1 [A-2204.12484] | schwer (Transformer); ONNX über rtmlib | Apache 2.0 [L-VIT] | Vortraining MAE → MAE-Repository CC BY-NC 4.0 [L-MAE] | letzter Commit 25.12.2025 (Seite) | **X** |
| DWPose | 133 (Ganzkörper) | – (Destillation aus RTMPose) [A-2307.15880] | wie RTMPose | Apache 2.0 [L-DW] | COCO-WholeBody + UBody; rtmlib nennt COCO-WholeBody als nicht kommerziell [RD-RTMLIB] | – | **X** |
| OpenPose | 25 / 135 | Referenz in vielen Studien (Washabaugh 2022, Needham 2021) | Desktop (C++/CUDA) | **nur nicht kommerzielle Forschung**; Ableitungen gehören dem Lizenzgeber [L-OP] | – | v1.7.0 (Release-Seite, Jahr nicht angezeigt) | **X** |
| YOLO-Pose (Ultralytics, YOLO26-pose) | 17 | COCO mAP50-95: n 56,9 … x 71,7 [RD-ULT]; YOLO-Pose-Aufsatz 90,2 % AP50 [A-2204.06806] | ONNX/TF.js-Export | **AGPL-3.0** [L-ULT] | „All Ultralytics YOLO trained models fall under the AGPL-3.0 License by default“; geschlossene kommerzielle Nutzung nur mit Enterprise-Lizenz [D-ULT] | 8.4.250 (19.12.2026) [R-PYPI] | **X** |
| OpenPifPaf | 17 | – | Python | AGPL-3.0 [R-PYPI] | – | 0.13.11 (05.02.2023) [R-PYPI] | **X** |
| MotionBERT (2D→3D) | 17 (H36M) | MPJPE Human3.6M 39,2 mm (ohne Vortraining) / 37,2 mm (feinjustiert) [A-2210.06551] | Python/PyTorch | Apache 2.0 [L-MB] | Vortraining u. a. AMASS, Human3.6M (beide nur nicht kommerziell, siehe `referenzdatensaetze.md`) [RD-MB] | letzter Commit 14.03.2026 (Seite) | **X** |
| VideoPose3D (2D→3D) | 17 | MPJPE Human3.6M 46,8 mm [A-1811.11742] | Python | **CC BY-NC 4.0** [L-VP3D] | Human3.6M | Repository archiviert 31.10.2023 (Seite) | **X** |

**Was die Tabelle nicht sagt.** Ob RTMPose auf dem Pixel 10 Pro XL bei Kniebeugen genauer zählt oder bessere Winkel
liefert als MediaPipe, ist **nicht belegt**. In den gesichteten unabhängigen Studien (§8) wurde kein direkter Vergleich
MediaPipe ↔ RTMPose für Kraftübungen gefunden. Deshalb steht RTMPose unter „F“ mit Messpflicht, nicht unter „S“.

---

## 5. Laufzeitumgebungen und Browserfunktionen

| Technik | Version / Lizenz | Unterstützung laut MDN [D-BCD] | Bedeutung für KYDON | Einst. |
|---|---|---|---|---|
| MediaPipe Tasks Web (WASM + GPU) | 1.1.0 eingebaut; 1.5.0 aktuell, Apache 2.0, npm-Paket entpackt ≈ 69 MB (ausgeliefert werden nur WASM ≈ 13 MB + Modell) [R-NPM] | WASM-SIMD: Chrome 91, Firefox 89, Safari 16.4 | Release-Hinweise: 1.1.0 „Expose per-landmark presence scores on the Web Tasks API“; 1.2.2 „Remove non-SIMD WebAssembly builds“; 1.3.0 GPU-Segmentierungsmaske float32; 1.4.0/1.5.0 WebGPU-Punkte für andere Aufgaben (Desktop) [D-MPREL] | **B**, Update **F** |
| TensorFlow.js (+ WebGPU-Backend) | 4.22.0 vom 21.10.2024, Apache 2.0 [R-NPM] | WebGPU (`GPU`): Chrome 113 (Win/macOS/ChromeOS), Chrome Android 121, Safari 26, Firefox 141 teilweise | seit über zwei Jahren keine Veröffentlichung; nur für MoveNet nötig | **L** |
| ONNX Runtime Web | 1.31.1 vom 26.10.2026, MIT, entpackt ≈ 150 MB (Auslieferung kleiner, nicht gemessen) [R-NPM, L-ORT] | WASM-Threads: Chrome 74, Chrome Android 88, Firefox 79, Safari 15.2 – **aber nur mit `crossOriginIsolated`** [D-ORT] | WASM unterstützt alle Operatoren, GPU-Ausführer nur einen Teil; Proxy-Worker nicht mit WebGPU und nicht unter einschränkender CSP [D-ORT]. In KYDON ohne COEP nur einfädig oder WebGPU | **F** (nur mit RTMPose) |
| LiteRT.js | `@litertjs/core` 2.6.0 vom 22.10.2026, Apache 2.0, entpackt ≈ 47 MB [R-NPM] | WASM/XNNPack, WebGPU, WebNN (Doku) [D-LRT] | Alternative Laufzeit für `.tflite`-Modelle; nur sinnvoll, wenn ein Modell mit geklärter Lizenz gebraucht wird, das MediaPipe nicht abdeckt | **L** |
| WebNN (`ML`) | – | Chrome 112 **nur hinter Schalter**; Firefox, Safari nein | nicht nutzbar | **L** |
| WebCodecs (`VideoDecoder`, `VideoFrame`) | Browser | Chrome 94, Firefox 130 (nicht Firefox Android), Safari 16.4 | bildgenaues, schneller-als-Echtzeit-Dekodieren gewählter Dateien; braucht Demuxer (mp4box.js) | **F** |
| mp4box.js | `mp4box` 2.6.0 vom 20.11.2026, BSD-3, entpackt ≈ 2,5 MB [R-NPM] | – | MP4-Container zerlegen für WebCodecs | **F** |
| `requestVideoFrameCallback` | Browser | Chrome 83, Firefox 132, Safari 15.4 | heute im Einsatz; Bilder können bei Last übersprungen werden | **B** |
| `MediaStreamTrackProcessor` | Browser | Chrome 94 (teilweise), Safari 18, Firefox nein | Kamerabilder direkt als `VideoFrame`; kein belegter Vorteil gegenüber dem heutigen Weg | **L** |
| `OffscreenCanvas` | Browser | Chrome 69, Firefox 105, Safari 16.4 | Voraussetzung, um Analyse in einen Worker zu verlegen (ob MediaPipe Tasks im Worker läuft: hier nicht geprüft) | **L** |
| OpenCV.js | inoffizielles Paket `@techstark/opencv-js` 5.0.0-release.1 vom 24.06.2026, Apache 2.0, entpackt ≈ 14,7 MB [R-NPM]; offizielle Doku nicht abrufbar (403) | – | kein konkreter Bedarf: Kalman/RTS, Savitzky-Golay, Hampel sind schon in `src/domain` | **X** (derzeit) |
| `BatteryManager` | Browser | Chrome 38, Firefox 43, **Safari nein** | grobe Energiemessung im Prüfmodus nur auf Android | Messhilfe |

---

## 6. Biomechanik-Werkzeuge

| Werkzeug | Was es ist | Evidenz | Lizenz Code | Abhängigkeiten / Gewichte | Aktivität | Bedeutung für KYDON | Einst. |
|---|---|---|---|---|---|---|---|
| **OpenCap** | Web-App + Cloud: ≥ 2 iOS-Geräte, Kalibrierung, Pose (OpenPose oder HRNet), Markeraugmentierung, OpenSim | 10 Gesunde, Gehen/Kniebeuge/Aufstehen/Drop-Jump, 2 iPhones: Gelenkwinkel MAE 4,5°, Bodenreaktionskraft 6,2 % KG, Gelenkmomente 1,2 % KG·KH; Aufnahmen 720×1280, 60 Hz [Uhlrich 2023] | Apache 2.0 [L-OC] | lokale Pipeline braucht CUDA-GPU und OpenPose (nicht kommerziell) [RD-OC] | letzter Commit 06.10.2026 (Seite) | **Laborreferenz**, kein App-Baustein: Videos gehen in die Cloud (widerspricht Gerät-zuerst ohne ausdrückliche Einwilligung) | **L** (nur Prüfstand, Betreiberentscheid) |
| OpenCap Monocular | eine Kamera, WHAM-basiert | 4,8° MAE Rotationen, 3,4 cm Beckenverschiebung [A-2603.24733] | **PolyForm Noncommercial 1.0.0** [L-OCM] | SMPL: nur nicht kommerzielle Forschung [RD-OCM, D-SMPL] | 2026 | – | **X** |
| OpenSim | Muskel-Skelett-Simulation | etablierter Laborstandard | Apache 2.0 [L-OS] | Python-Anbindung; keine WASM-Ausgabe gefunden | 4.6 (Release-Seite, Jahr nicht angezeigt) | nur Prüfstand (Gegenrechnung) | **L** |
| Pose2Sim | Mehrkamera → 3D → OpenSim | Seite nennt für Pagnon 2022 Unterkörperwinkel 1,9–5,3° (Vergleichsgrundlage laut Seite nicht markerbasiert; Originalarbeit nicht gelesen) [P2S] | BSD-3 [L-P2S] | Standardmodell RTMPose-m Body7-Halpe26 + YOLOX (ONNX) → erbt die Gewichtsfrage; Ganzkörpermodell „restricted to non-commercial use only“ [RD-P2S] | 0.10.51 (08.12.2026) [R-PYPI] | Prüfstand | **L** |
| **Sports2D** | eine Kamera, 2D-Winkel, Python | Validierungsliste der Seite, z. B. Wade 2023 (methodisch gleichwertig ohne Markeraugmentierung): Versatz Knöchel −8,8°, Knie 1,5°, Hüfte −4,1° [S2D] | BSD-3 [L-S2D] | wie Pose2Sim (RTMPose via rtmlib) | 0.8.35 (25.11.2026) [R-PYPI] | **nächstverwandter Ansatz zu KYDON**; im Python-Prüfstand als unabhängige Gegenrechnung der Winkel auf denselben Aufnahmen | **L** |
| FreeMoCap | Mehrkamera-Desktop-Mocap | – | **AGPL-3.0** (andere Bedingungen auf Anfrage) [L-FMC] | – | 1.8.2 (22.04.2026) [R-PYPI] | – | **X** |

---

## 7. Signalverarbeitung, Verfolgung, zeitliche Klassifikation

### 7.1 Filter

| Verfahren | Quelle | In KYDON | Eignung | Einst. |
|---|---|---|---|---|
| Hampel (Ausreißer) | Sports2D/Pose2Sim-Voreinstellung vor jedem Filter [RD-S2D] | ja (`smoothing.ts`, `gaitSignals.ts`) | bleibt | **B** |
| Savitzky-Golay (ungleiche Abstände) | Savitzky & Golay 1964 | ja | Datei und Rückschau | **B** |
| Kalman + RTS-Glätter | Kalman 1960, Rauch 1965 | ja (`barPath.ts`) | Hantelweg; Sports2D bietet Kalman als Alternative | **B** |
| **One-Euro-Filter** | Casiez 2012 (CHI) | nein | **live**: wenig Verzögerung bei schneller, starke Glättung bei langsamer Bewegung; Sports2D-Voreinstellung bei Wahl: Grenzfrequenz 4,0, β 1,5 [RD-S2D] (Startwerte, keine Norm) | **S** |
| **Butterworth, nullphasig (vor- und rückwärts)** | Primärquelle **nicht abgerufen**; Sports2D/Pose2Sim-Voreinstellung 6 Hz, 4. Ordnung [RD-S2D] | nein | **Datei**: Standard der Biomechanik-Werkzeuge; braucht gleichmäßige Abtastung → nach WebCodecs oder nach Neuabtastung | **S** |
| GCV-Spline, LOESS, Gauß, Median | in Sports2D wählbar [RD-S2D] | nein | kein belegter Vorteil für KYDON | – |

Hinweise aus der Evidenz: Ableitungen (Geschwindigkeit, Beschleunigung) aus Posendaten sind deutlich unsicherer als
Positionen – bei 25 Hz r = 0,583–0,867 für Geschwindigkeit und 0,232–0,677 für Beschleunigung gegen Vicon, Positionen
r = 0,916–0,994 [Li 2026, RTMPose, 6 Kameras, 6-Hz-Tiefpass]. Sports2D: „Framerates below 60 Hz lead to accuracy drops,
especially for fast motions“ [RD-S2D]. Folge für R12.10–R12.12: Geschwindigkeits- und Sprungwerte aus Posen nur mit hoher
Bildrate und eigener Validierung (Stufe 5).

### 7.2 Personenverfolgung

| Verfahren | Lizenz | Bewertung | Einst. |
|---|---|---|---|
| SORT | GPL-3.0 [L-SORT] | Copyleft, für eine geschlossene App ungeeignet | **X** |
| ByteTrack | MIT [L-BT] | braucht Mehrpersonen-Detektor; Overhead ohne Nutzen bei `numPoses: 1` | **L** |
| Eigene Zuordnung (Rumpfgröße, Lage, Sprung zum Vorbild) | – | reicht für „eine Person, Wechsel erkennen und warnen“ (R12.4); MediaPipe-Modellkarte nennt mehrere Personen ausdrücklich „out of scope“ [K-MP] | **S** |

### 7.3 Zeitliche Bewegungsklassifikation und Wiederholungszählung

| Verfahren | Quelle / Lizenz | Bewertung | Einst. |
|---|---|---|---|
| **DTW gegen Vorlagen** (Gelenkwinkelkurven) | Sakoe & Chiba 1978; Anwendung BlazePose + KNN + verbessertes DTW: 98,33 % (Eigenangabe unter eigenen Bedingungen) [Guo 2025] | ohne Trainingsdaten fremder Herkunft umsetzbar; Vorlagen aus eigenen, eingewilligten Aufnahmen; liefert auch eine Ablehnung („keine bekannte Übung“) für die Verwechslungsmatrix R12.3 | **S** |
| ST-GCN | BSD-artig [L-STGCN]; A-1801.07455 | braucht großen gelabelten Datensatz mit kommerziell nutzbarer Lizenz (fehlt, siehe `referenzdatensaetze.md`) | **L** |
| PoseRAC | MIT [L-PRAC]; OBO 0,56 gegen TransRAC 0,29 auf RepCount [A-2303.08450] | Training auf RepCount (YouTube-Videos, Lizenz nicht angegeben) | **L** |
| TransRAC, RepNet | Lizenzlage nicht eindeutig geprüft; Datensätze aus YouTube | Video-Modelle, schwer, nicht offline-tauglich auf dem Gerät belegt | **X** (derzeit) |

---

## 8. Unabhängige Evidenz zur Genauigkeit markerloser Verfahren

| Studie | Aufbau | Ergebnis (wörtlich aus Abstract/Volltext) | Bedeutung für KYDON |
|---|---|---|---|
| Washabaugh 2022 | 32 Gesunde, Gehen, Sagittalvideo; OpenPose, MoveNet Lightning/Thunder, DeepLabCut gegen Markersystem | Hüfte: OpenPose 3,7 ± 1,3°, MoveNet Thunder 4,6 ± 1,8° (am genauesten) | MoveNet bringt gegenüber etablierten Verfahren keinen Genauigkeitsvorteil; MediaPipe nicht geprüft |
| Needham 2021 | Gehen, Laufen, Springen; OpenPose, AlphaPose, DeepLabCut, Mehrkamera 200 Hz | systematische Abweichung Hüfte/Knie ≈ 30–50 mm, vermutlich wegen Fehlbeschriftung der Trainingsdaten | Hüft- und Kniepunkte sind keine anatomischen Gelenkzentren → Winkel tragen einen Versatz |
| Wade 2023 | 15 Gesunde, Gehen, je eine Kamera frontal und seitlich | verdeckte Seite: Streuung und Übereinstimmungsgrenzen doppelt so groß; frontal Bias/LoA −4,6–1,6 ± 3,7–4,2°; Knöchel ± 12° „too high for practical applications“ | **Winkel nur der kameranahen Seite auswerten; Knöchelwinkel nicht bewerten** |
| Menychtas 2023 | Ältere, Laufband; OpenPose und MediaPipe gegen Vicon und Kinovea | Tracking vergleichbar mit Markersystem, aber Schwächen bei Gelenken mit kleiner Bewegung (Knöchel) | MediaPipe grundsätzlich brauchbar, Knöchel kritisch |
| Mundt 2022 | AlphaPose, BlazePose, OpenPose; verschiedene Bewegungen und Blickwinkel | Erkennungsquote von BlazePose „distinctly lower“; alle besser in Bildmitte und quasi-sagittal (leicht von vorn/hinten) als exakt seitlich | **Kamera leicht schräg statt exakt seitlich**, Person mittig; Erkennungsquote ist eine Pflichtkenngröße |
| Das 2026 | MediaPipe 0.8.9.1 full + Fuzzy-System, eine Kamera, 14 Personen, 3 Übungen gegen 14-Kamera-Markersystem | ICC 0,005–0,68 (Bewegungsumfang) | Bewegungsumfang aus einer Kamera nicht als klinischer Messwert ausgeben |
| Chen 2026 | 3 Kameras MediaPipe gegen Vicon, Kniebeuge und Ausfallschritt, 6 Personen | Gelenkposition 45,4 mm (Mittel der Versuchsmediane), Segmentorientierung 9,6°, Gelenkwinkel 6,4° (Mittelwerte) | selbst mit drei Kameras einige Grad Fehler |
| Li 2026 | RTMDet-RTMPose, 6 Kameras 25 Hz, Basketball | Positionen gut, Geschwindigkeit/Beschleunigung deutlich schlechter (siehe §7.1) | Geschwindigkeiten nur mit hoher Bildrate |
| Uhlrich 2023 | OpenCap, 2 iPhones, 10 Gesunde | Winkel MAE 4,5° | Obergrenze dessen, was mit **zwei** kalibrierten Kameras plus Biomechanikmodell erreicht wurde |
| Guo 2025 | BlazePose + KNN + DTW | 98,33 % Bewertung/Zählung (Eigenangabe) | Zählung über DTW ist machbar; Zahl nicht auf KYDON übertragbar |
| Balsalobre 2015 | Sprung-App (Videobilder, Flugzeit) gegen Kraftmessplatte | ICC 0,997, Bias 1,1 ± 0,5 cm | bildgenaue Zeitstempel haben direkten Wert für die Sprungdiagnostik (R12.12); Bildrate der Studie hier nicht geprüft |

**Folgerung.** Für die Zählung ist MediaPipe laut Hersteller vorgesehen und durch Anwendungsstudien gestützt. Für
Gelenkwinkel aus **einer** Kamera liegen die belegten Fehler unter guten Bedingungen im Bereich einiger Grad (kameranahe
Seite, Sagittalebene) und deutlich darüber für Knöchel, verdeckte Seite und Frontalebene. Jede Technikbewertung (R12.8)
mit Winkelschwellen muss diesen Fehler berücksichtigen; eine Schwelle kleiner als der Messfehler ist nicht aussagefähig
(sinngemäß Regel 7, `src/domain/change.ts`).

---

## 9. Empfehlung und Messplan gegen die MediaPipe-Basis

### 9.1 Grundsatz

- **Basis** = Stand `4ec35fa`: tasks-vision 1.1.0, `lite` live, `lite`/`full` für Dateien, vorhandene Filter.
- **Gepaart messen:** dieselben Bilder, dieselbe Auswertung; es wechselt genau ein Baustein.
- **Annahmeregel vorab festlegen** (R12.3 bzw. Koordinator, *bevor* gemessen wird): Primärkenngröße, Mindestvorteil,
  Toleranz der Nebenkenngrößen. Übernommen wird nur, wenn das 95-%-Konfidenzintervall der gepaarten Differenz
  (Bootstrap über Personen und Sätze) den Mindestvorteil übersteigt und keine Nebenkenngröße ihre Toleranz verletzt.
- **Stufen getrennt berichten:** synthetisch (3) ≠ reale Aufnahmen (4) ≠ unabhängige Referenz (5) ≠ Zielgerät unter
  Zielbedingungen (6). Kein Ergebnis wird auf andere Geräte übertragen, ohne dort zu messen.
- **Synthetische Daten (R12.3) taugen nur für Bausteine *hinter* dem Posenmodell** (Filter, Zählung, Klassifikation).
  Synthetische Landmarkenreihen umgehen das Modell und können Posenmodelle nicht vergleichen.

### 9.2 Material

| Stufe | Material | Herkunft (R12.3) |
|---|---|---|
| 3 | synthetische Bewegungsbibliothek (R12.3) | `synthetisch` |
| 4 | eigene Aufnahmen auf dem Pixel 10 Pro XL über den Echtgeräte-Prüfmodus (R12.17); Personen mit Einwilligung; Analyse derselben Datei über die Dateianalyse (`src/lib/videoPose.ts`), damit jeder Kandidat exakt dieselbe Datei sieht | `real` |
| 5 | unabhängige Referenz: manuelle Zählung, doppelte Annotation von Schlüsselbildern (Umkehrpunkte, Winkel der kameranahen Seite), wo vorhanden Kontaktmatte/Kraftmessplatte (Flugzeit), Linear-Encoder (Hantelgeschwindigkeit); externe Bewegungskurven aus offenen Datensätzen nur für Algorithmen hinter dem Modell (`referenzdatensaetze.md`) | `referenz` |

Prüfmatrix (Startvorschlag, kein Normwert): Übungen Kniebeuge, Liegestütz, Ausfallschritt, Kreuzheben, Hampelmann,
Strecksprung, Laufen (Laufband oder Gerade) × Blickwinkel frontal / schräg (≈ 30–45°) / seitlich × Abstand 2 / 3 / 4 m
(4 m = Grenze laut Modellkarte) × Licht hell / Innenraum abends × Kleidung eng / weit × Störung keine / zweite Person
geht durchs Bild / Gliedmaße verlässt das Bild. Umfang je Zelle legt R12.3 fest.

Datenschutz: Aufnahmen nur mit Einwilligung der gefilmten Person, nur lokal, Speicherung im Prüfmodus nur nach
ausdrücklicher Aktivierung, keine automatische Übertragung, Löschung nach Auswertung. Weitergegeben werden Kennzahlen,
nicht Videos.

### 9.3 Kenngrößen

| Kenngröße | Definition | Messweg |
|---|---|---|
| Erkennungsquote | Anteil Bilder mit Pose; je Gelenk Anteil mit `presence`/`visibility` ≥ Schwelle | Prüfmodus-Protokoll |
| Aussetzer | Anzahl Lücken länger als N Bilder (N vorab) | Protokoll |
| Zittern | Standardabweichung der Gelenkposition in Ruhephasen, normiert auf Rumpflänge; Winkelzittern in Grad | Protokoll, Ruhephasen annotiert |
| Seitentausch | Anteil Bilder mit vertauschtem links/rechts gegen Annotation | Annotation |
| Zählung | \|gezählt − manuell\| je Satz; Anteil exakt richtiger Sätze; OBO (wie TransRAC/PoseRAC) | manuelle Zählung |
| Fehlzählung bei Nicht-Übung | Zählungen bei Gehen, Aufräumen, Trinken (Negativprüfung R12.3) | Negativaufnahmen |
| Gelenkwinkel | MAE, Bland-Altman-Bias und Übereinstimmungsgrenzen gegen annotierte Schlüsselbilder (2D, kameranahe Seite) | Annotation |
| Zeitpunkte | Abweichung erkannter Umkehrpunkte in ms | Annotation |
| Laufzeit | ms je Bild (Median, 95. Perzentil); effektive Bildrate live; Zeit bis zur ersten Pose (kalt/warm); übertragene Bytes | Prüfmodus |
| Speicher | JS-Heap und Tab-Speicher über 10 min (Anstieg = Leck, Bezug R12.16) | Chrome-Remote-Debugging am Pixel |
| Energie/Wärme | Akkustand vor/nach 10 min Dauerbetrieb (feste Helligkeit, Flugmodus, 3 Wiederholungen); Bildrate Minute 10 gegen Minute 1 (Drosselung) | `BatteryManager` (nur Android) bzw. Systemanzeige |
| Determinismus (Datei) | zweimal dieselbe Datei → gleiche Bildanzahl, gleiche Zeitstempel, gleiche Zählung | Dateianalyse |

### 9.4 Maßnahmen – sofort, zulässig, ohne neue Abhängigkeit

| # | Maßnahme | Mehrwert-Hypothese | Primärkenngröße | Nebenkenngrößen | Material | Paket |
|---|---|---|---|---|---|---|
| S1 | `presence` zusätzlich zu `visibility` auswerten (Gelenk außerhalb des Bildes ≠ verdeckt) | weniger Fehlzählungen und falsche Winkel, wenn Gliedmaßen das Bild verlassen | Fehlzählungen in Zellen „Gliedmaße verlässt das Bild“ | Erkennungsquote, Zählung sonst | Stufe 4 | R12.4 / R12.17 (`src/lib/pose.ts`) |
| S2 | `lite` gegen `full` auf denselben Dateien (beide Modelle liegen im Repository) | `full` genauer (PDJ 91,8 vs. 87,0 % laut Hersteller) bei vertretbarer Zeit | Winkel-MAE, Zittern | ms je Bild, Zählung | Stufe 4/5 | R12.4 |
| S3 | One-Euro-Filter (live) und nullphasiger Butterworth (Datei) als reine Funktionen in `src/domain`, Vergleich gegen Hampel+SG und Kalman/RTS | weniger Zittern bei geringerer Verzögerung (live); glattere Ableitungen (Datei) | Zittern bei gleicher Umkehrpunkt-Verzögerung | Zählung, Geschwindigkeitsfehler | Stufe 3, dann 4 | R12.4 (Filter), R12.11 |
| S4 | DTW-Vorlagenvergleich für Übungserkennung und Ablehnung „keine Übung“ | weniger Verwechslungen in der Verwechslungsmatrix | Fehlklassifikationen | Rechenzeit | Stufe 3, dann 4 | R12.2 / R12.3 |
| S5 | Personenzuordnung über Rumpfgröße/Lage, Warnung bei Wechsel | kein Weiterzählen auf einer zweiten Person | falsche Zählungen in Zelle „zweite Person“ | Aussetzer | Stufe 4 | R12.4 |
| S6 | Aufnahmeregeln in die Kameraführung (schräg-seitlich, kameranahe Seite, ganze Person, ≤ 4 m, ≥ 60 B/s wo möglich) | belegt durch Mundt 2022, Wade 2023, K-MP, S2D | Erkennungsquote nach Blickwinkel | Winkel-MAE | Stufe 4 | R12.5 / R12.7 |

### 9.5 Maßnahmen – nur mit Freigabe des Koordinators

| # | Vorschlag | Version / Lizenz Code / Lizenz Gewichte / Größe | Mehrwert-Hypothese | Messung (gegen Basis) |
|---|---|---|---|---|
| F1 | `@mediapipe/tasks-vision` 1.1.0 → 1.5.0 | 1.5.0 vom 18.12.2026 / Apache 2.0 / Modelle unverändert / WASM-Größe vor Freigabe messen | Wartung, Fehlerbehebungen; **Pose-spezifischer Nutzen in den Release-Hinweisen nicht belegt**; nicht-SIMD-Bau entfällt (betrifft nur Browser ohne WASM-SIMD; KYDON kopiert ohnehin nur den SIMD-Bau, `vite.config.ts`) | Regressionsvergleich: dieselben Dateien, Landmarkenabweichung, Zählung, ms je Bild; Annahme bei „nicht schlechter“ |
| F2 | Modell `pose_landmarker_heavy.task` nur für die Dateianalyse | float16 „latest“ / Apache 2.0 (Modellkarte) / 30 664 242 B [F-MP] | höhere Genauigkeit (PDJ 94,2 %) dort, wo Zeit keine Rolle spielt; live ungeeignet (Pixel 3, TFLite nativ: ≈ 4 B/s CPU, ≈ 19 B/s GPU) | wie S2, zusätzlich Ladezeit und Speicher; Offline-Cache-Größe |
| F3 | WebCodecs + `mp4box` für die Dateianalyse (Rückfall auf heutigen Weg) | `mp4box` 2.6.0 / BSD-3 / – / entpackt 2,5 MB | jedes Bild genau einmal, echte Zeitstempel, auch Zeitlupe (120/240 B/s), schneller als Echtzeit; Voraussetzung für Butterworth ohne Neuabtastung und für Flugzeiten | Determinismus, analysierte Bilder / Bilder im Container, Bearbeitungszeit je Videosekunde; Pixel 10 Pro XL und ein iPhone (Safari ≥ 16.4) |
| F4 | ONNX Runtime Web + RTMPose-s/m (+ Detektor oder RTMO) | ORT 1.31.1 / MIT / Gewichte **ungeklärt** / entpackt 150 MB (Auslieferung kleiner, messen) | evtl. stabilere Punkte, Fußpunkte (Halpe26); **erst nach Lizenzklärung (§10)**. Vorstufe ohne App-Änderung: Vergleich im Python-Prüfstand, der rtmlib bereits nutzt – auch dort gilt die Gewichtsfrage für die interne Bewertung | wie S2 auf identischen Bildern; ms je Bild einfädig-WASM und WebGPU; Übernahme nur bei Vorteil über der Messstreuung **und** Zielbildrate aus R12.5 |

### 9.6 Später

LiteRT.js (nur bei Bedarf an einem `.tflite`-Modell mit geklärter Lizenz) · MoveNet (Apache 2.0, aber 17 Punkte ohne
Fuß, TF.js seit Oktober 2024 ohne Veröffentlichung, Genauigkeit laut Washabaugh 2022 nicht besser) · RTMO · ByteTrack ·
ST-GCN/PoseRAC (erst mit kommerziell nutzbarem Trainingsdatensatz) · Sports2D/Pose2Sim/OpenSim als Gegenrechnung im
Python-Prüfstand · OpenCap als Laborreferenz für interne Validierungstermine (Cloud-Upload, nur mit Einwilligung und
Betreiberentscheid) · WebNN (erst ohne Schalter) · Analyse im Worker mit `OffscreenCanvas` (zuerst prüfen, ob MediaPipe
Tasks dort läuft).

### 9.7 Ausgeschlossen

| Technik | Grund |
|---|---|
| OpenPose | Lizenz nur für nicht kommerzielle Forschung; Ableitungen gehören dem Lizenzgeber [L-OP] |
| Ultralytics YOLO-Pose (alle Versionen) | AGPL-3.0 für Code **und** trainierte Modelle; geschlossene Nutzung nur mit kostenpflichtiger Enterprise-Lizenz [L-ULT, D-ULT] |
| FreeMoCap | AGPL-3.0, Desktop-Mehrkamera [L-FMC] |
| OpenPifPaf | AGPL-3.0, seit 2023 keine Veröffentlichung [R-PYPI] |
| VideoPose3D | CC BY-NC 4.0, archiviert [L-VP3D] |
| MotionBERT-Gewichte | Vortraining auf nicht kommerziellen Datensätzen (AMASS, Human3.6M) [RD-MB] |
| ViTPose-Gewichte | MAE-Vortraining CC BY-NC 4.0 [L-MAE]; zudem schwer |
| DWPose / Ganzkörpermodelle | COCO-WholeBody laut rtmlib nicht kommerziell [RD-RTMLIB]; Pose2Sim: Ganzkörpermodell „restricted to non-commercial use only“ [RD-P2S] |
| OpenCap Monocular, alle SMPL-basierten Verfahren | PolyForm Noncommercial bzw. SMPL nur nicht kommerzielle Forschung [L-OCM, D-SMPL] |
| OpenCap als Produktbaustein | Videos werden in der Cloud verarbeitet; lokale Pipeline mit OpenPose [Uhlrich 2023, RD-OC] |
| PoseNet | vom Hersteller abgekündigt [RD-PN] |
| SORT | GPL-3.0 [L-SORT] |
| OpenCV.js (derzeit) | kein Bedarf; inoffizielles Paket ≈ 14,7 MB |

---

## 10. Freigaben und Klärungen (wer, was)

| Nr. | Was | Wer | Hängt daran |
|---|---|---|---|
| K1 | neue npm-Pakete F1, F3, F4 und Modelldatei F2 | Koordinator | Umsetzung F1–F4 |
| K2 | Nutzungsrechte an RTMPose-/YOLOX-Gewichten (Body7-Datensätze, HumanArt) – auch für die **interne** Bewertung im Python-Prüfstand, da R11 dort bereits damit gerechnet hat | Betreiber, ggf. Rechtsberatung; Anfrage an Datensatzinhaber wie von rtmlib empfohlen | F4, Prüfstandsvergleich |
| K3 | Cloud-Verarbeitung von Prüfvideos (OpenCap) für interne Validierungstermine | Betreiber (Datenschutz, Einwilligung) | OpenCap als Referenz |
| K4 | COEP-Kopfzeile (nur falls F4 mehrfädig laufen soll): Folgen für fremde Ressourcen vorher prüfen | Koordinator | F4-Geschwindigkeit |

Diese Punkte sind **neu** und nicht Teil von A1–A18; sie nehmen keine zurückgestellte Entscheidung vorweg.

---

## 11. Nachprüfen bei

- jeder neuen `@mediapipe/tasks-vision`-Version: Release-Hinweise auf Pose-Änderungen lesen [D-MPREL];
- neuer MediaPipe-Modellkarte (bisher 16.04.2021) oder neuen `.task`-Dateien (Größe/Datum über Kopfabfrage [F-MP]);
- Antwort zu K2 (Gewichtslizenzen) – dann F4 neu bewerten;
- WebNN ohne Schalter in Chrome/Safari [D-BCD];
- Ergebnissen der ersten Stufe-4-Messung (R12.17) – dann diese Datei um gemessene Zahlen ergänzen und Einstufungen
  überprüfen.
