# Trainingsbibliothek (Übungsdatenbank v1.1 + Programm-Seed v4.1)

Stand: 28. Oktober 2026 (Pflichttests ergänzt, Höchstalter einstellbar, Kalenderdatei mit TZID); 27. Oktober 2026 (Anpassung eigener Pläne, KYDON-Coach; Uhrzeit, Erinnerung, Meldungen an den Trainer, Schema 47); Grundlage 9. Oktober 2026 (Seed v4.1, Kalender, Satz-Log, Ersatz). Gehört zu [training-engine.md](training-engine.md).

## Quellen im Repo

| Datei | Inhalt |
|---|---|
| `content/library/kydon_exercise_registry_128_v1_1.json` | Übungsdatenbank v1.1, unverändert (128 Übungen, Validator: 0 Fehler) |
| `content/library/kydon_program_seed_v4_1.json` | Programm-Seed v4.1, unverändert (16 Pläne, 37 Methodenregeln, 14 Einheitenvorlagen, 16 Intents, 10 Tests mit typischem Messfehler, Sporttransfer-Entwurf für 128 Übungen). Gegenüber v4: Entlastungswochen RPE 7 → 6 (163 Positionen), 15 Intensitätsangaben, Deload-/Taper-Grenzen (TS5, K6, L7), fehlende Grenz-Schlüssel (TS9, H4, TS1, TS19, TS27, TS28), Quelle L6 korrigiert, K1/K2/K5 auf RELATED |
| `scripts/buildLibrary.mjs` (`npm run library:build`) | erzeugt `src/data/library/` — ordnet nur um, formuliert nichts um |
| `src/data/library/legacyExerciseMap.ts` | Zuordnung alter Katalog → Datenbank (35 Übungen) |
| `src/data/library/testMap.ts` | Seed-Test-IDs → Tests des KYDON-Katalogs |

Die Daten werden nachgeladen (eigener Teil, nicht im Startpaket) und liegen
danach im Service-Worker-Cache: offline nutzbar.

## Regelkette — was der Prüffall `tests/library.spec.ts` sichert

1. Jede Position in einer Arbeitswoche liegt in den Grenzen ihrer
   Methodenregel (Hauptübung → Regel der Einheit, Zusatz → `MR_TS19`, Rumpf →
   `MR_TS28`). Die Einheit der Menge entscheidet über die Grenze («30 m» →
   Strecke, «2 min» → Zeit). Ergebnis: 2 089 Positionen, 0 Verstöße.
2. Intent der Position gehört zur Übung und ist in der Einheitenvorlage erlaubt.
3. Plan-Autonomie ist nie lockerer als die strengste Methode des Plans.
4. Alle Regeln `DRAFT_UNREVIEWED` → kein Plan gilt als geprüft (Regel 11).
5. Jeder Retest zeigt auf einen Test des Seeds und des KYDON-Katalogs.
6. Jeder Plan wird ein gültiger Block (Schema 41).
7. Adaptive Anpassung bleibt in den Regelgrenzen; Rücknahme stellt den Stand wieder her.

## Produktentscheidungen (8. Oktober 2026)

| Thema | Entscheidung |
|---|---|
| Sprachen | Oberfläche und Inhalte (Übungs-, Plan-, Regeltexte) in 8 Sprachen (seit 27.10., siehe «Übersetzung der Inhalte»); bis dahin galten die Inhalte als bewusste Ausnahme von Regel 10 |
| Sichtbarkeit | Produktion bleibt im Vorschaumodus; jeder Plan trägt sichtbar «fachlich ungeprüft – Testphase» |
| Übungskatalog | zusammengeführt: Datenbank ist Hauptkatalog, alte Kennungen bleiben gültig, Varianten ohne Gegenstück bleiben als «Weitere» |
| Übernehmen | Jeder Plan ist frei wählbar, für Athleten wie Trainer (Entscheidung 9. Oktober 2026; vorher Sperre «nur über Trainer» nach Autonomie des Seeds). Klein am Plan: «Passt zu …» (Seed-Zuordnung Sportart → Ziel), «Unterstützt …» (Plan trainiert eine Fähigkeit, die das Sportprofil ≥ 0,7 gewichtet), «Anderer Schwerpunkt». Läuft ein Block, beendet ein zweiter Tipp ihn und startet den neuen |
| Neue Tests | 5RM/3RM/10RM, Halb-HYROX, GPP-Zirkel, HF-Rückgang 60 s, Opener-Simulation — ohne Referenzwerte, ohne Bewertung bis Messfehler belegt |
| Neue Sportarten | Muay Thai, 800 m, 1500 m; Kerntests aus dem Gesamtmaster v3 Kap. 8.1–8.3 als Produktkonzept; Gewichte Produktannahme |

## Adaptive Anpassung (Produktannahme, gehört zum Review)

- Rückmeldung 1–5 und «Schmerz» je erledigter Einheit.
- Review frühestens 3 Tage nach Start und ab 2 Rückmeldungen in 14 Tagen;
  Mittel ≤ 2 → Vorschlag +10, ≥ 4 → −10; Schmerz → −10 und Steigerungssperre.
- Wunsch ±10 → Anstrengung (RPE ±1), ±20 → ein Satz, ±30 → zwei Sätze,
  Dauer bei Ausdauer um ±10/20/30 % — je Position genau eine Stellgröße.
- Nur künftige, nicht erledigte Einheiten, keine Entlastungswochen; was die
  Regelgrenze sprengen würde, bleibt. Übernehmen → neue Planversion mit
  Änderungsliste; die letzte lässt sich zurücknehmen.

## Anpassung eigener und berechneter Pläne (27. Oktober 2026, Bereich 9)

**Woher ±10/20/30 kommt.** Nicht aus einer Studie: aus dem Produktkonzept
(KYDON Trainingsplan-Gesamtmaster v3, Abschnitt E «±10/20/30 %», §10.4
«Manuelle Änderung», §11 «Adaptive Review»: Skala 1–5, frühester Review nach
3 Tagen, «Änderungswunsch, kein Multiplikator»). Welche Stellgröße sich bewegt,
ist eine Produktfestlegung von KYDON (`adaptation.ts`); Ausdauerteile und reine
Dauer-Einheiten ändern sich um die Prozentzahl, anders als im Konzept. Aus
leichten Rückmeldungen schlägt KYDON keine Steigerung mehr vor (nur
Rücknahmen). Die Mechanik ist damit
**keine Trainingsregel mit Quelle** im Sinne von Regel 11; sie dosiert nie
selbst, sondern bleibt in Grenzen, die anderswo herkommen. So steht es auch im
Bildschirm: «Eigene Grenzen, keine geprüfte Regel».

**Grenzen** (`src/domain/ownAdaptation.ts`):

| Einheit | Grenze |
|---|---|
| aus einer Regel des Registers (berechneter Plan) | nur die Spanne der Regel (`prescription`, z. B. Maximalkraft 2–3 Sätze). Nennt die Regel keine Spanne, bleibt die Position. Eigene Grenzen gelten hier nicht — Abweichen von der Regel geht über den Coach Override mit Grund |
| eigene Einheit, Grenze gesetzt | die Spanne, die der Mensch je Position festlegt («eigene Grenze, keine geprüfte Regel») |
| eigene Einheit, keine Grenze | **Kappung ohne Regel**: höchstens ±30 % um den ursprünglich geplanten Wert (Planversion 1). 30 % ist der größte einzelne Wunsch; mehrere Anpassungen entfernen sich so nicht weiter vom Plan als ein größter Wunsch. Produktfestlegung |
| offene Einheit | bleibt (keine Dosis) |

**Stellgröße** (Stufe n = |Wunsch|/10, je Position genau eine): Übung mit Sätzen
und Wiederholungen n = 1 → Wiederholungen ±1, n = 2 → Sätze ±1, n = 3 → Sätze ±2;
Intervalle → Wiederholungen ±n; wiederholte Sprints n = 1 → Wiederholungen ±1,
sonst Sätze ±(n−1); eigene Einheit nur mit Dauer → Dauer ±n·10 %.

**Ablauf** wie bei Bibliotheksplänen: Rückmeldung 1–5 und Schmerz im Player,
Vorschlag aus dem Review (frühestens 3 Tage, ab 2 Rückmeldungen), eigener
Wunsch, Vorschau mit Vorher/Nachher und der Grenze je Änderung, erst
«Übernehmen» legt eine neue Planversion an, die letzte ist rücknehmbar.
Schmerz in 14 Tagen sperrt jede Steigerung. Eine eigene Einheit gilt für
mehrere Wochen; die Änderung gilt für ihre kommenden Termine, Einheiten mit
abgelaufener letzter Woche bleiben, erledigte Termine behalten ihr Satz-Log.

**Speicher, ohne Schemaänderung.** Die Änderungsliste nutzt das vorhandene
Format (`adjustments`, Felder `sets`/`reps`/`durationMin`); die Dauer der
Einheit selbst steht als Teil 12 (`SESSION_PART`; Teile sind 0–11, das Format
erlaubt 0–12). Die eigenen Grenzen liegen ab Schema 48 **am Block**
(`trainingBlocks[].ownBounds`, bereinigt mit `cleanBounds`, Store-Methode
`saveOwnBounds`) und gehen mit dem Bestand auf andere Geräte. Bis Schema 47
lagen sie auf dem Gerät (`kydon.ownBounds.v1`); der Ladeweg übernimmt sie
einmal und entfernt den alten Schlüssel (`src/lib/store/legacySettings.ts`).
Fehlen sie, gilt die Kappung — nie «keine Grenze».

Prüffall: `tests/ownAdaptation.spec.ts`.

## KYDON-Coach (27. Oktober 2026, Bereich 10)

Nach bestandenem Bewertungstor (`/plan/pruefung`, `domain/planGate.ts`)
empfiehlt KYDON **einen Bibliotheksplan** und nennt bis zu zwei weitere
(`src/domain/coachRecommend.ts`, Bildschirm `CoachRecommendation` unter dem
Tor). Deterministisch, ohne Sprachmodell.

- **Voraussetzung:** Tor offen **und** jeder Pflichttest hat eine Messung
  innerhalb seines Höchstalters. Sonst steht da, was fehlt.
- **Pflichttests je Profil:** die Kerntests der Sportart (`role: 'core'`) —
  dieselbe Quelle wie «5 von 6 Kerntests» auf Heute. Höchstens 6
  (`MAX_REQUIRED_TESTS`). **Ergänzt am 28.10.** (Entscheidung des
  Auftraggebers): Profile unter 6 Kerntests bekommen die Tests, die die
  **Mastertabelle v2 für genau diese Disziplin als «Kern»** nennt
  (`PROMOTED_CORE` in `src/data/sportProfilesMasterV2.ts`; Beleg ist der
  `add`-Aufruf der Tabelle, die Rolle steht weiter im `documentLabel`), nur
  Feldtests, höchstens bis 6, bei mehr Kandidaten in Tabellenreihenfolge.
  Nicht hochgestuft: «Zusatz»-Nennungen, Ergänzungen mit eigenem Grund und
  Nennungen der Testbibliothek — dort sagt die Quelle selbst, dass der Test
  das Profil nicht trägt (`tests/documentCoverage.spec.ts`: eine Ergänzung
  trägt nie ein Profil). Verteilung danach: 23 Profile haben 6, 11 haben 5,
  7 haben 4, 5 haben 3, 7 haben 2 (vorher 11/11/14/9/8; 800 m und 1500 m
  kamen am 28.10. mit dem Auftrag «Kerntests 800 m und 1500 m» dazu). Prüffall:
  `tests/sportProfilesCore.spec.ts`. Die Hochstufungen:

  | Profil | neu Kerntest (Mastertabelle v2, «Kern») | jetzt |
  |---|---|---|
  | Boxen | Medizinballstoß sitzend (`seated_med_ball_throw`) | 6 |
  | Karate | Plyo-Liegestütz 10 s (`plyo_push_up_10s`) | 6 |
  | Allgemeine Fitness | `gpp_circuit`, `pistol_squat_test` | 6 |
  | 5 km | `critical_speed_run` | 5 |
  | 10 km | `critical_speed_run` | 4 |
  | Trailrunning | `wall_sit_hold` | 5 |
  | Ultramarathon | `vt1_talk_test` | 4 |
  | Ironman (Langdistanz) | `vt1_talk_test` | 6 |
  | Spezialeinheiten | `weighted_pull_up_1rm` | 4 |
  | Basketball | `ift_30_15` | 6 |
  | Handball | `ift_30_15`, `seated_med_ball_throw` | 6 |
  | Volleyball | `drop_jump_rsi` | 5 |
  | Rugby | `illinois_agility`, `bronco_shuttle_1200m` | 6 |
  | Weitsprung | `drop_jump_rsi`, `five_bound_test` | 6 |
  | Sprint / Schnellkraft | `flying_sprint_20m`, `drop_jump_rsi` | 6 |
  | Rudern | `row_500m`, `inverted_row_max_reps` | 5 |
  | Fußball | `illinois_agility`, `run_5min_mas`, `ift_30_15`, `copenhagen_adductor_hold` | 6 |
  | 800 m | `run_3min_all_out`, `flying_sprint_20m` (hinter den 4 aus dem Gesamtmaster v3, 8.1) | 6 |
  | 1500 m | `critical_speed_run`, `run_5min_mas` (hinter den 4 aus dem Gesamtmaster v3, 8.2) | 6 |

  Mehr «Kern»-Kandidaten als Plätze (bleiben Zusatztests): Boxen
  `plyo_push_up_10s`, Allgemeine Fitness `burpee_test_3min`, Sprint / Schnellkraft
  `single_leg_hamstring_bridge`, Fußball `single_leg_hamstring_bridge`.

  **Belegt nur N Kerntests** — nicht aufgefüllt, weil keine Quelle einen
  weiteren Test für diese Disziplin als Kern nennt (die Zahlen in Klammern:
  Kandidaten, die die Mastertabelle nur als «Zusatz» bzw. die Testbibliothek
  nennt; sie hochzustufen wäre eine eigene Entscheidung je Profil):

  | Profil | Kerntests | warum nicht 6 |
  |---|---|---|
  | Muay Thai, Taekwondo, Ju-Jutsu | 5 | nur «Zusatz» (9 / 7 / 5); Taekwondo dazu Testbibliothek (2) |
  | Functional Fitness | 5 | nur «Zusatz» (16) |
  | 5 km, Trailrunning | 5 | nach der Ergänzung kein weiterer «Kern» (Zusatz 4 / 5) |
  | Triathlon Sprint, Olympisch, 70.3 | 5 | nur «Zusatz» (je 1); Sprint/Olympisch dazu Testbibliothek (2) |
  | Volleyball, Rudern | 5 | nach der Ergänzung kein weiterer «Kern» (Zusatz 6 / 5) |
  | Pencak Silat, Fechten | 4 | nur «Zusatz» (2 / 4), Testbibliothek (2 / 3) |
  | 10 km, Ultramarathon | 4 | nach der Ergänzung kein weiterer «Kern» (Zusatz 4 / 1) |
  | Straßenrennen (Rad) | 4 | nur «Zusatz» (2), Testbibliothek (1) |
  | Spezialeinheiten | 4 | nach der Ergänzung kein weiterer «Kern» (Zusatz 14) |
  | Cricket | 4 | nur «Zusatz» (6) |
  | Halbmarathon | 3 | nur «Zusatz» (3) |
  | Mountainbike, Gravel | 3 | nur «Zusatz» (je 2) |
  | Freistil | 3 | nur «Zusatz» (1), Testbibliothek (1) |
  | Kraftdreikampf | 3 | nur «Zusatz» (7); die drei Wettkampflifts sind das Profil |
  | Marathon | 2 | nur «Zusatz» (4), Testbibliothek (1) |
  | Zeitfahren | 2 | kein Kandidat außer Testbibliothek (1) |
  | Bahnradsport, Brust, Schmetterling, Freiwasser | 2 | kein Kandidat |
  | Rücken | 2 | nur «Zusatz» (1) |

- **Höchstalter je Test** (`src/data/coachSettings.ts`): Standard **120 Tage**
  — gleich der Grenze des Tors (sonst sagten Tor und Empfehlung über dieselbe
  Messung Verschiedenes), und genug für einen 8–12-Wochen-Plan samt Messung am
  Blockende. **Produkteinstellung, kein Normwert**, im Bildschirm so
  gekennzeichnet. Je Test im Code hinterlegbar über `TEST_MAX_AGE_DAYS` (Slug →
  Tage, Grund daneben). **Seit 28.10. in der Oberfläche einstellbar:** unter
  der Empfehlung «Höchstalter einstellen» (Blatt im ruhigen Design) —
  Standard für alle Tests und je Pflichttest überschreiben, je Wert und
  insgesamt zurücksetzen; Grenzen 14–730 Tage (Eingaben außerhalb werden auf
  die Grenze gesetzt). Auflösung (`src/domain/testMaxAge.ts`, rein): eigener
  Wert des Tests → Produktwert des Tests → eigener Standard → 120 Tage. Das
  Tor rechnet weiter mit 120 Tagen; das Blatt sagt es. Gespeichert ab Schema
  48 im Bestand, je Athlet (`athletes[].coachMaxAge`, Store-Methode
  `saveCoachMaxAge`). Bis Schema 47 lag es auf dem Gerät
  (`kydon.coachMaxAge.v1`); der Ladeweg übernimmt den Wert einmal für jeden
  Athleten ohne eigenen Wert und entfernt den alten Schlüssel
  (`src/lib/store/legacySettings.ts`).
- **Auswahl:** Sportart (`planFit`: für die Sportart gebaut vor «unterstützt»,
  «anderer Schwerpunkt» nie) → größte belegte Lücke (offene, gemessene Achse
  mit größtem Hebel; Plan, dessen Ziel diese Fähigkeit trainiert, vor) →
  Hinweise: Phase (Wettkampf in ≤ 12 Wochen → spezifische Phase, sonst
  Aufbau; falsche Phase zählt doppelt), Plan länger als die Zeit bis zum
  Wettkampf, Einheiten je Woche gegen Profil, Gerät am Ort gegen die Übungen
  des Plans, Trainingsalter unter einem Jahr → Einsteiger. Alles
  Produktfestlegungen, Teil des Reviews.
- **Erklärung:** «Warum dieser Plan» und «Was nicht passt» als Liste.
- **Prüfstatus (Regel 11):** geprüft erst, wenn alle Regeln des Plans geprüft
  sind; ungeprüfte Pläne empfiehlt der Coach nur im Vorschaumodus und sagt
  «fachlich ungeprüft – Testphase: n von m Regeln».
- **Nichts ohne Bestätigung:** «Plan ansehen» führt auf die Seite des Plans;
  übernommen wird dort mit eigenem Tipp (bei laufendem Block mit Rückfrage).
- Das Tor ist jetzt auch für Sportarten mit Bibliotheksplänen ohne
  Pilotfamilie erreichbar (z. B. Laufen, Powerlifting); «Plan berechnen» gibt
  es dort weiterhin nicht.

Prüffälle: `tests/coachRecommend.spec.ts` (auch Höchstalter: Fachlogik und Blatt),
`tests/sportProfilesCore.spec.ts` (Ergänzung der Kerntests).

## Kalender, Satz-Log, Ersatz (Schema 42)

**Termine.** Jede Einheit eines Blocks hat je Woche einen Termin mit echtem
Datum (`occurrences` in `domain/trainingBlock.ts`). Ein einzelner Termin lässt
sich frei verschieben (`moveOccurrence`): jeder Tag ab heute bis zwei Wochen
nach Blockende, auch über Wochengrenzen, **ohne Grund** — der Athlet plant
seine Woche. Gespeichert wird nur die Abweichung (`block.moves`: Einheit,
geplanter Tag → neuer Tag); zurück auf den geplanten Tag löscht sie.

- Gesperrt: Erledigtes, Vergangenheit, zwei Schlüsseleinheiten an einem Tag
  (Planungsregel 1).
- Hinweis, keine Sperre (`moveWarnings`): harte Tage hintereinander,
  Wettkampfnähe (≤ 2 Tage bei Schlüsseleinheiten), voller Tag, außerhalb des
  Blocks.
- Die ganze Serie auf einen anderen Wochentag zu legen bleibt Coach Override
  mit Grund (`overrideSession`); einzelne Verschiebungen dieser Einheit
  fallen dabei weg.
- Verpasste Termine (vor heute, nicht erledigt) stehen oben im Kalender:
  «Heute nachholen» oder «Tag wählen». Nichts verschiebt sich von selbst.
- Erledigt wird ein Termin über seinen geplanten Tag: `completion.planDay`
  hält ihn fest, wenn an einem anderen Tag trainiert wurde. Wochenprüfung
  und Bericht zählen darum richtig.
- Export: «In den Gerätekalender» schreibt die offenen Termine als `.ics`
  (ganztägig, solange keine Uhrzeit gesetzt ist — die App erfindet keine;
  ab Schema 47 mit Uhrzeit und Alarm, siehe unten).

**Satz-Log.** Im Player hat jede Übung (Bibliothek, Regel-Kraft, eigene) eine
Zeile je Satz. Welche Felder (höchstens drei), sagt der Parametervertrag der
Übung (`setFieldsFor`). Ein Satz zählt erst mit Haken; nach dem Haken läuft
die Pause aus dem Plan. «Letztes Mal» zeigt die Sätze der jüngsten Einheit
mit derselben Übung — nur Anzeige, kein Vorschlag. Gespeichert in
`completion.sets`; Sätze mit Wiederholungen gehen zusätzlich als Workout ins
Trainingslog (Verlauf, e1RM), ohne Dauer und RPE — die Last trägt das
Tagebuch, an genau einer Stelle.

**Ersatz.** «Ersetzen» bietet zuerst die Ersatzübungen des Plans
(`substitutions` des Seeds), dann gleiches Bewegungsmuster
(`substituteOptions`). Eine selbst geführte Übung wird nie durch eine «nur mit
Trainer» ersetzt. Dosis und Methodenregel der Position bleiben. Standard:
nur heute (`completion.swaps`); auf Wunsch auch in den folgenden Einheiten —
dann als neue Planversion mit Änderungsliste (`source: substitution`),
rücknehmbar wie jede Anpassung.

## Training starten (9. Oktober 2026)

Ein Knopf «Training starten» steht oben im Plan-Hub, mit und ohne Plan. Auf
«Heute» führt der Link ohne Einheit ebenfalls dorthin. Er öffnet
`/plan/start` (`TrainingStartScreen`).

**Aus dem Plan.** Angezeigt werden die offenen Termine von heute, die
verpassten (neueste zuerst) und die der nächsten 14 Tage (`openToDo`). Jeder
Termin lässt sich jetzt durchführen, auch der von morgen. Der Player
(`/plan/heute?s=<Einheit>&d=<geplanter Tag>`, `findOpenOccurrence`) sagt
dann: «Geplant für … – zählt für diesen Termin.» Beim Abschluss hält
`completion.planDay` den geplanten Tag fest. Kalender, Hub, Wochenprüfung
und Bericht zeigen den Termin dadurch als erledigt, ohne neues Feld und ohne
Migration. Im Kalender heißt derselbe Weg «Jetzt durchführen».

**Ohne Plan (freies Training).** Es zählt als Training, hakt aber keinen
Termin ab (`domain/freeSession.ts`). Es gibt drei Wege:

- **Etwas eintragen:** öffnet den Editor des Trainingslogs (`/training?neu=1`).
- **Aus dem Katalog:** eine Einheit aus einem fertigen Plan, Woche wählbar,
  ohne den Plan zu übernehmen (`librarySession`). Inhalt und Dosis sind die
  des Plans, die Kennung ist eigen. Hinweis «fachlich ungeprüft» wie in der
  Bibliothek.
- **Selbst zusammenstellen:** Name, höchstens 12 Übungen aus der
  Übungsdatenbank, je Übung Sätze und Wiederholungen oder Zeit
  (`customSession`). Keine Regel, keine Dosisvorgabe.

Der freie Player (`/plan/frei`) hat Satz-Log und Ersatz nur für heute; «auch
künftig» entfällt, weil es keinen Plan gibt. Dazu kommen Minuten und RPE.
Speichern (`logFreeSession`) legt eine Einheit im Tagebuch an (Last, Notiz
`frei:<Name>`) und ein Workout im Trainingslog (Sätze mit Wiederholungen).
Kein Block wird verändert.

## Start aus der geplanten Einheit (27. Oktober 2026)

Der Player zeigt oben «Training starten». Aus der Beschreibung einer
Bibliotheks-Einheit liest `domain/sessionStart.ts`, womit gestartet wird:

- «6 × 800 m, Pause 400 m Trab» → Lauf-Tracker mit Intervallen nach Strecke,
  Wiederholungen und Strecke vorgegeben. Eine Pause nach Strecke hat keine
  Zeit; sie bleibt einstellbar, der Plantext steht daneben.
- «6 × 30 s zügig / 90 s locker», «3 × 6 min, Pause 2 min» → Rundenuhr mit
  Intervallen.
- Dauerläufe → freier Lauf. Rundenuhr und Lauf stehen immer zur Wahl.

Nach dem Beenden geht es zurück in den Player; Dauer, Anstrengung und
Strecke sind übernommen, eingetragen wird dort — einmal. Lauf und Uhr legen
dann keinen eigenen Tagebucheintrag an (sonst zählte die Last doppelt).
Prüffall: `tests/sessionStart.spec.ts`.

## Suche (25. Oktober 2026)

Anlass: Das Norwegian 4×4 stand als Einheit im 10-km-Plan, war aber nur
über «Katalog → Plan → Woche» zu erreichen. Die Suche (`/suche`, Lupe in der
Kopfzeile, Feld oben in «Training starten» und im Testbereich) findet in
einem Feld:

- **Einheiten** aus allen Plänen, je Plan einmal mit der Dosis ihrer ersten
  Woche. «Starten» baut sie wie der Katalog (`librarySession`) und führt in
  den freien Player. Der Hinweis «fachlich ungeprüft» steht über der
  Gruppe. Ohne Trainingsbereich im Bau (`VITE_TRAINING_PLAN`) gibt
  es keine Einheiten, Pläne und Übungen in der Suche.
- **Tests**, **Sportarten**, **Pläne** und **Übungen**.

Gesucht wird nach Namen (auch «4x4», «4 x 4», «VO₂max»), nach Sportart
(«Judo» findet auch die Judo-Tests und den Grappling-Plan) und nach
Trainingsziel. Ziele sind ein Wort im Feld («Griffkraft») oder ein Chip.
Die Zuordnung steht in `src/data/searchFocus.ts`: Tests über ihre Kategorie
plus eine Ergänzungsliste (VO2max, Schwelle, Griff, Rumpf), Einheiten über
ihre Vorlage, Übungen über Kategorie und Bewegungsmuster, Pläne über ihr
Ziel und ihre Einheiten. Die Zuordnung ist eine Einordnung zum Finden, keine
Wirkungsaussage; sie gehört wie die Regeln zum fachlichen Review.
Prüffall: `tests/search.spec.ts`.

**Ziel und Sportart je Treffer (27. Oktober 2026).** Unter Einheiten und
Übungen steht, für welche Ziele sie eingeordnet sind («Ziele: Griffkraft,
Rumpf»). Ist im Profil eine Sportart gewählt, steht dazu, ob deren
Testprofil das Ziel misst: im Kerntest, als Zusatztest oder nicht
(`sportFocusRoles`, `focusFit` in `src/domain/search.ts`). Das ist eine
Aussage über das Testprofil der Sportart, keine Wirkungsaussage über die
Übung. Prüffall: `tests/catalogProposal.spec.ts`.

## Supersätze und Rotation (27. Oktober 2026, Schema 44)

Vorbild openGym (AGPL, nur Idee, eigene Umsetzung).

- **Supersatz.** Im eigenen Plan verbindet «Mit vorheriger verbinden» eine
  Übung mit der darüber; die Gruppe bekommt einen Buchstaben (A–F, Feld
  `superset` am Planteil). Ein Buchstabe allein gilt nicht. Im Player
  wechseln die Übungen einer Gruppe Satz für Satz ab; der Pausenring läuft
  erst, wenn die Runde durch ist (`src/domain/superset.ts`).
- **Rotation statt Wochentage.** Ein Schalter im eigenen Plan
  (`rotation` am Block): Die Einheiten laufen als Reihe A, B, C … ohne
  festen Tag. Die nächste offene Einheit ist ab heute dran, die folgenden
  verteilen sich nach Einheiten je Woche. Nichts gilt als verpasst, nichts
  wird verschoben; Training an einem beliebigen Tag schiebt die Reihe
  weiter. Die Wochenprüfung zählt Erledigtes je Kalenderwoche. Ausschalten
  stellt die Wochentage wieder her (`occurrences` in
  `src/domain/trainingBlock.ts`).

Prüffall: `tests/supersetRotation.spec.ts`.

## Uhrzeit, Erinnerung, Meldungen an den Trainer (27. Oktober 2026, Schema 47)

**Uhrzeit (Bereich 19).** Termine bekommen optional eine Uhrzeit: Standard am
Block (`defaultTime`), je Einheit (`sessions[].time`) und je Termin
(`moves[].time`, auch ohne Tageswechsel). Plankalender, Blockansicht und
«Heute» zeigen sie. **Erinnerung** am Block (`reminder`: Vorlauf vor der
Uhrzeit, Tageszeit für ganztägige Termine): mit Push über den Server
(neue Tabelle `push_training`, nur Zeitpunkte, Aktion `training` der Funktion
`push`), sonst lokal und nur bei offener App. **Gerätekalender:** der Export
schreibt Uhrzeiten als Wanduhrzeit mit `TZID` der Gerätezeitzone samt
`VTIMEZONE` (seit 28.10.; vorher UTC) und `VALARM`. Zwei Richtungen gehen in
einer PWA nicht; ein abonnierbarer Kalender (webcal) ist als Folgeschritt
beschrieben. Alles Weitere: [kalender-erinnerung.md](kalender-erinnerung.md).

**Verschiebungen und Sätze beim Trainer (Bereich 17).** Neue vierte Freigabe
an der Zuweisung: «Verschiebungen und Sätze an den Trainer melden». Mit ihr
meldet der Block je erledigter Einheit den geplanten Tag und die erfassten
Sätze (Name, Wdh., Gewicht, Zeit, Strecke, RPE/RIR — ohne Gerätekennungen,
`domain/assignmentReport.ts`) und alle verschobenen Termine (von → nach,
Uhrzeit). Der Trainer sieht sie unter «Fortschritt» (Zuweisen).

- Vorgabe: an für neue Zuweisungen, nur wirksam mit «erledigt»; beim Annehmen
  abwählbar, am Plan jederzeit schaltbar, mit Hinweis. Bestehende Zuweisungen
  stehen auf aus (ihrer Freigabe fehlte diese Erweiterung).
- Ausschalten stoppt künftige Meldungen (der Server verwirft sie zusätzlich)
  und löscht die gemeldeten Verschiebungen, Sätze und geplanten Tage.
- Server: Migration `20261027100000_plan_assignment_details.sql` — Spalte
  `share_details`, Spalten `planned_day`/`sets` an den Ergebnissen, Tabelle
  `plan_assignment_moves` mit RLS (Athlet liest eigene, keine
  Schreibrichtlinie), Funktionen `set_plan_assignment_details`,
  `report_plan_moves`, `coach_plan_moves`, erweitert `report_plan_completion`
  (alter Aufruf bleibt gültig) und `coach_plan_progress`. Trainer liest nur
  bei aktiver Verknüpfung und aktueller Freigabe.
- Kennt der Server die Spalte noch nicht, liest die App die Zuweisungen
  ohne sie und meldet nichts Zusätzliches.

**Ergebnis an der Plan-Erledigung.** `completions[]` hat optional `rounds`,
`reps`, `distanceM` (Grenzen wie die Tagebuch-Einheit, Schema 46);
`completePlannedSession({ …, result })` nimmt sie an
(`completionResultFields`). Die Oberfläche dazu folgt.

Prüffall: `tests/kalenderErinnerung.spec.ts`.

## Offene Bereiche (nachzureichen)

| # | Bereich | Was fehlt | Wer |
|---|---|---|---|
| 1 | Fachliche Prüfung | Alle 37 Methodenregeln stehen auf `DRAFT_UNREVIEWED`; erst ein Review (Name, Datum, Volltext) macht Pläne «geprüft» | Fachexperte |
| 2 | Quellen | v4.1: `MR_L6` auf Rønnestad & Mujika 2014 korrigiert, K1/K2/K5 auf RELATED, Taper-Quelle mit Autoren. Weiter offen: 18 Regeln ohne Studienquelle (H1–H4, TS5, TS9, TS11, TS13–16, TS25–29, K3, K8) | Autor des Seeds |
| 3 | Messfehler der neuen Tests | v4.1 nennt je Test einen typischen Messfehler aus der Literatur (Hopkins 2000, ungeprüft) — angezeigt, aber nicht zum Urteilen benutzt; «besser/schlechter» weiter nur mit eigenem Messfehler (Regel 7) | Fachexperte |
| 4 | Übersetzung der Inhalte | erledigt (27.10.): alle sichtbaren Texte der 128 Übungen, 16 Pläne, 37 Regeln und 10 Seed-Tests in en, fr, es, nl, da, sv, nb (1 982 Texte je Sprache). Welche Felder sichtbar sind, steht nur in `domain/libraryI18n.ts`; Tabellen je Sprache und Bereich unter `src/data/library/i18n/<sprache>/` (Schlüssel = Prüfsumme des deutschen Texts, nachgeladen, nicht im Startpaket; fehlt ein Eintrag, bleibt Deutsch). Nicht übersetzt: Quellen, Autoren, DOIs, Kennungen, Zahlen. `node scripts/libraryI18n.mjs` zeigt Lücken (`missing`) und prüft Zahlen/Kennungen (`check`); `tests/libraryI18n.spec.ts` sichert Vollständigkeit, gleiche Zahlen und dieselbe Fachlogik in jeder Sprache. Ändert sich der Seed, fehlen die geänderten Texte, bis sie nachübersetzt sind. Offen: fachliche Durchsicht durch Muttersprachler | Redaktion |
| 5 | Sportzuordnungen der Übungen | v4.1: Sporttransfer-Entwurf je Übung (aus Bewegungsmustern, EXTRAPOLATED, ungeprüft) im Übungsdetail; geprüfte Recherche je Übung/Sportart fehlt | Redaktion |
| 6 | Breite der Bibliothek | 16 Pläne in voller Tiefe; 424 Katalog-Programme des Gesamtmasters noch nicht materialisiert; Kampfsport nur Grappling Base + Striking Conditioning | Autor des Seeds |
| 7 | Deload-/Taperwochen | Prüffall steht (`auditDeload`, 27.10.): RPE gegen die Obergrenze, Umfang (Sätze) gegen das Band von TS5. **Befund für den Seed-Autor:** HYROX Performance 12 W (W4 0,94, W8 0,94, W12 0,84 des Normalumfangs, Band 0,5–0,7) und Powerlifting Peak 8 W (W8 0,29, unter dem Band). Umfang aus Sätzen ist eine Näherung (Toleranz 0,05); bei Laufplänen mit K6/L7 besteht der Umfang aus Strecke und Zeit und wird nicht geprüft | Autor des Seeds |
| 8 | Prüflücke | erledigt: `distance_m` und `work_s`/`holds_s` waren schon im Prüffall; neu Pause (`rest_s`/`pause_s`) und Prozent des 1RM (`intensity_pct_1rm`/`load_pct_1rm`), jeweils gegen die Regel der Position. Kein Befund. Nicht geprüft: Kontakte, Runden, Intervalle und Prozent HFmax (Konditionierung hat im Seed keine Zahlen je Position) | — |
| 9 | Adaptive Anpassung | erledigt (27.10.): eigene und berechnete Pläne haben dieselbe Mechanik; Grenzen aus der Regel (berechnet), vom Menschen je Position oder Kappung ohne Regel ±30 % — siehe «Anpassung eigener und berechneter Pläne». Grenzen liegen auf dem Gerät (kein Schemafeld) | — |
| 10 | KYDON-Coach | erledigt (27.10.): Empfehlung eines Bibliotheksplans nach bestandenem Tor, Pflichttests = Kerntests des Profils (höchstens 6), Höchstalter je Test (Standard 120 Tage, Produkteinstellung) — siehe «KYDON-Coach». Erledigt 28.10.: Profile unter 6 Kerntests mit «Kern»-Nennungen der Mastertabelle v2 ergänzt (17 Profile, dazu 800 m und 1500 m am selben Tag); Höchstalter in der Oberfläche einstellbar. Offen: 30 Profile bleiben belegt unter 6 (Liste unter «KYDON-Coach»), Hochstufung von «Zusatz»-Nennungen wäre je Profil zu entscheiden | Entscheidung |
| 11 | Erfassbare Werte im Player | erledigt (27.10., Schema 45): Sätze auf Zeit oder Strecke gehen aus dem Player ins Trainingslog, lassen sich im Editor erfassen (Wdh. / Zeit / Strecke) und kommen aus Strong (Sekunden) und Hevy (Sekunden, km, Meilen) mit. Sie zählen als Arbeitssatz je Muskel, nicht ins Volumen in kg·Wdh und nicht in den e1RM. Strecke aus Strong nicht, weil die Datei ihre Einheit nicht nennt | — |
| 12 | Ersatz im Player | erledigt (27.10.): Gerätefilter im Ersatz. «Was hast du hier?» mit den Geräten, die bei der Übung und ihren Ersatzübungen vorkommen; gespeichert auf dem Gerät (Eigenschaft des Ortes, wie im Testkatalog). Gilt auch für die Ersatzübungen des Plans. Eines der genannten Geräte genügt (die Liste nennt Alternativen); bei Step-up und Mid-Thigh Pull fehlt das Zubehör in der Prüfung, dort zeigt der Filter eher zu viel als zu wenig | — |
| 13 | Medien | openGym-Medien gesperrt (Rechte ungeklärt); nur 35 Übungen haben Bilder (aus dem alten Katalog) | Rechteklärung |
| 14 | Trainer-Zuweisung von Bibliotheksplänen | erledigt (27.10.): Prüffall über alle 16 Pläne (`tests/planLibraryAssign.spec.ts`). Gefunden und behoben: Bibliotheksübungen kamen als leere Einheiten an, Absichten wie METCON/MOBILITY/GPP wurden übersprungen. Beim Empfänger ist es eine eigene Einheit ohne Evidenz | — |
| 15 | Olympisches Gewichtheben, Bodybuilding (Wettkampf) | im Seed bewusst nicht aufgenommen | Re-Evaluation |
| 16 | 800 m / 1500 m | nutzen die 5-km-/10-km-Pläne als Basis, nicht disziplinspezifisch | Seed |
| 17 | Verschiebungen beim Trainer | gebaut (27.10., Schema 47): Freigabe «Verschiebungen und Sätze» (Vorgabe an, abschaltbar, löscht), geplanter Tag, Sätze und verschobene Termine beim Trainer. **Offen:** Migration `20261027100000_plan_assignment_details.sql` einspielen (vor dem Ausliefern der App, sonst bleibt die Freigabe aus); Satz in der Datenschutzerklärung («Pläne vom Trainer») | Einspielen + Rechtstext |
| 18 | Blockansicht | erledigt (27.10.): jede Einheit zeigt ihr Datum, «verschoben vom …», erledigt/offen/verpasst; Reihenfolge-Pläne zeigen «Einheit A» | — |
| 19 | Uhrzeit und Erinnerung | gebaut (27.10., Schema 47): Uhrzeit je Block/Einheit/Termin, Erinnerung per Push (`push_training`) oder lokal bei offener App, Kalenderexport mit Uhrzeit und Alarm. **Offen:** Migration `20261027110000_push_training.sql` und Funktion `push` einspielen; Rechtstext (Zeitpunkte an den Server); zwei Richtungen mit dem Gerätekalender gehen in einer PWA nicht; webcal-Abo als Folgeschritt beschrieben ([kalender-erinnerung.md](kalender-erinnerung.md)) | Einspielen + Entscheidung (webcal) |
| 20 | Wettkämpfe und Tests im Kalender | erledigt (27.10.): Plankalender zeigt Wettkampf aus dem Profil, Testtage, Diagnostiktermine und fällige Nachmessungen (`domain/calendarEvents.ts`). Mehrere Wettkämpfe gibt es im Profil nicht, nur einen | — |
| 21 | Verfügbarkeit | keine Sperrtage (Urlaub, Krankheit) und keine Wochenvorlage «an welchen Tagen kann ich» für automatisches Umplanen | Entscheidung + Bau |
