# R13.7 – Klassifikationsverfahren

Gemeinsame Datei für R13.7. Abschnitt 1 stammt von R13-R (Recherche, 20.12.2026): Grundlagen, mobile Kosten und
Einordnung von kNN/Pose Classification, DTW und multivariatem DTW. Messergebnisse auf realen Daten trägt R13-M in
eigenen Abschnitten nach; hier stehen **keine** Leistungszahlen für KYDON.

## 1. Verfahren D und E – Grundlagen (R13-R)

### 1.1 Ausgangslage in KYDON
`src/domain/repCounter.ts` zählt regelbasiert: ein Zählwinkel je Übung aus `src/data/cameraExercises.ts`,
Mindest-Amplitude 35° (`MIN_AMPLITUDE_DEG`), Hysterese, Glättung, Pflichtmerkmale aus `src/domain/motionModels`
(Haltung, Hände, Hüftweg, Phasenfolge, Ansicht). Ein Zyklus, der die Merkmale nicht erfüllt, wird nicht gezählt
(«passt nicht» / «nicht bewertbar»). Die Verfahren unten sollen diese Regeln **ergänzen**, nicht ersetzen (R13.7:
Regeln bleiben Rückfall).

### 1.2 kNN-Posenklassifikation nach Google (Pose Classification)
**Was es ist.** Einzelbild-Klassifikation einer Pose gegen eine Bibliothek beschrifteter Referenzposen
(z. B. «Kniebeuge unten», «Kniebeuge oben»). Beschrieben in der MediaPipe-Doku [MPPC] und umgesetzt in der
ML-Kit-Beispiel-App [MLKIT, Apache 2.0]:

1. **Normierung** [MLKIT `PoseEmbedding`]: Punkte auf den Hüftmittelpunkt verschieben, durch die Posengröße teilen:
   max(Rumpflänge × 2,5; größter Abstand eines Punkts zum Hüftmittelpunkt) (`TORSO_MULTIPLIER = 2.5`).
2. **Merkmalsvektor**: paarweise Abstände (3D) zwischen festgelegten Gelenkpaaren – u. a. Schulter–Ellbogen,
   Ellbogen–Handgelenk, Hüfte–Knie, Knie–Knöchel, Schulter–Handgelenk, Hüfte–Knöchel, Handgelenk–Handgelenk,
   Knöchel–Knöchel, Rumpfmitte-Abstände [MPPC Abb. 3; MLKIT].
3. **Zweistufiges kNN** [MLKIT `PoseClassifier`]: zuerst die `MAX_DISTANCE_TOP_K = 30` Proben mit kleinstem
   *maximalen* Koordinatenabstand (filtert Posen mit einem anders gebeugten Gelenk), daraus die
   `MEAN_DISTANCE_TOP_K = 10` mit kleinstem *mittleren* Abstand; Achsengewichte (1, 1, 0,2) – Tiefe z nur zu 20 %.
   Ergebnis: Stimmen je Klasse (0–10).
4. **Glättung** [MLKIT `EMASmoothing`]: exponentiell gleitender Mittelwert, Fenster 10, α = 0,2; das Fenster wird geleert, wenn
   zwischen zwei Eingaben > 100 ms liegen – gemessen mit der **Wanduhr** (`SystemClock.elapsedRealtime`). Bei einer
   Nachimplementierung auf Bildzeitstempel umstellen, sonst verhält sich der Prüfstand anders als die App (R13.5), und
   bei < 10 Bildern/s würde nie geglättet.
5. **Zählen** [MLKIT `RepetitionCounter`]: Eintritt in die Klasse ab 6 Stimmen, Austritt unter 4 (Hysterese);
   jeder Austritt = eine Wiederholung.

**Trainingsmenge** laut [MPPC]: «einige hundert» Beispiele je Endstellung, über Blickwinkel, Umgebung, Körperbau und
Varianten verteilt. Die Beispiel-CSV der App hat ungeklärte Bildherkunft → **nicht verwenden**; Referenzposen nur aus
eigenen, eingewilligten Aufnahmen oder offen lizenzierten Daten (z. B. Endstellungen aus MyDeadlift B, Multi-View A,
Sana – `recherche.md` Rang 8; Personentrennung nach R13.9).

**Mobile Kosten.** Je Bild: Normierung O(33), Merkmalsvektor ≈ 23 Abstände (ML-Kit-Liste), Suche linear über
N Referenzposen × 23 × 3 Rechenschritte. Bei N = 2 000 sind das ≈ 140 000 Multiplikationen/Bild – auf einem
Mittelklasse-Telefon weit unter 1 ms in JavaScript (Abschätzung aus der Operationszahl, **nicht gemessen**;
Messung in R13-S/performance.md). Speicher: N × 23 × 4 Byte ≈ 184 kB bei N = 2 000. Kein Modell, keine Gewichte,
keine neue Bibliothek.

**Wie es unsere Regeln ergänzt.**
- **Plausibilitätsprüfung «Bewegung passt zur gewählten Übung?»** (R13.7 vorgelagert): Endstellungen, die keiner
  Klasse der gewählten Übung nahe genug sind (Abstandsschwelle), lösen «unbekannte Bewegung» statt einer Zählung aus.
- **Verwechslungspaare** (R13.10): Schulterdrücken vs. Latzug, Kniebeuge vs. Ausfallschritt – Unterschiede liegen in
  Abständen Hand–Schulter bzw. Knöchel–Knöchel, die ein einzelner Zählwinkel nicht sieht.
- **Zweite Meinung zur Zählung**: Hysteresezähler über Klassenstimmen parallel zum Winkelzähler; Abweichung → Satz
  als «unsicher» markieren statt eine Zahl zu erzwingen.
- **Grenzen**: Einzelbild – kennt keine Reihenfolge (Abwärts vs. Aufwärts gleich), empfindlich für Blickwinkel
  (2D-Abstände) und für die z-Schätzung (daher Gewicht 0,2). Teilwiederholungen erreichen die Endstellung nicht und
  werden korrekt *nicht* gezählt – aber auch nicht als «Teilwiederholung» erkannt.

### 1.3 DTW (Dynamic Time Warping)
**Was es ist.** Abstand zweier Zeitreihen unterschiedlicher Länge/Geschwindigkeit über die beste monotone
Zuordnung der Zeitpunkte (dynamische Programmierung) [Sakoe & Chiba 1978]. Mit **Sakoe-Chiba-Band** (Fenster w)
wird die Zuordnung auf |i − j| ≤ w begrenzt – schneller und verhindert unplausible Verzerrungen.
**Untere Schranken** (LB_Keogh) erlauben, die meisten Vorlagen ohne volle DTW-Rechnung zu verwerfen
[Keogh & Ratanamahatana 2005].

**Einsatz bei KYDON.** Eine segmentierte Wiederholung (Winkelverlauf, auf feste Länge oder Dauer normiert) wird mit
Vorlagen je Übung verglichen. Liefert:
- Übungszuordnung einer Wiederholung (nächste Vorlage) und **Ablehnung** bei zu großem Abstand,
- Ausführungsähnlichkeit zur eigenen Referenzwiederholung (Technikmerkmal, nur gegen den Messfehler, Regel 7),
- Erkennung von Teilwiederholungen (Verlauf bricht vor der Umkehr ab).

**Mobile Kosten.** Eine Wiederholung bei 30 Bildern/s und 2–4 s ≈ 60–120 Punkte; volle DTW O(n·m) ≈ 14 400
Zellen, mit Band w = 10 % ≈ 2 600 Zellen je Vorlage. 50 Vorlagen ≈ 130 000 Zellen **einmal je Wiederholung**
(nicht je Bild) – vernachlässigbar (Abschätzung, nicht gemessen). Speicher O(m) mit zwei Zeilen.

**Grenzen.** Braucht vorher eine Segmentierung (die liefert der Regelzähler); Vorlagen müssen aus derselben
Winkeldefinition und Ansicht stammen (R13.11: keine inkompatiblen Winkeldefinitionen); DTW «verzeiht» Tempounterschiede
– Tempo/Ermüdung deshalb getrennt messen.

### 1.4 Multivariates DTW
**Was es ist.** DTW über mehrere Kanäle gleichzeitig (z. B. Knie-, Hüft-, Rumpfwinkel, Hüfthöhe normiert).
Zwei Varianten [Shokoohi-Yekta et al. 2017]:
- **DTW_D (abhängig):** eine gemeinsame Zeitverzerrung für alle Kanäle; Abstand je Zeitpunkt = euklidisch über Kanäle.
  Passt, wenn die Gelenke gekoppelt sind (Kniebeuge: Knie und Hüfte bewegen sich gemeinsam).
- **DTW_I (unabhängig):** jeder Kanal einzeln verzerrt, Abstände summiert. Passt, wenn Kanäle zeitlich versetzt sein
  dürfen.
- Die Autoren zeigen, dass keine Variante immer gewinnt, und schlagen eine **adaptive Wahl** je Fall vor (DTW_A).

**Einsatz bei KYDON.** Unterscheidung von Paaren, die im Zählwinkel gleich aussehen, in der Reihenfolge aber nicht:
Kniebeuge vs. Kreuzheben (Hüfte/Knie-Verhältnis über die Zeit), Thruster vs. Strecksprung, Clean vs. Kniebeuge
(R13.10). Kanäle vorher je Person normieren (z-Wert oder Körperproportion, R13.7 Normalisierung).

**Mobile Kosten.** k Kanäle × Kosten von 1.3 (DTW_D: Abstand je Zelle über k Kanäle; DTW_I: k einzelne DTW). Bei
k = 4 und Band: ≈ 10 000 Zellen je Vorlage – weiterhin je Wiederholung, nicht je Bild.

### 1.5 Vorschlag zur Einbindung (für R13-M, nicht umgesetzt)
1. Regelzähler bleibt Hauptweg und segmentiert.
2. **Vor** der Zählung: kNN-Endstellungsprüfung «passt zur gewählten Übung?» → sonst «unbekannte Bewegung».
3. **Nach** jeder segmentierten Wiederholung: multivariates DTW gegen Vorlagen der gewählten und der
   verwechselbaren Übungen → Bestätigung, «andere Übung erkannt» oder «unsicher».
4. Nur integrieren, wenn die reale Matrix (R13.10) einen belegten Gewinn zeigt (Precision/Recall je Übung und Person,
   personengetrennt nach R13.9); Vorlagen und kNN-Bibliothek nie aus der Testgruppe.
5. Fachlogik rein in `src/domain` (CLAUDE.md Regel 9); Apache-2.0-Hinweis bei Übernahme der ML-Kit-Konstanten.

### 1.6 Quellen (abgerufen 20.12.2026)
| Kürzel | Quelle |
|---|---|
| MPPC | MediaPipe «Pose Classification» (Legacy), https://raw.githubusercontent.com/google-ai-edge/mediapipe/v0.10.14/docs/solutions/pose_classification.md |
| MLKIT | googlesamples/mlkit, Android-Schnellstart, Paket `posedetector/classification` (PoseEmbedding, PoseClassifier, EMASmoothing, RepetitionCounter), Apache 2.0 |
| MLKD | https://developers.google.com/ml-kit/vision/pose-detection/classifying-poses (nennt keine Zahlenwerte; Werte oben aus MLKIT) |
| Sakoe & Chiba 1978 | IEEE TASSP 26(1):43–49, doi:10.1109/TASSP.1978.1163055 (Crossref geprüft) |
| Keogh & Ratanamahatana 2005 | Knowledge and Information Systems 7(3):358–386, doi:10.1007/s10115-004-0154-9 (Crossref geprüft) |
| Shokoohi-Yekta et al. 2017 | «Generalizing DTW to the multi-dimensional case requires an adaptive approach», Data Min Knowl Disc 31:1–31, doi:10.1007/s10618-016-0455-0 (Crossref: online 15.02.2016) |
| Guo 2025 | BlazePose + KNN + verbessertes DTW (Eigenangabe 98,33 %) – siehe `docs/r12/technologievergleich.md` |

## 2. Verfahren C – neuronaler Wiederholungszähler (R13-X2)

### 2.1 Prüfung devstar9981/pose-rep-counter (gelesen, nichts davon ausgeführt)
Stand Commit `924e92f` (7.10.2026), Quelltext unter `/home/user/kydon-daten/_fremdcode/devstar9981_pose-rep-counter/`.

| Punkt | Befund |
|---|---|
| Architektur | kausales TCN: 1×1-Eingang → 6 Residualblöcke (ReLU → kausale dilatierte Faltung k = 3 → BatchNorm → ReLU → 1×1, Dropout 0,1), Dilatationen 1–32, 64 Kanäle; Köpfe je Bild: «Wdh. läuft» (Logit), Phase (cos, sin), Übung (10 Klassen) |
| Größe | 102 541 Parameter (BatchNorm gefaltet); rezeptives Feld 127 Bilder ≈ 8,5 s bei 15/s |
| Merkmale | 13 Gelenke (Nase, Schultern, Ellbogen, Handgelenke, Hüften, Knie, Knöchel): 26 Koordinaten + 13 Sichtbarkeiten + «Person da» = 40 je Bild |
| Vorverarbeitung | Abtastung fest 15/s, Lücken ≤ 0,3 s interpoliert, sonst leer (kausal); Seitenverhältnis aufgehoben |
| Normalisierung | Ursprung Hüftmitte (sonst Schultermitte), Maßstab = laufender Median der Rumpflänge über 64 Bilder, Begrenzung ±4 |
| Phasenbestimmung | Fortschritt 0→1 je Wiederholung aus den Start-/Endmarken von RepCount-A, als Winkel auf dem Einheitskreis; Zähler summiert die Phasenumläufe, solange «läuft» ≥ Schwelle (0,6), Versatz 0,7; **keine** Trennung konzentrisch/exzentrisch |
| Training | AdamW + One-Cycle, 40 Epochen × 150 Stapel × 32 Ausschnitte à 256 Bilder, gleitender Gewichtsmittelwert 0,998; Augmentierung: Tempo 0,75–1,35, Spiegelung, Drehung ±10°, Zoom ±10 %, Rauschen 0,02 |
| Quantisierung | nur Gewichte INT8 je Ausgangskanal (106 KB im Browser); laut README nicht schneller, nur kleiner |
| Browser/CPU | eigener TypeScript-Motor (~350 Zeilen, Streaming je Bild); Angabe 0,35 ms je Bild (i7-9700F) – nicht nachgemessen |
| Posenmodell | MediaPipe Pose Landmarker **lite**, SHA-256 `59929e1d…690d574a` – identisch mit dem Modell, das R13-P für KYDON nutzt |
| Trainingsdaten | RepCount-A (Hu et al., CVPR 2022): YouTube-Videos, laut README «for research only», Kopie über Hugging Face `lmms-lab-eval/repcounta-lance`; 8 Übungen + «other», **kein Kreuzheben** |
| Eigene Ergebnisse (Angabe) | RepCount-A-Test MAE 0,255, OBO 0,62 – nicht nachgeprüft |
| Lizenz Code | Apache 2.0 (`LICENSE`, README «Code: Apache 2.0») |
| Lizenz Gewichte | **ungeklärt**: keine eigene Angabe; abgeleitet aus Videos mit Forschungsvorbehalt. `checkpoints/best.pt` ist zudem ein pickle-Format (bei uns verboten), ONNX/`.bin` sind fremd erzeugt (bei uns nur eigene ONNX) |

**Entscheidung:** Gewichte werden nicht verwendet, nicht geladen, nicht ausgeführt. Nachgebaut wurde die
Architektur (Apache-2.0-Code als Vorlage, eigene Implementierung `tools/motion-validation/neural/tcn.py`), trainiert
lokal auf zulässigen Daten (MyDeadlift-Entwicklungsgruppe CC BY 4.0, Datensatz C CC BY 4.0, Datensatz M CC BY 4.0,
eigener Generator). R13-Entwicklungsmaterial, kein Produkt.

### 2.2 Eigene Umsetzung
- Merkmale: die 40 des Originals + 3 Gelenkwinkel (Hüfte, Knie, Rumpf) = 43; Blickrichtung vereinheitlicht.
- Standardgröße 32 Kanäle, Dilatationen 1–16 (≈ 22 000 Parameter, rezeptives Feld 63 Bilder ≈ 4,2 s); zum Vergleich
  «gross» = Originalgröße (64 Kanäle, 1–32, ≈ 102 000 Parameter).
- Kein Übungskopf: der Zähler ist übungsspezifisch; fremde Bewegungen lernt er als «läuft nicht».
- Etiketten: synthetisch aus der Generator-Wahrheit; reale Clips mit einem automatisch abgeleiteten
  Bewegungsintervall (Abstand zur Ausgangshaltung > 20 % des Maximums; Umkehr = Maximum). Das ist ein Hilfsetikett
  (Herkunft «automatisch Einzelmodell»), keine Referenz; bewertet wird nur die Zahl.
- Training: PyTorch-CPU (venv `_venv-neural`, 2 Threads, `nice`), gespeichert als npz ohne Objekte; Inferenz und
  Streaming in numpy (`NumpyTCN`), Kostenmessung in JavaScript (`fusion/kosten.mjs`).
- Auswahl von Epoche, Schwelle und Versatz nur an der inneren Validierungsgruppe (nie an der herausgehaltenen).

## 3. Verfahren D – multivariates DTW mit Teilsequenzsuche (R13-X2)
- Merkmale je Bild (15/s): Hüft-, Knie-, Rumpfwinkel (/90°) + relative x, y von Schulter, Knie, Knöchel, Hand,
  Ellbogen der sichtbaren Seite (Ursprung Hüfte, Maßstab Rumpflänge, Blickrichtung vereinheitlicht), je Kanal
  z-normiert mit Kennwerten der Trainingsmenge.
- Referenzbibliothek je Falte: 6 Medoide (DTW-Abstand) der Kreuzheben-Bewegungsintervalle der Trainingspersonen;
  fremde Klassen (je 2 Medoide): synthetische Übungen der Trainings-Körperbauten, reale Kniebeugen (C, M) der
  Trainingsgruppen. Variante «individuell»: Kreuzheben-Vorlagen aus 3 Clips der Testperson (wie eine
  Referenzaufnahme in der App); diese Clips und Folgen, die sie enthalten, werden nicht bewertet.
- Zählung: SPRING (Sakurai et al. 2007) je Vorlage über den Strom, Kosten euklidisch, durch Pfadlänge normiert;
  lokale Minima mit Länge 0,4–2,5 × Vorlage; gierige Auswahl ohne Überlappung (≤ 25 %) über alle Klassen; gezählt
  wird ein Treffer der Klasse «kreuzheben» unter θ. Ordnet ein Abschnitt besser einer fremden Klasse zu, wird er
  nicht gezählt (Übungszuordnung). θ nur an der inneren Validierungsgruppe.
- Unterschied zu 1.4/1.5: dort DTW **je segmentierter Wiederholung** (Bestätigung), hier **je Bild** (Strom).
  Kosten siehe `docs/r13/mydeadlift-vergleich.md` §Laufzeit.

## 4. Verfahren E, Konfidenz und gemeinsame Fehlerquellen (R13-X2)

### 4.1 Kombination E
- Eingänge: A (produktiver Regelzähler), C (TCN, Variante `real+syn`), D (DTW, Variante `bibliothek`) auf
  derselben Folge. Mehrheit aus mindestens zwei gleichen Zählungen; ohne Mehrheit der untere Median.
- Adaptiver Zweig: verwirft A die Folge (Zählung 0) und ist die Ansicht nicht seitlich (Seitenmaß < 0,5), zählt
  der Median aus C und D. Hintergrund: A lehnt schräge und frontale Aufnahmen absichtlich als «nicht bewertbar» ab.
- Keine Gewichte, keine an Daten abgestimmten Schwellen in E selbst; damit bleibt E ohne eigenen Fitting-Schritt
  und kann die herausgehaltene Falte nicht sehen.

### 4.2 Konfidenzmerkmale (alle ohne Referenz berechenbar)
| Merkmal | Bedeutung |
|---|---|
| zustimmung | Anteil der Verfahren A, C, D, die mit E übereinstimmen |
| spreizung | größte minus kleinste Zählung |
| sicht | mittlere Sichtbarkeit von Schultern, Hüften, Knien, Knöcheln |
| praesenz | Anteil der Bilder mit erkannter Person |
| rauschen | Median der 2. Differenz des Hüftwinkels (Zittern der Punkte) |
| seitenansicht | 1 − Median(Schulterabstand quer / Rumpflänge) |
| vollstaendig | keine gezählte Wiederholung berührt den Folgenrand |
| zeitlich | mittlere beste Überlappung (IoU) der A-Wiederholungen mit C oder D |

### 4.3 Gemeinsame Fehlerquellen
A, C und D rechnen alle auf denselben MediaPipe-Punkten. Ihre Übereinstimmung ist keine unabhängige Bestätigung:
ein falsch erkannter Punktverlauf täuscht alle drei gleich. Deshalb:
1. Es werden **Verfahrensfamilien** gezählt, nicht Verfahren. Familien: MediaPipe (A, C, D), anderes Posenmodell
   (RTMPose aus R13-X1; gleiche Regel wie A, also gemeinsame Regelfehler möglich), optischer Fluss (R13-X1; ohne
   Posenmodell und ohne Regel).
2. Die Stufe «hoch» verlangt eine Wahrscheinlichkeit ≥ 0,9 **und** mindestens zwei Familien mit derselben
   Zählung. Mit nur der MediaPipe-Familie ist die höchste Stufe «mittel (eine Quelle)».
3. Die Wirkung der Zustimmung auf die Wahrscheinlichkeit wird gelernt (logistische Regression mit L2, numpy), je
   Falte auf den übrigen Falten, nur an Folgen mit Referenz. Ohne Referenz gibt es nur eine Rangordnung.
4. Auch zwei Familien sind nicht vollständig unabhängig (gleiche Aufnahme, gleiche Bildrate, gleiche Ausleuchtung);
   eine unabhängige Referenzmessung (Marker, Kraftmessplatte) ersetzen sie nicht.

### 4.4 Ergebnisse
Kennzahlen, Kalibrierungskurve und Stufen: `docs/r13/mydeadlift-vergleich.md`.
