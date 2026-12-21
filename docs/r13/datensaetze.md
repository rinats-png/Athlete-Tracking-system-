# R13.2 – Bewegungsdatensätze: Register und Bestandsaufnahme

Stand: 20.12.2026 · Paket R13-D · maschinenlesbar: [`datensaetze.json`](datensaetze.json)
(`kydon.r13.datensaetze.v1`, erzeugt mit `node tools/motion-validation/register-doku.mjs`).
Lizenzen und Verarbeitungsorte: [`lizenzen.md`](lizenzen.md) · Namensnennung: [`attribution.md`](attribution.md) ·
Formate und Leser: [`importformate.md`](importformate.md).

**Personenkennungen:** Die Datensätze B und A nutzen in dieser Übersicht neutrale Projektkennungen
`PRJ-<Datensatz>-<Nr.>`. Die Zuordnung zu den Originalkennungen liegt nur lokal unter
`$KYDON_DATEN/_zuordnung/kennungen-<kennung>.json` (Rechte 600) und wird nicht ins Repository übernommen.
Die Testsperre (`tools/motion-validation/lib/aufteilung.json`) arbeitet weiterhin mit den Originalkennungen.

Alle Zahlen dieser Seite sind **an den geladenen Dateien gemessen** (ffprobe, Dateizählung, Tabellenkopf), soweit
nicht ausdrücklich «laut Eintrag» dasteht. Rohdaten liegen nur unter `/home/user/kydon-daten/<kennung>/`
(außerhalb des Repositorys); im Repository liegen nur Manifeste mit Prüfsummen
(`tools/motion-validation/manifests/<kennung>.json`) und aggregierte Inventare (`<kennung>.inventar.json`,
ohne Dateinamen).

## 1. Überblick

| K | Datensatz | Lizenz | geladen | Personen | Videos | Wiederholungen / Marken | Referenz | KI-Bild |
|---|---|---|---|---|---|---|---|---|
| B | MyDeadlift | CC BY 4.0 | vollständig, 192 Dateien, 0,13 GB | 7 | 191 MP4 | 191 (je Video 1, laut Datensatz) | keine (MediaPipe-Winkel) | ungeklärt |
| A | Multi-View Fitness | CC BY 4.0 | vollständig, 9,34 GB Archiv → 1 042 MP4 (3,0 GB) | 26 | 1 042 Dateien (15 fps, 8,25 h), **1 008 verschiedene Inhalte** | **keine Marken** | keine | ungeklärt |
| C | 3D Keypoints for Squats | CC BY 4.0 | vollständig, 1 191 Dateien | 19 | 0 | 1 340 automatisch erkannt | markerlos (RTMPose + Pose2Sim) | zulässig¹ |
| D | Dual-System Mocap | CC BY 4.0 | vollständig, 398 Dateien | 21 | **0** (Eintrag nennt Video) | keine | Marker (TRC 120 Hz) + markerlos | zulässig¹ |
| E | Running Posture | CC BY 4.0 | vollständig, 93 MOV, 1,27 GB | ≥ 21 erkennbar, 44 Videos ohne Zuordnung | 93 (hochkant, 42 Größen ≤ 1088×1920, 30 fps, 29 s) | keine | keine | ungeklärt |
| F | UI-PRMD | PDDL 1.0 | vollständig, 8 756 Textdateien | 10 | 0 | 7 960 segmentierte Episoden | Vicon + Kinect | zulässig¹ |
| G | Georgia Tech Lower-Limb | CC BY 4.0 | Auswahl (Segmentierung, Labor, Teilentnahme ProcessedData) | 12 | 2 Erklärvideos | Segmentierung je Aufgabe | Marker + Kraftplatten | zulässig¹ |
| K | FootNet | LGPL | vollständig, 56 Dateien | n. b. | 0 | – | Kraftplatte | zulässig¹ |
| M | Fatigue Squat 2026 | CC BY 4.0 | vollständig, 290 Dateien | 11 | 0 | **1 492 mit Start/Tiefpunkt/Ende** | OptiTrack 100 Hz + 2 Kraftplatten | zulässig¹ |
| N | ARKit vs. Vicon | CC BY 4.0 | vollständig, 180 Dateien | 10 | 0 | keine (Checkpoint-Spalte) | Vicon Plug-in Gait 250 Hz | zulässig¹ |
| O | Drop Vertical Jump (VR) | CC BY 4.0 | vollständig, 6 329 Dateien (3,8 GB entpackt) | 28 | 0 | 556 Sprungversuche | Marker (C3D) + Kraftplatten 1 kHz + EMG | zulässig¹ |
| P | FreeMoCap-Validierung | CC BY 4.0 | vollständig, 96 Parquet (1,6 GB), SHA256SUMS bestätigt | 6 | 0 (nur 3D-Trajektorien) | 24 Versuche, Gangzyklen nicht markiert | Qualisys (Gelenkzentren) | zulässig¹ |
| Q | Sana Pose Landmarks | CC BY 4.0 | vollständig, 330 CSV | unbekannt | 0 | keine | **keine (MediaPipe)** | zulässig¹ |
| H | Fukuchi Running | Lizenzfeld leer | **nein – Freigabe nötig** | 39 laut figshare | 0 | – | Marker + Kraft | ungeklärt |
| I | Weightlifting Clean | Lizenzfeld leer | **nein – Freigabe nötig** | 9 | 0 | – | – | ungeklärt |
| J | Benchmarking markerless | nicht prüfbar | **nein – Quelle 503 (Wartung)** | n. b. | 9 Kameras laut Auftrag | – | – | ungeklärt |
| L | BioCV (Bath 1258) | Alle Rechte vorbehalten, `staffonly` | **nein – Zustimmung nötig** | 15 | 9 Kameras, 200 fps | – | Marker + Kraft | nicht zulässig |

¹ Nur für aus Punkt- oder Winkeldaten **neu gerenderte** Darstellungen; Begründung je Datensatz in `lizenzen.md` §4.

Lokal belegt (ohne `_`-Ordner anderer Pakete): ≈ 25,5 GB nach dem Entfernen vollständig entpackter Archive
(Budget 35 GB). Entfernte Archive bleiben mit Original-Prüfsumme und Grund (`entfernt`) im Manifest; ein
erneuter Download ist jederzeit möglich (`npm run motion:download -- --quelle X`).

## 2. Befunde, die die Auswertung betreffen

### B – MyDeadlift: offizielle Trennung und Abweichung vom Eintrag

- 191 MP4 + `Extracted_keypoints.csv` (21 813 Zeilen; Spalten `Split;Label;Video;Frame;Sudut_Lutut;Sudut_Pinggul;
  Sudut_Punggung_Vertikal`, Dezimalkomma). Alle 192 Dateien gegen den SHA-256 der Mendeley-API bestätigt
  (`manifest.json`: `vollstaendig: true`, 192 Einträge). Ein älterer Zwischenstand mit 188 Einträgen stammte aus einem
  abgebrochenen ersten Lauf (Einzeldatei-Endpunkt 403) und ist seit 11:42 Uhr ersetzt.
- Personen PRJ-B-04:44, PRJ-B-05:11, PRJ-B-02:16, PRJ-B-06:30, PRJ-B-01:30, PRJ-B-07:30, PRJ-B-03:30. Klassen: korrekt 83, Knie über Zehen 54,
  runder Rücken 54.
- **Offizielle Trennung nach Personen**: Entwicklung PRJ-B-04, PRJ-B-05, PRJ-B-02, PRJ-B-01, PRJ-B-07 = **131 Videos**; Test PRJ-B-06, PRJ-B-03 =
  **60 Videos** (je 20 pro Klasse). Die `Split`-Spalte der CSV widerspricht dieser Regel in keinem Fall. Die
  Testgruppe bleibt bis zur Endbewertung gesperrt.
- **Auflösung weicht vom Eintrag ab** (gemessen nur an den 131 Entwicklungsvideos, Testgruppe nicht geöffnet):
  Eintrag 1920×1080; Dateien hochkant 464×832 (97), 480×848 (23), 472×850 (10), 472×848 (1). Bildrate 30 fps
  (18 Videos mit leicht abweichender mittlerer Rate 30,02–30,21); bei 20 Entwicklungsvideos weicht die Bildzahl der
  CSV um 1–3 vom Video ab.
- Je Video genau **eine** Wiederholung (Angabe des Datensatzes, nicht unabhängig geprüft) – für Zähler ist B allein
  ungeeignet (konstante Vorhersage «1» wäre perfekt; siehe methodischer Nachtrag zu R13-X2).
- Duplikate (nur Entwicklungsgruppe): 0 exakte, 0 visuelle (3 Kandidaten der Stufe 1, in Stufe 2 verworfen). Die
  Duplikatprüfung zwischen Entwicklungs- und Testgruppe gehört in die Endauswertung (R13-Q).
- **Sperre der Testgruppe im Werkzeug**: `quellen.json` → `sperre.muster = "_S0[47]_"`; `motion:inventory` öffnet
  diese Dateien nicht (kein ffprobe, kein Fingerabdruck), nur Größe und SHA-256 aus dem Manifest. Vorfall und
  Bereinigung: `lizenzen.md` §5a.

### A – Multi-View Fitness: drei identische Gliederungen und 33 Mehrfachlabels

- Das Gesamtarchiv (Mendeley-API, 4 Dateien, SHA-256 bestätigt) enthält dieselben Videos in drei Gliederungen
  (Subject-wise, Exercise-wise, Exercise Quality-wise). **Die drei ZIPs sind inhaltlich byte-identisch**
  (1 042 Einträge, gleiche Namen und SHA-256). Entpackt wurde nur Subject-wise; die beiden anderen ZIPs sind mit
  Begründung entfernt.
- **Nur 1 008 verschiedene Inhalte**: 33 Gruppen, in denen dieselbe Datei (gleicher SHA-256) unter
  **verschiedenen Labels** liegt – z. B. dieselbe Datei als `squat good` und `squat bad` bei derselben Person, als
  Schulter- und Trizepsübung zweier verschiedener Personen oder als Kniebeuge zweier Personen. Folge: Für
  Klassifikation und Gut/Schlecht-Bewertung müssen diese Gruppen **ausgeschlossen oder einer Seite zugeordnet**
  werden, sonst entsteht Datenleckage zwischen Personen und widersprüchliche Labels. Die Gruppen stehen in
  `/home/user/kydon-daten/A-multiview-fitness/inventar.json` (lokal, mit Dateinamen).
- Erwartet bei Vollständigkeit 26 Personen × 7 Übungen × 2 Qualitäten × 3 Perspektiven = 1 092; vorhanden 1 042.
- **Keine Wiederholungsmarken** (nur MP4 und README) – Zählung nur mit eigener Annotation.
- Visueller Duplikatabgleich (über SHA-256 hinaus, alle 1 042 Videos): **0 Kandidaten** der Stufe 1 – außer den 33
  exakten Gruppen keine Bild-Duplikate (etwa umkodierte Kopien).
- Gemessen (ffprobe): H.264, **15 fps** (alle), 11 verschiedene Auflösungen – 810×1440 (717), 540×960 (156),
  358×636 (69), 1440×810 (46), 1620×2880 (14), 960×540 (14), 348×624 (10), 360×648 (8) u. a.; Dauer 1,4–46,4 s,
  zusammen 8,25 h, 445 673 Bilder.
- Personen: 26 (PRJ-A-01 bis PRJ-A-26; 24 Personen je 42 Videos, eine Person 4, eine Person 30). Ansichten front 348, diagonal 348,
  side 346; 345 von 349 Aufnahmeereignissen mit allen drei Ansichten. Ein Video liegt unter `bicep` statt
  `bicep_curl` (Ordner/Dateiname-Widerspruch).

### C, D, F, G, K, M, N, O, P, Q – Punkt-/Signaldaten ohne Rohvideo

- **C**: keine Rohvideos, Referenz selbst markerlos (RTMPose + Pose2Sim) – keine Goldreferenz; 132 Aufzeichnungen,
  19 Personen, 7 Bedingungen (je 19, `abnormal_tempo` 18); p4 ohne 3D-Daten.
- **D**: Eintrag nennt Videos und C3D – **beides fehlt**; vorhanden 99 TRC (39 Marker, 120 Hz) und 294 markerlose
  CSV (21 × 7 × 2). Laufen nur als `Walk_8km`.
- **F**: Vicon (Leerzeichen, 117 Spalten) und Kinect (Komma, 66 Spalten); 10 Bewegungen, 10 Personen, 7 960 Episoden.
- **G**: Segmentation (1 776 MAT v5) und gezielte Teilentnahme aus `ProcessedData.zip` (13 GB) per HTTP-Range:
  1 530 CSV (Winkel, Geschwindigkeit, Bodenreaktionskraft, Aktivitätsmarke, Momente) für Kniebeuge, Sprünge,
  Ausfallschritt, Heben, Aufstehen, Step-ups, Reifenlauf. Code des Archivs nicht ausgeführt.
- **K**: alle 7 NPY sind NumPy-Objektarrays (Pickle) → nach Regel **nicht geladen**; sicher lesbar nur
  `y_and_yhat.mat`. Praktisch nicht nutzbar ohne Freigabe einer sicheren Konvertierung.
- **M** (neu, hohe Priorität; Auswertung durch Paket R13-B, hier nur Manifest/Lizenz/Bestand): **unabhängige Wiederholungsreferenz** – 1 492 Wiederholungen mit `t_start`,
  `t_bottom`, `t_end` aus dem Markersystem, 99 Sätze (92 × 15, 7 × 16), 11 Personen, Median-Dauer 2,31 s
  (P10 1,99 s, P90 2,48 s); alle Zeitmarken plausibel geordnet. Dazu 37 Marker und 2 Kraftplatten mit 100 Hz.
  Keine Videos – prüft Zähl- und Phasenlogik auf 3D-Verläufen, nicht die Kamerakette.
- **N** (neu): ARKit (2 iPads frontal/30°, 60 Hz, 437 908 Zeilen) gegen Vicon Plug-in Gait (250 Hz, 80 Aufnahmen)
  für 8 Übungen bei 10 Personen. Dateinamen mit Tippfehlern (`revesere fly`, `leg extension clunch`) – Leser muss
  normalisieren. Zeitabgleich ARKit↔Vicon selbst herstellen.
- **O** (neu): 28 Personen, 556 Drop-Vertical-Jump-Versuche + 84 Kalibrierversuche; je Versuch C3D, TRC, OpenSim-MOT
  und ASCII-CSV (Kraftplatten FP1/FP2 mit 1 000 Hz, Kraft, Moment, CoP). 3 688 `__MACOSX`-Ballastdateien.
  `participant log.xlsx` enthält Gesundheitsangaben (Instabilitätsseite) zu numerischen IDs – nur lokal.
- **Q** (neu): 330 CSV, 117 658 Zeilen, 16 Klassen (u. a. `other` 109, `row` 32, `squat` 31), 10 fps, normierte
  Winkel. **Reine MediaPipe-Ausgabe** – taugt nur für Übungserkennung, nie als Referenz für MediaPipe
  (Selbstbestätigung).

### E – Running Posture: Vornamen in Dateinamen

- 93 MOV (1080×1920 hochkant, 30 fps, ≈ 29 s), Geschwindigkeiten 8–13 km/h laut Dateiname, keine Labels.
- Die Originaldateinamen enthalten **Vornamen** (16 Dateien); das Repo-Manifest führt deshalb nur pseudonyme Pfade
  (`datei-<sha12>.mov`). Weitere Benennungen: `RunnerN` (33), `IMG_…` ohne Personenzuordnung (44) – mindestens
  21 erkennbare Personen, 44 Videos ohne Personenzuordnung (Personentrennung für Test/Entwicklung nur eingeschränkt
  möglich).
- Gemessen (ffprobe, alle 93): H.264, 30 fps konstant, Dauer 29,0 s, 80 910 Bilder; Auflösung uneinheitlich
  (1080×1920 nur 16; 42 verschiedene Größen zwischen 880×1280 und 1088×1920 – zugeschnitten/normalisiert,
  «Trim_norm»). Geschwindigkeit laut Dateiname 8 (7), 9 (25), 10 (5), 12 (19), 13 km/h (37).
- Duplikate: 0 exakt, 0 visuell (keine Kandidaten der Stufe 1).

## 3. Neue Quellen aus R13-R (Zenodo, CC BY 4.0)

Lizenz und Datenschutz je Eintrag live am Original geprüft (Zenodo-API, `metadata.license.id = cc-by-4.0`,
`access_right = open`). Beschreibungen nennen anonyme Codes bzw. «de-identified»/«anonymized»; Videos laut Eintrag
nur bei P (de-identifiziert, vor Nutzung im Inventar prüfen).

| K | Zenodo | Inhalt | Volumen | Stand |
|---|---|---|---|---|
| M | 23979972 | Kniebeugen bis Ermüdung, OptiTrack + Kraftplatten, Wiederholungszeiten | 0,13 GB | geladen, Inventar fertig |
| N | 6527283 | ARKit gegen Vicon, 8 Übungen | 1,15 GB | geladen, Inventar fertig |
| O | 25172972 | Drop Vertical Jump unter VR, C3D, Kraftplatte, EMG | 1,44 GB (entpackt 3,8 GB) | geladen, Inventar fertig: 28 Personen, 556 Sprünge (30 cm 109, VR 0/10/30/50 cm 111/112/112/112), 584 C3D, Kraftplatten 1 000 Hz, 337 EMG-CSV |
| P | 23041223 (Konzept 23041222) | FreeMoCap: MediaPipe/RTMPose/ViTPose gegen Qualisys | 1,44 GB (entpackt 1,6 GB) | geladen; Dateibaum vorab per HTTP-Range geprüft: **nur Parquet**, keine Videos; 6 Personen × 4 Versuche × 4 Systeme = 96 Dateien; alle 6 Archive gegen `SHA256SUMS.txt` der Autoren bestätigt |
| Q | 18903598 | Sana: MediaPipe-Winkel, 16 Übungen | 0,03 GB | geladen, Inventar fertig |

Bewusst **nicht** geladen (Koordinatorvorgabe und Lizenzlage): MM-Fit-Wiederholungsmarken (Lizenz fehlt), CFRep,
alle NC-Quellen, ScienceDB-Einträge mit Anmeldung.

Zuordnung zu `recherche.json` (R13-R, Schema `kydon.quelle.v1`): `quellen.json` führt je Quelle `rechercheId`
(`doi:<doi>`); für B–L `null`, weil diese Quellen schon vor R13-R im Register standen. Gleichnamige Felder
(`personen`, `uebungen`, `videos`, `wiederholungen`, `perspektiven`, `referenzverfahren`, `eignung`,
`einschraenkungen`) haben dieselbe Bedeutung; `aufloesung`/`bildrate` heißen im Steckbrief
`aufloesungLautEintrag`/`bildrateLautEintrag`, gemessene Werte stehen nur in `datensaetze.json`.

## 4. Werkzeuge

    npm run motion:sources                       # Live-Prüfung aller Einträge (Lizenz, Version, Dateien)
    npm run motion:download -- --quelle M,N      # Laden (aria2-Hülle, Rückfall curl), Prüfsumme, sicher entpacken
    npm run motion:download -- --quelle A --stichprobe
    npm run motion:verify  [-- --schnell]        # Größe/SHA-256 gegen Manifest, inkl. entpackter Dateien
    npm run motion:inventory -- --quelle A       # ffprobe, Personen, Labels, Duplikate (fortsetzbar)
    npm run motion:prune -- --quelle A --entpackte-archive
    npm run motion:register                      # erzeugt docs/r13/datensaetze.json

Sicherheitsregeln (in den Werkzeugen erzwungen): Lizenz live vor jedem Download; Abbruch bei Abweichung; keine
Anmeldung, keine Zustimmung, keine Bot-Umgehung; Entpacken mit Pfad-, Link-, Größen- und Verhältnisprüfung; keine
fremden Skripte; kein Pickle; Platzprüfung (Budget 35 GB, Reserve 15 GB frei auf dem Datenträger).
