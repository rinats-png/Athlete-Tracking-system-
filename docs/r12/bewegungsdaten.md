# Bewegungsdaten: Speicherung und langfristige Auswertung (R12.9)

Stand 20.12.2026 · Schema **49** · Format `MotionSetSummaryV1` (`v: 1`) ·
Zählung und Verdichtung `MOTION_ALGO_VERSION` 1.0.0 · Posenmodell
`pose_landmarker_lite/59929e1d` bzw. `pose_landmarker_full/4eaa5eb7`.

*Nachtrag Koordinator (Zusammenführung mit R12.5):* Der Kameramodus aus R12.5 wählt zwischen «lite» und «full».
Am Satz steht deshalb das tatsächlich geladene Modell (`poseModelId`, `POSE_MODEL_IDS`), nicht fest «lite». Der
Prüffall vergleicht beide Kennungen mit der Prüfsumme ihrer Datei. Der Feedback-Verlauf (`toPastSets`) wählt am
Satzende nur Sätze desselben Modells aus; `CameraCounter` bekommt dafür `pastMotion` (Trainingslog und laufende
Einheit, ohne Aufwärmsätze) und die Zusatzlast (`weightKg`, für `setStrain`).

Fachlogik: `src/domain/motionRecord.ts`. Schema und Migration:
`src/lib/store/schema.ts`. Ansicht: `src/features/training/MotionTrendPanel.tsx`.
Prüffälle: `tests/motionRecord.spec.ts`, `tests/storeSchema49.spec.ts`.

> Die Werte kommen aus dem Kamerazähler und den Videoanalysen. Diese sind
> **nicht gegen ein Messgerät validiert** (Entwicklungsstufen in
> `docs/r12/kamera-architektur.md`, `hantelanalyse.md`, `laufanalyse.md`,
> `sprungdiagnostik.md`). Gespeichert wird, was gemessen wurde, mit Band und
> Fassung. Eine Bewertung wird daraus nicht. Gespeichert werden weder Videos
> noch Bilder noch Körperpunkte Bild für Bild.

## 1 Entwicklungsstand

Stufen nach `docs/r12/agenten-briefing.md` (0 Konzept … 6 auf Echtgeräten
verifiziert).

| Funktion | Ort | Stufe |
|---|---|---|
| Zusammenfassung je Kamerasatz aus dem Zählergebnis | `fromCounterSummary` | 3 (künstliche Sätze) |
| Übergabe Zähler → Satz → Training | `CameraCounter` → `SetLogger` → `workoutFromSets` | 2 (Typen, Domänenprüfung; in der Oberfläche nicht durchgängig geprüft, s. §11) |
| Grenzen im Gerätespeicher (Verdichtung, Budget je Training) | `compactWorkoutsMotion` | 3 |
| Verlauf, Vergleich bei gleicher Last, Zeiträume | `motionTrend`, `compareAtLoad`, `comparePhases` | 3 |
| Frühere Sätze für das Feedback (R12.8) | `toPastSets` | 3 |
| Ansicht je Übung im Trainingslog | `MotionTrendPanel` | 3 (im Browser mit eingesetzten Daten) |
| Kalibrierung speichern | `calibrations`, `saveCalibration`, `deleteCalibration`, `keepCalibrations` | 2 (es gibt noch keinen Erzeuger, R12.7) |
| Lauf: Perspektive, Winkel, Seiten, Hälften | `withGaitProfile`, `gait.pro` | 3 |
| Hantel: je Wiederholung, Last, Stufe | `withBarPathDetail`, `barPath.repDetail/loadKg/stage` | 3 |
| Sprung als Bewegungsanalyse | `jumpEntry` in `src/domain/jump.ts`, `motionEntries` Art `jump` | 3 (Speichern auf Tipp im Sprungbildschirm, zurückgehaltene Werte als `null` mit Grund, R12.12b; `sprungdiagnostik.md` §8) |

## 2 Wo die Bewegungsdaten liegen und warum

Die Zusammenfassung eines Kamerasatzes hängt **am Satz im Trainingslog**
(`workoutSetSchema.motion`), nicht an der Plan-Erledigung und nicht in einer
eigenen Liste.

- Plan und freies Training laufen in `workoutFromSets` zusammen: ein Ort für
  beide Wege.
- Last, Tag, Übung und Satzart (Aufwärmen) stehen schon am Satz. Der Vergleich
  bei gleicher Last braucht sie.
- Trainings werden einzeln abgeglichen (`athlete_series`, je Training eine
  Zeile). Wer ein Training löscht, löscht seine Bewegungsdaten mit.
- Die Plan-Erledigung (`completion.sets`) bekommt die Bewegungsdaten nicht
  (`withoutMotion`), damit nichts doppelt liegt.
- Der Bericht an den Coach (`reportedSets`) bildet die Felder einzeln ab. Dort
  kommen keine Bewegungsdaten an (Prüffall).

Kalibrierungen liegen am Athleten (`calibrations`). Lauf, Hantel und Sprung
bleiben Einträge in `motionEntries` (seit Schema 48).

## 3 Format `MotionSetSummaryV1`

Kurze Schlüssel, weil die Daten im Gerätespeicher und in jeder Abgleichszeile
liegen. **Nicht gemessen ist `null`, nie 0.** Dauer und Tempo stammen nur aus
Wiederholungen mit belastbarer Zeit (`Rep.timed`).

### 3.1 Je Satz

| Feld | Bedeutung | Quelle |
|---|---|---|
| `v` | Fassung des Formats (1) | fest |
| `id`, `at` | Kennung, Satzende (ISO) | `CameraCounter` |
| `rule`, `unit` | Kameraregel, Einheit `deg` oder `percent` | `CounterSummary` |
| `algo` | Fassung von Zählung und Verdichtung | `MOTION_ALGO_VERSION` |
| `model` | Posenmodell mit Prüfsummenanfang | `poseModelId(geladenes Modell)` (lite oder full) |
| `stage`, `suit` | Entwicklungsstufe und Eignung des Bewegungsmodells zum Messzeitpunkt | `summary.model` |
| `fps` | tatsächliche Verarbeitungsrate (Bilder mit Winkel je s) | `summary.quality.fps` |
| `noise` | Rauschen des Rohwinkels | `summary.quality.noiseDeg` |
| `counted`, `adjust` | von der Kamera gezählt; Korrektur von Hand (−/+) | Zähler, Bildschirm |
| `setup` | Aufstellhilfe erfüllt | Bildschirm |
| `order` | was `p1`/`p2` sind: `ecc-con`, `con-ecc` oder `null` (keine Richtung) | `Rep.eccentricS` |
| `n`, `nt` | Wiederholungen; davon mit belastbarer Zeit | Zähler |
| `dur` | Dauer je Wiederholung: Mittel, SD, min, max (s) | `endT − startT` |
| `vel` | relatives Tempo: Mittel, SD, min, max (Einheit/s) | `Rep.speed` |
| `fast`, `slow` | schnellste und langsamste Wiederholung (Index, ab zwei Werten) | `Rep.speed` |
| `loss` | Tempoverlust in %, Band, «im Messfehler» | `cameraVelocityLoss` |
| `rom` | Umfang: Mittel, SD, min, max | `Rep.romDeg` |
| `romCh` | Umfang zweite gegen erste Hälfte: Differenz, 95-%-Band, `beyond`, `k` (ab drei je Hälfte) | wie `compareSections` der Laufanalyse |
| `cv` | Variationskoeffizient (%) von Dauer und Umfang, ab drei Werten | — |
| `qual` | Messzuverlässigkeit: mittlere Sichtbarkeit, häufigste Ansicht (`side`, `front`, `oblique` seit R12.2b, `unclear`), Ansichtsanteil, Median der Bilder je Wiederholung; der Verlauf fürs Feedback vergleicht nur gleiche Ansicht (`comparableView`) | `assessment.quality` |
| `skip` | nicht gezählte Zyklen je Grund (abgewiesen, nicht beurteilbar) | `summary.rejected/unassessable` |
| `feat` | Merkmale (R12.6) je Merkmal und Seite: n, Mittel, SD, Median der Unsicherheit, mittlere Qualität (≤ 40) | `condenseFeatures` |
| `lr` | links gegen rechts je Merkmal: l, r, d, u, `beyond` nur über der Summe beider Unsicherheiten (≤ 40) | `sideDifferences` |
| `reps` | Zeilen je Wiederholung (≤ 30: die ersten 20 und die letzten 10) | `repRow` |
| `cmp` | Zeilen je Wiederholung wurden für den Speicher entfernt | `compactMotion` |

### 3.2 Je Wiederholung (`reps[]`)

| Feld | Bedeutung |
|---|---|
| `i` | Index der Wiederholung (1 = erste) |
| `t` | Beginn relativ zur ersten Wiederholung (s) |
| `d` | Dauer (s); `null` ohne belastbare Zeit |
| `p1`, `p2` | erste und zweite Phase (s); Richtung steht in `order` |
| `rom`, `top`, `bot` | Umfang, Ausgangs- und Umkehrwert der Zählgröße |
| `ang` | weitere Gelenkwinkel: kleinster und größter Wert (°) |
| `v` | relatives Tempo im Rückweg; `null` ohne belastbare Zeit |
| `q` | Messqualität: Bilder, Sichtbarkeit, Ansicht, Ansichtsanteil |
| `ful` | Anteil erfüllter, messbarer Pflichtmerkmale (0–1) |
| `ft` | beobachtete Positionsmerkmale: 1 ja, 0 nein, `null` nicht messbar |
| `gap` | Erkennung unterbrochen (Lücke länger als die Glättung) |

**Nicht gemessen:** Eine eigene **Dauer der Umkehrphase** misst der Zähler
nicht. Er kennt nur den Umkehrzeitpunkt (`turnT`), und der steckt in `p1`.
Wenn der Zähler sie misst, kommt sie als neues Feld (§9).

### 3.3 Übergabe

`CameraCounter` übergibt beim Übernehmen
`onSet(reps, motion: MotionSetSummaryV1 | null)`. Die Zusammenfassung
entsteht aus `counterSummary(finishCounter(…))`. Ohne gezählte Wiederholung
oder bei einem Fehler ist sie `null`, und der Satz bekommt nur die Zahl.
`SetLogger` hängt sie an die Zeile, ein kopierter, neuer oder fortgeschriebener
Satz bekommt sie nicht. Beim Abschließen trägt `workoutFromSets` sie an den
Trainingssatz. `useWorkoutSession` bleibt unverändert: Es speichert den Zustand
des Satz-Logs als Ganzes, und die Zusammenfassung fährt darin mit.
`WorkoutEditor` («letzten Satz kopieren») kopiert sie ebenfalls nicht.

## 4 Schema 49

Migration 48 → 49 (`MIGRATIONS` in `schema.ts`): Sie setzt nur
`calibrations: []` an jeden Athleten. Alles Weitere ist **optional** und
kommt erst mit neuen Messungen.

| Was | Feld | Herkunft |
|---|---|---|
| Bewegungsdaten je Kamerasatz | `workouts[].exercises[].sets[].motion` | §3 |
| Kalibrierungen (R12.7, `CalibrationRecordV1`) | `athletes[].calibrations` (≤ 12; je Ansicht die jüngsten 3; je Tabelle ≤ 60 Schlüssel) | `keepCalibrations` |
| Lauf erweitert | `gait.pro`: Perspektive (`side`/`front`/`back`/`oblique`/`unknown`), Untergrund (`treadmill`/`outdoor`), Bildrate, je Kennzahl Wert + Band + n **oder** Grund («nicht bestimmbar»), Merkmal `floor` (unter der Messgrenze), Seitenunterschied der Schrittzeit mit Band, erste/zweite Hälfte (≤ 10) | `withGaitProfile` aus `gaitProfile.ts` (`gaitKinematics`, `gaitView`, `gaitFrontal`) |
| Hantel erweitert | `barPath.repDetail[]` je Wiederholung (`omit`-Grund `gap`/`coverage`/`truncated`, `rel`, `mv` nur mit Freigabe, `ecc`/`pause`/`con`/`dur`, `dip` {Lage, Einbruch}, `lat` in % des Wegs), `loadKg`, `stage` | `withBarPathDetail`; Wunsch aus `hantelanalyse.md` §12 |
| Sprung | `motionEntries[]` Art `jump` (Test, Bildrate, Zeitlupe, manuell, Zeitbasis, Fallhöhe, je Sprung Flug/Höhe/Kontakt/RSI mit Band, Weite, Seite, Hinweise) | Vorschlag `sprungdiagnostik.md` §8, unverändert |

Die Fassung der Lauf-, Hantel- und Sprungauswertung steht wie seit Schema 48
im Eintrag (`analysisVersion`). Bestehende Felder (`relativePct`,
`meanVelocity`, alle `gait`-Felder von 48) bleiben unverändert und werden
weiter gesetzt.

**Rückwärtsverträglichkeit**
- Ein Bestand von 48 lädt ohne Abweisung, Feld für Feld gleich (Prüffall mit
  dem Demobestand und echten Einträgen von 48).
- Beschädigte Bewegungsdaten an einem Satz kommen mit Rohwert in die
  Quarantäne (Art `workout.motion`, Kennung `athlet/training/satz`). Training
  und Satz bleiben erhalten, nur `motion` fehlt (`quarantineSetMotion` vor der
  Gesamtprüfung; `.catch(undefined)` als letzte Sicherung).
- Eine unbekannte Formatfassung (`v: 2`) wird abgewiesen und nicht verschluckt.
  Eine neue Fassung braucht eine Migration.
- Eine ältere App liest einen Bestand von 49 gar nicht (`fromNewerVersion`,
  Schreibsperre). Es geht also nichts still verloren.
- Kein Schritt der Migration verändert vorhandene Werte. Die Verdichtung (§5)
  greift nur beim Speichern eines Trainings.

## 5 Größen und Grenzen

Gemessen in `tests/motionRecord.spec.ts` (Zeichen im JSON, wie die Grenze
des Gerätespeichers zählt; Chromium: 5 242 843 Zeichen je Herkunft).

| Fall | Zeichen |
|---|---|
| typischer Kamerasatz (10 Wiederholungen, Zeilen je Wiederholung) | 2 488 |
| derselbe verdichtet (nur Satzkennzahlen) | 664 |
| schlimmster Satz (60 Wiederholungen → 30 Zeilen, 6 Winkel, 4 Merkmale je Wiederholung, 40 `feat`, 20 `lr`) | 16 956 |
| derselbe verdichtet | 6 561 |
| Einheit mit 24 Sätzen ohne Kamera | 2 031 |
| dieselbe mit 10 Kamerasätzen (mit Zeilen) | 27 021 |
| dieselbe verdichtet | 8 781 |
| Kalibrierung (Beispiel R12.7) | 323 |
| Kalibrierung, alle 5 Tabellen voll (je 60 Schlüssel) | 11 916 |
| Lauf `pro` typisch / voll (30 Kennzahlen, 10 Abschnitte) | 1 540 / 3 971 |
| Hantel `repDetail` je Wiederholung | ≈ 125 |

Echte Kennungen sind UUIDs, je Satz kommen etwa 35 Zeichen dazu.

**Grenzen**
- Zeilen je Wiederholung: höchstens 30 je Satz (die ersten 20 und die letzten
  10). Satzkennzahlen gelten über alle Wiederholungen.
- Nur die **jüngsten 20 Kamerasätze** (über alle Trainings) behalten ihre
  Zeilen je Wiederholung. Ältere behalten die Satzkennzahlen (`cmp: true`).
  Das kostet höchstens etwa 50 000 Zeichen typisch und 340 000 im schlimmsten
  Fall.
- Je Training höchstens **100 000 Zeichen** Bewegungsdaten, zum Schutz der
  Abgleichszeile (≤ 256 KB `pg_column_size`; jsonb kann gegenüber JSON-Text
  auf etwa das Doppelte wachsen). Darüber fallen zuerst die Zeilen je
  Wiederholung, dann die Zusammenfassungen der letzten Sätze. Das greift erst
  ab etwa 150 Kamerasätzen in **einem** Training, oder ab etwa 15, wenn jeder
  Satz alle 40 Merkmale trägt. Der Zähler liefert heute keine Merkmale.
- `updatedAt` bleibt beim Verdichten unverändert. Es ist eine Speicherfrage
  des Geräts und löst kein erneutes Hochladen aus.
- Kalibrierungen: insgesamt höchstens 12, je Ansicht die jüngsten 3. Das sind
  höchstens etwa 143 000 Zeichen, typisch unter 5 000.
- `motionEntries` bleibt bei höchstens 200 Einträgen (seit 48).
  `repDetail` ≤ 100 Zeilen je Hanteleintrag.

**Was das für den Speicher heißt (Rechnung aus den gemessenen Größen):**
Ohne Kamera passen weiter etwa 2 600 Einheiten (R11.7). Mit 3 Kamerasätzen
je Einheit (verdichtet etwa 4 000 Zeichen) sind es etwa 1 300. Mit 10
Kamerasätzen je Einheit (etwa 8 800 Zeichen) sind es etwa 590. Die Hantel
kann im theoretisch schlimmsten Fall (200 Einträge mit je 100 Wiederholungen)
etwa 2,5 Mio. Zeichen belegen. Realistisch (unter 15 Wiederholungen je
Eintrag) sind es unter 400 000. Eine neue Vorwarnung gibt es **nicht** (A15
ist zurückgestellt). Bei vollem Speicher greift die bestehende Meldung.

## 6 Abgleich (Supabase)

| Daten | Weg | Grenze |
|---|---|---|
| `motion` am Satz | im Training, Zeile `athlete_series` (Art `workout`) | 256 KB je Zeile, s. Budget |
| `calibrations` | im Athletendokument (`athlete_documents`, `stripSeries` behält sie) | 8 MB je Dokument |
| `gait.pro`, `barPath.repDetail`, `jump` | in `motionEntries` im Athletendokument | 8 MB |

Keine Servermigration nötig. jsonb nimmt die neuen Felder ohne Änderung auf,
RLS bleibt wie sie ist, eine neue Tabelle gibt es nicht. Zusammenführen:
Das neuere `updatedAt` gewinnt, bei Gleichstand bleibt der lokale Stand. Der
Server kann also mehr Zeilen je Wiederholung halten als das Gerät, ohne dass
das hin und her schaukelt.

**Vorschlag an den Betreiber (nicht umgesetzt):**
1. Auf einer Testdatenbank einmal `pg_column_size(payload)` für ein Training
   mit 10 Kamerasätzen messen und das Budget von 100 000 Zeichen bestätigen
   oder anpassen.
2. Bei viel Kameranutzung später eine eigene Reihe `motion` in
   `athlete_series`, damit Bewegungsdaten die Trainingszeile nicht vergrößern.
   Das wäre eine Servermigration und braucht Freigabe.
3. Datenschutz (A13): Die Zusammenfassungen gehen mit dem Kontoabgleich an
   den eigenen Server (im Profil abschaltbar, nur Zahlen, keine Bilder). Das
   sollte die Datenschutzerklärung nennen. Ob das zur Regel «keine
   automatische Übertragung nach außen» passt, muss der Betreiber bestätigen.
   Der eigene Kontoabgleich war bisher nicht «außen».

## 7 Langfristige Auswertung

Alle Funktionen sind rein und stehen in `motionRecord.ts`. Sie liefern Zahlen
und Richtung, keine Wertung.

- `motionHistory(workouts)`: alle Kamerasätze, ältester zuerst. Doppelte
  Kennungen zählen einmal. Last 0 heißt «nicht erfasst» (`null`).
- `comparableKey`: Vergleichbar ist nur **gleiche Regel, gleiche Einheit,
  gleiche Zählfassung, gleiches Posenmodell, gleiche Ansicht** (seitlich, von
  vorn, schräg; «unklar» ist eine eigene Reihe). Ändert sich eines davon,
  beginnt eine neue Reihe. Die Ansicht kam mit R12.18 dazu: Winkel im Bild
  hängen von ihr ab, ein schräger Satz hieß in der Reihe seitlicher Sätze
  sonst «niedriger». Der Feedback-Verlauf (`toPastSets`) vergleicht ebenso nur
  gleiche Ansicht.
- `metricOf`: Umfang, Dauer, relatives Tempo (Mittel mit 95-%-Band
  1,96·SD/√n), Variationskoeffizient von Dauer und Umfang.
- `motionTrend`: jüngster gegen den vorigen vergleichbaren Satz. Eingeordnet
  wird gegen den typischen Fehler der Reihe (`typicalErrorOfSeries`,
  `judgeChange` aus `change.ts`, Regel 7), so wie `workoutSummary` es für den
  geschätzten 1RM macht. Unter vier Werten heißt es «Messfehler unbekannt».
  Die Richtung ist neutral: `higher`, `lower`, `within_noise`, nie besser
  oder schlechter.
- `compareAtLoad`: derselbe Verlauf, nur über Sätze mit gleicher Last
  (Toleranz wählbar). Aufwärmsätze zählen nicht.
- `comparePhases`: zwei Zeiträume (Blöcke, Wochen), Mittel gegen Mittel. Der
  typische Fehler wird mit √((1/nA + 1/nB)/2) skaliert. Mit je einem Satz ist
  das genau der Einzelvergleich.
- `motionOverview`: je Regel Umfang, Dauer und Gleichmäßigkeit (CV der
  Dauer) des jüngsten Satzes, mit Band und Zahl der Sätze. Grundlage der
  Ansicht.
- `toPastSets`: frühere Sätze derselben Regel für den Vergleich im Feedback
  (R12.8, `PastSet` aus `domain/feedback/history.ts`), neueste zuerst und in
  der Anzahl begrenzt.

**Ansicht** (Trainingslog, Feld «Bewegung aus der Kamera»): Sie erscheint nur
mit Kamerasätzen und zeigt höchstens 8 Übungen. Je Übung stehen dort Name,
Zahl der Sätze, Datum, Umfang ± Band, Dauer ± Band und Schwankung. Eine
Veränderung erscheint nur als «höher/niedriger als im vergleichbaren Satz
davor» mit der Schwelle, ab der sie erkennbar ist, sonst als «im Messfehler».
Es gibt keine Schwellen, keine Urteile und keine Empfehlungen. Die Texte gibt
es in allen 8 Sprachen.

## 8 Abhängigkeiten von zurückgestellten Entscheidungen

Der Auftrag nennt sie A4/A5. In `docs/r11/offene-entscheidungen.md` heißen
sie **A14** und **A15**.

- **A14 IndexedDB als Hauptspeicher:** Wird sie entschieden, ziehen
  Bewegungsdaten unverändert mit. Dann können die Grenzen aus §5 großzügiger
  werden (mehr Sätze mit Zeilen, gröberes Budget). Bis dahin gelten die
  Grenzen aus §5.
- **A15 Vorwarnung:** Es gibt keine neue Warnung. Kamerasätze füllen den
  Speicher schneller (§5). Das stützt die Entscheidung, ersetzt sie aber
  nicht.
- **A13 Datenschutzerklärung:** s. §6, Vorschlag 3.

## 9 Weg zu Schema 50

- Format je Kamerasatz: Für eine neue Fassung wird `v: 2` neben `v: 1`
  angelegt (Union), dazu eine Migration, die `v: 1` liest. Alte Sätze bleiben
  lesbar, und der Verlauf vergleicht nur gleiche Fassungen (`comparableKey`
  über `algo`).
- Kandidaten: Dauer der Umkehrphase (wenn der Zähler sie misst), Merkmale aus
  R12.6 (sobald `CameraCounter` sie liefert, ist `features` in
  `MotionExtras` schon vorgesehen), eigene Reihe `motion` beim Abgleich (§6).
- Lauf, Hantel, Sprung: Weitere Felder kommen optional in `gait.pro`,
  `barPath` oder `jump`. Kennungen und Gründe sind Zeichenketten, neue
  Kennzahlen bleiben also ohne Schemaänderung lesbar.
- `MOTION_ALGO_VERSION` gehört fachlich zum Zähler. Vorschlag: Die Konstante
  zieht nach `repCounter.ts`, sobald dessen Besitzer zustimmt.

## 10 Was nicht gespeichert wird

Kein Video, keine Bilder, keine Körperpunkte Bild für Bild, keine Winkel- oder
Geschwindigkeitskurven, keine Hantelbahn. Es gibt keine automatische
Übertragung außer dem bestehenden, abschaltbaren Kontoabgleich (§6).

## 11 Prüffälle

- `tests/motionRecord.spec.ts` (Fachlogik): Abbildung, Lücke → `null`, über
  30 Wiederholungen, Merkmale und Seiten, Übergabe Satz-Log → Training,
  Verdichtung, Budget, Größen, Verlauf, gleiche Last, Zeiträume, Überblick,
  frühere Sätze für das Feedback, Kalibrierung, Hantel 49, Lauf 49, Sprung,
  Prüfsumme des Posenmodells.
- `tests/storeSchema49.spec.ts` (4 Fachlogik, 2 Oberfläche): Migration mit
  echtem Altbestand, Quarantäne, Export und erneutes Lesen, Abgleichszeile und
  Coach-Bericht; Stand 48 im Gerät; Ansicht im Trainingslog mit Band und
  Einordnung.
- **Lücke:** Die Übergabe Kamera → Satz ist in der Oberfläche nicht
  durchgängig geprüft. Der Prüfstand mit künstlicher Kamera zeigt keine
  Person, also wird nichts gezählt. Geprüft ist sie über die Typen und auf
  Domänenebene.
