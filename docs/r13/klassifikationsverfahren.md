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
