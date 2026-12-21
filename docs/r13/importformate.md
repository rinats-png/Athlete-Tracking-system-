# R13 – Importformate (Teil 1: tatsächlich gefundene Formate je Datensatz)

Stand: 20.12.2026 · Paket R13-D. Grundlage: die tatsächlich geladenen Dateien in `/home/user/kydon-daten/<kennung>/`
(nicht die Beschreibungen der Einträge – wo sie abweichen, steht es dabei). Teil 2 (Importadapter, Zielschema
`kydon.bewegung.v1`) liefert R13-P.

Allgemein:
- Pfade unter `raw/` entsprechen der Dateiliste der Repository-API, unter `extracted/<archiv>/` dem Archivinhalt.
- Zahlen in Klammern = Anzahl Dateien. Alle Größen und SHA-256 stehen im lokalen `manifest.json`.
- **Sicherheitsregel:** NPY nur ohne Pickle (`descr` ≠ `|O`), MAT nur v5/v7.3 mit reinem Leser (kein MATLAB-Code),
  Python-/MATLAB-Skripte und Notebooks der Datensätze werden **nie ausgeführt**.

## B MyDeadlift (`B-mydeadlift/raw/`)

| Datei | Format | Inhalt |
|---|---|---|
| `Gerakan Benar/GB_Sxx_Ryy.mp4` (83), `Punggung Bungkuk/PB_…` (54), `Lutut Lebih Jari Kaki/LLK_…` (54) | MP4, H.264, 30 fps (Entwicklungsgruppe: 113 genau 30/1, 18 mit 30,02–30,21 fps Mittelwert; Testgruppe gesperrt, nicht geöffnet) | eine Wiederholung je Datei; Klasse = Präfix, Person = `Sxx`, Nummer = `Ryy` |
| Auflösung tatsächlich (131 Entwicklungsvideos) | 464×832 (97), 480×848 (23), 472×850 (10), 472×848 (1); einzelne Dateien gespeichert 848×480 mit Rotation −90° | **Eintrag nennt 1920×1080** – Dateien sind hochkant und verkleinert |
| `Extracted_keypoints.csv` | CSV, Trenner `;`, **Dezimalkomma**, UTF-8 | `Split;Label;Video;Frame;Sudut_Lutut;Sudut_Pinggul;Sudut_Punggung_Vertikal` – 21 813 Zeilen, `Split ∈ {training, testing}`, `Label ∈ {gerakan_benar, punggung_bungkuk, lutut_lebih_jari_kaki}`, Frame ab 1; Winkel in Grad aus MediaPipe Pose |

Prüfbefunde: Split-Spalte stimmt für alle 191 Videos mit der Personenregel (PRJ-B-06, PRJ-B-03 = Test) überein. Bei 20 Entwicklungsvideos
weicht die Zeilenzahl der Tabelle um 1–3 von der Bildzahl des Videos ab (Tabelle kürzer).

## A Multi-View Fitness (`A-multiview-fitness/`)

| Datei | Format | Inhalt |
|---|---|---|
| `raw/Dataset Subject-wise.zip` (nach vollständiger, SHA-geprüfter Entpackung entfernt; entpackt nach `extracted/Dataset Subject-wise/Dataset Subject-wise/subject_NNN/<übung>/<good|bad>/<front|side|diagonal>/subject_NNN_<übung>_<qualität>_<ansicht>.mp4`) | ZIP mit 1 042 MP4 | Übungen: `abs`, `back`, `bicep_curl`, `push_up`, `shoulder`, `squat`, `tricep` |
| `raw/Dataset Exercise-wise.zip`, `raw/Dataset Exercise Quality-wise.zip` | ZIP | **byte-identisch** zur Personen-Gliederung (gleiche Namen, gleiche SHA-256 aller 1 042 Einträge) → nach Prüfung entfernt (`motion:prune`), im Manifest als `entfernt` mit Begründung |
| `raw/README.md` | Markdown | Namensschema, drei Gliederungen |
| Videoeigenschaften | MP4, H.264, **15 fps**, 11 Auflösungen (überwiegend 810×1440 hochkant; auch quer und 1620×2880), 1,4–46,4 s | Werte: `manifests/A-multiview-fitness.inventar.json` |

Keine Wiederholungsmarken, keine CSV/JSON-Labels – Labels nur aus Pfad und Dateiname.

## C 3D Keypoints for Squats (`C-squat-3d-keypoints/extracted/dataset/`)

| Datei | Format | Inhalt |
|---|---|---|
| `raw/dataset.rar` | RAR (entpackt mit `bsdtar`, Datei für Datei über unsere Pfadprüfung) | 1 191 Dateien |
| `preprocessed_data/pN/points3d.trc` (131) | TRC (OpenSim), Tab, 29,97 Hz, 22 Marker HALPE-Teilmenge, Meter, Y oben | gefilterte 3D-Punkte |
| `…/angles.csv` | CSV lang: `frame,joint,x_3d,y_3d,z_3d` | **trotz Name Positionen**, 15 Gelenke |
| `…/advancedangles.csv` | CSV breit: `frame,knee_valgus_L/R,head_forward_angle,squat_depth_knee_deg,sagittal_flexion_trunk,hip_angle_L/R,hip_flexion_L/R,knee_flexion_L/R,ankle_dorsiflexion_proxy_L/R,lumbar_curvature_proxy,com_keypoints,com_mesh,com_final` | 14 Winkel (Grad) + KSP als `"x,y,z"` in einer Zelle |
| `…/reps.csv` | CSV `rep_no,start_frame,end_frame` | automatisch erkannte Wiederholungen (Autorenpipeline) |
| `…/rep_features.csv` | CSV je Wdh.: `rep_id,bottom_s,<winkel>_bottom/_min/_max…` | Merkmale je Wdh. |
| `…/meta.json`, `results.json` | JSON | Label `error_performed` **mit literalen Anführungszeichen** (`"\"correct\""`) → beim Import `strip('" ')`; enthält Windows-Pfade (nicht übernehmen) |
| `…/calibration.toml` | TOML (Pose2Sim) | Intrinsik/Extrinsik je Aufzeichnung |
| `KEY_INFO.xlsx`, `mappings.xlsx`, `final mapping.xlsx` | XLSX | Aufzeichnung → Person A–S, Qualitätshinweise |
| `height_weight_info.csv` | CSV | Größe/Gewicht je Person |

Besonderheiten: p4 ohne 3D-Daten, p105 ohne Wiederholungen, p122 fehlt (Nummerierung p1–p133, 132 Aufzeichnungen).
Rohvideos sind **nicht** enthalten.

## D Dual-System Mocap (`D-dual-mocap/extracted/`)

| Datei | Format | Inhalt |
|---|---|---|
| `02_marker_based_data/02_marker-based_data/<person>/<Aktion>.trc` (99) | TRC, Tab, **120 Hz** (Original 200 Hz laut Kopf `OrigDataRate`), 39 Marker (Plug-in-Gait-ähnlich: LASI, RASI, LPSI, RPSI, C7, CLAV, …, LHEE, RHEE), Meter | OptiTrack-Markerreferenz |
| `03_markerless_data/03_markerless_data/<person>/<front|side>/<Aktion>.csv` (294) | CSV lang: `frame,person,keypoint,x,y,confidence,subject_id,view_type,action_type,original_filename` | 2D-Punkte in Pixeln; laut mitgeliefertem Skript (gelesen, nicht ausgeführt) `yolov8n-pose.pt` (17 Punkte, COCO-Reihenfolge), mehrere Personen je Bild möglich (`person`); 30 Hz laut Eintrag |
| `01_participant_metadata/…/participant_information.xlsx` | XLSX | Teilnehmerangaben |
| `04_ code_and_model_data/…` | `.osim` (OpenSim-Modell), 3 `.py` | **nicht ausgeführt** |

Aktionen: `Walk_2km`, `Walk_5km`, `Walk_8km`, `Squat`, `Lunges`, `HighKnees`, `JumpingJacks`. Im CSV stehen teils
Kurzcodes (`KHT` …) in `action_type`. Marker-TRC für 99 von 147 Person×Aktion; markerlos vollständig (21×7×2).
**Keine Videos, keine C3D** – Eintragsbeschreibung nennt beides. TRC-Kopfzeile enthält Pinyin-Dateinamen
(`HZH_KAIHETIAO_01.trc` = Hampelmann), Personenkürzel darin nicht übernehmen. Synchronisierung Marker ↔ Smartphone:
nicht dokumentiert, beim Import über Bewegungsbeginn prüfen.

## E Running Posture (`E-running-posture/raw/`)

| Datei | Format | Inhalt |
|---|---|---|
| 93 × `.MOV` | QuickTime/MOV, H.264, hochkant in 42 verschiedenen Größen (880×1280 bis 1088×1920; nur 16 × 1080×1920), 30 fps konstant, 29,0 s | Laufband 8–13 km/h; Geschwindigkeit nur im Dateinamen (`… - 12km_h - Trim_norm.MOV`, `Name-10kmh - …`) |

Keine Labels, keine Referenzdaten. Dateinamen teils mit Vornamen → Import muss pseudonymisieren.

## F UI-PRMD (`F-ui-prmd/extracted/<Teil>/<Teil>/{Vicon,Kinect}/{Positions,Angles}/`)

| Datei | Format | Inhalt |
|---|---|---|
| `Movements`, `Incorrect Movements`: `mNN_sNN_{positions,angles}.txt` (je 398) | Vicon: Text, **Leerzeichen-getrennt**, wissenschaftliche Notation, 117 Spalten (39 Punkte × 3); Kinect: Text, **Komma-getrennt**, 66 Spalten (22 Gelenke × 3) | kontinuierliche Folge aller 10 Wdh.; Vicon 100 Hz, Kinect 30 Hz |
| `Segmented Movements`, `Incorrect Segmented Movements`: `mNN_sNN_eNN_{positions,angles}.txt` (je 3 980) | wie oben | je Datei **eine** Wiederholung (Episode `eNN`), Segmentierung durch die Autoren |

`mNN` = Bewegung 01–10, `sNN` = Person 01–10. Positionen in mm, Winkel in Grad. Kopfzeilen fehlen; Gelenkreihenfolge
laut Aufsatz (Vakanski 2018). Keine Prüfsummen an der Quelle → SHA-256 selbst berechnet.

## G Georgia Tech Lower-Limb (`G-gatech-lowerlimb/`)

| Datei | Format | Inhalt |
|---|---|---|
| `raw/readme.txt`, `raw/marker_abbreviations.txt` | Text | Struktur, Aufgaben, Ausnahmen je Person |
| `extracted/Segmentation/ABnn/<aufgabe>_parsing.mat`, `…_segmentation*.mat` (1 776) | **MATLAB 5.0** (kein HDF5) | Zyklusgrenzen (Start/Ende je Zyklus, rechts/links) und segmentierte Winkel/Momente/Leistungen |
| `extracted/ProcessedData-auswahl/ABnn/<aufgabe>/ABnn_<aufgabe>_{angle,velocity,grf,activity_flag,moment_filt}.csv` | CSV mit Kopf, 200 Hz | Auswahl für Kniebeugen, Sprünge, Ausfallschritte, Heben, Aufstehen, Step-ups, Reifenlauf (Teilentnahme aus dem 13-GB-ZIP über HTTP-Range) |
| `angle.csv` | `time,hip_flexion_r,hip_adduction_r,hip_rotation_r,knee_angle_r,ankle_angle_r,subtalar_angle_r,…_l` | OpenSim-Kinematik (Grad) |
| `grf.csv` | `time,RForceX,RForceY_Vertical,RForceZ,RCOPX,RCOPY_Vertical,RCOPZ,L…` | Bodenreaktionskraft (N), Y vertikal |
| `activity_flag.csv` | `time,left,right` | Aufgabe aktiv ja/nein |
| `extracted/Videos/` | 2 MP4 | Erklärvideos (nicht aus der Messung) |
| `raw/Code.zip` | MATLAB `.m` | nicht ausgeführt |

## K FootNet (`K-footnet/extracted/StepDetectionStudy-…/StepDetectionStudy/`)

| Datei | Format | Inhalt |
|---|---|---|
| `Data/*.npy`, `Data/OriginalDatasets/*.npy` (7) | NumPy, **`descr '|O'` = Objekt-Pickle** | **nicht lesbar ohne unsichere Deserialisierung → nicht importiert** |
| `FinalTest/y_and_yhat.mat` | MATLAB 5.0 | Zielwerte und Vorhersagen des Testsatzes (sicher lesbar) |
| `*/saved_model.pb`, `variables/*` (7 Modelle) | TensorFlow SavedModel | nicht ausgeführt |
| `Notebooks/*.ipynb` (3) | Jupyter | nicht ausgeführt |
| `*.jpg` (18), `summary_*` | Bland-Altman-Grafiken, Text | Autorenergebnisse |

## M Fatigue Squat 2026 (`M-fatigue-squat/extracted/Fatigue_Squat_2026_dataset/Fatigue_Squat_2026_dataset/`)

| Datei | Format | Inhalt |
|---|---|---|
| `participants/Sxx/Pnnn_markers.csv.gz` (99) | CSV gzip, `,`, Kopf `time,<Marker>_x,_y,_z…` | 37 Marker, m, Laborkoordinaten, 100 Hz, auf den Satz zugeschnitten |
| `participants/Sxx/Pnnn_force_plates.csv.gz` (99) | CSV gzip | `time,PLATE_1_Fx…Mz,PLATE_2_Fx…Mz`, ungefiltert, N bzw. N·m, 100 Hz; Plattenmitten (−0,698; 0) und (0; 0) m |
| `participants/Sxx/squat_repetitions.csv` (11) | CSV | `trial,rep,t_start,t_bottom,t_end` (s, gleiche Zeitbasis wie Marker) – **1 492 Wiederholungen** |
| `participants/Sxx/MVCn_Pnnn_force.csv.gz` (55), `rest_schedule.csv` (11), `static_markers.csv.gz` (11) | CSV | Maximalkraft Knie, Pausen, statische Aufnahme |
| `participants.csv`, `measured_mvc.csv`, `model/LaiUhlrich2022_symmetric.osim` | CSV, OpenSim-XML | Körpermasse, Hantelmasse, Skalierfaktoren; Modell |

Auswertung: Paket R13-B.

## N ARKit vs. Vicon (`N-arkit-vicon/extracted/ARKit-Vicon/SubN/`)

| Datei | Format | Inhalt |
|---|---|---|
| `ARKit/SubN_{Frontal,Side}.csv` (20) | CSV, `,`, Index-Spalte | `uuid,sessionId,timestamp,exerciseName,checkpointID,<Gelenk>X/Y/Z…` (17 Gelenke), 60 Hz, Unix-Zeit in s |
| `Vicon/<Übung>.csv` (80) | Vicon-Nexus-Export «Model Outputs», Zeile 2 = Rate (250), dann Gruppen-, Achsen-, Einheitenzeile | Plug-in-Gait-Gelenkzentren, -winkel, -kräfte, -momente |
| `Vicon/<Übung>.xcp` (80) | Vicon-Kalibrier-XML | Kamerakalibrierung (nicht ausgeführt, nur Daten) |

Dateinamen uneinheitlich (`Sub1 Squat.csv` vs. `squat.csv`, Tippfehler) → Leser normalisiert Übungsnamen.

## O Drop Vertical Jump unter VR (`O-dvj-vr/extracted/Data/Data/`)

| Datei | Format | Inhalt |
|---|---|---|
| `Kinematic Data/SubjectN/ASCII/<Bedingung>/<n>.csv` | Vicon-ASCII, Abschnitt `Devices`, Rate 1000 | Kraftplatten FP1/FP2 und kombiniert: Kraft, Moment, CoP |
| `Kinematic Data/SubjectN/C3D/<Bedingung>/<n>.c3d` (584) | C3D | Marker + Analog (eigener C3D-Leser nötig) |
| `Kinematic Data/SubjectN/Opensim/<Bedingung>/<n>.{trc,mot}` | TRC, MOT | Marker, OpenSim-Gelenkwinkel |
| `EMG Data/SubjectN/<Bedingung>/<n>.csv` (337) | CSV | 12 Muskeln + `syncp` |
| `Data Processing/participant log.xlsx`, `Opensim/VR-Model.osim`, `Matlab/calculate angles.m` | XLSX, OpenSim-XML, MATLAB | Teilnehmerangaben (Gesundheitsdatum, nur lokal), Modell, Skript (**nicht ausgeführt**) |

Bedingungen: `30cm` (real), `VR0cm`, `VR10cm`, `VR30cm`, `VR50cm`; `__MACOSX/` und `.DS_Store` ignorieren.

## P FreeMoCap-Validierung (`P-freemocap-validation/extracted/freemocap_validation_dataset_v1.0_sub-00N/`)

| Datei | Format | Inhalt |
|---|---|---|
| `sub-00N/task-{treadmill,balance}_trial-0N/{mediapipe,rtmpose,vitpose,qualisys}/aligned_3d_data/freemocap_data_by_frame.parquet` (je Person 16) | **Apache Parquet** | ausgerichtete 3D-Trajektorien je System; braucht einen Parquet-Leser (z. B. `pyarrow` im `_venv`) |
| `README.md`, `SHA256SUMS.txt` | Text | Beschreibung, Prüfsummen |

## Q Sana Pose Landmarks (`Q-sana-landmarks/extracted/sana-exercise-dataset-v1.0/sana-csv/<klasse>[/<unterklasse>]/*.csv`)

| Datei | Format | Inhalt |
|---|---|---|
| 330 CSV | CSV, 29 Spalten | Bildindex + 14 normierte Gelenkwinkel [0,1] + 14 Sichtbarkeiten; 10 fps; MediaPipe BlazePose heavy |

## L BioCV (nicht geladen, nur öffentliche README)

Für einen späteren Adapter (Quelle: `https://researchdata.bath.ac.uk/1258/1/README.md`, gelesen 20.12.2026):
15 Archive `Pnn.tar` (je ≈ 5–14,5 GB); je Person 9 Kalibrierdateien (Text: Bildgröße, K 3×3, L 4×4 Welt→Kamera,
5 Verzerrungsparameter OpenCV/Bouguet), 37 Versuchsordner; Primärversuche mit 9 Videos (H.265, yuv444p, MP4,
200 fps), `raw.c3d` (Qualisys), `markers.c3d` (Visual3D, mit Gelenkzentren), `led.c3d` (Zeitabgleich);
Video und Mocap bildgenau ausgerichtet (Bild 10 = Mocap-Bild 10). Versuche: 5 CMJM, 5 CMJS, 10 RUN, 10 WALK, 1 HOP,
5 markerlose Versuche, Kalibrier- und Statikversuch; `photogrammetry/` mit OBJ-Punktwolken. Errata: P04_WALK_05
fehlt, P28_RUN_10 fehlt, P08 Videoaussetzer, teils ohne `led.c3d`.

## Übersicht Formate (für R13.4)

| Format | Datensätze | Leser (Vorschlag, ohne neue App-Abhängigkeit) |
|---|---|---|
| MP4/MOV (H.264) | A, B, E | ffprobe/ffmpeg; im Browser-Prüfstand wie App |
| CSV (`,`), CSV (`;`, Dezimalkomma), CSV gzip | B, C, D, G, M, N, O, Q | eigener Leser (gzip über `zlib`) |
| TRC, MOT (OpenSim) | C, D, O | eigener Leser (Kopf 5 Zeilen, Tab) |
| C3D | O | eigener Leser (Binärformat, Kopf + Parameter + Daten) |
| Vicon-Nexus-CSV («Model Outputs»/«Devices») | N, O | eigener Leser (Abschnittsköpfe) |
| Parquet | P | `pyarrow` im `_venv` |
| Text-Matrix (Leerzeichen/Komma, ohne Kopf) | F | eigener Leser |
| JSON, TOML | C | JSON nativ; TOML einfacher Leser |
| MAT v5 | G, K | Python `scipy.io.loadmat` (rein, ohne Code) im `_venv` |
| XLSX | C, D | nur bei Bedarf (z. B. Python `openpyxl`), Inhalte nicht ins Repo |
| NPY (Objekt) | K | **gesperrt** |
| RAR | C | `bsdtar` (libarchive) über `safe_extract.py` |
