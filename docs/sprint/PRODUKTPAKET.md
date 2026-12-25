# Ergänzungspaket Produktverbesserung: Bestandsabgleich (K01–K13, 39 Fälle)

Stand: Zweig `cloud/produktpaket`. Zustände: **V** vorhanden und nachgewiesen (Prüffall),
**v** vorhanden laut Code, ohne eigenen Nachweis, **B** verbesserungsbedürftig,
**T** teilweise, **A** in Arbeit (andere Sitzung), **F** fehlt, **X** fehlerhaft.
Die Spalte «Zustand» zeigt den Stand VOR der Änderung; «Commit» nennt, was danach gilt.
Reihenfolge der Umsetzung: K02, K03, K04, K05, K01 zuletzt. K06–K13 sind nur abgeglichen.
Pfade ohne Präfix liegen unter `src/`.

| Fall | Zustand | Lücke | Änderung | Test | Commit |
|---|---|---|---|---|---|
| K01.1 Offline schliessen, zweimal senden → eine Einheit | A | Abgleich wird gerade bearbeitet (`lib/supabase/sync.ts`) | zuletzt | — | |
| K01.2 alte Revision bestätigt → neue bleibt offen | A | Quittung je Revision fehlt in der Oberfläche | zuletzt | — | |
| K01.3 Kontowechsel: keine fremden Entwürfe | A/v | Kontobindung vorhanden (`lib/activeWorkout.ts`, `tests/kontobindung.spec.ts`), nicht gegen diesen Fall geprüft | zuletzt | — | |
| K02.1 90 s Pause, 40 s weg → etwa 50 s | v | `restEnd` absolut (`features/plan/SetLogger.tsx`), kein Prüffall | Nachweis | | |
| K02.2 nach Ablauf keine Negativwerte, keine Signalserie | B | nach Rückkehr kein sichtbarer Hinweis «Pause vorbei» | Hinweis ergänzen | | |
| K02.3 zwei Tabs: ein Schreiber, ein Abschluss | X | beide Fenster schreiben denselben Zwischenstand (`lib/activeWorkout.ts`), Abschluss in beiden möglich | Schreibsperre je Fenster | | |
| K03.1 vorbelegter Satz: einmal tippen, Pause beginnt | V | — (`tests/workout.spec.ts` «Kraft frei») | — | vorhanden | |
| K03.2 Doppeltipp: keine zweite Buchung | X | ohne Pause bucht der zweite Tipp den Folgesatz, mit Pause kann er sie überspringen | Sperre kurz nach dem Tipp | | |
| K03.3 Eingabe bleibt beim Rendern | v | gespeichert im Zwischenstand, kein eigener Prüffall | Nachweis | | |
| K04.1 höchstens 6:00/km, Ist 6:30: nicht beschleunigen | F | keine Zielart, keine Richtungsansage (`features/workout/RunScreen.tsx`) | Zielart + Regel | | |
| K04.2 Ist 5:30: «langsamer» | F | s. o. | s. o. | | |
| K04.3 ohne Signal / Altbestand: keine Ansage | v | heute gibt es gar keine Richtungsansage | mit K04.1 absichern | | |
| K05.1 Planvorschau: ab welcher Woche Kosten | F | Vorschau sagt nichts zu Kosten (`features/plan/PlanPreviewScreen.tsx`); Pläne sind heute ohne Kauf | Zeile zum Bestehenden | | |
| K05.2 offline unbekannter Tarif: keine Gratiszusage | X | ohne je gelesenen Stand steht der Gratis-Tarif da (`features/profile/PricingScreen.tsx`) | «noch nicht bestätigt» | | |
| K05.3 nach Ablauf Verlauf und Export da | v | `FREE_CORE` enthält Verlauf und Export; kein Ablauf-Prüffall | Nachweis | | |
| K06.1 Erststart: Einstieg ohne leere Liste | v | `domain/startFocus.ts` `first` → `features/today/FirstVisit.tsx` | — | `tests/athleteToday.spec.ts` (nicht neu gelaufen) | |
| K06.2 laufendes Training zuerst, Retest Nebenaktion | T | «Heute» kennt die laufende Einheit nur über die Leiste (`features/workout/ActiveWorkoutBar.tsx`) | offen | — | |
| K06.3 kein erfundener Bereitschaftswert | v | `domain/readiness.ts` | — | `tests/readiness.spec.ts` (nicht neu gelaufen) | |
| K07.1 zwei Ausfälle: kein Stapeln | B | nichts stapelt von selbst; «heute nachholen» erlaubt zwei Ausfälle am selben Tag (`features/plan/PlanCalendarScreen.tsx`) | offen | — | |
| K07.2 Abbrechen: Kalender und Export unverändert | v | Verschieben erst nach Bestätigen; Woche neu verteilen und gemeinsames Zurücknehmen fehlen | offen | `tests/planCalendar.spec.ts` (nicht neu gelaufen) | |
| K07.3 Trainer ändert parallel: Konflikt zeigen | F | keine Vorabprüfung beim Verschieben gefunden | offen | — | |
| K08.1 ohne Rack nur verfügbare Alternative | T | ein Gerätefilter (`features/plan/gear.ts`), keine Profile je Ort | offen | — | |
| K08.2 kein Treffer: überspringen oder selbst wählen | T | Satz kann offen bleiben, freie Wahl ausserhalb der Ersatzliste fehlt | offen | — | |
| K08.3 Ortswechsel ändert keine Messungen | v | Geräteliste liegt getrennt vom Verlauf | — | — | |
| K09.1 exakt n / mindestens n Wiederholungen | F | nur e1RM und Testbestwerte (`domain/training.ts`, `domain/historyQuery.ts`) | offen | — | |
| K09.2 Handzeit und Lichtschranke getrennt | v | Vergleichbarkeit nach Verfahren und Variante (`domain/historyQuery.ts`) | — | `tests/messverfahren.spec.ts` (nicht neu gelaufen) | |
| K09.3 ohne Norm Delta statt Perzentil | v | Regel 6, Referenzen nur mit Quelle | — | `tests/referenceGaps.spec.ts` (nicht neu gelaufen) | |
| K10.1 offline: ausstehend statt verpasst | T | «verpasst» allein nach Datum (`features/plan/BlockScreen.tsx`), für Trainer keine Quittung | offen | — | |
| K10.2 Widerruf leert auch den Gerätecache | v | Widerruf serverseitig und Kopien geprüft; dieser Fall nicht einzeln nachvollzogen | offen | `tests/trainerfreigabe.spec.ts` (nicht neu gelaufen) | |
| K10.3 251 und 1001 Profile vollständig | T | Grossbestände teils geprüft, nicht mit diesen Zahlen an der Übersicht | offen | — | |
| K11.1 gleiche Datei zweimal: eine Einheit | v | Aktivitäten über Kennung, Tabellen über `domain/activityReplace.ts` | — | `tests/activityImport.spec.ts` (nicht neu gelaufen) | |
| K11.2 ähnliche Fremdquellen: Vorschau | T | keine Entscheidung zwischen zwei Quellen mit gleicher Uhrzeit | offen | — | |
| K11.3 Teilfehler einzeln erneut versuchen | T | Fehler je Datei genannt (`features/runs/RunsScreen.tsx`), erneut nur über neue Auswahl | offen | — | |
| K12.1 reduzierte Bewegung: keine Feier | v | `styles/theme.css` `.k-feier` | — | — | |
| K12.2 stumm: kein Ton, Zeit sichtbar | T | Schalter gilt der Sprachansage, Signaltöne bleiben (`lib/workoutCues.ts`) | offen | — | |
| K12.3 offline ohne Video: Text und Protokoll | v | Satzprotokoll braucht kein Video, Bilder sind Zugabe | — | `tests/umbau-offline.spec.ts` (nicht neu gelaufen) | |
| K13.1 Teamziele standardmässig privat | F | keine Teamziele | offen (Servertabelle mit RLS nötig) | — | |
| K13.2 Austritt entfernt den Beitrag | F | s. o. | offen | — | |
| K13.3 Erholungswoche ohne Druck | F | s. o. | offen | — | |
