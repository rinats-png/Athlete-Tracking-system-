# Lizenzprüfung RTMPose und LiteHRNet – Quellcode, Gewichte, Trainingsdaten, Abhängigkeiten

Stand: 21.12.2026. Abrufe in dieser Sitzung am **21.12.2026** per WebFetch. Basis: Branch `kydon-redesign`.
Ergänzt [r13-21-modellrechte.md](r13-21-modellrechte.md) (Abruf 20.12.2026); Abweichungen stehen in §5.

**Keine Rechtsberatung.** Die Spalte «kommerziell» gibt nur an, was die abgerufene Fundstelle sagt, oder markiert
«ungeklärt». Ob eine Gewichtsdatei die Bedingungen ihrer Trainingsdaten erbt, ist eine Rechtsfrage (siehe §6).

**Methodik und Grenze der Fundstellen.** Die Wortlaute stammen aus WebFetch-Auszügen (eine Extraktion durch ein
Hilfsmodell, Zitate auf 125 Zeichen begrenzt). Sie sind deshalb **nicht byte-genau verifiziert**. Vor einer Entscheidung
sollte die Fundstelle direkt im Browser oder per `curl` abgerufen und die Prüfsumme der Seite festgehalten werden.
Nicht abrufbare Quellen sind als **ungeklärt** geführt, nicht als «frei».

## 1. Ergebnis je Modell (ein Satz)

- **RTMPose (t/s/m, Body7/Halpe26):** Code Apache-2.0 (kommerziell ja); Gewichte **ungeklärt**, Tendenz nein, weil mit
  MPII und COCO-WholeBody-Hinweisen trainiert und die Herkunftsseiten keine Gewichtslizenz nennen.
- **LiteHRNet (COCO, 18/30):** Code Apache-2.0 (kommerziell ja); Gewichte **ungeklärt**, weil keine Gewichtslizenz
  gefunden wurde; die Trainingsdaten COCO enthalten nach den abgerufenen Bedingungen keine nicht-kommerzielle Klausel, die Bildrechte bleiben aber beim Nutzer.

## 2. Prüftabelle je Komponente

Abruf jeweils 21.12.2026. «F» = Fundstelle in §3.

| Modell | Komponente | Lizenzname (Wortlaut) | Fundstelle | Kommerziell | Bemerkung |
|---|---|---|---|---|---|
| RTMPose | Quellcode mmpose | «Apache License / Version 2.0, January 2004», «Copyright 2018-2020 Open-MMLab» | F1 | **ja** (Apache-2.0-Bedingungen einhalten) | — |
| RTMPose | Quellcode rtmlib | «Apache License / Version 2.0, January 2004», «Copyright 2018-2020 Open-MMLab.» | F2 | **ja** (Apache-2.0-Bedingungen einhalten) | Autor-Aussage: «both the rtmlib repository and the RTMPose series of codes follow the Apache-2.0 open-source license» (F3) |
| RTMPose | Gewichte (Body7, Halpe26, COCO17 …) | **keine** Gewichtslizenz in F1/F3 gefunden («No license statement found» – F1) | F1, F3, F4 | **ungeklärt** | F3: «For model weights trained on non-commercial datasets(e.g. COCO-WholeBody), please refer to …»; «If you intend to use this project (especially model weights) for commercial purposes …» |
| RTMPose | Trainingsdaten MPII | «Commercial use is not allowed due to the fact that the authors do not have the copyright for the images themselves.» | F5 | **nein** (Datensatz) | Vererbung auf Gewichte offen; laut F1 Trainingsdatensatz der Body7-Modelle (Body8 ebenso) |
| RTMPose | Trainingsdaten COCO | Annotationen: «licensed under a Creative Commons Attribution 4.0 License»; «The COCO Consortium does not own the copyright of the images.» | F6 | **ungeklärt** (keine NC-Klausel; Bildrechte bleiben beim Nutzer) | — |
| RTMPose | Trainingsdaten AI Challenger | nicht abrufbar: HTTP 503 (zweimal, 21.12.2026) | F7 | **ungeklärt** | Entfällt nicht; wird in F1 als Trainingsdatensatz genannt |
| RTMPose | Trainingsdaten CrowdPose | README ohne Lizenzangabe («No license statement found») | F8 | **ungeklärt** | LICENSE-Datei: 404 nach früherer Prüfung (20.12.2026, nicht neu abgerufen) |
| RTMPose | Trainingsdaten Halpe | README ohne Lizenzangabe («No license statement found») | F9 | **ungeklärt** | — |
| RTMPose | Trainingsdaten sub-JHMDB, PoseTrack18 | in diesem Lauf nicht abgerufen | — | **ungeklärt** | Früher: posetrack.net nicht erreichbar (20.12.2026) |
| RTMPose | Trainingsdaten COCO-WholeBody (nur Body8/Cocktail14/WholeBody-Modelle) | «COCO-WholeBody dataset is **ONLY** for research and non-commercial use.» | F10 | **nein** für WholeBody-Gewichte; für Body7/Halpe26 **ungeklärt** | Issue #65 (F11): Autor-Zweifel, ob Body-Modelle mitbetroffen sind; Berichte Dritter, nicht selbst geprüft |
| RTMPose | Vortraining ImageNet (CSPNeXt-Rückgrat) | in F1 als «ImageNet classification pre-trained weights» genannt; Lizenz nicht abgerufen | F1 | **ungeklärt** | ImageNet-Seite nicht abgerufen |
| RTMPose | Abhängigkeit rtmlib | Apache-2.0 | F2 | **ja** | — |
| RTMPose | Abhängigkeit onnxruntime | «MIT License», «Copyright (c) Microsoft Corporation» | F12 | **ja** | — |
| LiteHRNet | Quellcode Lite-HRNet | «Apache License / Version 2.0, January 2004», «Copyright 2018-2020 Open-MMLab. All rights reserved.» | F13 | **ja** (Apache-2.0-Bedingungen einhalten) | — |
| LiteHRNet | Gewichte COCO 18/30 (Original `.pth`) | **keine** Gewichtslizenz gefunden («no license statement found», F14); Links auf GoogleDrive/OneDrive (F14) und `download.openmmlab.com` (F15) | F14, F15 | **ungeklärt** | Nur `.pth` (pickle) – laut früherer Bewertung nicht laden |
| LiteHRNet | Gewichte Qualcomm-Export (ONNX/TFLite) | Front Matter «license: apache-2.0»; «The license for the original implementation of LiteHRNet can be found here» | F16 | **ungeklärt** | Herstellerangabe Qualcomm, keine Rechteeinräumung des Ursprungs-Gewichtsinhabers |
| LiteHRNet | Trainingsdaten COCO train2017 | Training nur auf COCO train2017 (Abschnittsüberschrift «Training on COCO train2017 dataset»); COCO-Bedingungen wie oben | F14, F6 | **ungeklärt** | Keine NC-Klausel in der COCO-Kette gefunden |
| LiteHRNet | Trainingsdaten MPII (MPII-Varianten) | wie RTMPose-MPII | F5, F14 | **nein** | nicht Gegenstand des COCO-Vorhabens |
| LiteHRNet | Abhängigkeit Qualcomm ai-hub-models (Exportwerkzeug) | Lizenztext: «Redistribution and use in source and binary forms, with or without modification, are permitted»; «Copyright 2025 Qualcomm Technologies, Inc. and/or its subsidiaries.» | F17 | **ungeklärt** | Lizenzname (BSD-3-Clause, laut früherer Prüfung) in diesem Abruf **nicht bestätigt** |
| LiteHRNet | Personendetektor (nötig, nicht enthalten) | Qualcomm: «requires an external person detector (not included …)» | F16 | — | Ultralytics (AGPL) und Human-Art (nur nicht kommerziell, F18) scheiden aus; MediaPipe-Detektor: Lizenz laut früherer Prüfung Apache-2.0, in diesem Lauf nicht abgerufen |

## 3. Fundstellen (alle abgerufen 21.12.2026 per WebFetch)

| Kürzel | URL | Wortlaut (Auszug) |
|---|---|---|
| F1 | `https://raw.githubusercontent.com/open-mmlab/mmpose/main/LICENSE`; `https://raw.githubusercontent.com/open-mmlab/mmpose/main/projects/rtmpose/README.md` | «Apache License» / «Version 2.0, January 2004»; RTMPose-README: «No license statement found» (Lizenz/Gewichte); «ImageNet classification pre-trained weights»; Trainingsdatensätze: AI Challenger, MS COCO, CrowdPose, MPII, sub-JHMDB, Halpe, PoseTrack18 |
| F2 | `https://raw.githubusercontent.com/Tau-J/rtmlib/main/LICENSE` | «Apache License» / «Version 2.0, January 2004»; «Copyright 2018-2020 Open-MMLab.» |
| F3 | `https://raw.githubusercontent.com/Tau-J/rtmlib/main/README.md` (Abschnitt «Commercial Use Statement») | «Both the rtmlib repository and the RTMPose series of codes follow the Apache-2.0 open-source license.»; «For model weights trained on non-commercial datasets(e.g. COCO-WholeBody), please refer to» (Verweis auf Issue #65); «If you intend to use this project (especially model weights) for commercial purposes» |
| F4 | `https://github.com/Tau-J/rtmlib/issues/65` (Abruf 21.12.2026) | Beiträge 13.01.–07.11.2026, u. a. 30.03.2026 (Nutzerbericht): «For the MMPose models trained on COCO WholeBody can't be used for commercial purposes directly.»; Maintainer 07.11.2026: «I have not checked their commercial licenses one by one». **Berichte Dritter, nicht selbst geprüft.** |
| F5 | `https://www.mpi-inf.mpg.de/departments/computer-vision-and-machine-learning/software-and-datasets/mpii-human-pose-dataset/download` | «Licensed under the Simplified BSD License [see bsd.txt]»; «Commercial use is not allowed due to the fact that the authors do not have the copyright for the images themselves.» |
| F6 | `https://cocodataset.org/dataset/termsofuse.htm` | «The annotations in this dataset along with this website belong to the COCO Consortium … are licensed under a Creative Commons Attribution 4.0 License»; «The COCO Consortium does not own the copyright of the images.»; «Use of the images must abide by the Flickr Terms of Use»; «The users of the images accept full responsibility for the use of the dataset …» |
| F7 | `https://challenger.ai/competition/keypoint`, `https://challenger.ai/` | **HTTP 503** (jeweils Abruf 21.12.2026). Keine Lizenzaussage erhalten. |
| F8 | `https://raw.githubusercontent.com/Jeff-sjtu/CrowdPose/master/README.md` | «No license statement found.» |
| F9 | `https://raw.githubusercontent.com/Fang-Haoshu/Halpe-FullBody/master/README.md` | «No license statement found.» |
| F10 | `https://raw.githubusercontent.com/jin-s13/COCO-WholeBody/master/README.md` (Abschnitt «Terms of Use») | «COCO-WholeBody dataset is **ONLY** for research and non-commercial use.»; «The annotations of COCO-WholeBody dataset belong to SenseTime Research, and are licensed under a Creative Commons Attribution 4.0 License (…/by-nc/4.0/legalcode).»; «For commercial usage of our COCO-WholeBody annotations, please contact …» |
| F11 | siehe F4 | Issue #65 (eigene Zählung: Beiträge bis 07.11.2026) |
| F12 | `https://raw.githubusercontent.com/microsoft/onnxruntime/main/LICENSE` | «MIT License»; «Copyright (c) Microsoft Corporation» |
| F13 | `https://raw.githubusercontent.com/HRNet/Lite-HRNet/hrnet/LICENSE` | «Apache License» / «Version 2.0, January 2004»; «Copyright 2018-2020 Open-MMLab. All rights reserved.» |
| F14 | `https://raw.githubusercontent.com/HRNet/Lite-HRNet/hrnet/README.md` | Keine Lizenzangabe («no license statement found»); «Training on COCO train2017 dataset»; «Training on MPII dataset»; Checkpoints verlinkt auf GoogleDrive bzw. OneDrive (Tabellenzellen); Pretrained: keine Treffer |
| F15 | `https://raw.githubusercontent.com/open-mmlab/mmpose/main/configs/body_2d_keypoint/topdown_heatmap/coco/litehrnet_coco.md` | Checkpoints: `download.openmmlab.com/mmpose/top_down/litehrnet/litehrnet18_coco_256x192-6bace359_20211230.pth` (u. a.); keine Lizenz- oder Vortrainingsangabe |
| F16 | `https://huggingface.co/qualcomm/LiteHRNet/raw/main/README.md` | Front Matter «license: apache-2.0»; «The license for the original implementation of LiteHRNet can be found here»; «requires an external person detector (not included; not in the reported perf)» |
| F17 | `https://raw.githubusercontent.com/qualcomm/ai-hub-models/v0.70.0/LICENSE` | «Redistribution and use in source and binary forms, with or without modification, are permitted»; «Copyright 2025 Qualcomm Technologies, Inc. and/or its subsidiaries.» (kein Lizenzname im Titel) |
| F18 | `https://github.com/IDEA-Research/HumanArt` | «Fill out [this form] to request authorization to use Human-Art for non-commercial purposes.»; «Apache-2.0 license» (Sidebar) |

**Zählung:** 18 Fundstellen (F1–F18) geführt. Davon mit Lizenz- oder Bedingungswortlaut: F1, F2, F3, F4, F5, F6, F10, F12,
F13, F16, F17, F18. Ohne Lizenzaussage: F8, F9, F14 (Lite-HRNet-README), F15. Nicht erreichbar: F7 (AI Challenger, HTTP 503).
Zusätzlich protokolliert: Human-Art unter raw.githubusercontent.com HTTP 404; Ausweichadresse github.com abgerufen (F18).

## 4. Trennung der Komponenten (Begründung)

- **Quellcode** (mmpose, rtmlib, Lite-HRNet): Apache-2.0 durch Originaltext belegt. Das gilt nur für den Code.
- **Gewichte** besitzen in keiner der abgerufenen Originalquellen eine eigene Lizenzerklärung. Deshalb ist ihr Status
  nicht aus dem Code-Lizenztext ableitbar.
- **Trainingsdaten** setzen eigene Bedingungen (MPII: kein Kommerz; COCO-WholeBody: nur Forschung; COCO: CC BY 4.0 bei
  Flickr-Bildern). Ob diese auf Gewichte übergehen, ist offen.
- **Abhängigkeiten** (rtmlib, onnxruntime MIT, Qualcomm-Exporte) sind eigenständig zu bewerten. Die Qualcomm-Angabe
  «apache-2.0» betrifft deren Exportwerkzeug, nicht die Ursprungsgewichte.

## 5. Abweichungen zu r13-21-modellrechte.md (20.12.2026)

- Die frühere Zeile «RTMPose … Gewichts-Lizenz **ohne**» ist bestätigt (F1). Ergänzt: rtmlib-README verweist bei
  Gewichten auf nicht-kommerzielle Datensätze (F3).
- Die frühere Angabe «LiteHRNet: Trainingsdaten nur COCO ohne Vortraining (`pretrained=None`, `load_from = None`)»
  wurde in diesem Lauf nur indirekt bestätigt: F14 nennt nur COCO train2017 und MPII; die Config-Datei selbst wurde nicht
  neu abgerufen.
- Die frühere Zeile zu RTMPose-Trainingsdaten «CrowdPose: LICENSE 404» ist nicht neu geprüft (nur README).
- AI Challenger: früher «nicht erreichbar», jetzt erneut HTTP 503. Weiter ungeklärt.

## 6. Offene Fragen für einen Juristen

1. Erstreckt sich die MPII-Klausel «Commercial use is not allowed …» (F5) auf vortrainierte Gewichte, die mit MPII
   trainiert wurden, oder nur auf die Datensatz-Nutzung selbst?
2. Gilt die COCO-WholeBody-Klausel (F10) auch für RTMPose-Body7- und Halpe26-Gewichte, oder nur für WholeBody-Modelle?
   Die Angabe in F4 stammt von Dritten und ist nicht belegt.
3. Welche Lizenz gilt für AI Challenger (F7)? Die Quelle war nicht erreichbar; Bedingungen sind ungeklärt.
4. Gibt es für LiteHRNet-COCO-Gewichte (nur `.pth`, ohne Lizenz, F14, F15) einen Rechteinhaber mit ausdrücklicher
   Einräumung? Reicht die Apache-2.0 des Codes dafür nicht aus?
5. Erstreckt sich die Qualcomm-Angabe «license: apache-2.0» (F16) auf die Exportgewichte, und darf der Hersteller
   Ursprungsgewichte unter eigener Lizenz veröffentlichen?
6. Für ImageNet-Vortraining (CSPNeXt-Rückgrat, F1) und Halpe, CrowdPose, PoseTrack18, sub-JHMDB: Lizenzen unbekannt.
7. Human-Art: Die Anfrage nach «non-commercial purposes» (F18) betrifft nur den Detektor im Prüfstand; für ein Produkt
   nicht verwendbar.

## 7. Entscheidung (Vorschlag, kein Produktentscheid)

- **RTMPose:** weiter nur intern (K2-Vorbehalt). Keine kommerzielle Integration, solange die Gewichte ungeklärt sind.
- **LiteHRNet:** weiter nur intern, Gewichte als «ungeklärt» führen. Keine kommerzielle Integration.
- Die Entscheidung über Anfragen an Rechteinhaber bleibt beim Betreiber.

## 8. Quellen-Hinweis

Keine Konten, keine Registrierung, keine kostenpflichtigen Dienste. Kein Modell geladen, keine Datei in `public/` oder
`src/` verändert, nichts ausgeführt.
