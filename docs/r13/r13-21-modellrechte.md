# R13.21-R – Rechte und lokale Ausführbarkeit der Posenmodelle

Stand 20.12.2026. Auftrag: [auftrag-r13-20.md](auftrag-r13-20.md), Abschnitt «Ergänzung R13.21» (P1 ViTPose+ Small
und LiteHRNet; dazu kompakt MoveNet, MediaPipe, BlazePose GHUM, RTMPose, YOLO-Pose, OpenPose, PoseNet).
Reine Recherche: **keine Gewichte geladen, nichts ausgeführt, keine Konten, keine Anfragen an Rechteinhaber.**
Ergänzt [docs/r12/technologievergleich.md](../r12/technologievergleich.md) §3–§5, §9 und
[vergleichsverfahren.md](vergleichsverfahren.md) §1.2; Gewichtsliste RTMPose: `tools/motion-validation/altpose/gewichte.json`.

**Keine Rechtsberatung.** Die Spalte «kommerziell» gibt wieder, was die Primärquellen wörtlich sagen. Ob ein Gewicht
die Bedingungen seiner Trainingsdaten «erbt», ist eine Rechtsfrage und bleibt Betreiberentscheidung (K2,
`technologievergleich.md` §10).

## Kurzfassung

- **Neu und belastend für alles mit MPII im Training** (RTMPose Body7, ViTPose/ViTPose+ mit «COCO+AIC+MPII»,
  LiteHRNet-MPII): Die MPII-Downloadseite sagt wörtlich «Commercial use is not allowed due to the fact that the
  authors do not have the copyright for the images themselves.» [D-MPII]. Die Hugging-Face-Karte der ViTPose-Portierung
  behauptet dagegen «MPII dataset is under the BSD license» [HF-VPS] – das ist nur die halbe Wahrheit.
- **ViTPose+ Small: kommerziell nein** nach Wortlaut der Quellen. Trainiert auf COCO + AIC + MPII + AP-10K +
  APT-36K + **COCO-WholeBody** [RD-VIT]. COCO-WholeBody: «**ONLY** for research and non-commercial use» [RD-CWB].
  Nach einem Nutzerbericht in rtmlib-Issue #65 (30.03.2026) haben die COCO-WholeBody-Autoren geantwortet, darauf
  trainierte MMPose-Modelle «can't be used for commercial purposes directly» [I-RTM65] (Bericht Dritter, nicht
  selbst geprüft). Die Angabe «License: Apache-2.0» auf Hugging Face stammt von der Portierung in `transformers`,
  nicht von einer Rechteeinräumung der Datensatzinhaber.
- **LiteHRNet (COCO): kommerziell ungeklärt, aber der rechtlich sauberste neue Kandidat.** Code Apache-2.0, keine
  ausdrückliche Gewichtslizenz, trainiert **nur auf COCO train2017 ohne Vortraining** (`load_from = None`,
  `pretrained=None`) [RD-LHR, C-LHR]. COCO: Annotationen CC BY 4.0, Bilder nach Flickr-Bedingungen, «The users of the
  images accept full responsibility» [D-COCO]. Keine nicht-kommerzielle Klausel in der Trainingskette gefunden.
  Sicher ladbare Exporte (ONNX/TFLite, 4,49 MB) gibt es von Qualcomm AI Hub [HF-QLHR].
- **MoveNet Lightning/Thunder und MediaPipe Pose Lite/Full/Heavy: kommerziell ja.** Beide Modellkarten tragen die
  ausdrückliche Angabe «Licensed Under Apache License, Version 2.0» [K-MN, K-MP]. Das ist die einzige Gruppe mit
  **ausdrücklicher Gewichtslizenz des Herstellers**.
- **Nein:** YOLO-Pose (AGPL-3.0 auch für trainierte Modelle), OpenPose (nur nicht kommerzielle Forschung), Sapiens
  (CC BY-NC 4.0), YOLO-NAS-Pose (Deci-Lizenz ohne Produktionsnutzung). PoseNet: rechtlich frei, aber abgekündigt.
- **Für H:** ausführen MoveNet, MediaPipe; LiteHRNet unter demselben K2-Vorbehalt wie RTMPose (nur intern, Ergebnis
  kennzeichnen); ViTPose+ Small **nicht** ausführen (siehe §5).

## 1. Modelltabelle

Abgerufen alle am **20.12.2026**. Kürzel in eckigen Klammern → §6. «ohne» = keine ausdrückliche Lizenz für die
Gewichtsdatei auffindbar. Formate: **pickle** = PyTorch-`.pth`/`.pt` (beim Laden wird Code ausgeführt → **Risiko,
nicht laden**); ONNX, TFLite, safetensors sind reine Datenformate.

| Modell | Code-Lizenz | Gewichts-Lizenz | Trainingsdaten (Vortraining) | Kommerziell in bezahlter App | Formate | Browser | Größe | Mobile Laufzeit (Primärquelle) |
|---|---|---|---|---|---|---|---|---|
| **ViTPose+ Small** (ViTPose++-S) | Apache-2.0 [L-VIT]; `transformers`-Portierung Apache-2.0 | **ohne** im Original (OneDrive-Links, keine Lizenzangabe) [RD-VIT]; HF-Karte «license: apache-2.0» durch die Portierer [HF-VPS] | COCO + AIC + MPII + AP-10K + APT-36K + COCO-WholeBody [RD-VIT]; ViTPose-Backbones «initialized with MAE pre-trained weights» [A-VIT] | **nein** (COCO-WholeBody nur nicht kommerziell; MPII «Commercial use is not allowed») | Original: `.pth` (pickle, OneDrive) · HF: safetensors 132,6 MB [HF-VPS-T] · ONNX fp32 132,9 / fp16 66,6 / int8 42,1 / q4 31,4 / q4f16 23,4 / bnb4 29,5 MB [HF-VPS-ONNX] · easy_ViTPose: `.pth` + ONNX [HF-EASY] | ja, technisch: ONNX-Fassung für `transformers.js` (4.3.2, Apache-2.0, ViTPose unterstützt) → ONNX Runtime Web WASM/WebGPU [RD-TJS] – **nicht gemessen** | ≈ 33 M Parameter (abgeleitet aus 132,6 MB float32; 6 Experten-Köpfe, `num_experts: 6` [HF-VPS-C]) | **nicht belegt** (keine Primärquelle gefunden) |
| ViTPose-S (nur COCO, mmpose) | Apache-2.0 [L-MMP] | ohne | COCO; Vortraining `mae_pretrain_vit_small_20230913.pth` [C-VITS] (MAE-Repo: CC BY-NC 4.0 [L-MAE]; Datensatz des Vortrainings im Aufsatz nicht ausdrücklich genannt, Standard dort ImageNet [A-VIT]) | **ungeklärt** (Vortrainingskette) | `.pth` (pickle) | über eigenen ONNX-Export denkbar, nicht vorhanden | ≈ 24 M (nicht geprüft) | nicht belegt |
| **LiteHRNet-18/30 (COCO)** | Apache-2.0 [L-LHR, L-MMP] | **ohne** (Google Drive/OneDrive bzw. `download.openmmlab.com`) [RD-LHR, MZ-LHR] | **nur COCO train2017**, ohne Vortraining (`pretrained=None`, `load_from = None`) [C-LHR] | **ungeklärt** – keine NC-Klausel in der Kette; COCO-Bilder Flickr-Bedingungen, Haftung beim Nutzer [D-COCO] | Original: `.pth` (pickle) · Qualcomm AI Hub v0.70.0: **ONNX, TFLite, QNN-DLC** float (aus mmpose `td-hm_litehrnet-18_8xb64-210e_coco-256x192`) [HF-QLHR, QC-LHR] | technisch ONNX Runtime Web möglich – **nicht belegt** | 1,11 M Param., 4,49 MB float (18, 256×192) [HF-QLHR]; 30: 1,8 M [RD-LHR] | Qualcomm (nur deren Messung, NPU): Snapdragon 8 Gen 1 TFLite 3,9 ms; 8 Elite 1,7 ms; nur CPU (SA8775P TFLite) 17,5 ms [HF-QLHR]. **Kein Pixel/Tensor-Wert** |
| LiteHRNet (MPII-Varianten) | wie oben | ohne | MPII | **nein** (MPII) | `.pth` | – | 0,7–1,8 M | – |
| **MoveNet Lightning / Thunder** (SinglePose) | Apache-2.0 [L-TFJSM] | **Apache 2.0 ausdrücklich** («Licensed Under Apache License, Version 2.0») [K-MN] | COCO train2017, gefiltert (≤ 2 Personen, 28k) + «Active»-Satz: «Images sampled from YouTube fitness videos» (23,5k) [K-MN] – Google-intern | **ja** | TFLite FP16 / INT8, TF.js, SavedModel [D-TFL, RD-PD] | ja: TF.js (WebGL/WASM/WebGPU-Backend) [RD-PD]; `@tensorflow-models/pose-detection` 2.1.3 (29.08.2023) [R-NPM] | Lightning FP16 4,8 / INT8 2,9 MB; Thunder FP16 12,6 / INT8 7,1 MB [D-TFL] | Pixel 5, CPU 4 Threads / GPU: Lightning FP16 60 / 25 ms, INT8 52 / 28 ms; Thunder FP16 155 / 45 ms, INT8 100 / 52 ms [D-TFL]; Karte: Lightning «>50FPS», Thunder «>30FPS» «on most» Geräten [K-MN] |
| **MediaPipe Pose Landmarker Lite / Full / Heavy** (= BlazePose GHUM 3D) | Apache-2.0 [L-MP] | **Apache 2.0 ausdrücklich** («LICENSED UNDER Apache License, Version 2.0», Karte 16.04.2021) [K-MP] | «consented images (30K)» aus einer AR-App + «85K» Fitnessposen, Smartphonekameras [K-MP] | **ja** – Karte: «The model is not intended for human life-critical decisions. The primary intended application is entertainment.» [K-MP] | `.task` (2 × TFLite FP16) | ja: `@mediapipe/tasks-vision` (WASM/GPU) – in KYDON im Einsatz | Karte: Lite 3 / Full 6 / Heavy 26 MB; Full-Bündel 9,40 MB (Detektor 2,96 + Landmarker 6,44 MB) [K-MP, HF-MPF] | Pixel 3 TFLite CPU/GPU: Lite ≈ 44/49, Full ≈ 18/40, Heavy ≈ 4/19 B/s [K-MP] |
| BlazePose GHUM (TF.js `pose-detection`, ML Kit) | Apache-2.0 | wie MediaPipe | wie MediaPipe | **ja** (ML Kit: Beta, Telemetrie s. [r13-21-sdks.md](r13-21-sdks.md)) | TF.js / ML Kit (Android, iOS) | TF.js | – | ML Kit Base: «~30 fps» Pixel 4, «~45 fps» iPhone X [D-MLK] |
| **RTMPose t / s / m** (Body7/Body8) | Apache-2.0 [L-MMP, L-RTMLIB] | **ohne** [RD-RTMPOSE]; rtmlib-Autor: «I have not checked their commercial licenses one by one» (07.11.2026) [I-RTM65] | Body7 = AI Challenger, COCO, CrowdPose, Halpe, MPII, PoseTrack18, sub-JHMDB [RD-RTMPOSE]; CSPNeXt-Rückgrat mit ImageNet-Vortraining [RD-RTMPOSE] | **nein ohne Klärung** (MPII wörtlich nicht kommerziell; AIC, CrowdPose, Halpe ohne auffindbare Bedingungen) → K2 | ONNX (`onnx_sdk`-Zips, im Prüfstand), `.pth` | ONNX Runtime Web denkbar (F4) | Param. t 3,51 / s 5,70 / m 13,93 M (Halpe26) [RD-RTMPOSE]; Zips s. `gewichte.json` | Snapdragon 865 (ncnn FP16) t 9,0 / s 13,9 / m 26,4 ms [RD-RTMPOSE] |
| YOLO-Pose (Ultralytics) | AGPL-3.0 [L-ULT] | AGPL-3.0: «If you use Ultralytics YOLO code, models, … or trained/fine-tuned models, you must either: Open-source your entire project under AGPL-3.0, or; Obtain an Ultralytics Enterprise License.» [D-ULT] | COCO | **nein** (ohne Enterprise-Lizenz) | `.pt` (pickle), Exporte | Exporte möglich | – | – |
| OpenPose | «ACADEMIC OR NON-PROFIT ORGANIZATION NONCOMMERCIAL RESEARCH USE ONLY»; Ableitungen «will be owned by Licensor» [L-OP] | wie Code | COCO, MPII u. a. | **nein** (kommerzielle Lizenz nur über CMU/Flintbox [RD-OP]) | Caffe | nein | – | – |
| PoseNet (TF.js/TFLite) | Apache-2.0 | Apache-2.0 | – | rechtlich ja, **abgekündigt**: «deprecated in favor of the new pose-detection package» [RD-PN] | TFLite, TF.js | TF.js | 13,3 MB (MobileNetV1, FP32), mAP 45,6 [D-TFL] | Pixel 5 CPU/GPU 80 / 40 ms [D-TFL] |
| Sapiens (Meta) | CC BY-NC 4.0 [L-SAP] | wie Code | – | **nein** | – | – | – | – |
| YOLO-NAS-Pose (Deci) | Apache-2.0 (super-gradients) | Deci-Lizenz: «you may not use the Software for any commercial use, including in connection with any models used in a production environment» [L-YNAS] | – | **nein** | – | – | – | – |

## 2. Trainingsdaten: Bedingungen laut Primärquelle

| Datensatz | Verwendet von | Bedingungen (Zitat) | Einordnung |
|---|---|---|---|
| COCO (Keypoints 2017) | alle außer MediaPipe | «The annotations in this dataset along with this website belong to the COCO Consortium and are licensed under a Creative Commons Attribution 4.0 License.» · «The COCO Consortium does not own the copyright of the images. Use of the images must abide by the Flickr Terms of Use. The users of the images accept full responsibility …» [D-COCO] | keine NC-Klausel; Bildrechte offen, Risiko beim Nutzer |
| **MPII Human Pose** | ViTPose(+), RTMPose Body7, LiteHRNet-MPII | «Licensed under the Simplified BSD License … We are making the annotations and the corresponding code freely available for research purposes. **Commercial use is not allowed** due to the fact that the authors do not have the copyright for the images themselves.» [D-MPII] | nicht kommerziell |
| **COCO-WholeBody** | ViTPose+, DWPose, RTMW | «COCO-WholeBody dataset is **ONLY** for research and non-commercial use. The annotations … belong to SenseTime Research, and are licensed under a Creative Commons Attribution 4.0 License» (Link zeigt auf `by-nc/4.0`) · «For commercial usage … please contact …» [RD-CWB] | nicht kommerziell (kommerzielle Lizenz auf Anfrage beim Inhaber) |
| AI Challenger (AIC) | ViTPose(+), RTMPose Body7 | Primärquelle `challenger.ai` nicht erreichbar (keine Antwort, 20.12.2026); Suche ohne Fundstelle [S-AIC] | **ungeklärt** |
| CrowdPose | ViTPose* (nicht ViTPose+-S), RTMPose Body7 | README nennt keine Lizenz; `LICENSE` nicht vorhanden (404) [RD-CP] | **ungeklärt** |
| Halpe-FullBody | RTMPose Halpe26 | README ohne Lizenzangabe [RD-HALPE] | **ungeklärt** |
| PoseTrack18, sub-JHMDB | RTMPose Body7 | `posetrack.net` nicht erreichbar; nicht geprüft | **ungeklärt** |
| AP-10K | ViTPose+ | «The dataset follows CC-BY-4.0 license.» [RD-AP10K] | Tierposen; keine NC-Klausel |
| APT-36K | ViTPose+ | «This project is under MIT licence.» [RD-APT] (ob das die Bilder umfasst, bleibt offen) | keine NC-Klausel |
| OCHuman | ViTPose (nur Auswertung) | nicht geprüft – laut HF-Karte nur Validierung/Test [HF-VPS] | für Gewichte unerheblich |
| ImageNet / MAE-Vortraining | ViTPose-Familie, RTMPose-Rückgrat | `image-net.org` nicht erreichbar → nicht zitiert. MAE-Repository-Lizenz: «Attribution-NonCommercial 4.0 International» [L-MAE]; ViTPose-S-MAE-Gewicht liegt auf OneDrive ohne Lizenz [RD-VIT] | **ungeklärt** |
| Human-Art | YOLOX-Detektor (Prüfstand) | laut bisheriger Prüfung nur nach Formular, nicht kommerziell (`gewichte.json`) | nicht kommerziell |
| MoveNet «Active» | MoveNet | «Images sampled from YouTube fitness videos» [K-MN]; nicht öffentlich | durch Googles Apache-Lizenz am Modell abgedeckt (Rechteinhaber Google) |
| BlazePose-Daten | MediaPipe | «consented images (30K) … The majority of training images (85K) capture a wide range of fitness poses.» [K-MP] | Google-intern, eingewilligt |

**Widerspruch in einer Sekundärquelle:** Die HF-Karte `usyd-community/vitpose-plus-small` (generische ViTPose-Karte,
auch für ViTPose+ wortgleich) nennt als Trainingsdaten nur COCO, AIC, MPII, CrowdPose und schreibt «MPII dataset is
under the BSD license» [HF-VPS]. Das Original-README listet für ViTPose++-S zusätzlich AP-10K, APT-36K und
COCO-WholeBody [RD-VIT]; die MPII-Seite schließt kommerzielle Nutzung aus [D-MPII]. Maßgeblich sind die Primärquellen.

## 3. Lokale Ausführung

**ViTPose+ Small.** Sichere Formate vorhanden: safetensors (`usyd-community/vitpose-plus-small`, 132 619 932 B,
LFS-SHA-256 beginnt `f7bad8ed09eeeb2a`) und ONNX in acht Fassungen (`onnx-community/vitpose-plus-small-ONNX`,
automatisch konvertiert, u. a. `model_fp16.onnx` 66 589 061 B, `model_int8.onnx` 42 142 357 B, `model_q4f16.onnx`
23 368 764 B) [HF-VPS-T, HF-VPS-ONNX]. Browser: `transformers.js` führt ViTPose (RD-TJS), dahinter ONNX Runtime Web
(WASM/WebGPU). **Top-down**: braucht eine Personenbox. Die easy_ViTPose-Pipeline koppelt ViTPose an einen
**Ultralytics-YOLO-Detektor (AGPL)** [RD-EASY] – nicht verwenden. Mobile Laufzeiten: keine Primärquelle gefunden;
Original-Durchsatzangaben beziehen sich auf A100-GPUs [A-VIT].

**LiteHRNet.** Offizielle Gewichte nur als `.pth` (pickle, Google Drive/OneDrive bzw. `download.openmmlab.com`) –
**nicht laden**. Qualcomm AI Hub veröffentlicht ONNX-, TFLite- und QNN-Exporte (v0.70.0, float, 256×192, 17 Punkte;
`qaihub-public-assets.s3.us-west-2.amazonaws.com/qai-hub-models/models/litehrnet/releases/v0.70.0/litehrnet-{onnx,tflite}-float.zip`),
erzeugt aus dem mmpose-Konfig `td-hm_litehrnet-18_8xb64-210e_coco-256x192` [HF-QLHR, QC-LHR]. HF-Karte: «license:
apache-2.0», `ai-hub-models`-Repository BSD-3-Clause [QC-LIC]; für die Gewichte selbst gilt trotzdem die Lage oben.
Die Karte: «requires an external person detector (not included; not in the reported perf)». Alle Mobilwerte stammen
von Qualcomm-Chips, meist NPU; für das Pixel 10 Pro XL (Tensor) gibt es **keinen** Wert. Browser: kein offizielles
Paket; ONNX über ONNX Runtime Web wäre der Weg – **ungemessen**.

**MoveNet.** TFLite (FP16/INT8) und TF.js; Laufzeiten s. Tabelle. TF.js wird seit
Oktober 2024 nicht mehr veröffentlicht (`technologievergleich.md` §5). Alternative Laufzeit für `.tflite`: LiteRT.js.

**MediaPipe.** In KYDON im Einsatz; Modellkarten jetzt zusätzlich unter `huggingface.co/litert-community/MediaPipe-
PoseLandmarker-{Lite,Full,Heavy}` (Karte Full: `pose_landmarker_full.task` 9 398 198 B, SHA-256 `4eaa5eb7…c4ad`; die
mitgelieferte PDF-Modellkarte ist byte-gleich mit der Google-Ablage, 1 398 977 B) [HF-MPF, D-MP].

## 4. Abgleich mit `gewichte.json` (RTMPose, K2)

Einträge in `tools/motion-validation/altpose/gewichte.json` stimmen mit den Quellen überein (Code Apache-2.0, keine
Gewichtslizenz, Body7-Liste). **Zu ergänzen** (nicht in dieser Datei geändert, Zuständigkeit H/K):

- MPII-Zitat «Commercial use is not allowed» → die Einstufung «ungeklärt» ist für das Produkt faktisch «nein, solange
  nicht geklärt».
- rtmlib-Autor am 07.11.2026 (Issue #65): Body7-Bedingungen «not checked … one by one»; COCO-WholeBody-Auskunft
  (Bericht vom 30.03.2026) betrifft RTMW/DWPose, nicht die Halpe26-Modelle direkt.

## 5. Empfehlung an H (Prüfstand)

| Modell | Im Prüfstand ausführen? | Bedingung | Produkt |
|---|---|---|---|
| MoveNet Lightning / Thunder | **ja** | TFLite oder TF.js-Gewichte aus offizieller Quelle; Prüfsumme festhalten | möglich (ausdrückliche Apache-2.0) – Übernahme nur mit Beleg und Betreiberfreigabe (neue Abhängigkeit) |
| MediaPipe Lite / Full / Heavy | **ja** | – | Lite/Full im Einsatz; Heavy = F2 |
| LiteHRNet-18 (COCO) | **ja, unter K2-Vorbehalt** wie RTMPose | nur Qualcomm-ONNX/TFLite (kein `.pth`); Personendetektor **nicht** YOLOX-humanart (Human-Art NC) und **nicht** Ultralytics (AGPL); Vorschlag: Box aus MediaPipe-Detektor oder aus den Punkten des Vorbilds; Ergebnis als «Gewichte ungeklärt» kennzeichnen | nur mit Betreiberfreigabe (K2 erweitern) |
| RTMPose t/s/m | weiter wie bisher (K2-Vorbehalt) | – | **nein**, solange MPII/AIC/CrowdPose/Halpe ungeklärt |
| ViTPose+ Small | **nein** | rechtlich nach Primärquellen nicht kommerziell; falls der Koordinator eine Obergrenze will: nur safetensors/ONNX von HF, nie OneDrive-`.pth`, nie easy_ViTPose-Detektor; Ergebnis als «nicht produktfähig» kennzeichnen | **nein** |
| ViTPose-S (COCO, mmpose) | nur mit Koordinatorfreigabe als Referenz | nur `.pth` verfügbar → wäre Laden von pickle; daher derzeit **nein** | ungeklärt |
| YOLO-Pose, OpenPose, Sapiens, YOLO-NAS-Pose | **nein** | – | nein |
| PoseNet | nein (überholt) | – | – |

Für jede Produktnutzung gilt: «Ungeklärte Rechte: nicht in die App» (`auftrag-r13-20.md` Punkt 5); die Entscheidung
über K2 und über eine Anfrage bei Datensatzinhabern bleibt beim Betreiber.

## 6. Quellen (alle abgerufen 20.12.2026)

| K | Quelle |
|---|---|
| RD-VIT | `https://raw.githubusercontent.com/ViTAE-Transformer/ViTPose/main/README.md` |
| L-VIT | `https://raw.githubusercontent.com/ViTAE-Transformer/ViTPose/main/LICENSE` (Apache-2.0) |
| A-VIT | `https://arxiv.org/html/2204.12484` («The backbones are initialized with MAE pre-trained weights»); ViTPose++: `https://arxiv.org/abs/2212.04246` |
| HF-VPS | `https://huggingface.co/usyd-community/vitpose-plus-small/raw/main/README.md` |
| HF-VPS-T, HF-VPS-C | `https://huggingface.co/api/models/usyd-community/vitpose-plus-small/tree/main?recursive=true`, `…/raw/main/config.json` |
| HF-VPS-ONNX | `https://huggingface.co/api/models/onnx-community/vitpose-plus-small-ONNX/tree/main?recursive=true` und README |
| HF-EASY, RD-EASY | `https://huggingface.co/JunkyByte/easy_ViTPose` (in rtmlib als ONNX-Quelle eingetragen: `rtmlib/tools/solution/custom.py`), `https://raw.githubusercontent.com/JunkyByte/easy_ViTPose/main/README.md` (Apache-2.0) |
| RD-TJS | `https://raw.githubusercontent.com/huggingface/transformers.js/main/README.md` (ViTPose gelistet); npm `@huggingface/transformers` 4.3.2 vom 27.10.2026, Apache-2.0 |
| C-VITS | `https://raw.githubusercontent.com/open-mmlab/mmpose/main/configs/body_2d_keypoint/topdown_heatmap/coco/td-hm_ViTPose-small_8xb64-210e_coco-256x192.py` |
| MZ-VIT | `https://raw.githubusercontent.com/open-mmlab/mmpose/main/configs/body_2d_keypoint/topdown_heatmap/coco/vitpose_coco.md` |
| L-MAE | `https://raw.githubusercontent.com/facebookresearch/mae/main/LICENSE` |
| RD-LHR, L-LHR | `https://raw.githubusercontent.com/HRNet/Lite-HRNet/hrnet/README.md`, `…/LICENSE` (Apache-2.0) |
| C-LHR | `https://raw.githubusercontent.com/HRNet/Lite-HRNet/hrnet/configs/top_down/lite_hrnet/coco/litehrnet_18_coco_256x192.py`; mmpose `td-hm_litehrnet-18_8xb64-210e_coco-256x192.py` (kein `init_cfg`) |
| MZ-LHR | `https://raw.githubusercontent.com/open-mmlab/mmpose/main/configs/body_2d_keypoint/topdown_heatmap/coco/litehrnet_coco.md` |
| HF-QLHR | `https://huggingface.co/qualcomm/LiteHRNet/raw/main/README.md` |
| QC-LHR, QC-LIC | `https://raw.githubusercontent.com/qualcomm/ai-hub-models/v0.70.0/src/qai_hub_models/models/litehrnet/model.py`, `…/v0.70.0/LICENSE` (BSD-3-Clause) |
| L-MMP | `https://raw.githubusercontent.com/open-mmlab/mmpose/main/LICENSE` (Apache-2.0) |
| RD-RTMPOSE | `https://raw.githubusercontent.com/open-mmlab/mmpose/main/projects/rtmpose/README.md` |
| L-RTMLIB, I-RTM65 | `https://raw.githubusercontent.com/Tau-J/rtmlib/main/README.md` («Commercial Use Statement»); `https://github.com/Tau-J/rtmlib/issues/65` (Beiträge 13.01.–07.11.2026) |
| D-COCO | `https://cocodataset.org/dataset/termsofuse.htm` |
| D-MPII | `https://www.mpi-inf.mpg.de/departments/computer-vision-and-machine-learning/software-and-datasets/mpii-human-pose-dataset/download` |
| RD-CWB | `https://raw.githubusercontent.com/jin-s13/COCO-WholeBody/master/README.md` (Abschnitt «Terms of Use») |
| RD-AP10K | `https://raw.githubusercontent.com/AlexTheBad/AP-10K/main/README.md` |
| RD-APT | `https://raw.githubusercontent.com/pandorgan/APT-36K/main/README.md` |
| RD-CP | `https://raw.githubusercontent.com/Jeff-sjtu/CrowdPose/master/README.md` (LICENSE: 404) |
| RD-HALPE | `https://raw.githubusercontent.com/Fang-Haoshu/Halpe-FullBody/master/README.md` |
| S-AIC | Websuche «AI Challenger keypoint dataset license» ohne Primärquelle; `https://challenger.ai/` ohne Antwort |
| K-MN | `https://storage.googleapis.com/movenet/MoveNet.SinglePose%20Model%20Card.pdf` |
| K-MP | `https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf` (16.04.2021) |
| HF-MPF | `https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Full/raw/main/README.md` |
| D-MP | `https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker` |
| D-MLK | `https://developers.google.com/ml-kit/vision/pose-detection` |
| D-TFL | `https://raw.githubusercontent.com/tensorflow/tensorflow/master/tensorflow/lite/g3doc/examples/pose_estimation/overview.md` (Tabelle Größe/mAP/Latenz) |
| RD-PD, L-TFJSM, RD-PN | `https://raw.githubusercontent.com/tensorflow/tfjs-models/master/pose-detection/src/movenet/README.md`, `…/LICENSE`, `…/posenet/README.md` |
| R-NPM | `https://registry.npmjs.org/@tensorflow-models/pose-detection` (2.1.3, 29.08.2023, Apache-2.0) |
| L-MP | `google-ai-edge/mediapipe` LICENSE (Apache 2.0), wie `technologievergleich.md` [L-MP] |
| L-ULT, D-ULT | `ultralytics/ultralytics` LICENSE (AGPL-3.0); `https://www.ultralytics.com/license` (FAQ-Text) |
| L-OP, RD-OP | `https://raw.githubusercontent.com/CMU-Perceptual-Computing-Lab/openpose/master/LICENSE`, `…/README.md` (Abschnitt «License») |
| L-SAP | `https://raw.githubusercontent.com/facebookresearch/sapiens/main/LICENSE` |
| L-YNAS | `https://raw.githubusercontent.com/Deci-AI/super-gradients/master/LICENSE.YOLONAS.md` |

**Nicht erreichbar / nicht geprüft:** `challenger.ai`, `image-net.org`, `posetrack.net` (keine Antwort); Hugging-Face-API
zeitweise mit Abrufbegrenzung (429), danach mit Pausen fortgesetzt. GitHub-API für fremde Repositories in dieser
Sitzung gesperrt; Issue #65 über die Webseite gelesen.
