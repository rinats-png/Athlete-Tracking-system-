# Ideen aus 42 Projekten, gereiht

Stand: 22.12.2026. Alles ohne neue Bibliothek und ohne fremden Code. Der heutige Zustand ist im Code gelesen, nicht im Browser oder mit Screenreader gemessen..

## 1. Testtimer liest nicht mehr jede Sekunde vor

- **Nutzen:** Personen mit Screenreader; die Ansage stört sonst den laufenden Test.
- **Heute:** `src/features/tests/Timer.tsx:144` zeigt die Restzeit mit `aria-live="polite"`; sie ändert sich jede Sekunde. Die Rundenuhr macht es richtig (`aria-live="off"`).
- **Änderung:** Restzeit auf `aria-live="off"`; eine getrennte Statuszeile meldet nur Start und Ende.
- **Aufwand:** klein. **Risiko:** gering; Phasenansage in Zeile 156 bleibt.
- **Prüffall:** `tests/timer.spec.ts`: Restzeit hat `off`, Statuszeile ändert sich im Lauf nur bei Start und Ende.
- **Regel:** 10 (neue Texte in 8 Sprachen).

## 2. Alle Dialoge halten den Fokus wie das Standardblatt

- **Nutzen:** Bedienung mit Tastatur und Screenreader.
- **Heute:** `src/components/ui/Sheet.tsx:37-73` kann Fokusfalle, Escape und Rückgabe. `StartSheet.tsx:102`, `FinishSheet.tsx:70`, `CameraCounter.tsx:647`, `CalibrationScreen.tsx:423` (alle `src/features/workout`) und `feedback/SetFeedbackSummary.tsx:40` tragen `aria-modal="true"` ohne diese Logik.
- **Änderung:** Logik aus `Sheet.tsx` als Hook herausziehen und dort einsetzen.
- **Aufwand:** klein bis mittel. **Risiko:** Escape darf weder Aufnahme noch ungespeicherten Satz verwerfen; je Dialog festlegen.
- **Prüffall:** `tests/sheet-fokus.spec.ts` um diese Dialoge erweitern.
- **Regel:** 8, falls der Dialog im Testablauf erscheint.

## 3. Hinweis auf zu grosse Gruppen am Testtag

- **Nutzen:** Trainer sehen vor dem Tag, dass Stationen oder Zeit nicht reichen.
- **Heute:** `src/domain/testDay.ts:27` legt höchstens 6 Personen je Gruppe fest, der Wert wird nirgends benutzt. Es entstehen so viele Gruppen wie Stationen: 60 Personen an 4 Stationen ergeben 15 je Station, ohne Hinweis.
- **Änderung:** Beim Anlegen (`src/features/coach/TestDayScreen.tsx`) Gruppengrösse und Gesamtdauer zeigen, ab 7 Personen mit Hinweis. Nicht sperren.
- **Aufwand:** klein. **Risiko:** Die Zahl 6 ist eine Festlegung ohne Quelle, daher als Richtwert benennen.
- **Prüffall:** 24/4 ohne Hinweis, 60/4 mit Hinweis, Anlegen bleibt möglich.
- **Regel:** 8, 9, 10.

## 4. Fokus bleibt nach gelöstem Konflikt in der Liste

- **Nutzen:** Wer mehrere Abgleich-Konflikte per Tastatur löst, verliert die Stelle nicht.
- **Heute:** Es gibt keinen Konfliktdialog, sondern eine Liste. In `src/features/profile/ConflictList.tsx:54-66` werden die Knöpfe gesperrt, danach verschwindet der Eintrag; ein Fokusziel wird nicht gesetzt.
- **Änderung:** Fokus auf den nächsten Konflikt, sonst auf die Statuszeile.
- **Aufwand:** klein. **Risiko:** gering; Abgleichlogik bleibt unberührt.
- **Prüffall:** zwei Konflikte, ersten lösen, Fokus liegt auf dem zweiten.
- **Regel:** keine direkt betroffen.

## 5. Phasenwechsel und «Gespeichert» als kurze Statusmeldung

- **Nutzen:** Screenreader-Nutzer erfahren Arbeit, Pause und erfolgreiches Speichern.
- **Heute:** `src/features/workout/ClockScreen.tsx:243` und der Player (`src/features/plan/SessionPlayerScreen.tsx:541`) zeigen die Phase ohne Live-Region. `src/features/tests/TestRunScreen.tsx:233,539` zeigt «Gespeichert» nur im gesperrten Knopf und wechselt nach 700 ms die Seite. Abgleich und Kiosk haben schon `role="status"`.
- **Änderung:** Statuszeile nur beim Phasenwechsel und nur, wenn die gesprochene Ansage aus ist; Speicherstatus mit `role="status"`.
- **Aufwand:** klein. **Risiko:** doppelte Ansagen; der Seitenwechsel kann die Meldung abschneiden.
- **Prüffall:** genau eine Meldung je Phasenwechsel; keine bei eingeschalteter Stimme.
- **Regel:** 10.

## 6. Vorwarnung im Player passend zur Phasenlänge und hörbar

- **Nutzen:** Athleten, die beim geplanten Training nicht auf das Display schauen.
- **Heute:** Die Rundenuhr begrenzt die Vorwarnung auf die halbe Arbeitszeit (`src/domain/workoutClock.ts:89`). Der Player warnt nur sichtbar und immer ab 5 Sekunden (`SessionPlayerScreen.tsx:533`); das 3-2-1 der Satzpause (`src/features/plan/SetLogger.tsx:321`) fehlt dort.
- **Änderung:** gleiche Regel (höchstens halbe Phase) und vorhandener 3-2-1-Ton. Testtimer nicht ändern, dort gilt das Protokoll.
- **Aufwand:** klein. **Risiko:** Ton nur, wenn er eingeschaltet ist.
- **Prüffall:** Phase von 6 s warnt ab 3 s, Phase von 60 s ab 5 s.
- **Regel:** 9.

## 7. Intervallblock in einer Zeile vor dem Start

- **Nutzen:** Läufer sehen vor dem Start, was kommt und worauf die Vorgabe beruht.
- **Heute:** `src/features/workout/StartSheet.tsx:182` nennt Test und Datum zum Pacevorschlag, aber keine Gesamtzeile. Die Zielzeit je Abschnitt erscheint erst im Lauf (`RunScreen.tsx:279`). Das Datum ist fest als TT.MM.JJJJ gebaut statt mit `formatDate`.
- **Änderung:** Zeile wie «5 × 800 m · 3:36 je Abschnitt · Pause 90 s», Rechnung über `segmentTargetS`; Datum über `formatDate`.
- **Aufwand:** klein. **Risiko:** ohne Zielpace keine Zeit erfinden.
- **Prüffall:** 800 m bei 4:30/km ergibt 3:36; englisches Datum folgt der Sprache.
- **Regel:** 10; 11 nur, falls neue Vorgaben entstünden (nicht vorgesehen).

## 8. Hinweis auf doppelt belegte Stationen und Geräte

- **Nutzen:** Trainerteams mit mehreren Testtagen am selben Datum.
- **Heute:** Innerhalb eines Testtags steht nie mehr als eine Gruppe an einer Station. Nicht geprüft werden zwei Testtage mit überlappender Zeit und zwei gleichzeitige Stationen mit demselben Gerät (`TestDayScreen.tsx:58-80`), obwohl die Tests ihre Geräte nennen (`equipmentIds`).
- **Änderung:** reine Funktion in `src/domain/testDay.ts` und ein Hinweis beim Anlegen.
- **Aufwand:** mittel. **Risiko:** Fehlhinweise, weil KYDON die Stückzahl der Geräte nicht kennt und die Startzeit freiwillig ist.
- **Prüffall:** überlappend mit Hinweis, nacheinander ohne; Anlegen bleibt möglich.
- **Regel:** 8, 9, 10; 2 nur, falls Stückzahlen gespeichert würden.

## 9. Eigene Kamera-Videos mit Kinovea von Hand gegenmessen (extern)

- **Nutzen:** Betreiber; Beleg für die Genauigkeit auf echten Geräten, nicht nur auf fremden Datensätzen.
- **Heute:** Viele offene Datensätze sind ausgewertet (`docs/r13`), die Vergleichsrechnung steht in `src/domain/motionValidation.ts`. Eine Handauswertung mit Kinovea fand ich nicht.
- **Änderung:** keine am Produkt. Zwei Personen messen dieselben Videos unabhängig, danach Vergleich über das vorhandene Importformat.
- **Aufwand:** mittel, vor allem Handarbeit und eigene Aufnahmen. **Risiko:** Handmessung aus einer Kamera ist kein Goldstandard.
- **Prüffall:** Abweichung zwischen den Personen zuerst, dann gegen KYDON.
- **Regel:** 7. Kinovea ist GPL: nur benutzen, keinen Code übernehmen.

## 10. Reizzeitpunkt des Reaktionstests nachmessen (extern zuerst)

- **Nutzen:** Athleten; kleinerer systematischer Fehler.
- **Heute:** Gerät, Bildrate und Vergleich nur auf gleichem Gerät sind vorhanden. In `src/features/tests/ReactionRunner.tsx:80-87` werden Anzeige und Zeitstempel im selben Schritt angefordert; der Zeitstempel könnte bis zu ein Bild zu früh liegen. Das ist eine Vermutung aus dem Code, nicht gemessen.
- **Änderung:** zuerst mit Hochgeschwindigkeitsvideo messen; nur bei bestätigtem Fehler den Zeitstempel nach dem Zeichnen setzen.
- **Aufwand:** mittel. **Risiko:** Werte verschieben sich, alte und neue wären nicht direkt vergleichbar (Protokollversion nötig).
- **Prüffall:** Video gegen gespeicherte Zeit auf mindestens zwei Geräten.
- **Regel:** 6, 7. Eine echte Gerätelatenz kann die App nicht selbst bestimmen und darf sie nicht behaupten.

## Geprüft und nicht empfohlen

- **Töne für absenkende und haltende Phasen:** Der Plan hat kein Tempofeld; nötig wären Schemaänderung (Regel 2) und eine belegte Vorgabe (Regel 11).
- **Kamera gegen offene Datensätze:** gibt es schon in grossem Umfang (`docs/r13`).
- **Neue Posenmodelle oder Laufzeiten:** offene Entscheidung Nr. 12 empfiehlt, bis zur Beta bei MediaPipe zu bleiben; Rechte an vielen Gewichten sind ungeklärt.
- **Bibliotheken für Dialoge und Ansagen:** eigene Bausteine genügen.
- **Vereinsverwaltung und Turniere:** nicht Kern; der Vereinsentwurf wartet auf den Betreiber.
