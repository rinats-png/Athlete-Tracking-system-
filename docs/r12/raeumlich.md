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
| Kalibrierung (`CalibrationScreen.tsx`) | `stepPipeline`, Punkte des Standardverfahrens |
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
Kalibrierung: siehe §3.1 (folgt mit den Messläufen).
<!-- kalibrierung:ende -->

## 4. Ergebnisse je Verfahren und Ansicht

Protokoll: Teil A der Verwechslungsmatrix (alle 41 Bewegungen, je 6 Läufe
über seitlich, frontal, schräg; Keime 100–105; alle Regeln des Katalogs),
die Matrix selbst bleibt unverändert. Eigene Regel = die Regel, die die App
für die Übung wählt; jede Zählung einer fremden Regel ist eine
Verwechslung. Bildraten: je Bewegung und Bildrate drei weitere Läufe (Keime
200–202) mit 10 % Streuung der Bildabstände.

<!-- raeumlich:mittel:anfang (erzeugt von tests/motion/raeumlich.spec.ts, nicht von Hand ändern) -->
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

(folgt mit den Messläufen)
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
