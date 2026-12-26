# Ergänzungspaket Produktverbesserung: Bestandsabgleich (K01–K13, 39 Fälle)

Stand: Zweig `cloud/produktpaket`. Zustände: **V** vorhanden und nachgewiesen (Prüffall),
**v** vorhanden laut Code, ohne eigenen Nachweis, **B** verbesserungsbedürftig,
**T** teilweise, **A** in Arbeit (andere Sitzung), **F** fehlt, **X** fehlerhaft.
Die Spalte «Zustand» zeigt den Stand VOR der Änderung; «Commit» nennt, was danach gilt.
Reihenfolge der Umsetzung: K02, K03, K04, K05, K01 zuletzt. K06–K13 sind nur abgeglichen.
Pfade ohne Präfix liegen unter `src/`.

| Fall | Zustand | Lücke | Änderung | Test | Commit |
|---|---|---|---|---|---|
| K01.1 Offline schliessen, zweimal senden → eine Einheit | V | Beleg eingeschränkt: nur ohne Oberfläche gegen den nachgestellten Server belegt | Nachweis: war vorhanden | `tests/produktpaket-quittung.spec.ts` | c35571489 |
| K01.2 alte Revision bestätigt → neue bleibt offen | A | Quittung je Revision fehlt in der Oberfläche | Quittung am Abschlussschirm (`domain/receipt.ts`, `SaveReceipt.tsx`), nur lesend über dem Abgleich | `tests/produktpaket-quittung.spec.ts` (Quittung ist neu; das Verhalten des Abgleichs war vorhanden) | c35571489, b6d1ed356 |
| K01.3 Kontowechsel: keine fremden Entwürfe | V | — | Nachweis: war vorhanden | `tests/kontobindung.spec.ts`, `tests/sync-abmelden.spec.ts` | c35571489 |
| K02.1 90 s Pause, 40 s weg → etwa 50 s | v | `restEnd` absolut (`features/plan/SetLogger.tsx`), kein Prüffall | Nachweis: war vorhanden | `tests/produktpaket.spec.ts` (auch ohne Änderung grün) | f68dc8d93 |
| K02.2 nach Ablauf keine Negativwerte, keine Signalserie | B | nach Rückkehr kein sichtbarer Hinweis «Pause vorbei»; Beleg eingeschränkt: Rückkehr aus dem Hintergrund nur nachgestellt, kein echtes Gerät | Hinweis «Pause vorbei», einmalig | `tests/produktpaket.spec.ts` (ohne Änderung rot) | f68dc8d93, b6d1ed356 |
| K02.3 zwei Tabs: ein Schreiber, ein Abschluss | X | beide Fenster schreiben denselben Zwischenstand (`lib/activeWorkout.ts`), Abschluss in beiden möglich; Beleg eingeschränkt: nur Chromium mit Web Locks; gleichzeitiger Start in zwei Fenstern nicht belegt | `features/workout/OneWriter.tsx`: Sperre je Fenster, Übernahme nur per Tipp | `tests/produktpaket.spec.ts` (ohne Änderung rot) | f68dc8d93, b6d1ed356 |
| K03.1 vorbelegter Satz: einmal tippen, Pause beginnt | V | — (`tests/workout.spec.ts` «Kraft frei») | — | `tests/workout.spec.ts` | Bestand |
| K03.2 Doppeltipp: keine zweite Buchung | X | ohne Pause bucht der zweite Tipp den Folgesatz, mit Pause kann er sie überspringen | zweiter Tipp eines Doppeltipps zählt nicht (`SetLogger.tsx`) | `tests/produktpaket.spec.ts` (ohne Pause: ohne Änderung rot; Pause überspringen war nicht nachstellbar) | f68dc8d93 |
| K03.3 Eingabe bleibt beim Rendern | v | gespeichert im Zwischenstand, kein eigener Prüffall | Nachweis: war vorhanden | `tests/produktpaket.spec.ts`  | f68dc8d93 |
| K04.1 höchstens 6:00/km, Ist 6:30: nicht beschleunigen | F | keine Zielart, keine Richtungsansage (`features/workout/RunScreen.tsx`); Beleg eingeschränkt: belegt nur das Ausbleiben, Standort nachgestellt | `domain/paceGuide.ts`, Zielart am Startblatt | `tests/produktpaket.spec.ts` (ohne Änderung ebenfalls still) | f68dc8d93, b6d1ed356 |
| K04.2 Ist 5:30: «langsamer» | F | s. o. | Hinweis am Lauf-Schirm und Sprachausgabe des Geräts | `tests/produktpaket.spec.ts` (ohne Änderung rot) | f68dc8d93, b6d1ed356 |
| K04.3 ohne Signal / Altbestand: keine Ansage | v | heute gibt es gar keine Richtungsansage; Beleg eingeschränkt: belegt nur das Ausbleiben, Standort nachgestellt | ohne Zielart oder gutes Signal keine Ansage | `tests/produktpaket.spec.ts` | f68dc8d93, b6d1ed356 |
| K05.1 Planvorschau: ab welcher Woche Kosten | F | Vorschau sagt nichts zu Kosten (`features/plan/PlanPreviewScreen.tsx`); Pläne sind heute ohne Kauf; Beleg eingeschränkt: geprüft wird Wortlaut und Verweis, nicht die Preisaussage selbst | eine Zeile: alle Wochen ohne Kauf, Verweis Preise | `tests/produktpaket.spec.ts` (ohne Änderung rot) | f68dc8d93 |
| K05.2 offline unbekannter Tarif: keine Gratiszusage | X | ohne je gelesenen Stand steht der Gratis-Tarif da (`features/profile/PricingScreen.tsx`); Beleg eingeschränkt: ohne Zahlungsanbieter, gespeicherter Stand nachgestellt | «noch nicht bestätigt», solange nie gelesen | `tests/produktpaket.spec.ts` (ohne Änderung rot) | f68dc8d93, b6d1ed356 |
| K05.3 nach Ablauf Verlauf und Export da | v | `FREE_CORE` enthält Verlauf und Export; kein Ablauf-Prüffall | Nachweis: war vorhanden | `tests/produktpaket.spec.ts`  | f68dc8d93 |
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

## Zählung nach der Umsetzung

8 V (in der Oberfläche belegt: K01.2, K01.3, K02.1, K03.1, K03.2, K03.3, K04.2, K05.3), 17 v (davon 7 aus K01–K05 nur
eingeschränkt belegt, siehe Spalte «Lücke»: K01.1, K02.2, K02.3, K04.1, K04.3, K05.1, K05.2; die übrigen 10 laut Code),
1 B, 8 T, 5 F. Zusammen 39.

## Lese-Prüfung zu K01–K05

Sieben Befunde behoben, je zuerst ein roter Prüffall: leeres Fenster hält keine Sperre mehr und rückt nach; die Ansage folgt
dem Tempo der letzten rund 30 s und schweigt ohne frische Punkte (8 s); «Pause vorbei» wartet, bis das Fenster sichtbar ist, und
der Ansagebereich steht vorab; «kostenlos» nur nach gelesenem Tarif ohne laufendes Abo; Quittung mit «Jetzt abgleichen» bzw.
«Erneut versuchen» und dem Zusatz «ohne Gesundheitsangaben»; Zielart der Pace mit Pfeiltasten.

## Messwerte (aus den Abläufen der Prüffälle gezählt, nicht gestoppt)

- Eingaben je Folgesatz: 1 Tipp («Satz fertig», Werte vorbelegt); bei Satzpause zusätzlich nach Ablauf keine.
- Aktionen bis zum ersten bestätigten Satz einer Plan-Einheit: 3 (Training starten, Start am Blatt, Satz fertig).

## Offene Betreiberfragen

- K05.1: Die neue Zeile in der Planvorschau ist eine Aussage zum Preis («ohne Kauf nutzbar»). Sie gibt den heutigen Stand wieder
  (keine Schranke vor Planbildschirmen). Bitte bestätigen. Probezeit und Verlängerung zeigt die Vorschau nicht, weil Pläne nichts kosten.
- K13: Teamziele brauchen eine neue Servertabelle mit RLS; vor dem Bau Umfang und Sichtbarkeit festlegen.

## Nicht geprüft

Nur Chromium im Format «phone»; kein Firefox, kein WebKit, kein echtes Gerät, kein gedrosseltes Gerät. Ohne Web Locks im Browser
gilt beim zweiten Fenster das bisherige Verhalten. Die neuen Texte sind nicht muttersprachlich gegengelesen. K01 gegen den nachgestellten Server, nicht gegen einen echten;
die unabhängige Nachprüfung der Abgleichbehebung aus `cloud/integration` (4fbfe4f32) lief beim Übernehmen noch.
