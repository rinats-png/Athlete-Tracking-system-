# Räumliche Auswertung, ein Vorverarbeitungsweg, Perspektive (R12.19a)

Stand: R12.19a. Alle Zahlen hier sind **synthetisch** (Prüfstand
`tests/motion`, Stufe 3): Generator mit Körpermodell, Kamera und
Erkennungsfehlern. Es gibt **keine** realen Videoaufnahmen, **keine**
unabhängigen Referenzmessungen und **keine** Echtgerätetests zu diesem
Stand. Was davon nötig ist, steht in §7.

## 1. Ein Weg für App, Prüfmodus und Prüfstand

Jedes Bild geht durch genau eine reine Funktion in `src/domain`:

```
detectPose (lib/pose.ts: Bildpunkte mit z, Weltpunkte)
  → motionPipeline.stepPipeline   Skelettmodul (src/domain/skeleton): Qualität,
                                  Plausibilität, Seitenzuordnung, Identität;
                                  Seitentausch auch auf z; Tiefenverlässlichkeit
                                  (depthReliability.ts)
  → Punkte je Verfahren (2d | raeumlich | adaptiv)
  → motionSession.countPrepared   Zähler (repCounter) je Verfahren
```

| Einstieg | Aufruf |
|---|---|
| App, Livezähler (`CameraCounter.tsx`) | `startSession` → `stepSession` je Kamerabild → `finishSession`; Zahl, Biomechanik, Technik-Rückmeldung, Zeichnung und Bewegungsdaten (`motionRecord`) nehmen die Punkte des Hauptverfahrens |
| Prüfmodus (`DeviceCheckScreen` → derselbe `CameraCounter` mit Telemetrie) | wie die App, zusätzlich zählen alle drei Verfahren parallel; Zahlen je Verfahren in Telemetrie, JSON und CSV |
| Kalibrierung (`CalibrationScreen.tsx`) | Stehen: `stepPipeline`, Punkte des Standardverfahrens; Referenzwiederholungen (R12.19c): `startSession` → `stepSession` → `finishSession` wie im Satz |
| Prüfstand (`tests/motion/zaehler.ts`) | `vorverarbeitet` (= `stepPipeline` je Bild) → `countPrepared` → `finishSession` |
| Außerhalb der App (R13, reale Datensätze) | `prepareSequence(inputs)` + `startSession`/`countPrepared` — rein, ohne React, DOM oder Uhr |

`tests/motion/einWeg.spec.ts` belegt: gleiche Eingabe → gleiche
Wiederholungen (samt Merkmalen und Urteilen) über den Prüfstand und den
Ablauf der App, für jedes Verfahren; und der Quelltext von `CameraCounter`,
Kalibrierung und Prüfstand ruft keinen Zähler an diesem Weg vorbei auf.

Videoanalysen (Hantel, Lauf, Sprung) haben eigene Auswertungen ohne
Wiederholungszähler; sie nutzen den Weg noch nicht (§8).

## 2. Drei Verfahren

| Verfahren | Punkte für Ansicht und Zählwinkel | Status |
|---|---|---|
| `2d` | x, y, Sichtbarkeit (seitenkorrigiert vom Skelettmodul); keine Tiefe | **Standard**, Rückfall |
| `raeumlich` | wie 2D, dazu die geschätzte Tiefe z jedes Punkts | experimentell |
| `adaptiv` | z nur für Punkte, deren Tiefe gerade verlässlich ist (§3), sonst 2D | experimentell |
| Obergrenze (nur Prüfstand) | räumlich mit der **rauschfreien** Generatortiefe | theoretischer Vergleichswert, nie ein Ergebnis |

Mit Tiefe rechnet der Zähler Gelenk- und Neigungswinkel räumlich
(`repCounter.jointAngle3d`, z × Seitenverhältnis in Bildhöhen), und die
Ansicht kommt aus der Drehung der Schulter- und Hüftlinie aus der Bildebene
(`signals.frameView`, Tiefenzweig, unverändert seit R12.2b).

## 3. Tiefenrauschmodell und Tiefenverlässlichkeit

**Rauschmodell des Prüfstands** (`tests/motion/tiefe.ts`, eigener
Zufallsstrom — x, y und Sichtbarkeit jeder Aufnahme bleiben unverändert):

| Modell | z-Rauschen (× xy) | Korrelation | verdeckt | Ausreißer je Punkt/Bild | Seitentausch je s (Arme, Beine) | Maßstab je Aufnahme |
|---|---:|---:|---:|---:|---:|---|
| leicht | 2 | 0,2 s | × 1,5 | 0,2 % (0,08 Körperhöhe) | 0,02 | 0,85–1,15 |
| **mittel (Standard)** | 4 | 0,3 s | × 2,5 | 0,5 % (0,15 Körperhöhe) | 0,05 | 0,7–1,3 |
| schwer | 8 | 0,4 s | × 3 | 1 % (0,25 Körperhöhe) | 0,1 | 0,6–1,4 |

Das sind **Annahmen**, keine Messung der Erkennung. Welches Modell zur
echten Tiefe passt, zeigt erst der Prüfmodus mit Rohdaten (RawCapture v2
enthält z).

**Verlässlichkeit je Punkt und Bild** (`src/domain/depthReliability.ts`):
fehlt/verdeckt, Rauschen der Bild-zu-Bild-Änderung, Einzelsprung,
Vorzeichenkippen links/rechts (Seitentausch der Tiefe) und jede
Seitenkorrektur des Skelettmoduls, Knochenlänge im Raum gegen den
gleitenden Median (Körperproportionen, Perspektivverzerrung), Drehung der
Schulterlinie (Körperdrehung). Ein Punkt geht erst nach 0,5 s ohne Befund
an, nach 0,5 s mit Befund aus; kurze Befunde überbrückt der letzte gute
Wert.

<!-- kalibrierung:anfang -->
### 3.1 Kalibrierung (Keime 700–702, nicht die Matrixkeime; 41 Bewegungen × 3 Läufe × 3 Ansichten, Tiefenmodell mittel)

Anteil der Bilder mit «an» (Knie; die übrigen Gelenke weichen um ≤ 3 Prozentpunkte ab):
seitlich 14 %, frontal 32 %, schräg 46 %; nach Phase konzentrisch 38 %, halten 32 %,
exzentrisch 30 %, Ruhe 27 %. Befunde (Bilder × Punkte): fast nur `turn`
(frontal 85 019, schräg 78 097, seitlich 16 332) und seitlich `missing`
(kameraferne Seite verdeckt, 126 150); `swap` 14 707, `noise` 6 552,
`jump` 4 926, `bone` 6 690 zusammen.

Eine Stellgröße nach der anderen, Verfahren adaptiv, eigene Regel richtig/erkannt und fremde Zählungen:

| Parameter | seitlich | frontal | schräg | gesamt richtig/erkannt (von 576) | fremd | «an» schräg |
|---|---:|---:|---:|---:|---:|---:|
| 2D (Bezug) | 136/138 | 48/48 | 71/71 | 255/257 | 279 | – |
| `maxNoiseTrunk` 0,03 | 136/138 | 48/48 | 108/108 | 292/294 | 398 | 45 % |
| **Vorgabe** (0,06; 120°/s) | 136/138 | 48/48 | 108/108 | 292/294 | 394 | 46 % |
| `maxNoiseTrunk` 0,12 | 136/138 | 48/48 | 108/108 | 292/294 | 394 | 46 % |
| `maxTurnDegPerS` 60 | 136/138 | 48/48 | 75/75 | 259/261 | 319 | 8 % |
| `maxTurnDegPerS` 240 | 136/138 | 48/48 | 145/145 | 329/331 | 483 | 83 % |
| `maxTurnDegPerS` 1000 | 136/138 | 48/48 | 153/153 | 337/339 | 483 | 93 % |
| räumlich (alles an) | 135/136 | 49/49 | 160/162 | 344/347 | 504 | 100 % |

Befund: Die Rauschgrenze bindet nicht (0,03–0,12 gleiches Ergebnis). Die
Drehgrenze ist die eigentliche Stellgröße, weil das z-Rauschen die
Schulterlinie scheinbar drehen lässt; sie verschiebt nur, wie viel Tiefe
durchkommt — mehr Tiefe heißt schräg mehr eigene **und** mehr fremde
Zählungen, in jedem Punkt der Kurve. Eine Schwelle, die nur gewinnt, gibt
es am Prüfstand nicht. Die Vorgaben (`DEFAULT_DEPTH`) bleiben deshalb, wie
sie sind; 120°/s liegt in der Mitte der Kurve und ist **nicht** auf ein
Zielergebnis gezogen. An echter Tiefe ist die Kurve neu zu messen (§7).
<!-- kalibrierung:ende -->

## 4. Ergebnisse je Verfahren und Ansicht

Protokoll: Teil A der Verwechslungsmatrix (alle 41 Bewegungen, je 6 Läufe
über seitlich, frontal, schräg; Keime 100–105; alle Regeln des Katalogs),
die Matrix selbst bleibt unverändert. Eigene Regel = die Regel, die die App
für die Übung wählt; jede Zählung einer fremden Regel ist eine
Verwechslung. Bildraten: je Bewegung und Bildrate drei weitere Läufe (Keime
200–202) mit 10 % Streuung der Bildabstände.

<!-- raeumlich:mittel:anfang (erzeugt von tests/motion/raeumlich.spec.ts, nicht von Hand ändern) -->

Tiefenmodell «mittel», 246 Aufnahmen je Verfahren, 24 Regeln. Synthetisch (Stufe 3).

**Eigene Regel je Ansicht** (Precision = richtig/erkannt, Recall = richtig/wahr, exakt = Sätze mit genau der wahren Zahl):

| Verfahren | Ansicht | wahr | erkannt | richtig | Precision | Recall | Sätze exakt |
|---|---|---:|---:|---:|---:|---:|---:|
| 2d | seitlich | 384 | 272 | 272 | 100.0 % | 70.8 % | 34/48 |
| 2d | frontal | 384 | 93 | 93 | 100.0 % | 24.2 % | 9/48 |
| 2d | schraeg | 384 | 140 | 140 | 100.0 % | 36.5 % | 15/48 |
| 2d | gesamt | 1152 | 505 | 505 | 100.0 % | 43.8 % | 58/144 |
| raeumlich | seitlich | 384 | 276 | 271 | 98.2 % | 70.6 % | 30/48 |
| raeumlich | frontal | 384 | 93 | 93 | 100.0 % | 24.2 % | 9/48 |
| raeumlich | schraeg | 384 | 312 | 307 | 98.4 % | 79.9 % | 23/48 |
| raeumlich | gesamt | 1152 | 681 | 671 | 98.5 % | 58.2 % | 62/144 |
| adaptiv | seitlich | 384 | 272 | 272 | 100.0 % | 70.8 % | 34/48 |
| adaptiv | frontal | 384 | 93 | 93 | 100.0 % | 24.2 % | 9/48 |
| adaptiv | schraeg | 384 | 225 | 225 | 100.0 % | 58.6 % | 15/48 |
| adaptiv | gesamt | 1152 | 590 | 590 | 100.0 % | 51.2 % | 58/144 |
| obergrenze | seitlich | 384 | 272 | 272 | 100.0 % | 70.8 % | 34/48 |
| obergrenze | frontal | 384 | 95 | 95 | 100.0 % | 24.7 % | 11/48 |
| obergrenze | schraeg | 384 | 335 | 333 | 99.4 % | 86.7 % | 38/48 |
| obergrenze | gesamt | 1152 | 702 | 700 | 99.7 % | 60.8 % | 83/144 |

**Fremde Regeln** (jede Zählung ist eine Verwechslung):

| Verfahren | Ansicht | Zählungen | Zellen mit Zählung |
|---|---|---:|---:|
| 2d | seitlich | 431 | 50 |
| 2d | frontal | 47 | 7 |
| 2d | schraeg | 63 | 9 |
| 2d | gesamt | 541 | 58 |
| raeumlich | seitlich | 431 | 60 |
| raeumlich | frontal | 56 | 8 |
| raeumlich | schraeg | 570 | 87 |
| raeumlich | gesamt | 1057 | 103 |
| adaptiv | seitlich | 408 | 50 |
| adaptiv | frontal | 42 | 7 |
| adaptiv | schraeg | 313 | 62 |
| adaptiv | gesamt | 763 | 84 |
| obergrenze | seitlich | 398 | 47 |
| obergrenze | frontal | 44 | 5 |
| obergrenze | schraeg | 591 | 69 |
| obergrenze | gesamt | 1033 | 76 |

**Bildraten** (eigene Regel, je Ansicht ein Lauf):

| Verfahren | 10 B/s P / R | 15 B/s P / R | 24 B/s P / R | 30 B/s P / R | 60 B/s P / R |
|---|---:|---:|---:|---:|---:|
| 2d | 100.0 % / 43.2 % | 100.0 % / 43.8 % | 100.0 % / 43.8 % | 99.6 % / 44.1 % | 100.0 % / 45.0 % |
| raeumlich | 100.0 % / 60.1 % | 99.7 % / 59.4 % | 99.7 % / 59.2 % | 98.6 % / 59.5 % | 98.8 % / 58.7 % |
| adaptiv | 100.0 % / 56.4 % | 100.0 % / 58.2 % | 100.0 % / 55.4 % | 99.3 % / 51.4 % | 100.0 % / 47.0 % |
| obergrenze | 100.0 % / 61.3 % | 100.0 % / 60.9 % | 99.4 % / 60.4 % | 99.7 % / 61.1 % | 100.0 % / 61.3 % |

<!-- raeumlich:mittel:ende -->

## 5. Perspektive

### 5.1 Ansicht aus mehreren Segmenten

Ohne Tiefe nannte die Schulterbreite allein eine 45°-Aufnahme meist «von
vorn» (Befund R12.18). Neu (`signals.segmentTurnDeg`): Drehung ≈
atan((Fuß/0,50) / ((Schulter/0,94 + Hüfte/0,42) / 2)), jede Länge in
Rumpflängen; die Querachse verkürzt sich mit dem Kosinus, der Fuß wächst mit
dem Sinus. Bis 38° von vorn, ab 62° seitlich, dazwischen schräg.

Messung (Kalibrierkeime 700–703, getrennt von den Matrixkeimen; 34 Übungen ×
4 Körperbauten; jedes dritte Bild; nur Bilder mit allen vier Rumpfpunkten
sichtbar):

| Drehung | Drehwinkel 5./25./50./75./95. Perzentil (Stand) | gebeugt/liegend: Segmente | gebeugt/liegend: nur Schulterbreite |
|---|---|---|---|
| 0° | 14 / 19 / 22 / 25 / 38,5° | 100 % von vorn | 100 % von vorn |
| 20° | 23 / 27 / 30 / 34 / 43° | 57 % von vorn, 43 % schräg | 100 % von vorn |
| 45° | 42 / 46 / 49 / 52 / 57° | 99,1 % schräg | **100 % von vorn** |
| 60° | 54 / 58 / 61 / 63 / 66° | – | – |
| 70° | 61 / 65 / 67,5 / 70 / 73° | 99,7 % seitlich | 54 % schräg, 35 % seitlich, 11 % von vorn |

Im Stand: 0° zu 94 % von vorn, 45° zu 99,5 % schräg, 70° zu 94 %
seitlich (Schulterbreite allein: 45° zu 99,9 % von vorn). Ein erster Entwurf
nahm die Füße nur im Stand; gebeugt blieb dann die Schulterbreite und
machte jede schräge Kniebeuge zum Ansichtskonflikt. Die Messung oben zeigt,
dass die Füße auch gebeugt und liegend trennen — der Stand ist keine
Bedingung mehr. Bildgeometrie am Generator, an realen Aufnahmen nicht
geprüft.

Ein Fuß zählt nur, wenn Ferse und Fußspitze näher am Knöchel als an der
Hüfte derselben Seite liegen. Anlass: einfache Prüfgeneratoren (und eine
Erkennung, die unsichere Punkte irgendwo ablegt) setzen Ferse und Spitze auf
denselben Ort; ein Fuß der Länge 0 hieße «von vorn» und sperrte jede
seitliche Übung. Messung (Keime 700–703, alle Übungen und Körperbauten):
erfüllt bei 45° und 90° in 100 % der Bilder, von vorn 99,8 % (Ferse) bzw.
99,2 % (Spitze); die übrigen fallen auf die Schulterbreite zurück, die von
vorn ohnehin «von vorn» liest. Ein Abstandsmaß in Rumpflängen taugt dafür
nicht: von vorn liegen gebeugt/liegend 1 % der Fersen über 5 Rumpflängen vom
Knöchel (die Rumpflänge im Bild schrumpft).

### 5.2 Vier Stufen

| Stufe | Wann | Folge |
|---|---|---|
| `zuverlaessig` | Ansicht wie verlangt (oder Regel ohne feste Ansicht) | Zählung und alle Merkmale |
| `eingeschraenkteZusatzwerte` | schräg statt seitlich/von vorn, **und** der Zählwinkel kommt räumlich (Tiefe) | **gezählt**, wenn die Pflichtmerkmale des Bewegungsmodells erfüllt sind; Positionsmerkmale (Fenster Wiederholung und davor) und Biomechanik-Merkmale entfallen (null bzw. «nicht verfügbar», Grund `view`); in den Bewegungsdaten je Wiederholung `q.ps` |
| `eingeschraenktBeobachtbar` | überwiegend die gegenteilige Ansicht; oder schräg ohne räumlichen Zählwinkel bei einem Modell ohne Schrägfreigabe | nicht bewertbar (Grund `view` bzw. `oblique`), nicht gezählt |
| `nichtBewertbar` | verdeckt, unsichere Erkennung, zu wenige Bilder, Ansicht unklar | nicht bewertbar |

Bis R12.19 sperrte «schräg» bei Modellen ohne Schrägfreigabe jede
Wiederholung (15 Regeln zählten schräg 0, darunter die Kniebeuge).

**Warum schräg nur mit Tiefe zählt** (`repCounter.obliqueGuard`): Ein erster
Lauf gab schräg jede Wiederholung frei, deren Pflichtmerkmale erfüllt waren
(2D, ohne Tiefe). Eigene Zählungen schräg stiegen von 93 auf 189, fremde
Zählungen schräg aber von 80 auf 362 (7 → 38 Regel-Bewegungs-Zellen) —
der projizierte 2D-Winkel schräg unterscheidet ähnliche Bewegungen nicht
genug. Deshalb zählt ein schräger Zyklus eines Modells ohne Schrägfreigabe
nur, wenn in mindestens 60 % seiner Bilder (`VIEW_CONFLICT_SHARE`, dieselbe
Mehrheitsschwelle wie beim Ansichtskonflikt) der Zählwinkel räumlich
gerechnet wurde. Im 2D-Standard bleibt die Sperre aus R12.3 damit bestehen;
die Freigabe wirkt in `raeumlich`/`adaptiv`. Ob das genügt, zeigt §4. Die
Freigabe einzelner Modelle für schräg (`oblique.assessable`) gehört zu den
Regelinhalten (R12.19b).

### 5.3 Livebetrieb

`src/domain/perspective.ts`: Stufe der gehaltenen Ansicht je Bild;
Ansichtswechsel im Satz (neue Ansicht gilt nach 0,5 s, dieselbe Haltezeit
wie der Seitenwechsel des Zählers); häufigste Stufe des Satzes. In der
Aufstellhilfe:

- Ansicht schräg: Haken grün (es wird gezählt), Hinweis, dass Zusatzwerte
  entfallen und wie man sich für alle Werte dreht.
- Falsche Ansicht: «Dreh dich seitlich zur Kamera» / «mit dem Gesicht zur
  Kamera» (bestehende Texte).
- Nötige Punkte außerhalb des Bildes: Richtung — am linken/rechten Rand
  abgeschnitten: Handy zu diesem Rand rücken oder selbst zur Bildmitte
  (Rand, wie der Nutzer ihn auf dem Schirm sieht, also gespiegelt bei der
  Frontkamera); oben/unten abgeschnitten: Handy höher/tiefer oder einen
  Schritt zurück; beides: zu nah. Ohne Meterangabe — die Entfernung ließe
  sich nur mit Annahmen über die Körpergröße schätzen.

Im Prüfmodus stehen Ansichtswechsel und häufigste Stufe in Telemetrie, JSON
(`telemetry.evaluation`) und CSV (`view_changes`, `perspective_stage`).

<!-- entscheidung:anfang -->
## 6. Entscheidung Standardverfahren

**2D bleibt Standard.** `adaptiv` und `raeumlich` sind im Prüfmodus wählbar
und als «experimentell» gekennzeichnet; der Prüfmodus zählt immer alle drei
mit (Anzeige, JSON, CSV).

Vorher/nachher, 2D (gleiche Matrix, Keime 100–105, Tiefenmodell ohne
Einfluss auf 2D). «Vorher» = kydon-redesign 6c985ef (mit R12.19b–i, ohne
R12.19a) über denselben Prüfstand:

| Ansicht | vorher richtig/erkannt | P / R | nachher richtig/erkannt | P / R | fremd vorher → nachher |
|---|---:|---|---:|---|---:|
| seitlich | 272/272 | 100 % / 70,8 % | 272/272 | 100 % / 70,8 % | 431 → 431 |
| frontal | 109/109 | 100 % / 28,4 % | 93/93 | 100 % / 24,2 % | 59 → 47 |
| schräg | 93/95 | 97,9 % / 24,2 % | 140/140 | 100 % / 36,5 % | 65 → 63 |
| gesamt | 474/476 | 99,6 % / 41,1 % | 505/505 | 100 % / 43,8 % | 555 → 541 |

Gewinne je Übung (alle Ansichten): Kreuzheben rumänisch, Bankdrücken,
Kettlebell-Schwung, Crunch (je 16 → 32); Verluste: Latzug 32 → 15 und
Umsetzen und Stoßen 32 → 16, beide frontal (Ursache nicht einzeln
untersucht; naheliegend ist die Segmentansicht, die frontal anders liest
als die Schulterbreite allein — offen, §8). Neue fremde Zellen: Crunch auf
Hüftheben/Glute Bridge schräg (+14 je).

Tiefe nach Rauschmodell (gesamt, eigene Regel richtig/erkannt, Recall, fremde Zählungen):

| Modell | 2D | räumlich | adaptiv |
|---|---|---|---|
| leicht | 505/505, 43,8 %, 541 | 695/700, 60,3 %, 1053 | 665/665, 57,7 %, 952 |
| **mittel** | 505/505, 43,8 %, 541 | 671/681, 58,2 %, 1057 | 590/590, 51,2 %, 763 |
| schwer | 505/505, 43,8 %, 541 | 596/609, 51,7 %, 1075 | 525/527, 45,6 %, 598 |
| Obergrenze (rauschfrei) | – | 700/702, 60,8 %, 1033 | – |

Begründung:

- Adaptiv hält die Precision der eigenen Regel (100 % bei mittel) und hebt
  den Recall (43,8 → 51,2 %), fast nur schräg (36,5 → 58,6 %).
- Aber dieselbe Tiefe lässt schräg auch fremde Regeln zählen: 63 → 313
  Verwechslungen schräg, 541 → 763 gesamt (+41 %), 58 → 84 Zellen. Eine
  Zählung einer fremden Regel ist im Gebrauch eine falsche Wiederholung;
  die Verwechslungsmatrix soll besser werden (R12.19 §3), nicht schlechter.
- Die Kalibrierung (§3.1) findet keine Schwelle, die nur gewinnt; bei
  schwerem Rauschen schrumpft der Gewinn auf +1,8 Punkte Recall.
- Räumlich senkt die Precision (98,5 %) und verdoppelt die Verwechslungen.
- Alle Zahlen sind synthetisch mit **angenommenem** Tiefenrauschen.

Umschalten auf adaptiv erst, wenn (a) die Tiefe der echten Erkennung aus
Prüfmodus-Rohdaten gemessen ist und (b) die Schrägfreigabe so begrenzt ist,
dass die fremden Zählungen nicht steigen (Regelinhalte, R12.19b).

Bildraten (§4): 2D ist über 10–60 B/s stabil (Recall 43,2–45,0 %);
adaptiv schwankt zwischen 47,0 % (60 B/s) und 58,2 % (15 B/s), Ursache
nicht untersucht (Vermutung: das Rauschfenster zählt Bilder, nicht
Sekunden) — ein weiterer Grund, adaptiv nicht zum Standard zu machen.
<!-- entscheidung:ende -->

## 7. Noch nötige reale Validierung

- Echte Tiefe der Erkennung: Rauschen, Ausreißer, Seitentausch und
  Maßstab aus Prüfmodus-Rohdaten (RawCapture v2) bestimmen und das
  Rauschmodell daran anpassen; erst dann sind räumlich/adaptiv mehr als
  experimentell.
- Ansicht aus Segmenten an realen Aufnahmen (Schuhe, weite Kleidung,
  Boden, Kamerahöhe).
- Zählen schräg an realen Sätzen mit unabhängiger Referenz (Videozählung).
- Richtungshinweise der Aufstellhilfe mit Nutzern (Front- und Rückkamera).

## 8. Offen

- Videoanalysen (Hantel, Lauf, Sprung) nutzen den Vorverarbeitungsweg
  noch nicht; `prepareSequence` ist dafür vorbereitet.
- Biomechanik (R12.19i, biomechanik.md §8.4): Rauschschätzung über mehrere
  Wiederholungen als Eingabe des Sammlers — nicht umgesetzt; der Sammler
  bekommt jetzt die vorverarbeiteten Punkte, die Nachmessung der
  Biomechanik-Prüffälle lief grün (biomechRelease), ein Schätzer über
  Wiederholungen braucht eine eigene Messung.
- Schrägfreigabe einzelner Modelle (`oblique.assessable`) und die neuen
  Verwechslungen schräg mit Tiefe: Regelinhalte (R12.19b).
- Frontal-Verluste Latzug und Umsetzen und Stoßen in 2D (§6) untersuchen.
- ~~`CALIBRATION_ALGO` nicht erhöht~~ — erledigt in R12.19f: `kydon-biomech-cal-2`,
  ältere Kalibrierungen gelten als veraltet (`integration.md` §3.4).
