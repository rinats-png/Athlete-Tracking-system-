# Tempo, Bewegungsumfang und Referenzwiederholungen (R12.19c)

Auftrag: `docs/r12/auftrag-r12-19.md` §6 und §7. Stand: 20. Dezember 2026.

Alle Belege hier sind **synthetisch** (künstliche Figur `tests/motionModelsSynth.ts`
durch den Zähler der App, Stufe 2). Es gibt keine reale Aufnahme, keine
unabhängige Referenzmessung und keinen Echtgerätetest dazu.

## 1 Größen je Wiederholung

`src/domain/repTempo.ts`, `repTempo(rep)`. Quelle ist der Zähler (`repCounter.ts`),
derselbe Rechenweg wie im Satz.

| Größe | Bedeutung | Quelle |
|---|---|---|
| `concentricS`, `eccentricS` | Dauer konzentrisch/exzentrisch (s); nur bei Regeln mit Richtung (`firstPhase`) | `Rep.concentricS`, `Rep.eccentricS` |
| `totalS` | Gesamtdauer erster Weg + Rückweg (s) | `phase1S + upS` |
| `rom` | Bewegungsumfang des Zählwinkels (Grad bzw. Prozent) | `Rep.romDeg` |
| `meanVel` | mittlere Winkelgeschwindigkeit im konzentrischen Weg (ohne Richtung: Rückweg), °/s, nur relativ | `Rep.speed` |
| `peakVel` | größte Winkelgeschwindigkeit im selben Weg, aus aufeinanderfolgenden Bildern des **geglätteten** Zählwinkels | `Rep.peakSpeed` (neu, R12.19c) |

Ohne belastbare Zeit (`Rep.timed = false`, Lücke länger als `MAX_TIMED_GAP_S`)
sind alle Dauern und Geschwindigkeiten `null`. Absolute Hantelgeschwindigkeit
(m/s) gibt es nur im Hantelweg und dort nur als «ungeprüft» in der Vorschau;
aus dem Kamerazähler kommt keine.

`repCounter.ts` ist nur minimal angefasst: `Rep.peakSpeed`, `RepState.vel`
(Messung, kein Einfluss auf das Zählen) und `steadySimulator` aus
`simulatedLossBand` herausgelöst (gleiche Zufallsfolge, Fehlerband unverändert).

## 2 Herleitung der Messunsicherheit

Keine Sportschwelle, keine erfundene Grenze. Die Unsicherheit kommt aus den
**gemessenen** Bedingungen des Satzes: Bildabstände (`quality.dts`) und
Rauschen des Zählwinkels (`counterQuality().noiseDeg`).

- **Dauern und Geschwindigkeiten** (`tempoBands`): künstliche Sätze gleichen
  Tempos (`steadySimulator`, 40 Läufe à drei Wiederholungen) mit den
  gemessenen Bildabständen und dem gemessenen Rauschen durch denselben Zähler
  (ohne Ausreißerfilter, `SIM_STREAM`). Einzelfehler einer Größe = 99. Perzentil
  von |Wert − Median| / Median, mindestens ein Bildabstand gegen die Dauer, aus
  der die Größe stammt. Findet die Prüfung weniger als 80 % der Wiederholungen:
  nicht bestimmbar (`null`), dann keine Aussage.
- **Umfang**: `romUncertainty(noise) = max(Rundung, 2 × Rauschen)` (zwei
  Einzelwerte des geglätteten Winkels, `feedback/observe.ts`).
- **Veränderung gegen den Satzbeginn** (Muster `observeRom`, Regel 7 wie
  `change.ts`): Satzbeginn = Mittel der ersten zwei gezählten Wiederholungen mit
  Zeit; u = max(Einzelfehler, halbe Spannweite der zwei) + Einzelfehler. Eine
  Richtung gibt es nur bei |Δ| > u. Entschieden wird an den **angezeigten,
  gerundeten** Werten — Text und Zahl widersprechen sich nie.

Belegt in `tests/repTempo.spec.ts`: das Band wächst mit Rauschen und sinkender
Bildrate und ist nie 0; bei gleichem Tempo und Umfang sagen mindestens 95 % von
60 künstlichen Sätzen «keine eindeutige Veränderung».

## 3 Textregeln

Umfang zuerst. Ist der Umfang außerhalb der Messunsicherheit verändert, gibt es
**keine** Tempoaussage (kein «Tempoverlust» aus kleinerem Umfang).

| Lage | Text (de) |
|---|---|
| Umfang kleiner | «Bewegungsumfang reduziert.» |
| Umfang größer | «Bewegungsumfang vergrößert – Tempo nicht vergleichbar.» |
| Umfang vergleichbar, Hebephase länger | «Hebephase gegenüber Satzbeginn verlängert.» |
| Umfang vergleichbar, kürzer | «Bewegung gegenüber Satzbeginn schneller.» |
| Umfang vergleichbar, innerhalb der Unsicherheit | «Keine eindeutige Veränderung innerhalb der Messunsicherheit.» |
| Regel ohne Richtung (z. B. Hampelmann), Gesamtdauer länger | «Bewegung gegenüber Satzbeginn langsamer.» |

Abweichung vom Auftrag, offen benannt: Regeln ohne Richtung haben keine
Hebephase; dort ist die Grundlage die Gesamtdauer, und «langsamer» ersetzt
«Hebephase verlängert». Die Detailzeile nennt Wert, Satzbeginn, Veränderung mit
Vorzeichen und ± u. Alle Texte in 8 Sprachen (`workout.camera.pace.*`,
`feedback.sum.pace.*`).

Bleibt: Der ältere Hinweis `obs.tempoSlower` (Engine, °/s) ist weiter an
`romSteady` gebunden und von bestehenden Prüffällen abgedeckt; in Grenzfällen
kann er knapp anders entscheiden als die neue Tempozeile. Gespeichert wird
`velocityLoss` wie bisher (Schema unverändert).

## 4 Vorzeichen: Fundliste und Behebung

Systematisch geprüft: alle Stellen, die ein Vorzeichen von Hand vor eine Zahl
setzen (`v > 0 ? '+' : ''` vor `formatNumber`/`toFixed`), und alle
Sprachvorlagen mit festem Vorzeichen vor einem Platzhalter (8 Sprachen).

Fehlerklassen: (a) kleine negative Werte, die auf 0 runden, erscheinen als
«-0,0» bzw. «+0,0»; (b) `toFixed` setzt einen Punkt statt des Dezimalzeichens
der Sprache; (c) festes «+» in der Vorlage plus Vorzeichen im Wert = doppeltes
Vorzeichen. Behebung: `formatSigned` (`src/lib/format.ts`, `Intl` mit
`signDisplay: 'exceptZero'`).

Behobene Stellen: `BenchmarkRow`, `ReadinessContextPanel`, `HistoryHome`
(Prozent), `LoadScreen` (Wochenänderung), `OnePagerScreen`,
`SportAnalysisScreen` (Lauf-Abfall, Abstand zum Median), `PeakWeekScreen`,
`AthleteToday`, `DiaryScreen`, `ResultScreen` (2), `WorkoutSummaryScreen`,
`FuelingPanels`, `ReportScreen` (2 × `toFixed`), `SportModuleScreen`,
`AnalysisScreen` (Änderungsplakette), `performanceCard.ts` (Jahreskarte, jetzt
mit Sprache). Hantelweg: Ist die letzte Wiederholung die schnellste, hieß es
«Tempoverlust im Messfehler (±0)»; jetzt «letzte Wiederholung am schnellsten»
(`barLossLine`, `BarPathScreen`, `MotionEntryList`).

Geprüft und unverändert (richtig): absolute Änderung in `HistoryHome`,
ganzzahlige Prozente in `LoadScreen`, `Adjust`/`OwnAdjust`, ausdrückliche
Vorzeichen in `DeviceCheck`, Lastzeile im Hantelweg. 15 Sprachvorlagen mit
festem Vorzeichen sind geprüft und in `tests/vorzeichen.spec.ts` als Liste
festgehalten; eine neue Vorlage mit festem Vorzeichen lässt den Prüffall
scheitern, bis sie geprüft ist.

Prüffälle: `tests/vorzeichen.spec.ts` (formatSigned in 8 Sprachen,
Quelltextsuche, Vorlagenliste, Hantelzeile), `tests/repTempo.spec.ts`
(angezeigte Zahl = gerechnete Zahl mit Vorzeichen, 8 Sprachen).

## 5 Referenzwiederholungen (§6)

Rechnen: `src/domain/referenceReps.ts`; Ablage: `src/domain/referenceRecord.ts`
(Blattdatei ohne Importe für den Gerätespeicher); Oberfläche:
`CalibrationScreen.tsx`, `CameraCounter.tsx`, `SetFeedbackSummary.tsx`.

**Ablauf (freiwillig):** Kalibrierung öffnen → optional Übung für
Referenzwiederholungen wählen (die Ansicht folgt der Regel) → ruhig stehen
(neutrale Position, Proportionen, Kamerawinkel wie bisher, `calibration.ts`) →
3–5 Wiederholungen. Derselbe Zähler wie im Satz (`stepCounter`) zählt; jeder
Versuch wird mit Grund angezeigt. Fünf brauchbare schließen von selbst ab, ab
drei schließt «Auswerten» ab. Ergebnis: eigener Umfang ± u, Verlauf
(Ausgangsstellung, Umkehrpunkt, Anteil des ersten Wegs), Dauer je Wiederholung
± u, verwendete/verworfene Versuche. «Wiederholen» nimmt neu auf (Stehen bleibt
gültig), «Verwerfen», «Speichern»; in der Übersicht «Zurücksetzen» je
Referenz.

**Unbrauchbare Versuche (Grund):** nicht gezählt (Bewegungsmodell, mit dessen
Grund), Lücke in der Erkennung (keine belastbare Zeit), Sichtbarkeit unter
`MIN_OBSERVATION_QUALITY`, falsche Ansicht (unter 60 % der Bilder in der
verlangten Ansicht), Umfang mehr als 25 % vom Median der übrigen, Dauer mehr
als 50 % vom Median, mehr als fünf («nicht nötig»). Die drei Anteile sind
**technische Annahmen** dieses Pakets (Stufe 3, ungeprüft), wie
`CALIBRATION_LIMITS` — keine Referenzwerte.

**Unsicherheit der Referenz:** Mittel der verwendeten Wiederholungen;
u = max(Einzelfehler, halbe Spannweite). Einzelfehler: Umfang
`romUncertainty`, Dauern Prozentband aus `tempoBands` (mindestens ein
Bildabstand), Anteil erster Weg zwei Bildabstände gegen die Gesamtdauer.

**Ablage:** `athletes[].referenceReps` (`ReferenceRepsV1`), optionales Feld
**innerhalb von Version 49** (unveröffentlicht, main steht auf 42); ohne Feld
leere Liste, keine Umformung, darum keine neue Version. Je Übung (Regel),
Ansicht (seitlich/frontal) und Modellversion (`poseModelId`) nur die jüngste,
höchstens 24. Ohne bekanntes Modell wird eine Referenz nie verwendet. Nur
verdichtete Zahlen, keine Bilder, keine Punktfolgen. Dieselben Wiederholungen
füllen den Umfang der Kalibrierung (`calibrate(summary, { rule, reps })`), damit
die Merkmale `*.rel` im Satz belegt sind (Lücke aus
`abschlusspruefung.md` §3 Nr. 3).

**Verwendung im Satz:** Zähler zeigt live «Umfang gegenüber deiner Referenz:
Δ (± u)» bzw. «im Bereich deiner Referenz» für die letzte Wiederholung; die
Zusammenfassung vergleicht Umfang und Hebephase (ohne Richtung: Dauer) des
Satzes mit der Referenz. u = u_Referenz + Einzelfehler des Satzes; Richtung nur
bei |Δ| > u. Die Referenz ändert **keine Zählschwelle** — gezählt wird mit und
ohne Referenz gleich. Die Kalibrierung sagt ausdrücklich: Vergleichsbasis,
keine korrekte Idealausführung; die Zusammenfassung sagt «eigene Ausführung als
Vergleichsbasis, keine Vorgabe» (im Rückmeldungstext ist das Wort «ideal»
ausgeschlossen, `tests/feedback.spec.ts`).

**Prüffälle:** `tests/referenceReps.spec.ts` (rein: Auswahl und Gründe,
Unsicherheit, Ablage je Schlüssel, Schema, Vergleich mit Vorzeichen in 8
Sprachen, Zusammenfassung mit derselben Rechnung, `*.rel` aus der Referenz),
`tests/referenceRepsUi.spec.ts` (Browser, ganzer Ablauf Kalibrierung → Satz →
Anzeige → Zurücksetzen). Für den Browserfall ersetzt
`__KYDON_POSE_REPLAY__` in `src/lib/pose.ts` **nur das Modell** durch eine
bekannte künstliche Bewegung; in der App ist die Variable nie gesetzt.

**Grenzen:** Keine reale Aufnahme, keine Referenzmessung, kein Echtgerät.
Unter starker Last des Prüfrechners liefert der Browser Bilder mit Lücken; die
App verwirft dann Versuche als «Lücke in der Erkennung» — der Browserfall nimmt
dafür bis zu viermal neu auf. Ob 25 %/50 % für echte Menschen passen, ist offen.
