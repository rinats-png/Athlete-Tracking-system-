# Automatisches Technikfeedback (R12.8)

Stand: R12.8.

**Entwicklungsstufen:**
- Engine (`src/domain/feedback/`): **Stufe 3, synthetisch geprüft.** Geprüft an Wiederholungen mit bekannten Zahlen
  und an der räumlichen Strichfigur (`tests/motionModelsSynth.ts`) durch Zähler und Engine.
- Oberfläche (`src/features/workout/feedback/`): **Stufe 2, implementiert.** Schalter, Vorgaben, Zusammenfassung und
  Übernahme ins Satz-Log sind mit Chromiums künstlicher Kamera geprüft. Das ist ein Testbild ohne Person. Färbung,
  Spur und Hinweise über einem echten Körper sind nicht geprüft.

Mit echten Aufnahmen (Stufe 4), gegen Referenzmessungen (Stufe 5) oder auf Echtgeräten (Stufe 6) ist nichts geprüft.
Ein Hinweis, der an einer Strichfigur richtig kommt, ist nicht real validiert.

Code: `src/domain/feedback/` (rein), Oberfläche `src/features/workout/feedback/`, Einhängepunkt
`src/features/workout/CameraCounter.tsx`. Texte: `feedback.*` in `src/i18n/<sprache>.extra.json` (8 Sprachen).
Prüffälle: `tests/feedback.spec.ts` (ohne Bau) und `tests/feedbackUi.spec.ts` (eigener Bau, künstliche Kamera).

## 1 Was die Engine sagt – und was nicht

Drei Ebenen, getrennt wie im Vertrag `src/domain/biomech/types.ts`:

| Ebene | Inhalt | Beispiel | Bedingung |
|---|---|---|---|
| **Aufnahme** | Warum nicht ausgewertet werden kann | «Kamera bitte weiter seitlich positionieren.» | aus dem Bewegungsmodell (R12.2) bzw. der Helligkeit, über zwei Zyklen bzw. zwei Sekunden bestätigt |
| **Beobachtung** | Veränderung gegen eine **eigene** Referenz (Satzbeginn, frühere Einheit) | «Bewegungsumfang gegenüber dem Satzbeginn reduziert.» | über dem Messfehler (Regel 7), Mindestqualität, zwei Wiederholungen in Folge |
| **Fachliches Technikurteil** | Abgleich mit einer Regel aus einer Quelle | «Tiefe nach IPF-Wettkampfregel: in 2 Wiederholungen in Folge nicht erreicht (Schätzung aus dem Bild).» | Kriterium mit Quelle und Prüfstatus; ungeprüft **nur im Vorschaubau** (Regel 11) |

Die Engine stellt keine Diagnose. Sie sagt nichts über Verletzungsrisiko und kennt keine Idealwinkel. Sie sagt nie
«falsch». Ein Text beschreibt, was gemessen wurde. Liegt ein Wert nur knapp über dem Messfehler, sagt der Text
«vermutlich … – knapp über dem Messfehler». Ein Technikurteil ist immer als «Schätzung aus dem Bild» gekennzeichnet.

## 2 Hinweiskatalog

Daten in `src/domain/feedback/catalog.ts` (`HINT_CATALOG`). Jeder Eintrag hat Kennung, Auslöser, Mindestqualität,
Bedingung «über dem Messfehler», Bestätigung, Ruhezeit, Priorität, Konfliktgruppe, Kanäle, Zeitpunkte, Stufe und
Begründung.

| Kennung | Art | Auslöser (Quelle) | Bestätigung | Mindestqualität / Messfehler | Kanäle | Zeitpunkte | Prio · Gruppe | Ruhezeit | Stufe |
|---|---|---|---|---|---|---|---|---|---|
| `capture.light` | Aufnahme | Bildhelligkeit < 45/255 (Grenze der Aufstellhilfe, Bestand R11) | 2 s ohne Unterbrechung | – / – | Bild, Ton, Sprache | Satz, Pause, danach | 90 · capture.light | 20 s | 3 |
| `capture.viewSide` / `capture.viewFront` | Aufnahme | Zyklen «nicht bewertbar: Ansicht» (Bewegungsmodell, `VIEW_CONFLICT_SHARE` 0,6) | 2 Zyklen in Folge | – / – | Bild, Ton, Sprache | Satz, Pause, danach | 85 · capture.view | 20 s | 3 |
| `capture.visibility` | Aufnahme | Zyklen «verdeckt» oder «Erkennung unsicher» (`MIN_MEAN_VISIBILITY` 0,6), oder gezählte Wiederholung ohne belastbare Zeit (`MAX_TIMED_GAP_S`); genannt werden die Punkte der nicht messbaren Merkmale bzw. des Zählwinkels | 2 in Folge | – / – | Bild, Ton, Sprache | Satz, Pause, danach | 80 · capture.visibility | 20 s | 3 |
| `capture.fewFrames` | Aufnahme | Zyklen «zu wenige Bilder» (`MIN_CYCLE_FRAMES` 4) | 2 Zyklen in Folge | – / – | Bild, Ton, Sprache | Satz, Pause, danach | 70 · capture.frames | 20 s | 3 |
| `obs.tempoSlower` | Beobachtung | Tempo (Grad/s im konzentrischen Weg) unter dem der schnelleren der ersten zwei Wiederholungen, Verlust > Fehlerband von `cameraVelocityLoss`; **nur, wenn der Umfang dieser Wiederholungen im Messfehler bleibt** (§2.3) | 2 Wdh in Folge | 0,6 / ja | Bild, Ton, Sprache | Satz, Pause, danach | 40 · obs.tempo | einmal je Satz | 3 |
| `obs.romReduced` | Beobachtung | Umfang des Zählwinkels kleiner als am Satzbeginn (Mittel Wdh 1–2), \|Δ\| > u(Referenz) + u(Wdh); auch aus `RepFeatures` (R12.6, Familie «rom») und `Observation` (Referenz Satzbeginn) | 2 Wdh in Folge | 0,6 / ja | Bild, Ton, Sprache | Satz, Pause, danach | 38 · obs.rom | einmal je Satz | 3 |
| `obs.sideDiff` | Beobachtung | Merkmal links und rechts derselben Wiederholung, \|R − L\| > uL + uR, beide Seiten mit Mindestqualität (nur aus R12.6; die Zählung sieht eine Seite) | 2 Wdh in Folge | 0,6 / ja | Bild, Ton, Sprache | Satz, Pause, danach | 35 · obs.side | einmal je Satz | 3 |
| `obs.romIncreased` | Beobachtung | wie «reduziert», andere Richtung | 2 Wdh in Folge | 0,6 / ja | Bild | Pause, danach | 30 · obs.rom | einmal je Satz | 3 |
| `obs.romLowerThanBefore` / `…HigherThanBefore` | Beobachtung | Satzmittel des Umfangs gegen den letzten früheren Satz derselben Regel, Einheit und Ansicht; Urteil über `judgeChange` (`domain/change.ts`) mit dem eigenen Messfehler der Reihe | ≥ 3 Wdh mit Mindestqualität, ≥ 4 Werte für den Messfehler | 0,6 / ja | Bild | Pause, danach | 20 · obs.romBefore | einmal je Satz | 3 |
| `obs.tempoLowerThanBefore` / `…HigherThanBefore` | Beobachtung | wie oben für das Tempo | wie oben | 0,6 / ja | Bild | Pause, danach | 20 · obs.tempoBefore | einmal je Satz | 3 |
| `tech.<Kriterium>` | Technikurteil | Merkmal des Kriteriums (`TechniqueCriterion.feature`) in Folge «nicht erreicht»; heute nur `tech.ipf_squat_depth` (Kniebeuge, IPF-Wettkampfregel, **ungeprüft**) | 2 Wdh in Folge | 0,6 / Ja-Nein-Merkmal, immer «Schätzung» | Bild, Sprache | Satz, Pause, danach | 25 · tech.<Merkmal> | einmal je Satz | 3 |

### 2.1 Parameter und ihre Begründung

Alle Zahlen sind **Gestaltungs- oder Erkennungsparameter**. Keine ist eine Norm über Menschen.

| Parameter | Wert | Art | Begründung |
|---|---|---|---|
| `MIN_OBSERVATION_QUALITY` | 0,6 | Erkennungsparameter (Bestand) | Dieselbe Grenze, unter der das Bewegungsmodell einen Zyklus «nicht bewertbar» nennt (`MIN_MEAN_VISIBILITY`, R12.2, nicht vermessen). Gilt bis R12.6 eine eigene begründet auch für `FeatureValue.quality`. |
| `CONFIRM_REPS` | 2 | Gestaltung | Eine einzelne Wiederholung kann ein Ausreißer der Erkennung sein. Bei drei Wiederholungen käme der Hinweis in üblichen Sätzen (die ersten zwei sind die Referenz) erst am Satzende. |
| `LIGHT_HOLD_S` | 2 s | Gestaltung | Ein kurzer Schatten (Arm vor dem Gesicht, Drehung) soll keinen Hinweis auslösen. |
| `CAPTURE_COOLDOWN_S` | 20 s | Gestaltung | Ein anhaltendes Aufnahmeproblem kommt höchstens alle 20 s wieder. |
| `MIN_GAP_S` | 8 s | Gestaltung | Eine Wiederholung dauert meist 2–4 s, ein gesprochener Hinweis 2–3 s. So liegen mindestens zwei Wiederholungen dazwischen. |
| `MAX_IN_SET` | 2 | Gestaltung (Hintergrund §12) | Höchstens zwei Hinweise während eines Satzes, alles Weitere in der Zusammenfassung. |
| `HINT_DISPLAY_S` | 4 s | Gestaltung | Lesezeit eines kurzen Satzes. |
| `UNCERTAIN_FACTOR` | 2 | Gestaltung (nur Formulierung) | Über dem Messfehler, aber höchstens das Doppelte: «vermutlich». Entscheidet nicht über das Ob. |
| `HISTORY_MIN_REPS` | 3 | Gestaltung | Ein Satzmittel statt eines Einzelwerts. |
| Belastungsklassen | §4 | Übungsart | ohne Lastgrenze, weil keine belegte vorliegt |

### 2.2 Messfehler

- **Umfang je Wiederholung:** u = max(1, 2 × Rauschen des Rohwinkels) (`counterQuality().noiseDeg`). Der Umfang ist
  die Differenz zweier geglätteter Einzelwerte, also zweimal das Rauschen. Mindestens 1 kommt aus der Rundung von
  `romDeg`. Das ist eine **Untergrenze**: Fehler der Posenerkennung selbst (Gelenkmitten, Perspektive) kommen hinzu.
  Die Zusammenfassung schreibt deshalb «mindestens ± u».
- **Referenz Satzbeginn:** Mittel der ersten zwei Wiederholungen mit Mindestqualität. Die Unsicherheit ist
  mindestens die halbe Spannweite der beiden. Streuen schon die ersten zwei, ist eine kleinere spätere Abweichung
  nicht belegbar.
- **Über dem Messfehler:** \|Δ\| > u(Referenz) + u(Wiederholung). Die Werte werden linear addiert, nicht im Quadrat.
  Das ist vorsichtig: lieber eine Abweichung zu wenig als eine erfundene.
- **Tempo:** Fehlerband `cameraVelocityLoss().bandPct` des Bestands (künstliche Prüfung mit gemessenen Bildabständen
  und Rauschen, R11.9). Ohne Band gibt es keine Aussage.
- **Seiten:** uL + uR aus dem Vertrag (`FeatureValue.u`).
- **Frühere Einheiten:** nur über `judgeChange` mit `typicalErrorOfSeries` (ab vier Werten, `DETECTION_FACTOR`).
  Es gibt keine zweite Schwelle. Unter vier Werten steht `unknown_error`, und es gibt keinen Hinweis.
- **Ohne bekanntes Rauschen** (null) gibt es keine Beobachtung des Umfangs.

### 2.3 Tempo und Umfang hängen zusammen

Das Tempo der Zählung ist eine Winkelgeschwindigkeit (Grad/s). Wird der Umfang kleiner, sinkt sie auch bei gleicher
Dauer. Die Strichfigur hat das gezeigt: flacher werdende Liegestütze mit gleicher Dauer lösten zuerst
«Bewegung deutlich langsamer» aus. Deshalb gilt «langsamer» nur an Wiederholungen, deren Umfang **nachweislich im
Messfehler** des Satzbeginns liegt. Sonst lassen sich Tempo und Umfang nicht trennen, und es gibt keinen
Tempohinweis. Die Zusammenfassung zeigt beide Messwerte trotzdem. Prüffall: «Umfang und Tempo zugleich kleiner».

## 3 Planungsregeln (`plan.ts`)

`planHints(state, candidates, ctx)` ist deterministisch: gleiche Eingabe, gleiche Ausgabe, unabhängig von der
Reihenfolge der Kandidaten. Es gibt keine Uhr und keinen Zufall. Die Kandidaten werden nach Priorität und dann nach
Kennung sortiert. Für jeden Kandidaten gelten diese Prüfungen der Reihe nach. Die erste, die nicht erfüllt ist,
hält ihn mit Grund zurück (`HeldHint.reason`):

1. `unknown`: die Kennung steht nicht im Katalog, oder das Kriterium wurde nicht übergeben.
2. `unconfirmed`: zu wenige Wiederholungen bzw. Zyklen in Folge, oder zu wenige Sekunden.
3. `quality`: die Mindestqualität der belegenden Messung fehlt. «Unbekannt» zählt nicht als erfüllt.
4. `withinError`: der Kandidat liegt nicht über dem Messfehler (wo verlangt).
5. `unreviewed`: ein Technikurteil ohne Prüfstatus «geprüft» außerhalb des Vorschaubaus.
6. `moment`: der Hinweis gehört nicht in diesen Zeitpunkt, z. B. ein Vergleich mit früher während des Satzes.
7. `heavy`: im Satz einer schweren Übung kommen nur Aufnahme- und Sicherheitshinweise (§4).
8. `captureFirst`: liegt im Satz ein Aufnahmeproblem an, schweigen Beobachtungen und Urteile, weil ihre Daten dann
   nicht belastbar sind.
9. `conflict`: je Konfliktgruppe gibt es einen Hinweis. Im Satz und in der Pause kommt keine andere Kennung
   derselben Gruppe, solange die Ruhezeit der zuletzt gezeigten läuft. Nie «kleiner» und danach «größer».
10. `cooldown`: derselbe Hinweis kommt nicht innerhalb seiner Ruhezeit.
11. `noChannel`: kein eingeschalteter Kanal.
12. `gap` / `limit`: höchstens ein Hinweis je Aufruf, 8 s Abstand, im Satz höchstens zwei.

**Nach dem Satz** (Zusammenfassung) gelten 7, 8 und 10–12 nicht. Dort steht alles, was belegt ist, je
Konfliktgruppe einmal, nach Priorität, nur als Bild.

Die Erkennung (`detect.ts`) liefert dafür Kandidaten mit Belegen. «Bestätigt» heißt: die Bedingung gilt an den
**letzten** Wiederholungen bzw. Zyklen ohne Unterbrechung. Eine Wiederholung ohne Abweichung beendet die Folge.
Aus mehreren Quellen für den Umfang (Zählwinkel, Merkmale, Beobachtungen) gewinnt die stärkste Belegung, damit nie
«kleiner» und «größer» zugleich vorliegen.

## 4 Schwere Übungen (`strain.ts`)

KYDON kennt die relative Last eines Kamerasatzes nicht verlässlich. Es gibt kein gemessenes 1RM je Übung und keinen
%-Bezug im Kamerazähler. Eine Grenze wie «ab x % 1RM» wäre ohne geprüfte Quelle erfunden. Darum entscheidet, wie im
Auftrag vorgesehen, **im Zweifel die Übungsart**, und zwar vorsichtig:

| Klasse | Regeln | Belastung |
|---|---|---|
| `freeLoad` (freie Last in der Hand, auf dem Rumpf, über dem Kopf, vom Boden) | back_squat, front_squat, deadlift, hip_hinge, lunge, thruster, hip_thrust, bench_press, shoulder_press, bent_over_row, biceps_curl, clean_and_jerk, kettlebell_clean_press | immer schwer |
| `ballistic` (Sprung, Abfangen) | kettlebell_swing, squat_jump | immer schwer |
| `guided` (Kabel, Maschine) | lat_pulldown, seated_cable_row, butterfly | normal |
| `bodyweight` | push_up, dip, pull_up, sit_up, crunch, jumping_jack | normal; mit Zusatzlast (`weightKg > 0`) schwer |

Eine unbekannte Regel gilt als schwer. Herabstufen lässt sich eine Klasse nicht. Ein Prüffall verlangt einen
Eintrag für jede Regel in `CAMERA_EXERCISES`.

## 5 Technikurteile und Prüfstatus

Ein Technikurteil entsteht nur aus einem `TechniqueCriterion` mit Quelle im Regelkatalog der Kamera
(`src/data/cameraExercises.ts`). Es trägt dessen Prüfstatus. Heute gibt es genau eines: `ipf_squat_depth`
(Wettkampfregel des Kraftdreikampfs, **ungeprüft**). Es ist sichtbar nur im Vorschaubau
(`VITE_TRAINING_PLAN=preview`) und nur, wenn die Aufstellhilfe erfüllt war (`criteriaForSession`). Im Bild und in
der Zusammenfassung trägt es den Hinweis «Regel ungeprüft · Vorschau». Im Live-Bau hält die Planung es zurück
(`unreviewed`). Der feste Katalog enthält kein Technikurteil.

## 6 Eingänge

- **Bestand (heute):** `Rep` (Umfang, Dauer, Phasen, Tempo, Merkmale, Bewertung des Bewegungsmodells),
  `SkippedCycle` (nicht gezählt mit Grund), `counterQuality().noiseDeg`, `cameraVelocityLoss()`, die Helligkeit aus
  der Oberfläche.
- **Optional aus R12.6/R12.7:** `repFeatures` (`RepFeatures[]`) und `observations` (`Observation[]`), als `unknown`
  übergeben. `contract.ts` prüft sie zur Laufzeit gegen den Vertrag. Ungültige Einträge werden einzeln verworfen und
  gezählt (`issues`), der Rest bleibt nutzbar. Zur Übersetzungszeit prüft `CONTRACT_COMPLETE`, dass die Engine
  jede Einheit, jeden Grund, jede Referenz und jede Seite des Vertrags kennt. Welche Merkmalskennung welche Familie
  hat («rom», «sideDiff»), kommt als `families` aus dem Merkmalskatalog von R12.6. Ohne Eintrag gibt es keinen
  Hinweis aus diesem Merkmal.
- **Frühere Einheiten (R12.9):** eigener kleiner Eingabetyp `PastSet` (Datum, Regel, Einheit, Ansicht, je
  Wiederholung Dauer, Umfang, Tempo). `history.ts` rechnet nur. Speichern und Lesen übernimmt R12.9.

## 7 Oberfläche

- **Überlagerung** (`CameraFeedback.tsx`), eine eigene Fläche über dem Bild:
  - Gelenke nach Erkennungsqualität: gut erkannt (≥ 0,6, `--k-signal-ok`), unsicher (≥ 0,5, `--warning`), nicht
    erkannt (Ring, `--ink-muted`).
  - Die Punkte des gezeigten Hinweises sind hervorgehoben (`--k-signal-note`).
  - Bewegungsspur der Punkte der Zählgröße (1,2 s).
  - Auf Wunsch der Winkel im Bild, auf 5° gerundet, beschriftet «≈ x° im Bild».
  - Der Hinweis erscheint 4 s als kurzer Satz.
- **Schalter** (Knopf neben «Schließen»): Markierungen im Bild (an), Winkel (aus), Ton (aus), Sprache (aus),
  Zusammenfassung (an). Gespeichert wird je Gerät unter `kydon.feedback.v1`. Die Sprache nutzt `speak()` und folgt
  damit dem Ansagenschalter des Trainings. Der Ton sind zwei kurze 440-Hz-Töne, anders als der Zählton. Bei
  schweren Übungen erklärt das Panel die Stille im Satz.
- **Zusammenfassung** (`SetFeedbackSummary.tsx`) nach «Satz fertig», vor der Übernahme ins Satz-Log:
  - je Wiederholung Dauer, Umfang und Tempo in % des Satzbeginns, markiert nur über dem Messfehler;
  - Bezug und Messfehler des Umfangs;
  - Tempoverlust mit Fehlerband;
  - die Hinweise mit Messwerten;
  - nicht Gezähltes je Grund;
  - frühere Einheiten, sobald übergeben.

  «Übernehmen · n» trägt die Zahl ein wie bisher «Satz fertig». Ist die Zusammenfassung abgeschaltet, übernimmt
  «Satz fertig» direkt.
- **Einhängepunkt in `CameraCounter.tsx`** (Datei von R12.5/R12.17, 15 Zeilen dazu, 3 geändert):
  - ein Import;
  - Stufe `'summary'`;
  - `useRef`/`useState` für Handle und Zusammenfassung;
  - je Bild `feedback.current?.frame(lm, v, now / 1000)` während des Zählens;
  - `finish()` zeigt die Zusammenfassung, wenn sie eingeschaltet ist;
  - Darstellung von `CameraFeedback` (beim Zählen) und `SetFeedbackSummary`.

  Sonst ist am Zähler nichts geändert.
- **Gespeichert** wird nichts außer den Schaltern: kein Bild, keine Körperpunkte, keine Hinweise.

## 8 Prüfung

- `tests/feedback.spec.ts`, ohne Bau (`KYDON_NO_SERVER=1`): 34 Fälle. Sie decken ab:
  - Katalog vollständig;
  - Belastungsklasse je Regel;
  - Bestätigung über zwei Wiederholungen, Unterbrechung, im Messfehler kein Hinweis, Referenzstreuung;
  - ohne Rauschen keine Beobachtung, «vermutlich», unter Mindestqualität kein Hinweis;
  - Tempo mit und ohne Fehlerband; Aufnahme (Ansicht, Sichtbarkeit mit Körperteilen, Bildzahl, Licht);
  - Seiten, Merkmale und fremde Beobachtungen, Konflikt der Richtungen, Vertragsprüfung;
  - Technikurteil; Determinismus, Ruhezeit, Konflikt, Aufnahme zuerst, Qualität und Messfehler in der Planung;
  - Abstand und Grenze, Kanäle, Stille bei schweren Übungen, Vorschausperre;
  - Zusammenfassung, Umfang und Tempo zugleich; frühere Einheiten;
  - Texte in 8 Sprachen mit gleichen Platzhaltern, kein «falsch»;
  - drei Durchläufe mit der Strichfigur: gleichmäßige und flacher werdende Liegestütze, flacher werdende
    Kniebeugen als schwere Übung.
- `tests/feedbackUi.spec.ts`, eigener Bau, künstliche Kamera: 2 Fälle. Markierungen abschaltbar, Ton und Sprache von
  Haus aus aus, Zusammenfassung erscheint und übernimmt; ist sie abgeschaltet, übernimmt «Satz fertig» direkt.
- Bestand gegen denselben Bau unverändert grün: `tests/cameraFake.spec.ts` und `tests/workout.spec.ts`, 19 Fälle.

## 9 Grenzen

- Alles beruht auf der Posenerkennung im Bild. Winkel sind Bildwinkel. Perspektive, Kleidung und Licht gehen ein.
  Der Messfehler des Umfangs ist eine Untergrenze aus dem Rauschen, nicht vermessen.
- Die Referenz ist der Satzbeginn. Wer absichtlich mit Teilwiederholungen beginnt, bekommt «größer».
- Das Tempo ist Grad/s im Bild. Zwischen Tagen ist es nur mit gleicher Ansicht und eigenem Messfehler vergleichbar
  (§2.2).
- Seitenunterschiede gibt es erst mit Merkmalen links und rechts (R12.6). Die Zählung allein sieht eine Seite.
- Die schwere Übung richtet sich nach der Übungsart. Die Zusatzlast bei Körpergewichtsübungen wird heute nicht
  übergeben (§11).
- Die bestehende Tiefenansage des Zählers im Vorschaubau («… Tiefe nach Wettkampfregel nicht erreicht») läuft
  weiter über `CameraCounter` und nicht über die Planung der Engine. Seit R12.5 fragt sie aber die Belastungsklasse
  (`setStrain`) ab und schweigt bei schweren Übungen im Satz; das Urteil steht dann in der Zusammenfassung (§11).
- Während die Zusammenfassung offen ist, läuft die Kamera weiter. Die Satzpause im Satz-Log beginnt erst mit
  «Übernehmen» (§11).

## 10 Was eine fachliche Freigabe braucht

- **Technikurteile:** je Kriterium eine Prüfung durch eine Fachperson:
  - Quelle im Volltext gelesen;
  - Annäherung im Bild gegen die Regel bewertet (z. B. Gelenkmitte statt Oberseite der Beine);
  - Grenzen benannt;
  - Prüfstatus `reviewed` mit Name, Datum und Notiz.

  Erst dann erscheint ein Urteil im Live-Bau.
- **Beobachtungen:** keine Freigabe als Regel nötig, weil sie nur Messwerte gegen eine eigene Referenz sind. Vor
  Stufe 4 braucht es aber reale Aufnahmen je Übung, um den tatsächlichen Messfehler des Umfangs zu bestimmen. Heute
  ist er eine Untergrenze. Die Tempo-Band-Simulation muss mit echten Wiederholungen verglichen werden.
- **Belastungsklassen und «schwer»:** bestätigt oder ersetzt durch eine Trainingsfachperson. Eine Lastgrenze braucht
  eine Quelle.
- **Parameter** aus §2.1 (Bestätigung, Abstand, Grenze, Ruhezeit): Erprobung mit Athletinnen und Athleten, ob die
  Hinweise im Satz helfen oder stören. Heute sind es Gestaltungsparameter.
- **Sicherheitshinweise** (`kind: 'safety'`): als Art vorgesehen, aber kein Eintrag. Jeder bräuchte Quelle,
  Evidenzangabe und Prüfstatus wie eine Trainingsregel.

## 11 Offen und abhängig

- **R12.6 (Merkmale):** in der Satzzusammenfassung verdrahtet (Koordinator): `CameraCounter` gibt `RepFeatures`,
  `setObservations(…, 'setStart')` und `FEATURE_FAMILIES` an `setSummaryFor`. Im laufenden Satz (Überlagerung) noch
  nicht. Ursprünglicher Punkt: `RepFeatures`, `Observation` und den Merkmalskatalog mit Familien («rom», «sideDiff») an
  `detectHints` übergeben. Die Engine ist darauf vorbereitet und prüft gegen den Vertrag. Beobachtungen gegen die
  Kalibrierung (R12.7) werden für den Umfang heute nicht genutzt, für Seiten schon.
- ~~**R12.9 (Bewegungsdaten):** frühere Sätze als `PastSet` laden und als `history` übergeben.~~ Verdrahtet
  (Koordinator, nach dem Merge von R12.9): SetLogger gibt `pastMotion` (Trainingslog und laufende Einheit, ohne
  Aufwärmsätze) an `CameraCounter`; am Satzende wählt `toPastSets` Sätze derselben Regel, Zählfassung und desselben
  geladenen Posenmodells, `setSummaryFor` übergibt sie als `history`. In der Oberfläche nicht durchgängig geprüft:
  Die künstliche Kamera zeigt keine Person, also entsteht kein gezählter Satz.
- ~~**Zusatzlast:**~~ Verdrahtet: SetLogger gibt das Gewicht des Satzes als `weightKg` an `CameraCounter` und
  `CameraFeedback`; `setStrain({ ruleId, weightKg })` macht Körpergewicht mit Zusatzlast zu «schwer».
- **Tiefenansage im Satz:** Vorschlag an R12.5: die bestehende Kriterienansage im Zähler über die Engine leiten,
  damit sie bei schweren Übungen im Satz schweigt und in die Zusammenfassung geht.
- **Satzpause und Kamera:** Vorschlag: die Zusammenfassung in die Satzpause verlegen (SetLogger/RestRing), damit die
  Pausenuhr mit dem Satzende beginnt, und die Kamera mit der Zusammenfassung beenden. Beides braucht Eingriffe in
  fremde Dateien.
- **Profil-Einstellung:** die Schalter gibt es heute im Kamerabild (je Gerät), nicht unter Mehr → Einstellungen.

## 12 Hintergrund (Literatur, keine Zahl daraus abgeleitet)

Die Begrenzung auf wenige Hinweise im Satz und die Zusammenfassung danach stützen sich auf Befunde der
Motorik-Lernforschung. Häufige Rückmeldung nach jedem Versuch hilft während der Übung, kann aber das Behalten
verschlechtern. Zusammengefasste Rückmeldung nach einer Folge von Versuchen schnitt im Behaltenstest besser ab. Die
Werte `MAX_IN_SET` und `MIN_GAP_S` sind daraus **nicht** abgeleitet. Sie sind Gestaltungsparameter. Volltexte nicht
gelesen, nur die Zusammenfassungen in PubMed.

- Salmoni AW, Schmidt RA, Walter CB (1984). Knowledge of results and motor learning: a review and critical
  reappraisal. *Psychological Bulletin* 95(3):355–386. PMID 6399752.
- Schmidt RA, Young DE, Swinnen S, Shapiro DC (1989). Summary knowledge of results for skill acquisition: support for
  the guidance hypothesis. *Journal of Experimental Psychology: Learning, Memory, and Cognition* 15(2):352–359.
  PMID 2522520, doi:10.1037//0278-7393.15.2.352.
