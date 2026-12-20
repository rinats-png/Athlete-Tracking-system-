# R13.20-V · Mehrfachsätze und Negativbeispiele: gemeinsamer Prüfsatz

Stand 2026-12-20. Paket R13.20-V (Auftrag `auftrag-r13-20.md` Punkt 7, Teile von 9).
Code: `tools/motion-validation/mehrfach/`. Aufruf `npm run motion:mehrfach`,
Prüffälle `npm run motion:mehrfach:pruefen`. Manifest des Prüfsatzes:
`tools/motion-validation/mehrfach/manifest.json`. Aggregierte Berichte:
`docs/r13/mehrfach/<name>.json`. Rohwerte je Fall nur unter
`/home/user/kydon-daten/_ergebnisse/r13-20v/<name>/`.

**Kurz:** Ein Prüfsatz, an dem jede Zählvariante (K: Seite, Grenzwerte,
Fehlzählschutz; H: Modelle) mit denselben Fällen und denselben Kennzahlen
gemessen wird. Er enthält reale Mehrfachsätze mit unabhängiger Referenz,
daraus dokumentiert veränderte Sätze und synthetische Fälle – immer getrennt
nach Herkunft berichtet. **Keine Videos:** M und F sind Markerdaten, die auf
eine gedachte Handykamera projiziert werden (wie R13-B). Fehler der
Posenerkennung sind hier nicht gemessen; dafür ist der Modellvergleich (H) da.

## 1. Quellen und Referenzen

Nur Referenzen, die nicht aus KYDON stammen.

| Kennung | Datensatz | Referenz der Wiederholungen | verwendet |
|---|---|---|---|
| M | Ermüdungs-Kniebeugen, Zenodo 23979972 (CC BY 4.0) | Beginn, tiefster Punkt, Ende von den Autoren (Markersystem 100 Hz) | **ja, Kern** |
| F | UI-PRMD, Vakanski et al. 2018 (PDDL 1.0) | Segmentierung der Autoren (Vicon 100 Hz), in der durchgehenden Folge wiedergefunden; Umkehrpunkt aus Beckenmarkern | **ja, neu** |
| S | Generator `tests/motion` (Keime ab 71 000) | Wahrheit des Generators | ja, getrennt |
| C | 3D Keypoints for Squats | Wiederholungen nur automatisch erkannt, Referenz markerlos (RTMPose + Pose2Sim) | nein: keine unabhängige Referenz |
| D | Dual-System Mocap | keine Wiederholungsmarken, nur Gehen | nein |
| G | Georgia Tech Lower-Limb | Zyklusgrenzen vorhanden, aber nur Gelenkwinkel (OpenSim), keine Punkte | nein: Punkte müssten aus einem Körpermodell rekonstruiert werden (Modell, kein Messwert); möglich als spätere Erweiterung |
| N | ARKit vs. Vicon | keine Wiederholungsmarken | nein |
| O | Drop Vertical Jump | Einzelsprünge, kein Mehrfachsatz | nein (in R13-B ausgewertet) |
| P | FreeMoCap-Validierung | Gangzyklen nicht markiert | nein |

### 1.1 F: Rückgewinnung der Segmentierung (`f_vorbereiten.py`)

- UI-PRMD liefert je Person und Bewegung eine durchgehende Folge (10
  Wiederholungen) und dieselben Wiederholungen einzeln («Segmented»). Zeitpunkte
  stehen nicht im Datensatz.
- Jede Episode wird Zeile für Zeile (alle 117 Werte, exakt) in der Folge
  gesucht. Gefunden: Beginn und Ende der Autoren. Folgen, in denen eine
  Episode fehlt oder Episoden überlappen, werden verworfen.
- Marker: 39 Plug-in-Gait-Marker. Die Reihenfolge ist an Starrkörperabständen
  geprüft (z. B. LELB–LFRM 119 ± 0,7 mm, LANK–LHEE 70 ± 0,4 mm, Kopf vier
  Marker < 0,3 mm Streuung) und an der Lage (Kopf vorn, Zehen vorn, links = +y).
- 33 Punkte: Schulter SHO, Ellbogen ELB, Handgelenk Mitte WRA/WRB, Hand FIN,
  Hüfte = Hüftgelenkzentrum nach Harrington 2007 (kein Trochantermarker; M
  nutzt in der Hauptvariante den Trochanter), Knie KNE, Sprunggelenk ANK,
  Ferse HEE, Fuß TOE, Kopfpunkte konstruiert.
- **Verworfen** (Entwicklung + Kalibrierung): 6 Folgen mit vertauschter
  Seitenzuordnung der Beckenmarker (Schulterübungen m07, m08, m10), F03 m03
  fehlt im Datensatz. Die Testpersonen (F05, F06, F10) wurden nicht gelesen.
- Bewegungen: m01 tiefe Kniebeuge (Regel `front_squat`, Überkopf-/Goblet-Form
  im Katalog), m03 Ausfallschritt in Linie (`lunge`) als Positivfälle; m02,
  m06–m10 (Hürdenschritt, Beinheben, vier Schulterübungen) als reale
  übungsfremde Bewegungen; m04 Seitausfallschritt und m05 Aufstehen aus dem
  Sitz unter Kniebeuge-/Ausfallschrittregeln als **verwandt** (zählen
  bestimmungsgemäß mit, nie in der Fehlzählrate); m01/m03 «inkorrekt» als
  eigene Kategorie.

### 1.2 Personentrennung

| Quelle | Entwicklung | Kalibrierung | Test (gesperrt) |
|---|---|---|---|
| M (wie R13-B, `referenz/split-m.json`) | S02 S03 S04 S05 S09 S11 | S07 S10 | S01 S06 S08 |
| F (`mehrfach/split-f.json`, gleiches Verfahren, Seed 20261220) | F01 F03 F04 F08 F09 | F02 F07 | F05 F06 F10 |
| S (Rezeptindex) | Rest | Index mod 5 = 1 | Index mod 5 = 0 |

Testfälle werden ohne Freigabe weder geplant noch geladen (`ladeSatz` und
`pruefsatz` verweigern, Prüffall «Sperre»); die CLI kennt keine Freigabe, sie
gehört in die Endauswertung (R13-Q). Für F wurde die Trennung nur aus den
Personenkennungen der Dateinamen gezogen, vor jeder Auswertung.

## 2. Fälle

Herkunft je Fall: **real** (zeitlich unverändert), **real_veraendert** (reale
Aufnahme nach einem dokumentierten Wiedergabeplan, `abspielen.mjs`),
**synthetisch**. Klasse: **positiv** (eigene Regel), **negativ** (keine wahre
Wiederholung für die gewählte Regel), **verwandt** (getrennt). Für M und F
immer: Projektion seitlich rechts (sofern nicht anders genannt), 30 Bilder/s,
Rauschen σ = 0,4 % Bildhöhe (Annahme, wie R13-B). Dieselbe Aufnahme hat unter
verschiedenen Regeln dasselbe Rauschen.

| Kategorie | Quelle | Herkunft | Klasse | Veränderung (jede im Manifest je Fall) |
|---|---|---|---|---|
| satz_roh | M | real | positiv | keine; gewertet im Fenster der inneren Wdh. 2…n−1 (Zuschnitt der Aufnahme, R13-B §1) |
| satz_roh | F | real | positiv | keine; alle 10 Wdh. |
| inkorrekt | F | real | positiv | keine; absichtlich fehlerhaft ausgeführt |
| satz | M, F | real_veraendert | positiv | Zuschnitt auf vollständige Wdh., 1,5 s Stand (Randbild gehalten); Ansichten seitlich rechts/links, vorn, schräg 45° (F ohne schräg) |
| teilsatz | M | real_veraendert | positiv | 1–10 aufeinanderfolgende Wdh. (wechselnde Zahlen, bricht die Median-Vergleichsgröße) |
| pause | M | real_veraendert | positiv | zwei Pausen 2/5/12 s an Wiederholungsgrenzen (Bild gehalten) |
| tempo | M | real_veraendert | positiv | Zeitdehnung 0,5 (doppelt so schnell, ≈ 1,2 s je Wdh.) und 1,6 |
| abbruch | M | real_veraendert | positiv | 3 Wdh., dann Abstieg bis 30 % bzw. 50 % der Abstiegszeit und rückwärts zurück (als Teilwdh. markiert) |
| stehen | M | real_veraendert | negativ | Standbild 12 s (nur Rauschen) |
| nur_abbruch | M | real_veraendert | negativ | zwei abgebrochene Wdh. (50 % / 30 %) |
| federn | M | real_veraendert | negativ | vier Federbewegungen (15 %) |
| fremde_regel | M | real_veraendert | negativ | Goblet-Kniebeugen unter deadlift, hip_hinge, kettlebell_swing |
| fremde_bewegung | F | real | negativ | Hürdenschritt, Beinheben, Schulterübungen, tiefe Kniebeuge/Ausfallschritt unter fremden Regeln |
| verwandte_regel | M, F | real(_veraendert) | verwandt | z. B. Kniebeuge unter lunge, Aufstehen unter back_squat |
| satz_variabel, tempo, pause, vor_nach, teilwdh, aussetzer, verdeckung, perspektive | S | synthetisch | positiv | Generator: 1–12 Wdh., Tempo 0,55–1,8, Unterbrechungen, Vorbereitung/Kamera/Nachbereitung, Teil- und Federwdh., Lücken, Verdeckung, andere Ansichten |
| stoerung | S | synthetisch | negativ | 13 Störungen (Stehen, Aufheben, Einrichten, Kamera versetzt, zweite Person …) unter 6 Regeln |
| nur_teilwdh | S | synthetisch | negativ | Vorbereitung und drei abgebrochene Wdh. (25/45/15 %) |
| fremde_uebung | S | synthetisch | negativ/verwandt | Schwerpunktübung unter der Regel einer anderen |

Schwerpunktübungen (Auftrag §3): Kniebeuge, Hip Hinge/RDL, Kreuzheben,
Ausfallschritt, Kettlebell-Schwung – synthetisch alle, real Kniebeuge (M, F)
und Ausfallschritt (F). Für Hinge, RDL und Schwung gibt es keinen geladenen
realen Mehrfachdatensatz mit unabhängiger Referenz.

### 2.1 Umfang (Entwicklung + Kalibrierung, `manifest.json`)

| Herkunft | positiv (Sätze / Wdh.) | negativ | verwandt |
|---|---|---|---|
| real | 98 / 1 202 (M 72 Sätze im Wertungsfenster, F 26 inkl. 13 inkorrekt) | 311 (F, übungsfremde Bewegungen) | 54 |
| real_veraendert | 759 / 7 951 (M 720, F 39) | 432 (M: Stehen 72, nur Abbruch 72, Federn 72, fremde Regel 216) | 288 |
| synthetisch | 192 / 1 276 | 155 (Störungen 124, nur Teilwdh. 15, fremde Übung 16) | 8 |
| **zusammen** | 1 049 | 898 | 350 |

2 297 Fälle, 1 700 Entwicklung, 597 Kalibrierung. Personen: M 8, F 7, S 5
Körperbauten. Negativ «real» stammt nur aus F (7 Personen); die M-Negative
sind veränderte reale Aufnahmen.

**Tiefe der abgebrochenen Wiederholungen (M, 3D-Kniewinkel, Entwicklung +
Kalibrierung):** Die Autorenmarke «Beginn» liegt am oberen Umkehrpunkt, wo
das Knie noch kaum beugt. Ein Abbruch bei 15 % bzw. 30 % der Abstiegszeit ist
deshalb im Median nur ≈ 0° tief (−3° bzw. −1°). Bei 50 % sind es im Median
24° (P10–P90 −2° bis 44°). «Federn» und der 30-%-Abbruch prüfen also
vor allem die Ruhe gegen Rauschen; der 50-%-Abbruch ist der eigentliche
Teilwiederholungstest.


## 3. Kennzahlen (`kennzahlen.mjs`)

- **Zuordnung** Zählung ↔ Wiederholung: `vergleicheZaehlung` aus
  `src/domain/motionValidation.ts` (dieselbe wie R13-B), immer im aktuellen
  Stand, auch wenn eine ältere Variante zählt. Eine Zählung gehört zu einer
  markierten Wiederholung, wenn sie zwischen deren Beginn und Ende + Nachlauf
  liegt; Nachlauf = min(1 s, 0,6 × mittlere Wiederholungsdauer des Falls);
  eins zu eins, gierig nach frühestem Fensterende. Übrige Zählungen sind
  falsch positiv, nach Ort getrennt (doppelt, Teilwiederholung, Abschnitt des
  Generators, außerhalb).
- **Je Satz:** exakt (gezählt = wahr und jede Zählung zugeordnet), MAE und
  Bias der Satzzahl, Anteil über- bzw. unterzählt.
- **Je Ereignis:** Präzision, Trefferquote, F1; Zeitfehler Beginn, Umkehrpunkt,
  Ende (Wiederholung der Variante gegen Marke) und Zählzeitpunkt gegen Ende
  (Bias, MAE, P95 in ms).
- **Bewusst abgelehnt:** die Variante zählt nichts und nennt einen Grund
  (KYDON: ein Zyklus «nicht bewertbar», z. B. Ansicht). Abgelehnte Fälle
  stehen nicht in «auswertbar»; ihr Anteil eigens. `exaktAlle` zählt sie als 0.
- **Negativ:** Fehlzählrate = Anteil der Fälle mit mindestens einer Zählung;
  Zählungen je Fall und je Minute.
- **Aufschlüsselung** je Herkunft, darin je Quelle, Kategorie, Übung,
  Perspektive, Gruppe und Person.
- **Unsicherheit:** Wilson-Intervall (95 %) für Anteile, Perzentil-Bootstrap
  über Personen (1 000 Ziehungen, Keim 20261220) für exakt, F1 und
  Trefferquote. Synthetische «Personen» sind die Körperbauten.
- **Vergleichsgrößen:** konstant 1 und Median der wahren Satzlänge der
  Entwicklungsfälle derselben Quelle und Herkunft (nie aus der bewerteten Menge).
- **Ziele** (§9) als Vergleich: Präzision und Trefferquote ≥ 97 %, exakt
  ≥ 95 %, Trefferquote je Person ≥ 90 %, Fehlzählrate < 1 %. «Gesichert» heißt:
  die Wilson-Grenze liegt auf der richtigen Seite.

## 4. Basisläufe: KYDON aktuell und vor R12.19

- **aktuell** = `kydon-redesign` (5b62a4e, KYDON-Quellen unverändert).
- **vor R12.19** = Stand 090cfa7 (`git archive 090cfa7 src tsconfig.app.json`
  außerhalb des Repositorys, `--kydon-wurzel`).
- Beide mit derselben Brücke und derselben Zuordnung, 2 297 Fälle, 0 Hash-Abweichungen.
- Berichte: `docs/r13/mehrfach/kydon-aktuell.json`, `…/vor-r12-19.json`.
- Dashboard: `r13-20v-*` mit Übersicht, Verfahrensvergleich, Matrizen und
  alt-neu.

### 4.1 Positiv (eigene Regel)

Klammern: Wilson-95-% bzw. Bootstrap über Personen (B).

| Herkunft | Stand | Sätze (abgelehnt) | exakt | P | R (B) | F1 (B) | MAE Satz | unter- / überzählt |
|---|---|---|---|---|---|---|---|---|
| real | vor R12.19 | 98 (0) | 0,67 [0,58–0,76] | 1,00 | 0,89 | 0,94 | 1,38 | 33 % / 0 % |
| real | aktuell | 98 (0) | 0,66 [0,57–0,75], B 0,45–0,85 | 1,00 | 0,89 (0,79–0,97) | 0,94 (0,88–0,98) | 1,40 | 34 % / 0 % |
| real_veraendert | vor R12.19 | 759 (138) | 0,70 [0,67–0,74] | 1,00 | 0,85 | 0,92 | 1,52 | 28 % / 1 % |
| real_veraendert | aktuell | 759 (138) | 0,70 [0,67–0,74], B 0,47–0,95 | 1,00 | 0,85 (0,73–0,96) | 0,92 (0,85–0,98) | 1,52 | 28 % / 1 % |
| synthetisch | vor R12.19 | 192 (13) | 0,66 [0,59–0,73] | 0,95 | 0,91 | 0,93 | 0,67 | 20 % / 12 % |
| synthetisch | aktuell | 192 (12) | 0,68 [0,61–0,74], B 0,63–0,74 | 0,95 | 0,97 (0,96–0,98) | 0,96 (0,95–0,97) | 0,43 | 11 % / 18 % |

**Gepaart, aktuell gegen vor R12.19** (gleiche Fälle; ein Fall «besser»,
wenn er nur aktuell exakt ist):

| Herkunft | positiv besser / schlechter | negativ besser / schlechter |
|---|---|---|
| real | 0 / 1 | 2 / 0 |
| real_veraendert | 0 / 1 | 0 / 0 |
| synthetisch | 7 / 3 | 1 / 0 |

Auf realen und real veränderten Daten hat R12.19 die Zählung praktisch nicht
verändert. Der Unterschied liegt in Einzelfällen und weit innerhalb der
Unsicherheit. Auf den synthetischen Daten steigt die Trefferquote von 0,91 auf
0,97. Dafür nimmt die Überzählung zu, vor allem bei Teilwiederholungen und
Vorbereitung. Die Verbesserung gegenüber R12 ist damit **nur synthetisch
belegt**.

**Je Kategorie und Ansicht (aktuell, real_veraendert):**

| Kategorie | Sätze (abgelehnt) | exakt | R | MAE |
|---|---|---|---|---|
| satz (alle Ansichten) | 327 (138) | 0,67 | 0,80 | 2,59 |
| teilsatz (1–10 Wdh.) | 144 (0) | 0,77 | 0,87 | 0,67 |
| pause (2–12 s) | 72 (0) | 0,68 | 0,89 | 1,46 |
| tempo 0,5 / 1,6 | 144 (0) | 0,69 | 0,88 | 1,54 |
| abbruch | 72 (0) | 0,71 | 0,89 | 0,40 |

| Ansicht (alle Kategorien) | Sätze (abgelehnt) | exakt | R |
|---|---|---|---|
| seitlich rechts | 517 (0) | 0,72 | 0,89 |
| seitlich links | 85 (0) | 0,77 | 0,88 |
| vorn | 85 (66) | 0 | 0 |
| schräg 45° | 72 (72) | – | – |

Ablehnungsgründe: `view` 120, `oblique` 18.

- **Pausen und Tempo:** keine eigene Fehlerquelle. Exakt und Trefferquote
  liegen auf dem Niveau der übrigen Kategorien; schnelle Wiederholungen
  (Tempo 1,6) werden nicht pauschal ausgeschlossen.
- **Abbruch:** Die markierte abgebrochene Wiederholung wurde 10 von 72 Mal
  mitgezählt.
- **Ansicht vorn:** 19 von 85 Sätzen werden nicht abgelehnt, zählen dann aber
  0. Ohne Seitansicht zählt KYDON also gewollt nicht, liefert dann aber nicht
  immer einen Grund.
- **Entwicklung gegen Kalibrierung:** exakt 0,62 gegen 0,96. Das liegt an der
  Personenaufteilung (S03, S04 und S09 sind Entwicklung), nicht an der Gruppe
  selbst.

**Je Person (real_veraendert, Trefferquote):**

| Person | M | F |
|---|---|---|
| 0,98–1,00 | S05 0,98, S07 1,00, S10 1,00 | F03, F04, F07, F08, F09 je 1,00 |
| 0,90–0,97 | S02 0,92, S11 0,95 | F01 0,95 |
| unter 0,90 | S09 0,78, S03 0,65, S04 0,49 | F02 0,78 |

Auf den unveränderten realen Sätzen liegen zusätzlich F03 (0,65, 2 Sätze) und
F09 (0,83, 4 Sätze) unter 0,90.

- Die Unterzählung bei M sitzt fast ganz bei S03, S04 und S09. Das ist die
  bekannte Ablehnung `passtNicht:kneeAndHip` bei aufrechten Goblet-Kniebeugen
  (R13-B §3).
- Daher ist der Personen-Bootstrap für exakt so breit (0,47–0,95). Die
  Aussage hängt an wenigen Personen.

**Vergleichsgrößen (M, real_veraendert):**

- Median der Entwicklung (13): exakt 0,58, MAE 3,2.
- Konstant 1: exakt 0,02.
- KYDON ist bei exakt nur gut 10 Punkte besser als der Median. Bei MAE ist
  KYDON klar besser (1,56).
- Auf «satz» allein ist der Median wegen des festen Protokolls unschlagbar
  (real: 0,92 exakt). Deshalb braucht es die Teilsätze.

**Zeitfehler (aktuell, real_veraendert, 5 246 zugeordnete Wdh.):**

| Größe | Bias | MAE | P95 |
|---|---|---|---|
| Umkehrpunkt | −1 ms | 48 ms | 130 ms |
| Beginn | +345 ms | 381 ms | 884 ms |
| Ende | −163 ms | 163 ms | 450 ms |
| Zählzeitpunkt gegen Ende | −29 ms | 93 ms | 317 ms |

Beginn und Ende sind wie in R13-B definitionsbedingt versetzt.
Synthetisch liegt das Ende anders (−595 ms), weil der Generator die
Startpause in die Wiederholung rechnet. Zeitfehler darum nie über Herkünfte
mitteln.

### 4.2 Negativbeispiele (Fehlzählrate = Anteil der Fälle mit ≥ 1 Zählung)

| Herkunft | Kategorie | Fälle | vor R12.19 | aktuell [Wilson] |
|---|---|---|---|---|
| real | übungsfremde Bewegung (F) | 311 | 35 (11,3 %) | 33 (10,6 % [7,7–14,5]) |
| real_veraendert | Stehen 12 s | 72 | 0 | 0 (0 % [0–5,1]) |
| real_veraendert | Federn (4 × 15 %) | 72 | 0 | 0 (0 % [0–5,1]) |
| real_veraendert | nur Abbruch (50 % + 30 %) | 72 | 27 | 27 (37,5 % [27–49]) |
| real_veraendert | Kniebeuge unter fremder Regel | 216 | 1 | 1 (0,5 % [0,1–2,6]) |
| synthetisch | Störungen allein | 124 | 16 | 15 (12,1 % [7,5–19]) |
| synthetisch | nur Teilwdh. | 15 | 7 | 7 (47 %) |
| synthetisch | fremde Übung | 16 | 3 | 3 (19 %) |

**Woher die Fehlzählungen kommen:**

- **Real (F):** nur zwei Bewegungen.
  - Stehendes Beinheben: 21 von 42 Fällen. Davon unter hip_hinge 6/7,
    kettlebell_swing 6/7 und je 3/7 unter back_squat, front_squat und lunge.
  - Seitausfallschritt: 12 von 35 Fällen. Davon unter back_squat 6/7,
    front_squat 4/7 und je 1/7 unter hip_hinge und kettlebell_swing.
  - Die Schulterübungen, der Hürdenschritt und tiefe Kniebeugen unter Hinge
    oder Kreuzheben zählen nie.
  - Hinweis zur Einteilung: Der Seitausfallschritt ist nur unter `lunge` als
    verwandt eingeteilt, unter den Kniebeugeregeln als fremd. Die Einteilung
    stand vor dem Lauf fest und wurde nicht nachträglich geändert.
- **Real verändert:**
  - Fast alles stammt aus «nur Abbruch». Es zählt die 50-%-Teilwiederholung,
    wenn sie tiefer als die Mindestamplitude von 35° geht (P90 44°).
  - Je Person (von 9): S09 9, S07 6, S11 6, S10 4, S03 2; S02, S04 und S05
    keine.
  - Die einzige Zählung unter fremder Regel: S04, kettlebell_swing.
  - Stehen und Federn zählen nie.
- **Synthetisch:** Aufheben (6/10), Ablegen (4/9), Hinsetzen/Aufstehen (4/10) und
Zufallsbewegung (1/9) unter
  Kniebeuge-, Ausfallschritt- und Hinge-Regeln. Das sind die bekannten Grenzen
  aus R12.19b.

Die Fehlzählrate unter verwandten Regeln steht getrennt, z. B. Goblet-Kniebeuge
unter back_squat, lunge und squat_jump mit 0,88 der wahren Wdh. (830/942) und
unter thruster mit 0,72. Sie gehört nicht
in die Fehlzählrate.

### 4.3 Entwicklungsziele (§9), aktuell

| Ziel | real | real_veraendert | synthetisch |
|---|---|---|---|
| Einzelwdh. ≥ 97 % (P und R) | P 1,00, R 0,89 – nein | P 1,00, R 0,85 – nein | P 0,95, R 0,97 – nein |
| exakte Sätze ≥ 95 % | 0,66 – nein | 0,70 – nein | 0,68 – nein |
| je Person R ≥ 90 % | unter: S03, S04, S09, F03, F09 | unter: S03, S04, S09, F02 | erreicht |
| Negativ < 1 % | 10,6 % – nein | 6,5 % – nein | 16,1 % – nein |

- Keines der Ziele ist erreicht.
- Ob ein Ziel nachweisbar erreicht ist, braucht Fallzahl:
  - Für «< 1 % Fehlzählung» müsste die obere Wilson-Grenze unter 1 % liegen.
    Selbst mit 0 Fehlern braucht das ≈ 380 Negativfälle je Herkunft. Real
    sind es 311, real verändert 432.
  - Für «≥ 95 % exakt» braucht es bei 100 % Treffern ≥ 73 Sätze. Die
    Unsicherheit über Personen bleibt größer, weil sich Fehler bei wenigen
    Personen bündeln.

## 5. Einordnung und Grenzen

- **Keine Kamerakette:** Posenerkennung, Bildrate des Geräts und Belichtung
  sind nicht geprüft. Das Rauschen ist eine Annahme. Die Ergebnisse gelten für
  die nachgelagerte Logik.
- **Wenig reale Vielfalt:**
  - Reale Mehrfachsätze gibt es nur für Kniebeuge (M, F) und Ausfallschritt (F).
  - Hinge, RDL, Kreuzheben und Kettlebell-Schwung sind nur synthetisch geprüft.
  - Reale Negative stammen von 7 Personen eines Labors.
- **Veränderte Sätze bleiben echte Kinematik.** Pausen, Stand und Abbrüche
  entstehen aber aus gehaltenen bzw. rückwärts gespielten Bildern. Ein echter
  Abbruch sieht anders aus, etwa mit anderem Tempo oder Zögern. Darum wird
  real_veraendert immer getrennt berichtet.
- **Mehrfachnutzung:** Wer Varianten an Entwicklung und Kalibrierung
  vergleicht, macht beide zu Abstimmungsdaten. Unabhängig bleiben nur die
  gesperrten Testgruppen (Endauswertung R13-Q).
- **Hauptbefunde für K:**
  1. `kneeAndHip` lehnt echte aufrechte Kniebeugen ab (Unterzählung bei 3 von 8
     M-Personen).
  2. Teilwiederholungen über 35° Kniebeugung werden gezählt.
  3. Beinheben und Seitausfallschritt zählen unter Hinge- und Kniebeugeregeln.
  4. Ohne Seitansicht wird nicht immer mit Grund abgelehnt.


## 6. Schnittstelle für K und H

```bash
npm run motion:mehrfach -- --variante tools/motion-validation/varianten/meine.ts --name k-seite-stabil
npm run motion:mehrfach -- --kydon-wurzel /pfad/zu/stand --name anderer-stand
npm run motion:mehrfach -- --quellen M,F --gruppen entwicklung   # Teilmengen
```

Schwere Läufe über `flock /home/user/kydon-daten/_rechenlauf.lock …`. Ein
ganzer Lauf dauert auf einer CPU wenige Minuten (alles Node, keine Posen).

**Variante** = ES-Modul (`.mjs`/`.js` direkt, `.ts` wird mit esbuild gebündelt;
`@kydon/<pfad>` zeigt auf `src/<pfad>` des Stands, Standard dieses Repository):

```ts
export const name = 'meine-variante'
export function zaehle(
  bilder: { t: number; punkte: { x: number; y: number; visibility?: number }[] | null }[], // 33 Punkte, ohne Tiefe wie in der App
  o: { regel: string; seitenverhaeltnis: number },                                           // Katalog-Id der Regel
): {
  ereignisse: number[]                                         // Zeitpunkte (s), zu denen die Zahl steigt
  wdh?: { startT: number; turnT: number | null; endT: number }[] // je Zählung, gleiche Reihenfolge (für Zeitfehler)
  abgelehnt?: string | null                                    // Grund, wenn bewusst nicht bewertet
}
```

Vorlage: `mehrfach/kydon-variante.ts` (der unveränderte App-Zähler). Programmatisch:
`import { werteAus } from 'tools/motion-validation/mehrfach/index.mjs'` →
`{ ergebnisse, bericht }`; `werteFallAus(fall, aufnahme, variante, vergleiche)`
für Einzelfälle.

**Ausgaben** je Lauf `<name>`:

- `/home/user/kydon-daten/_ergebnisse/r13-20v/<name>/faelle.json` – je Fall
  (Rohwerte, außerhalb des Repositorys);
- `…/<name>/bericht.json` – Kennzahlen (`schema kydon.r13-20.mehrfach.v1`,
  `art: "mehrfach"`), mit `--repo` auch `docs/r13/mehrfach/<name>.json`;
- Dashboard (`_ergebnisse/berichte/r13-20v-<name>-*.json`): `uebersicht`,
  `verfahrensvergleich` (F1, exakt, MAE, abgelehnt, Fehlzählrate je Übung und
  Herkunft), `verwechslungsmatrix` je Herkunft (Satzzahl wahr gegen gezählt,
  in Klassen), mit `--vergleich <bericht.json>` auch `alt-neu`.

**Prüfsatz-Treue:** `manifest.json` hält je Fall einen Hash über Bilder und
Marken. Jeder Lauf meldet `hashAbweichungen`; ≠ 0 heißt, Daten, Plan,
Projektion oder Generator haben sich geändert – dann sind Läufe nicht mehr
vergleichbar. `npm run motion:mehrfach -- --manifest` schreibt das Manifest
neu (nur mit Begründung).

**Welche Verfahren der Prüfsatz prüfen kann:** Alle Fälle (M, F, S) sind
**Punktfolgen ohne Bilder**. Geprüft werden kann alles, was auf 2D-Punkten mit
Sichtbarkeit arbeitet: Seitenauswahl, Grenzwerte, Zustandsautomaten,
Fehlzählschutz, Glättung, Konfidenzverarbeitung, sofern sie nur die Sichtbarkeit
nutzt. **Nicht prüfbar** sind bildbasierte Verfahren: andere Posenmodelle
(MoveNet, RTMPose, ViTPose …), optischer Fluss und Fluss-Hybride. Für sie gibt
es kein Bild, und ein Modellfehler lässt sich aus Markern nicht nachbilden. Das
angenommene Rauschen (σ = 0,4 % Bildhöhe) ist kein Ersatz für ein Modell.
Bildbasierte Verfahren brauchen reale Videos mit unabhängiger Wiederholungsreferenz.
Unter den geladenen Daten haben nur die MyDeadlift-Videos (B) eine solche
Referenz: eine Wiederholung je Video, also keine Mehrfachsätze. Die Videos
von A (Multi-View Fitness) und E haben keine Marken. Ein bildbasiertes
Verfahren kann hier höchstens seine **Punktausgabe-Nachbearbeitung** prüfen
lassen, etwa einen Fluss-gestützten Glätter, der Punkte und nicht Pixel
bekommt. Die Wirkung eines Modells auf die Zählung bleibt Sache des
Videoprüfstands (H). Synthetische Rauschprofile «lite/full/heavy» sind
Annahmen, keine Modellmessung.

**Regeln für Varianten (aus dem Auftrag):** Schwellen nur an der Entwicklung
einstellen; Kalibrierung nur für feste Versätze bzw. eine Endauswahl; die
Testgruppen bleiben gesperrt. Wer an den Negativen oder an `real_veraendert`
einstellt, berichtet das. Ergebnisse je Herkunft getrennt lesen.
