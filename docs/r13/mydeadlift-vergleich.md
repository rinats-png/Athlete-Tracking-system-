# R13-X2 – Vergleich der Zählverfahren A–E auf MyDeadlift (Entwicklungsgruppe)

Stand 20.12.2026. Nur aggregierte Werte, keine Einzelvideos, keine Bilder. Werkzeuge:
`tools/motion-validation/{neural,dtw,fusion}` (Ablauf in `fusion/README.md`), Rohergebnisse außerhalb des Repositorys
unter `/home/user/kydon-daten/_ergebnisse/r13-x2/`. Verfahren: `docs/r13/klassifikationsverfahren.md` §2–4.

**Evidenzstufe 4** (Entwicklungsdaten, keine unabhängige Prüfung). Die 60 Testvideos (S04, S07) sind nicht geöffnet,
nicht ausgewertet und nicht zur Abstimmung benutzt; `--endtest` wurde nicht verwendet. Reale Bilder, Diagramme
oder Renderings aus realen Punkten wurden nicht angesehen; geprüft wurde nur über Zahlen und synthetische Daten.

## 1. Datenbasis

| Herkunft | Folgen | Personen / Gruppen | Referenz | Art |
|---|---|---|---|---|
| real (MyDeadlift-Entwicklung) | 131 | 5 (S01 44, S05 30, S06 30, S03 16, S02 11) | 1 Wdh. je Video aus dem Datensatzaufbau | unveränderte Aufnahmen |
| zusammengesetzt | 140 | dieselben 5, je Person nur aus eigenen Clips | Zahl der eingesetzten vollen Wdh. | **künstlich verändert** |
| synthetisch | 140 | 5 Körperbauten des Generators | Generator-Wahrheit | **künstlich** |
| fremd_real C (Kniebeugen, Datensatz C) | 131 | 19 Personen | 0 Kreuzheben | reale Punktdaten, seitlich projiziert |
| fremd_real M (Ermüdungs-Kniebeugen, Zenodo 23979972) | 99 Sätze | 11 Personen | 0 Kreuzheben; für §6: 1492 Kniebeugen mit Zeiten | reale Markerdaten, **keine Kamera** |

- Alle Verfahren laufen auf **derselben Folgenmenge** (641 Folgen, `vergleich.py` beschränkt auf die gemeinsame
  Menge von A, C und D). Ausnahme: D:individuell bewertet die drei Vorlagen-Clips der Testperson und Folgen, die
  sie enthalten, nicht (116 reale, 90 zusammengesetzte Folgen) und ist deshalb nur eingeschränkt vergleichbar.
- Kreuzvalidierung: 5 Falten nach Person (MyDeadlift-Person, C- und M-Personen, Körperbau des Generators je einer
  Falte fest zugeordnet), Auswahl von Epoche, Schwelle, θ nur an der inneren Validierungsfalte.
- Zusammengesetzte Folgen: Ruhe, Ketten 2–6, Pausen 1,5–4 s, Tempo 0,6/1,6/2,2, Teilwiederholungen 30/50 %,
  voll–teil–voll, Abbrüche 40/70 %, voll + Abbruch.
- Synthetisch: 0/1/3/6 Wdh., Tempo, Pause, Teilwiederholung, 4 Perspektiven, 10 fremde Übungen (darunter RDL und
  Kettlebell-Swing als nah verwandt), 6 Störungen.

## 2. Ergebnisse A–E

A = produktiver Regelzähler (Stand vor R12.19, Parität Regelbrücke gegen R13-P 131/131 gleiche Zählung);
A:R12.19 = derselbe Zähler nach Zusammenführung von R12.19b/c/h; B (räumlich, R12.19a) ist **nicht** enthalten:
noch nicht zusammengeführt. C = TCN (zwei Trainingsvarianten), D = DTW, E = Kombination aus A, C:real+syn,
D:bibliothek. X1 = Ergebnisse von R13-X1 (RTMPose mit derselben Regel; optischer Fluss ohne Posenmodell).

Konventionen: zählbasiert TP = min(gezählt, Referenz). Bei Referenz 0 ist Recall 1 und Precision 0, sobald
irgendetwas gezählt wird (darum ist «exakt» dort die aussagekräftige Zahl).

### 2.1 Reale Einzelvideos (131, je 1 Wdh.)

| Verfahren | P | R | F1 | exakt | MAE | zu viel | zu wenig |
|---|---|---|---|---|---|---|---|
| A | 0,99 | 0,79 | 0,88 | 0,79 | 0,21 | 1 | 27 |
| A:R12.19 | 0,99 | 0,79 | 0,88 | 0,79 | 0,21 | 1 | 27 |
| C:real | 1,00 | 0,98 | 0,99 | 0,98 | 0,02 | 0 | 2 |
| C:real+syn | 1,00 | 0,99 | 1,00 | 0,99 | 0,01 | 0 | 1 |
| C:syn (nur synthetisch trainiert) | 1,00 | 0,27 | 0,43 | 0,27 | 0,73 | 0 | 95 |
| D:bibliothek | 1,00 | 0,95 | 0,97 | 0,95 | 0,05 | 0 | 7 |
| D:individuell (n = 116) | 1,00 | 1,00 | 1,00 | 1,00 | 0,00 | 0 | 0 |
| E | 1,00 | 0,97 | 0,98 | 0,97 | 0,03 | 0 | 4 |
| X1:RTMPose roh | 1,00 | 0,81 | 0,89 | 0,81 | 0,19 | 0 | 25 |
| X1:RTMPose Schwelle | 1,00 | 0,92 | 0,96 | 0,92 | 0,08 | 0 | 11 |
| X1:Fluss | 1,00 | 1,00 | 1,00 | 1,00 | 0,00 | 0 | 0 |
| **Baseline konstant 1** | 1,00 | 1,00 | 1,00 | **1,00** | 0,00 | – | – |
| Baseline Median / Zufall | 1,00 | 1,00 | 1,00 | 1,00 | 0,00 | – | – |

**Kein Verfahren schlägt die konstante Vorhersage «1»** – sie ist auf diesen Daten per Konstruktion perfekt.
Abstand zur Baseline (exakt): A −0,21, C:real+syn −0,01, D:bibliothek −0,05, E −0,03. Die realen Einzelvideos
zeigen deshalb nur, **wie oft ein Verfahren eine vorhandene Wiederholung verliert**, nicht ob es zählen kann.
Ob ein Verfahren zählt, zeigen erst die Negativkontrollen und Mehrfachfolgen (2.2–2.4, 6).

### 2.2 Zusammengesetzte Folgen (140, künstlich verändert, Referenz 0–6)

| Verfahren | P | R | F1 | exakt | MAE | zu viel | zu wenig | doppelt | übersehen |
|---|---|---|---|---|---|---|---|---|---|
| A | 0,91 | 0,76 | 0,83 | 0,56 | 0,71 | 23 | 39 | 8 | 78 |
| A:R12.19 | 0,92 | 0,76 | 0,83 | 0,57 | 0,69 | 21 | 39 | 6 | 78 |
| C:real | 0,97 | 0,99 | 0,98 | **0,92** | 0,08 | 9 | 2 | 13 | 14 |
| C:real+syn | 0,95 | 0,90 | 0,92 | 0,67 | 0,34 | 15 | 31 | 4 | 34 |
| C:syn | 0,94 | 0,16 | 0,27 | 0,23 | 1,94 | 3 | 105 | 1 | 272 |
| D:bibliothek | 0,95 | 0,73 | 0,83 | 0,51 | 0,70 | 13 | 56 | 1 | 90 |
| D:individuell (n = 90) | 0,91 | 0,85 | 0,88 | 0,62 | 0,40 | 13 | 21 | 1 | 25 |
| E | 0,96 | 0,84 | 0,90 | 0,66 | 0,44 | 10 | 37 | 2 | 57 |
| Baseline konstant 1 | 0,79 | 0,34 | 0,48 | 0,18 | 1,71 | – | – | – | – |
| Baseline Median | 0,70 | 0,61 | 0,65 | 0,14 | 1,50 | – | – | – | – |
| Baseline Zufall (Trainingsverteilung) | 0,56 | 0,56 | 0,55 | 0,17 | 2,04 | – | – | – | – |

Abstand zur besten Baseline (exakt 0,18): A +0,38, C:real +0,74, C:real+syn +0,49, D:bibliothek +0,33, E +0,48.

exakt je Gruppe:

| Gruppe | n | Ref. Σ | A | A:R12.19 | C:real | C:real+syn | D:bib | D:ind | E |
|---|---|---|---|---|---|---|---|---|---|
| Ruhe (0) | 10 | 0 | 1,00 | 1,00 | 1,00 | 1,00 | 1,00 | 1,00 | 1,00 |
| Abbruch (0) | 10 | 0 | 0,90 | 0,90 | 0,80 | 0,40 | 0,50 | 0,25 | 0,70 |
| Teilwiederholung (0) | 10 | 0 | 0,30 | 0,30 | 0,80 | 0,80 | 0,70 | 0,67 | 0,70 |
| Kette 2–6 | 50 | 200 | 0,46 | 0,50 | 0,98 | 0,54 | 0,30 | 0,45 | 0,50 |
| Pause | 10 | 30 | 0,60 | 0,60 | 0,90 | 0,90 | 0,30 | 0,40 | 0,70 |
| Tempo 0,6–2,2 | 30 | 60 | 0,63 | 0,63 | 0,97 | 0,77 | 0,57 | 0,83 | 0,77 |
| voll + Abbruch | 10 | 10 | 0,70 | 0,70 | 0,80 | 0,60 | 0,80 | 0,62 | 0,90 |
| voll–teil–voll | 10 | 20 | 0,10 | 0,10 | 0,80 | 0,70 | 0,60 | 0,83 | 0,50 |

**Nahtstellen-Kontrolle** (`fusion/nahtstellen.py`, 25 Folgen aus ruhigen Haltephasen verschiedener Clips, 75
Nähte, Referenz 0): A 0, C:real 0, C:real+syn 0, C:syn 0 Zählungen. C zählt also nicht die Schnittstellen allein. Ein
Restrisiko bleibt: Nähte zusammen mit Bewegung kommen in echten Sätzen nicht vor (C:real zählt 13× doppelt).

### 2.3 Synthetische Folgen (140, Generator)

| Verfahren | P | R | F1 | exakt | MAE |
|---|---|---|---|---|---|
| A / A:R12.19 | 0,85 | 0,71 | 0,77 | 0,78 | 0,61 |
| C:real | 0,65 | 0,73 | 0,69 | 0,44 | 0,97 |
| C:real+syn | 0,94 | 0,93 | 0,93 | 0,83 | 0,19 |
| C:syn | 0,99 | 0,96 | 0,98 | **0,94** | 0,06 |
| D:bibliothek | 0,55 | 0,73 | 0,63 | 0,51 | 1,26 |
| D:individuell | 0,65 | 0,68 | 0,66 | 0,56 | 1,01 |
| E | 0,87 | 0,88 | 0,88 | 0,78 | 0,36 |
| Baseline konstant 1 / Median / Zufall | 0,39 / 0,00 / 0,33 | | | 0,04 / 0,61 / 0,44 | |

exakt je Gruppe (Auszug): Anzahl 0/1/3/6 – A 1,00, C:real+syn 0,80; Tempo – A 1,00, C:real+syn 0,60;
fremde Übungen – A 1,00, C:real+syn 1,00, C:real 0,88; nah verwandt (RDL, KB-Swing) – A 0,40, C:real+syn 0,90;
Pause im Satz – A 0,00, C:real+syn 0,40; Teilwiederholung – A 0,00, C:real+syn 0,60; Perspektive frontal/schräg/
schräg hinten – A 0,00 (abgelehnt), C:real+syn 0,40–0,60; seitlich rechts – A 1,00, C:real+syn 0,40;
Störungen – A 1,00, C:real+syn 1,00.

### 2.4 Fremde reale Bewegungen (230 Kniebeugen-Folgen, Referenz 0 Kreuzheben)

exakt: A 1,00 · A:R12.19 1,00 · C:real 1,00 · C:real+syn 0,99 (2 falsche) · D:bibliothek 0,99 (3) ·
D:individuell 0,91 (20) · C:syn 0,97 (7) · E 1,00. Baseline konstant 1: 0,00.

### 2.5 Laufzeit

| | Median je s Video (Entwicklungsrechner) | Kosten je Bild in JS (Node, 1 Thread) | Modellgröße |
|---|---|---|---|
| A | 3,2 ms (R13-P, Browser) / 2,4 ms (Regelbrücke, Node) | – | – |
| C (32 Kanäle, 22 307 Param.) | 0,04 ms (numpy, ganze Folge, 15/s) | 54 µs je Schritt | 87 KB float32, 22 KB int8 |
| C gross (64 Kanäle, 102 083 Param.) | – | 140 µs | 399 KB / 100 KB |
| D:bibliothek | 0,64 ms (numba) | 1,4 ms bei 20 Vorlagen × 40; 0,45 ms bei 6 | Zustand 13 KB |

Gemessen bei Lastmittel ≈ 6 auf 4 Kernen; **Mobilgeräte sind nicht gemessen**. Bei 15 Bildern/s braucht C im
Browser rund 0,1 % einer Kernzeit, D mit 20 Vorlagen ≈ 2 %. Beides ist klein gegen die Posenerkennung selbst
(Kosten siehe R13-P); auf dem Mobilgerät muss das erst gemessen werden.

## 3. Konfidenz

- Merkmale, Familienzählung und Stufen: `klassifikationsverfahren.md` §4. Logistische Regression je Falte, an
  allen 641 Folgen mit Referenz; ausgewiesen für die herausgehaltene Falte.

| Herkunft | n | richtig (E) | Brier | ECE | AUROC |
|---|---|---|---|---|---|
| real | 131 | 127 | 0,035 | 0,061 | 0,85 |
| zusammengesetzt | 140 | 93 | 0,224 | 0,152 | 0,68 |
| synthetisch | 140 | 109 | 0,084 | 0,042 | 0,93 |
| fremd_real | 230 | 230 | 0,0004 | 0,012 | – |
| alle | 641 | 559 | 0,075 | 0,025 | 0,89 |
| nur Zustimmung als Wert (ohne Lernen) | 641 | 559 | 0,068 | 0,029 | 0,91 |

Zuverlässigkeitskurve (alle Herkünfte; vorhergesagt → beobachtet, Wilson-95-%-KI):

| Bereich | n | vorhergesagt | beobachtet | KI |
|---|---|---|---|---|
| < 0,5 | 52 | 0,26 | 0,29 | 0,18–0,42 |
| 0,5–0,7 | 19 | 0,60 | 0,68 | 0,46–0,85 |
| 0,7–0,8 | 31 | 0,77 | 0,77 | 0,60–0,89 |
| 0,8–0,9 | 90 | 0,86 | 0,77 | 0,67–0,84 |
| 0,9–0,95 | 20 | 0,93 | 0,75 | 0,53–0,89 |
| ≥ 0,95 | 429 | 0,98 | 0,99 | 0,97–0,99 |

- Auf den zusammengesetzten Folgen ist die Konfidenz **zu hoch** (0,8–0,95 vorhergesagt, 0,62–0,69 beobachtet).
  Das gelernte Modell ist nicht besser als die bloße Zustimmung der Verfahren (AUROC 0,89 gegen 0,91).
- Stufen auf realen Videos (Familien: MediaPipe, RTMPose, Fluss): «hoch» 100 (100 richtig), «mittel» 30 (26),
  «unsicher» 1 (1). Auf allen anderen Herkünften gibt es nur die MediaPipe-Familie; dort ist «mittel (eine
  Quelle)» die höchste Stufe (zusammengesetzt 52 / 41 richtig).
- **Einschränkung:** «hoch» auf realen Videos ist billig zu haben. Der optische Fluss zählt auf allen 131 Videos
  1 und gleicht damit der konstanten Baseline; RTMPose nutzt dieselbe Regel wie A. Die Stufe belegt hier keine
  Zählfähigkeit. Der Fluss besteht in R13-X1 zwar 44/44 künstlich veränderte Kontrollen je Art (eingefroren 0,
  verdoppelt 2, Zeitlupe, rückwärts), echte Mehrfachsätze im Video fehlen aber. Kalibriert ist die Kurve nur
  an Entwicklungsdaten; für die gesperrten Testdaten ist nichts belegt.

## 4. Fehlerarten

| Fehlerart | Befund (reale Videos, A) | Ort |
|---|---|---|
| Pose (Punkte fehlen / verdeckt) | 9 Videos «occluded», davon 8 bei einer Person (S03) | `src/domain/motionModels/evaluate.ts:386` |
| Regel (Anforderung verwirft echte Wdh.) | 16 × `hipDominant` (kneeHipRatio in der Ausgangsstellung > 0,85; gemessen 0,85–0,97), davon 8 bei S06, 6 bei S03; 1 × `handsBelowKnee` | `src/domain/motionModels/models.ts:393–399` |
| Zählung | 1 Video ohne erkannten Zyklus, 1 Video doppelt gezählt | Zyklenerkennung `repCounter.ts` |
| Winkel | nicht Teil von R13-X2 (siehe R13-X1: Hüfte MAE 8,8°, Knie 13,5° gegen RTMPose) | – |
| Zeit | auf realen Videos keine Zeitreferenz; in M (§6) Endzeit-Bias A −0,19 s, D +0,23 s | – |
| Perspektive | real: alle Aufnahmen seitlich; synthetisch lehnt A frontal/schräg/schräg hinten **immer** ab (15 Folgen) | Perspektivregel `oblique` je Modell |

S03 verliert 15 von 16 Videos unter A (6 Regel, 8 Pose, 1 Zählung). Die Fehler sind stark an Personen gebunden;
mit 5 Personen lässt sich daraus kein Anteil für die Gesamtbevölkerung ableiten.

Weitere Ursachen aus den Kontrollen: A zählt Teilwiederholungen ab etwa 30–50 % des Wegs als volle Wiederholung
(zusammengesetzt «teil» 0,30 exakt, «voll–teil–voll» 0,10), und A zählt an Pausen mitten im Satz eine zusätzliche
Wiederholung (synthetisch 0/5). RDL wird mit 3 von 4 Wiederholungen als Kreuzheben gezählt (nah verwandt 0,40).

### Grenzwertanalyse (`fusion/grenzwerte.py`, Anforderungswerte je Zyklus aus dem produktiven Zähler)

| Regel, Grenze | reale Kreuzheben, die zählen (131) | Kniebeugen C, die fälschlich als Kreuzheben zählen (131) | Kniebeugen M (99) |
|---|---|---|---|
| hipDominant ≤ 0,85 (heute) | 105 | 2 | 0 |
| ≤ 0,90 | 111 | 2 | 0 |
| ≤ 0,95 | 118 | 3 | 0 |
| ≤ 1,00 | 120 | 3 | 0 |

| Regel, Grenze | Kniebeugen-Zyklen M, die zählen (1458) | Kniebeugen C (1281) | reale Kreuzheben, die fälschlich als Kniebeuge zählen (131) |
|---|---|---|---|
| kneeAndHip ≥ 0,80 (heute) | 1292 | 1037 | 7 |
| ≥ 0,75 | 1364 | 1071 | 7 |
| ≥ 0,70 | 1407 | 1100 | 7 |
| ≥ 0,60 | 1458 | 1173 | 9 |

Messsysteme verschieden (M: Marker; C und MyDeadlift: MediaPipe). Die Tabelle ist ein Hinweis, keine Abstimmung:
die Grenzen wurden hier nicht geändert. Auffällig: Schon heute zählen 7 von 131 realen Kreuzheben unter der
Kniebeugen-Regel (Verwechslungsrisiko).

## 5. Neuronaler Zähler: trägt die Datenmenge?

- Trainingsgüte (reale + zusammengesetzte Trainingsfolgen) gegen innere Validierung, je Falte:
  C:real exakt 0,92–0,97 gegen 0,95–0,99; C:real+syn 0,79–0,98 gegen 0,91–0,95. Die Validierung liegt nicht
  unter dem Training: **keine Überanpassung erkennbar, eher Unteranpassung** (gewählte Epochen 9–18 von 20;
  20 × 50 Stapel × 16 Ausschnitte ≈ 16 000 Ausschnitte je Falte, CPU).
- **Datengrundlage schwach:** 131 reale Videos, 5 Personen, jedes mit genau einer Wiederholung. Mehrfachfolgen
  gibt es nur als Zusammensetzung derselben Clips. C:real ist dort sehr gut (0,92), auf synthetischen Folgen aber
  schwach (0,44); C:real+syn umgekehrt (0,67 / 0,83). Jede Variante ist an ihre Trainingsherkunft gebunden;
  die Zahlen messen Domänennähe, nicht allgemeine Zählfähigkeit.
- Auf echten, durchgehenden Mehrfachsätzen im Kreuzheben ist C nicht geprüft (es gibt im zulässigen Bestand
  keine). Die reale Kniebeugen-Referenz M prüft nur «zählt keine Kniebeuge als Kreuzheben».
- **Synthetisch trainiert überträgt sich nicht:** C:syn erreicht auf synthetischen Folgen 0,94 exakt (bestes
  Verfahren dort), auf realen Einzelvideos aber nur 0,27 (95 von 131 Wiederholungen verloren) und auf
  zusammengesetzten 0,23. Die Lücke zwischen Generator und echten MediaPipe-Verläufen ist groß; Ergebnisse, die
  nur synthetisch geprüft sind, sagen über reale Aufnahmen wenig. Die Nahtstellen-Kontrolle besteht C:syn (0).
- Variante `real+syn-gross` (Originalgröße, 102 083 Parameter) wurde nicht trainiert (Rechenzeit); ihre Kosten
  stehen in 2.5.

## 6. Reale Punktdaten mit Zeitreferenz (Datensatz M, nur Zähllogik)

99 Sätze, 11 Personen, 1492 Kniebeugen mit Start-, Tiefpunkt- und Endzeiten (OptiTrack). Markerpunkte seitlich
projiziert und auf die MediaPipe-Punkte abgebildet. **Keine Kameravalidierung**: die Werte prüfen nur die
nachgelagerte Zähllogik auf sauberen Punktverläufen.

| | P | R | F1 | exakt | MAE | Endzeit-Bias | Endzeit-MAE | P95 |
|---|---|---|---|---|---|---|---|---|
| A (Kniebeugen-Regel, vor und nach R12.19 gleich) | 1,00 | 0,86 | 0,92 | 0,64 | 2,12 | −0,19 s | 0,19 s | 0,41 s |
| D (DTW, Kniebeugen-Vorlagen der Trainingspersonen) | 1,00 | 0,99 | 0,99 | 0,90 | 0,21 | +0,23 s | 0,31 s | 0,90 s |
| Baseline konstant 1 | 1,00 | 0,07 | 0,12 | 0,00 | 14,1 | – | – | – |
| **Baseline Median (15)** | 1,00 | 1,00 | 1,00 | **0,93** | 0,07 | – | – | – |
| Baseline Zufall | 1,00 | 1,00 | 1,00 | 0,86 | 0,14 | – | – | – |

- Das Protokoll von M (fast immer 15 Wiederholungen) macht die Median-Baseline besser als A und D. Auch hier
  zeigt die Baseline, wie wenig ein «exakt» allein aussagt.
- A verliert 210 Wiederholungen, fast alle bei zwei Personen: Zyklen erkannt, aber von `kneeAndHip` verworfen
  (aus Markern berechnetes Verhältnis am Tiefpunkt bei diesen zwei Personen Median 0,77).
- Exaktheit über die Satzpositionen (Ermüdung): A 0,55–0,82, D 0,73–1,00 – kein klarer Trend bei n = 11 je Satz.

## 7. Verbesserungen gegenüber R12 und erfolgreiche Korrekturen

- **R12.19b/c/h ändern die Kreuzheben- und Kniebeugen-Zählung auf identischen Folgen nicht messbar:** real
  131/131 gleiche Bilanz (exakt 0,79), synthetisch gleich, zusammengesetzt +0,01 exakt (2 Doppelzählungen weniger),
  M gleich. Laufzeit der Regelbrücke 3,2 → 2,4 ms je s Video (andere Umgebung, nur Hinweis).
- Gegenüber A verliert C:real+syn auf realen Videos 1 statt 28 Wiederholungen, D:bibliothek 7, E 4.
- Korrekturen in R13-X2 (Werkzeug, nicht Produkt): Auswahl nach F1 statt «exakt» (sonst gewinnt die Vorhersage 0
  bei vielen Folgen mit Referenz 0); Zerlegung synthetischer Fremdfolgen in Stücke für die DTW-Bibliothek;
  Ausschluss der RDL aus den Fremdvorlagen; Einschränkung auf die gemeinsame Folgenmenge.

## 8. Grenzen

- 5 Personen, je 1 Wiederholung je Video; jede Aussage über Mehrfachsätze im Kreuzheben stützt sich auf künstlich
  zusammengesetzte oder synthetische Folgen. Die realen Einzelvideos können kein Verfahren von «immer 1»
  unterscheiden.
- A, C und D hängen alle an MediaPipe lite. Die Etiketten für C auf realen Clips sind automatisch abgeleitet
  (Hilfsetikett, «automatisch Einzelmodell»); bewertet wird nur die Zahl.
- C und D sind auf Entwicklungsdaten ausgewählt (innere Falte); der Testlauf auf S04/S07 steht aus und braucht die
  Freigabe des Koordinators.
- B (räumliche Zählung, R12.19a) fehlt. C-Variante `real+syn-gross` nicht trainiert.
- Kniebeugen-Daten C und M sind aus 3D-Punkten projiziert; Tiefe, Verdeckung und Bildrauschen einer Kamera fehlen.
- Laufzeiten unter Last auf dem Entwicklungsrechner; kein Mobilgerät gemessen.
- Konfidenz auf zusammengesetzten Folgen überschätzt; die Stufe «hoch» auf realen Videos ist durch die triviale
  1-Zählung des Flusses begünstigt.

## 9. Vorschläge an den Koordinator (Produktcode wurde nicht geändert)

1. `hipDominant` (`models.ts:393–399`): Grenze 0,85 verwirft 16 von 131 realen Kreuzheben; 0,95 holt 13 zurück
   bei 1 zusätzlicher fälschlich gezählten C-Kniebeuge. Die Begründung «synthetisch 0,58» trägt real nicht (real
   Median 0,64, P95 0,94). Vorschlag: an R12.19b zur Prüfung mit realer Grenze, getrennt nach Person.
2. `kneeAndHip` (`models.ts:44–52`): 0,8 verwirft 166 von 1458 realen Kniebeugen-Zyklen (M); 0,7 holt 115 zurück,
   ohne zusätzliche Kreuzheben (7 bleiben 7). Messsystem Marker; vor einer Änderung mit Kameradaten prüfen.
3. Teilwiederholungen und Pausen: A zählt Teilbewegungen ab 30–50 % des Wegs und an Pausen im Satz zusätzlich.
   Eine Mindest-Bewegungsweite relativ zur ersten vollen Wiederholung des Satzes wäre die kleinste Regeländerung;
   belegt nur mit zusammengesetzten und synthetischen Folgen.
4. DTW als Bestätigung (nicht als Zähler) neben A: D:individuell mit 3 eigenen Referenzwiederholungen erreicht
   real 1,00 und zusammengesetzt 0,62 bei ≈ 2 % Kernzeit; passt zu `referenceReps.ts` (R12.19c). Für ein Produkt
   wäre eine Rückfrage nötig (neue Fachlogik, Prüfstatus).
5. Kein neuronales Modell ins Produkt, solange es keine realen Mehrfachsätze im Kreuzheben gibt.
6. Abweichungen für R13-V: `/home/user/kydon-daten/_ergebnisse/r13-x2/abweichungen-r13v.json` (70 Einträge, nur
   reale Videos, Format `[{video, verfahren, regel, erwartet, erkannt, zeitraum}]`, `video` = id16) für
   `fehleranalyse/analyse.mjs --abweichungen`; Zeitmarken aller Folgen in `abweichungen.json`.
