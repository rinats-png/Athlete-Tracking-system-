# Biomechanische Bewegungsanalyse (R12.6)

Stand: R12.6. **Kein Merkmal ist über Entwicklungsstufe 3 (synthetisch geprüft).** Geprüft ist an einer
räumlichen Strichfigur mit bekannter Wahrheit (`tests/biomechSynth.ts`), nicht an echten Menschen und nicht gegen
eine Referenzmessung. Stufe 4 braucht reale Aufnahmen, Stufe 5 eine unabhängige Referenz (s. § 9).

Code: `src/domain/biomech/` (rein: kein React, kein DOM, kein Speicher, kein Netz). Vertrag mit R12.7–R12.9:
`src/domain/biomech/types.ts` (unverändert). Prüffälle: `tests/biomech.spec.ts`, `tests/biomechCalibration.spec.ts`.
Kalibrierung: [kalibrierung.md](kalibrierung.md).

## 1 Drei Ebenen, getrennt

| Ebene | Typ | Was | Wer |
|---|---|---|---|
| Messwert | `FeatureValue` | Was die Kamera misst: Wert, Einheit, Unsicherheit `u` (± ≈ 95 %), Qualität 0–1, Seite | `closeBiomechRep` |
| Beobachtete Abweichung | `Observation` | Veränderung gegen eine **eigene** Referenz (Satzbeginn, Kalibrierung, frühere Einheit), `beyondError` nur über dem Messfehler beider Seiten | `setObservations` |
| Fachliche Bewertung | — | nur mit belegter, geprüfter Regel (Regel 11); **nicht** Teil dieses Pakets | R12.8 / Trainingsregeln |

Kein Merkmal enthält einen Idealwinkel, einen Grenzwert, eine Diagnose oder eine Aussage zum Verletzungsrisiko.
Die Quellen begründen, **warum** ein Wert beobachtenswert ist, nicht was «gut» ist. Die Prüfung
`Katalog › keine Idealwinkel oder Grenzwerte in den Texten` hält das fest.

## 2 Ablauf live

```
Bild (33 Punkte, x/y/Sichtbarkeit) ──► pushBiomechFrame  (Puffer ≤ 20 s, nur im Speicher)
Zähler: neue Wiederholung (Rep)    ──► collectNewReps     → RepFeatures je Wiederholung, Puffer geleert
Satzende                           ──► setObservations(reps, 'setStart' | Kalibrierung | frühere Einheit)
```

- `startBiomech(rule, calibration?)` — Regel aus `src/data/cameraExercises.ts`, Kalibrierung optional (auch mehrere
  Datensätze, je Ansicht einer).
- `pushBiomechFrame(state, t, landmarks, view, aspect)` — `view` wie `estimateView` (`'unclear'` = schräg geschätzt)
  oder `null` (je Bild aus Schulterbreite/Rumpf geschätzt).
- `closeBiomechRep(state, rep) → RepFeatures` bzw. bequem `collectNewReps(state, counter.reps.reps)`.
- `setObservations(reps, ref) → Observation[]` — Satzbeginn = Mittel der ersten zwei Wiederholungen, Vergleich =
  Mittel der letzten zwei; `reps` nennt die späteren Wiederholungen, die einzeln über dem Messfehler liegen.
- **Frontzählung** `startFrontReps` / `stepFrontReps`: Kniebeuge und Ausfallschritt zählt der Zähler seitlich über den
  Kniewinkel. Von vorn zeigt der Oberschenkel zur Kamera und der Zähler zählt nichts. Für die frontalen Beinmerkmale
  zählt diese Hilfe mit derselben Logik (`stepReps`) die Höhe der Hüftmitte über den Knöcheln (Prozent der
  Rumpflänge, Mindestweg 25 % — Erkennungsschwelle dieses Pakets, keine Norm). Anzeige und Satzergebnis bleiben
  beim Zähler.

**Datensparsam:** Bild-für-Bild-Daten werden nie gespeichert und nie gesendet. Der Puffer lebt nur im Speicher,
höchstens 20 s, und wird nach jeder Wiederholung bis zu ihrem Ende geleert. Gespeichert werden darf nur
`RepFeatures` (Prüfung `Sammler › nur Messwerte je Wiederholung, Bildpuffer wird geleert`).

**Anbindung an die Kamera — umgesetzt vom Koordinator nach dem Merge (ohne Frontzählung):** `CameraCounter.tsx`
startet den Sammler beim ersten Zählbild mit `useCalibrations().latest`, schiebt jedes Bild nach `stepCounter` in
den Puffer und schließt neue Wiederholungen ab. Am Satzende gehen `setObservations(…, 'setStart')`, die Merkmale und
`FEATURE_FAMILIES` an die Satzzusammenfassung (R12.8); die Merkmale gehen außerdem an `fromCounterSummary` (R12.9).
Scheitert der Sammler, zählt der Zähler weiter. Prüffall: `tests/biomechWiring.spec.ts`, derselbe Ablauf wie im Zähler.
Die Frontzählung ist nicht angeschlossen: Sie würde die angezeigte Zahl ändern und gehört zu R12.2 (Entscheidung offen).
Ursprünglicher Vorschlag, neben
dem Einhängepunkt von R12.8 (`feedback.current?.frame(lm, v, now / 1000)`), nicht darin:

```ts
// beim Start des Satzes
bio.current = startBiomech(rule, calibrations)                  // Kalibrierung optional (R12.7), aus useCalibrations().latest
front.current = FRONT_REP_RULES.includes(rule.id) && view === 'front' ? startFrontReps(rule) : null
// je Bild, direkt neben feedback.current?.frame(...)
bio.current = pushBiomechFrame(bio.current, now / 1000, lm, v, aspect)
if (front.current) front.current = stepFrontReps(front.current, now / 1000, lm, aspect)
const done = collectNewReps(bio.current, front.current ? front.current.reps.reps : counter.current.reps.reps)
bio.current = done.state
repFeatures.current.push(...done.features)                       // → R12.8 (repFeatures), R12.9 (speichern)
// Satzende: setObservations(repFeatures.current, 'setStart') → R12.8 (observations), families: FEATURE_FAMILIES
```

## 3 Unsicherheit je Wert

`u` ist ± in der Einheit des Merkmals (≈ 95 %), quadratisch addiert aus:

| Teil | Rechnung | Datei |
|---|---|---|
| Rauschen | σ je Bild robust aus zweiten Differenzen (1,4826 · MAD / √6); nach Savitzky-Golay (5 Bilder, quadratisch) · 0,70, am Rand der Wiederholung · 1/√(Fenstergröße); u = 2,5 · σ (1,96 plus Zuschlag für die Auswahl des Extremwerts). Flaches Extrem (viele konkurrierende Bilder, § 8.4): Wert = Mittel der konkurrierenden Bilder statt ihres Maximums | `measure.ts` |
| Bildrate | Extrem zwischen zwei Bildern: \|d2\|/8 (geglättet), an scharfer Umkehr \|d2 roh\|/4; Extrem am Rand der Wiederholung: Glättungsversatz + halber Bildschritt; Zeiten: 2 · Bildabstand | `measure.ts` |
| Ansicht (seitlich/schräg) | Gierwinkel ψ aus Schulterbreite/Rumpf (nur Bilder mit unverkürztem Rumpf); Wert zusätzlich mit um 1/cos ψ gestreckten waagerechten Anteilen gerechnet, Unterschied = Ansichtsfehler | `compute.ts` |
| Ansicht (frontal) | Abweichung von vorn ψ; Vorlage der Knie erscheint seitlich (sin ψ · Vorlage) — Projektionsfehler für Kniewinkel, Hüftverschiebung, Kniebreite | `compute.ts` |

- **Falsche Ansicht:** kein Wert, sondern `unavailable` mit Grund `view`. Seitenmerkmale gelten in `side` und
  `oblique` (mit größerem `u`), Frontmerkmale nur in `front`. Übersteigt `u` die Grenze des Merkmals (`maxU`: 12° —
  Wade 2023 nennt ± 12° «zu hoch für die Praxis» —, 0,15 Rumpflängen, 0,25 Verhältnis, 0,25 s), kein Wert: Grund
  `view`, wenn der Ansichtsfehler überwiegt, sonst `other`.
- Weitere Gründe: `fewFrames` (unter 6 Bilder), `occluded` (unter 60 % der Bilder mit allen Punkten),
  `lowVisibility` (keine Ansicht bestimmbar), `calibration` (Merkmal braucht eine Kalibrierung dieser Ansicht bzw.
  ihr fehlt der Bezug).
- **Nicht in `u`:** die systematische Abweichung der Posenerkennung (Gelenkmitten; Ota 2020, Washabaugh 2022,
  Needham 2021) und die **Perspektive** (Punkte in verschiedener Tiefe erscheinen verschieden groß). Beide sind bei
  gleicher Aufstellung in allen Wiederholungen ähnlich und heben sich im Vergleich im Satz weitgehend auf.
  Absolutwerte sind darum nicht mit Laborwerten vergleichbar. Synthetisch bei 4 m Abstand: Winkel in der Bildebene
  unter 3°, Lagen aus Punkten gleicher Tiefe unter 0,03 Rumpflängen, Lagen aus Punkten verschiedener Tiefe (Hand vor
  dem Körper ↔ Fuß) bis 12 % (Zerlegung, Bezugsebene der kameranahen Seite und Freigabe je Merkmal: § 8); frontal bei tiefer Kniebeuge (Knie zur Kamera) Kniebreite rund 12 % größer.
- **Über dem Messfehler** (Regel 7, wie `src/domain/change.ts`): \|delta\| > √(u_Referenz² + u_Vergleich²); bei
  gleichen `u` ist das 1,96 · √2 · σ = `DETECTION_FACTOR`. Grundlage Hopkins 2000.

Annahmen dieses Pakets (ungeprüft, Stufe 3, keine Referenzwerte): Schulterbreite/Rumpf in reiner Frontansicht 0,6
(für die Seitenansicht, ψ eher überschätzt) bzw. 1,06 (für die Frontansicht; eigene Setzung, oberes Ende der Spanne
0,73–1,06 der künstlichen Körper, echte Aufnahmen können darüber liegen); Vor-/Rückweg der Hüfte bis 0,3
Rumpflängen; Oberschenkel mindestens 50 % seiner Länge im Bild für den Projektionswinkel; Mindestweg der Frontzählung
25 % Rumpflänge. Mit einer Frontkalibrierung ersetzt die eigene Schulterbreite die Annahme.
Der Seitenvergleich am Ellbogen (`elbow_flex_turn_lr`, `elbow_flex_diff`) ist bei Klimmzug, Latzug und
Schulterdrücken nur im Prüfmodus sichtbar: Liegen die Arme nicht in der Bildebene, deckt u die Drehung nicht ab, auch nicht mit
Frontkalibrierung (ohne gemessene Abweichungszahl).

## 4 Übungen → Merkmale (15 vorrangige Übungen)

| Übung | Regel | Ansicht der Regel | Gelenk-/Lagemerkmale | Zeitmerkmale | Hinweis |
|---|---|---|---|---|---|
| Back Squat | back_squat | side | `knee_flex_max`, `hip_flex_max`, `trunk_incl_max`, `shank_incl_max`, `depth`, `hip_path_x`, `heel_rise`, `ext_sync`, `knee_fppa`, `knee_fppa_diff`, `knee_sep`, `hip_shift`, `pelvis_tilt`, `onset_lag`, `knee_hip_ratio`, `count_rom` | `turn_hold`, `eccentric_s`, `concentric_s`, `rep_s` |  |
| Front Squat | front_squat | side | `knee_flex_max`, `hip_flex_max`, `trunk_incl_max`, `shank_incl_max`, `depth`, `hip_path_x`, `heel_rise`, `ext_sync`, `knee_fppa`, `knee_fppa_diff`, `knee_sep`, `hip_shift`, `pelvis_tilt`, `onset_lag`, `knee_hip_ratio`, `count_rom` | `turn_hold`, `eccentric_s`, `concentric_s`, `rep_s` |  |
| Kreuzheben | deadlift | side | `knee_flex_max`, `hip_flex_max`, `trunk_incl_max`, `hip_path_x`, `heel_rise`, `hip_share_early`, `onset_lag`, `knee_hip_ratio`, `hand_foot_x_max`, `bar_path_x`, `count_rom` | `turn_hold`, `eccentric_s`, `concentric_s`, `rep_s` |  |
| Rumänisches Kreuzheben | hip_hinge | side | `knee_flex_max`, `hip_flex_max`, `trunk_incl_max`, `hip_path_x`, `heel_rise`, `hip_share_early`, `onset_lag`, `knee_hip_ratio`, `hand_foot_x_max`, `bar_path_x`, `count_rom` | `turn_hold`, `eccentric_s`, `concentric_s`, `rep_s` |  |
| Ausfallschritt | lunge | side | `knee_flex_max`, `hip_flex_max`, `trunk_incl_max`, `shank_incl_max`, `depth`, `heel_rise`, `ext_sync`, `knee_fppa`, `hip_shift`, `pelvis_tilt`, `count_rom` | `eccentric_s`, `concentric_s`, `rep_s` |  |
| Bulgarische Kniebeuge | lunge | side | `knee_flex_max`, `hip_flex_max`, `trunk_incl_max`, `shank_incl_max`, `depth`, `heel_rise`, `ext_sync`, `knee_fppa`, `hip_shift`, `pelvis_tilt`, `count_rom` | `eccentric_s`, `concentric_s`, `rep_s` | gleiche Kamera-Regel wie der Ausfallschritt (vorderes Bein, Seitenansicht); Seitenvergleich über je einen Satz pro Seite |
| Liegestütz | push_up | side | `elbow_flex_max`, `elbow_flex_min`, `body_line`, `shoulder_swing`, `count_rom` | `turn_hold`, `eccentric_s`, `concentric_s`, `rep_s` |  |
| Klimmzug | pull_up | front | `elbow_flex_turn_lr`, `elbow_flex_diff`, `shoulder_tilt`, `trunk_lateral`, `count_rom` | `turn_hold`, `eccentric_s`, `concentric_s`, `rep_s` |  |
| Bankdrücken | bench_press | side | `elbow_flex_max`, `elbow_flex_min`, `bar_path_x`, `shoulder_swing`, `count_rom` | `turn_hold`, `eccentric_s`, `concentric_s`, `rep_s` |  |
| Schulterdrücken | shoulder_press | front | `elbow_flex_turn_lr`, `elbow_flex_diff`, `wrist_height_diff`, `shoulder_tilt`, `trunk_lateral`, `count_rom` | `eccentric_s`, `concentric_s`, `rep_s` |  |
| Hip Thrust | hip_thrust | side | `hip_flex_min`, `knee_flex_top`, `count_rom` | `eccentric_s`, `concentric_s`, `rep_s` |  |
| Kettlebell Swing | kettlebell_swing | side | `knee_flex_max`, `hip_flex_max`, `trunk_incl_max`, `knee_hip_ratio`, `hand_foot_x_max`, `trunk_swing`, `wrist_over_shoulder_max`, `count_rom` | `eccentric_s`, `concentric_s`, `rep_s` |  |
| Bizepscurl | biceps_curl | side | `elbow_flex_max`, `elbow_flex_min`, `shoulder_swing`, `trunk_swing`, `count_rom` | `eccentric_s`, `concentric_s`, `rep_s` |  |
| Rudern | bent_over_row | side | `trunk_incl_max`, `elbow_flex_max`, `shoulder_swing`, `trunk_swing`, `count_rom` | `eccentric_s`, `concentric_s`, `rep_s` | sitzendes Kabelrudern: Regel seated_cable_row mit denselben Oberkörpermerkmalen |
| Strecksprung | squat_jump | side | `knee_flex_max`, `hip_flex_max`, `trunk_incl_max`, `onset_lag`, `count_rom` | `eccentric_s`, `concentric_s`, `rep_s` | Flugzeit und Sprunghöhe gehören zur Sprunganalyse; hier nur Ausholbewegung und Streckreihenfolge |

Alle Kamera-Regeln (Abdeckung über die 15 hinaus):

| Regel | Ansicht | Merkmale | Grund ohne Gelenkmerkmale |
|---|---|---|---|
| back_squat | side | 20 (16 Gelenk/Lage) |  |
| front_squat | side | 20 (16 Gelenk/Lage) |  |
| deadlift | side | 15 (11 Gelenk/Lage) |  |
| hip_hinge | side | 15 (11 Gelenk/Lage) |  |
| lunge | side | 14 (11 Gelenk/Lage) |  |
| push_up | side | 9 (5 Gelenk/Lage) |  |
| dip | side | 6 (3 Gelenk/Lage) |  |
| pull_up | front | 9 (5 Gelenk/Lage) |  |
| lat_pulldown | front | 9 (6 Gelenk/Lage) |  |
| bent_over_row | side | 8 (5 Gelenk/Lage) |  |
| shoulder_press | front | 9 (6 Gelenk/Lage) |  |
| bench_press | side | 9 (5 Gelenk/Lage) |  |
| biceps_curl | side | 8 (5 Gelenk/Lage) |  |
| sit_up | side | 4 (1 Gelenk/Lage) |  |
| crunch | side | 4 (1 Gelenk/Lage) |  |
| jumping_jack | front | 2 (1 Gelenk/Lage) |  |
| thruster | side | 17 (14 Gelenk/Lage) |  |
| kettlebell_swing | side | 11 (8 Gelenk/Lage) |  |
| hip_thrust | side | 6 (3 Gelenk/Lage) |  |
| squat_jump | side | 8 (5 Gelenk/Lage) |  |
| seated_cable_row | side | 7 (4 Gelenk/Lage) |  |
| butterfly | front | 3 (0 Gelenk/Lage) | Zählgröße ist der Handabstand (Lage), kein Gelenkwinkel; Ellbogenwinkel bei fast gestrecktem Arm von vorn unsicher |
| clean_and_jerk | front | 3 (0 Gelenk/Lage) | mehrphasige Bewegung (Zug, Ablage, Stoß) mit Punkten außerhalb der Bildebene; eigene Phasenanalyse fehlt |
| kettlebell_clean_press | front | 3 (0 Gelenk/Lage) | mehrphasig und einseitig; eigene Phasenanalyse fehlt |

## 5 Merkmale

Spalten: Ansicht (`side`, `oblique`, `front`), Einheit (`deg` Grad, `rel` Rumpflängen, `ratio` Verhältnis, `s`
Sekunden), Stufe 0–6 (§ 9), Kalibrierung `no` / `benefits` / `required` ([kalibrierung.md](kalibrierung.md)), Familie
für die Hinweise von R12.8 (`FEATURE_FAMILIES`: `rom` = größerer Wert ist größerer Umfang, `sideDiff` =
Seitenunterschied).

¹ Allen Grenzen gemeinsam: «Beschreibender Messwert der Kamera; kein Idealwert, keine Bewertung, keine Diagnose, keine
Aussage zu Verletzungsrisiko.» Danach folgt das Merkmalseigene.

| Merkmal | Name | Regeln | Ansicht | Punkte | Einheit | Formel | Voraussetzungen | Fehlerquellen | Quellen (DOI) | Grenzen | Stufe | Kalibrierung | Familie |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `knee_flex_max` | Knieflexion, größte | back_squat, front_squat, thruster, deadlift, hip_hinge, lunge, squat_jump, kettlebell_swing | side, oblique | hip, knee, ankle | deg | max über die Wiederholung von 180° − ∠(Hüfte, Knie, Knöchel) der kameranahen Seite im Bild (isotrop), geglättet (Savitzky-Golay, 5 Bilder) | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Kamera schräg zur Bewegungsebene: Bildwinkel ≠ Gelenkwinkel (als Ansichtsfehler in u); Verdeckung durch Hantel, Scheiben, Bank, weite Kleidung; abgewandte Seite unsicherer (Wade 2023); Zittern der Punkte, niedrige Bildrate | Escamilla 2001 10.1097/00005768-200101000-00020; Schoenfeld 2010 10.1519/JSC.0b013e3181bac2d7; Hooper 2014 10.1097/JSC.0000000000000237; Ota 2020 10.1016/j.gaitpost.2020.05.027; Wade 2023 10.1371/journal.pone.0293917 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). Absolutwerte nicht mit Laborwerten vergleichbar. Ausfallschritt: kameranahes Bein, Seitenvergleich über zwei Sätze (je Seite gefilmt). | 3 | benefits | rom |
| `hip_flex_max` | Hüftflexion, größte | back_squat, front_squat, thruster, deadlift, hip_hinge, lunge, squat_jump, kettlebell_swing | side, oblique | shoulder, hip, knee | deg | max von 180° − Winkel zwischen Rumpflinie (Hüftmitte → Schultermitte, sonst Hüfte → Schulter der Seite) und Oberschenkel (Hüfte → Knie) der kameranahen Seite (Rumpf-Oberschenkel-Winkel; enthält Rumpf- und Beckenbewegung) | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Kamera schräg zur Bewegungsebene: Bildwinkel ≠ Gelenkwinkel (als Ansichtsfehler in u); Verdeckung durch Hantel, Scheiben, Bank, weite Kleidung; abgewandte Seite unsicherer (Wade 2023); Zittern der Punkte, niedrige Bildrate; Schulterpunkt statt Becken: Wirbelsäulenbeugung geht in den Winkel ein | Schoenfeld 2010 10.1519/JSC.0b013e3181bac2d7; Hooper 2014 10.1097/JSC.0000000000000237; Escamilla 2000 10.1097/00005768-200007000-00013; Ota 2020 10.1016/j.gaitpost.2020.05.027 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). Absolutwerte nicht mit Laborwerten vergleichbar. Kein Hüftgelenkswinkel im anatomischen Sinn (kein Beckenpunkt). | 3 | benefits | rom |
| `trunk_incl_max` | Rumpfneigung, größte | back_squat, front_squat, thruster, deadlift, hip_hinge, lunge, squat_jump, kettlebell_swing, bent_over_row, dip | side, oblique | hip, shoulder | deg | max der Neigung Hüftmitte → Schultermitte gegen die Bildsenkrechte (0° = aufrecht) | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Telefon aufrecht (Bildsenkrechte = Lot) | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; geneigtes Telefon: Bildsenkrechte ≠ Lot; Neigungen um den Kippwinkel verschoben; Kamera schräg zur Bewegungsebene: Bildwinkel ≠ Gelenkwinkel (als Ansichtsfehler in u); Zittern der Punkte, niedrige Bildrate | Schoenfeld 2010 10.1519/JSC.0b013e3181bac2d7; Yavuz 2015 10.1080/02640414.2014.984240; Hooper 2014 10.1097/JSC.0000000000000237; Farrokhi 2008 10.2519/jospt.2008.2634; Ota 2020 10.1016/j.gaitpost.2020.05.027 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). Längere Oberschenkel bei gleichem Rumpf gehen mit anderer Rumpfneigung einher (Demers 2018) — kein pauschaler Vergleich zwischen Personen. | 3 | benefits | — |
| `shank_incl_max` | Unterschenkelneigung, größte (Sprunggelenk, Näherung) | back_squat, front_squat, thruster, lunge | side, oblique | knee, ankle | deg | max der Neigung Knöchel → Knie gegen die Bildsenkrechte, kameranahe Seite (Knie vor dem Fuß); Näherung für die Dorsalflexion ohne Fußpunkte | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Telefon aufrecht | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; geneigtes Telefon: Bildsenkrechte ≠ Lot; Neigungen um den Kippwinkel verschoben; Kamera schräg zur Bewegungsebene: Bildwinkel ≠ Gelenkwinkel (als Ansichtsfehler in u); Knöchelwinkel selbst ist aus einer Kamera zu ungenau (Wade 2023: ± 12°); darum Segmentneigung statt Gelenkwinkel | Macrum 2012 10.1123/jsr.21.2.144; Schoenfeld 2010 10.1519/JSC.0b013e3181bac2d7; Wade 2023 10.1371/journal.pone.0293917 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). Keine Dorsalflexion im anatomischen Sinn (Fuß nicht berücksichtigt). | 3 | benefits | — |
| `depth` | Tiefe (Hüfte relativ zur Kniehöhe) | back_squat, front_squat, thruster, lunge | side, oblique | hip, knee | rel | max von (Hüfte_y − Knie_y) / Rumpflänge der kameranahen Seite; > 0: Hüftpunkt tiefer als Kniepunkt. Rumpflänge = 0,9-Quantil Hüftmitte–Schultermitte der Wiederholung | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Hüftpunkt der Erkennung ≠ Hüftfalte (Wettkampfregel); Kamerahöhe (Perspektive); Zittern der Punkte, niedrige Bildrate | Schoenfeld 2010 10.1519/JSC.0b013e3181bac2d7; Needham 2021 10.1038/s41598-021-00212-x | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). Keine Wettkampftiefe (IPF-Regel ist ein eigenes Kriterium in cameraExercises.ts). | 3 | benefits | rom |
| `hip_path_x` | Hüftbewegung waagerecht | back_squat, front_squat, thruster, deadlift, hip_hinge | side, oblique | hip | rel | (max − min) der waagerechten Lage des kameranahen Hüftpunkts in Rumpflängen | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Kamera fest | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Kamera schräg zur Bewegungsebene: Bildwinkel ≠ Gelenkwinkel (als Ansichtsfehler in u); bewegte Kamera | Schoenfeld 2010 10.1519/JSC.0b013e3181bac2d7; Hales 2009 10.1519/JSC.0b013e3181bc1d2a | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | no | — |
| `heel_rise` | Fersenanhebung | back_squat, front_squat, thruster, lunge, deadlift, hip_hinge | side, oblique | heel | rel | größter Anstieg des kameranahen Fersenpunkts gegenüber den ersten drei Bildern der Wiederholung, in Rumpflängen | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Füße im Bild, Fersenpunkt sichtbar | Fersen- und Fußpunkte der Erkennung sind klein und unsicher; Verdeckung durch Hantel, Scheiben, Bank, weite Kleidung; abgewandte Seite unsicherer (Wade 2023); Schuhe mit Absatz | Macrum 2012 10.1123/jsr.21.2.144; Wade 2023 10.1371/journal.pone.0293917 | ¹ Kleine Werte liegen im Rauschen; nur Werte über u sind Beobachtungen. | 3 | no | — |
| `ext_sync` | Zeitlicher Verlauf der Streckung (Gleichzeitigkeit Hüfte/Knie) | back_squat, front_squat, thruster, lunge | side, oblique | shoulder, hip, knee, ankle | ratio | im konzentrischen Weg: Anteil der Hüftstreckung (0–1) in dem Moment, in dem das Knie 50 % seiner Streckung erreicht hat; 0,5 = gleichzeitig | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Knie- und Hüftstreckung je ≥ 15° in der Wiederholung | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Zittern der Punkte, niedrige Bildrate; Ansichtsfehler wirkt auf beide Gelenke ähnlich und ist nicht eigens geschätzt | Hales 2009 10.1519/JSC.0b013e3181bc1d2a; van 2014 10.2478/hukin-2014-0061 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | no | — |
| `knee_fppa` | Kniebewegung frontal (Projektionswinkel, je Seite) | back_squat, front_squat, thruster, lunge | front · je Seite | hip, knee, ankle | deg | im Umkehrpunkt: 180° − ∠(Hüfte, Knie, Knöchel) im Bild, positiv wenn das Knie zur Körpermitte hin von der Linie Hüfte–Knöchel liegt (FPPA nach Munro 2012) | Kamera frontal (Schulterbreite/Rumpf ≥ 0,5), beide Körperseiten sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Kamera auf Kniehöhe bis Hüfthöhe | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Bewegung aus der Bildebene erscheint in der Frontansicht verkürzt oder seitlich verschoben (Ansichtsfehler in u); Fußstellung und Standbreite verändern den Winkel (Lorenzetti 2018); Verdeckung durch Hantel, Scheiben, Bank, weite Kleidung; abgewandte Seite unsicherer (Wade 2023) | Munro 2012 10.1123/jsr.21.1.7; Lorenzetti 2018 10.1186/s13102-018-0103-7; Macrum 2012 10.1123/jsr.21.2.144; Wade 2023 10.1371/journal.pone.0293917 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). Projektionswinkel, kein 3D-Kniewinkel. Kein belegter Messfehler für diese Übung. Zeigt der Oberschenkel zur Kamera (Bildlänge unter 50 % der vollen Länge, tiefe Beuge), kein Wert — dann `knee_sep`. Ohne Frontkalibrierung ist die Drehung der Kamera nicht von der eigenen Schulterbreite zu trennen; schon wenige Grad Drehung verschieben den Winkel bei gebeugtem Bein stark. | 3 | required | — |
| `knee_fppa_diff` | Seitenunterschied Kniebewegung frontal (R − L) | back_squat, front_squat, thruster | front | hip, knee, ankle | deg | knee_fppa rechts − knee_fppa links im Umkehrpunkt | Kamera frontal (Schulterbreite/Rumpf ≥ 0,5), beide Körperseiten sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Bewegung aus der Bildebene erscheint in der Frontansicht verkürzt oder seitlich verschoben (Ansichtsfehler in u); Drehung des Körpers zur Kamera wirkt links und rechts verschieden | Munro 2012 10.1123/jsr.21.1.7; Sato 2012 10.1519/JSC.0b013e318220e0a3; Bishop 2018 10.1080/02640414.2017.1361894 | ¹ Seitenunterschiede sind häufig und ihr Zusammenhang mit Leistung ist uneinheitlich (Bishop 2018) — nur beschreiben. Grenzen wie `knee_fppa`. | 3 | required | sideDiff |
| `knee_sep` | Kniebreite frontal (Knie- zu Hüftabstand) | back_squat, front_squat, thruster | front | hip, knee | ratio | im Umkehrpunkt: waagerechter Abstand linkes ↔ rechtes Knie / waagerechter Abstand linke ↔ rechte Hüfte im Bild (Noyes 2005) | Kamera frontal (Schulterbreite/Rumpf ≥ 0,5), beide Körperseiten sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; beidbeinige Übung, Kamera auf Kniehöhe bis Hüfthöhe | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Standbreite und Fußstellung bestimmen den Wert mit (Lorenzetti 2018); ungleich weit vorgeschobene Knie bei gedrehter Kamera (als Ansichtsfehler in u); Verdeckung durch Hantel, Scheiben, Bank, weite Kleidung; abgewandte Seite unsicherer (Wade 2023) | Noyes 2005 10.1177/0363546504266484; Lorenzetti 2018 10.1186/s13102-018-0103-7; Macrum 2012 10.1123/jsr.21.2.144 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). Verhältnis im Bild, kein Gelenkwinkel; hängt von der Standbreite ab — nur bei gleicher Aufstellung vergleichen. | 3 | benefits | — |
| `hip_shift` | Seitliche Hüftverschiebung | back_squat, front_squat, thruster, lunge | front | hip, ankle | rel | Lage der Hüftmitte über der Knöchelmitte entlang der Linie linke → rechte Hüfte, in Rumpflängen; Umkehrpunkt minus Beginn der Wiederholung; positiv: nach rechts | Kamera frontal (Schulterbreite/Rumpf ≥ 0,5), beide Körperseiten sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Füße fest am Boden | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Bewegung aus der Bildebene erscheint in der Frontansicht verkürzt oder seitlich verschoben (Ansichtsfehler in u); Vor-/Rückverlagerung der Hüfte erscheint bei schräger Kamera als Seitenweg (Annahme ≤ 0,3 Rumpflängen in u) | Sato 2012 10.1519/JSC.0b013e318220e0a3; Bishop 2018 10.1080/02640414.2017.1361894 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | benefits | — |
| `pelvis_tilt` | Beckenschiefstand im Bild (Hüftlinie) | back_squat, front_squat, thruster, lunge | front | hip | deg | im Umkehrpunkt: Neigung der Linie linke → rechte Hüfte gegen die Bildwaagerechte; positiv: rechte Hüfte höher | Kamera frontal (Schulterbreite/Rumpf ≥ 0,5), beide Körperseiten sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Telefon nicht gekippt | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; geneigtes Telefon: Bildsenkrechte ≠ Lot; Neigungen um den Kippwinkel verschoben; Bewegung aus der Bildebene erscheint in der Frontansicht verkürzt oder seitlich verschoben (Ansichtsfehler in u) | Sato 2012 10.1519/JSC.0b013e318220e0a3; Bishop 2018 10.1080/02640414.2017.1361894 | ¹ Hüftpunkte sind keine Beckenknochenpunkte. Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | benefits | — |
| `hip_share_early` | Verhältnis Hüft-/Kniestreckung zu Beginn | deadlift, hip_hinge | side, oblique | shoulder, hip, knee, ankle | ratio | erste Hälfte (Zeit) des konzentrischen Wegs: ΔHüftstreckung / (ΔHüftstreckung + ΔKniestreckung) | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Gelenkstreckung zusammen ≥ 15° | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Zittern der Punkte, niedrige Bildrate; Hüftwinkel enthält Wirbelsäulenbeugung | Hales 2009 10.1519/JSC.0b013e3181bc1d2a; Escamilla 2000 10.1097/00005768-200007000-00013; Schellenberg 2013 10.1186/2052-1847-5-27 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | no | — |
| `onset_lag` | Bewegungsbeginn: Versatz Hüft- gegen Kniestreckung | deadlift, hip_hinge, squat_jump, back_squat, front_squat | side, oblique | shoulder, hip, knee, ankle | s | konzentrischer Weg: Zeitpunkt, an dem die Hüfte 10 % ihrer Streckung erreicht, minus derselbe Zeitpunkt des Knies; negativ: Hüfte zuerst | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Knie- und Hüftstreckung je ≥ 15° | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Zittern der Punkte, niedrige Bildrate; Phasengrenzen aus dem geglätteten Zählwinkel; Bildabstand und Glättung begrenzen die Genauigkeit | Hales 2009 10.1519/JSC.0b013e3181bc1d2a; Bobbert 1988 10.1016/0021-9290(88)90175-3 | ¹ Unterschiede unter einem Bildabstand sind nicht auflösbar. | 3 | no | — |
| `knee_hip_ratio` | Verhältnis Knie- zu Hüftbeugung | deadlift, hip_hinge, kettlebell_swing, back_squat, front_squat | side, oblique | shoulder, hip, knee, ankle | ratio | knee_flex_max / hip_flex_max (Muster Beugen ↔ Hüftscharnier) | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Hüftbeugung ≥ 15° | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Kamera schräg zur Bewegungsebene: Bildwinkel ≠ Gelenkwinkel (als Ansichtsfehler in u) | Schellenberg 2013 10.1186/2052-1847-5-27; Lee 2018 10.1016/j.jesf.2018.08.001; McGill 2012 10.1519/JSC.0b013e31823a4063 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | no | — |
| `hand_foot_x_max` | Hand ↔ Mittelfuß waagerecht (Hantel zum Körper) | deadlift, hip_hinge, kettlebell_swing | side, oblique | wrist, ankle, heel, footIndex | rel | größter waagerechter Abstand Handgelenk ↔ Mittelfuß (Mitte Ferse–Fußspitze, sonst Knöchel) der kameranahen Seite, in Rumpflängen | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Hand nicht von Scheiben verdeckt | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Kamera schräg zur Bewegungsebene: Bildwinkel ≠ Gelenkwinkel (als Ansichtsfehler in u); Handgelenk ≠ Hantelmitte; Scheiben verdecken die Hand; Verdeckung durch Hantel, Scheiben, Bank, weite Kleidung; abgewandte Seite unsicherer (Wade 2023) | Escamilla 2000 10.1097/00005768-200007000-00013 | ¹ Lage der Hand, nicht der Hantel; soweit erkennbar. Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | no | — |
| `turn_hold` | Umkehr: Verweildauer im Umkehrpunkt | deadlift, hip_hinge, back_squat, front_squat, bench_press, push_up, pull_up | side, oblique, front | hip, knee | s | Zeit, in der die zählende Gelenkgröße innerhalb max(5 % des Umfangs, Rauschgrenze) um ihren Umkehrwert bleibt | beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Umfang der zählenden Größe ≥ 15° | Zittern der Punkte, niedrige Bildrate; Phasengrenzen aus dem geglätteten Zählwinkel; Bildabstand und Glättung begrenzen die Genauigkeit | van 2014 10.2478/hukin-2014-0061; Escamilla 2000 10.1097/00005768-200007000-00013 | ¹ Kurze Umkehr (unter zwei Bildabständen) ist nicht auflösbar. | 3 | no | — |
| `elbow_flex_max` | Ellbogenbeugung, größte | push_up, bench_press, biceps_curl, bent_over_row, seated_cable_row, dip | side, oblique | shoulder, elbow, wrist | deg | max von 180° − ∠(Schulter, Ellbogen, Handgelenk) der kameranahen Seite | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Kamera schräg zur Bewegungsebene: Bildwinkel ≠ Gelenkwinkel (als Ansichtsfehler in u); Ellbogen außerhalb der Bildebene (abgespreizt) verkürzt den Bildwinkel; Verdeckung durch Hantel, Scheiben, Bank, weite Kleidung; abgewandte Seite unsicherer (Wade 2023) | Donkers 1993 10.1016/0021-9290(93)90026-b; Marcolin 2018 10.7717/peerj.5165; Signorile 2017 10.1519/JSC.0000000000001493; Mausehund 2023 10.1519/JSC.0000000000004191 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | benefits | rom |
| `elbow_flex_min` | Ellbogenbeugung, kleinste (Streckung) | biceps_curl, push_up, bench_press | side, oblique | shoulder, elbow, wrist | deg | min von 180° − ∠(Schulter, Ellbogen, Handgelenk) der kameranahen Seite | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Kamera schräg zur Bewegungsebene: Bildwinkel ≠ Gelenkwinkel (als Ansichtsfehler in u); Verdeckung durch Hantel, Scheiben, Bank, weite Kleidung; abgewandte Seite unsicherer (Wade 2023) | Marcolin 2018 10.7717/peerj.5165; Signorile 2017 10.1519/JSC.0000000000001493 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | benefits | — |
| `elbow_flex_turn_lr` | Ellbogenbeugung frontal im Umkehrpunkt (je Seite) | pull_up, lat_pulldown, shoulder_press | front · je Seite | shoulder, elbow, wrist | deg | 180° − ∠(Schulter, Ellbogen, Handgelenk) je Seite im Umkehrpunkt der Wiederholung (Klimmzug, Latzug: oben gezogen; Schulterdrücken: Streckung oben), Frontansicht | Kamera frontal (Schulterbreite/Rumpf ≥ 0,5), beide Körperseiten sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Arme bewegen sich überwiegend seitlich (breiter Griff) | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Bewegung aus der Bildebene erscheint in der Frontansicht verkürzt oder seitlich verschoben (Ansichtsfehler in u); enger Griff: Ellbogen vor dem Körper, Bildwinkel verkürzt | Youdas 2010 10.1519/JSC.0b013e3181f1598c; Signorile 2017 10.1519/JSC.0000000000001493 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | benefits | — |
| `elbow_flex_diff` | Seitenunterschied Ellbogenbeugung (R − L) | pull_up, lat_pulldown, shoulder_press | front | shoulder, elbow, wrist | deg | elbow_flex_turn_lr rechts − links im Umkehrpunkt | Kamera frontal (Schulterbreite/Rumpf ≥ 0,5), beide Körperseiten sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Bewegung aus der Bildebene erscheint in der Frontansicht verkürzt oder seitlich verschoben (Ansichtsfehler in u); Körperdrehung wirkt links und rechts verschieden | Youdas 2010 10.1519/JSC.0b013e3181f1598c; Bishop 2018 10.1080/02640414.2017.1361894 | ¹ Seitenunterschiede nur beschreiben (Bishop 2018). | 3 | benefits | sideDiff |
| `wrist_height_diff` | Höhenunterschied der Hände im Umkehrpunkt (R − L) | shoulder_press, lat_pulldown | front | wrist | rel | im Umkehrpunkt: (Hand_y links − Hand_y rechts) / Rumpflänge; positiv: rechte Hand höher | Kamera frontal (Schulterbreite/Rumpf ≥ 0,5), beide Körperseiten sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Telefon nicht gekippt | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; geneigtes Telefon: Bildsenkrechte ≠ Lot; Neigungen um den Kippwinkel verschoben | Signorile 2017 10.1519/JSC.0000000000001493; Bishop 2018 10.1080/02640414.2017.1361894 | ¹ Seitenunterschiede nur beschreiben. | 3 | no | sideDiff |
| `shoulder_tilt` | Schulterlinie im Umkehrpunkt | pull_up, shoulder_press, lat_pulldown | front | shoulder | deg | im Umkehrpunkt: Neigung der Linie linke → rechte Schulter gegen die Bildwaagerechte; positiv: rechte Schulter höher | Kamera frontal (Schulterbreite/Rumpf ≥ 0,5), beide Körperseiten sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Telefon nicht gekippt | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; geneigtes Telefon: Bildsenkrechte ≠ Lot; Neigungen um den Kippwinkel verschoben; Bewegung aus der Bildebene erscheint in der Frontansicht verkürzt oder seitlich verschoben (Ansichtsfehler in u) | Youdas 2010 10.1519/JSC.0b013e3181f1598c; Bishop 2018 10.1080/02640414.2017.1361894 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | benefits | — |
| `trunk_lateral` | Seitliche Rumpfneigung (Rumpfkompensation frontal) | shoulder_press, pull_up, lat_pulldown | front | hip, shoulder | deg | Wert mit größtem Betrag der Neigung Hüftmitte → Schultermitte gegen die Bildsenkrechte, positiv zur rechten Körperseite | Kamera frontal (Schulterbreite/Rumpf ≥ 0,5), beide Körperseiten sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Telefon nicht gekippt | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; geneigtes Telefon: Bildsenkrechte ≠ Lot; Neigungen um den Kippwinkel verschoben; Bewegung aus der Bildebene erscheint in der Frontansicht verkürzt oder seitlich verschoben (Ansichtsfehler in u) | Signorile 2017 10.1519/JSC.0000000000001493 | ¹ Rumpfkompensation in der Sagittalebene (Hohlkreuz) ist von vorn nicht sichtbar. Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | no | — |
| `body_line` | Körperlinie Schulter–Hüfte–Knöchel (Rumpfkompensation) | push_up | side, oblique | shoulder, hip, ankle | deg | Wert mit größtem Betrag von 180° − ∠(Schulter, Hüfte, Knöchel), positiv: Hüfte zum Boden hin | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; ganzer Körper im Bild | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Kamera schräg zur Bewegungsebene: Bildwinkel ≠ Gelenkwinkel (als Ansichtsfehler in u); Verdeckung durch Hantel, Scheiben, Bank, weite Kleidung; abgewandte Seite unsicherer (Wade 2023) | Howarth 2008 10.1123/jab.24.2.130; Donkers 1993 10.1016/0021-9290(93)90026-b | ¹ Hüftpunkt ≠ Lendenwirbelsäule. Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | no | — |
| `bar_path_x` | Waagerechter Hantelweg (Hand) | bench_press, deadlift, hip_hinge | side, oblique | wrist | rel | (max − min) der waagerechten Lage des kameranahen Handgelenks in Rumpflängen | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Kamera fest | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Kamera schräg zur Bewegungsebene: Bildwinkel ≠ Gelenkwinkel (als Ansichtsfehler in u); Handgelenk ≠ Hantelmitte | Duffey 2007 10.1519/R-19885.1; Mausehund 2023 10.1519/JSC.0000000000004191 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | no | — |
| `shoulder_swing` | Oberarmbewegung gegen den Rumpf (Spannweite) | biceps_curl, push_up, bench_press, bent_over_row, seated_cable_row | side, oblique | hip, shoulder, elbow | deg | (max − min) des Winkels zwischen Rumpflinie (Schultermitte → Hüftmitte, sonst Schulter → Hüfte der Seite) und Oberarm (Schulter → Ellbogen) der kameranahen Seite | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Kamera schräg zur Bewegungsebene: Bildwinkel ≠ Gelenkwinkel (als Ansichtsfehler in u); Verdeckung durch Hantel, Scheiben, Bank, weite Kleidung; abgewandte Seite unsicherer (Wade 2023) | Marcolin 2018 10.7717/peerj.5165; Signorile 2017 10.1519/JSC.0000000000001493 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | no | — |
| `trunk_swing` | Rumpfbewegung (Spannweite der Neigung) | biceps_curl, bent_over_row, seated_cable_row, kettlebell_swing | side, oblique | hip, shoulder | deg | (max − min) der Rumpfneigung gegen die Bildsenkrechte in der Wiederholung | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Kamera schräg zur Bewegungsebene: Bildwinkel ≠ Gelenkwinkel (als Ansichtsfehler in u); Zittern der Punkte, niedrige Bildrate | Fenwick 2009 10.1519/JSC.0b013e3181b07334; Marcolin 2018 10.7717/peerj.5165 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | no | — |
| `hip_flex_min` | Hüftstreckung oben (kleinste Hüftbeugung) | hip_thrust | side, oblique | shoulder, hip, knee | deg | min von 180° − Winkel zwischen Rumpflinie (Hüftmitte → Schultermitte) und Oberschenkel der kameranahen Seite (0 = Rumpf und Oberschenkel auf einer Linie) | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Kamera schräg zur Bewegungsebene: Bildwinkel ≠ Gelenkwinkel (als Ansichtsfehler in u); Überstreckung nicht unterscheidbar (Winkel ohne Vorzeichen) | Brazil 2021 10.1371/journal.pone.0249307 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | benefits | — |
| `knee_flex_top` | Kniebeugung bei voller Hüftstreckung | hip_thrust | side, oblique | shoulder, hip, knee, ankle | deg | Knieflexion der kameranahen Seite im Bild der kleinsten Hüftbeugung | Kamera seitlich (Schulterbreite/Rumpf ≤ 0,3; schräg bis 0,5 mit größerer Unsicherheit), kameranahe Körperseite sichtbar (Sichtbarkeit ≥ 0,5); beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Kamera schräg zur Bewegungsebene: Bildwinkel ≠ Gelenkwinkel (als Ansichtsfehler in u) | Brazil 2021 10.1371/journal.pone.0249307 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | no | — |
| `wrist_over_shoulder_max` | Handhöhe über der Schulter, größte | kettlebell_swing | side, oblique, front | wrist, shoulder | rel | max von (Schulter_y − Hand_y) / Rumpflänge der kameranahen Seite; positiv: Hand höher als Schulter | beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Hände im Bild | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; geneigtes Telefon: Bildsenkrechte ≠ Lot; Neigungen um den Kippwinkel verschoben | McGill 2012 10.1519/JSC.0b013e31823a4063 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | no | — |
| `eccentric_s` | Dauer exzentrisch | back_squat, front_squat, deadlift, hip_hinge, lunge, push_up, dip, pull_up, lat_pulldown, bent_over_row, shoulder_press, bench_press, biceps_curl, sit_up, crunch, thruster, kettlebell_swing, hip_thrust, squat_jump, seated_cable_row, butterfly, clean_and_jerk, kettlebell_clean_press | side, front, oblique | — (Zeiten des Zählers) | s | Rep.eccentricS des Zählers (Phasengrenzen aus dem geglätteten Zählwinkel) | Wiederholung ohne Lücke über der Glättung (`Rep.timed`); Regel mit festgelegter Richtung (nicht Hampelmann) | Phasengrenzen aus dem geglätteten Zählwinkel; Bildabstand und Glättung begrenzen die Genauigkeit; Zittern der Punkte, niedrige Bildrate | Sánchez-Medina 2011 10.1249/MSS.0b013e318213f880; Duffey 2007 10.1519/R-19885.1 | ¹ Veränderung im Satz deutet nur über dem Messfehler auf Ermüdung hin. | 3 | no | — |
| `concentric_s` | Dauer konzentrisch | back_squat, front_squat, deadlift, hip_hinge, lunge, push_up, dip, pull_up, lat_pulldown, bent_over_row, shoulder_press, bench_press, biceps_curl, sit_up, crunch, thruster, kettlebell_swing, hip_thrust, squat_jump, seated_cable_row, butterfly, clean_and_jerk, kettlebell_clean_press | side, front, oblique | — (Zeiten des Zählers) | s | Rep.concentricS des Zählers | Wiederholung ohne Lücke über der Glättung (`Rep.timed`); Regel mit festgelegter Richtung | Phasengrenzen aus dem geglätteten Zählwinkel; Bildabstand und Glättung begrenzen die Genauigkeit; Zittern der Punkte, niedrige Bildrate | Sánchez-Medina 2011 10.1249/MSS.0b013e318213f880; Duffey 2007 10.1519/R-19885.1 | ¹ Längere konzentrische Dauer im Satz ist ein Ermüdungszeichen nur über dem Messfehler (Sánchez-Medina 2011). | 3 | no | — |
| `rep_s` | Dauer der Wiederholung | back_squat, front_squat, deadlift, hip_hinge, lunge, push_up, dip, pull_up, lat_pulldown, bent_over_row, shoulder_press, bench_press, biceps_curl, sit_up, crunch, jumping_jack, thruster, kettlebell_swing, hip_thrust, squat_jump, seated_cable_row, butterfly, clean_and_jerk, kettlebell_clean_press | side, front, oblique | — (Zeiten des Zählers) | s | Rep.endT − Rep.startT (Beginn des ersten Wegs bis zur Zählung) | Wiederholung ohne Lücke über der Glättung (`Rep.timed`) | Phasengrenzen aus dem geglätteten Zählwinkel; Bildabstand und Glättung begrenzen die Genauigkeit | Sánchez-Medina 2011 10.1249/MSS.0b013e318213f880 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). | 3 | benefits | — |
| `count_rom` | Bewegungsumfang der Zählgröße | back_squat, front_squat, deadlift, hip_hinge, lunge, push_up, dip, pull_up, lat_pulldown, bent_over_row, shoulder_press, bench_press, biceps_curl, sit_up, crunch, jumping_jack, thruster, kettlebell_swing, hip_thrust, squat_jump, seated_cable_row | side, front, oblique | shoulder, elbow, wrist, hip, knee, ankle | deg | (max − min) der zählenden Gelenkgröße der Regel (Knie-, Hüft-, Ellbogenbeugung, Oberarm–Rumpf-Winkel, Rumpfneigung); Frontregeln frontal | beteiligte Punkte in mindestens 60 % der Bilder der Wiederholung und mindestens 6 Bilder; Ansicht der Regel | systematische Abweichung der Gelenkmitten der Posenerkennung (Ota 2020; Washabaugh 2022: Hüfte 3,7°, Knie 5,1° im Gang) — nicht in u enthalten; Kamera schräg zur Bewegungsebene: Bildwinkel ≠ Gelenkwinkel (als Ansichtsfehler in u); Zittern der Punkte, niedrige Bildrate | Signorile 2017 10.1519/JSC.0000000000001493; Ota 2020 10.1016/j.gaitpost.2020.05.027 | ¹ Aussagekräftig vor allem als Veränderung im Satz oder gegen eigene Referenz (gleiche Aufstellung). Nicht für Regeln mit Lagegrößen (Handhöhe, Handabstand). | 3 | benefits | rom |

Diese Tabelle wird gegen den Katalog geprüft (`Katalog › Doku biomechanik.md`): Zeile je Merkmal, Stufe,
Kalibrierung, Regeln und DOI jeder Quelle.

## 6 Quellen (in PubMed geprüft am 20.12.2026)

Titel, Autoren, Jahr, PMID und DOI aus den PubMed-Metadaten. «fachlich»: begründet, warum ein Merkmal beobachtet
wird; «messung»: Messfehler bzw. Grenzen der Videomessung. Keine Quelle liefert hier einen Soll- oder Grenzwert.

| Kennung | Quelle | PMID | DOI | Art | Wofür |
|---|---|---|---|---|---|
| schoenfeld2010 | Schoenfeld BJ. Squatting kinematics and kinetics and their application to exercise performance. J Strength Cond Res 2010;24(12):3497–3506. | 20182386 | 10.1519/JSC.0b013e3181bac2d7 | fachlich | Übersicht zur Kniebeuge: Bewegung von Sprung-, Knie- und Hüftgelenk sowie Rumpf; Tiefe und Rumpfneigung als beschreibende Größen. |
| escamilla2001 | Escamilla RF. Knee biomechanics of the dynamic squat exercise. Med Sci Sports Exerc 2001;33(1):127–141. | 11194098 | 10.1097/00005768-200101000-00020 | fachlich | Kniebeugung im Verlauf der Kniebeuge; Kniewinkel als zentrale Größe der Kniebeuge. |
| yavuz2015 | Yavuz HU, Erdağ D, Amca AM, Aritan S. Kinematic and EMG activities during front and back squat variations in maximum loads. J Sports Sci 2015;33(10):1058–1066. | 25630691 | 10.1080/02640414.2014.984240 | fachlich | 2D-Kinematik: Rückenkniebeuge mit größerer Rumpfneigung als Frontkniebeuge, Knie ohne Unterschied. |
| gullett2009 | Gullett JC, Tillman MD, Gutierrez GM, Chow JW. A biomechanical comparison of back and front squats in healthy trained individuals. J Strength Cond Res 2009;23(1):284–292. | 19002072 | 10.1519/JSC.0b013e31818546bb | fachlich | Vergleich Rücken- und Frontkniebeuge (Gelenkbelastung); Varianten unterscheiden sich in der Mechanik. |
| macrum2012 | Macrum E, Bell DR, Boling M, Lewek M, Padua D. Effect of limiting ankle-dorsiflexion range of motion on lower extremity kinematics and muscle-activation patterns during a squat. J Sport Rehabil 2012;21(2):144–150. | 22100617 | 10.1123/jsr.21.2.144 | fachlich | Eingeschränkte Dorsalflexion (Keil unter dem Vorfuß) verringerte die Kniebeugung und vergrößerte die mediale Kniebewegung in der Kniebeuge — Sprunggelenk, Fußstellung und frontale Kniebewegung gehören zur Beobachtung. |
| hooper2014 | Hooper DR, Szivak TK, Comstock BA, et al. Effects of fatigue from resistance training on barbell back squat biomechanics. J Strength Cond Res 2014;28(4):1127–1134. | 24662156 | 10.1097/JSC.0000000000000237 | fachlich | Ermüdung verändert Knie- und Hüftwinkel sowie Rumpfneigung in der Rückenkniebeuge (2D-Analyse) — Veränderung im Satz ist beobachtenswert. |
| sanchezMedina2011 | Sánchez-Medina L, González-Badillo JJ. Velocity loss as an indicator of neuromuscular fatigue during resistance training. Med Sci Sports Exerc 2011;43(9):1725–1734. | 21311352 | 10.1249/MSS.0b013e318213f880 | fachlich | Geschwindigkeitsverlust (längere konzentrische Dauer) im Satz als Ermüdungszeichen. |
| satoHeise2012 | Sato K, Heise GD. Influence of weight distribution asymmetry on the biomechanics of a barbell back squat. J Strength Cond Res 2012;26(2):342–349. | 22228110 | 10.1519/JSC.0b013e318220e0a3 | fachlich | Seitenungleiche Gewichtsverteilung in der Rückenkniebeuge und ihre Folgen für die Mechanik — Seitenvergleich ist beobachtenswert. |
| bishop2018 | Bishop C, Turner A, Read P. Effects of inter-limb asymmetries on physical and sports performance: a systematic review. J Sports Sci 2018;36(10):1135–1144. | 28767317 | 10.1080/02640414.2017.1361894 | fachlich | Übersicht: Zusammenhang von Seitenunterschieden mit Leistung ist uneinheitlich — Seitenunterschiede nur beschreiben, nicht bewerten. |
| munro2012 | Munro A, Herrington L, Carolan M. Reliability of 2-dimensional video assessment of frontal-plane dynamic knee valgus during common athletic screening tasks. J Sport Rehabil 2012;21(1):7–11. | 22104115 | 10.1123/jsr.21.1.7 | messung | Frontaler Projektionswinkel des Knies (FPPA) aus 2D-Video: Messfehler (SEM 2,7–3,0°) und kleinste erkennbare Veränderung (7,5–8,9°), nur für einbeinige Kniebeuge, Drop Jump und einbeinige Landung; nicht auf beidbeinige Kniebeugen oder Ausfallschritte übertragbar. |
| noyes2005 | Noyes FR, Barber-Westin SD, Fleckenstein C, Walsh C, West J. The drop-jump screening test: difference in lower limb control by gender and effect of neuromuscular training in female athletes. Am J Sports Med 2005;33(2):197–207. | 15701605 | 10.1177/0363546504266484 | messung | Videotest von vorn: Abstand der Knie (und Knöchel) normiert auf den Hüftabstand als Beschreibung der frontalen Beinachse; der Wert veränderte sich durch Training. |
| lorenzetti2018 | Lorenzetti S, Ostermann M, Zeidler F, et al. How to squat? Effects of various stance widths, foot placement angles and level of experience on knee, hip and trunk motion and loading. BMC Sports Sci Med Rehabil 2018;10:14 (Korrektur: 2020;12:7). | 30026952 | 10.1186/s13102-018-0103-7 | fachlich | Standbreite und Fußstellung verändern seitliche Kniebewegung, Bewegungsumfang und Rumpf — frontale Kniebewegung hängt vom Stand ab. |
| demers2018 | Demers E, Pendenza J, Radevich V, Preuss R. The effect of stance width and anthropometrics on joint range of motion in the lower extremities during a back squat. Int J Exerc Sci 2018;11(1):764–775. | 29997725 | 10.70252/BWZE8275 | fachlich | Körperproportionen (Rumpf/Oberschenkel, Oberschenkel/Unterschenkel) beeinflussen die Gelenkumfänge der Kniebeuge — Grundlage für individuelle Referenzen statt pauschaler Idealwinkel. |
| vandenTillaar2014 | van den Tillaar R, Andersen V, Saeterbakken AH. The existence of a sticking region in free weight squats. J Hum Kinet 2014;42:63–71. | 25414740 | 10.2478/hukin-2014-0061 | fachlich | Verlauf der Aufwärtsbewegung in der Kniebeuge (Bereich geringer Geschwindigkeit) — zeitlicher Verlauf der Streckung. |
| hales2009 | Hales ME, Johnson BF, Johnson JT. Kinematic analysis of the powerlifting style squat and the conventional deadlift during competition: is there a cross-over effect between lifts? J Strength Cond Res 2009;23(9):2574–2580. | 19910816 | 10.1519/JSC.0b013e3181bc1d2a | fachlich | Wettkampfanalyse: Kniebeuge als gleichzeitige, Kreuzheben als aufeinanderfolgende (segmentierte) Bewegung von Hüfte und Knie — Verhältnis und Reihenfolge der Streckung. |
| escamilla2000 | Escamilla RF, Francisco AC, Fleisig GS, et al. A three-dimensional biomechanical analysis of sumo and conventional style deadlifts. Med Sci Sports Exerc 2000;32(7):1265–1275. | 10912892 | 10.1097/00005768-200007000-00013 | fachlich | Kreuzheben: Hüft-, Knie- und Rumpfwinkel sowie Hantelstrecke zu Zeitpunkten (Abheben, Kniedurchgang); 3D genauer als 2D. |
| schellenberg2013 | Schellenberg F, Lindorfer J, List R, Taylor WR, Lorenzetti S. Kinetic and kinematic differences between deadlifts and goodmornings. BMC Sports Sci Med Rehabil 2013;5(1):27. | 24314057 | 10.1186/2052-1847-5-27 | fachlich | Kreuzheben und Good Morning unterscheiden sich in Knie- und Hüftbeugung, kaum im Rumpf — Knie-/Hüftverhältnis beschreibt das Muster. |
| lee2018 | Lee S, Schultz J, Timgren J, et al. An electromyographic and kinetic comparison of conventional and Romanian deadlifts. J Exerc Sci Fit 2018;16(3):87–93. | 30662500 | 10.1016/j.jesf.2018.08.001 | fachlich | Klassisches und rumänisches Kreuzheben unterscheiden sich in Knie- und Sprunggelenksmomenten — Kniebeteiligung beschreibt die Variante. |
| farrokhi2008 | Farrokhi S, Pollard CD, Souza RB, et al. Trunk position influences the kinematics, kinetics, and muscle activity of the lead lower extremity during the forward lunge exercise. J Orthop Sports Phys Ther 2008;38(7):403–409. | 18591759 | 10.2519/jospt.2008.2634 | fachlich | Ausfallschritt: Rumpfstellung verändert Kinematik des vorderen Beins — Rumpfneigung gehört zur Beobachtung. |
| mackey2021 | Mackey ER, Riemann BL. Biomechanical differences between the Bulgarian split-squat and back squat. Int J Exerc Sci 2021;14(1):533–543. | 34055144 | 10.70252/CIYT8956 | fachlich | Bulgarische Kniebeuge: andere Gelenkwege als die Rückenkniebeuge — Knie- und Hüftbeugung je Bein. |
| donkers1993 | Donkers MJ, An KN, Chao EY, Morrey BF. Hand position affects elbow joint load during push-up exercise. J Biomech 1993;26(6):625–632. | 8514808 | 10.1016/0021-9290(93)90026-b | fachlich | Liegestütz: Ellbogenbeugung und Handstellung bestimmen die Belastung am Ellbogen. |
| howarth2008 | Howarth SJ, Beach TAC, Callaghan JP. Abdominal muscles dominate contributions to vertebral joint stiffness during the push-up. J Appl Biomech 2008;24(2):130–139. | 18579905 | 10.1123/jab.24.2.130 | fachlich | Liegestütz verlangt Stabilisierung der Lendenwirbelsäule durch die Bauchmuskulatur — Körperlinie (Rumpf) ist beobachtenswert. |
| youdas2010 | Youdas JW, Amundson CL, Cicero KS, et al. Surface electromyographic activation patterns and elbow joint motion during a pull-up, chin-up, or perfect-pullup rotational exercise. J Strength Cond Res 2010;24(12):3404–3414. | 21068680 | 10.1519/JSC.0b013e3181f1598c | fachlich | Klimmzug und Chin-up: Ellbogenbewegungsumfang gemessen — Ellbogenweg als Merkmal. |
| duffey2007 | Duffey MJ, Challis JH. Fatigue effects on bar kinematics during the bench press. J Strength Cond Res 2007;21(2):556–560. | 17530967 | 10.1519/R-19885.1 | fachlich | Bankdrücken unter Ermüdung: längere Hebezeit, veränderter Hantelweg — Zeit und Hantelweg im Satzverlauf. |
| mausehund2023 | Mausehund L, Krosshaug T. Understanding bench press biomechanics — training expertise and sex affect lifting technique and net joint moments. J Strength Cond Res 2023;37(1):9–17. | 35157403 | 10.1519/JSC.0000000000004191 | fachlich | Bankdrücken: Kraftdreikämpfer wählten einen anderen Hantelweg mit kürzeren Gelenkumfängen als Freizeitsportler — Hantelweg und Umfang sind individuell, nur beschreibend messen. |
| signorile2017 | Signorile JF, Rendos NK, Heredia Vargas HH, et al. Differences in muscle activation and kinematics between cable-based and selectorized weight training. J Strength Cond Res 2017;31(2):313–322. | 28129277 | 10.1519/JSC.0000000000001493 | fachlich | Bizepscurl, Brust- und Schulterdrücken: Gelenkwinkel zu Beginn und Ende sowie Bewegungsumfang unterscheiden sich je Gerät — Umfang als Merkmal. |
| marcolin2018 | Marcolin G, Panizzolo FA, Petrone N, et al. Differences in electromyographic activity of biceps brachii and brachioradialis while performing three variants of curl. PeerJ 2018;6:e5165. | 30013836 | 10.7717/peerj.5165 | fachlich | Bizepscurl: konzentrische und exzentrische Phase über den Ellbogenwinkel bestimmt (Goniometer). |
| fenwick2009 | Fenwick CMJ, Brown SHM, McGill SM. Comparison of different rowing exercises: trunk muscle activation and lumbar spine motion, load, and stiffness. J Strength Cond Res 2009;23(5):1408–1417. | 19620925 | 10.1519/JSC.0b013e3181b07334 | fachlich | Ruderübungen unterscheiden sich in Rumpfbewegung und Lendenwirbelsäulenbelastung — Rumpfbewegung beim Rudern beobachten. |
| brazil2021 | Brazil A, Needham L, Palmer JL, Bezodis IN. A comprehensive biomechanical analysis of the barbell hip thrust. PLoS One 2021;16(3):e0249307. | 33780488 | 10.1371/journal.pone.0249307 | fachlich | Hip Thrust: Hüft- und Kniewinkelverlauf, Hüftstreckung im oberen Umkehrpunkt. |
| mcgill2012 | McGill SM, Marshall LW. Kettlebell swing, snatch, and bottoms-up carry: back and hip muscle activation, motion, and low back loads. J Strength Cond Res 2012;26(1):16–27. | 21997449 | 10.1519/JSC.0b013e31823a4063 | fachlich | Kettlebell-Swing: Hüftscharnier mit Hüftbeugung und -streckung, Rumpf- und Hüftbewegung gemessen. |
| bobbert1988 | Bobbert MF, van Ingen Schenau GJ. Coordination in vertical jumping. J Biomech 1988;21(3):249–262. | 3379084 | 10.1016/0021-9290(88)90175-3 | fachlich | Vertikalsprung: Streckung von proximal nach distal (Hüfte vor Knie vor Sprunggelenk) — Reihenfolge der Streckung. |
| ota2020 | Ota M, Tateuchi H, Hashiguchi T, et al. Verification of reliability and validity of motion analysis systems during bilateral squat using human pose tracking algorithm. Gait Posture 2020;80:62–67. | 32485426 | 10.1016/j.gaitpost.2020.05.027 | messung | Kniebeuge von der Seite gefilmt, Posenerkennung gegen Marker-System: Rumpf-, Hüft-, Knie- und Sprunggelenkswinkel mit festen und proportionalen Abweichungen. |
| wade2023 | Wade L, Needham L, Evans M, et al. Examination of 2D frontal and sagittal markerless motion capture: implications for markerless applications. PLoS One 2023;18(11):e0293917. | 37943887 | 10.1371/journal.pone.0293917 | messung | 2D-Posenerkennung aus einer Kamera: verdeckte Seite mit doppelt so weiten Übereinstimmungsgrenzen; Sprunggelenk ± 12° (zu hoch für die Praxis); frontale Hüfte/Knie ± 3,7–4,2°. |
| washabaugh2022 | Washabaugh EP, Shanmugam TA, Ranganathan R, Krishnan C. Comparing the accuracy of open-source pose estimation methods for measuring gait kinematics. Gait Posture 2022;97:188–195. | 35988434 | 10.1016/j.gaitpost.2022.08.008 | messung | Posenerkennung im Gang gegen Marker-System: mittlere Fehler Hüfte 3,7°, Knie 5,1° (beste Methode) — Größenordnung des Messfehlers. |
| needham2021 | Needham L, Evans M, Cosker DP, et al. The accuracy of several pose estimation methods for 3D joint centre localisation. Sci Rep 2021;11(1):20673. | 34667207 | 10.1038/s41598-021-00212-x | messung | Gelenkmitten aus Posenerkennung systematisch verschoben (Hüfte, Knie ~30–50 mm) — Segmentlängen und Lagen nur relativ und mit Fehler. |
| hopkins2000 | Hopkins WG. Measures of reliability in sports medicine and science. Sports Med 2000;30(1):1–15. | 10907753 | 10.2165/00007256-200030010-00001 | messung | Typischer Messfehler und Übereinstimmungsgrenzen: Veränderung nur jenseits des Messfehlers deuten (Grundlage von «über dem Messfehler»). |

## 7 Prüfungen (synthetisch, Stufe 3)

`KYDON_NO_SERVER=1 npx playwright test tests/biomech*.spec.ts --project=phone --workers=1`

62 reine Prüffälle (49 in `tests/biomech.spec.ts`, 13 in `tests/biomechCalibration.spec.ts`), alle grün, rund 6 s;
dazu 14 in `tests/biomechRelease.spec.ts` (R12.19i, § 8, rund 40 s), 2 Oberflächenprüffälle der Kalibrierung
(`tests/biomechCalibrationUi.spec.ts`) und 1 des Prüfmodus (`tests/biomechReleaseUi.spec.ts`), beide gegen einen eigenen Bau.
Wahrheit = Winkel bzw. Lage der 3D-Strichfigur (`tests/biomechSynth.ts`), Bildpunkte mit Rauschen (Standard
σ = 0,003 Bildanteile, 30 Bilder/s, 3 Körperbauten). Synthetische Prüfung, keine Messdaten.

| Prüfung | Ergebnis |
|---|---|
| Formeln, 15 Regeln, parallele Kamera | 134 Werte gegen Wahrheit: Winkel 103 von 108 in u, alle in u + 0,4° (größte Abweichung 5,2° bei u 9,3° — Strecksprung, scharfe Umkehr); Lagen 26 von 26 in u (größte Abweichung 0,017 Rumpflängen) |
| Nachprüfung R12.R (Stand `kydon-redesign` cf52830, ohne Zuschlag 0,4°) | 5 Winkel knapp außerhalb u, **nicht mehr beim Strecksprung** (dort alle 6 in u, größte Abweichung 5,2° bei u 7,7°): Liegestütz `elbow_flex_min` 2× (+0,11°, +0,21° über u), `body_line` (+0,2°), Rudern vorgebeugt `trunk_incl_max` (+0,1°), `trunk_swing` (+0,3°). Gemeinsam: Extrem bzw. Spannweite über einem **flachen Abschnitt** (Arm gestreckt, Rumpf ruhig; Wahrheit dort 0 bzw. nahezu konstant). Dann konkurrieren viele Bilder um das Extrem, und das Maximum des Rauschens über diese Bilder ist größer als der feste Zuschlag in u (2,5 σ geglättet). Ursache benannt in R12.R; in R12.19i (§ 8.4) korrigiert: Rand der Wiederholung mit dem richtigen Rauschfaktor, flache Extreme mit der Zahl unabhängiger Bilder aus der Autokorrelation der Glättung; 3 von 5 behoben, 2 als Rand des 95-%-Bandes |
| Perspektive, Kamera 4 m | Winkel 62 von 62 in u; Lagen aus Punkten gleicher Tiefe < u + 0,03; Lagen aus Punkten verschiedener Tiefe (`hand_foot_x_max`, `bar_path_x`) bis 0,11 Rumpflängen bzw. ≤ 12 % — systematisch, **nicht in u** (Grenzen) |
| Nachprüfung R12.R, Lagen verschiedener Tiefe | Kreuzheben `hand_foot_x_max` +4,3 % (u 0,007, Fehler 0,009), `bar_path_x` +4,4 %; Hüftscharnier `hand_foot_x_max` +5 % (Fehler 0,036 bei u 0,008); Kettlebell-Schwung `hand_foot_x_max` +10 % (Fehler 0,11 bei u 0,014). Immer zu groß: Hand und Fuß liegen verschieden weit von der Kamera; der Fehler hängt von Abstand und Tiefenunterschied ab, die aus Bildkoordinaten allein nicht bestimmbar sind (die Erkennung liefert hier kein `z`, § 9). Eine Erweiterung von u bräuchte angenommene Abstände (erfunden); «nicht verfügbar» würde drei Übungen ein gezeigtes Merkmal nehmen — entschieden in R12.19i (§ 8): Ursachen zerlegt, Bezugsebene der kameranahen Seite, Freigabe je Merkmal und Übung |
| Abdeckung von u | 20 Aufnahmen Kniebeuge, σ = 0,008: Wahrheit in 315 von 320 Werten innerhalb u (98,4 %, verlangt ≥ 90 %); Median u Knie 1,9° |
| u folgt Rauschen und Bildrate | u bei σ 0,01 > 2 · u bei σ 0,002; u der Zeiten = 2 / Bildrate (15 Bilder/s: 0,13 s; 60: 0,03 s) |
| Ansicht | seitlich u Knie 0,8°, schräg 30° u 4,3° (Wahrheit in u); von vorn Seitenmerkmale gesperrt (Grund `view`), bei 65° ebenso; Klimmzug seitlich: Frontmerkmale gesperrt |
| Seitenvergleich | Schulterdrücken mit kürzerem rechtem Weg: `elbow_flex_diff` und `wrist_height_diff` über dem Messfehler, symmetrisch kein Unterschied über u; Kniebeuge von vorn mit Knie nach innen und Hüftverschiebung: `knee_sep`, `hip_shift`, `pelvis_tilt` erkannt; `knee_fppa` ohne Frontkalibrierung: Grund `calibration` |
| Ermüdungstrend | 6 Wiederholungen, Rumpf +4°/Wdh, Oberschenkel −6°/Wdh: `knee_flex_max` −24,1°, `trunk_incl_max` +16,2°, `depth` −0,37 Rumpflängen gegen Satzbeginn, alle über dem Messfehler, ab Wiederholung 3 |
| Fehlalarme | 10 Aufnahmen gleicher Wiederholungen (σ 0,006): 0 von 150 Beobachtungen über dem Messfehler (verlangt ≤ 5 %) |
| frühere Einheit | gleiche Bewegung ohne Abweichung; halbe statt tiefe Kniebeuge mit Abweichung |
| Sammler | nur `RepFeatures` (keine Bildfolgen), Puffer nach jeder Wiederholung geleert; verdeckte Ferse → nur `heel_rise` fehlt; unbekannte Regel abgewiesen; kein Wert mit u über `maxU` |
| Katalog und Doku | jede Quelle mit DOI und PMID; keine Idealwinkel-/Grenzwortwahl in den Texten; alle 15 vorrangigen Übungen mit Gelenkmerkmalen, jede Kamera-Regel mit Merkmalen oder Grund; jede Tabellenzeile hier passt zum Katalog (Stufe, Kalibrierung, DOI, Regeln) |

Was die Prüfungen **nicht** zeigen: Genauigkeit an echten Menschen, Kleidung, Licht, Verdeckung durch Hanteln,
Bewegungen mit Knie nach außen bei schräger Kamera, Pose-Fehler der Erkennung. Die Strichfigur hat ideale
Gelenkmitten und keine Weichteile.

## 8 Messabweichungen und Freigabe je Merkmal (R12.19i)

Alle Zahlen dieses Abschnitts sind **synthetisch (Stufe 3)**: Strichfigur aus `tests/biomechSynth.ts`, Kamera mit
Zentralprojektion. Prüffälle: `tests/biomechRelease.spec.ts` (Zerlegung, Verfahren, Tabelle, flache Extreme) und
`tests/biomechReleaseUi.spec.ts` (Prüfmodus). Ob die Ursachen an realen Aufnahmen dieselbe Größe haben, ist offen
(R13, Stufe 4).

### 8.1 Zerlegung (a): Handabstand und Hantelweg

Der Befund von R12.R (Handabstand und Hantelweg zu groß) zerlegt sich in drei Anteile. Gemessen ohne Rauschen,
seitliche Kamera auf Hüfthöhe, 4 m, mit dem bis R12.19 gültigen Maßstab (Rumpflänge der Körpermitte), Mittel über
3 Körperbauten:

| Merkmal, Übung | Schätzer | Ebene | Tiefenunterschied | gesamt |
|---|---|---|---|---|
| `hand_foot_x_max` Kreuzheben | −1,3 % | +2,4 % | +2,9 % | +4,0 % (2,5 m: +7,8 %; 6 m: +2,0 %) |
| `hand_foot_x_max` Hüftscharnier | 0,0 % | +2,4 % | +2,6 % | +5,1 % |
| `hand_foot_x_max` Kettlebell-Schwung | 0,0 % | +2,4 % | +8,3 % | +10,7 % |
| `bar_path_x` Kreuzheben | −1,2 % | +2,5 % | +2,3 % | +3,6 % |
| `bar_path_x` Hüftscharnier | −1,8 % | +2,4 % | +2,3 % | +2,9 % |

- **Ebene** (Maßstab und Kalibrierung): die Rumpflänge wird in der Körpermitte gemessen (z = 0), Hand und Fuß
  der kameranahen Seite liegen 0,1–0,19 m näher an der Kamera und erscheinen um k = d/(d − Δz) größer
  (0,1/3,9 ≈ 2,6 % bei 4 m). Der Maßstab und die gemessene Strecke liegen in **verschiedenen Bildebenen**.
- **Tiefenunterschied**: Hand (Schulterebene, z ≈ 0,19) und Mittelfuß (Hüftebene, z ≈ 0,1) liegen auch
  untereinander verschieden tief; k_Hand/k_Fuß − 1 ≈ 2,4 %. Beim Kettlebell-Schwung schwingt die Hand der
  Strichfigur seitlich aus der Körperebene (bis z ≈ 0,68 m) — **ein Artefakt des Generators** (der Arm wird über
  die Seite interpoliert); eine reale beidhändige Kettlebell liegt in der Mitte. Der Anteil ist deshalb dort
  überschätzt, aber das Merkmal bleibt empfindlich für seitlich geführte Hände.
- **Schätzer**: Extremwert über verrauschte Bilder, Rand der Wiederholung (§ 8.4); klein, mit Vorzeichen.
- **Gelenkpunktdefinition, Seitenverwechslung**: in der Strichfigur sind Wahrheit und Messung dieselben Punkte
  (Handgelenk, Mitte Ferse–Zehe); Anteil 0 nach Bauart. Die kameranahe Seite wird richtig gewählt (Sichtbarkeit).
- **Hand statt Hantel**: nicht modelliert. Hantelscheiben liegen 0,5–0,6 m seitlich der Körpermitte und würden um
  14–18 % vergrößert; gemessen wird die Hand (`handNotBar` in der Freigabe). Hantelerkennung gehört zu R12.11.
- **2D statt 3D, Tiefe**: die Eingabe des Sammlers hat keine Tiefe und keine Weltkoordinaten. Die relative Tiefe der
  Pose-Erkennung allein liefert ohne Kameraabstand keinen Vergrößerungsfaktor.
- **Kamerahöhe**: über oder unter der Hüfte (0,5 / 1,6 m) kippt die Bildebene; Hantelweg dort bis −4 %.

### 8.2 Verfahren an identischen Bewegungen

Je Verfahren dieselben Bewegungen (2 Zufallsfolgen × 3 Körperbauten × 2 Wiederholungen), gezählt: Werte in u.

| Aufstellung | Merkmal | V0 Körpermitte (bisher) | V1 Bezugsebene kameranahe Seite | V2 Vergrößerung je Punkt |
|---|---|---|---|---|
| seitlich, 4 m | `bar_path_x` Kreuzheben | 6/12 | 12/12 | 12/12 |
| seitlich, 4 m | `hand_foot_x_max` Kreuzheben | 7/12 | 12/12 | – |
| seitlich, 4 m | `hand_foot_x_max` Hüftscharnier | 0/12 | 12/12 | 5/12 |
| seitlich, 4 m | `hand_foot_x_max` Kettlebell | 0/12 (+10,3 %) | 0/12 (+5,7 %) | 0/12 (+2,6 %) |
| längs versetzt ± 0,6 m | `bar_path_x` | – | 24/24 | – |
| längs versetzt ± 0,6 m | `hand_foot_x_max` Kreuzheben | 0–1/24 | 0–1/24 (bis +26–31 %) | 0–1/24 |
| schräg ± 20° | `hand_foot_x_max` Kreuzheben | alle außerhalb (bis +57–63 %) | ebenso | ebenso |
| schräg ± 20° | `bar_path_x` | 24/24 | 24/24 (Mittel −7,7 %, u enthält den Blickwinkel) | – |
| Kamera 0,5 / 1,6 m hoch | `bar_path_x` Kreuzheben | 16/24 | 21/24 (−4,1 %) | 24/24 |

- **V1** (übernommen): Maßstab = 0,9-Quantil der Bildlänge Schulter–Hüfte **der kameranahen Seite**
  (`nearSideScale` in `compute.ts`; zu wenige Bilder → Maßstab der Körpermitte). Hand, Fuß und Maßstab liegen
  dann ungefähr in derselben Bildebene; der Anteil «Ebene» fällt weg. Gilt für `bar_path_x` (auch Bankdrücken)
  und `hand_foot_x_max`.
- **V2** (nicht übernommen): Vergrößerung je Punkt aus dem Verhältnis naher und ferner Segmentlängen, k = (1 + r)/2,
  dazu Bildmitte als Hauptpunkt. Besser bei der Kettlebell und bei Kamerahöhe, schlechter beim Hüftscharnier; braucht
  die ferne Seite (oft verdeckt), Körpersymmetrie und den Hauptpunkt, den eine Handykamera nicht verlässlich liefert.
- Skelettintegration R12.19a: zum Zeitpunkt dieser Messung nicht im Zweig; die Eingabe des Sammlers ist
  unverändert 2D. **Nachmessung offen**, sobald R12.19a zusammengeführt ist (dieselben Prüffälle).

### 8.3 Entscheidung und Freigabe (Domänenregel)

`src/domain/biomech/release.ts`: Status je Merkmal und Übung, `verlaesslich` (Standard), `eingeschraenkt`,
`nurPruefmodus`. `repFeaturesFor(list, ruleId, 'nutzer')` entfernt `nurPruefmodus`-Merkmale (auch aus den Gründen
für fehlende Werte); der Zähler wendet das ohne Prüfmodus auf Hinweise und Beobachtungen an. Gespeichert wird
weiter jedes Merkmal (Bewegungsdaten `feat`). Im Prüfmodus stehen alle Merkmale mit Status, gemessener Abweichung,
Bedingungen und Ursachen (`RunDetails`, Durchgang `features`).

| Merkmal | Übung | Status | größte Abweichung (alle Aufstellungen) | bei 4 m | Ursachen |
|---|---|---|---|---|---|
| `hand_foot_x_max` | Kreuzheben | nur Prüfmodus | +56 % (20° schräg) | −1 % | Tiefenunterschied, seitlicher Versatz, Hand statt Hantel |
| `hand_foot_x_max` | Hüftscharnier | nur Prüfmodus | −11 % | +1 % | ebenso |
| `hand_foot_x_max` | Kettlebell-Schwung | nur Prüfmodus | +15 % | +6 % | ebenso |
| `bar_path_x` | Kreuzheben | eingeschränkt | −10 % (20° schräg, in u) | −1 % | Kamerahöhe, Hand statt Hantel |
| `bar_path_x` | Hüftscharnier | eingeschränkt | −12 % (20° schräg, in u) | −2 % | ebenso |

Aufstellungen: seitlich 2,5 / 4 / 6 m, längs versetzt ± 0,6 m, schräg ± 20°, Kamera 0,5 / 1,6 m hoch; 3 Körperbauten.
Der Prüffall vergleicht die Tabelle mit der Messung (bei 4 m ± 1,5 Prozentpunkte, größte Abweichung ± 3).

- `bar_path_x` bleibt **eingeschränkt**, nicht verlässlich: in u bei seitlicher Kamera auf Hüfthöhe (2,5–6 m, auch
  versetzt und schräg), bei Kamerahöhe 0,5 / 1,6 m 1 von 24 außerhalb u; gemessen wird die Hand.
- `hand_foot_x_max` bleibt **nur Prüfmodus**: bei seitlicher Kamera (2,5–6 m) jetzt in u, aber jede kleine Abweichung der
  Aufstellung (Versatz, Schräge) treibt den Wert weit aus u, und die Ursache (Hand und Fuß verschieden tief) ist
  ohne Tiefe nicht korrigierbar.
- u wurde **nicht** erweitert.

### 8.4 Ursache (b): fünf Winkel knapp außerhalb u

Zwei getrennte Ursachen:

1. **Rand der Wiederholung** (Liegestütz `elbow_flex_min` 2×): liegt das Extrem im ersten oder letzten Bild, mittelt
   die Glättung dort nur zwei Werte; u rechnete mit dem Rauschfaktor der Mitte (σ/√3 statt σ/√2). Korrigiert:
   `smoothNoiseFactor` nimmt am Rand 1/√(Fenstergröße). Keine Erweiterung, sondern der richtige Faktor.
2. **Flache Extreme** (`body_line`, Rudern `trunk_incl_max`, `trunk_swing`): viele Bilder konkurrieren um das
   Extrem, das Maximum des Rauschens über sie ist systematisch zu groß. Korrektur am **Schätzer**, nicht an u:
   - konkurrierende Bilder m = alle, deren geglätteter Wert höchstens 1,96·√2·σ_s vom Extrem liegt;
   - unabhängige Bilder m_eff = m/τ, τ = 1 + 2·Σρ(L) = 2,06 aus der Autokorrelation der SG5-Glättung
     (ρ = 0,565; 0,071; −0,121; 0,015 — aus den Filterkoeffizienten, keine Entwurfsgröße);
   - 95-%-Quantil des Maximums von m_eff unabhängigen Normalwerten z₉₅ = Φ⁻¹(0,95^(1/m_eff)) (`maxQuantile95`);
   - liegt z₉₅ über dem Faktor von u (2,5), ist das Extrem flach: Wert = Mittel der konkurrierenden Bilder statt
     ihres Maximums. Sonst unverändert das geglättete Extrem.

Ergebnis über 9 Aufnahmen (Zufallsfolgen 7, 11, 13 × 3 Körperbauten × 15 Regeln, 1206 Werte, Toleranz nur Rundung):
vorher 25 außerhalb u (2,1 %), nachher 10 (0,8 %). Von den 5 Befunden aus R12.R sind `elbow_flex_min` 2× und
`body_line` behoben. Rudern `trunk_incl_max` (+0,1°) und `trunk_swing` (+0,3°) bleiben in **einer** Aufnahme
(Zufallsfolge 7, Wiederholung 3, alle 3 Körperbauten) außerhalb: dort unterschätzt die Rauschschätzung aus den
zweiten Differenzen σ um 27 % (0,13 statt 0,177) und drei hohe Werte liegen beieinander. Das ist der erwartete
Rand eines 95-%-Bandes (6 von 216 Werten der flachen Merkmale, 2,8 %, verlangt ≤ 5 %), keine systematische
Abweichung. Eine bessere Rauschschätzung über mehrere Wiederholungen hinweg würde helfen; der Puffer wird je
Wiederholung geleert, die Eingabe gehört zu R12.19a.

Beobachtet, nicht im Auftrag: Kreuzheben `hip_path_x` einmal 0,002 Rumpflängen über u (Zufallsfolge 13).

## 9 Stufen und was fehlt

| Stufe | Stand |
|---|---|
| 0 Konzept – 2 implementiert | alle 36 Merkmale |
| 3 synthetisch geprüft | alle 36 Merkmale (Formel gegen Wahrheit, Unsicherheit, Ansicht; Zeiten über Differenzen) |
| 4 reale Aufnahmen | offen: braucht Aufnahmen je vorrangiger Übung, seitlich und frontal, mit Einwilligung (`docs/r12/referenzdatensaetze.md`) |
| 5 unabhängige Referenz | offen: Vergleich gegen markerbasierte Bewegungsanalyse oder Goniometer; ohne solche Daten kein Absolutvergleich |
| 6 Echtgeräte unter Zielbedingungen | offen |

Offen und bekannt:
- Die Erkennung liefert nur x, y und Sichtbarkeit (`src/lib/pose.ts`), keine Tiefe und keine Weltkoordinaten. Mit
  Weltkoordinaten der Pose-Erkennung ließen sich Ansichtsfehler und Perspektive direkt schätzen.
- Hantel: Lage der Hand, nicht der Hantel (§ 8.1). Hantelweg aus der Hantelerkennung gehört zu R12.11.
- Mehrphasige Regeln (Umsetzen und Stoßen, Kettlebell Clean & Press, Butterfly) haben nur Zeitmerkmale (§ 4).
- Bulgarische Kniebeuge nutzt die Regel des Ausfallschritts; eine eigene Regel fehlt im Zählerkatalog.
