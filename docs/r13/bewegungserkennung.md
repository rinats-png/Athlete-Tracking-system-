# R13 – Bewegungserkennung an realen Aufnahmen

Belege je Datensatz. Jeder Abschnitt nennt Stufe, Stichprobe, Referenz und Grenzen.
Rohdaten, Punkte je Bild und Videos liegen nur lokal (`/home/user/kydon-daten`), nie im Repo.

## MyDeadlift (Kreuzheben seitlich)

**Stufe 4 – real, Entwicklungsdaten.** Keine Endprüfung: die Testgruppe ist gesperrt.

| | |
|---|---|
| Stand | 2026-12-20, Lauf mit echtem KYDON-Code (Benchmark-Laufzeit, `docs/r13/datenpipeline.md`) |
| Stichprobe | 131 Entwicklungsvideos, 5 Personen (anonym P1–P5), 14 128 Bilder |
| Gesperrt | 60 Testvideos, 2 Personen: weder verarbeitet noch angesehen; nur mit `--endtest` freizugeben |
| Aufnahmen | Hochformat 480×848 / 464×832 / 472×848 / 472×850, H.264, 30 fps, Median 3,4 s (der Datensatzeintrag nennt 1920×1080, die Dateien sind kleiner) |
| Erkennung | App-Konfiguration: Modell lite, Analyse in 640×480 eingepasst, CPU-Delegat (siehe Abweichungen) |
| Regeln | `deadlift` = Regel, die die App für Kreuzheben wählt (`cameraRuleFor`); `hip_hinge` nur zum Vergleich |
| Daten | `docs/r13/mydeadlift-ergebnisse.json` (aggregiert, anonym); Dashboard-Berichte unter `_ergebnisse/berichte/` |

### Was als Referenz gilt – und was nicht

- **Zählung:** Referenz ist der **Datensatzaufbau** (jedes Video enthält genau eine Wiederholung). Es gibt keine
  unabhängige Zählung je Video.
- **Winkel:** Die mitgelieferten Winkel (Knie, Hüfte, Rücken gegen die Senkrechte) stammen aus **MediaPipe**.
  Der Vergleich ist daher ein Vergleich zweier Kameraverfahren, **keine Genauigkeitsmessung**.
  Ein Winkelfehler ist ohne unabhängige Referenz (Marker, IMU, Goniometer) nicht bewertbar.
- **Ausführungskategorien** (GB / LLK / PB) sind Labels des Datensatzes, keine Fehlerdefinitionen von KYDON.
  Sie fließen nie in die Erkennung ein (Prüffall `tests/motionValidation/sperre.spec.ts`).
- **Grenze «konstante 1»:** Da jedes Video genau eine Wiederholung hat, erreicht ein Verfahren, das immer
  «1» ausgibt, hier 100 %. Der Datensatz prüft also das **Übersehen** und grobes Doppeltzählen, aber nicht
  Sätze mit mehreren Wiederholungen, Pausen, Teilwiederholungen oder Fremdbewegungen. Dafür sind andere
  Datensätze bzw. Negativkontrollen nötig (offen).

### Zählung 0 / 1 / mehr

| Regel | n | 0 | 1 | mehr | genau 1 |
|---|---|---|---|---|---|
| **deadlift (produktiv)** | 131 | 27 | 103 | 1 | **78,6 %** |
| hip_hinge (Vergleich) | 131 | 129 | 2 | 0 | 1,5 % |
| Trivial-Baseline «immer 1» | 131 | 0 | 131 | 0 | 100 % (wegen des Datensatzaufbaus, siehe oben) |

deadlift nach Datensatzlabel: GB 51/63 (81 %), LLK 23/34 (67,6 %), PB 29/34 (85,3 %).

deadlift nach Person: P1 41/44 (93,2 %), P2 10/11 (90,9 %), **P3 2/16 (12,5 %)**, P4 30/30 (100 %),
P5 20/30 (66,7 %). Die Fehler häufen sich bei zwei Personen. Das ist ein Hinweis auf eine
personen- bzw. aufnahmeabhängige Schwäche, aber bei fünf Personen kein belastbarer Personeneffekt.
Es wurde nichts auf einzelne Personen abgestimmt.

### Fehler getrennt nach Fehlerart (produktive Regel deadlift)

| Fehlerart | Befund |
|---|---|
| Posenerkennung | 23 Videos mit Trackingverlust, 365 Bilder ohne Regelpunkte, 16 Bilder ohne Person. Nach der Regel von R13-P kein Zählfehler allein dadurch. Die Fehleranalyse von R13-V ordnet 4 übersehene Fälle hauptsächlich dem Trackingverlust zu (anderes Zuordnungsverfahren, siehe `fehleranalyse.md`). |
| Bewegungsregel | **27 übersehene Wiederholungen**: der Zyklus wurde erkannt, aber verworfen. Gründe: `rejected:hipDominant` 16, `unassessable:occluded` 10, `rejected:handsBelowKnee` 1. Dazu kommt 1 Zyklus, der in der Richtung der Regel nicht geschlossen wurde. |
| Wiederholungszählung | **1 Doppelzählung**: ein Scheinzyklus von 44° in den ersten 0,43 s (über dem Mindestumfang von 35°), danach die echte Wiederholung mit 145°. |
| Winkelberechnung | nicht bewertbar (keine unabhängige Referenz) |
| zeitliche Auswertung | alle 105 gezählten Wiederholungen mit belastbarer Zeit; Zeitstempel bildgenau (Abweichung zu ffprobe 0 s) |
| Perspektiverkennung | in keinem Video überwiegend nicht-seitlich; Bilder: seitlich 13 512, frontal 89, unklar 527 |

Die übersehenen Fälle nach Person: P3 14 (8× verdeckt, 6× verworfen), P5 10 (verworfen), P1 3.

### Ursachen mit Codestellen (Befunde an den Koordinator, Erkennungscode unverändert)

1. **hipDominant-Grenze** (`src/domain/motionModels`, Bewertung des Zyklus): Das Kniegelenk-/Hüftverhältnis
   am Start liegt knapp über der Grenze (mehrfach 0,86 gegenüber höchstens 0,85). Damit wird eine echte
   Kreuzheben-Wiederholung verworfen. R13-V führt 6 Fälle als «modell_grenzwert».
   Prüfen, ob die Grenze für Kreuzheben (kniebetonter als RDL) zu eng ist. Nur an Entwicklungsdaten
   festlegen.
2. **occluded** (`motionModels`, Beurteilbarkeit): verdeckte Regelpunkte führen zu «nicht beurteilbar».
   Das betrifft vor allem eine Person, weil Hantel oder Beine auf der Kameraseite verdecken.
3. **Scheinzyklus am Videoanfang** (`src/domain/repCounter.ts` `stepReps`): ein kurzer Zyklus (0,43 s, 44°)
   wird gezählt. Kandidaten wären eine Mindestdauer oder ein Mindestumfang relativ zur folgenden
   Wiederholung. Dafür nötig: Daten mit mehreren Wiederholungen.
4. **hip_hinge beginnt mit Beugung** (`repCounter.stepReps` Richtung/`firstPhase`, `cameraExercises`):
   Kreuzheben startet am Boden (Hüfte gebeugt). Die Vergleichsregel erwartet den Start im Stand und
   schließt deshalb keinen Zyklus (121×). Das ist kein Fehler der App, weil die App für Kreuzheben
   `deadlift` wählt. Die Zahl zeigt aber, dass eine falsche Regelwahl fast immer 0 ergibt.

### Wiederholungen (deadlift, n = 105)

Umfang Median 132° (P5–P95 117–145°), Dauer Median 2,6 s, konzentrisch 1,4 s, exzentrisch 1,3 s.
Hüftwinkel: Minimum im Median 41,7°, Maximum 179°. Knie-Minimum im Median 78,1°. Rumpf-Minimum 11,8°.
Ermüdung und Geschwindigkeitsverlauf über Sätze sind mit Einzelwiederholungen nicht prüfbar.

### Abweichung zu den mitgelieferten (MediaPipe-)Winkeln

Kein Genauigkeitsmaß, siehe oben. Je Video Bias und MAE über alle Bilder. Angegeben ist der Median über
die Videos.

| Winkel | Bilder | Bias | MAE | MAE P95 |
|---|---|---|---|---|
| Hüfte | 14 087 | −4,4° | 9,6° | 20,3° |
| Knie | 13 813 | −1,8° | 10,5° | 19,9° |
| Rumpf (KYDON 90° − Neigung) | 14 087 | +2,9° | 4,7° | 13,4° |

Unterschiede entstehen unter anderem durch die Modellvariante (KYDON lite), die Analysegröße, die Glättung
und die Winkeldefinition. Welche Seite näher an der Wahrheit liegt, lässt sich hier nicht sagen.

### Aufstellhilfe

Die Aufstellhilfe der App (Helligkeit, Ruhe, Sichtbarkeit; nur beobachtet) hätte in 104 von 131 Videos
freigegeben. Die Videos beginnen oft schon in Bewegung, die Freigabe nach 1,5 s Ruhe fehlt deshalb häufig.
Im Benchmark wird ab dem ersten Bild gezählt, wie in der App nach «Ohne Haken zählen» (siehe `datenpipeline.md`).

### Vergleichswege (R13-X1, alle 131 Videos, derselbe Zähler)

`altpose/zaehlen.mjs` schickt die Punkte eines zweiten Posenmodells durch denselben App-Zähler (Benchmark-Laufzeit
im Repo). Damit lassen sich Punkterkennung und Zählregel trennen. Optischer Fluss ist ein punktfreier Gegenweg.
Keine dieser Messungen ist eine unabhängige Referenz für Winkel.

| Weg (Regel deadlift) | 0 | 1 | mehr | genau 1 |
|---|---|---|---|---|
| MediaPipe (App) | 27 | 103 | 1 | 78,6 % |
| zweites Posenmodell, Konfidenz als Sichtbarkeit | 25 | 106 | 0 | 80,9 % |
| zweites Posenmodell, Schwelle 0,3 → sichtbar | 11 | 120 | 0 | 91,6 % |
| optischer Fluss (alle Varianten) | 0 | 131 | 0 | 100 % – entspricht der Baseline «immer 1», hier nicht trennscharf |

Folgerung: Mit gleichen Regeln, aber anderen Punkten fallen 16 Fehlzählungen weg. Ein Teil der
Regelablehnungen (`occluded`, Grenzwerte) hängt also an der **Sichtbarkeit und Lage der MediaPipe-Punkte**,
nicht nur an der Regel. MediaPipe meldet rechte Ellbogen, Handgelenke und Knie deutlich seltener mit
Sichtbarkeit ≥ 0,5 (rechtes Knie 41 % gegenüber 95 % beim zweiten Modell). Die strenge Zuordnung von R13-P
(«Zählfehler allein durch Posenerkennung: 0») unterschätzt diesen Anteil. Phasen gegen das zweite Modell
(96 Wiederholungen): Beginn MAE 68 ms, Ende 119 ms, Umkehrpunkt 264 ms, Umfang 5,7°.

### Was damit real belegt ist – und was nicht

- Real belegt (Entwicklungsdaten): die Kette Video → MediaPipe → Zähler → `kydon.bewegung.v1` läuft mit
  echtem App-Code bildgenau. Einzelne seitliche Kreuzheben-Wiederholungen werden in 78,6 % genau einmal
  gezählt. Es gibt 1 Doppelzählung in 131 Videos.
- Nicht belegt: Genauigkeit der Winkel, Sätze mit mehreren Wiederholungen, Ermüdung, andere Perspektiven,
  andere Geräte (Rechenzeit), Live-Kamera statt Datei. Die Testgruppe ist offen (gesperrt).

## Multi-View Fitness – reale Verwechslungsmatrix (R13-M)

**Stufe 4 – real, ohne unabhängige Referenz und ohne Wiederholungsmarken.** Ausführlich:
`verwechslungsmatrix-real.md`, Daten `verwechslungsmatrix-real.json`, Befehl `npm run motion:compare`.

| | |
|---|---|
| Stand | 2026-12-20, echter App-Code (Benchmark-Laufzeit), alle 24 Kamera-Regeln über jedes Video |
| Stichprobe | 153 Videos, 8 Personen, 7 Übungen × 3 Ansichten; Entwicklung 73 (4 Personen), Kalibrierung 21 (1), **Test 59 (3), einmal nach Einfrieren** |
| Ausgeschlossen | 67 Videos aus 33 Gruppen gleicher Datei mit widersprüchlichen Labels |
| Erkennung | lite, CPU, 640 × 480 eingepasst, Dekodierung «abspielen» (bildgenaues Suchen 4,5-mal langsamer) |
| Referenz | nur Original-Datensatzlabels (Übung, Ansicht); keine Zählreferenz |

Kernzahlen (Test, 59 Videos): fremde Paare mit Zählung 35/162 (Entwicklung + Kalibrierung 45/162);
Negativkontrollen (Seitbeuge, Trizepsstrecken ohne KYDON-Regel) zählen in 9 von 17 Videos; eigene Regel in der
unterstützten Ansicht zählt in 16 von 18 Videos; Präzision je Video 29 % (`bent_over_row`) bis 100 % (`front_squat`).
Stärkste Verwechslung: Schulterdrücken und Trizepsstrecken → `lat_pulldown` (5/7 bzw. 5/8 Videos).
Perspektiverkennung (`estimateView`): seitlich und frontal 81–97 % richtig, nie vertauscht; diagonal schwankt stark
(Entwicklung + Kalibrierung 20/33 als frontal, Test 16/20 als unklar).
Abgleich mit der synthetischen Matrix: alle 6 synthetisch auffälligen Paare real bestätigt, keines nur synthetisch;
real zusätzlich vor allem die Hüftregeln (`deadlift`, `hip_hinge`, `kettlebell_swing`) bei Rudern, Kniebeuge, Seitbeuge.

Real belegt: Die Regeln trennen fremde Übungen mit ähnlichem Gelenkmuster **nicht** zuverlässig; Fehlzählungen sind
real der Hauptfehler, nicht das Übersehen. Nicht belegt: Anzahl je Satz, Winkelgenauigkeit, Echtgerät.
