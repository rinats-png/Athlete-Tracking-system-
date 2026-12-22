# Audit Training (§12: Trainingsableitung, Programme, freies Training, Sätze/Wdh/Gewicht/Pause)

Stand: 22.12.2026, Zweig `cloud/integration`, HEAD 70c8e61. Nur gelesen und geprüft, nichts an `src/` geändert, nichts committet.

## Verfahren und Grenzen

- Fachlogik-Proben gegen `src/domain` und die echten Bibliotheksdaten (16 Pläne, 606 Einheiten).
- Ablaufproben mit dem echten `AppDataProvider` und `SessionPlayerScreen` in jsdom (Modus `preview`). Das ist **kein Browserlauf**: Darstellung, WebKit, Kamera, Ton und Netz sind nicht geprüft.
- Nicht geprüft: Modus `on`, Abgleich, Zuweisung gegen einen Server.
- Proben (außerhalb des Repos, flüchtig): `/tmp/claude-0/s/976653555659/scratchpad/probe/` (`d.ts`, `r.ts`, `e.ts`, `f.ts`, `ui.tsx`, `ui2.tsx`).
- `docs/offen.md` und `docs/audit/` nennen keinen der Fehler T1–T13.

Schwere: **P1** erfasste Daten gehen verloren oder werden falsch gespeichert · **P2** falsches Ergebnis oder falsche Vorgabe · **P3** klein.

## Belegte Fehler

### T1 · P1 · Bearbeiten im Trainingslog löscht die Tagebuch-Einheit
- **Ablauf:** Planeinheit oder freies Training abschließen → Training → Trainingslog → Eintrag öffnen, Gewicht oder Titel ändern, speichern.
- **Ergebnis:** Die zugehörige Tagebuch-Einheit (Dauer, RPE, Session-Last) ist weg, `diarySessionId` wird `null`. Probe: Tagebuch 1 → 0, sowohl bei Plan- als auch bei freier Einheit.
- **Ursache:** `workoutFromSets` legt das Training mit `durationMin: null, rpe: null` an, aber mit `diarySessionId` (`src/domain/setLog.ts:80`). `saveWorkout` entfernt die verknüpfte Einheit immer und legt sie nur neu an, wenn Dauer und RPE am Training stehen (`src/lib/store/AppDataProvider.tsx:986-1003`; Aufrufer `src/features/training/TrainingScreen.tsx:133`).
- **Folge:** Die Belastungswerte sind falsch, ohne Hinweis.
- **Vorschlag:** Fehlen Dauer und RPE am Training und hatte es sie nie, bleibt die bestehende Tagebuch-Einheit unverändert.

### T2 · P1 · Wechsel zwischen offenen Einheiten verwirft abgehakte Sätze
- **Ablauf:** Im Player sind zwei Einheiten offen (nachzuholende plus heutige). In A zwei Sätze abhaken, auf B tippen, zurück zu A.
- **Ergebnis:** «Sets logged: 0», Gewichte leer, auch der Zwischenstand enthält 0 Sätze.
- **Ursache:** `SetLogger` bleibt beim Wechsel derselbe (kein `key`, `src/features/plan/SessionPlayerScreen.tsx:451`, Umschalter `:416`) und baut die Zeilen aus dem Plan neu (`src/features/plan/SetLogger.tsx:256-268`).

### T3 · P1 · Ein Ersatz aus Einheit A gilt auch in Einheit B
- **Ablauf:** In A die erste Übung ersetzen (Goblet Squat), auf B wechseln (geplant: Bankdrücken).
- **Ergebnis:** B zeigt an Position 1 «Goblet Squat». Sätze werden unter der falschen Übung gespeichert.
- **Ursache:** `swaps` hängt nur an der Position, nicht an der Einheit, und wird beim Wechsel nicht geleert (`SetLogger.tsx:199, 235-237`).
- **Vorschlag zu T2/T3:** Zustand je Einheit führen; bei abgehakten Sätzen den Wechsel sperren oder nachfragen.

### T4 · P1 · Übung ersetzen löscht die schon erledigten Sätze
- **Ablauf:** Zwei Sätze abhaken, dann «Ersetzen».
- **Ergebnis:** 2 → 0 erfasste Sätze, auch im Zwischenstand. Die wirklich ausgeführten Sätze sind weg.
- **Ursache:** Neue Kennung an der Position → alle Zeilen werden neu erzeugt (`SetLogger.tsx:264`, `pick` `:415-418`).

### T5 · P1 · Rotationsplan: ein Abschluss wird stillschweigend verworfen
- **Ablauf:** Rotationsplan, zwei Einheiten je Woche. Einmal eine später angebotene Einheit vorziehen, danach normal weitertrainieren. Die Domänenprobe stößt nach 5–6 Abschlüssen darauf (auch mit drei je Woche).
- **Ergebnis:** Der Termin wird als offen angeboten, hat aber dieselbe Kombination aus Einheit und Termin wie ein früherer Abschluss. `completePlannedSession` gibt den Bestand unverändert zurück; der Player zeigt trotzdem den Abschlussbildschirm. Sätze, Dauer und RPE sind verloren.
- **Ursache:** Dublettenschutz `src/lib/store/AppDataProvider.tsx:1047` gegen die neu berechneten Rotationstermine (`src/domain/trainingBlock.ts:193-205`); `SessionPlayerScreen.tsx:370-392` navigiert unbedingt.
- **Belegt durch:** Domänenprobe mit nachgebildeter Dublettenregel, nicht durch einen Durchlauf in der Oberfläche.

### T6 · P1 · Export, Vorlage und Zuweisung verfälschen Bibliothekspläne
- **Ablauf:** Bibliotheksplan exportieren, als Vorlage speichern oder einem Athleten zuweisen.
- **Ergebnis über alle 16 Pläne:**
  - 306 Konditionsteile fehlen, 175 von 606 Einheiten kommen leer an.
  - 196 Vorgaben in Zeit oder Strecke werden zu Wiederholungen («20 m» → 20 Wdh, «20 s hart / 40 s locker» → 20 Wdh).
  - 1783 Pausenvorgaben und die Ziel-RPE fallen weg.
  - Der Bericht meldet nichts als ausgelassen.
- **Ursache:** `src/domain/planFile.ts:78-87` (nur Übungen, `parseInt` auf die Dosis, keine `library_conditioning`, keine `restS`/`rpe`). Wege: `features/plan/PlanFileTools.tsx:20, 85`, `features/plan/AssignScreen.tsx:57`.

### T7 · P2 · Wochentag einer Serie ändern macht vergangene Wochen zu «verpasst»
- **Ablauf:** Montagseinheit zweimal erledigt, dann den Tag auf Mittwoch ändern (Block oder Kalender).
- **Ergebnis:** Wochenbilanz 1/1, 1/1 → 0/1, 0/1; beide erledigten Wochen erscheinen als verpasst.
- **Ursache:** `overrideSession` ändert den Tag rückwirkend (`src/domain/trainingBlock.ts:102`); erledigt wird über den berechneten Termin erkannt (`:120-121, 370`).

### T8 · P2 · Zeit- und Streckenvorgaben werden nicht vorbelegt
- **Ablauf:** Einheit mit «30 s» an einer Zeit-Übung öffnen.
- **Ergebnis:** Sekundenfeld leer, obwohl der Plan 30 s nennt.
- **Ursache:** Die Zeilen entstehen, bevor die Bibliothek geladen ist (Felder Gewicht/Wdh/RPE). Danach wechseln die Felder, die alten Zeilen bleiben aber, weil nur die Kennung verglichen wird (`SetLogger.tsx:264`).

### T9 · P2 · Eigener Plan: Katalogübung verliert ihre Kennung
- **Ablauf:** Eigene Einheit mit «Kniebeuge» aus dem Katalog, 100 kg erfassen, nächste Woche wieder öffnen.
- **Ergebnis:** Gewicht leer (kein «letztes Mal», keine Progression). Im Trainingslog steht die Übung als `custom`; die Muskelauswertung zählt 0 Sätze, der Verlauf ist vom gleichen Lift im Katalog getrennt.
- **Ursache:** `SetLogger.tsx:239` gibt für `type: 'exercise'` immer `id: null` zurück und übergeht `exerciseKey`; das Startblatt (`features/plan/startFlow.ts:60`) benutzt ihn dagegen.

### T10 · P2 · Aufwärmsatz wird als erster Arbeitssatz vorbelegt
- **Ablauf:** Letztes Mal Satz 1 = 40 kg «Aufwärmen», dann 3 × 100 kg.
- **Ergebnis:** Heute 40 / 100 / 100. Satz 1 ohne Kennzeichen «Aufwärmen», er zählt als Arbeitssatz; die Vorbelegung ist um einen Satz verschoben.
- **Ursache:** Zuordnung nur über die Satznummer (`SetLogger.tsx:138`).

### T11 · P2 · Import setzt Methodenregeln in unzulässige Phasen
- **Ablauf:** Plandatei mit Phase `TAPER` und Regel `vo2_4x4` (zulässig nur GPP, BUILD) importieren.
- **Ergebnis:** Wird als Regel-Einheit mit Evidenzangabe angelegt, ohne Hinweis. Die Ableitung selbst schließt das aus.
- **Ursache:** `src/domain/planFile.ts:147` ruft `eligibleRules` ohne `phase` (Vergleich `src/domain/trainingPlan.ts:165`). Berührt Regel 11.

### T12 · P3 · «Rückgängig» ein zweites Mal wendet die Anpassung wieder an
- **Ergebnis:** RPE 8 → (−10 %) 7 → Rückgängig 8 → Rückgängig 7. Die Historie wächst mit jedem Tippen.
- **Ursache:** `src/domain/adaptation.ts:155-160` kehrt immer den letzten Eintrag um, auch eine Rücknahme. Knopf: `features/library/AdjustPanel.tsx:100`, `features/plan/OwnAdjustPanel.tsx:141`.

### T13 · P3 · Freie Ausdauereinheit wird immer als «Kraft» gebucht (nur Code gelesen)
- Selbst zusammengestellte Einheiten tragen fest `primaryIntent: 'GPP'` (`src/domain/freeSession.ts:38`), `diaryKindOf` ergibt dann `strength` (`src/domain/activeWorkout.ts:204`), auch bei Lauf- oder Ruderübungen.

### Kleinere Beobachtungen (nur Code gelesen)
- Eine Korrektur im Trainingslog ändert die Sätze der Planerledigung nicht. «Letztes Mal» am selben Tag und die Progression nehmen weiter den alten Wert (`src/domain/setLog.ts:88-97, 121`).
- RIR 6–10 ist beim Erfassen erlaubt, im Trainingslog wird es zu «nicht erfasst» (`setLog.ts:37, 77`).

## Verlangte Funktionen: was fehlt

Vorhanden sind Ableitung, Bibliotheksprogramme, eigener Plan, freies Training sowie Sätze, Wiederholungen und Gewicht im Player. Es fehlt:

| # | Lücke | Beleg |
|---|---|---|
| F1 | **Pause** ist weder im eigenen Plan noch im freien Zusammenstellen einstellbar; es gelten fest 90 s (nur ±15 s während der Pause). Importierte Pläne verlieren ihre Pausen (T6). | `SetLogger.tsx:128-133, 364`; `domain/freeSession.ts:50`; `features/plan/OwnPlanScreen.tsx:94` |
| F2 | Eigener Plan: keine Vorgabe in **Zeit oder Strecke**, nur Wiederholungen 1–100. | `domain/trainingBlock.ts:632`, `OwnPlanScreen.tsx:94` |
| F3 | Freies Zusammenstellen: nur Bibliotheksübungen, **keine eigene Übung**. | `features/plan/FreeTraining.tsx:166-173` |
| F4 | Kraft- und Schnellkraftteile der **Trainingsableitung** haben keine Übung und keinen Weg, eine zu wählen: kein «letztes Mal», kein Ersatz, keine Muskelzuordnung. | `domain/trainingPlan.ts:123`, `SetLogger.tsx:240` |
| F5 | Intervalluhr nur für `interval`; **Sprintwiederholungen** (mit Pausen) und Sprünge haben keine Uhr. | `SessionPlayerScreen.tsx:75-84` |

## Regel 11

- Gefunden: T11 (Phase beim Import unbeachtet).
- Bekannt und offen (kein neuer Befund): Auslieferung läuft mit `preview` und ungeprüften Regeln (`docs/offen.md:80`, Entscheidung des Inhabers).
- Nicht systematisch geprüft: ob im Modus `on` jeder Weg ungeprüfte Regeln ausschließt.

## Vorgeschlagene Reihenfolge

1. T1, T4, T2 und T3 (Datenverlust im Alltag), je mit Regressionsfall.
2. T5 und T6 (Zuweisung bis zur Behebung für Bibliothekspläne sperren).
3. T7–T11.
4. F1 und F4.
