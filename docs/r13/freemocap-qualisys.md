# R13-B2 · Markerlose Modelle (FreeMoCap, trianguliert) gegen Qualisys

Stand 2026-12-20. Paket R13-B2. Datensatz **P-freemocap**: FreeMoCap
Validation Dataset v1.0, Zenodo 23041223, CC BY 4.0. Code:
`tools/motion-validation/referenz/p_vorbereiten.py`, `p_auswerten.mjs`,
`bruecke-gang.ts`, `gemeinsam.mjs`. Kennzahlen:
`docs/r13/referenz/p-freemocap-{entwicklung,kalibrierung,test}.json`
(aggregiert, Pseudonyme sub-001 bis sub-006). Rohwerte nur unter
`/home/user/kydon-daten/_ergebnisse/r13b2/P/`.

## 1. Was vorliegt und was daraus folgt

| | |
|---|---|
| Personen / Versuche | 6 / 24: je 2 × Laufband (0,5 / 1,0 / 1,5 / 2,0 / 2,5, je 600 Bilder) und 2 × Gleichgewicht (Augen offen/zu × fester Boden/Schaumstoff) |
| Systeme | Qualisys (Marker → Gelenkzentren), MediaPipe, RTMPose, ViTPose (über FreeMoCap) |
| Form | Parquet, `trajectory = 3d_xyz`, mm, gemeinsame Bildnummern, 30 Hz |
| Videos | **keine**. Es gibt keine Bilder, also wurde nichts angesehen. |

### Geprüft: 2D oder 3D?

Es sind **triangulierte 3D-Bahnen aus mehreren Kameras**.

- Der Datensatz hat sie räumlich auf Qualisys ausgerichtet: starre
  RANSAC-Anlage mit Maßstab (7 Parameter).
- Zeitlich ist er per Kreuzkorrelation abgeglichen.
- Qualisys ist auf die Kamerabilder gemittelt und mit einem
  Butterworth-Filter (4. Ordnung, 6 Hz) geglättet.
- Quelle: Code des Repos freemocap/validation, nur gelesen, nicht
  ausgeführt; das Repo hat keine Lizenzdatei.
- Eigene Gegenprobe: Die Kreuzkorrelation der Fersenhöhe zwischen Modell und
  Qualisys hat ihr Maximum bei Versatz 0–1 Bilder (r 0,98–1,0).

**Folge für KYDON:**

- Ein Einzelhandy hat keine Triangulation. Fehler aus Tiefe, Verdeckung und
  Seitenverwechslung, wie sie ein einzelnes Bild macht, sind hier zum großen
  Teil herausgemittelt.
- Alle Posenfehler unten sind deshalb eine **Untergrenze** für dieselben
  Modelle an einem einzelnen Handy. Sie sind **kein** Messfehler von KYDONs
  Kamera.
- Für KYDON nutzbar ist dieser Datensatz vor allem als **Prüfung der
  nachgelagerten Laufkette** gegen ein Markersystem. Der Eingang ist dabei
  annähernd fehlerfrei (Qualisys) bzw. mäßig fehlerhaft (Modelle).

**Punkte:**

- Ohren, Schultern, Ellbogen, Handgelenke, Hüften, Knie, Sprunggelenke,
  Fersen, Fußspitzen.
- Punkt 0 ist die Ohrmitte. Eine Nase gibt es in Qualisys nicht.
- Augen fehlen. Deshalb ist die Unterscheidung „von vorn“ gegen „von hinten“
  (Gesichtsprüfung in `gaitView`) hier nicht prüfbar.

## 2. Referenzereignisse Gang (auto_einzelmodell, nicht referenztauglich)

- **Verfahren** (`p_vorbereiten.py`): aus Qualisys je Bedingungsfenster, fest
  vor der Auswertung.
  - Aufsatz: Fersenhöhe entlang der Körperlängsachse kreuzt
    P5 + 20 % (P5–P95) von oben.
  - Abdruck: Fußspitzenhöhe kreuzt dieselbe Schwelle nach oben.
  - Linear zwischen den Bildern.
- **Status:** nicht menschlich geprüft. Eine Höhenschwelle definiert den
  Kontakt anders als KYDON. Ein fester Versatz zwischen beiden ist deshalb
  zum Teil Definitionssache und kein Fehler von KYDON.
- **Umfang Test:** 2 Personen (sub-001, sub-003), 8 Versuche, 19 Gangfenster,
  789 Referenzaufsätze, 85 004 Bilder.
- **Umfang Entwicklung:** 3 Personen, 12 Versuche, 28 Gangfenster, 1 116
  Aufsätze.

## 3. Personentrennung und Einfrieren

| | |
|---|---|
| Seed | 20261220 (`split-p.json`) |
| Entwicklung | sub-002, sub-005, sub-006 |
| Kalibrierung | sub-004 |
| Test | sub-001, sub-003 |

- **Verfahrens-Hash `712fc87a146416ea`** (`verfahren-p.json`). Er umfasst den
  Code, beide Brücken, die Vorbereitung, die KYDON-Quellen und die
  Kalibrierung.
- Die Testpersonen wurden erst nach dem Festlegen vorbereitet und einmal
  ausgewertet.
- **Kalibrierung** (`kalibrierung-p.json`): mittlerer Versatz je Modell,
  Gelenk und Achse. Er wird nur berichtet und nirgends eingesetzt.
- **Eine Änderung in der Entwicklung:** Das Zuordnungsfenster
  Kontakt ↔ Referenzaufsatz wurde von 0,15 auf 0,3 s erweitert.
  - Grund: Die Abweichungen der Modelle lagen am Rand des Fensters
    (Maximum 149,9 ms).
  - 0,3 s ist knapp die halbe kürzeste Doppelschrittdauer, deshalb fällt kein
    Kontakt dem Nachbarschritt zu.
- **Offenlegung:** Vor der Ziehung der Gruppen geöffnet wurden:
  - sub-001 (heute Test): Laufband Versuch 1, nur Schema und Metadaten.
  - sub-002 (heute Entwicklung): nur die Schlüsselnamen.
  - Ausgewertet wurde dabei nichts.

## 4. Ergebnisse Posenerkennung (Test, 2 Personen)

### 4.1 Gelenkwinkel im Raum, Modell − Qualisys

Werte in Grad: MAE (Bias; P95), links und rechts gemittelt.

| Modell | Aufgabe | Knie | Hüfte | Sprunggelenk | Ellbogen | Schulter |
|---|---|---|---|---|---|---|
| MediaPipe | Laufband | 4,3 (+3,5; 10) | 3,3 (−0,5; 8) | 6,0 (+5,2; 13) | 4,5 (−3,0; 11) | 1,3 (+0,8; 3) |
| RTMPose | Laufband | 3,8 (+3,1; 9) | 3,6 (−0,9; 8) | 2,6 (+1,4; 6) | 5,2 (−4,0; 10) | 1,5 (+1,2; 3) |
| ViTPose | Laufband | 3,8 (+3,2; 8) | 3,8 (+0,1; 8) | 4,0 (+2,8; 9) | 5,0 (−3,4; 10) | 1,7 (+1,3; 3) |
| MediaPipe | Stehen | 3,0 (+2,5; 6) | 3,7 (+2,3; 7) | 7,8 (+7,8; 12) | 2,0 (−1,1; 5) | 0,9 (−0,8; 2) |
| RTMPose | Stehen | 2,6 (+1,4; 6) | 5,4 (−1,1; 8) | 3,5 (+3,2; 6) | 3,2 (+0,3; 7) | 1,1 (+0,8; 2) |
| ViTPose | Stehen | 2,8 (+2,0; 6) | 3,5 (−0,3; 6) | 5,7 (+5,7; 10) | 4,4 (−1,2; 8) | 1,1 (+1,1; 2) |

### 4.2 Gelenkpunkte im Raum, MAE in mm (wie vom Datensatz ausgerichtet)

| Modell | Hüften | Knie | Sprunggelenke | Fersen | Fußspitzen | Schultern | Ohren |
|---|---|---|---|---|---|---|---|
| MediaPipe (Laufband) | 23 | 24–29 | 23 | 40–41 | 27–28 | 34–40 | 86–91 |
| RTMPose (Laufband) | 29–30 | 24–28 | 13–18 | 30–31 | 18–20 | 34–40 | 72–78 |
| ViTPose (Laufband) | 34–42 | 23–25 | 26–29 | 36–37 | 33–41 | 25–32 | 57–65 |

Der Fehler von MediaPipe steigt mit dem Tempo:

| Laufband | Mittel aller Punkte (MAE) |
|---|---|
| 0,5 | 33 mm |
| 2,5 | 42 mm |
| Stehen | ≈ 35 mm |

### 4.3 Im Bild (gedachte KYDON-Kamera, gleiche Projektion)

| | MediaPipe | RTMPose | ViTPose | Qualisys verrauscht (Annahme R13-B) |
|---|---|---|---|---|
| Punkte, MAE % Rumpf, seitlich, Laufband | 5,9 (P95 14,5) | 5,3 (13,7) | 5,8 (11,6) | 3,0 (5,8) |
| Kniewinkel 2D seitlich, Laufband, MAE | 4,4° (Bias +4,1) | 4,0° | 4,7° | 3,2° |

- **Triangulierte Modelle:** Hier liegt der Bildfehler nur etwa doppelt so
  hoch wie die R13-B-Annahme.
- **Zum Vergleich ARKit** am Einzelgerät
  ([arkit-vicon.md](arkit-vicon.md)): 34–44 %.
- **Folge:** Der Fehler eines Einzelhandys dürfte zwischen diesen Werten
  liegen. Belegt ist das nicht.

### 4.4 Winkelberechnung (2D gegen 3D, fehlerfreie Qualisys-Punkte)

| Ansicht | Kniewinkel Laufband, MAE | Bias | P95 |
|---|---|---|---|
| seitlich | 0,3° | | 0,9° |
| frontal | 26° | +26° | 66° |

## 5. KYDON-Laufkette (Test)

Eingang je Gangfenster:

- Seitenprojektion, 20 s bei 30 Bildern/s.
- Fehlerband wie im Bildschirm: `errorBandForVideo`, 24 Läufe.
- Was gezeigt wird, entscheidet `gaitReport`.

| | Qualisys | MediaPipe | RTMPose | ViTPose |
|---|---|---|---|---|
| ausgewertet | 19/19 | 19/19 | 19/19 | 19/19 |
| **Schrittfrequenz**, Bias / MAE / P95 (Schritte/min) | −0,05 / 0,26 / 0,60 | −0,07 / 0,26 / 0,55 | −0,07 / 0,27 / 0,56 | −0,07 / 0,27 / 0,57 |
| Referenz im KYDON-Band (Band ≈ ±0,37/min) | 74 % | 68 % | 68 % | 68 % |
| Kontakte gefunden (Recall / Precision) | 0,98 / 1,00 | 0,67 / 0,68 | 0,97 / 0,99 | 0,84 / 0,86 |
| Aufsatz gegen Referenz, Bias / MAE (ms) | +62 / 62 | +183 / 184 | +122 / 125 | +139 / 142 |
| Kontaktzeit gegen Referenz, Bias / MAE (ms) | −134 / 137 | −217 / 221 | −289 / 292 | −289 / 293 |
| Kontaktzeit angezeigt | nein (`frame_rate`) | nein | nein | nein |
| Ansicht seitlich erkannt | 19/19 `side` | 19/19 | 19/19 | 19/19 |
| Ansicht von vorn | 18 `oblique`, 1 `back` | 19 `back` | 19 `back` | 19 `back` |
| Laufrichtung | aus Fußspitze (wie vorgesehen ohne Nase) | ebenso | ebenso | ebenso |

**Triviale Grundlinien:** optimistisch, weil aus derselben Gruppe.

| Vorhersage | MAE (Schritte/min) |
|---|---|
| konstante Schrittfrequenz | 27,6 |
| Median je Geschwindigkeit | 5,9 |
| KYDON | 0,26–0,27 |

Entwicklung (3 Personen, 28 Fenster):

- Schrittfrequenz MAE 0,36–0,37 Schritte/min (alle Systeme).
- Referenz im Band 82–86 %.
- Die P95 von 2,6 stammt aus dem langsamsten Gehen (0,5).

**Befunde:**

1. **Schrittfrequenz real belegt.** Die Schrittfrequenz ist gegen ein
   Markersystem bis auf ≈ 0,3 Schritte/min richtig, für jedes Modell und
   jede Geschwindigkeit.
   - Das Band (±0,37/min) deckt die Referenz in 68–86 % statt der
     vorgesehenen 95 %. Der Wert ist leicht zu eng.
   - Das gilt bei triangulierten Punkten, eine Untergrenze für ein Handy.
2. **Kontaktzeitpunkte bei 30 Bildern/s nicht belastbar.** Gegen die
   Höhenschwellen-Referenz:
   - Die Aufsätze liegen 60–180 ms später.
   - Die Kontaktzeiten sind 130–290 ms kürzer.
   - Bei Modellpunkten verfehlt KYDON bis zu ein Drittel der Kontakte
     (MediaPipe).
   - KYDON zeigt die Kontaktzeit bei 30 Bildern/s korrekt **nicht** an
     (`GAIT_MIN_FPS.contact` = 100). Diese Zurückhaltung ist damit real
     bestätigt.
   - Wie viel des festen Versatzes auf die Definition der Referenz entfällt,
     ist offen.
3. **Perspektive.**
   - Seitlich wird immer richtig erkannt.
   - Von vorn heißt es `back` oder `oblique`, nie `side`.
   - Ursache für `back`: Augen und Nase fehlen im Datensatz, die
     Gesichtsprüfung kann nicht greifen.
   - `oblique` bei Qualisys: Die Gelenkzentren der Schultern liegen enger als
     die Modellpunkte.

## 6. Negativkontrolle Wiederholungszähler

Laufen und Stehen, seitliche Projektion. Regeln `back_squat` und `lunge`.
Erwartet: 0 Wiederholungen.

| Gruppe | Stehen (alle Systeme) | Laufband bis 1,5 | Laufband 2,0 | Laufband 2,5 |
|---|---|---|---|---|
| Test | 0 | 0 | 1 von 4 Fenstern zählt 1 (alle Systeme) | 0 (Qualisys), 1 Fenster mit 1 (RTMPose) |
| Entwicklung | 0 | 0 | **Qualisys 5–6 von 6 Fenstern, 72–85 Zählungen (36–42 je Minute)**; Modelle 22–33 je Minute | Qualisys 3–4 von 4, 17–19 je Minute |

- **Bewegungsregel, nicht Posenerkennung.** Mit fast fehlerfreien
  Markerpunkten zählt KYDON das Laufen bei 2,0 einer Entwicklungsperson als
  Kniebeuge oder Ausfallschritt.
- **Zweck der Regeln.** In der App wählt der Nutzer die Übung selbst. Ein
  Lauf vor der Kamera bei gewählter Kniebeuge ist also kein Normalfall.
- **Folge:** Die Regeln trennen Laufschritte aber nicht sicher von
  Kniebeugen und Ausfallschritten.

## 7. Fehler nach Kategorien

| Kategorie | Befund (Test) |
|---|---|
| Posenerkennung | Trianguliert: Gelenkwinkel MAE 1–8°, Punkte 13–42 mm (Ohren 57–91 mm). Bild: 5–6 % der Rumpflänge (Annahme R13-B 3 %). Untergrenze, nicht Einzelhandy. |
| Bewegungsregel | Gangkette: Kontakte aus Modellpunkten unvollständig (Recall 0,67–0,97). Zähler: Laufen bei 2,0 wird bei einer Entwicklungsperson massenhaft als Kniebeuge oder Ausfallschritt gezählt, im Test vereinzelt. |
| Wiederholungszählung | Negativkontrolle: Stehen 0; Laufen siehe §6. Schrittzählung: Kadenz MAE 0,26/min. |
| Winkelberechnung | Seitlich 0,3° (2D gegen 3D); frontal für das Knie ungeeignet (+26°). Modelle seitlich 2D-Knie 4,0–4,7°. |
| Zeitliche Auswertung | Kadenz real belegt; Aufsatz +60–180 ms, Kontaktzeit −130–290 ms (bei 30 Bildern/s nicht gezeigt, korrekt). Band der Kadenz deckt 68–86 % statt 95 %. |
| Perspektiverkennung | Seite 100 %. Vorn/hinten nicht prüfbar (kein Gesicht im Datensatz). Von vorn nie `side`. |

## 8. Was für KYDONs Kamera gilt und was nicht

- **Gilt (nachgelagerte Logik):**
  - Schrittfrequenz aus Seitenansicht bei 30 Bildern/s, gegen ein
    Markersystem.
  - Die Zurückhaltung bei Kontaktzeit und Fußaufsatz unter 100 Bildern/s.
  - Seitenerkennung.
  - Der Befund, dass Laufschritte die Kniebeugen- und Ausfallschritt-Regeln
    passieren können.
- **Gilt nicht:**
  - Keine Zahl hier ist ein Fehler von MediaPipe an einem einzelnen Handy.
    Die Punkte sind aus mehreren Kameras trianguliert und vom Datensatz
    ausgerichtet.
  - Höhere Bildraten (120/240) sind nicht geprüft (nur 30 Hz).

## 9. Vorschläge (nicht umgesetzt, `src` unverändert)

1. **Kadenzband prüfen.** `cadence95` aus dem künstlichen Läufer deckt die
   reale Abweichung nur zu 68–86 % (Ziel 95 %). Prüfen, ob eine Untergrenze
   für das Band nötig ist, z. B. die Auflösung durch die Bildrate.
2. **Abgrenzung Laufen gegen Kniebeuge.** Die Regeln `back_squat` und `lunge`
   sollten Laufen nicht als Wiederholung zählen. Prüfen, ob ein Merkmal hilft,
   etwa der Wechsel der Standbeine oder die Dauer je Zyklus.
   - Nur mit eigener Prüfung gegen Verwechslungen.
   - Nur hinter dem Vorschauschalter.

## 10. Namensnennung und Werkzeuge

Cherian, Aaron (FreeMoCap-Projekt): *FreeMoCap Validation Dataset:
Multi-Camera Markerless Motion Capture of Treadmill Gait and Standing
Balance*, Zenodo, doi:10.5281/zenodo.23041223, Version 1.0, CC BY 4.0.

**Bearbeitung:**

- auf 33 Punkte abgebildet
- projiziert, teils verrauscht
- Gangereignisse automatisch abgeleitet

**Werkzeuge:**

- Parquet gelesen mit `pyarrow==22.0.0` in `/home/user/kydon-daten/_venv`,
  installiert mit
  `uv pip install --python …/_venv/bin/python pyarrow==22.0.0`.
- Python mit `-I`, ohne pickle.
- Das Repo freemocap/validation ist nur als Dateibaum geholt, dazu
  Konfigurationen und Ausrichtungscode zum Lesen (`repo_klon.mjs`, ohne Blobs
  und LFS). Ausgeführt wurde daraus nichts.
