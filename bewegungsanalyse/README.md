# Bewegungsanalyse (außerhalb der App)

Python-Werkzeug, das aus einem Video misst – Laufform, Hantelweg, Sprunghöhe –
und bei jeder Zahl sagt, wie gut sie belegt ist. Es läuft lokal, gehört nicht
zur App und wird nicht ausgeliefert (Modell- und Datenlizenzen sind für ein
Produkt ungeklärt, siehe unten).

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

ERGEBNISSE_EINFÜGEN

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
