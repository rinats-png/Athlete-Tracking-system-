# Übungsspezifische Bewegungsmodelle der Kamerazählung (R12.2)

Stand: R12.2, ergänzt in R12.2b (Befunde der Negativprüfung R12.3, §6.1). Alle Modelle haben die
**Entwicklungsstufe 3 (synthetisch geprüft)**: geprüft an räumlichen Strichfiguren, an den Bestandsabläufen aus R11
und am unabhängigen Generator des Prüfstands R12.3 (`tests/motion/`). Mit echten Menschen oder gegen Referenzmessungen
ist keines geprüft. Eine simulierte Bewegung, die richtig zählt, ist nicht real validiert.

Code: `src/domain/motionModels/` (rein, ohne React, Kamera oder Uhr), Anbindung im Zähler
`src/domain/repCounter.ts`, Regelkatalog `src/data/cameraExercises.ts`. Prüffälle: `tests/motionModels.spec.ts`
(mit der Strichfigur `tests/motionModelsSynth.ts`) und `tests/cameraCounter.spec.ts`.

## 1 Anlass

Die externe Prüfung von R11 hat zwei Ergebnisse gebracht. Die 420 synthetischen Durchläufe (7 Bildraten × 3 Tempi
× 20 Regeln) zählen richtig. Es gibt aber reproduzierbare Fehlzählungen: Bei «Kabelrudern», «Butterfly»,
«Umsetzen und Stoßen», «Kettlebell Clean & Press» und «Medizinball-Brustwurf» ergaben fünf Bizepscurls fünf
Wiederholungen.

**Ursache:** `cameraRuleFor` (`src/domain/repCounter.ts`, Stand 63eb60a Zeile 688–689) ordnete jeder
Bibliotheksübung ohne eigene Regel ein Kraftmuster der Übungsdatenbank zu. Dazu gab es eine generische Regel über
**einen** Winkel (`patternRule`). «Ziehen» und «Drücken» zählten damit jede Ellbogenbeugung, gleich, was der Körper
sonst tat.

**Beleg:**
- **Alter Stand 63eb60a, rot:** Ein vorab geschriebener Prüffall scheiterte 10 von 10 Mal (5 Übungen, je seitlich und
  von vorn). Jede Kombination zählte 5, über `pattern_pull` oder `pattern_push`.
- **Neuer Stand, grün:** derselbe Prüffall, 10 von 10 bestanden, 0 gezählt.
- **Dauerhafter Prüffall:** Er steht heute in größerer Form in `tests/motionModels.spec.ts`, Abschnitt
  «Fehlzählungen der externen Prüfung»: 3 Curl-Varianten × 4 Kameras × 3 Körper × 2 Bildraten = 72 Durchläufe je
  Übung, alle mit 0 Wiederholungen.

## 2 Das Modellsystem

### 2.1 Ablauf

```
Kamerabild → Körperpunkte → Zählwinkel (wie bisher, geglättet, Hysterese oben/unten/zurück)
                          → Signale des Bilds (signals.ts)     ─┐
                                                                 ├→ Sammlung je Zyklus (evaluate.ts)
Zählung (Rückweg zu 80 %) ───────────────────────────────────────┘     → Urteil: zählt / passt nicht / nicht bewertbar
```

Der bestehende Zähler bleibt unverändert: Er bestimmt, **wann** ein Zyklus vollständig ist (`stepReps`,
Hysterese, Rückweg zu 80 %). Neu entscheidet das Bewegungsmodell der gewählten Regel, **ob** dieser Zyklus zur
Übung passt. Nur dann zählt er. Sonst landet er mit Grund in `skipped`.

Das Modell gilt nur, wenn der Zähler Körperpunkte bekommt (`ctx`). Aufrufe nur mit Winkeln bleiben unverändert, etwa
die Simulation des Geschwindigkeitsverlusts (`cameraVelocityLoss`) oder ältere Prüffälle.

**Änderungen am Zähler in R12.2b** (alle aus Befunden des Prüfstands R12.3, jeweils mit Prüffall):
- **Seite für den Satz** statt je Bild (§2.8).
- **Zyklus ohne Mindestumfang:** Kehrt der Winkel über die Ausgangsstellung hinaus zurück, ohne dass der Weg den
  Mindestumfang erreicht hat, war es kein Zyklus. Die Ausgangsstellung liegt dann höher. Bis dahin blieb ein solcher
  Zyklus offen und behielt die alte, zu tiefe Ausgangsstellung. Beim Schulterdrücken mit hoher Kamera startete ein
  Ausreißer auf dem Weg in die Ablage einen Zyklus, und danach zählte keine Wiederholung mehr (0 von 8).
- **Merkmal nach der Zählung** (§2.6) und **Standhöhe aus dem Median** (§2.7).

### 2.2 Signale je Bild (`signals.ts`)

Aus den 33 Körperpunkten der Pose-Erkennung werden je Bild wenige Werte berechnet, die nicht von der Körpergröße
abhängen. **Maßstab ist die Rumpflänge im Bild** (Schultermitte–Hüftmitte). Sie ist im Stehen, Sitzen und Liegen
dieselbe Strecke am Körper. Alle Werte sind Bildverhältnisse, keine Körpermaße, und sie hängen von der Perspektive ab.

| Signal | Bedeutung |
|---|---|
| `knee`, `hip`, `elbow` | Gelenkwinkel im Bild (180 = gestreckt) |
| `shoulder` | Oberarm gegen Rumpf (0 = am Rumpf) |
| `trunk` | Rumpfneigung gegen die Waagerechte (90 = aufrecht, 0 = liegend, < 0 Kopf tiefer) |
| `wristHeight` / `wristHeightMax` | Hand über (+) oder unter (−) der Schulter, in Rumpflängen; `Max` = die höhere Hand (einarmig) |
| `wristHeightMin` | die tiefere Hand über ihrer Schulter, in Rumpflängen; nur wenn beide Hände erkannt sind (R12.2b) |
| `upperArmLength` | Schulter–Ellbogen der zählenden Seite im Bild, in Rumpflängen. Kurz, wenn der Oberarm zur Kamera zeigt (R12.2b) |
| `wristOverNose`, `wristOverKnee` | Hand über Nase bzw. Knie, in Rumpflängen |
| `kneeHipRatio` | Kniebeugung geteilt durch Hüftbeugung. Fehlt, solange die Hüfte kaum gebeugt ist (unter 15°) |
| `shoulderOverAnkle` | Schultermitte über der Knöchelmitte, in Rumpflängen |
| `wristSpread`, `ankleSpread` | Abstand der Hände bzw. Füße geteilt durch Schulter- bzw. Hüftbreite. Nur von vorn messbar |
| `hipLevel`, `shoulderLevel`, `lowFootLevel` | Höhe im Bild. Nur als Weg gegenüber der Ausgangsstellung auswertbar |

Punkte mit einer Sichtbarkeit unter 0,5 gelten als nicht erkannt, wie im Zähler.

**Ansicht je Bild (`frameView`, R12.2b):** seitlich, von vorn, schräg oder unklar.
- **Mit Tiefe** (`z` an beiden Schultern und Hüften): Drehwinkel der Schulter- und Hüftlinie gegen die Bildebene,
  atan2(Σ|Δz|, Σ|Δx|). Bis 25° von vorn, ab 65° seitlich, dazwischen schräg.
- **Ohne Tiefe:** Schulterbreite gegen Rumpflänge. Bis 0,3 seitlich (wie die Aufstellhilfe, `VIEW_SIDE_MAX`), ab 0,5
  von vorn, dazwischen schräg. Das Verhältnis allein trennt 45° nicht sicher von frontal: frontal liegt es bei
  0,73–1,06, bei 45° bei 0,52–0,75 (Strichfigur und Generator R12.3). Ohne Tiefe gilt 45° deshalb oft als «von vorn».
- **Ferne Seite verdeckt:** Schulter und Hüfte einer Seite erkannt, die der anderen beide nicht, Verhältnis bis 0,3 →
  seitlich (bis R12.2 «unklar»).

Die App gibt die Tiefe heute nicht weiter (`src/lib/pose.ts` übernimmt nur x, y und Sichtbarkeit). Bis dahin gilt dort
die Einordnung ohne Tiefe (§9).

### 2.3 Sammlung je Zyklus (`evaluate.ts`)

Je Zyklus werden gesammelt:
- **Ausgangsstellung:** das letzte Bild nahe dem Start, mit seiner Rumpflänge als Maßstab für Wege.
- **Bild der Zählung:** die Signale des Bilds, in dem der Rückweg die Zählschwelle erreicht (`take: 'end'`).
- **Umkehrpunkt:** das Bild mit Körperpunkten, dessen Zählwert am weitesten in Bewegungsrichtung liegt. Fällt der
  Umkehrpunkt selbst in eine Erkennungslücke, gilt das nächstgelegene erkannte Bild.
- **Kleinster und größter Wert je Signal:** ab 8 Bildern ohne das einzelne extremste Bild. Ein einzelner Ausreißer
  der Erkennung soll ein Merkmal weder erfüllen noch verletzen. Dieselben Werte auch nur bis zum Umkehrpunkt
  (`preTurnMax`).
- **Weitere Angaben:** Anzahl der Bilder, mittlere Sichtbarkeit der benötigten Punkte, Zählung der Ansichten
  (seitlich, von vorn, schräg, unklar).
- **Phasen** in Reihenfolge und mit Haltezeit (§2.5).

### 2.4 Merkmale (`types.ts`, `MotionRequirement`)

Ein Merkmal ist eine Bedingung an ein Signal: `signal`, `take`, `op` (`atLeast`/`atMost`), `value`.

`take` legt fest, welcher Wert des Zyklus geprüft wird:

| `take` | Wert |
|---|---|
| `start` | in der Ausgangsstellung |
| `turn` | im Umkehrpunkt |
| `min` / `max` | robuster kleinster bzw. größter Wert |
| `span` | Spannweite (max − min) |
| `rise` | Anstieg gegenüber der Ausgangsstellung |
| `drop` | Abfall gegenüber der Ausgangsstellung |
| `end` | im Bild der Zählung (R12.2b) |
| `preTurnMax` | robuster größter Wert vom Start bis zum Umkehrpunkt (R12.2b) |
| `dropPerKnee` | Abfall eines Lagesignals geteilt durch (1 − cos(Kniebeugung/2)), Kniebeugung = Kniewinkel am Start (dort nicht messbar: größter im Zyklus) − im Umkehrpunkt, mindestens 20° (R12.2b) |
| `afterMax` | größter Wert **nach** der Zählung, im Fenster von 1 s (R12.2b, §2.6) |

Wege von Höhen werden in Rumpflängen der Ausgangsstellung gemessen.

Jedes Merkmal trägt `basis` und `why`:
- **`basis: 'parameter'`:** ein Erkennungsparameter. Er liegt zwischen den Werten der Übung und denen der Bewegung,
  mit der sie verwechselt würde. Die Begründung nennt beide Seiten.
- **`basis: 'definition'`:** Teil einer Merkmalsdefinition, z. B. «Hände über dem Kopf» = Handmitte über der Nase.

**Es gibt keine Idealwinkel, keine Normen und keine Technikurteile.** Die Zahlen in den Begründungen stammen aus der
Strichfigur der Prüffälle, nicht aus Messungen an Menschen. Wo eine Schwelle eine Annahme ist, steht das dabei
(z. B. Haltezeit der Ablage: «Erkennungsparameter, nicht vermessen»).

### 2.5 Phasenfolge

Mehrteilige Übungen haben eine Phasenfolge, z. B. `pull` → `rack` → `overhead`. Eine Phase gilt erst, wenn die
vorige erreicht ist und ihre Bedingungen ununterbrochen mindestens `holdS` Sekunden erfüllt sind. So lässt sich das
Umsetzen (Halt in der Ablage) vom Reißen (die Hantel durchquert die Ablage in einem Zug) unterscheiden.

### 2.6 Urteil

Prüfreihenfolge in `assessCycle`, die erste zutreffende Stufe entscheidet:

1. **Zu wenige Bilder** mit Körperpunkten (weniger als 4) → *nicht bewertbar* (`fewFrames`).
2. **Ansicht:** Mindestens 60 % der seitlich oder von vorn eingeordneten Bilder zeigen die gegenteilige Ansicht →
   *nicht bewertbar* (`view`). Trägt das Modell schräge Aufstellung nicht (`oblique.assessable: false`, §4.1) und
   machen schräge und gegenteilige Bilder zusammen mindestens 60 % aller eingeordneten aus → *nicht bewertbar*
   (`oblique`, Hinweis «Kamera steht schräg – genau seitlich bzw. von vorn aufstellen»). «Unklar» sperrt nicht.
3. **Erkennung unsicher:** mittlere Sichtbarkeit der benötigten Punkte unter 0,6 → *nicht bewertbar* (`lowVisibility`).
4. **Merkmal gemessen und nicht erfüllt** → *passt nicht*. Grund ist das erste nicht erfüllte Merkmal.
5. **Merkmal nicht messbar** → *nicht bewertbar* (`occluded`).
6. **Phasenfolge unvollständig** → *passt nicht* (`sequence`). War das Signal einer fehlenden Phase nie messbar, ist
   der Zyklus stattdessen *verdeckt*.
7. Sonst: **zählt**.

**Merkmale nach der Zählung (`afterMax`, R12.2b):** Manche Merkmale zeigen sich erst nach dem Rückweg, etwa die
Glocke vorn auf Brusthöhe beim Kettlebell-Swing. Ein Zyklus, der sonst zählt, wartet dann (`awaiting`): Er zählt,
sobald das Merkmal erfüllt ist. Er wird abgelehnt, wenn das Fenster von 1 s endet, der nächste Zyklus beginnt oder
der Satz endet. War das Signal nie messbar, ist er *verdeckt*. In der Oberfläche erscheint eine solche Wiederholung
bis zu 1 s später.

Die Oberfläche (`CameraCounter`, Zeile `camera-skipped`) zeigt die Zahl der nicht gezählten Zyklen und den letzten
Grund. Die Texte stehen im Namensraum `motionModel` in allen 8 Sprachen (`src/i18n/<l>.extra.json`).

### 2.7 Landung bei Sprüngen (`MotionModel.landing`)

Je Strecksprung beugt das Knie zweimal: beim Ausholen und beim Abfangen. Bis R12.2 zählte beides, also zwei
Wiederholungen je Sprung. Jetzt wird ein Zyklus, der einer Flugphase folgt, zunächst zurückgehalten (`pending`). Er
zählt nur, wenn wieder eine Flugphase folgt, denn dann war er das Ausholen des nächsten Sprungs. Sonst wird er mit
dem Grund `landing` übersprungen; spätestens bei `finishCounter` (`settleReps`). Der Bestandsprüffall «Kniebeuge
ohne Absprung zählt» bleibt erfüllt: Ohne Flugphase greift die Regel nicht.

**Standhöhe (R12.2b):** Die Flugphase misst die Fußhöhe gegen den Stand. Bis R12.2 setzte ein einzelnes Bild mit zu
tief erkanntem Knöchel den Stand zu tief, danach galt jedes Stehen als Flug (Prüfstand R12.3: 27 Zählungen für 16
Sprünge). Jetzt ist der Stand der Median der letzten drei Bilder (`RISE_MEDIAN_N`), ebenso die Höhe, gegen die der
Flug gemessen wird.

### 2.8 Neue Zählkanäle (`cameraExercises.ts`)

Neben Gelenkwinkeln kann eine Regel jetzt zählen über:
- **`height`:** 100 × (Bezugspunkt − Punkt) / Rumpflänge, z. B. die Hand über der Schulter. Wahlweise die sichtbare
  oder die höhere Seite (`higher`, einarmige Übungen).
- **`spread`:** 100 × Abstand zweier Punkte / Abstand der Bezugspunkte, z. B. Handabstand geteilt durch
  Schulterbreite. In der Seitenansicht liefert der Kanal keinen Wert: Schulterbreite/Rumpf unter 0,3 würde sonst
  Rauschen vervielfachen.

**Seite für den Satz (R12.2b):** Bei Winkelkanälen mit zwei Seiten wählte der Zähler bis R12.2 je Bild die besser
sichtbare Seite. Bei gleich guter Sichtbarkeit sprang er mit dem Rauschen zwischen linkem und rechtem Bein bzw. Arm.
Jetzt bleibt die Seite gebunden (`boundAngle`). Er wechselt nur, wenn die andere Seite mindestens 0,5 s lang um
mindestens 0,2 besser sichtbar ist, oder wenn die gebundene Seite so lange nicht messbar ist. Ist die gebundene Seite
in einem einzelnen Bild nicht messbar, gilt für dieses Bild die andere, ohne dass die Bindung wechselt. Sonst
entstünden Lücken, etwa wenn die Hand über dem Kopf kurz das Bild verlässt. Kanäle mit `higher` und
`spread` sind ausgenommen, sie wählen ihre Punkte selbst. `src/domain/skeleton/sides.ts` (R12.4) hat keine solche
Bindung, deshalb steht sie im Zähler.

Beide Kanäle haben die Einheit Prozent. Die Oberfläche zeigt den Bewegungsumfang in Grad nur bei Winkelkanälen
(`isDegreeMeasure`).

### 2.9 Daten je Wiederholung (für R12.9)

`Rep` trägt zusätzlich:
- Zeiten `startT`, `turnT`, `endT`.
- Phasen: `eccentric`/`concentric` bzw. `out`/`back`, mit Zeiten.
- `assessment`: Urteil, Werte aller Merkmale mit Schwelle und Ergebnis, erreichte Phasen, Messqualität (Bilder,
  Sichtbarkeit, Ansicht, Anteil) und Erfüllungsgrad.

Nicht gezählte Zyklen stehen mit denselben Angaben in `skipped`. `counterSummary(state)` fasst einen Satz zusammen:
- Regel, Einheit, Stufe und Eignung des Modells.
- Wiederholungen und nicht gezählte Zyklen.
- Zählung der Gründe.
- Bildrate und Rauschen.

**Keine Bilder und keine Bild-für-Bild-Punkte.** Der Prüffall verlangt, dass kein Feld `landmarks` vorkommt und das
JSON eines Satzes mit 5 Wiederholungen unter 12 000 Zeichen bleibt. `schema.ts` ist unverändert: Die Speicherung
übernimmt R12.9.

### 2.10 Eine Übung ergänzen

1. In `cameraExercises.ts` eine Regel anlegen: Ansicht, Zählkanal, Richtung, Mindestumfang, Bibliotheks-Ids.
2. In `motionModels/models.ts` das Modell eintragen. Es braucht Merkmale, die die Übung von ihren
   Verwechslungspartnern trennen, je mit `basis` und `why`. Dazu kommen Phasen (falls mehrteilig), Eignung, `stage`
   (ohne echte Aufnahmen höchstens 3) und `limits`.
3. In `tests/motionModelsSynth.ts` die Bewegung der Strichfigur anlegen. Dann in `tests/motionModels.spec.ts` die
   Verwechslungspaare ergänzen, und zwar beide Richtungen.
4. Neue Merkmals-Ids bekommen einen Text unter `motionModel.req` in allen 8 Sprachen.

## 3 Allgemeine Schwellen

| Größe | Wert | Art | Begründung |
|---|---|---|---|
| Sichtbarkeit eines Punkts | 0,5 | Erkennungsparameter (Bestand) | wie im Zähler (`MIN_VISIBILITY`) |
| `MIN_CYCLE_FRAMES` | 4 | Verarbeitungsgrenze | Mit weniger Bildern liegen Start, Umkehr und Rückweg auf je 1–2 Bildern, und Merkmale wären Zufall der Abtastung. Bei 12 Bildern/s und 0,3 s je Weg sind es 5. |
| `MIN_MEAN_VISIBILITY` | 0,6 | Erkennungsparameter, nicht vermessen | Die Punkte liegen überwiegend nur knapp über der Erkennungsgrenze. |
| `VIEW_CONFLICT_SHARE` | 0,6 | Verarbeitungsgrenze | deutliche Mehrheit der Gegenansicht (bzw. schräg + Gegenansicht, §2.6) |
| `VIEW_DEPTH_FRONT_MAX_DEG` / `VIEW_DEPTH_SIDE_MIN_DEG` | 25° / 65° | Erkennungsparameter | Die Prüfung streut ±15° um die verlangte Ansicht, dazu 10° für das Rauschen der geschätzten Tiefe; 45° liegt 20° von beiden Grenzen. |
| `FRONT_MIN` | 0,5 | Erkennungsparameter | Schulterbreite/Rumpf ohne Tiefe; frontal 0,73–1,06, seitlich bis 0,3 |
| `AFTER_WINDOW_S` | 1 s | Erkennungsparameter, nicht vermessen | Swing: Die Glocke schwebt nach dem Strecken der Hüfte in weniger als 0,5 s bis Brusthöhe. 1 s lässt langsame Schwünge und eine durch die Glättung verspätete Zählung zu. |
| `DROP_PER_KNEE_MIN_DEG` | 20° | Verarbeitungsgrenze | Unter 20° Kniebeugung ist 1 − cos(Beugung/2) kleiner als 0,015, das Verhältnis wäre Rauschen |
| `RISE_MEDIAN_N` | 3 Bilder | Verarbeitungsgrenze | kleinster Median, der ein einzelnes Ausreißerbild verwirft |
| `SIDE_SWITCH_VIS` / `SIDE_SWITCH_S` | 0,2 / 0,5 s | Erkennungsparameter, nicht vermessen | Seitenwechsel nur bei deutlich und anhaltend besserer Sichtbarkeit |
| Robust ab | 8 Bilder | Verarbeitungsgrenze | Ein einzelnes extremstes Bild wird ignoriert. |
| `VIEW_SIDE_MAX` | 0,3 | Bestand (Aufstellhilfe) | Schulterbreite/Rumpf, unter der die Ansicht seitlich ist |
| Ablage `RACK_LOW`/`RACK_HIGH` | −0,4 / +0,5 Rumpflängen | Erkennungsparameter | Hand etwa auf Schulter- bis Schlüsselbeinhöhe. Von vorn erscheint sie je nach Kamerahöhe etwas höher (synthetisch +0,3 bis +0,4). Über Kopf liegt sie über +0,9. |
| Haltezeit Ablage | 0,5 s (Langhantel), 0,3 s (Kettlebell) | Erkennungsparameter, nicht vermessen | Aufstehen mit der Hantel bzw. Ablage vor dem Drücken. Beim Reißen gibt es keinen Halt. |

## 4 Modelle je Regel

«Ansicht» ist die verlangte Kameraansicht, «Zählkanal» das Signal des Zählers. Alle Modelle haben Stufe 3. Die
Begründung jeder Schwelle steht im Code (`why`).

| Regel | Ansicht | Zählkanal | Pflichtmerkmale (Wert im Zyklus) | Eignung |
|---|---|---|---|---|
| `back_squat` Kniebeuge | seitlich | Knie | Knie-/Hüftbeugung im Umkehrpunkt ≥ 0,8; Hüfte sinkt ≥ 0,05 Rumpflängen; Hüfte sinkt mit dem Knie (`dropPerKnee`) ≥ 0,8 | geeignet |
| `front_squat` Frontkniebeuge | seitlich | Knie | wie Kniebeuge | geeignet |
| `thruster` | seitlich | Knie | wie Kniebeuge; Drücken über Kopf nur Messwert | eingeschränkt |
| `squat_jump` Strecksprung | seitlich | Knie | wie Kniebeuge; Landung (§2.7) | eingeschränkt |
| `lunge` Ausfallschritt | seitlich | Knie | wie Kniebeuge (mit «Hüfte sinkt mit dem Knie»); tieferer Fuß sinkt ≤ 0,35 | eingeschränkt |
| `deadlift` Kreuzheben | seitlich | Hüfte | Knie-/Hüftbeugung am Start ≤ 0,85; Hände am Start auf/unter Kniehöhe (≤ 0,1) | geeignet |
| `hip_hinge` RDL, Good Morning | seitlich | Hüfte | Knie-/Hüftbeugung im Umkehrpunkt ≤ 0,5 | eingeschränkt |
| `kettlebell_swing` | seitlich | Hüfte | Knie-/Hüftbeugung im Umkehrpunkt ≤ 0,6; Hände vorn ≥ −0,65, **nach** der Zählung (`afterMax`, §2.6) | geeignet |
| `hip_thrust` | seitlich | Hüfte | Knie max ≤ 130°; Schultern am Start ≥ 0,3 über den Knöcheln | geeignet |
| `push_up` Liegestütz | seitlich | Ellbogen | Rumpf max ≤ 55°; Oberarm am Start ≥ 40°; Beine min ≥ 140° | geeignet |
| `dip` | seitlich | Ellbogen | Rumpf min ≥ 45°; Oberarm im Umkehrpunkt ≥ 35°; Hände max ≤ 0,75 über der Schulter (unter Kopfhöhe); Oberarm im Bild min ≥ 0,42; Oberarm am Start ≤ 40° | geeignet |
| `pull_up` Klimmzug | vorn | Ellbogen | Hände am Start ≥ 0,2 über der Nase; Hüfte steigt ≥ 0,25 | geeignet |
| `lat_pulldown` Latzug | vorn | Ellbogen | Hände vor dem Zug (`preTurnMax`) und bei der Zählung ≥ 0,2 über der Nase; Rumpf min ≥ 55° | eingeschränkt |
| `bent_over_row` vorgebeugtes Rudern | seitlich | Ellbogen | Rumpf max ≤ 55°; Oberarm am Start ≥ 40° | geeignet |
| `seated_cable_row` Kabelrudern (neu) | seitlich | Ellbogen | Oberarm am Start ≥ 40°; Handhöhe Spannweite ≤ 0,45; Rumpf min ≥ 50°; Hüfte max ≤ 140°; Oberarm im Bild min ≥ 0,3 | geeignet |
| `shoulder_press` Schulterdrücken | vorn | Ellbogen | Rumpf min ≥ 55°; Hände am Start ≥ −0,4; Hände im Umkehrpunkt ≥ 0,2 über der Nase | geeignet |
| `bench_press` Bankdrücken | seitlich | Ellbogen | Rumpf max ≤ 35°; Hände min ≥ −0,15; Oberarm am Start ≥ 40°; Knie max ≤ 140° | geeignet |
| `biceps_curl` | seitlich | Ellbogen | Oberarm max ≤ 40°; Hand steigt (Spannweite ≥ 0,5); Rumpf min ≥ 55° | geeignet |
| `sit_up` | seitlich | Hüfte | Rumpf am Start ≤ 20°; Knie max ≤ 130° | geeignet |
| `crunch` | seitlich | Rumpf | wie Sit-up | geeignet |
| `jumping_jack` Hampelmann | vorn | Schulter | Hände im Umkehrpunkt ≥ 0,2 über der Nase; Hände am Start ≤ −0,4; Ellbogen min ≥ 130°; Rumpf min ≥ 55° | eingeschränkt |
| `butterfly` (neu) | vorn | Handabstand | Hände min ≥ −0,6 und max ≤ 0,5 (Brust- bis Schulterhöhe) | eingeschränkt |
| `clean_and_jerk` Umsetzen und Stoßen (neu) | vorn | Handhöhe | Hände am Start auf/unter Kniehöhe; im Umkehrpunkt ≥ 0,3 über der Nase, Ellbogen ≥ 140°; Phasen Zug → Ablage (≥ 0,5 s) → über Kopf | eingeschränkt |
| `kettlebell_clean_press` (neu) | vorn | höhere Hand | Hand im Umkehrpunkt ≥ 0,6 über der Schulter, Ellbogen ≥ 140°; andere Hand im Umkehrpunkt ≤ 0,3 über ihrer Schulter; Phasen unten → Ablage (≥ 0,3 s) → über Kopf | eingeschränkt |

Die Werte sind in Rumpflängen angegeben, wo nicht Grad steht. Frontkniebeuge, Thruster und Strecksprung tragen
«Hüfte sinkt mit dem Knie» wie die Kniebeuge.

### 4.1 Schräge Aufstellung (`MotionModel.oblique`, R12.2b)

Jedes Modell legt fest, ob es schräge Aufstellung (etwa 45° bzw. 135°) trägt, mit Begründung im Code. Grundlage ist
ein Versuch mit dem Generator R12.3: 5 Körperbauten × 8 Wiederholungen, jede Regel schräg gegen ihre eigene Übung
und gegen die übrigen, mit allen Modellen vorübergehend schräg bewertbar.

| schräg bewertbar | nicht bewertbar, Hinweis «Kamera steht schräg» |
|---|---|
| `hip_hinge`, `kettlebell_swing`, `pull_up`, `lat_pulldown`, `bench_press`, `crunch`, `jumping_jack`, `butterfly`, `kettlebell_clean_press` | alle übrigen 15 Regeln: Die eigene Übung zählt schräg nicht sicher, oder fremde Übungen zählen schräg deutlich öfter als in der verlangten Ansicht. |

Ein Beispiel für den zweiten Fall: Unter `back_squat` zählte der Versuch schräg Kreuzheben 43-mal bei 40
Wiederholungen (seitlich 0), Hip Thrust 36 von 80 (seitlich 0).

Mit Tiefe erkennt der Zähler schräg ab 25° Drehung (§2.2). Ohne Tiefe, also heute in der App, gilt 45° oft als
«von vorn». Dann zählen Regeln mit Ansicht «von vorn» schräg weiter wie frontal, und Regeln mit Ansicht «seitlich»
sind wie bisher wegen der Ansicht nicht bewertbar.

**Gesamt:** 24 Regeln, davon 15 geeignet und 9 eingeschränkt. Die Grenzen je Regel stehen in `limits`. Die
wichtigsten:
- **Kniebeugemuster:** Kniebeuge, Ausfallschritt, Strecksprung ohne Absprung und Thruster ohne Drücken haben auf der
  sichtbaren Seite denselben Winkelverlauf.
- **Zone 0,8–0,85 beim Knie-/Hüftverhältnis:** Kniebeugen mit stark vorgeneigtem Rumpf und Kreuzheben mit tiefer
  Hüfte kommen hierher. Beide Modelle nehmen die Zone an.
- **Schulterdrücken:** Schulterdrücken, Push Press und Split Jerk sind nicht unterscheidbar, weil die Beinarbeit
  nicht ausgewertet wird.
- **Butterfly:** Es gibt kein Merkmal «Arme fast gestreckt». Zeigt der Oberarm zur Kamera, ist der Ellbogen im Bild
  verkürzt. Der Reverse Butterfly zählt mit.
- **Kreuzheben:** Rumänisches Kreuzheben bis unter das Knie zählt als Kreuzheben (aus dem Hang n−1 Zyklen).
- **Gebundene Merkmale:** Einige Merkmale binden die R11-Bestandsabläufe und sind deshalb keine Pflicht: gespreizte
  Beine beim Hampelmann, Flugphase beim Strecksprung, Drücken beim Thruster, fester Sitz beim Latzug (§7).

## 5 Prüfung des Katalogs

**Regeln:** 24 Regeln, 20 aus R11 und 4 neue. Jede hat ein Modell. Ohne Bibliotheksübung, nur über die eigene
Kamera-Kennung erreichbar, sind 3 Regeln: Sit-up, Crunch und Hampelmann.

**Explizite Zuordnungen:** 42 Bibliotheks-Ids (vorher 37):
- 4 Ids gehören zu den neuen Regeln: Kabelrudern, Butterfly, Umsetzen und Stoßen, Kettlebell Clean & Press.
- Der Split Jerk zählt jetzt unter Schulterdrücken.

**Die 14 bisher generischen Zuordnungen:**

| Übung | jetzt | Grund |
|---|---|---|
| Kabelrudern sitzend | `seated_cable_row` | eigenes Modell |
| Butterfly / Cable Fly | `butterfly` | eigenes Modell |
| Umsetzen und Stoßen | `clean_and_jerk` | eigenes Modell |
| Kettlebell Clean & Press | `kettlebell_clean_press` | eigenes Modell |
| Split Jerk | `shoulder_press` | Armweg wie Schulterdrücken; Beinarbeit nicht ausgewertet (Grenze dokumentiert) |
| Step-up | ungeeignet (`stepping`) | Seitlich überdecken sich Stand- und Schwungbein, die Erkennung vertauscht die Seiten, und der Kasten verdeckt den Fuß. |
| Pistol Squat | ungeeignet (`singleLeg`) | Die sichtbare Seite ist oft das freie Bein. |
| Einbeinige Beckenhebung | ungeeignet (`singleLeg`) | Das freie Bein überdeckt das arbeitende. |
| Einbeiniges Rumänisches Kreuzheben (Kettlebell) | ungeeignet (`singleLeg`) | Standbein und Schwungbein haben verschiedene Hüftwinkel, und die Erkennung vertauscht sie. |
| Schlittenschieben | ungeeignet (`locomotion`) | Die Person verlässt das Bild; gemessen werden Strecke und Zeit. |
| Tiefe Hocke (Halteposition) | ungeeignet (`hold`) | kein Wiederholungszyklus |
| Aktives Beinschwingen | ungeeignet (`singleLeg`) | Das Schwungbein wechselt Ebene und Seite. |
| Box Step-overs | ungeeignet (`stepping`) | Seitenwechsel und Fortbewegung über den Kasten |
| Medizinball-Brustwurf | ungeeignet (`throw`) | Der Ball verdeckt die Hände, und nach dem Abwurf gibt es keinen festen Rückweg. Würfe zählt die Kamera bewusst nicht. |

**Übrige Übungen der Bibliothek:** 128 Übungen insgesamt.

| Gruppe | Anzahl | Status |
|---|---|---|
| explizit zugeordnet | 42 | geeignet oder eingeschränkt |
| ausdrücklich ausgenommen (Tabelle oben) | 9 | ungeeignet |
| ohne Wiederholungsparameter, dosiert nach Zeit oder Strecke | 7 | ungeeignet (`noRepetitionParameter`) |
| mit Wiederholungsparameter, aber ohne Modell | 70 | ungeeignet (`noModel`) |
| **Summe** | **128** | |

Die 70 Übungen ohne Modell sind Halte-, Lauf-, Sprung-, Wurf-, Mobilitäts- und Rotationsübungen. Keine davon hat
ein Kraftmuster, das bis R11 generisch gezählt wurde.

Die Eignung je Übung samt Grund liefert `cameraSuitability(id, parameters, patterns)`. Der Prüffall
«Eignung aller Übungen der Bibliothek» prüft alle 128.

## 6 Verwechslungspaare

Geprüft mit der räumlichen Strichfigur (seitlich bzw. von vorn, 3 Wiederholungen). «Nein» heißt: 0 gezählt.

| Ausgeführt | Gewählte Regel | Gezählt | Unterscheidendes Merkmal bzw. Grund |
|---|---|---|---|
| Kniebeuge | Kreuzheben | nein | Am Start beugen Knie und Hüfte gleich stark. |
| Kreuzheben | Kniebeuge / Frontkniebeuge | nein | Am Umkehrpunkt überwiegt die Hüftbeugung. |
| Schulterdrücken | Bankdrücken | nein | Rumpf aufrecht statt liegend |
| Bankdrücken | Schulterdrücken | nein | Rumpf liegend |
| Latzug | Klimmzug | nein | Der Körper steigt nicht. |
| Bankdrücken | Latzug | nein | Rumpf liegend (R12.2b) |
| Klimmzug | Latzug | **alle** | Unvermeidbar: Der feste Sitz ist von vorn nicht sicher erkennbar, und der Bestandsablauf hebt den Körper. |
| Step-up | Ausfallschritt | nein | Der tiefere Fuß sinkt um die Kastenhöhe. Der Prüfstand R12.3 zählte trotzdem gelegentlich, wenn der Fuß auf den Kasten gehoben wird: Seit R12.2b gilt dafür «Hüfte sinkt mit dem Knie». |
| Kniebeuge | Ausfallschritt | **alle** | Bestandsgebunden: Die Schrittstellung wird seit R12.19b seitlich gemessen, ist aber nur Hinweis, weil der Bestandsprüffall R11 den Ausfallschritt mit deckungsgleichen Beinen zeigt (§6.2). |
| Glute Bridge | Hip Thrust | nein | Schultern am Boden statt auf der Bank |
| Seitheben bis Schulterhöhe | Hampelmann | nein | Hände nicht über dem Kopf |
| Seitheben über Kopf ohne Sprung | Hampelmann | **alle** | Gespreizte Beine sind keine Pflicht (Bestandsablauf). Siehe Vorschlag §8. |
| Kniebeuge | Strecksprung | **alle** | Die Flugphase ist keine Pflicht (Bestandsprüffall R11). Gezählt wird mit «Füße vom Boden: nein». |
| Strecksprung (3 Sprünge) | Kniebeuge | **6** | Ausholen und Abfangen sind je eine Kniebeuge, die gewählte Regel ist falsch. Siehe Vorschlag §8. |
| Reißen | Umsetzen und Stoßen | nein | kein Halt in der Ablage |
| Hampelmann | Butterfly | nein | Hände über dem Kopf |
| Seitheben | Butterfly | nein | Ausgangsstellung mit hängenden Armen |
| Schulterdrücken | Umsetzen und Stoßen | nein | kein Zug vom Boden |
| Bizepscurl | Schulterdrücken | nein | Hände nicht über dem Kopf |
| Bizepscurl | vorgebeugtes Rudern | nein | Rumpf aufrecht |
| Bizepscurl | Liegestütz | nein | Rumpf aufrecht |
| Kabelrudern | Bizepscurl | nein | Oberarm nicht am Rumpf, Hand steigt nicht. |
| Umsetzen und Stoßen | Kettlebell Clean & Press | nein | Die andere Hand ist oben (R12.2b). |
| Umsetzen und Stoßen, Butterfly, Kabelrudern | Dips (seitlich) | nein | Hände über dem Kopf bzw. Oberarm zeigt zur Kamera bzw. Oberarm nicht am Körper (R12.2b) |
| Butterfly | Kabelrudern (seitlich) | nein | Oberarm zeigt zur Kamera (R12.2b). |
| Rumänisches Kreuzheben | Kettlebell Swing | nein | Die Hände kommen nach dem Strecken nicht nach vorn (R12.2b). |

Dazu kommen die Fehlzählungen der externen Prüfung (§1): Curls unter Kabelrudern, Butterfly, Umsetzen und Stoßen,
Kettlebell Clean & Press → 0. Seitlich lehnt das Kabelrudern-Modell die Curls ab (Oberarm, Handweg, Sitz), von vorn
sind sie nicht bewertbar (Ansicht). Medizinball-Brustwurf → keine Regel.

### 6.1 Befunde der Negativprüfung R12.3 (R12.2b)

Geprüft mit dem unabhängigen Generator des Prüfstands R12.3: fünf Körperbauten × 8 Wiederholungen, Keime 300–304,
in `tests/motionModels.spec.ts`, Abschnitte «R12.2b». Dazu kommt die Matrix in `docs/r12/validierung.md` §6, §7 und
§8.7. Alle Zahlen sind synthetisch (Stufe 3).

| Nr. | Befund | Ursache | Behebung | Ergebnis |
|---|---|---|---|---|
| 1 | Step-up unter Ausfallschritt zählt gelegentlich | Beim Heben des Fußes auf den Kasten beugt das Knie stark, die Hüfte sinkt aber kaum (0,06–0,08 Rumpflängen, knapp über «Hüfte sinkt» 0,05). | Neues Merkmal «Hüfte sinkt mit dem Knie» (`dropPerKnee` ≥ 0,8) für Kniebeuge, Frontkniebeuge, Thruster, Strecksprung, Ausfallschritt. Die Schwelle folgt aus der Geometrie des Beins, nicht aus einem Prüfwert. | 0 von 40; Negativfall R12.3 grün |
| 2 | Kettlebell Swing seitlich 0 von 48 | Der Generator lässt die Glocke nach jedem Schwung in den Hang zurückkehren. Vorn auf Brusthöhe ist sie erst **nach** der Zählung. | «Hände vorn» wird nach der Zählung geprüft (`afterMax`, Fenster 1 s). Das Modell trägt beide Formen: aus dem Hang (Dead-Stop, erste Wiederholung) und fortlaufend. Der Generator ist unverändert. | aus dem Hang 40 von 40, fortlaufend 3 von 3 je Körperbau; Rumänisches Kreuzheben 0 |
| 3 | Schräg (45°) gilt als frontal | Das Breitenverhältnis überlappt: frontal 0,73–1,06, 45° 0,52–0,75. | Ansicht aus der Tiefe der Punkte (§2.2). Jedes Modell entscheidet, ob es schräg trägt (§4.1); sonst ist der Zyklus «nicht bewertbar» mit Kamerahinweis. | mit Tiefe: drei Körperbauten, Drehung bis ±45° und von hinten richtig eingeordnet; Generator R12.3: schräg und frontal je > 90 % der Bilder richtig. Ohne Tiefe bleibt 45° «von vorn» (§9). |
| 4 | Strecksprung seitlich 27 gezählt bei 16 Sprüngen | Ein einzelnes Bild mit zu tief erkanntem Knöchel setzte den Stand zu tief, danach galt jedes Stehen als Flug. Keine Zeitfrage. | Stand aus dem Median der letzten drei Bilder (§2.7) | 40 von 40; Matrix seitlich 16 von 16 |
| 5 | Latzug zählt Drückübungen | nur «Hände am Start über der Nase» verlangt | «Rumpf aufrecht» (≥ 55°) und «Hände bei der Zählung über dem Kopf». Die Ausgangsstellung wird als größter Wert bis zum Umkehrpunkt gemessen (`preTurnMax`): Beginnt der Satz mit hängenden Armen, begann der erste Zyklus dort schon. | Bankdrücken 0, Umsetzen und Stoßen 0, Latzug 40 von 40; Bestand R11 grün. Schulterdrücken und Thruster sind nicht trennbar (§9). |
| 6 | Kettlebell Clean & Press zählt Umsetzen und Stoßen | Dass die zweite Hand unten bleibt, war keine Pflicht. | «Andere Hand bleibt unten» (≤ 0,3 Rumpflängen über ihrer Schulter im Umkehrpunkt). Ist die andere Hand nicht erkannt: *nicht bewertbar*. | Umsetzen und Stoßen 0 von 40 |
| 6b | Seitlich mit abgewandter Arbeitshand still 0 von 16 | Gezählt wird die höhere Hand. Ist die Arbeitshand verdeckt, bewegt sich nur die ruhende nahe Hand, und es entsteht kein Zyklus, den ein Modell bewerten könnte. | nicht behoben: Das braucht einen Hinweis auf Satzebene (§9). | – |
| 7 | Dips zählen Butterfly, Umsetzen und Stoßen und Kabelrudern seitlich | Projektion: Der Ellbogenwinkel im Bild ändert sich auch, wenn der Oberarm zur Kamera zeigt. | «Hände unter Kopfhöhe» (≤ 0,75), «Oberarm in der Bildebene» (≥ 0,42 Rumpflängen), «Oberarm am Start am Körper» (≤ 40°). «Schultern sinken» bricht den Bestandsablauf R11 und ist deshalb keine Pflicht (§9). | je 0 von 40, auch Schulterdrücken und Klimmzug; Dips 40 von 40; Kabelrudern zählt Butterfly nicht mehr |
| 8 | Seite je Bild (`repCounter.ts:647`) | Von vorn sind beide Seiten gleich gut sichtbar, und die Wahl je Bild folgte dem Rauschen. `skeleton/sides.ts` hat keine Bindung mit Hysterese. | Seite für den Satz gebunden (§2.8) | Bestand R11 grün |

**Nachtrag R12.18:** Die Ergebnisse «mit Tiefe» (Nr. 3 und die Matrix in R12.2b) galten für einen Zähler mit der
rauschfreien Tiefe des Generators. Die App gibt keine Tiefe weiter (§9 Nr. 6); ohne Tiefe zählen Hüftbeugen,
Bankdrücken, Kettlebell Swing und Crunch schräg nicht (nicht bewertbar, Grund `view`). Zahlen ohne Tiefe:
`docs/r12/validierung.md` §8.8.

Dazu kamen drei Korrekturen, die erst die neu berechnete Matrix zeigte:
- **Zyklus ohne Mindestumfang** (§2.1, Fehler schon in R12.2): Schulterdrücken zählte mit Rauschen (1,2 % und
  2,5 %) und mit Bewegung vor dem Satz 0 von 8. Mit hoher Kamera kam es nach Einführung der Seitenbindung dazu.
  Jetzt sind es in allen vier Fällen 7–8 von 8. Nebenwirkung: Umsetzen und Stoßen zählt unter den Kniebeugeregeln
  öfter (44 % → 56 %, validierung.md §8.7).
- **«Hüfte sinkt mit dem Knie» bei naher Kamera** (neu in R12.2b): War der Kniewinkel der Ausgangsstellung nicht
  messbar, war der ganze Zyklus verdeckt. Jetzt gilt der größte Kniewinkel des Zyklus. Strecksprung: 6 → 8 von 8.
- **Seitenbindung** (neu in R12.2b): Ist die gebundene Seite in einem Bild nicht messbar, gilt für dieses Bild die
  andere.

### 6.2 Verwechslungen nach R12.19b

Kennzahlen und Paare je Datensatz: `docs/r12/kennzahlen.md` (Modul `tests/motion/kennzahlen.ts`, Datensätze
`tests/motion/pruefdaten.ts`). Alle Zahlen synthetisch (Stufe 3). **Abstimmung** = die unveränderten Fälle der
Matrix bis R12.18 (Generator `f0905b7b650ed1de`, Keime 100 + Lauf bzw. 1000 + Variante); nur an ihnen wurden die
Schwellen gewählt. **Prüfung** = neue Aufnahmen (Keime ab 5000, zwei weitere Körperbauten, Tempo 0,8–1,3,
12/20/30/50 Bilder/s, drei angenommene Rauschprofile, seitlich von rechts, Störungen im Satz), nie zum Einstellen
benutzt. Quote = Zählungen / wahre Wiederholungen der Bewegung, alle Ansichten.

| Bewegung | Regel | Abstimmung vorher | nachher | Prüfung vorher | nachher | Merkmal bzw. Grund |
|---|---|---:|---:|---:|---:|---|
| Umsetzen und Stoßen | Kniebeuge | 56 % | 0 % | 72 % | 7 % | «Arme ruhig» (Hände steigen bis zum Umkehrpunkt höchstens 0,75 Rumpflängen) und «Hände nicht über dem Kopf» |
| Umsetzen und Stoßen | Frontkniebeuge | 56 % | 0 % | 72 % | 1 % | «Arme ruhig» (Ellbogenwinkel; Hände dürfen über dem Kopf sein: Overhead Squat) |
| Umsetzen und Stoßen | Ausfallschritt | 56 % | 0 % | 72 % | 7 % | wie Kniebeuge |
| Umsetzen und Stoßen | Strecksprung | 52 % | 0 % | 67 % | 7 % | wie Kniebeuge (Anstieg statt Spanne: die Arme schwingen beim Sprung) |
| Umsetzen und Stoßen | Thruster | 56 % | 33 % | 72 % | 51 % | teilweise: im tiefsten Punkt liegt die Hantel in der Ablage wie beim Thruster; das Aufstehen aus dem Umsetzen mit folgendem Stoßen hat den Weg eines Thrusters |
| Strecksprung | Thruster | 67 % | 0 % | 100 % | 0 % | «Hantel in der Ablage» im tiefsten Punkt (Hände mindestens 0,4 Rumpflängen unter der Schulter nicht) |
| Klimmzug | Schulterdrücken | 58 % | 0 % | 46 % | 2 % | «Schultern bleiben auf Höhe» (Spanne ≤ 0,5 Rumpflängen; Klimmzug 0,75–1,07) |
| Latzug | Schulterdrücken | 67 % | 67 % | 49 % | 49 % | **nicht unterscheidbar**: gleicher Armweg im Bild, Schultern auf Höhe; Schulterdrücken wird auch sitzend ausgeführt, der Sitz trennt also nicht |
| Kettlebell Clean & Press | Hüftscharnier | 65 % | 65 % | 92 % | 92 % | **seitlich nicht unterscheidbar**: die Arbeitshand ist abgewandt und verdeckt, sichtbar ist nur die freie Hand am Körper; von vorn und schräg 0 |
| Strecksprung | Ausfallschritt | 60 % | 60 % | 94 % | 94 % | **bestandsgebunden**: «Füße hintereinander» (Knöchelabstand seitlich ≥ 0,6 Rumpflängen; Ausfallschritt 1,55–1,72, Strecksprung 0–0,09) ist nur Hinweis, weil der Bestandsprüffall R11 den Ausfallschritt mit deckungsgleichen Beinen zeigt |
| Schulterdrücken | Latzug | 58 % | 58 % | 43 % | 43 % | **bestandsgebunden**: «Sitzposition» (Hüfte über dem Knie am Start ≤ 0,5; Latzug 0,05–0,35, Schulterdrücken 0,6–1,0) und «Hüfte ruhig» sind nur Hinweis, weil der Bestandsprüffall Latzug die Klimmzugfigur zeigt |
| Klimmzug, Thruster | Latzug | 67 %, 48 % | unverändert | 51 %, 31 % | unverändert | wie Schulterdrücken unter Latzug |

Der Ausfallschritt selbst zählt jetzt auch die Zyklen des hinteren Beins: «Knie dominiert» misst die Hüftbeugung
mindestens mit 15° (`kneeDominance`), vorher fehlte das Verhältnis und der Zyklus war «verdeckt» (Abstimmung
147 → 276 von 344 richtig, Prüfung 25 → 48 von 96).

**Eigene Regel, schlechter als vorher** (Abstimmung, je 1 Wiederholung; Prüfung: keine Übung schlechter):
Kniebeuge mit Satzvorbereitung bzw. zufälliger Bewegung vor dem Satz (2 Sätze) und Frontkniebeuge mit
Satzvorbereitung: Die Person holt die Hantel im ersten Zyklus auf den Rücken bzw. in die Ablage, die Hände steigen
wie beim Umsetzen («Arme ruhig»). Schulterdrücken mit zweiter Person im Bild: Die Erkennung springt auf die andere
Person, die Schultern «springen» (0,86 Rumpflängen). Beides ist im Bild nicht vom Umsetzen bzw. vom Klimmzug zu
trennen; die Zahl ist bewusst nicht durch eine weichere Schwelle zurückgeholt.

**Hinweise statt Pflicht** (`advisory`, Text in `motionModel.hint.*`): «Sitzposition nicht erkannt» und «Hüfte
bewegt sich mit» (Latzug), «Füße hintereinander» (Ausfallschritt, ohne Text: nur im Ergebnis je Merkmal).
«Arbeitshand nicht erkannt» (`workingHandMissing`): Ist bei einer einarmigen Übung die Hand, auf die es ankommt,
in mindestens der Hälfte der Bilder nicht erkannt, ist der Zyklus *nicht bewertbar* mit diesem Grund statt
*passt nicht*. **Unsichere Punkte** (`uncertainPoints`): Verfehlt ein Zyklus ein Merkmal nur knapp (5° bzw. 5 %)
und war die Erkennung unsicher (Sichtbarkeit < 0,75), ist er *nicht bewertbar* statt *passt nicht*.
**Ansichtsabhängige Merkmale** (`views`): ein Merkmal, das nur eine Ansicht trägt, wird in den anderen
übersprungen (Ergebnis `skipped: 'view'`).

**Dips:** «Schultern sinken» ist seit R12.19b Pflicht, gemessen relativ: Die Hand steigt gegenüber der Schulter
um mindestens 0,1 Rumpflängen (synthetisch 0,48–0,63). Der Bestandsablauf R11 (am Knöchel verankert) bleibt grün,
weil das Maß nicht die Höhe im Raum braucht (§6.1 Nr. 7).

**Hüftscharnier aus der Beugung (Befund R13, MyDeadlift):** Videos, die in der Beugung beginnen (Hantel vom
Boden), zählt die Regel Hüftscharnier nicht. Das bleibt so: Rumänisches Kreuzheben und Good Morning beginnen im
Stand (erste Phase exzentrisch); ein Zug vom Boden ist Kreuzheben, und die Regel Kreuzheben zählt diese Videos.
Nichts wurde an realen Daten eingestellt.

**Vorschläge (Entscheidung nötig):** (1) Bestandsprüffall Latzug durch eine sitzende Figur ersetzen; dann können
«Sitzposition» und «Hüfte ruhig» Pflicht werden (Schulterdrücken, Klimmzug, Thruster unter Latzug → erwartet nahe
0). (2) Bestandsprüffall Ausfallschritt durch eine Figur in Schrittstellung ersetzen; dann kann «Füße hintereinander»
seitlich Pflicht werden. Gemessen nur als Pflicht (Abstimmung, Standardläufe seitlich): Ausfallschritt
unverändert 16 von 16, Kniebeuge 2, Frontkniebeuge 2, Thruster 3 von 16 — Strecksprung aber weiter 15 von 16, weil
seitlich der ferne Knöchel verdeckt ist und das Merkmal dann nicht entscheidet. Ob «ein Knöchel verdeckt» als
«Füße zusammen» gelten darf, ist ungeprüft (an realen Aufnahmen zu klären).

## 7 Perspektive und Grenzen

- **2D-Bildpunkte:** Alle Signale sind Projektionen. Drehung zur Kamera verkürzt Winkel und Abstände. Die Prüfung
  streut den Kamerawinkel um ±15°, die Kamerahöhe, den Abstand und das Seitenverhältnis. Seit R12.2b ist schräge
  Aufstellung (±45°, 135°) geprüft und je Modell entschieden (§4.1).
- **Frontregeln in der Seitenansicht:** Die Seitenansicht wird jetzt sicher als seitlich erkannt (Tiefe bzw. «ferne
  Seite verdeckt», §2.2). Regeln mit Ansicht «von vorn» sind seitlich gefilmt deshalb *nicht bewertbar*. Bis R12.2
  galt die reine Seitenansicht im Generator R12.3 als «unklar» und sperrte nicht. Klimmzug, Latzug, Hampelmann,
  Schulterdrücken und Umsetzen und Stoßen zählten dort seitlich mit.
- **Seitliche Übungen:** Gemessen wird die Seite, die zu Beginn besser sichtbar ist. Sie bleibt für den Satz gebunden
  (§2.8). Verdeckt eine Hantelscheibe die nahe Hand länger als 0,5 s, wechselt der Zähler auf die ferne Seite.
- **Übungen von vorn:** Hüftbeugung und Rumpfneigung sind nicht sichtbar, deshalb verlangt kein Modell von vorn eine
  Hüftbeugung.
- **Strichfigur statt Menschen:** Kleidung, Hanteln, Geräte, Verdeckung durch Polster und echte Erkennungsfehler
  fehlen. Die synthetischen Werte in den Begründungen sind keine Messwerte an Menschen.
- **Gebunden an den Bestand:** Merkmale, die die R11-Bestandsabläufe nicht zeigen, sind keine Pflicht. Das betrifft
  Beine beim Hampelmann, Flugphase, Drücken beim Thruster und festen Sitz beim Latzug. Die Bestandsprüffälle bleiben
  in ihrer Strenge unverändert.
- **Schnelle Bewegungen:** Bei unter 15 Bildern/s ist die Ablage beim Umsetzen oft nicht bewertbar.

## 8 Prüfungen (Stand dieses Pakets)

| Prüfung | Ergebnis |
|---|---|
| `tests/cameraCounter.spec.ts`, Bestand R11 (20 Regeln × 7 Bildraten × 3 Tempi = 420 Läufe, dazu alle übrigen Bestandsfälle) | grün. Geändert ist nur die Step-up-Erwartung: `pattern_squat` → `null`, weil die generische Regel abgeschafft ist. |
| `tests/cameraCounter.spec.ts`, neuer Abschnitt R12.2 (420 Läufe mit Modell + 4 neue Regeln × 21 = 84 Läufe) | grün |
| `tests/motionModels.spec.ts` (69 Fälle) | grün |
| beide Dateien zusammen, ohne Webserver | 120 bestanden (51 + 69), 0 übersprungen, 59,8 s |
| `tests/cameraFake.spec.ts` und `tests/workout.spec.ts` gegen eigenen Bau | 19 bestanden, 0 übersprungen |

Die Fälle in `tests/motionModels.spec.ts`:
- Fehlzählungen: 4 × 72 Läufe, dazu der Brustwurf.
- Jede Regel mit 3 Wiederholungen in 16 zufälligen Bedingungen: Körper, Kamerawinkel, Seitenverhältnis, Abstand,
  Höhe, 15–60 Bilder/s, Tempo, Rauschen, Zittern.
- 22 Verwechslungspaare.
- Gründe für «nicht bewertbar».
- Phasenfolge.
- Landung.
- Daten je Wiederholung.
- Katalog und Sprachtexte.

Gegen Überanpassung: Die Strichfigur ist räumlich und hat 3 Körperbauten. Die Werte werden zufällig gestreut. Jede
Schwelle liegt zwischen zwei Bewegungsgruppen und nicht knapp an einem Prüfwert.

**Stand R12.2b:**

| Prüfung | Ergebnis |
|---|---|
| `tests/cameraCounter.spec.ts` (51), `tests/motionModels.spec.ts` (116), `tests/motion/` (58), ohne Webserver, 2 Worker | 225 bestanden, 0 übersprungen, 1,4 min. Bestand R11 unverändert grün. Die bekannten Grenzen in `tests/motion/negativ.spec.ts` scheitern weiter wie erwartet. |
| Matrix neu berechnet (`MOTION_MATRIX=1 … matrix.spec.ts`, 1 Worker) | 3 bestanden, 5,3 min; Zahlen in `docs/r12/validierung.md` §6, §7, §8.7 |
| `tests/cameraFake.spec.ts` und `tests/workout.spec.ts` gegen eigenen Bau | 19 bestanden, 0 übersprungen |

Neu in `tests/motionModels.spec.ts` (Abschnitte «R12.2b», 47 Fälle):
- Fälle mit dem Generator R12.3: fünf Körperbauten, unabhängig von der eigenen Strichfigur.
- Einheitsfälle für `dropPerKnee`, `resolveAfter` und `boundAngle`.
- Ausreißer des Knöchels.
- Schräge Aufstellung je Regel (±45° und 135°, drei Körperbauten).
- Ansicht mit und ohne Tiefe.
- Zyklus ohne Mindestumfang.

Gegenprobe: Mit `RISE_MEDIAN_N = 1` scheitern die Strecksprung-Fälle. Ohne die Korrektur «Zyklus ohne Mindestumfang»
scheitern beide Fälle dazu.

## 9 Vorschläge, die eine Freigabe brauchen

1. **Reale Validierung (Stufe 4):**
   - Aufnahmen je Regel mit mehreren Personen, Kamerapositionen und Tempi aufnehmen. Dazu die Verwechslungspaare
     gezielt filmen.
   - Ohne diese Aufnahmen bleiben alle Schwellen Annahmen aus der Strichfigur.
   - Der Prüfmodus aus R12.17 ist dafür der Weg.
   - Die Aufnahmen müssen lokal bleiben, ohne Übertragung nach außen.
2. **Hampelmann – gespreizte Beine als Pflicht:**
   - Das trennt den Hampelmann vom Seitheben über Kopf.
   - Der R11-Bestandsablauf bewegt aber nur die Arme. Sein Prüffall müsste die Beine mitbewegen, und das ändert einen
     Bestandsprüffall.
3. **Strecksprung – Flugphase als Pflicht:**
   - Das trennt den Strecksprung von der Kniebeuge.
   - Dafür müsste der Bestandsprüffall «Kniebeuge ohne Absprung zählt mit Merkmal nein» geändert werden.
4. **Kniebeuge – Landesperre:**
   - Die Kniebeuge-Regel würde das Abfangen nach einer Flugphase nicht mitzählen. Strecksprünge unter «Kniebeuge»
     ergäben dann 3 statt 6.
   - Das ändert das Verhalten einer geeigneten Regel und braucht eine Produktentscheidung, ob falsch gewählte Übungen
     überhaupt «halb richtig» zählen sollen.
5. **Startbildschirm – eingeschränkte Eignung kennzeichnen:**
   - `CameraStartScreen` könnte eingeschränkte Regeln kennzeichnen und die Grenzen kurz nennen.
   - Das betrifft die Oberfläche eines anderen Bereichs und braucht neue Texte in 8 Sprachen.

Aus R12.2b:

6. **Tiefe aus der Pose-Erkennung weitergeben:**
   - `src/lib/pose.ts` übernimmt heute nur x, y und Sichtbarkeit. Mit `z` erkennt der Zähler schräge Aufstellung
     unabhängig vom Körperbau (§2.2).
   - Ohne `z` gilt 45° oft als «von vorn». Dann zählen Frontregeln schräg wie frontal.
   - Wie stark die geschätzte Tiefe der Pose-Erkennung rauscht, zeigen erst reale Aufnahmen (R12.17).
   - Die Datei gehört dem Kamerapaket.
   - R12.18: Prüfstand und Prüfmodus zählen jetzt ohne Tiefe wie die App (`appLandmarks`). Was die Tiefe im
     Generator ausmacht (rauschfrei, obere Schranke), steht in `docs/r12/validierung.md` §8.8: schräg Trefferquote
     24 % ohne gegen 37 % mit Tiefe, «Kamera hoch» 63 % gegen 90 %; ohne Tiefe zählt Schulterdrücken schräg
     Latzug 67 % und Klimmzug 58 %.
7. **Frontregeln auch seitlich zulassen?**
   - Klimmzug, Latzug, Hampelmann, Schulterdrücken und Umsetzen und Stoßen zählten im Generator R12.3 seitlich richtig,
     solange die Seitenansicht als «unklar» durchging. Jetzt sind sie dort *nicht bewertbar*.
   - Umsetzen und Stoßen wird typischerweise seitlich gefilmt. Die übliche Ansicht des Generators ist seitlich, die
     Regel verlangt «von vorn».
   - Möglich wäre je Modell eine zweite getragene Ansicht, wie bei `oblique`. Das ändert die Aufstellhilfe, und
     die Fehlzählungen seitlich wären je Regel neu zu prüfen.
8. **Dips – «Schultern sinken» als Pflicht:** würde Dips sauber trennen. Der Bestandsablauf R11 senkt die Schultern
   aber nicht. Der Bestandsprüffall müsste geändert werden. Ebenso «Ellbogen hinter dem Körper».
9. **Latzug – «Sitz» als Pflicht:** würde Schulterdrücken und Thruster im Stehen trennen. Das bricht die
   R11-Bestandsfigur (sie hebt den Körper). Schulterdrücken bleibt unter Latzug bis dahin eine Grenze (58 %).
10. **Kettlebell Clean & Press, abgewandte Arbeitshand:** Es entsteht kein Zyklus, also gibt es kein Urteil je
    Zyklus. Ein Hinweis auf Satzebene wäre möglich, etwa «Arbeitshand nicht erkannt – zur Kamera drehen». Dafür
    braucht es einen neuen Text in 8 Sprachen und eine Stelle in der Oberfläche.
11. **Oberfläche:** `CameraCounter` könnte für die Aufstellhilfe `frameView` (mit «schräg») statt `estimateView`
    nutzen und den Grund «Kamera steht schräg» anzeigen. Der Text steht in allen 8 Sprachen bereit.
12. **Verhalten, das sich für Nutzer ändert:**
    - Beim Kettlebell Swing erscheint die Wiederholung bis zu 1 s später, weil «Hände vorn» nach der Zählung kommt.
    - Kettlebell Clean & Press mit zwei Glocken zählt nicht mehr (andere Hand oben).
