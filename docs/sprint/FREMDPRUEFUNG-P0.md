# Fremdprüfung P0: Abgleich und Kontotrennung

> **Nachprüfung an `f429ba7b`:** FP6, FP9, FP12 und FP13 sind dort nicht mehr nachstellbar. Sechs neue Funde (Z1, Z2, Z7, Z8, Z10, Z13). Offen sind damit 15, davon drei schwere (FP1, FP2, Z10). Weiter nicht abgenommen. Einzelheiten am Ende. Alles davor beschreibt den Stand `454a270`.

Stand 22.12.2026. Geprüft: `cloud/p0-gesamt` @ `454a270`, begonnen an `cb6e54d`. Verglichen mit `74b35733` und `cloud/integration` @ `417ae47`.
Geprüft hat eine Sitzung, die am Abgleich nicht mitgebaut hat. An `src/` wurde nichts geändert.

**Ergebnis: 13 offene Funde, davon sechs schwere. Nicht abgenommen.** FP12 bis FP15 kamen im Nachtrag dazu.
Der Abgleich selbst hielt allen Gegenfällen stand. Die Lücken liegen daneben: in Funktionen, die nicht fragen, wem der Bestand gehört, und bei Eingaben, deren Athlet verschwindet.

Alle Prüffälle: `tests/fremdpruefung-p0.spec.ts`. 13 sind rot, solange die Funde offen sind.
Nachstellen: `npx playwright test tests/fremdpruefung-p0.spec.ts --project=phone -g "FP6"` gegen einen Bau mit `VITE_TRAINING_PLAN=preview`, `VITE_AI_PHRASE=on`, `VITE_PLAN_ASSIGN=on`.

«A» ist das erste Konto am Gerät, «B» das zweite. «Fremder Bestand» heisst: B ist angemeldet, auf dem Gerät liegt noch der Bestand von A.

## Schwer

### FP6: Messung landet beim falschen Athleten (Abgleich)

1. Trainer mit Ada und Bea, Bea ist aktiv. Testeingabe öffnen, Wert eintippen.
2. Bea wird auf einem anderen Gerät gelöscht, der Abgleich holt das.
3. Die Eingabe bleibt stehen. «Ergebnis speichern» legt Beas Wert ohne Hinweis bei Ada ab.

Fundstelle: `src/lib/store/AppDataProvider.tsx:766`, `:782`, `:817` und `src/lib/supabase/sync.ts:999`. Fehlt der aktive Athlet, gilt der erste der Liste.

### FP9: dasselbe mit zwei Reitern, ohne Netz und ohne Abgleich

Im zweiten Reiter wird der Athlet gelöscht, der im ersten gerade misst. Der Wert landet beim anderen. Fundstelle wie FP6.

### FP12: Eine laufende Einheit wechselt mit dem Athleten

1. Trainer, Bea ist aktiv. Freie Einheit starten, einen Satz abhaken.
2. Zum Verlauf gehen und oben zu Ada wechseln. Die Leiste «Training läuft» bleibt.
3. Zurück zur Einheit, bewerten, speichern. Tagebuch und Training stehen bei Ada, bei Bea steht nichts.

Fundstelle: `src/domain/activeWorkout.ts:21`. Der Zwischenstand der Einheit merkt sich keinen Athleten; `logFreeSession` (`src/lib/store/AppDataProvider.tsx:1202`) schreibt beim gerade aktiven. Braucht keine Löschung, kein zweites Gerät und kein Netz.

### FP13: Auch ein offener Trainingseintrag landet beim Falschen

Wie FP6, aber über «Neue Einheit» im Trainingsbereich: Bea wird anderswo gelöscht, die Einheit steht danach bei Ada. Dieser Weg geht nicht über `commitAthlete`. Es genügt also nicht, den Rückfall dort zu entfernen: Schon `sync.ts:999` macht Ada zur Aktiven, und fast alle Schreibwege in `AppDataProvider.tsx` schreiben beim gerade Aktiven. Sicher wäre, wenn jede offene Eingabe die Kennung ihres Athleten mitgibt.

### FP1: Der Trainingsplan von A geht in das Kalender-Abo von B

1. A hat einen laufenden Plan und meldet sich ab. B meldet sich an und hat ein Kalender-Abo.
2. B öffnet den Plankalender und wartet knapp 20 Sekunden.
3. Die App schreibt die Termine von A in die Zeile `calendar_feeds` von B. Wer das Abo von B liest, sieht den Plan von A.

Fundstelle: `src/features/plan/useCalendarFeedRefresh.ts`, `src/features/plan/CalendarFeedPanel.tsx:55`, `src/lib/supabase/calendarFeed.ts`. Keine Prüfung mit `storeIsForeign()`.

### FP2: Der KI-Widerruf von A trifft B

1. A widerruft ohne Netz die Einwilligung zur KI und meldet sich ab. Der Widerruf wartet.
2. B meldet sich an und öffnet eine Seite mit «Als Text formulieren».
3. Widerrufen wird die Einwilligung von B. Der Widerruf von A gilt als erledigt, A bleibt im Konto eingewilligt.

Fundstelle: `src/lib/aiConsent.ts:85` und `:100`. Der Merker `kydon.ai.consent.v1` kennt kein Konto. Bei der Gesundheitseinwilligung ist das auf diesem Stand gelöst.

## Mittel

| Fall | Was geschieht | Fundstelle |
|---|---|---|
| FP4 | «Als Text formulieren» im fremden Bestand schickt Angaben aus dem Bestand von A unter der Anmeldung von B an die Funktion `phrase`. Hat B eingewilligt, gehen sie weiter an den KI-Anbieter. A hat dem nicht zugestimmt. | `src/lib/supabase/phrase.ts:20`, `src/components/PhraseButton.tsx` |
| FP3 | Mit eingeschaltetem Push meldet die App nächsten Test und Wettkampf von A unter dem Konto von B; vorhandene Einträge von B werden gelöscht. | `src/lib/push.ts:174`, `:193`, `:215` |
| FP11 | B nimmt im fremden Bestand einen Plan des Trainers an. Der Server vermerkt «angenommen», im Bestand steht er nicht. Er liegt nur als Sicherung im Profil von B, das Angebot ist weg. | `src/features/plan/PlanOffersPanel.tsx:69` |
| FP5 | A löscht ohne Netz einen Athleten und meldet sich ab. B beginnt einen eigenen Bestand. Kommt A zurück und beginnt neu, ist der gelöschte Athlet ohne Frage wieder da. Die Löschung steht nur noch in der Sicherung. | `src/lib/store/AppDataProvider.tsx:1716` (`beginOwnStore`) |

### FP14 und FP15: Wechsel von Hand bei offener Eingabe

Der Trainer trägt für Bea eine Einheit (FP14) oder einen Testwert (FP15) ein und wechselt oben zu Ada. Die Eingabe bleibt gefüllt, «Speichern» legt sie bei Ada ab. Oben steht dann Adas Name, eine Rückfrage gibt es nicht. Ob das ein Fehler oder gewollt ist, muss der Betreiber entscheiden. Fundstelle: `src/features/training/TrainingScreen.tsx`, `src/features/tests/TestRunScreen.tsx`.

## Leicht

| Fall | Was geschieht | Fundstelle |
|---|---|---|
| FP10 | Läufe einlesen im fremden Bestand: richtig abgewiesen und für B aufbewahrt. Zugleich steht dort «1 neue Einheit übernommen». Aus dem Quelltext gilt das auch für den Import von Einheiten und das Anlegen mehrerer Athleten; dafür gibt es keinen Prüffall. | `src/lib/store/AppDataProvider.tsx`, `importActivities`, `importWorkouts`, `addAthletes` geben die Anzahl zurück, ohne das Ergebnis von `commitStore` zu beachten |

## Neu oder schon vorher da

- Der Rückfall auf den ersten Athleten (FP6, FP9) steht schon in `74b35733` und in `cloud/integration`.
- Die Dateien zu Kalender-Abo, KI-Einwilligung, KI-Text und Push-Versand (FP1 bis FP4) sind gegenüber beiden Ständen unverändert.
- Zu FP12 bis FP15 gibt es keinen Vergleich mit den älteren Ständen.
- FP5 setzt «Eigenen Bestand beginnen» voraus.
- Belegt ist das durch den Quelltextvergleich. Die Prüffälle liefen nicht an den Vergleichsständen.

## Was hielt

- F1 und F2 der ersten Browserprüfung und die übrigen damals roten Fälle: 6 von 6 grün an `cb6e54d`.
- FP7: Die erste Messung von B ohne Neuladen liegt für B bereit, nicht für A.
- FP8: Nach «Eigenen Bestand beginnen» steht ausser in der Sicherung nichts von A mehr im geprüften Gerätespeicher.
- Migration `20261222130000_consent_cleared.sql` an einem lokalen Postgres 16 mit nachgebautem `auth.uid()`: zweimal ausführbar. B sieht nur die eigene Zeile und ändert bei A null Zeilen. Löschen ist B verwehrt, ohne Anmeldung sind Lesen und Schreiben verwehrt.
- App ohne die neue Spalte: der mitgelieferte Fall in `sync-bestand.spec.ts` ist grün.

## Läufe

| Was | Stand | Ergebnis |
|---|---|---|
| FP1 bis FP9 | `cb6e54d` | je dreimal, jedes Mal gleich: 7 rot, FP7 und FP8 grün |
| FP1 bis FP9 | `454a270` | je einmal, gleiches Bild |
| FP10, FP11 | `454a270` | im jetzigen Wortlaut je dreimal rot |
| FP12 bis FP15 | `454a270` | je dreimal rot |
| `sync-abmelden`, `sync-einwilligung` | `454a270` | 47 grün |
| `abnahme-p0-*`, `sync-besitz`, `sync-merge`, `sync-bestand`, `sync-adressen`, `abgleich-felder` | `454a270` | 127 grün, 2 rot |
| `sync`, `sync-konflikte`, `sensitiveConsent`, `backup` | `454a270` | 82 grün, 1 rot |
| die 3 roten einzeln, je fünfmal | `454a270` | 15 grün |
| `abnahme-abgleich` | `cb6e54d` | 25 grün |
| `sync-zufall` | `454a270` | 6 grün |

Die drei roten mitgelieferten Fälle liefen in eine Wartezeit von 20 Sekunden, während mehrere Läufe gleichzeitig liefen. Einzeln traten sie nicht mehr auf. Einige Läufe dauerten länger als die verlangte Minute.

## Grenzen

- Nach weiteren Rückfällen auf «den Ersten» wurde im ganzen Quelltext gesucht. Weitere Stellen: `src/domain/restore.ts:258`, `:272`, `src/domain/unsent.ts`, `src/lib/store/schema.ts:2876`. Sie sind gelesen, nicht nachgestellt. Eine Änderung der Rolle während der Eingabe wurde nicht nachgestellt.
- Server nachgestellt, nur die Migration lief gegen ein echtes Postgres. Für die Abnahme der Synchronisation genügt das nicht.
- Nur Chromium in Telefongrösse, kein Safari, kein echtes Gerät.
- Im fremden Bestand nicht im Browser geprüft: Kiosk, Gruppentest, Video, CSV-Import von Messwerten. Nach dem Quelltext laufen sie über dieselbe Schreibstelle `commitStore`, die abweist.
- Nur gelesen, nicht nachgestellt: Die Ablage unlesbarer Einträge (`src/lib/store/quarantine.ts`) kennt kein Konto. Einträge von A könnten nach «Eigenen Bestand beginnen» für B sichtbar sein.
- Voller Speicher und Absturz: nur über die mitgelieferten Fälle, keine eigenen Gegenfälle.
- Widerruf mit zwei Geräten: nur über die mitgelieferten Fälle.
- Das Löschen einzelner Gesundheitseinträge war als offen bekannt und wurde nicht geprüft.

## Nachprüfung der Behebung an `f429ba7b`

Geprüft wurde die Behebung der falschen Athletenzuordnung (`8cefc837`). Prüffälle: `tests/fremdpruefung-zuordnung.spec.ts`, je dreimal in der jetzigen Fassung, jedes Mal gleich.

**Behoben:** FP6, FP9, FP12, FP13, je einmal grün. Die mitgelieferten 22 Fälle in `sync-zuordnung.spec.ts` sind grün.

**Noch rot:** FP1 bis FP5, FP10, FP11, FP14, FP15. Für sie war hier noch keine Behebung angekündigt.

### Neue Funde

| Fall | Schwere | Schritte | Fundstelle |
|---|---|---|---|
| Z10 | **schwer** | Konto mit «Beides», Trainerbereich, Testwert für Bea eintippen. In einem zweiten Fenster auf den Bereich «Athlet» wechseln. Das erste Fenster stellt sich von selbst auf das eigene Profil um, die Eingabe bleibt gefüllt. «Ergebnis speichern» legt Beas Wert ohne Hinweis im eigenen Profil ab. Keine Löschung, kein Netz nötig. | `src/features/dashboard/AreaSwitch.tsx:22`: Der Effekt ruft `switchArea` auf jedem Bildschirm auf, nicht nur auf Knopfdruck. Dazu `src/routes/AppShell.tsx:150` |
| Z2 | mittel | Testwert für Bea eintippen, sie wird anderswo gelöscht. Im Hinweis «Weiter» antippen, dann «Ergebnis speichern». Das Feld ist noch mit Beas Wert gefüllt, er steht danach bei Ada. | `settle` in `src/lib/store/AppDataProvider.tsx`; `src/features/shared/GonePersonNotice.tsx` |
| Z8 | mittel | Im Gruppentest einen Wert für Bea eintippen, sie wird anderswo gelöscht, Seite neu laden. Beas Zeile ist weg, ohne Hinweis und ohne Sicherung. | `src/features/coach/GroupTestScreen.tsx` (`strays`); die Liste der Verschwundenen steht nur im Arbeitsspeicher |
| Z1 | mittel | Bea ist gewählt und wird anderswo gelöscht, Seite neu laden. Derselbe Bildschirm ist offen, jetzt für Ada, ohne Hinweis. Wer den Wert neu eintippt, gibt ihn Ada. | wie Z8 |
| Z7 | leicht | Die Sicherung ist im Profil zu finden und lässt sich speichern. Sie nennt aber nicht, für wen sie ist. | `src/features/profile/UnsentCopies.tsx` |
| Z13 | leicht | Ist beim Laden nur die Kennung der gewählten Person unlesbar, bekommt sie eine neue, und Ada ist gewählt. Der Ladebericht bleibt leer. Nur als Rechenregel geprüft, kein bekannter Weg dorthin. | `src/lib/store/schema.ts`, Rettung je Athlet in `parseStoredData` |

### Entschieden: FP14 und FP15

Die steuernde Sitzung hat entschieden: Eine Eingabe gehört der Person, für die sie begonnen wurde, und wandert beim Wechsel nicht mit. FP14 und FP15 sind damit Fehler und bleiben rot, bis das umgesetzt ist. Der Betreiber selbst hat sich dazu nicht geäussert.

### Was den Angriffen standhielt

- Z3: zwei Löschungen nacheinander, der Wert landet nicht bei der dritten Person und liegt als Sicherung da.
- Z4: die letzte Person gelöscht, der Wert liegt als Sicherung da, die App bleibt nach dem Neuladen bedienbar.
- Z5: gelöscht und unter derselben Kennung wiederhergestellt, der Wert kommt zu Bea. Das Wiederherstellen wurde am nachgestellten Server erzeugt, nicht über die App.
- Z6: ein zweites Fenster wechselt Person und Rolle, Ada bekommt den Wert nicht. Der Wechsel wurde direkt in den Speicher geschrieben, nicht über die Bedienung.
- Z11: Die Sicherung lässt sich als Datei speichern und einlesen. Beas Wert steht wieder bei Bea, auch nach zwei weiteren Abgleichen.
- Z12: Gruppentest, zwei Personen verschwinden, jeder Wert liegt unter seiner eigenen Person in der Sicherung.
- `restore.ts` und `unsent.ts`: Der Rückfall auf den Ersten bestimmt dort nur, wer nach dem Zurückspielen oder in der Sicherungsdatei gewählt ist. Die Einträge behalten ihre Person. Zurücknehmen einer Wiederherstellung in einem zweiten Fenster ist nur gelesen.
- Z9: Bea wird anderswo umbenannt, der Wert bleibt ihrer.

### Nicht geprüft

- Kontowechsel zwischen dem Verschwinden und dem Speichern: nur gelesen. Die Sicherungen werden nach Konto gefiltert.
- Mehrfaches Speichern: von der Bearbeitung als bekannt gemeldet, nicht erneut geprüft.
- Gesundheitsangaben auf diesem Stand: auf Wunsch der Bearbeitung ausgelassen.
