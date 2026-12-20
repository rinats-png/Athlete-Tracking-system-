# R13.8 – Prüfung der Open-Source-Werkzeuge (Agent R13-R)

Stand: 20.12.2026 · Basis: `kydon-redesign` @ `0f73b1a`

**Vorgehen.** Jedes Repository wurde flach (`--depth 1`, ohne Arbeitskopie) nach
`/home/user/kydon-daten/_fremdcode/` geklont und **nur gelesen** (`git show HEAD:<datei>`, Rohdateien). Nichts wurde
installiert, gebaut oder ausgeführt. Die GitHub-API ist in dieser Umgebung gesperrt; Angaben zu offenen Issues,
Sternen und Releases fehlen deshalb («Issues: nicht abrufbar»). Wartungszustand = Datum des letzten Commits auf dem
Standardzweig.

**Hinweis Datenschutz.** Beim ersten Klon von CFRep wurden über die Teilklon-Nachladung 64 Videos (≈ 480 MB im
Objektspeicher) mitgeladen. Sie wurden unmittelbar gelöscht, der Klon ohne Dateiinhalte neu angelegt. Lokal liegen
nur noch Metadaten.

## 0. Ergebnis in Kürze

| Repository | Code-Lizenz | Gewichte / Daten | Letzter Commit | Empfehlung |
|---|---|---|---|---|
| pyomeca/ezc3d | MIT | – | 11.12.2026 (v1.7.3) | **Isoliertes Werkzeug** im Python-Prüfstand für C3D-Import (oder reines Python-Paket `c3d`, siehe unten) |
| lbmc-lyon/Benchmarking_markerless | MIT | Ergebnisse 10 Methoden im Repo (MIT); Rohdaten J über Recherche Data Gouv | 17.11.2025 | **Isoliert** als Vergleichsrahmen; Gelenkwinkeldefinitionen übernehmen (mit Quelle) |
| adrianrivadulla/FootNet | LGPL-3.0 (Code **und** Modell) | Modell `FootNet_v1` (TF SavedModel, LGPL) | 15.03.2022 | **Isoliert** als unabhängige Gangereignis-Gegenrechnung auf Markerdaten; nicht in die App |
| stevenhirsch/force-plate-jump-analyses (JumpMetrics) | MIT | Beispieldaten im Repo | 16.09.2026 (v0.2.0) | **Nachimplementieren** (Schwellen-Logik, TS, mit Quellenangabe) + isoliert als Kraftplatten-Referenzrechner |
| LeFaillerFrancois/BarTracker_app_vbt_validation | **keine Lizenz** | Messwerte 8 Videos (Bankdrücken, 1 Person) | 13.07.2026 | **Ungeeignet** als Code; nur Methodik lesen (Abbruchschwelle 0,10 m/s) |
| perfanalytics/pose2sim | BSD-3-Clause | RTMPose über rtmlib – Gewichtsfrage wie in `docs/r12/technologievergleich.md` (Einstufung L; Ganzkörpermodell laut R12 nur nicht kommerziell) | 18.12.2026 | **Isoliert** im Prüfstand (Mehrkamera-Gegenrechnung); schwere Abhängigkeiten (OpenSim, PySide6, onnxruntime, openvino) |
| utahmobl/opencap-monocular | **PolyForm Noncommercial 1.0.0** | SMPL (nur nicht kommerziell), WHAM, ViTPose | 12.11.2026 | **Ungeeignet** (Lizenz); auch als Vergleich nur nach Freigabe |
| lc-leonardo/CFRep | **keine Lizenz** | 64 Videos, 856 Wdh. | 13.12.2026 | **Ungeeignet** bis Autorenklärung (siehe `recherche.md` Rang 26) |
| theontho/exercise-video-annotator | MIT | X-CLIP `microsoft/xclip-base-patch32` (MIT laut HF-Karte), optional MediaPipe, MLX-VLM | 22.07.2026 | **Isoliert** als Annotationshilfe (R13.6) – Vorschläge nur «automatisch vorgeschlagen», nie Referenz |
| cvat-ai/cvat | MIT | – | 20.12.2026 (2.86.1-alpha) | **Zu schwer** für R13.6 (Docker-Compose, Postgres, Redis …); nur falls Mehrpersonen-Annotation nötig |
| Kinovea/Kinovea | GPL-2.0 | – | 10.12.2026 | **Isoliert** auf dem Windows-Rechner des Betreibers (ThinkPad, Windows 11) für manuelle Marken; Export KVA/CSV einlesen |
| Google Pose Classification (ML Kit, MediaPipe) | Apache 2.0 (googlesamples/mlkit) | eigene Trainingsposen nötig | Doku MediaPipe-Legacy, seit 10.05.2023 umgeleitet | **Nachimplementieren** in TS (Merkmalsvektor + kNN + EMA + Hysteresezähler), nur eigene Referenzposen |

**Für die App kommt nichts davon als Abhängigkeit in Frage.** Übernahmefähig sind Algorithmen (nachimplementiert
in `src/domain`, mit Quelle): JumpMetrics-Ereignisschwellen und Google-Pose-Classification. Alles andere bleibt
außerhalb des Produktionsbaus im lokalen Python-Prüfstand (`/home/user/kydon-daten/_venv`, R13-W).

---

## 1. Einzelbewertung

### pyomeca/ezc3d
- **Lizenz:** MIT (LICENSE, «Copyright (c) 2018 pyomeca»). **Version:** 1.7.3 (CMakeLists). **Wartung:** aktiv (11.12.2026).
- **Abhängigkeiten:** C++-Bibliothek mit SWIG-Python-Bindung; Bau mit scikit-build-core, CMake, SWIG; Laufzeit nur numpy;
  Python ≥ 3.10. Fertige Räder auf PyPI/conda-forge (nicht geprüft, nichts installiert).
- **Stack:** nur Python-Prüfstand. Für den Browser ungeeignet (nativer Code).
- **Eignung Referenzimport:** hoch – C3D ist das Format von Rang 4 (DVJ), D (Dual-System), Fukuchi (H), Benchmarking (J).
- **Alternative:** Pose2Sim nutzt das reine Python-Paket `c3d` (EmbodiedCognition, MIT laut PyPI – unbestätigt).
  Kein nativer Bau, für reine Lese-Aufgaben ausreichend. C3D ist ein offenes, gut dokumentiertes Binärformat
  (Parameterblock + Punkte/Analog); ein eigener Leser in Python ist ebenfalls machbar.
- **Empfehlung:** isoliertes Vergleichs-/Importwerkzeug. Sicherheit: C3D enthält keine ausführbaren Inhalte; trotzdem
  Dateigrößen und Kopfwerte vor dem Lesen prüfen (R13.4).

### lbmc-lyon/Benchmarking_markerless
- **Lizenz:** MIT (2025, LBMC). Rohdaten (Video 9 Kameras + Marker) separat: Recherche Data Gouv 10.57745/LQI2MJ = Quelle J (R13-D).
- **Inhalt im Repo:** Gelenkwinkel aus Markern (MKO mit biorbd, Modell Dumas & Wojtusch 2018) und aus **10 markerlosen
  Methoden** (u. a. Theia3D, OpenPose Body25B/Body135, RTMPose COCO-133 + Pose2Sim-Triangulation, HRNet/MMPose
  body26) für 2 Teilnehmer × 5 Aufgaben (gait, sit-stand, mmh = Lastenhandhabung, exotic, dance); 10 Winkel
  (RHip_FE/AA, RKnee_FE, RAnkle_FE, L5S1_FE, RShoulder_AA/RIE, RElbow_FE/PS, RWrist_FE); Vorlage `Template/`;
  Auswertung `compare_results.ipynb`.
- **Abhängigkeiten:** Jupyter, numpy/pandas (environment.yml) – nicht installiert.
- **Wartung:** letzter Commit 17.11.2025; Beiträge per Pull Request vorgesehen.
- **Eignung:** unabhängige Vergleichsrechnung (KYDON-Winkel neben 10 Fremdmethoden gegen Marker), gleiche Winkelnamen
  → R13.11. Keine Kraft-/Fitnessübungen (Hebeaufgabe «mmh» am nächsten).
- **Empfehlung:** isoliert; das CSV-Ergebnisschema als Exportformat für KYDON-Ergebnisse übernehmen, damit ein
  Einreichen als «Method11» möglich wäre (nur nach Betreiberentscheid, das wäre eine Veröffentlichung).

### adrianrivadulla/FootNet
- **Lizenz:** LGPL-3.0-or-later (README, `gpl.txt`, `lgpl.txt`); das Modell `models/FootNet_v1/assets/license.txt` ebenfalls LGPL-3.0.
- **Abhängigkeiten:** **veraltet**: Python 3.7, tensorflow 2.3.0, numpy 1.16.5, scipy 1.4.1 (requirements.txt). Auf
  Python 3.13 nicht lauffähig ohne eigene Umgebung (z. B. Container mit Python 3.7).
- **Wartung:** letzter Commit 15.03.2022 – **inaktiv**.
- **Verfahren:** LSTM auf Segment-/Gelenkkinematik (Laufband ohne Kraftmessplatte) → Foot-Strike und Toe-Off;
  validiert gegen Kraftmessplatten in drei Laboren (Rivadulla et al. 2021, PLOS ONE 16:e0248608).
- **Eignung:** unabhängige Gegenrechnung von Kontaktereignissen auf **Markerdaten** (K, H, Rang 10/11). Nicht für
  MediaPipe-Punkte trainiert → nicht als Referenz für Kamerapunkte.
- **Empfehlung:** isoliertes Vergleichswerkzeug in eigener Altumgebung (Container); nicht nachimplementieren
  (gelerntes Modell, LGPL-Gewichte im Produkt wären Weitergabe).

### stevenhirsch/force-plate-jump-analyses (JumpMetrics)
- **Lizenz:** MIT (2024, Steven Hirsch); `.zenodo.json` ebenfalls MIT. **Version:** 0.2.0. **Wartung:** aktiv (16.09.2026), Tests, CI, Docker.
- **Abhängigkeiten:** numpy ≥ 2, pandas ≥ 2, scipy ≥ 1.14, scikit-learn, matplotlib; Python ≥ 3.10.
- **Verfahren (gelesen in `core/io.py`, `events/cmj_events.py`, `metrics/metrics.py`):**
  - Beginn Entlastung: Mittelwert − 5 × SD der ruhigen Standphase, Unterschreitung über 0,1 s (Fenster 0,2 s).
  - Absprung: erste Stelle, ab der |F| < 10 N für ≥ 0,25 s gilt.
  - Bremsbeginn aus Geschwindigkeit, Antriebsbeginn aus Weg (Integration), Kraftspitze mit Prominenz 50 N.
  - Sprunghöhe aus Absprunggeschwindigkeit `v²/(2·9,81)`, aus Netto-Impuls und aus Flugzeit.
- **Eignung:** Referenzrechner für Kraftplatten-Rohdaten (Rang 4, 5, 6 in `recherche.md`, G) – unabhängig von KYDON.
- **Empfehlung:** (a) isoliert im Prüfstand als Referenz; (b) die Ereignisschwellen mit Quellenangabe in TS
  nachimplementieren, falls KYDON Kraftplattendaten importieren soll (MIT erlaubt das mit Lizenzhinweis).
  Achtung Selbstbestätigung (R13.18): Wird die Logik nachimplementiert, darf JumpMetrics nicht zugleich die Referenz sein.

### LeFaillerFrancois/BarTracker_app_vbt_validation
- **Lizenz:** **keine** LICENSE-Datei (auch nicht im App-Repository `app_vbt`, Rohdatei 404) → alle Rechte vorbehalten.
- **Inhalt:** Messwerte (JSON/XLSX) von 8 Bankdrückvideos einer Person: BarTracker gegen Metric VBT und Qwik VBT
  (beides Apps, **keine** Encoder-Referenz); Auswertungsskript (Pearson, Regression, Bland-Altman).
  App: eigene DeepLabCut-Modelle (MobileNetV2).
- **Erkenntnis für KYDON:** Metric VBT beendet Wiederholungen offenbar unter ≈ 0,10 m/s (Beobachtung der Autoren) –
  Hinweis für R13.12 «Umkehr/konzentrisch», keine Quelle für eine Norm.
- **Empfehlung:** ungeeignet (Lizenz, keine unabhängige Referenz, n = 1). Zitierbar ist die eigentliche
  Referenzstudie Renner, Mitter, Baca 2024 (PLoS ONE 19:e0313919, Apps gegen Vicon).

### perfanalytics/pose2sim
- **Lizenz:** BSD-3-Clause. **Wartung:** sehr aktiv (18.12.2026).
- **Abhängigkeiten:** opensim, rtmlib (→ onnxruntime, opencv-python), openvino, PySide6-essentials, av, caliscope,
  statsmodels, filterpy, `c3d`, bvhsdk u. a. – **schwer**; Standardmodell laut Demo-Konfiguration `Body_with_feet`
  (RTMPose via rtmlib, Modus «balanced»). Gewichtslage wie in `docs/r12/technologievergleich.md` (L).
- **Eignung:** Mehrkamera-Triangulation, Filter (Butterworth 6 Hz, Hampel), Personenverfolgung `sports2d` –
  unabhängige Gegenrechnung auf Mehransichtsdaten (A, D, J).
- **Empfehlung:** isoliert im Prüfstand, nur auf Datensätzen mit Kalibrierung; Filter-Voreinstellungen sind bereits
  in R12 übernommen.

### utahmobl/opencap-monocular
- **Lizenz:** **PolyForm Noncommercial 1.0.0** – «non-commercial use only»; SMPL/SMPL-X «Not allowed» kommerziell.
- **Abhängigkeiten:** Ubuntu 20.04/22.04, Python 3.9, NVIDIA-Treiber ≥ 520 (GPU fehlt hier), WHAM, ViTPose, DPVO, SLAHMR, OpenSim.
- **Empfehlung:** ungeeignet (Lizenz + GPU). Nur nach Freigabe des Betreibers als nicht kommerzielle Vergleichsrechnung.

### theontho/exercise-video-annotator
- **Lizenz:** MIT (2026). **Wartung:** 22.07.2026.
- **Abhängigkeiten:** torch ≥ 2.4, transformers ≥ 4.45, numpy, pillow, pyyaml, tqdm; optional `mediapipe` (Pose),
  `mlx-vlm` (nur Apple Silicon), `mlx-whisper`; FFmpeg. Modelle: X-CLIP `microsoft/xclip-base-patch32` (MIT laut
  Hugging-Face-Karte; trainiert auf YouTube-basierten Kinetics – Herkunft der Trainingsdaten beachten), VLM über MLX.
- **Funktionen:** Übungsintervalle vorschlagen, lokale Web-Prüfoberfläche (ohne Authentifizierung, nur `127.0.0.1`),
  Mehrkamera-Zeitleiste, Ground-Truth-Validierung, Auswertung (Segmentgenauigkeit, Grenzfehler, Hintergrund-FP,
  Verwechslung). Alles lokal, kein Upload.
- **Eignung R13.6:** Intervall-/Satzebene ja; **Wiederholungsgrenzen nicht** (Pose dient nur als Hinweis).
- **Empfehlung:** isoliert als Vorschlagswerkzeug für Satzgrenzen in langen Aufnahmen (MM-Fit). Ausgaben strikt als
  `automatisch vorgeschlagen` kennzeichnen; nie als Referenz (R13.6, keine Selbstbestätigung). CPU-only machbar (X-CLIP), VLM-Weg entfällt (kein Apple Silicon).

### cvat-ai/cvat
- **Lizenz:** MIT. **Version:** 2.86.1-alpha (`cvat/__init__.py`). **Wartung:** täglich.
- **Abhängigkeiten:** Docker Compose mit Django-Server, Postgres, Redis, Traefik, UI; Helm-Chart; optionale Serverless-KI.
- **Eignung:** Bildbasierte Annotation (Punkte, Skelette, Spuren), Videos in Einzelbilder; für Zeitintervalle
  (Wiederholung Start/Ende) umständlich.
- **Empfehlung:** nicht einsetzen, solange ein leichtes lokales Werkzeug genügt (Nachtrag Nr. 10). Nur bei Bedarf
  an Mehrpersonen-Annotation von Schlüsselpunkten.

### Kinovea/Kinovea
- **Lizenz:** GPL-2.0. **Wartung:** aktiv (10.12.2026). **Plattform:** Windows (.NET Framework 4.8, Visual Studio).
- **Eignung:** Einzelbild, Zeitlupe, Marken, Winkel-/Wegmessung, Kalibrierung – genau die manuellen Funktionen
  aus R13.6. Läuft auf dem Windows-Rechner des Betreibers, nicht in dieser Linux-Umgebung.
- **Empfehlung:** isoliert auf Windows für die menschliche Referenzannotation; KYDON liest nur die Exporte (KVA = XML,
  CSV). Keine Code-Übernahme (GPL).

### Google Pose Classification (ML Kit / MediaPipe)
Siehe `klassifikationsverfahren.md` §kNN. Code der ML-Kit-Schnellstart-App (`googlesamples/mlkit`, Apache 2.0):
`PoseEmbedding`, `PoseClassifier`, `EMASmoothing`, `RepetitionCounter`. Empfehlung: in `src/domain` nachimplementieren
(Apache 2.0 verlangt Lizenz- und Änderungshinweis), Trainingsposen nur aus eigenen, eingewilligten Aufnahmen
bzw. offen lizenzierten Daten (nicht die Beispiel-CSV der App – Herkunft der Bilder unbekannt).

## 2. Quellen (alle abgerufen 20.12.2026)

| Kürzel | Quelle |
|---|---|
| Repos | Klone in `/home/user/kydon-daten/_fremdcode/<owner>_<repo>` (Commits: ezc3d a0d573a, Benchmarking 3c7e4b7, FootNet bdc9726, JumpMetrics 10b66d3, BarTracker 64fa531, pose2sim 9262874, opencap-monocular 48e9456, CFRep 3809476, annotator 69e0e8a, cvat 52edaee, Kinovea 5ff5174) |
| MLKIT | https://raw.githubusercontent.com/googlesamples/mlkit/master/android/vision-quickstart/app/src/main/java/com/google/mlkit/vision/demo/java/posedetector/classification/ (PoseClassifier, PoseEmbedding, EMASmoothing, RepetitionCounter); LICENSE Apache 2.0 |
| MPPC | https://raw.githubusercontent.com/google-ai-edge/mediapipe/v0.10.14/docs/solutions/pose_classification.md (auf `master` entfernt) |
| MLKD | https://developers.google.com/ml-kit/vision/pose-detection/classifying-poses (Seite; nennt keine Zahlenwerte) |
| XCLIP | https://huggingface.co/api/models/microsoft/xclip-base-patch32 (`license: mit`) |
| Rivadulla 2021 | PLOS ONE 16(8):e0248608, doi:10.1371/journal.pone.0248608 (Crossref geprüft) |
| Renner 2024 | PLoS ONE 19(11):e0313919, doi:10.1371/journal.pone.0313919 (aus BarTracker-README, nicht abgerufen) |
