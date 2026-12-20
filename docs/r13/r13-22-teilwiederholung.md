# R13.22-T · Teilwiederholungsschutz im Produktcode

Stand: 2026-12-20. Umsetzung des in R13.20-K belegten Fehlzählschutzes `romRel` 0,5
([r13-20-erkennung.md](r13-20-erkennung.md) §7) im App-Code, freigegeben durch den Betreiber.
Die Ausgangsvariante bleibt unverändert: Schwelle 0,5, Bezug Median, keine neue Kalibrierung.

## 1. Was die 50 %-Grenze bezieht

> Ein abgeschlossener Zyklus zählt **nicht** (`partialRep`), wenn sein Bewegungsumfang `rom`
> (Gelenkwinkel-Spanne in Grad, gerundet) **kleiner** ist als `0,5 × Median` der Umfänge der
> **bereits gezählten Wiederholungen desselben Satzes**.

| Frage | Antwort |
|---|---|
| Bezug: erste Wiederholung oder Median? | Median der bereits gezählten Wiederholungen des Satzes. Bei einer gezählten Wiederholung ist das diese eine. Der Median ist robust gegen eine einzelne zu tiefe oder zu flache Wiederholung. |
| Erster Zyklus eines Satzes | Hat keinen Bezug und wird nie nach diesem Schutz beurteilt. Nur die absolute Untergrenze `minAmplitudeDeg` (etwa 35°) gilt. Eine Teilwiederholung ganz am Satzanfang zählt also (bekannte Grenze, §6). |
| Verworfene Zyklen | Gehen nicht in den Bezug ein. Eine Reihe von Teilwiederholungen kann den Bezug nicht herunterziehen. |
| Erster Satz ohne Bezug / Satzwechsel | Der Bezug gilt nur innerhalb eines Satzes, es gibt keinen Übertrag und keine Norm. Jeder Satz beginnt neu. |
| Gemischte Sätze | Wechselt ein Athlet im Satz zwischen voller und halber Tiefe, richtet sich der Bezug nach dem, was zuerst und mehrheitlich gezählt wurde. Fällt er dauerhaft unter die Hälfte, zählen die späteren Wiederholungen nicht. Das ist gewollt: Der Satz ist dann nicht mehr einheitlich. Der Athlet kann in der Trainingsansicht mit «+1» korrigieren. |
| Vergleich | Strikt kleiner (`<`). Genau die Hälfte zählt. |
| Ohne Bewegungsmodell (nur Winkel) | Kein `assessment`, kein Schutz. Alle 24 Regeln des Katalogs haben ein Bewegungsmodell. |
| Absolute Untergrenze | Getrennt und älter: `rule.minAmplitudeDeg`. Sie wirkt vor dem Schutz und bleibt unverändert. |

Umsetzung: `partialRepCheck` und `admitRep` in `src/domain/repCounter.ts`. `admitRep` ist die einzige Stelle,
an der eine Wiederholung aufgenommen wird: direkt am Zyklusende, nach `settleAwaiting` (Merkmal «afterMax») und
auf dem Weg Pending → Wiederholung bei erkannter Flugphase (Landemodelle).

## 2. Die vier Klassen

| Klasse | Bedeutung | Behandlung |
|---|---|---|
| 1 Vollständige Wiederholung | Umfang ≥ 0,5 × Bezug | zählt |
| 2 Unvollständige Wiederholung | Umfang < 0,5 × Bezug im selben Satz (abgebrochen, halber Weg) | zählt nicht, Grund `partialRep` mit Wert und Schwelle; in der Trainingsansicht «+1» möglich |
| 3 Bewusst verkürzte Wiederholung (Rack Pull, Pin Squat, Board Press, Lengthened Partial) | der **ganze Satz** ist kurz | zählt: der Bezug ist der eigene Satz, nicht eine Norm. Der Schutz wertet sie nicht als Fehler. Die Texte urteilen nicht. |
| 4 Nicht zuverlässig auswertbar | Verdeckung, schwache Sichtbarkeit, Qualität | bleibt «nicht bewertbar» (`unassessable`), wird nie als Teilwiederholung beschuldigt |

Grenze zu Klasse 3: Sehr kurze Sätze scheitern teils schon an der absoluten Untergrenze `minAmplitudeDeg`
(Spalte kurz0.5 unten). Das ist älter als dieser Schutz und unverändert.

## 3. Darstellung

- **Training:** Hinweis «Wiederholung nicht gezählt: Umfang X° von Y° im Satz» ohne Wertung; die ±1-Korrektur bleibt.
- **Prüfmodus:** zusätzlich je verworfener Wiederholung Zeit, Umfang, Bezug, Schwelle (`camera-partials`,
  `devicecheck-partials`) und im JSON-Export `partialReps`. Die CSV-Spalten bleiben unverändert (ein Prüffall legt das Ende fest).
- **Nach dem Satz (R13.23, Stufe B):** «N Wiederholungen erkannt. M weitere möglicherweise ausgeführt (kleiner Umfang). Mit +1 ergänzbar.» (`feedback.sum.maybePartial`, `feedback-summary-maybe`). Keine Dialoge während des Satzes, keine Prozentangaben zur Sicherheit; der Wert 50 % ist eine Schwelle, kein Sicherheitsmaß.
- **Satzauswertung:** Grund `partialRep` in `SetFeedbackSummary` über `rejectedReasonText`.
- 8 Sprachen: `motionModel.partial*`, `motionModel.reason.partialRep`, `deviceCheck.metric.partialReps`.

## 4. Versionskennung

`MOTION_ALGO_VERSION` 1.2.0 (R13.22-S) → **1.3.0** (`src/domain/motionRecord.ts`). Ältere Sätze bleiben lesbar
(`skip.rej` ist ein offener Schlüssel-Zähler, kein Schemawechsel) und gelten als älteres Verfahren:
`comparableKey` trennt 1.2.0 von 1.3.0, `hasPartialRepGuard(algo)` sagt, ob ein Satz mit dem Schutz gezählt wurde.
`docs/r13/benchmark-baseline.json` bleibt als eingefrorene Ausgangsmessung unverändert.

Ein Prüfstand-Schalter `partialShare` (`null` = aus) erlaubt Vorher-Nachher-Messungen und Variantenvergleiche. Die App und der Prüfmodus setzen ihn nie
(Quelltextprüfung in `tests/motion/einWeg.spec.ts`).

## 5. Wirkung je Übung (synthetisch, alle 23 Übungen mit Bewegungsmodell)

115 Fälle: 23 Übungen × 5 Sätze zu 8 Wiederholungen, eigene Ansicht, Seed 11.
Zelle: richtig erkannt (`korrekt`) ohne→mit Schutz · falsch positive (fp) ohne→mit · ✂ = vom Schutz verworfene Zyklen.
`korrekt` zählt nur Ereignisse, die in einer wahren Wiederholung liegen. Eine gezählte Scheinbewegung bei verworfener echter Wiederholung ist dort kein Treffer.

| Übung | Regel | voll | schnell | kurz0.7 | kurz0.5 | teilwdh |
|---|---|---|---|---|---|---|
| ausfallschritt | `lunge` | 8→8 · fp 1→0 · ✂1 | 8→8 · fp 0→0 | 5→4 · fp 0→0 · ✂1 | 4→4 · fp 0→0 | 8→8 · fp 1→0 · ✂1 |
| bankdruecken | `bench_press` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 0→0 · fp 0→0 | 8→8 · fp 0→0 |
| bizepscurl | `biceps_curl` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 0→0 · fp 0→0 | 8→8 · fp 1→1 |
| butterfly | `butterfly` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 0→0 · fp 0→0 | 8→8 · fp 0→0 |
| crunch | `crunch` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 1→1 |
| dips | `dip` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 0→0 · fp 0→0 | 8→8 · fp 0→0 |
| frontkniebeuge | `front_squat` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 2→1 · ✂1 |
| hampelmann | `jumping_jack` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 0→0 · fp 0→0 | 8→8 · fp 0→0 |
| hip_thrust | `hip_thrust` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 1→1 |
| kabelrudern | `seated_cable_row` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 2→1 · ✂1 |
| kb_clean_press | `kettlebell_clean_press` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 0→0 · fp 0→0 | 0→0 · fp 0→0 | 8→8 · fp 0→0 |
| kettlebell_swing | `kettlebell_swing` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 0→0 · fp 0→0 | 0→0 · fp 0→0 | 8→8 · fp 0→0 |
| klimmzug | `pull_up` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 7→7 · fp 2→2 |
| kniebeuge | `back_squat` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 4→4 · fp 0→0 | 0→0 · fp 0→0 | 8→8 · fp 0→0 |
| kreuzheben | `deadlift` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 1→1 |
| latzug | `lat_pulldown` | 0→0 · fp 0→0 | 2→2 · fp 0→0 | 0→0 · fp 0→0 | 0→0 · fp 0→0 | 0→0 · fp 0→0 |
| liegestuetz | `push_up` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 2→1 · ✂1 |
| rudern_vorgebeugt | `bent_over_row` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 7→7 · fp 0→0 | 7→7 · fp 0→0 | 7→7 · fp 2→1 · ✂1 |
| rumaenisches_kreuzheben | `hip_hinge` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 1→1 |
| schulterdruecken | `shoulder_press` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 2→1 · ✂1 |
| situp | `sit_up` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 1→1 |
| strecksprung | `squat_jump` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 1→1 |
| thruster | `thruster` | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 0→0 | 8→8 · fp 2→1 · ✂1 |

Summe über 23 Übungen (wahr = 184 je Satzart):

| Satzart | korrekt ohne → mit | falsch positiv ohne → mit |
|---|---|---|
| voll | 176 → 176 | 1 → 0 |
| schnell | 178 → 178 | 0 → 0 |
| kurz0.7 (Klasse 3) | 152 → 151 | 0 → 0 |
| kurz0.5 (Klasse 3) | 107 → 107 | 0 → 0 |
| teilwdh (Klasse 2) | 174 → 174 | 22 → 15 |

Befunde:
- Keine Verschlechterung bei vollständigen und schnellen Sätzen. Kettlebell-Schwung (schnell) bleibt exakt (18/18 in `eigeneFaelle('voll')`).
- Bei Teilwiederholungen sinken die Falschzählungen in 7 Übungen um je 1; die 55-%-Teilwiederholungen (Anteil ≥ 50 %) zählen weiter, die 35-%-Teile fingen meist schon die 35°-Untergrenze ab.
- Verkürzte Sätze (Klasse 3) bleiben unverändert bis auf **eine** Ausnahme: `ausfallschritt` kurz0.7 verliert eine von fünf erkannten Wiederholungen (ein 43°-Bruchstück gegen 84–88° wird verworfen; ohne Schutz war der Satz schon nur 5/8).
- `latzug` zählt unter allen Bedingungen kaum (bestehende Grenze, unabhängig vom Schutz).
- Mehrere kurz0.5-Sätze zählen 0, weil die absolute Untergrenze greift, nicht der Schutz (Bizepscurl, Butterfly, Bankdrücken, Kniebeuge, Hampelmann, Dips, KB-Swing, KB-Clean-Press).

## 6. Wirkung an realen und real veränderten Daten

### Mehrfach-Prüfsatz V (2297 Fälle, Hashabweichungen 0)

Sauberer Vergleich gegen den **unveränderten Stand ae669ea** (Lauf `r13-22t-basis`, dieselben Fälle, Hashabweichungen 0).
(Die eingecheckte `kydon-aktuell.json` ist älter als die Zusammenführung R12.19a und taugt nicht als Basis: vier schräge Hüftbeuge-Fälle zeigen dort Abweichungen, die vom Basisstand kommen, nicht vom Schutz.)

| Herkunft / Klasse | geänderte Fälle | richtig erkannt (Δ) | gezählt (Δ) | davon Teilwiederholungen (Δ) |
|---|---|---|---|---|
| real verändert, positiv | 7 | 0 | −7 | −7 |
| synthetisch, positiv | 23 | 0 | −29 | −4 |
| synthetisch, negativ | 1 | 0 | −1 | −1 |
| real (98 Sätze, 311 Negativvideos) | 0 | 0 | 0 | 0 |
| **gesamt** | **31 von 2297** | **0 (11103 → 11103)** | **−37 (11440 → 11403)** | |

**Kein Fall mit weniger richtig erkannten Wiederholungen.** Alle 37 entfallenen Zählungen waren falsch (Scheinzyklen, Teilwiederholungen).
Reale Kennzahlen unverändert: exakt 0,663 · F1 0,94 · Fehlzählrate (Negativvideos) 0,106.
Aufschlüsselung je Übung: Dashboard-Bericht `r13-22t-v-vorher-nachher.json` (unter `_ergebnisse/berichte/`).

### Entwicklungsdaten (MyDeadlift 131 Videos MediaPipe/RTMPose, Ermüdungs-Kniebeugen)

Je Einheit mit dem Weg der App ohne (`partialShare` null) und mit Schutz gezählt. Aggregierte Kennzahlen: `docs/r13/r13-22t-gegenprobe.json` (Skript `tools/motion-validation/varianten/teilwdh-gegenprobe.mjs`).

| Quelle | Einheiten | exakt ohne → mit (Wilson-95 %) | richtig erkannt ohne → mit | verloren / gewonnen | als Teilwdh. verworfen |
|---|---|---|---|---|---|
| MyDeadlift MediaPipe | 131 | 103 → 103 (0,786 [0,708; 0,848]) | 104 → 104 | 0 / 0 | 0 |
| MyDeadlift RTMPose (Schwelle) | 131 | 120 → 120 (0,916 [0,856; 0,952]) | 120 → 120 | 0 / 0 | 0 |
| MyDeadlift RTMPose (roh) | 131 | 106 → 106 (0,809 [0,733; 0,867]) | 106 → 106 | 0 / 0 | 0 |
| Ermüdung Entwicklung (Kniebeuge, 54 Sätze) | 54 | 25 → 25 (0,463 [0,337; 0,594]) | 674 → 674 von 813 | 0 / 0 | 0 |
| Ermüdung Kalibrierung (18 Sätze) | 18 | 17 → 17 (0,944 [0,742; 0,990]) | 272 → 272 von 273 | 0 / 0 | 0 |

Ergebnis: **keine einzige Zählung ändert sich**, weder an MyDeadlift (je eine Wiederholung pro Video, der erste Zyklus hat keinen Bezug)
noch an den Ermüdungssätzen (die letzten Wiederholungen bleiben über der Hälfte des Medians). Der Schutz kostet an diesen Daten nichts;
er hilft dort aber auch nicht, weil sie keine Teilwiederholungen enthalten. Die Wirkung belegen §5 und der Prüfsatz V.
Die Spalte `fp` im JSON enthält neben falsch positiven der eigenen Regel alle Zählungen fremder Regeln (Negativfälle), ohne und mit Schutz gleich.
Testgruppen (MyDeadlift S04/S07, M S01/S06/S08, F05/F06/F10, N/P) sind nicht erreichbar und wurden nicht geöffnet.

## 7. Bekannte Grenzen

- Eine Teilwiederholung mit mindestens 50 % des Weges zählt weiter (die 55-%-Fälle).
- Eine Teilwiederholung am Anfang eines Satzes zählt, weil sie keinen Bezug hat.
- Seitenwechselnde Bewegungen mit ungleichem Umfang beider Seiten und stark ermüdende Sätze mit tiefer erster Wiederholung können echte Wiederholungen unter die Schwelle bringen; die Korrektur «+1» bleibt.
- Der Schutz ersetzt weder Qualitätsprüfung (Klasse 4) noch den Schutz vor Scheinwiederholungen im Stillstand (R13.22-S, anderes Paket).
- Keine Lockerung von Grenzwerten und keine Optimierung auf Testgruppen.

## 8. Ausblick: individuell kalibrierte Bewegungsumfänge (nur Konzept, nicht im Produktpfad)

Der Bezug könnte statt aus dem laufenden Satz aus einer eigenen Kalibrierung kommen: die Referenzwiederholungen
(`referenceReps`, Texte `calib.ref.*`) liefern bereits einen persönlichen Umfang je Übung. Vorteile: der erste Zyklus
bekäme einen Bezug; bewusst verkürzte Varianten (Klasse 3) ließen sich als eigener Bezug hinterlegen, statt aus dem Satz erraten zu werden.
Risiken: Bezug veraltet (Mobilität, Ermüdung, Kameraposition), zusätzlicher Aufwand für den Athleten.
Nächster Schritt wäre eine Messung im Prüfstand (Bezug aus Kalibrierung gegen Bezug aus Satz an den Entwicklungsdaten),
ohne die Ausgangsvariante zu ändern. Das ist nicht umgesetzt und braucht eine Entscheidung des Betreibers.

## 9. Tests

- `tests/motion/teilwiederholung.spec.ts`: Einheit, vier Klassen, Vorher-Nachher je Übung, Version.
- `tests/motion/einWeg.spec.ts`: App-Ablauf und Prüfstand verwerfen dieselben Zyklen aus demselben Grund; die App setzt keine eigene Schwelle.
- `tools/motion-validation/varianten/varianten.test.mjs`: Nachentscheid `romRel` 0,5 = Schutz der App.
