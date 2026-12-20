# Übungsspezifische Bewegungsmodelle der Kamerazählung (R12.2)

Stand: R12.2. Alle Modelle haben die **Entwicklungsstufe 3 (synthetisch geprüft)**: geprüft an
räumlichen Strichfiguren und an den Bestandsabläufen aus R11. Mit echten Menschen oder gegen Referenzmessungen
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
| `wristOverNose`, `wristOverKnee` | Hand über Nase bzw. Knie, in Rumpflängen |
| `kneeHipRatio` | Kniebeugung geteilt durch Hüftbeugung. Fehlt, solange die Hüfte kaum gebeugt ist (unter 15°) |
| `shoulderOverAnkle` | Schultermitte über der Knöchelmitte, in Rumpflängen |
| `wristSpread`, `ankleSpread` | Abstand der Hände bzw. Füße geteilt durch Schulter- bzw. Hüftbreite. Nur von vorn messbar |
| `hipLevel`, `shoulderLevel`, `lowFootLevel` | Höhe im Bild. Nur als Weg gegenüber der Ausgangsstellung auswertbar |

Punkte mit einer Sichtbarkeit unter 0,5 gelten als nicht erkannt, wie im Zähler. Je Bild wird außerdem die Ansicht
eingeordnet: seitlich, von vorn oder unklar. Maß ist die Schulterbreite gegen die Rumpflänge, mit derselben Schwelle
wie die Aufstellhilfe (`VIEW_SIDE_MAX`).

### 2.3 Sammlung je Zyklus (`evaluate.ts`)

Je Zyklus werden gesammelt:
- **Ausgangsstellung:** das letzte Bild nahe dem Start, mit seiner Rumpflänge als Maßstab für Wege.
- **Umkehrpunkt:** das Bild mit Körperpunkten, dessen Zählwert am weitesten in Bewegungsrichtung liegt. Fällt der
  Umkehrpunkt selbst in eine Erkennungslücke, gilt das nächstgelegene erkannte Bild.
- **Kleinster und größter Wert je Signal:** ab 8 Bildern ohne das einzelne extremste Bild. Ein einzelner Ausreißer
  der Erkennung soll ein Merkmal weder erfüllen noch verletzen.
- **Weitere Angaben:** Anzahl der Bilder, mittlere Sichtbarkeit der benötigten Punkte, Zählung der Ansichten.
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
2. **Ansicht:** Mindestens 60 % der eingeordneten Bilder zeigen die gegenteilige Ansicht → *nicht bewertbar* (`view`).
   «Unklar» (schräg) sperrt nicht.
3. **Erkennung unsicher:** mittlere Sichtbarkeit der benötigten Punkte unter 0,6 → *nicht bewertbar* (`lowVisibility`).
4. **Merkmal gemessen und nicht erfüllt** → *passt nicht*. Grund ist das erste nicht erfüllte Merkmal.
5. **Merkmal nicht messbar** → *nicht bewertbar* (`occluded`).
6. **Phasenfolge unvollständig** → *passt nicht* (`sequence`). War das Signal einer fehlenden Phase nie messbar, ist
   der Zyklus stattdessen *verdeckt*.
7. Sonst: **zählt**.

Die Oberfläche (`CameraCounter`, Zeile `camera-skipped`) zeigt die Zahl der nicht gezählten Zyklen und den letzten
Grund. Die Texte stehen im Namensraum `motionModel` in allen 8 Sprachen (`src/i18n/<l>.extra.json`).

### 2.7 Landung bei Sprüngen (`MotionModel.landing`)

Je Strecksprung beugt das Knie zweimal: beim Ausholen und beim Abfangen. Bis R12.2 zählte beides, also zwei
Wiederholungen je Sprung. Jetzt wird ein Zyklus, der einer Flugphase folgt, zunächst zurückgehalten (`pending`). Er
zählt nur, wenn wieder eine Flugphase folgt, denn dann war er das Ausholen des nächsten Sprungs. Sonst wird er mit
dem Grund `landing` übersprungen; spätestens bei `finishCounter` (`settleReps`). Der Bestandsprüffall «Kniebeuge
ohne Absprung zählt» bleibt erfüllt: Ohne Flugphase greift die Regel nicht.

### 2.8 Neue Zählkanäle (`cameraExercises.ts`)

Neben Gelenkwinkeln kann eine Regel jetzt zählen über:
- **`height`:** 100 × (Bezugspunkt − Punkt) / Rumpflänge, z. B. die Hand über der Schulter. Wahlweise die sichtbare
  oder die höhere Seite (`higher`, einarmige Übungen).
- **`spread`:** 100 × Abstand zweier Punkte / Abstand der Bezugspunkte, z. B. Handabstand geteilt durch
  Schulterbreite. In der Seitenansicht liefert der Kanal keinen Wert: Schulterbreite/Rumpf unter 0,3 würde sonst
  Rauschen vervielfachen.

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
| `VIEW_CONFLICT_SHARE` | 0,6 | Verarbeitungsgrenze | deutliche Mehrheit der Gegenansicht |
| Robust ab | 8 Bilder | Verarbeitungsgrenze | Ein einzelnes extremstes Bild wird ignoriert. |
| `VIEW_SIDE_MAX` | 0,3 | Bestand (Aufstellhilfe) | Schulterbreite/Rumpf, unter der die Ansicht seitlich ist |
| Ablage `RACK_LOW`/`RACK_HIGH` | −0,4 / +0,5 Rumpflängen | Erkennungsparameter | Hand etwa auf Schulter- bis Schlüsselbeinhöhe. Von vorn erscheint sie je nach Kamerahöhe etwas höher (synthetisch +0,3 bis +0,4). Über Kopf liegt sie über +0,9. |
| Haltezeit Ablage | 0,5 s (Langhantel), 0,3 s (Kettlebell) | Erkennungsparameter, nicht vermessen | Aufstehen mit der Hantel bzw. Ablage vor dem Drücken. Beim Reißen gibt es keinen Halt. |

## 4 Modelle je Regel

«Ansicht» ist die verlangte Kameraansicht, «Zählkanal» das Signal des Zählers. Alle Modelle haben Stufe 3. Die
Begründung jeder Schwelle steht im Code (`why`).

| Regel | Ansicht | Zählkanal | Pflichtmerkmale (Wert im Zyklus) | Eignung |
|---|---|---|---|---|
| `back_squat` Kniebeuge | seitlich | Knie | Knie-/Hüftbeugung im Umkehrpunkt ≥ 0,8; Hüfte sinkt ≥ 0,05 Rumpflängen | geeignet |
| `front_squat` Frontkniebeuge | seitlich | Knie | wie Kniebeuge | geeignet |
| `thruster` | seitlich | Knie | wie Kniebeuge; Drücken über Kopf nur Messwert | eingeschränkt |
| `squat_jump` Strecksprung | seitlich | Knie | wie Kniebeuge; Landung (§2.7) | eingeschränkt |
| `lunge` Ausfallschritt | seitlich | Knie | wie Kniebeuge; tieferer Fuß sinkt ≤ 0,35 | eingeschränkt |
| `deadlift` Kreuzheben | seitlich | Hüfte | Knie-/Hüftbeugung am Start ≤ 0,85; Hände am Start auf/unter Kniehöhe (≤ 0,1) | geeignet |
| `hip_hinge` RDL, Good Morning | seitlich | Hüfte | Knie-/Hüftbeugung im Umkehrpunkt ≤ 0,5 | eingeschränkt |
| `kettlebell_swing` | seitlich | Hüfte | Knie-/Hüftbeugung im Umkehrpunkt ≤ 0,6; Hände oben ≥ −0,65 | geeignet |
| `hip_thrust` | seitlich | Hüfte | Knie max ≤ 130°; Schultern am Start ≥ 0,3 über den Knöcheln | geeignet |
| `push_up` Liegestütz | seitlich | Ellbogen | Rumpf max ≤ 55°; Oberarm am Start ≥ 40°; Beine min ≥ 140° | geeignet |
| `dip` | seitlich | Ellbogen | Rumpf min ≥ 45°; Oberarm im Umkehrpunkt ≥ 35° | geeignet |
| `pull_up` Klimmzug | vorn | Ellbogen | Hände am Start ≥ 0,2 über der Nase; Hüfte steigt ≥ 0,25 | geeignet |
| `lat_pulldown` Latzug | vorn | Ellbogen | Hände am Start ≥ 0,2 über der Nase | eingeschränkt |
| `bent_over_row` vorgebeugtes Rudern | seitlich | Ellbogen | Rumpf max ≤ 55°; Oberarm am Start ≥ 40° | geeignet |
| `seated_cable_row` Kabelrudern (neu) | seitlich | Ellbogen | Oberarm am Start ≥ 40°; Handhöhe Spannweite ≤ 0,45; Rumpf min ≥ 50°; Hüfte max ≤ 140° | geeignet |
| `shoulder_press` Schulterdrücken | vorn | Ellbogen | Rumpf min ≥ 55°; Hände am Start ≥ −0,4; Hände im Umkehrpunkt ≥ 0,2 über der Nase | geeignet |
| `bench_press` Bankdrücken | seitlich | Ellbogen | Rumpf max ≤ 35°; Hände min ≥ −0,15; Oberarm am Start ≥ 40°; Knie max ≤ 140° | geeignet |
| `biceps_curl` | seitlich | Ellbogen | Oberarm max ≤ 40°; Hand steigt (Spannweite ≥ 0,5); Rumpf min ≥ 55° | geeignet |
| `sit_up` | seitlich | Hüfte | Rumpf am Start ≤ 20°; Knie max ≤ 130° | geeignet |
| `crunch` | seitlich | Rumpf | wie Sit-up | geeignet |
| `jumping_jack` Hampelmann | vorn | Schulter | Hände im Umkehrpunkt ≥ 0,2 über der Nase; Hände am Start ≤ −0,4; Ellbogen min ≥ 130°; Rumpf min ≥ 55° | eingeschränkt |
| `butterfly` (neu) | vorn | Handabstand | Hände min ≥ −0,6 und max ≤ 0,5 (Brust- bis Schulterhöhe) | eingeschränkt |
| `clean_and_jerk` Umsetzen und Stoßen (neu) | vorn | Handhöhe | Hände am Start auf/unter Kniehöhe; im Umkehrpunkt ≥ 0,3 über der Nase, Ellbogen ≥ 140°; Phasen Zug → Ablage (≥ 0,5 s) → über Kopf | eingeschränkt |
| `kettlebell_clean_press` (neu) | vorn | höhere Hand | Hand im Umkehrpunkt ≥ 0,6 über der Schulter, Ellbogen ≥ 140°; Phasen unten → Ablage (≥ 0,3 s) → über Kopf | eingeschränkt |

Die Werte sind in Rumpflängen angegeben, wo nicht Grad steht.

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
| Klimmzug | Latzug | **alle** | Unvermeidbar: Der feste Sitz ist von vorn nicht sicher erkennbar, und der Bestandsablauf hebt den Körper. |
| Step-up | Ausfallschritt | nein | Der tiefere Fuß sinkt um die Kastenhöhe. |
| Kniebeuge | Ausfallschritt | **alle** | Unvermeidbar: Die Schrittstellung ist seitlich nicht verlässlich von der parallelen Stellung zu trennen. |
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

Dazu kommen die Fehlzählungen der externen Prüfung (§1): Curls unter Kabelrudern, Butterfly, Umsetzen und Stoßen,
Kettlebell Clean & Press → 0. Seitlich lehnt das Kabelrudern-Modell die Curls ab (Oberarm, Handweg, Sitz), von vorn
sind sie nicht bewertbar (Ansicht). Medizinball-Brustwurf → keine Regel.

## 7 Perspektive und Grenzen

- **2D-Bildpunkte:** Alle Signale sind Projektionen. Drehung zur Kamera verkürzt Winkel und Abstände. Die Prüfung
  streut den Kamerawinkel um ±15°, die Kamerahöhe, den Abstand und das Seitenverhältnis. Größere Drehungen sind nicht
  geprüft.
- **Seitliche Übungen:** Gemessen wird die besser sichtbare Seite. Verdeckt eine Hantelscheibe die nahe Hand, misst
  der Zähler die ferne Seite.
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
