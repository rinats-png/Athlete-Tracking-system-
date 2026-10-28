# Bewegungsanalyse (außerhalb der App)

Python-Werkzeug, das aus einem Video misst – Laufform, Hantelweg, Sprunghöhe –
und bei jeder Zahl sagt, wie gut sie belegt ist. Es läuft lokal, gehört nicht
zur App und wird nicht ausgeliefert (Modell- und Datenlizenzen sind für ein
Produkt ungeklärt, siehe unten).

## Rolle: Prüfstand (seit 28.10.2026)

Die Messkette Lauf läuft seit E2 auch in der App – in TypeScript auf den
Punkten von MediaPipe Pose (Apache 2.0), siehe `docs/laufanalyse-app.md`.
Dieses Werkzeug ist dafür der **Prüfstand**:

- Es bleibt die Referenz der Rechnung. Änderungen an der Kette werden hier
  zuerst gemacht und mit `python -m bewegung pruefung` geprüft, dann in
  `src/domain/gait.ts` übertragen.
- `bewegung/app_abgleich.py` rechnet einen Lauf der App (MediaPipe-Punkte,
  ins Halpe26-Format gelegt) mit `lauf.py` nach. Am künstlichen Läufer
  stimmen die Aufsatzzeiten je Schritt überein (< 1 µs):
  `GAIT_EXPORT=/tmp/lauf.json npx playwright test tests/gait.spec.ts -g Prüfstand --project=phone`,
  dann `python -m bewegung.app_abgleich /tmp/lauf.json`.
- RTMPose/Halpe und YOLOX bleiben hier; nichts davon geht in die App, solange
  die Lizenz der Gewichte ungeklärt ist.
- Einzige gewollte Abweichung der App: die Schrittfrequenz verwirft grobe
  Aufsätze, die nicht auf dem Doppelschritt-Raster liegen (statt das Bein
  abzubrechen).

## Aufruf

```bash
cd bewegungsanalyse
.venv/bin/python -m bewegung lauf   eingang/lauf.mov              # Laufanalyse
.venv/bin/python -m bewegung lauf   eingang/lauf.mov --stativ     # Kamera stand fest
.venv/bin/python -m bewegung hantel eingang/kniebeuge.mp4 --scheibe 0.45
.venv/bin/python -m bewegung sprung eingang/sprung_240fps.mov
.venv/bin/python -m bewegung pruefung                             # künstliche Prüfung (20–40 min)
.venv/bin/python -m pytest                                        # Prüffälle (rund 2 min)
```

Ausgabe in `ausgabe/<Videoname>/`: `bericht.json` (alles), `bericht.md` und
`bericht.html` (kurz, Deutsch), `analyse.mp4` (Overlay, gleiche Zeitstempel wie
die Quelle, H.264), beim Lauf zusätzlich `aufsatz_standbild.png` und
`aufsatz_pruefbilder/` (je drei Aufsätze: vier Bilder davor und danach, auf den
Fuß zugeschnitten – zum Ansehen, Schritt 4 zweite Hälfte der Vorgabe).
Die Pose wird in `pose_roh.npz` zwischengespeichert (CPU ≈ 1 s je Bild).

## Einrichtung

`.venv/` und `modelle/` liegen lokal und sind nicht im Repo.

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
# Modelle (rtmlib, Modus „performance“) nach modelle/ entpacken:
#   https://download.openmmlab.com/mmpose/v1/projects/rtmposev1/onnx_sdk/yolox_x_8xb8-300e_humanart-a39d44ed.zip
#   https://download.openmmlab.com/mmpose/v1/projects/rtmposev1/onnx_sdk/rtmpose-x_simcc-body7_pt-body7-halpe26_700e-384x288-7fb6e239_20230606.zip
```

ffmpeg kommt aus `imageio-ffmpeg`, wenn keins im System ist. Zeitstempel
liest und schreibt PyAV (`av`).

## Aufbau

| Datei | Aufgabe |
|---|---|
| `bewegung/video.py` | Umwandeln nach H.264 (dreht nach Drehvermerk, Zeitstempel bleiben, auch variable Bildrate), Bilder mit echten Zeitpunkten lesen, mit denselben Zeitpunkten schreiben |
| `bewegung/pose.py` | YOLOX-x (Personen) + RTMPose-x Halpe26 über rtmlib, alle Personen je Bild, Zwischenspeicher |
| `bewegung/personenwahl.py` | WICHTIG 0: Wahl nach Größe und Bahn, nicht nach Zuversicht |
| `bewegung/signale.py` | Savitzky-Golay für ungleichmäßige Zeitpunkte (zweiseitig, ohne Phasenverschiebung), Hampel-Ausreißer, Lückenfüllen, Hauptfrequenz |
| `bewegung/geometrie.py` | Winkel mit ausdrücklichen Vorzeichen, eine einzige Stelle für die Laufrichtung |
| `bewegung/lauf.py` | Messkette Lauf (siehe unten) |
| `bewegung/hantel.py` | Scheibendetektor (Hough + Ellipse), Kalman + RTS, Wiederholungen, Geschwindigkeit, seitliche Abweichung |
| `bewegung/sprung.py` | Flugzeit aus Zeitlupe, h = g·t²/8 |
| `bewegung/overlay.py` | Overlay nach Schritt 5b (Platten, gesperrte Versalien, Farben ohne Ampel) |
| `bewegung/bericht.py` | JSON, Markdown, HTML; Ränge, Einordnung, Quellen |
| `bewegung/synthetik.py` | künstlicher Läufer, Sprung, gerenderte Hantelscheibe |
| `bewegung/pruefung.py` | künstliche Prüfung (Schritt 4), auch das Fehlerband je Video |
| `training/hantelscheibe_feintuning.py` | Rezept zum Feinjustieren eines Scheibendetektors (ungeprüft, wartet auf Daten) |
| `bewegung/app_abgleich.py` | Prüfstand: Lauf der App (MediaPipe) mit `lauf.py` nachrechnen |
| `tests/` | pytest |

## Messkette Lauf (Vorgabe Schritte 1–6, WICHTIG 0–6, Entscheidungen vom 27.10.)

1. **Person** nach Größe und Bahn (WICHTIG 0); Bilder mit mehreren Personen werden gemeldet.
2. **Richtung** aus Nase vor Hals (Ersatz: Zehe vor Ferse), nie aus dem Hüftweg. Danach rechnet alles im normierten System „vorn/oben“ (WICHTIG 5: Spiegelprobe).
3. **Fußpunkt-Reparatur** (WICHTIG 1): je Bild Bahn (geradlinige Fortschreibung aus zwei Bildern über die echten Zeitabstände) UND Anatomie (Unterschenkellänge); getauscht werden nur Knöchel, Ferse, Zehen. Hauptfrequenz Oberschenkel vs. Ferse vorher/nachher im Bericht.
4. **Ausreißer und Lücken**: Punkte unter Zuversicht 0,3 fehlen; Hampel-Filter; Lücken bis 0,25 Schrittzeiten werden überbrückt. Alle Fenster sind Anteile der Schrittzeit (WICHTIG 6).
5. **Grobe Aufsätze** beckenrelativ nach Zeni (Ferse am weitesten vor dem Becken, Scheitel zwischen den Bildern).
6. **Bildgenauer Aufsatz** je Schritt (Entscheidung 1): Höhe von Ferse und Großzehe über der *Standlinie des eigenen Fußes* (Lage der Großzehe im Stand als Gerade über die Zeit, Drift über ±3 Schritte gemittelt), gemessen senkrecht zur Wanderrichtung des stehenden Fußes (Kamera zieht mit) bzw. zur Bodenlinie (Kamera steht). Der Aufsatz ist der Knickpunkt „Anflug-Gerade → Höhe 0“, auf 0,25 ms zwischen den Bildern gesucht (Höhe und Geschwindigkeit, echte Bildzeitpunkte). Setzen Ferse und Zehe fast gleichzeitig auf, wird gemittelt (das Minimum zweier verrauschter Werte wäre zu früh).
7. **Bodenlinie** aus den Kontaktpunkten (Entscheidung 1, WICHTIG 3): Linie Ferse→Zehen im flachen Stand (Fenster mit der kleinsten Streuung des Fußwinkels, 15–55 % der Schrittzeit nach dem Aufsatz), als Gerade über die Zeit durch die Nachbarschritte gelegt; Startwert ist der häufigste Fußwinkel, nie die Bildkante. Mit `--stativ` zusätzlich die Gerade durch die Kontaktpunkte mehrerer Schritte (frei vom Fußlinien-Versatz, aber bei sich hebender/senkender Kamera schief – deshalb nicht Standard).
8. **Fußaufsatzwinkel** nach Altman & Davis 2012: Fußlinie Ferse → Mitte aus Groß- und Kleinzehe im Aufsatzmoment gegen dieselbe Linie im flachen Stand (die Schuhsprengung und die Lage der Keypoints fallen heraus). Der Wert im Aufsatzmoment kommt aus der Anflug-Geraden der Bilder davor (der Fuß klappt nach dem Aufsatz mit mehreren hundert Grad je Sekunde ab; eine zweiseitige Glättung zöge den Wert zur flachen Stellung – im Vergleich gemessen: Bias −1 bis −2,4° für „glatt“ und „linear“, ≤ 1° für „Anflug“). Zusätzlich im JSON: derselbe Winkel gegen die Bodenlinie.
9. Weitere Werte je Kontakt: Schienbein gegen die Senkrechte zur Bodenlinie, Kniebeugung beim Aufsatz und in der Mitte des Kontakts, Knöchel vor Hüfte / Beinlänge im selben Bild, Rumpf (Hüfte→Hals) gegen die Senkrechte, Kontaktzeit (nur ab 100 Bildern/s).
10. **Schrittfrequenz** aus den Aufsätzen beider Füße (Gerade über die Doppelschritt-Nummer je Bein).
11. **Wertung**: nur das kameranahe Bein (mittlere Zuversicht der Beinpunkte über den Clip), nur Kontakte mit Zuversicht ≥ 0,75. Nichts wird verworfen, weil es unplausibel aussieht. Beide Beine stehen getrennt im JSON (`zusammenfassung.je_bein`), das ferne nur als Rohwert.
12. **Fehlerband je Video**: dieselbe Kette am künstlichen Läufer, mit der Bildrate des Videos und dem im Video gemessenen Rauschen der Fußpunkte (im flachen Stand). Daraus „gemessen (markerlos, Fehler ±x°)“ (x = 95 % der Abweichung je Schritt) und das Band des Mittels; die Klasse Vorfuß/Mittelfuß/Ferse wird nur genannt, wenn das ganze Band in einer Klasse liegt, sonst „nicht eindeutig“.

## Annahmen

- Seitenansicht, Kamera auf Hüfthöhe, Läufer füllt einen guten Teil der Bildhöhe; 5–15 s Lauf. Geprüft wird: Hüftabstand / Rumpflänge ≤ 0,25 (sonst schräg), Anteil unsicherer Bein-Punkte, Länge.
- Ebener Boden; der Fuß liegt im Stand eine Weile flach.
- Fußpunkte des Modells (Halpe26: Ferse, Groß-, Kleinzehe) sitzen an denselben Stellen des Schuhs in Aufsatz und Stand.
- Hantel: Achse zeigt zur Kamera (Scheibe als Kreis/Ellipse sichtbar), Scheibendurchmesser bekannt (Standard 0,45 m).
- Sprung: Stativ; gleiche Körperhaltung bei Absprung und Landung.

## Gemessene Fehler (künstliche Prüfung, 27.10.2026)

Je Bildrate 24 Durchläufe à 8 s mit zufälligen Parametern (160–190 Schritte/min,
Aufsatzwinkel −10 … +20°, Rumpf 0–12°, Tempo 2,8–4,5 m/s, Kontaktanteil
0,6–0,8, Anflug des Fußes zufällig, Fersen-Keypoint 0–1,5 cm über der Sohle,
Kamera steht oder zieht mit, kippt −6 … +6° und driftet, Laufrichtung links
oder rechts, Phasenlage zufällig). Rauschen 3 px auf jedem Punkt, 4,5 px auf
den Fußpunkten, bei rund 386 px Beinlänge (≈ 1,2 % der Beinlänge für die
Fußpunkte). Abgleich gegen die wahren Aufsätze (nicht gefundene zählen nicht
in die Winkelfehler, stehen aber in „gefunden“). Neu erzeugen:
`python -m bewegung pruefung` → `ausgabe/pruefung.md|json`.

| Bildrate | Aufsätze gefunden | Fußaufsatzwinkel je Schritt: Bias / RMSE / 95 % | Mittel eines Beins 95 % | Aufsatzzeit Bias / RMSE | Schienbein RMSE | Kniebeugung Bias / RMSE | Schrittfrequenz RMSE / max | Rumpf Bias / RMSE | Kontaktzeit Bias / RMSE |
|---|---|---|---|---|---|---|---|---|---|
| 30 | 536/571 | 0,5° / 8,1° / 13,5° | 4,6° | -14 / 33 ms | 6,6° | 6,4° / 11,0° | 0,35 / 0,89 | -1,8° / 2,2° | -8 / 49 ms |
| 60 | 538/563 | 0,2° / 6,2° / 10,6° | 5,3° | -14 / 27 ms | 7,2° | 2,9° / 8,5° | 0,20 / 0,51 | -1,9° / 2,3° | 2 / 33 ms |
| 120 | 531/558 | 0,1° / 3,4° / 6,9° | 2,3° | -11 / 22 ms | 5,7° | 3,4° / 7,3° | 0,30 / 1,02 | -1,8° / 2,0° | -4 / 35 ms |
| 240 | 547/572 | -0,5° / 3,6° / 7,0° | 4,2° | -6 / 19 ms | 6,2° | 1,4° / 6,8° | 0,23 / 0,76 | -1,8° / 2,1° | -4 / 28 ms |

Doppeltes Rauschen (6 px Körper, 9 px Fuß), 60 B/s: Fußaufsatzwinkel RMSE 9,8°, 95 % 20,2°.

### Bodenlinie mit den wahren Aufsatzzeitpunkten

- Kamera um 0° gekippt: Abweichung Bias -0,35°, RMSE 0,88°
- Kamera um 5° gekippt: Abweichung Bias -0,33°, RMSE 0,81°
- Kamera um 15° gekippt: Abweichung Bias -0,25°, RMSE 0,79°

### Fußpunkt-Reparatur

- 30 % der Bilder absichtlich vertauscht: Zuordnung danach zu 100.0 % (schlechtester Lauf) konsistent.
- Schrittfrequenz ohne Reparatur 177,3, mit 171,5, wahr 171,4 /min.

### Spiegelprobe

- Größte relative Abweichung gespiegelt/ungespiegelt: 4.5e-11 %; Richtung gedreht erkannt: ja.

### Vorzeichen

- Bestanden: ja (Ferse 15,2°/15,2°, flach 0,3°/0,4°, Vorfuß -9,8°/-9,8°; Schienbein Fuß weit vorn 18,9° > unter der Hüfte -8,7°)

### Sprung (Flugzeit)

- 60 B/s: Flugzeit Bias -4,9 ms, RMSE 5,8 ms; Höhe RMSE 0,64 cm
- 120 B/s: Flugzeit Bias -2,0 ms, RMSE 4,4 ms; Höhe RMSE 0,59 cm
- 240 B/s: Flugzeit Bias -3,4 ms, RMSE 4,3 ms; Höhe RMSE 0,49 cm

### Hantel (gerenderte Scheibe)

- Mittlere konzentrische Geschwindigkeit: Bias -2,4 %, RMSE 2,7 %
- Weg RMSE 0,7 cm; seitliche Spanne RMSE 0,2 cm; Maßstab Bias 1,1 %

Lesart: Der Fußaufsatzwinkel ist je Schritt bei 120/240 Bildern/s auf rund
±7° (95 %) genau, bei 30/60 Bildern/s nur auf ±11–14°; das Mittel eines Beins
über einen Clip auf ±2–5°. Bei doppeltem Rauschen verdoppelt sich der Fehler.
Der Abstand der Klassengrenzen (−1,6° / 8,0°) ist 9,6° – eine Klasse ist aus
einem einzelnen Schritt also nie belegbar, aus dem Mittel eines Clips oft.
Die Ziele aus der Vorgabe (Schrittfrequenz < 0,1/min im Mittel, Bodenlinie
0,3°, Rumpf < 0,5°) werden bei diesem Rauschen NICHT erreicht: Schrittfrequenz
0,2–0,35/min RMSE, Bodenlinie mit wahren Aufsätzen 0,8° RMSE, Rumpf −1,8° Bias
(Fußlinien-Versatz, siehe Grenzen). Rauschfrei sind Aufsatz und Winkel
bildgenau (Prüfung beim Bau: 0–1 ms, < 1°).


Was die Prüfung NICHT kann (Vorgabe Schritt 4): Wie der Fuß kurz vor dem
Aufsatz bewegt wird, steht im künstlichen Modell so, wie es hineingeschrieben
wurde (die Anflugwerte werden je Durchlauf zufällig in breiten Bereichen
gezogen, damit kein „passender“ Fall das Ergebnis trägt). Den echten
Aufsatzzeitpunkt und damit den absoluten Fußaufsatzwinkel bestätigt nur ein
echtes Video – mit den Prüfbildern in `aufsatz_pruefbilder/` und letztlich
gegen ein Markersystem. Die Zahlen oben sind deshalb eine **Untergrenze** des
Fehlers. Laut einem Kongress-Abstract der Boise State University (2026) stimmt
markerlos gemessener Fußaufsatzwinkel nur schwach mit Markersystemen überein
(genaue Fundstelle im Projekt nachtragen) – der Fehler des Posenmodells selbst
kommt also zu den Zahlen oben hinzu.

## Grenzen

- **Perspektive**: nur Seitenebene. Schräge Kamera verkleinert alle Winkel; zu nah (Weitwinkel) verzerrt die Ränder; Kamera nicht auf Hüfthöhe kippt die Fußlinie scheinbar. Frontalebene (Knie nach innen, Becken) ist nicht messbar.
- **Ein Bein**: das kamerafernes Bein ist halb verdeckt; Seitenvergleich braucht zwei Videos.
- **Kein Weltsystem**: keine Schrittlänge, kein Tempo, keine Vertikalbewegung (WICHTIG 2). Die Kamerabewegung wird nur lokal (Zehntelsekunden) aus dem stehenden Fuß für die Höhe genutzt.
- **Bodenlinie** ohne Stativ enthält den Versatz der Fußlinie (Schuhsprengung, Keypoint-Lage), in der Prüfung −1,7 bis −2,4° im Mittel bei 0–1,5 cm Fersenversatz; das geht in Schienbein- und Rumpfwinkel ein, nicht in den Fußaufsatzwinkel.
- **Kontaktzeit** erst ab 100 Bildern/s; auch dann nur Rohwert (Fehler siehe Tabelle).
- **Hantel**: klassischer Detektor, nur an gerenderten Scheiben geprüft. Bunte/teilverdeckte Scheiben, Gegenlicht, mehrere Scheiben nebeneinander können ihn täuschen. Maßstab nur in der Scheibenebene.
- **Sprung**: Landung mit stärker gebeugten Gelenken verlängert die Flugzeit (Höhe zu groß).
- **Overlay**: Maßstab aus der kürzeren Bildseite / 1080 (Vorgabe: Bildbreite / 1080; im Querformat passten die Kacheln sonst nicht ins Bild). Die Diagrammplatte ist im Querformat flacher (22 % der Bildhöhe), kann aber die Füße verdecken; das Skelett wird darüber gezeichnet.

## Lizenzen

| Teil | Lizenz | Stand |
|---|---|---|
| rtmlib (Tau-J) | Apache 2.0 | genutzt |
| RTMPose / MMPose (Code) | Apache 2.0 | – |
| RTMPose-x Halpe26, trainiert auf **Body7** (u. a. COCO, AI Challenger, CrowdPose, MPII, sub-JHMDB, Halpe, PoseTrack18) | Gewichte: Lizenzen der Trainingsdaten **offen, nicht geklärt** (einige Datensätze nur für Forschung) | vor jeder Produktnutzung klären |
| YOLOX-x HumanArt (Personendetektor) | Code Apache 2.0; Trainingsdaten COCO + Human-Art: **offen, nicht geklärt** | dito |
| onnxruntime | MIT | – |
| OpenCV | Apache 2.0 | – |
| Pillow | MIT-CMU (HPND) | – |
| NumPy, SciPy | BSD-3 | – |
| PyAV | BSD-3; mitgelieferte FFmpeg-Bibliotheken LGPL/GPL (libx264 GPL) | nur lokal, nicht verteilen |
| imageio-ffmpeg | BSD-2; FFmpeg-Binary GPL | dito |
| torchvision (nur Training) | BSD-3; COCO-Gewichte: Annotationen CC BY 4.0, Bilder Flickr-Lizenzen – offen | Rezept, ungenutzt |

**Hantel – Suche nach vortrainiertem Modell/Datensatz (27.10.2026):**

- *BarTrace* (github.com/DaveBergstein/BarTrace): Code MIT, Modelle als MATLAB-`.mat` (ohne MATLAB nicht nutzbar), Daten nur „in the context of BarTrace“ freigegeben → **nicht brauchbar**.
- *Roboflow Universe*: laut Suchergebnis CC BY 4.0 u. a. „drax_“ (Klasse barbell-plate), „BarbellD“, „NKUST_Barbell“, „side_weight_plate_200cm_colored“ (Segmentierung), „WeightPlate“ (MIT). Aus dieser Umgebung **nicht erreichbar** (Proxy 403, Download braucht API-Schlüssel); Lizenzen nicht am Original gelesen → vor Nutzung prüfen, Namensnennung übernehmen.
- Hugging Face, Zenodo: aus dieser Umgebung nicht erreichbar.
- Ultralytics-YOLO wurde bewusst nicht vorgesehen (AGPL-3.0).

Deshalb: klassischer Detektor in `bewegung/hantel.py`, Feintuning-Rezept mit
Datenformat in `training/hantelscheibe_feintuning.py`.

## Quellen

- Altman AR, Davis IS (2012). Gait Posture 35:298–300 (Fußaufsatzwinkel, Grenzen −1,6° / 8,0°).
- Zeni JA, Richards JG, Higginson JS (2008). Gait Posture 27:710–714 (Ereignisse beckenrelativ).
- Heiderscheit BC et al. (2011). Med Sci Sports Exerc 43:296–302 (+5–10 % Schrittfrequenz).
- Linthorne NP (2001). Am J Phys 69:1198–1204 (Sprunghöhe aus Flugzeit).
- Boise State University (2026), Kongress-Abstract zur markerlosen Messung des Fußaufsatzwinkels (Fundstelle nachtragen).
