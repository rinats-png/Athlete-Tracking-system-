# Kamera-Architektur (R12)

Gemeinsame Beschreibung der Kamerakette. Jeder Abschnitt gehört dem Paket,
das ihn geschrieben hat (s. `docs/r12/aufgabenregister.json`).

## Skelettmodul

*Paket R12.4. Stand 20.12.2026. Code: `src/domain/skeleton/`, Prüffälle:
`tests/skeleton*.spec.ts` (Generator `tests/skeletonSynth.ts`).*

> **Monokulare Tiefe ist eine Modellschätzung, keine Vermessung.**
> Jede Größe, in die z oder Weltkoordinaten eingehen, trägt das im Typ:
> `SkeletonFrame.depthEstimated` ist das Literal `true`,
> `AngleMeasurement.depthEstimated` ist `true` für `image3d` und `world3d`.
> Kein Teil dieses Moduls ist gegen eine Referenzmessung geprüft.

### Zweck und Grenzen des Moduls

Ein reines Fachmodul (kein React, kein DOM, kein Netz, keine Abhängigkeit von
MediaPipe), das aus den 33 Punkten der Pose-Erkennung ein stabiles,
gekennzeichnetes Skelett macht — für Bewegungsmodelle, Biomechanik,
Technikfeedback, Lauf- und Sprunganalyse. Es **misst und kennzeichnet**, es
**bewertet nicht**: keine Idealwinkel, keine Normen, keine Diagnosen. Alle
Schwellen sind **Erkennungsparameter** (wann ist ein Punkt nutzbar, wann ein
Sprung unplausibel), keine physiologischen Grenzwerte; sie sind nur an
künstlichen Daten geprüft.

Es speichert nichts. Der Tracker hält nur einen kurzen gleitenden Puffer
(Profil der letzten 6 s, letzte zwei Lagen je Punkt) im Speicher; vollständige
Bild-für-Bild-Skelettdaten werden nicht aufbewahrt.

### Entwicklungsstufe je Teil

Stufen nach `docs/r12/agenten-briefing.md`: 0 Konzept · 1 Algorithmus
vorbereitet · 2 implementiert · 3 synthetisch geprüft · 4 mit realen
Aufnahmen geprüft · 5 gegen unabhängige Referenz validiert · 6 auf
Echtgeräten unter Zielbedingungen verifiziert.

| Teil | Datei | Stufe | Anmerkung |
|---|---|---|---|
| 33 Punkte, Adapter, Typen | `landmarks.ts` | 3 | Indizes gegen `POSE_INDEX` und `gait.MP` geprüft |
| Geometrie 2D/3D, Winkel zu Achsen | `geometry.ts` | 3 | Seitenverhältnis über isotrope Einheiten |
| Sichtbarkeit, Güte je Punkt und Punktmenge | `quality.ts` | 3 | `presence` wird genutzt, sobald die Pipeline sie liefert |
| Segmente, Proportionsprofil | `segments.ts` | 3 | Profil 2D blickwinkelabhängig (s. Grenzen) |
| One-Euro-Filter (live) | `filter.ts` | 3 | gegen unabhängige Nachschrift von Algorithmus 1 geprüft |
| Nullphasiger Butterworth (Datei) | `zeroPhase.ts` | 3 | Vergleich mit One-Euro und `smoothing.ts` unten |
| Unplausible Sprünge | `plausibility.ts` | 3 | zwei Fehlverwerfungen im synthetischen Lauf gefunden und behoben |
| Seitentausch erkennen und korrigieren | `sides.ts` | 3 | ganz und je Gruppe (Gesicht, Rumpf, Arme, Beine) |
| Kameranahe Seite | `sides.ts` | 3 | Aufnahmeregel nach Wade 2023 |
| Blickrichtung, Spiegelprüfung | `sides.ts` | 3 | beruht auf geschätzter Tiefe |
| Personenwechsel nach Verlust | `identity.ts` | 3 | kein biometrischer Nachweis |
| Tracker (Zeitachse, Halten, Wiederaufnahme) | `tracker.ts` | 3 | 2,5–4,3 ms je Bild auf dem Prüfrechner (unter Last) |
| Gelenkwinkel, Neigungen, Methodenwahl | `angles.ts` | 3 | Vergleich 2D/3D unten |

Nichts hat Stufe 4 oder höher. Dafür fehlen reale Aufnahmen (Prüfmodus
R12.17) und Referenzmessungen.

### Schnittstelle (Auszug)

Import immer über `src/domain/skeleton` (`index.ts`).

| Bereich | Wichtigste Exporte |
|---|---|
| Punkte | `LANDMARK_NAMES` (33, Reihenfolge wie MediaPipe Pose), `LM` (Name → Index), `SIDE_OF`, `MIRROR`, `SIDE_GROUPS`, `CORE_POINTS` |
| Rahmen | `ImagePoint {x, y, z, visibility, presence}` (fehlende Werte `null`), `WorldPoint` (Meter, Ursprung Hüftmitte), `SkeletonFrame {t, aspect, image, world, depthEstimated: true}`, `toSkeletonFrame({t, aspect, landmarks, worldLandmarks?})` |
| Geometrie | `toIso2/3`, `jointAngle2/3`, `planeJointAngle3`, `signedAngle2`, `inclinationFromVertical2/3`, `lineAngle2/3`, `projectOnPlane3` |
| Güte | `pointConfidence`, `pointState` (`visible`/`occluded`/`outOfFrame`/`missing`), `setQuality(frame, Punkte)` → Stufe `good`/`limited`/`insufficient` mit fehlenden Punkten und Grund, `bestSideQuality`, `windowQuality` |
| Segmente | `SEGMENTS`, `segmentLength(frame, id, 'image2d' \| 'world')`, `buildProfile`, `addProfileSamples` + `profileFromSamples` (gleitend), `bodyUnits`, `relativeLengths` |
| Glättung live | `oneEuroStep`, `filterPoint`, `DEFAULT_FILTER` je Klasse (`head`, `torso`, `limb`, `distal`) |
| Glättung Datei | `zeroPhaseSeries(t, y, {cutoffHz})`, `zeroPhaseFrames(frames)`, `butterworthLowpass2`, `filtfilt`, `uniformRate`, `interpolateAt` |
| Plausibilität | `checkSegments`, `isImplausibleJump`, `jumpSpeed`, `blameSegments` |
| Seiten | `correctSides`, `swapGroups`, `predictPoint`, `estimateFacing`, `sideConsistency`, `cameraNearSide` |
| Identität | `compareIdentity` → `same`/`possibleChange`/`unknown` mit Gründen |
| Tracker | `startTracker(params?)`, `stepTracker(state, t, frame \| null)` → `TrackedFrame` (geglättet + `measured`/`measuredWorld` ungeglättet, Status je Punkt, Ereignisse) |
| Winkel | `measureJointAngle(frame, joint, side, method)`, `bestSideJointAngle` (kameranahe Seite zuerst), `segmentInclination`, `trunkInclination`, `recommendedMethod(view, hasWorld)`, `RATING_SUITABLE` |

Jeder Winkel kommt als `AngleMeasurement {deg, method, depthEstimated,
confidence, held}`; der Aufrufer muss `method` und `depthEstimated`
weitergeben (Anzeige, Speicherung von Kennzahlen).

**Messen oder anzeigen?** `TrackedFrame.image`/`world` sind One-Euro-geglättet
und damit bei schneller Bewegung verzögert — für die Anzeige. Für Messwerte
`measured`/`measuredWorld` (geprüft, Seiten korrigiert, ungeglättet) nehmen
und, wenn die ganze Aufnahme vorliegt, mit `zeroPhaseFrames` nullphasig
glätten.

### Einbindung und was die Pipeline zusätzlich liefern muss

`src/lib/pose.ts` gehört dem Kamerapaket und ist **nicht** geändert. Heute
gibt `detect()` je Punkt nur `{x, y, visibility}` zurück; z, `presence` und
die Weltkoordinaten werden verworfen. Für das Skelettmodul braucht es:

| Feld | Quelle in tasks-vision 1.1.0 | Wofür | ohne |
|---|---|---|---|
| `z` je Punkt | `NormalizedLandmark.z` („smaller … closer to the camera“, Maßstab ≈ x) | `image3d`-Winkel, Blickrichtung, kameranahe Seite, Seitentausch in der Seitenansicht | nur 2D; Seitenansicht-Rumpftausch nicht entscheidbar; kameranahe Seite nur über Sichtbarkeit |
| `presence` je Punkt | `NormalizedLandmark.presence` („within image bounds“, kann fehlen) | `outOfFrame` ≠ `occluded`; Güte = min(visibility, presence) | Bildrand nur über Koordinaten erkennbar |
| `worldLandmarks[0]` | `PoseLandmarkerResult.worldLandmarks` (Meter, Ursprung Hüftmitte) | `world3d`-Winkel, Weltprofil, Plausibilität in Metern, Identität | keine Weltwinkel, Identität nur 2D |
| Zeit in Sekunden | Bildzeitpunkt (`requestVideoFrameCallback` → `mediaTime`/`captureTime`, Datei: echte Bildzeit) | Filter, Geschwindigkeiten, Halten | Uhrzeit des Aufrufs statt Bildzeit → Fehler bei schwankender Bildrate |
| `aspect` | `videoWidth / videoHeight` des **erkannten** Bildes | isotrope Winkel | Winkel im Querformat verzerrt |
| Modellvariante | `lite`/`full` | Protokoll, Vergleich | – |

Weitere Regeln für die Pipeline:

- **Nie ein gespiegeltes Bild an die Erkennung geben.** Gespiegelt wird nur die
  Anzeige (wie heute in `CameraCounter.tsx`). Sonst sind links und rechts
  vertauscht; der Tracker meldet das nach 15 Bildern als Ereignis
  `sidesMirrored`, kann es aber nicht sicher von einer Fehlzuordnung trennen.
- `numPoses: 1` bleibt; ein Personenwechsel ist darum nur über Verlust und
  Wiederfinden erkennbar (Ereignis `identity`). Zwei gleichzeitig sichtbare
  Personen kann das Modul nicht trennen.
- Optionen `minPoseDetectionConfidence`, `minPosePresenceConfidence`,
  `minTrackingConfidence` laut Typdefinition je 0,5 (Voreinstellung); ob die
  Erkennung intern glättet, ist **ungeprüft** (Echtgerät, R12.17). Falls ja,
  ist die One-Euro-Glättung doppelt; dann `startTracker({ smooth: false })`.

Vorschlag für die Anbindung (gehört R12.5/R12.17):

```ts
const r = landmarker.detectForVideo(video, timeMs)
const frame = toSkeletonFrame({
  t: timeMs / 1000,
  aspect: video.videoWidth / video.videoHeight,
  landmarks: r.landmarks[0] ?? [],          // x, y, z, visibility, presence
  worldLandmarks: r.worldLandmarks[0],      // Meter, Hüftmitte = 0
})
const step = stepTracker(state, timeMs / 1000, frame)  // frame null = keine Person
state = step.state
```

### Verfahren und Quellen

- **Punktmodell:** 33 Punkte der BlazePose-Topologie (Bazarevsky et al. 2020,
  arXiv:2006.10204), Reihenfolge und Namen wie MediaPipe Pose. Modellkarte
  «BlazePose GHUM 3D» (Google 2021; Zusammenfassung in
  `docs/laufanalyse-app.md`): z nur „up to scale“, aus synthetischen Daten
  gelernt, nicht für metrische Tiefe; eine Person, bis etwa 4 m.
- **Isotrope Einheiten:** x·aspect, y, z·aspect (Bildhöhe = 1). Erst dann
  sind Winkel im Bild unabhängig vom Seitenverhältnis (dieselbe Rechnung wie
  `jointAngle` in `repCounter.ts`).
- **Güte:** `pointConfidence` = Minimum aus `visibility` und `presence`;
  nutzbar ab 0,5 (wie `MIN_VISIBILITY` in `repCounter.ts`), «gut» ab 0,8.
  Zustand je Punkt: sichtbar, verdeckt (visibility niedrig), außerhalb
  (presence niedrig oder Koordinate außerhalb), fehlend.
- **Proportionen:** Segmentlängen relativ zur eigenen Rumpflänge (Hüftmitte →
  Schultermitte), keine pauschalen Körpermaße. Im Bild erscheint ein Segment
  durch Verkürzung kürzer, kaum länger → Bezug = oberes Quantil (0,9) der
  letzten Sekunden; in der Welt Median. Mindestens 8 Messungen.
- **One-Euro-Filter:** Casiez, Roussel, Vogel 2012, „1 € Filter“, CHI
  2012, S. 2527–2530, doi:10.1145/2207676.2208639, Algorithmus 1
  (Ableitung gegen den letzten gefilterten Wert). Geschwindigkeit in
  Rumpflängen je Sekunde, damit die Parameter nicht vom Abstand zur Kamera
  abhängen. Abgestimmte Startwerte (synthetisch, keine Norm): Kopf/Rumpf
  f_min 1 Hz, β 5, f_d 1 Hz; Glieder/Hände/Füße f_min 0,5 Hz, β 3,
  f_d 4 Hz.
- **Butterworth nullphasig:** Tiefpass 2. Ordnung, bilineare Transformation
  mit Vorverzerrung, vor- und rückwärts (= 4. Ordnung ohne Phase), ungerade
  Randspiegelung. Voreinstellung 6 Hz = Sports2D/Pose2Sim-Voreinstellung
  laut `docs/r12/technologievergleich.md` §7.1 [RD-S2D]; eine Primärquelle
  zur Wahl der Grenzfrequenz ist dort nicht abgerufen → Parameter, keine Norm.
  Ungleichmäßige Zeitstempel: lineares Umtasten, filtern, zurücklesen.
- **Plausibilität:** Segmentlängen-Konstanz (Bild: höchstens 30 % über dem
  Bezug; Welt: ± 30 % oder 8 × beobachtete Streuung des Segments; nie unter
  0,15 Rumpflängen Abweichung) und Geschwindigkeitsgrenze 40 Rumpflängen/s
  (Sprünge unter 0,25 Rumpflängen nie). Schuld trägt der Endpunkt mit der
  größten Bewegung (in der Welt: Weltbewegung). Verworfene Punkte werden bis
  0,25 s gehalten (`held`), danach `missing`.
- **Seitentausch:** Bahnvorhersage mit konstanter Geschwindigkeit über die
  echten Zeitabstände + Anatomie (Länge zum festen Nachbarn), nach dem Muster
  von `repairFeet` in `domain/gait.ts`. Tiefe geht mit Gewicht 0,5 ein.
  Gesamttausch nur, wenn der Rumpf ihn für sich stützt; danach Arme, Beine,
  Gesicht einzeln. Getauscht wird nur bei Kosten < 50 % und Gewinn
  ≥ 0,1 Rumpflängen je Paar.
- **Kameranahe Seite:** mittlere Tiefe von Schulter und Hüfte je Seite
  (Welt vor Bild-z), Mindestunterschied 0,15 Rumpflängen; ohne Tiefe
  ersatzweise die Sichtbarkeit (gekennzeichnet `by: 'visibility'`). Grund:
  Wade 2023 (PLoS One 18:e0293917, doi:10.1371/journal.pone.0293917, laut
  `technologievergleich.md`): verdeckte Seite mit etwa doppelt so großer
  Streuung. `bestSideJointAngle` nimmt darum zuerst die kameranahe Seite.
- **Knöchelwinkel:** gemessen, aber `RATING_SUITABLE.ankle = false` — bei
  Wade 2023 Übereinstimmungsgrenzen um ± 12°, von den Autoren als zu hoch für
  die Praxis bezeichnet (laut `technologievergleich.md`).
- **Personenwechsel:** nach einer Lücke Vergleich mit dem Stand davor:
  Ortssprung über die Gehzulage (3 Rumpflängen/s × Lücke + 0,75), Maßstab
  (Faktor > 1,35), Proportionen (mittlerer |ln Verhältnis| über ≥ 4 Segmente;
  Welt 0,12, Bild 0,2). Stark: Ort, Weltproportionen; schwach: Maßstab,
  Bildproportionen; «möglicher Wechsel» bei einem starken oder zwei schwachen
  Hinweisen. Das ist **kein biometrischer Nachweis** und wird nicht
  gespeichert; es soll nur verhindern, dass Messreihen zweier Personen
  unbemerkt verschmelzen.

### Vergleich 2D gegen 3D (synthetisch)

Aufbau (`tests/skeletonVergleich.spec.ts`, eigener Generator
`tests/skeletonSynth.ts`): Gliederpuppe mit bekannten Gelenkwinkeln, feste
Kamera auf Hüfthöhe (Hochformat 1080 × 1920, senkrechter Bildwinkel 65°,
2,8 m), Blickwinkel 90° (Seite), 60°, 45°, 30°, 0° (vorn); 120 Bilder je
Fall; rechte Körperseite. Abbildung mit echter Perspektive; z wie MediaPipe
relativ zur Hüftmitte im Maßstab der Bildbreite.

Fehlerannahmen — **alle angenommen, nicht gemessen**:
- *ideal*: kein Rauschen (zeigt nur den Projektionsfehler).
- *rauschen*: Bild σ 0,004 Bildhöhen, Bild-z σ 0,0085 (≈ 3 cm),
  Welt σ 1,5 cm (x, y) und 3 cm (z).
- *tiefe×0,7*, *tiefe×0,5*: dazu eine systematisch gestauchte Tiefe (das
  Modell unterschätzt Tiefenunterschiede; Größe unbekannt, darum zwei Stufen).

Mittlerer absoluter Fehler in Grad (MAE) aus dem letzten Lauf; vollständige
Tabellen mit P95 und Vorzeichen druckt der Prüffall.

| Größe | Ansicht | 2D ideal | 2D rauschen | Welt rauschen | Welt tiefe×0,5 |
|---|---|---|---|---|---|
| Kniewinkel (Kniebeuge) | Seite 90° | 1,0 | 2,7 | 4,0 | 4,0 |
| | schräg 45° | 6,9 | 7,6 | 4,9 | 6,7 |
| | schräg 30° | 14,0 | 14,5 | 5,3 | 10,8 |
| | vorn 0° | 37,8 | 39,7 | 5,9 | 18,7 |
| Hüftwinkel (Kniebeuge) | Seite 90° | 1,6 | 3,1 | 4,0 | 3,8 |
| | vorn 0° | 22,3 | 21,8 | 5,2 | 7,6 |
| Rumpfneigung (Kniebeuge) | Seite 90° | 0,0 | 1,3 | 1,6 | 1,6 |
| | vorn 0° | 20,0 | 18,9 | 2,3 | 9,8 |
| Ellbogenwinkel (Curl) | Seite 90° | 0,0 | 4,3 | 7,3 | 7,3 |
| | vorn 0° | 35,5 | 33,1 | 9,6 | 15,9 |

Ergebnis:
1. **Seitenansicht:** Für Beugen/Strecken in der Sagittalebene ist der
   Bildwinkel am besten (2,7° Knie, 1,3° Rumpf unter Rauschen). Die
   geschätzte Tiefe fügt dort nur Rauschen hinzu.
2. **Schräg ≤ 45° und vorn:** Der Bildwinkel ist für Beugewinkel unbrauchbar
   (Knie 7–40° MAE, systematisch zu groß). Ein 3D-Winkel ist nur so gut wie
   die Tiefenschätzung: am Knie 5–6° bei unverzerrter Tiefe, 7–19° bei halbierter.
   Welche Lage zutrifft, kann nur eine Referenzmessung zeigen.
3. **Telefon geneigt:** 10° Drehung um die Blickachse ergeben 10° Fehler in
   der Rumpfneigung — in 2D **und** in Weltkoordinaten (die Welt-y-Achse ist
   die Kameraachse, keine Lotrechte). Gelenkwinkel ändern sich nicht (0,0°).
   Für Neigungen braucht es die Schwerkraftrichtung des Telefons (nicht Teil
   dieses Moduls).
4. Daraus `recommendedMethod`: Seite → `image2d`; sonst `world3d` nur mit
   Weltkoordinaten und als Schätzung gekennzeichnet, ohne → kein Winkel.

### Glättung: One-Euro (live) gegen nullphasig (Datei) gegen Bestand

`tests/skeletonGlaettung.spec.ts`: Bildlage des Knies in Rumpflängen,
Seitenansicht, Rauschen σ 0,03 Rumpflängen (**Annahme**), 8 s je Lage.
Verglichen mit dem Bestand `domain/smoothing.ts` (Hampel + lokales Polynom).
Der Kalman-/RTS-Glätter aus `barPath.ts` ist nicht exportiert und nicht
verglichen. Werte: Lage-RMS (Rumpflängen) · Geschwindigkeits-RMS
(Rumpflängen/s) · Verzögerung (ms, Verschiebung mit kleinster Abweichung;
± 6 ms Auflösung bei der langsamen Kniebeuge).

| Verfahren | Kniebeuge 2 s, 30 B/s | Laufen 0,7 s, 30 B/s | Laufen 0,7 s, 60 B/s | Kniebeuge, 2 % Ausreißer |
|---|---|---|---|---|
| roh | 0,030 · 0,56 · 6 | 0,030 · 0,56 · −1 | 0,028 · 1,09 · 0 | 0,079 · 1,62 · −4 |
| One-Euro Glieder (live) | 0,018 · 0,25 · **44** | **0,045** · 0,85 · 21 | **0,037** · 1,03 · 19 | 0,069 · 1,33 · 18 |
| Hampel + Polynom, `smoothSeries` (live, +120 ms) | 0,017 · 0,27 · 8 | 0,025 · 0,56 · −5 | 0,023 · 0,82 · −3 | 0,017 · 0,27 · 6 |
| Butterworth 6 Hz nullphasig (Datei) | 0,017 · 0,27 · 6 | 0,023 · 0,49 · −4 | **0,018 · 0,63** · −2 | 0,047 · 0,77 · −4 |
| Butterworth 4 Hz nullphasig (Datei) | **0,014 · 0,17** · 6 | 0,033 · 0,74 · −7 | 0,029 · 0,89 · −4 | 0,039 · 0,49 · −4 |
| Hampel + Butterworth 6 Hz (Datei) | 0,017 · 0,27 · 6 | 0,023 · 0,49 · −4 | 0,018 · 0,63 · −2 | **0,017 · 0,27** · 5 |

Bei ungleichmäßigen Zeitstempeln (± 30 % eines Bildabstands) arbeitet der
Butterworth über das Umtasten wie bei gleichmäßigen (0,016 · 0,24 · 6).
Über eine ganze Aufnahme (`zeroPhaseFrames`, Kniebeuge seitlich, Rauschen
wie im Vergleich 2D/3D) sinkt der Fehler des Kniewinkels gegen die Wahrheit
von 4,1° auf 2,5° (2D) und von 5,2° auf 3,0° (Welt).

Ergebnis:
1. **Kein pauschaler Ersatz.** Nullphasig heißt: keine Verzögerung — der
   Vorteil für Umkehrpunkte und Geschwindigkeiten in der Dateianalyse. Im
   Lagefehler ist der Butterworth 6 Hz bei langsamer Bewegung nicht besser
   als der vorhandene Hampel + Polynom; bei schneller Bewegung und 60 B/s
   schon (0,018 gegen 0,023).
2. **Die Grenzfrequenz hängt von der Bewegung ab:** 4 Hz ist für die
   Kniebeuge besser, für das Laufen schlechter als 6 Hz. Eine feste
   Voreinstellung für alle Übungen ist nicht belegt; die Bewegungsmodelle
   (R12.2) sollten sie je Bewegung setzen und an realen Aufnahmen prüfen.
3. **Ausreißer zuerst entfernen:** Butterworth allein verschmiert sie
   (0,047); mit Hampel davor 0,017 — wie es auch die Voreinstellung von
   Sports2D/Pose2Sim tut (laut `technologievergleich.md`).
4. **One-Euro nur für die Anzeige:** bei der Kniebeuge 44 ms Verzögerung,
   beim Laufen im Lagefehler schlechter als roh (die Verzögerung kostet mehr,
   als das Glätten bringt). Messwerte deshalb aus `measured`.

### Tracker (synthetisch)

`tests/skeletonTracker.spec.ts`, 20 Prüffälle: Stand mit Rauschen
(Lagefehler 0,0055 → 0,0024 Bildhöhen), Kniebeuge (`measured` = Eingabe,
keine Verwerfung, kein Tausch), Seitentausch ganz und nur Beine, Ausreißer
(Geschwindigkeit), zu langes Segment, Tiefenfehler nur in der Welt,
Verdeckung (gehalten ≤ 0,25 s, dann fehlend, danach frisch), kurzer Verlust
mit Wiederaufnahme und Bestätigung, Personenwechsel am selben Ort
(Proportionen) und an anderer Stelle (Ort, sofort), gespiegelte Pipeline,
Seitenverhältniswechsel, veraltete Bilder, Laufzeit (2,5–4,3 ms je Bild,
900 Bilder, Prüfrechner unter Last; auf dem Telefon nicht gemessen).

Im synthetischen Lauf gefundene und behobene Fehler (je ein Regressionsfall):
- Kurze, in Blickrichtung liegende Segmente (Hüftbreite in der
  Seitenansicht) wurden durch Rauschen allein als «zu lang» verworfen →
  Untergrenze in Rumpflängen; Welt-Toleranz wächst mit der beobachteten
  Streuung des Segments.
- Ein reiner Beintausch in der Seitenansicht wurde als Gesamttausch gelesen
  (Schultern und Hüften liegen im Bild übereinander) → Gesamttausch nur mit
  Rückhalt im Rumpf, Tiefe im Abstandsmaß.

### Grenzen

- **Tiefe:** z und Weltkoordinaten sind Schätzungen des Modells; Rauschen,
  Verzerrung und Stauchung sind unbekannt (alle Fehlerannahmen oben sind
  Annahmen). Weltkoordinaten haben die Kameraachsen, keine Lotrechte.
- **Profil 2D** hängt vom Blickwinkel ab; nach einem Wechsel der Ansicht
  braucht es einige Sekunden, bis das gleitende Profil nachzieht.
- **Seitentausch:** gesichert wird Stetigkeit, nicht die anatomische
  Wahrheit; war schon das erste Bild vertauscht, bleibt es vertauscht.
- **Identität:** nur nach Verlust und Wiederfinden; zwei Personen
  gleichzeitig im Bild nicht trennbar (`numPoses: 1`). Kein biometrischer
  Nachweis.
- **Glättung live:** kausal, verzögert bei schneller Bewegung. Ob MediaPipe
  selbst schon glättet, ist ungeprüft.
- **Schwellen** sind an künstlichen Daten abgestimmt. Die künstliche Figur
  hat starre Segmente, gleichförmiges Gaußrauschen und keine echten
  Verdeckungen, Kleidung oder Bewegungsunschärfe.
- Für Wurf- und Schlagbewegungen kann die Geschwindigkeitsgrenze
  (40 Rumpflängen/s) zu eng sein; aus dem Bewegungsmodell höher setzen.

### Nächste Schritte (für Stufe 4)

1. Pipeline liefert z, `presence`, `worldLandmarks` (Tabelle oben; R12.5/R12.17).
2. Im Prüfmodus (R12.17) auf dem Echtgerät aufzeichnen: Rauschen von x/y,
   z und Welt im Stand je Punkt und Abstand; Häufigkeit von Seitentausch,
   Verwerfungen, Verlusten; ob die Erkennung intern glättet.
3. Mit diesen Messwerten die Fehlerannahmen im Vergleich 2D/3D ersetzen und
   die Schwellen nachstellen.
4. Kniewinkel der kameranahen Seite gegen annotierte Schlüsselbilder
   (Umkehrpunkte) prüfen; Grenzfrequenz je Bewegung festlegen.
