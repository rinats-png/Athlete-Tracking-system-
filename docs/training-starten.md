# Training starten — ein Knopf, Vollbild, Uhr immer sichtbar

Stand 28.10.2026. Entscheidungen des Auftraggebers zu den offenen Fragen
stehen unter «Beschlossen». Verbindlich zusammen mit
`docs/vollbild-workout.md` und `docs/design-ruhig.md`.

## Problem

Bis ein Training läuft, braucht es zu viele Schritte, und die Wege sind
uneinheitlich: «Training starten», Timer-Auswahl, Startvorschläge im
Player, «Vollbild» in der Satzkarte. Kraft startet in der Karte statt im
Vollbild; gemischte Einheiten landen im Player ohne sichtbare Uhr; eine
vergessene Sitzung läuft stundenlang weiter. Im Kraft-Vollbild stand ein
fremdes Bild (Bankdrücken bei Front Squat → Thruster), das Gewicht auf
0 kg statt vom letzten Mal, der Supersatz-Titel über zwei Zeilen.

## Anforderungen

**A1 Ein Einstieg.** Jede Einheit hat genau einen Hauptknopf «Training
starten». Der freie Timer bleibt als eigener Eintrag unter «Training»
(F7), steht aber nicht im Startweg. Höchstens 2 Tipps von Heute, Plan
oder Katalog bis zur laufenden Uhr (Einheiten ohne Einstellungen).

**A2 Beschreibung → Start → Vollbild.** Kein Zwischenbildschirm außer dem
Einstellungsblatt (A3).

**A3 Einstellungen nur, wo sie nützen.** Höchstens ein Blatt, Werte
vorausgefüllt (Plan → letztes Mal → leer), «Start» immer an derselben
Stelle, übernehmen ohne Änderung möglich. Änderungen gelten nur für diese
Einheit; der Plan ändert sich nur über die bestehende Anpassung.

**A4 Vollbild für alle Arten** (Kraft, Lauf, Intervalle, Rundenuhr,
gemischt). Die Satzkarte ist der Weg zum Bearbeiten (✕). Ausnahme nur
über die Einstellung «mit Karte starten» (F6).

**A5 Uhr immer sichtbar.** Gesamtzeit oben mittig in jedem Vollbild, feste
Lage und Größe; bei Phasen zusätzlich groß die Phasen- bzw. Restzeit.
Läuft bei Sperre und App-Wechsel weiter.

**A6 Reduziert.** Uhr, eine Hauptzahl, höchstens eine Nebenzahl,
Hauptknopf, Sperre, ✕, Hinweis «Nächste». Höchstens 6 bedienbare
Elemente. Name höchstens 2 Zeilen; bei Supersätzen nur die aktuelle
Übung. Kamera, Plattenrechner, Verlauf in Karte oder Blatt.

**A7 Richtige Werte und Bilder.** Gewicht/Wiederholungen vom letzten Satz
dieser Übung, sonst Plan. Bild nur der aktuellen Übung, sonst neutrales
Sportbild — nie eine andere Übung.

**A8 Vergessene Sitzung.** Nach 3 h ohne Ende wird die Sitzung mit der
bis dahin erfassten Zeit (letzte Aktivität) gespeichert und beendet; die
Leiste zeigt keine Stundenzahlen weiter (F3).

**A9 Rahmen.** Ohne Netz, 8 Sprachen, Tastatur/Screenreader, «Bewegung
reduzieren».

## Arten und Einstellungen vor dem Start

| Art | Blatt | Felder | Hauptzahl |
|---|---|---|---|
| Kraft mit Last | ja | Gewicht je Übung, Wdh., Sätze; Progressionshinweis (2-für-2, nur Vorschau) | Wdh., darunter Gewicht |
| Kraft Körpergewicht | nur mit Zusatzlast | Wdh., Sätze, Zusatzlast | Wdh. |
| Laufintervalle | ja | Zielpace min/km oder Zielzeit je Abschnitt, Anzahl, Pausenart | Phasenzeit, darunter Pace |
| Dauerlauf | ja | Zielpace oder Zieldauer oder Zielstrecke | Gesamtzeit, darunter Pace |
| Rundenuhr (AMRAP, EMOM, Tabata, Zeitintervalle) | nein | – | Phasenzeit, darunter Runde |
| Gemischt | Blatt des ersten Kraftblocks | wie Kraft | je Block |
| Mobilität, Technik, Erholung | nein | – | Gesamtzeit |
| Rad, Rudern, Schwimmen | ja (F2) | ein Zielwert: Rad Watt, Rudern Zeit/500 m, Schwimmen Zeit/100 m | Gesamtzeit, darunter Zielwert |

## Beschlossen (28.10.2026)

- **F1 Zielpace:** alle drei Quellen. Aus dem Plan; aus einem gemessenen
  Test (abgeleitet nur mit Quelle, Evidenzangabe und Prüfstatus, Regel 11;
  ungeprüft nur hinter dem Vorschauschalter); freie Eingabe.
- **F2** Rad, Rudern, Schwimmen bekommen ein Blatt mit einem Zielwert.
- **F3** Vergessene Sitzung: nach 3 h automatisch speichern mit der bis
  dahin erfassten Zeit.
- **F4** Pace ohne GPS: berechnen, wenn die App es kann (Strecke je Runde
  bzw. Abschnitt bekannt); sonst händisch eintragen, freiwillig.
- **F5** Phasenwechsel werden angesagt — mit fest eingebauten Stimmen
  (weiblich und männlich, 8 Sprachen), siehe `docs/stimmen.md`.
- **F6** Einstellung «mit Karte starten» (für Trainer/Tablet/Kiosk).
- **F7** Freier Timer bleibt eigener Eintrag unter «Training».

## Umsetzung (Stand 28.10.2026)

| Teil | Wo |
|---|---|
| Art, Blatt, Ziel je Einheit (Tabelle oben); Vorbelegung Kraftblatt | `src/domain/trainingStart.ts` (`startPlanOf`, `strengthSheet`) |
| Zielwerte: Eingabe, Plan, Abschnittszeit, Pace aus bekannter Strecke, Pausenart, Zielpace aus Test | `src/domain/targetPace.ts` |
| Ableitung Zielpace aus Test: Quelle, Evidenz, Prüfstatus | `src/data/paceRules.ts` |
| 3-h-Regel: letzte Aktivität, vergessen, erfasste Zeit | `src/domain/activeWorkout.ts`; Eintrag `src/domain/forgottenWorkout.ts` |
| «Letztes Mal» aus Plan und Trainingslog; Folgesätze vom letzten Satz | `src/domain/setLog.ts` (`lastSetsAnywhere`, `carryForward`) |
| Abschnitt von Hand beenden ohne Standort (F4) | `src/domain/runTrack.ts` (`finishSegmentByHand`) |
| Einstellungsblatt (ein Blatt, «Start» unten, nur diese Einheit) | `src/features/workout/StartSheet.tsx`; Quellen sammeln `src/features/plan/startFlow.ts` |
| Ein Hauptknopf, Startweg je Art, Zeit-Vollbild | `src/features/plan/SessionPlayerScreen.tsx`, `src/features/workout/TimeStage.tsx` |
| Gesamtzeit oben mittig (Kopf ✕ · Zeit · Sperre) | `StageTotal`, `StageHeader` in `src/features/workout/Stage.tsx` |
| Satz-Vollbild reduziert, Bild nur der aktuellen Übung | `src/features/workout/SetStage.tsx`, `exerciseStageImage` in `src/data/visuals.ts` |
| Vergessene Einheit sichern, Hinweis | `src/features/workout/useForgottenWorkout.ts`, `saveForgotten.ts`, `ForgottenNotice.tsx` |
| «mit Karte starten», Ansagen | `src/features/profile/TrainingSettings.tsx`, `src/lib/workoutPrefs.ts` |
| Prüffälle | `tests/trainingStartFlow.spec.ts` (neu); angepasst `trainingStart`, `sessionStart`, `vollbild`, `workout` |

**Startweg.** «Training starten» (Heute, Training: `/plan/heute?auto=1`;
im Player der Knopf `player-go`) → Blatt, wo die Tabelle eines vorsieht →
«Start» → Vollbild. Das sind zwei Tipps mit Blatt, einer ohne. Kraft und
gemischt: Satz-Vollbild; nach dem letzten Satz führt derselbe Knopf zum
nächsten Block («Weiter: nächster Block», Lauf oder Uhr mit den Zahlen des
Plans). Laufintervalle und Dauerlauf: Lauf-Vollbild mit Zielwerten.
Rundenuhr: ohne Blatt direkt. Intervallblöcke der Regel: Schrittuhr im
Player-Vollbild. Mobilität, Technik, Erholung: Zeit-Vollbild ohne Blatt.
Rad, Rudern, Schwimmen: Blatt mit einem Zielwert, dann Zeit-Vollbild mit
dem Ziel als Nebenzahl. Freies Kraft-Training aus Katalog oder «Kraft frei»
startet ebenfalls im Vollbild (ohne Blatt: es gibt keinen Plan, Werte vom
letzten Mal). Wer den Player ohne `auto=1` öffnet (Kalender, Link), sieht
die Karte; die übrigen Startwege stehen dort klein unter dem Hauptknopf.

**Blatt.** Vorbelegung Plan → letztes Mal → leer. Kraft: Gewicht vom
letzten Arbeitssatz dieser Übung (Plan nennt keine kg), Wdh. und Sätze aus
dem Plan; Progressionshinweis (2-für-2) nur, wo die Regel in diesem Bau
gilt. Werte gehen als `overrides` in das Satz-Log dieser Einheit, der Plan
bleibt. Lauf: Anzahl, Strecke, Pause, Pausenart (aus «Trab» vorbelegt),
Zielpace oder Zielzeit je Abschnitt; Dauerlauf Zielpace, Zieldauer oder
Zielstrecke. Die zuletzt gewählten Zielwerte merkt sich das Gerät je
Beschreibung (`kydon.workout.targets.v1`).

**Zielpace aus Test (F1).** Belegt ist nur Riegels Zeitvorhersage (Formel-
register `run_race_riegel`): aus dem jüngsten Laufzeittest (Cooper, 1,5
Meilen, 5 km; höchstens 365 Tage alt) das Wettkampftempo über die
Zielstrecke, nur für 1,5–42,2 km (Bereich der Quelldaten), mit dem Exponent je Gruppe nach Riegels Tabelle (Männer 1,07732, Frauen 1,08283, Männer ab 40 1,05352; Frauen ab 40 ohne eigene Gruppe → Wert der Frauen; ohne Geschlechtsangabe 1,06), Entscheidung des Auftraggebers vom 28.10.2026; das Blatt nennt Exponent und Gruppe. Quelle Riegel
(1981), Evidenz niedrig, **fachlich ungeprüft** — darum nur im
Vorschaubau, mit Quelle, Evidenz und Prüfstatus im Blatt. Kürzere
Abschnitte (z. B. 800 m) bekommen keinen Wert; eine Regel «Intervalle bei
x % der kritischen Geschwindigkeit» ist nicht belegt hinterlegt und wurde
nicht erfunden. Ohne Test: Plan oder freie Eingabe.

**Vollbild (A4–A6).** Kopf überall gleich: ✕, Gesamtzeit mittig, Sperre;
im Zeit-Vollbild ist die Gesamtzeit selbst die Hauptzahl. Höchstens sechs
Bedienelemente: Satz-Vollbild ✕, Sperre, −, +, Nebenzahl (Tipp lässt −/+
das Gewicht verstellen), «Satz fertig»; Kamera, Scheibenrechner und
Verlauf nur in der Karte. Rundenuhr ✕, Sperre, +10 s, Pause, Weiter
(AMRAP: Runde zählen), Beenden; der Ton-Schalter liegt vor dem Start und
unter Profil → Training. Lauf ✕, Sperre, Runde bzw. «Abschnitt fertig»,
Pause, Nebenzahl (Tipp: Pace ↔ Strecke), Beenden; Puls unter dem Falz.
Name höchstens zwei Zeilen, im Supersatz nur die aktuelle Übung.

**A7 (Fehler Front Squat → Thruster).** Ursache Bild: die Bühne fiel bei
einer Übung ohne Foto auf `sessionImage` zurück, und das ist die ERSTE
bebilderte Übung der Einheit — in «Hybrid-Kraft» Kurzhantel-Bankdrücken.
Jetzt: Foto der aktuellen Übung oder das neutrale Sportbild
(`NEUTRAL_SPORT_IMAGE`). Ursache Gewicht: «letztes Mal» las nur erledigte
Planeinheiten; Sätze aus freiem Training (Trainingslog) fehlten, das Feld
blieb leer und −/+ begann bei 0. Jetzt Plan und Trainingslog (0 kg im Log
heißt dort «nicht erfasst» und wird nicht übernommen), und nach jedem
erledigten Satz übernehmen die offenen Folgesätze Gewicht und Wdh., solange
sie nicht von Hand geändert wurden.

**A8/F3 (vergessene Sitzung).** Jede Eingabe, jeder Satz, Pause/Weiter und
jeder Tipp auf den Bildschirm der Einheit (höchstens alle 30 s) vermerkt
die letzte Aktivität; beim Lauf zählt zurückgelegte Strecke, nicht ein
liegendes Telefon. Nach 3 h ohne Aktivität (geprüft beim Öffnen, bei
Rückkehr in den Vordergrund und jede Minute) wird die Einheit beendet und
mit der Zeit bis zur letzten Aktivität und den erfassten Sätzen ins
**Trainingslog** gesichert. Eine Anstrengung (RPE) wird nicht erfunden: ab
Schema 48 entsteht zusätzlich eine Tagebuch-Einheit mit RPE «nicht erfasst»
(`rpe: null` plus `rpeNotRecorded: true`, nie 0) und darum ohne Last
(`sessionLoad` = 0, Anzeige «RPE nicht erfasst»). Wird die RPE im
Trainingslog nachgetragen, ersetzt dieselbe Tagebuch-Einheit sie samt Last.
Eine geplante Einheit bleibt offen. Ohne Satz und unter einer Minute wird nur
beendet. Die Leiste zeigt nie mehr als die erfasste Zeit; ein Hinweis nennt,
was gesichert wurde.

**Beschwerden und Rückmeldung (23.12.2026).** Sind sie in der begonnenen
Planeinheit angekreuzt, gehen sie beim automatischen wie beim von Hand
ausgelösten Sichern mit: Mit gewählter Anstrengung entsteht die
Planerledigung (bei schon erledigtem Termin eine zusätzliche ohne Sätze).
Fehlt die Anstrengung, werden die Sätze gesichert, die Angaben auf dem Gerät
behalten (`kydon.workout.reports.v1`, kein Schemafeld, kein Abgleich) und beim
Öffnen nachgefragt; bis dahin sperren sie wie eine gespeicherte Meldung
(`withReports`, `domain/pendingReport.ts`). Gibt es die Planeinheit nicht
mehr, bleiben sie nur auf dem Gerät. Blockiert wird dadurch nichts.
Die Meldung gehört dem Konto, das die Einheit begonnen hat, und ihrem
Athleten: Andere sehen, beantworten und spüren sie nicht.

**Ausnahme lange Einheit (28.10.2026).** Ist eine Einheit länger als drei
Stunden geplant (`plannedDurationMin`, z. B. Rad drinnen im Zeit-Vollbild,
bei dem man nichts antippt), greift das automatische Sichern erst nach
geplanter Dauer + 60 min Puffer seit dem Start (`LONG_SESSION_BUFFER_MIN`,
`forgottenAfterMs` in `src/domain/activeWorkout.ts`); die 3 h ohne Aktivität
gelten zusätzlich weiter. Puffer: Ein-/Ausfahren, Verpflegungs- und
Toilettenpausen, später Beginn nach «Start» liegen im Bereich von Minuten bis
etwa einer halben Stunde; eine volle Stunde darüber ohne Tipp ist eher
vergessen als trainiert — Produktfestlegung, keine Studie. Gesichert wird
dann die Zeit bis zur letzten Aktivität, mindestens aber die Laufzeit bis zur
geplanten Dauer (nie darüber, Pausen abgezogen) — sonst verschwände genau die
Einheit ohne Tipp mit null Minuten. Eintrag und Hinweis nennen die Zeit
«angenommen, bitte prüfen». Die geplante Dauer trägt der Player in den
Zwischenstand ein (`plannedMin`, `kydon.workout.active.v1`, kein
Schemafeld). Prüffall `tests/langeEinheit.spec.ts`.

**F7.** Der freie Timer bleibt eigener Eintrag unter «Training»
(`quick-timer` in den Schnellstarts) und steht nicht im Startweg.

**Ansagen.** Keine neuen Sprachansagen; `src/lib/workoutCues.ts` ist
unverändert (fest eingebaute Stimmen, F5, laufen getrennt).

### Offen

- Zielpace aus Test für Abschnitte unter 1,5 km und als Trainingstempo
  (Schwelle, CS-Anteile) erst mit belegter, geprüfter Regel.
- Ansage des Zielwerts bzw. der Abschnittszeit — mit den fest eingebauten
  Stimmen (F5).
