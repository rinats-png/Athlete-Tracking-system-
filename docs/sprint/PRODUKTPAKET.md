# Ergänzungspaket Produktverbesserung: Bestandsabgleich (K01–K13, 39 Fälle)

Stand: Zweig `cloud/produktpaket`. Zustände: **V** vorhanden und nachgewiesen (Prüffall),
**v** vorhanden laut Code, ohne eigenen Nachweis, **B** verbesserungsbedürftig,
**T** teilweise, **A** in Arbeit (andere Sitzung), **F** fehlt, **X** fehlerhaft.
Die Spalte «Zustand» zeigt den Stand VOR der Änderung; «Commit» nennt, was danach gilt.
Reihenfolge der Umsetzung: K02, K03, K04, K05, K01 zuletzt; danach K06–K13.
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
| K06.1 Erststart: Einstieg ohne leere Liste | v | `domain/startFocus.ts` `first` → `features/today/FirstVisit.tsx` | — (nur nachgewiesen) | `tests/produktpaket-2.spec.ts` | 4752268f5 |
| K06.2 laufendes Training zuerst, Retest Nebenaktion | T | «Heute» kennt die laufende Einheit nur über die Leiste (`features/workout/ActiveWorkoutBar.tsx`) | laufende Einheit ist die Hauptkarte, fällige Wiederholung als Nebenaktion (`features/today/RunningCard.tsx`) | `tests/produktpaket-2.spec.ts` | 4752268f5 |
| K06.3 kein erfundener Bereitschaftswert | v | `domain/readiness.ts` | — (nur nachgewiesen) | `tests/produktpaket-2.spec.ts` | 4752268f5 |
| K07.1 zwei Ausfälle: kein Stapeln | B | nichts stapelt von selbst; «heute nachholen» erlaubt zwei Ausfälle am selben Tag (`features/plan/PlanCalendarScreen.tsx`) | «nachholen» stapelt nicht mehr; «neu verteilen» mit Vorschau und Zurücknehmen. «Woche wiederholen» fehlt | `tests/produktpaket-2.spec.ts` | 8d0e81410 |
| K07.2 Abbrechen: Kalender und Export unverändert | v | Verschieben erst nach Bestätigen; Woche neu verteilen und gemeinsames Zurücknehmen fehlen | — (nur nachgewiesen) | `tests/produktpaket-2.spec.ts` | 8d0e81410 |
| K07.3 Trainer ändert parallel: Konflikt zeigen | F | keine Vorabprüfung beim Verschieben gefunden | Konflikt vor der Übernahme; belegt mit zweitem Fenster, nicht mit einem Trainergerät (dafür gibt es keinen Serverweg) | `tests/produktpaket-2.spec.ts` | 8d0e81410 |
| K08.1 ohne Rack nur verfügbare Alternative | T | ein Gerätefilter (`features/plan/gear.ts`), keine Profile je Ort | Geräteliste je Ort (Studio, Zuhause, Unterwegs) | `tests/produktpaket-2.spec.ts` | 4003091af |
| K08.2 kein Treffer: überspringen oder selbst wählen | T | Satz kann offen bleiben, freie Wahl ausserhalb der Ersatzliste fehlt | Übung überspringen oder aus der Datenbank selbst wählen (Trainerschranke gilt) | `tests/produktpaket-2.spec.ts` | 4003091af |
| K08.3 Ortswechsel ändert keine Messungen | v | Geräteliste liegt getrennt vom Verlauf | — (nur nachgewiesen) | `tests/produktpaket-2.spec.ts` | 4003091af |
| K09.1 exakt n / mindestens n Wiederholungen | F | nur e1RM und Testbestwerte (`domain/training.ts`, `domain/historyQuery.ts`) | Rekord genau/mindestens n mit antippbarem Datum, ohne Aufwärmsätze | `tests/produktpaket-2.spec.ts` | 1c9ccb1f5 |
| K09.2 Handzeit und Lichtschranke getrennt | v | Vergleichbarkeit nach Verfahren und Variante (`domain/historyQuery.ts`) | — (nur nachgewiesen) | `tests/produktpaket-2.spec.ts` | 1c9ccb1f5 |
| K09.3 ohne Norm Delta statt Perzentil | v | Regel 6, Referenzen nur mit Quelle | — (nur nachgewiesen) | `tests/produktpaket-2.spec.ts` | 1c9ccb1f5 |
| K10.1 offline: ausstehend statt verpasst | T | «verpasst» allein nach Datum (`features/plan/BlockScreen.tsx`), für Trainer keine Quittung | Status als Text mit Zeichen, Filter nach Bedarf; Soll-Zahl für den Trainer gibt es nicht | `tests/produktpaket-2.spec.ts` (nachgebildeter Server) | 157fc9c2c |
| K10.2 Widerruf leert auch den Gerätecache | v | Widerruf serverseitig und Kopien geprüft; dieser Fall nicht einzeln nachvollzogen | Ansicht lädt bei Rückkehr neu und leert widerrufene Werte; sie liegen nie im Gerätespeicher | `tests/produktpaket-2.spec.ts` (nachgebildeter Server) | 157fc9c2c |
| K10.3 251 und 1001 Profile vollständig | T | Grossbestände teils geprüft, nicht mit diesen Zahlen an der Übersicht | Athletenliste in Seiten geholt (`lib/supabase/planAssign.ts`); Zuweisungsliste weiter auf 50 begrenzt | `tests/produktpaket-2.spec.ts` (nachgebildeter Server) | 157fc9c2c |
| K11.1 gleiche Datei zweimal: eine Einheit | v | Aktivitäten über Kennung, Tabellen über `domain/activityReplace.ts` | — (nur nachgewiesen) | `tests/produktpaket-2.spec.ts` | c3db93e8d |
| K11.2 ähnliche Fremdquellen: Vorschau | T | keine Entscheidung zwischen zwei Quellen mit gleicher Uhrzeit | ähnliche Einheiten in der Vorschau, abwählbar; gelöscht wird nichts | `tests/produktpaket-2.spec.ts` | c3db93e8d |
| K11.3 Teilfehler einzeln erneut versuchen | T | Fehler je Datei genannt (`features/runs/RunsScreen.tsx`), erneut nur über neue Auswahl | fehlgeschlagene Datei einzeln neu wählen. «Letzter Erfolg» wird nicht gespeichert | `tests/produktpaket-2.spec.ts` | c3db93e8d |
| K12.1 reduzierte Bewegung: keine Feier | v | `styles/theme.css` `.k-feier` | zusätzlich Schalter «Animationen» | `tests/produktpaket-2.spec.ts` | d771a89b8 |
| K12.2 stumm: kein Ton, Zeit sichtbar | T | Schalter gilt der Sprachansage, Signaltöne bleiben (`lib/workoutCues.ts`) | Schalter «Signaltöne», getrennt von den Ansagen | `tests/produktpaket-2.spec.ts` | d771a89b8 |
| K12.3 offline ohne Video: Text und Protokoll | v | Satzprotokoll braucht kein Video, Bilder sind Zugabe | — (nur nachgewiesen) | `tests/produktpaket-2.spec.ts` | d771a89b8 |
| K13.1 Teamziele standardmässig privat | F | keine Teamziele | Teamziele neu (`features/team`, Migration 20261226100000), hinter `VITE_TEAM_GOALS`; nicht produktiv | `tests/produktpaket-2.spec.ts` (nachgebildeter Server), `tests/teamziele-db.spec.ts` (lokales Postgres) | 5e0ef59fc |
| K13.2 Austritt entfernt den Beitrag | F | s. o. | s. o. | `tests/produktpaket-2.spec.ts`, `tests/teamziele-db.spec.ts` | 5e0ef59fc |
| K13.3 Erholungswoche ohne Druck | F | s. o. | s. o.; Erholungswoche per Schalter oder Übergangsblock im Plan | `tests/produktpaket-2.spec.ts` | 5e0ef59fc |

## Zählung nach der Umsetzung

32 V (in der Oberfläche belegt: K01.2, K01.3, K02.1, K03.1, K03.2, K03.3, K04.2, K05.3 und alle 24 Fälle K06–K13), 7 v
(nur eingeschränkt belegt, siehe Spalte «Lücke»: K01.1, K02.2, K02.3, K04.1, K04.3, K05.1, K05.2). Zusammen 39.
Nicht abgenommen: die unabhängige Prüfung fehlt.

Ohne eigenen Fall und noch offen: K06 Begründung, Zeit und Gerät an der Hauptaktion nur so weit wie bisher; K07 «Woche
wiederholen»; K10 Soll-Zahl für den Trainer; K11 «letzter Erfolg»; K13 Meldung der Einheiten nur beim Öffnen der Seite.

## Breiter Lauf nach K06–K13 (26.12., Telefonformat)

Rund 80 betroffene Dateien: 1159 bestanden, 30 ausgelassen, 7 rot. Ein Fall war das Ausgangstor (neue Teamziel-Aufrufe,
behoben). Sechs in `tests/uhrStartsperre.spec.ts` waren schon vor K06 rot: die Fenstersperre aus K02.3 sperrte auch
Bildschirme, die die laufende Einheit gar nicht zeigen, und verdeckte dort die Schutzsperre. Jetzt sperrt sie nur den
Bildschirm der laufenden Einheit; ein Prüffall zu K02.3 ist darauf angepasst (leere Uhr bleibt stehen, Start gesperrt).
Die betroffenen Dateien sind nachgefahren und grün; die ganze Auswahl danach nicht noch einmal.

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
- K13: umgesetzt nach Entscheid vom 26.12. Vor dem Einschalten: Datenschutztext, Migration 20261226100000 einspielen,
  `VITE_TEAM_GOALS=on`. Festgelegt wurde dabei: nur Sichtbare zählen in der Gruppe (auch keine anonyme Summe), Reihenfolge nach Namen.

## Befunde der unabhängigen Prüfung (26.12.)

H1, M1 bis M4 und N1 bis N4 behoben, je mit zuerst rotem Prüffall (`produktpaket-befunde.spec.ts`, `produktpaket-2.spec.ts`,
`produktpaket.spec.ts`, `teamziele-db.spec.ts`). Festlegungen dabei:

- Teamziele zählen nur den Kontoinhaber; bei ausgeschaltetem Abgleich wird nichts gemeldet; Wochenwerte nur für die laufende
  Woche, ältere löscht ein täglicher Lauf. «Serverstand löschen» nimmt Teilnahmen und selbst angelegte Ziele mit.
- «Neu verteilen» belegt keinen Tag, vor dem der Kalender warnen würde; Tag an Tag und nach dem Block nur mit Hinweis.
- «Zuhause» und «Unterwegs» ohne Geräteangabe: nur Übungen ohne Gerät.

## Nicht geprüft

Nur Chromium im Format «phone»; kein Firefox, kein WebKit, kein echtes Gerät, kein gedrosseltes Gerät. Ohne Web Locks im Browser
gilt beim zweiten Fenster das bisherige Verhalten. Die neuen Texte sind nicht muttersprachlich gegengelesen. K01 gegen den nachgestellten Server, nicht gegen einen echten;
die unabhängige Nachprüfung der Abgleichbehebung aus `cloud/integration` (4fbfe4f32) lief beim Übernehmen noch.
