# Fremdprüfung P0: Abgleich und Kontotrennung

> **Nachgeprüft am 24.12. an `cloud/p0-a2-einbau` @ `64360b4f`, `cloud/srv-1-app` @ `0b8a24213` und `cloud/b-trainerfreigabe` @ `98706272`:** Abgleichkern Ja mit Rest (L1d nur ohne Migration B), SRV-1 Ja, TRF-1 Nein (TRF-a: ein alter Bildschirm schaltet Widerrufenes wieder ein). Drei Abschnitte ganz am Ende.

> **Nachgeprüft an `cloud/p0-uhrzeit` @ `edd8001b` und `cloud/kandidat-abgleich` @ `9cc0f38e`:** C8 behoben. Drei neue Funde: M5 (mittel, stiller Datenverlust bei vollem Speicher und neuer Fassung), M9 (mittel, keine Anmeldung bei ganz vollem Speicher), R1 (leicht). Abschnitt ganz am Ende.

> **Nachgeprüft an `cloud/p0-uhrzeit` @ `e41335f4` und `cloud/umbau-fassungswechsel` @ `e4fdc1ad`:** C2, H2 und H3 behoben. Ein neuer Fund: C8, mittel. Abschnitt ganz am Ende.
>
> **Nachgeprüft an `df2e758e` (Integration eingemischt):** Die vierzehn Funde bleiben behoben, die Gegenproben zu `fb314108` halten. Rot ist nur C2. Abschnitt ganz am Ende.
>
> **Zweite Runde, gemessen an `a2b83a05` und am Zweig `cloud/umbau-fassungswechsel` @ `aec35a4d`:** Alle offenen Funde an `cloud/p0-gesamt` sind in ihren Prüffällen behoben (B1, B2, B3, B7, B12, FP5, FP10, T1, T4, T8, W4, W8, N1, N10), am Zweig auch L1 und L2. Drei neue Funde: C2 (mittel), H2 (mittel, verschwindet mit dem Einmischen von P0) und H3 (leicht). Ein breiter Lauf auf `a2b83a05` fehlt. Weiter nicht abgenommen. Einzelheiten ganz am Ende.

> **«Eingabe gehört ihrer Person», gemessen an `bea652ef`:** Z1, Z2, Z7, Z8, Z10 und Z13 sind in ihren Prüffällen behoben, damit die letzten beiden schweren Funde. Fünf neue Funde, keiner schwer: Die Suche nach verwaisten Einheiten beendet laufende (B1, B2, B12), dazu zwei leichte Fälle auf dem frischen Gerät (B3, B7). Offen sind 16, dazu L1 und L2 am Zweig für den Fassungswechsel. Weiter nicht abgenommen. Einzelheiten ganz am Ende.

> **Zweig `cloud/umbau-fassungswechsel`, gemessen an `97a2f597`:** V1 und V4 sind dort behoben, die Sofort-Ablösung hält. Zwei neue Funde in Fenstern, in denen nach der Übernahme noch der alte Code läuft (L1 mittel, L2 leicht). L1 vor der ersten Auslieferung beheben. Der Zweig ist nicht übernommen; an `cloud/p0-gesamt` bleiben 17 Funde offen. Weiter nicht abgenommen. Einzelheiten ganz am Ende.

> **«Im Zweifel fragen», gemessen an `aaad00fd`:** U2, U4, U5, M2, S1, S6, K1, K2 und K9 sind in ihren Prüffällen behoben, FP14 und FP15 ebenfalls. Zwei Reste, beide nur bei falsch gehender Uhr neben der älteren App (N1, N10). Zwei bestehende Prüffälle in `abgleich-felder.spec.ts` sind rot. Insgesamt offen: 17, davon zwei schwere (Z2, Z10; für den nächsten Commit angekündigt). Weiter nicht abgenommen. Einzelheiten ganz am Ende.

> **Wechsel der App-Fassung, gemessen an `1a5a718f`:** Ein offenes Fenster der bisherigen App (`fcb5f5c8`) übernimmt die neue Fassung nicht, auch nicht nach dem Neuladen, sondern erst, wenn alle Fenster zu waren (V1). Zwei neue Funde (V1, V4). Insgesamt offen: 26, davon zwei schwere (Z2, Z10). Weiter nicht abgenommen. Einzelheiten ganz am Ende.

> **Gemischte App-Fassungen und Fotos, gemessen an `1a5a718f`:** Was auf einem neuen Gerät widerrufen, verworfen oder gelöscht wurde, war in 240 Zufallsläufen überall weg. Ein neuer, leichter Fund (M2). Ein Widerruf in der älteren App kann verloren gehen, auch ohne die neue Fassung (M3). Insgesamt offen: 24, davon zwei schwere (Z2, Z10). Weiter nicht abgenommen. Einzelheiten ganz am Ende.

> **Kürzen der Trainerabschrift, gemessen an `1a5a718f`:** hält, auch bei Kontowechsel, Abbruch und zwei Trainern. Zwei neue, leichte Funde (S1, S6). Insgesamt offen: 23, davon zwei schwere (Z2, Z10). Weiter nicht abgenommen. Einzelheiten ganz am Ende.

> **«Kennung je Zusage», gemessen an `69ebc18d`:** E1 bis E9, G1 bis G11, W3, P2, P3 und P10 sind am nachgestellten Server nicht mehr nachstellbar. Drei neue Funde (U2, U4, U5), alle mittel. Insgesamt offen: 21, davon zwei schwere (Z2, Z10). Weiter nicht abgenommen. Einzelheiten ganz am Ende.

> **T3 und T5, gemessen an `432744e0`:** beide behoben. Drei neue Funde (K1, K2, K9), keiner davon schwer. Insgesamt offen: 30, davon drei schwere (Z2, Z10, E2). Einzelheiten ganz am Ende.

> **Gelöschte Person (G9 im Bau), gemessen an `26c1cce9`:** Das Räumen hält. Drei neue Funde betreffen das Gedächtnis für Widerrufe (P2, P3, P10). Insgesamt offen: 29, davon fünf schwere. Einzelheiten ganz am Ende.

> **Vorbereitung auf «Kennung je Zusage», gemessen an `15001be0`:** ein weiterer Fund (G4), dazu eine Spielart von E2 mit älterer App (G5). Insgesamt offen: 26, davon fünf schwere. Einzelheiten ganz am Ende.

> **Entzug der Freigaben an `15001be0`:** W1, W2 und W7 sind dort nicht mehr nachstellbar. Sieben neue Funde (E1, E2, E3, E6 bis E9), einer davon schwer (E2). Insgesamt offen: 25, davon fünf schwere (Z2, Z10, T3, T5, E2). Weiter nicht abgenommen. Einzelheiten ganz am Ende.

> **Tor und Schranke an `92a348e4`:** FP1 bis FP4 und FP11 sind dort nicht mehr nachstellbar. Fünf neue Funde (T1, T3, T4, T5, T8), zwei davon schwer (T3, T5). Insgesamt offen: 20, davon sechs schwere (Z2, Z10, W1, W7, T3, T5). Weiter nicht abgenommen. Einzelheiten ganz am Ende.

> **Paket B an `686e7b45` (Widerruf und Löschung der Gesundheitsangaben):** fünf neue Funde, zwei davon schwer (W1 mit W2, W7). Insgesamt offen: 20, davon sechs schwere (FP1, FP2, Z2, Z10, W1, W7). Weiter nicht abgenommen. Einzelheiten ganz am Ende.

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
| Z2 | **schwer** (von der steuernden Sitzung hochgestuft, zuerst mittel) | Testwert für Bea eintippen, sie wird anderswo gelöscht. Im Hinweis «Weiter» antippen, dann «Ergebnis speichern». Das Feld ist noch mit Beas Wert gefüllt, er steht danach bei Ada. | `settle` in `src/lib/store/AppDataProvider.tsx`; `src/features/shared/GonePersonNotice.tsx` |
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

## Paket B an `686e7b45`: Widerruf und Löschung der Gesundheitsangaben

Gelesen: der ganze Unterschied zu `f429ba7b`. Prüffälle: `tests/fremdpruefung-widerruf.spec.ts`, je dreimal, jedes Mal gleich. Die mitgelieferten Fälle in `sync-gesundheit`, `widerruf`, `health-crypto`, `health-photos` und `health-share` sind grün (ein Lauf).

### Neue Funde

| Fall | Schwere | Schritte | Fundstelle |
|---|---|---|---|
| W1, W2 | **schwer** | A widerruft Laborwerte und gleicht ab. C, ein neues Gerät, willigt danach neu ein und trägt einen Befund ein, noch ohne Abgleich. A ändert nur den Trainingsverbrauch und gleicht ab. Dann gleicht C ab: Die neue Zusage gilt als widerrufen, der neue Befund ist auf C gelöscht und stand nie auf dem Server. Der Lauf meldet Erfolg. Alle Uhren gehen richtig. W2: dasselbe ohne Änderung auf A, wenn bei C genau eine Antwort verloren geht oder die App in dem Moment schliesst (sechste Anfrage des Laufs). | `src/lib/supabase/healthSync.ts`, `settle`: `since` ist der letzte Schreibzeitpunkt der ganzen Zeile `meta`, nicht der des Widerrufs. Jede Änderung daran schiebt ihn vor, auch die eigene Messung `rewrite(…, {})` |
| W7 | **schwer** | Laborwerte sind für einen Trainer freigegeben. Widerrufen und löschen. Die Abschrift bleibt auf dem Server und für den Trainer lesbar. Zugleich verschwindet die Zeile, mit der man sie zurückziehen könnte. | `src/features/health/ConsentPanel.tsx:88` löscht keine Freigabe; `src/features/health/SharePanel.tsx`, `granted.map` zeigt nur Kategorien mit Einwilligung |
| W3 | mittel | Bs Uhr geht eine Stunde vor. B erfasst einen Befund, noch ohne Abgleich. A widerruft und willigt neu ein. Nach dem Abgleich steht Bs alter Befund wieder auf allen Geräten. | `src/domain/health.ts`, `isWithdrawnEntry`: vergleicht `createdAt` von Bs Uhr mit dem Widerruf von As Uhr |
| W4 | mittel | B gleicht ab. Während des Laufs legt A eine neue Phrase an. B schreibt danach weiter mit dem alten Schlüssel, im Prüffall vier Zeilen. Niemand kann sie mehr lesen, also räumt sie auch kein späterer Widerruf. | `src/lib/supabase/healthSync.ts`, `syncHealthOnce`: prüft den Schlüssel nur am Anfang |
| W8 | mittel | Nach einer Wiederherstellung widerrufen. Die Sicherung «vor der Wiederherstellung» auf dem Gerät enthält die Laborwerte weiter. Der Text vor dem Widerruf sagt «endgültig gelöscht» und nennt den Export die einzige Kopie. Im Prüffall wurde die Sicherung direkt abgelegt, in der Form von `writeRestorePoint`. | `src/lib/store/backup.ts`, `writeRestorePoint`; der Widerruf räumt nur den Bestand |

W7 und W8 kommen nicht aus diesem Paket: Die betroffenen Stellen sind darin unverändert.

### Beobachtung ohne eigenen Fall

Ein Laborbefund trägt die Zyklusphase mit (`cyclePhase`). Das Formular fragt sie ohne Einwilligung für den Zyklus ab, sie bleibt nach deren Widerruf stehen und geht mit einer Laborfreigabe an den Trainer. Ob sie zur Kategorie Zyklus gehört, ist eine Entscheidung des Betreibers.

### Was den Angriffen standhielt

- W5: Eine alte Sicherung als Bestand eines neuen Geräts bringt nach dem Widerruf nichts zurück, auch nicht nach neuer Zusage.
- W6: Kontowechsel an jeder Stelle des Laufs: danach wird nichts mehr geschrieben und nichts mehr eingearbeitet.
- Nachgetragene Messtage, Abbruch an jeder Anfrage und das Ende nach sechs Durchgängen mit Fehler: durch die mitgelieferten Fälle gedeckt. Dass der Bildschirm den Fehler auch zeigt, ist nur gelesen.
- Anzeige: Die Bereiche der sechs Kategorien und die Fotos in der Peak Week fragen `hasConsent`, das `isWithdrawn` nutzt. Eine Weitergabe an KI-Funktionen wurde beim Durchsuchen nicht gefunden. Nur gelesen.

### Nicht geprüft

- Der echte Server und die Migration `20261222140000`: läuft laut Bearbeitung in einer anderen Sitzung.
- Die früheren Fälle FP und Z wurden an `686e7b45` nicht wiederholt.
- Beiseitegelegte Sicherungen (`unsent`) und Zweitschriften nach einem Widerruf: nicht eigens nachgestellt.

## Tor und Schranke an `92a348e4`: Schreibwege, fremder Bestand, Anzeige

Gelesen: der Unterschied zu `686e7b45`. Prüffälle: `tests/fremdpruefung-tor.spec.ts`, je dreimal, jedes Mal gleich.

**Behoben:** FP1, FP2, FP3, FP4, FP11 (je einmal grün). **Noch rot:** FP5, FP10, FP14, FP15 wie angekündigt, dazu unverändert Z1, Z2, Z7, Z8, Z10, Z13, W1 bis W4, W7, W8 (ein Lauf). Die mitgelieferten 134 Fälle in `ausgehend.spec.ts` und `schranke.spec.ts` sind grün (ein Lauf).

### Neue Funde

| Fall | Schwere | Schritte | Fundstelle |
|---|---|---|---|
| T3 | **schwer** | Bestand von A im Trainermodus, B ist angemeldet. Profil, Athletenliste, «Athlet ausgeben». Die Datei enthält Laborwerte, Symptom- und Zyklusnotizen, Schlaf und Schmerzmarke von As Athleten. Der Export des ganzen Bestands ist dagegen gefiltert (T2). | `src/lib/store/AppDataProvider.tsx:1748`: `exportAthlete(aimed(), …)` liest den Bestand selbst, nicht die gefilterte Ansicht `open` |
| T5 | **schwer** | Eine Notiz von A liegt nur auf diesem Gerät. B löscht sein eigenes Konto. Danach ist der ganze Bestand von A vom Gerät verschwunden, auch in der Zweitschrift. Die Rückfrage sagt nicht, dass Daten eines anderen Kontos mitgehen. Offen steht das bisher nur für «Alle Daten löschen» und «Abmelden und Gerät leeren». | `src/features/auth/AccountPanel.tsx`, `delete-account-confirm`: ruft `wipeDevice()`, ohne zu fragen, wem der Bestand gehört |
| T4 | mittel | Im Bestand von A steht ein Laborwert, den die Prüfung beim Laden abweist. B sieht die Meldung dazu und speichert über ihren Knopf die Rohwerte von A als Datei, samt Notiz. | `src/features/dashboard/DataLoadNotice.tsx` und `src/lib/store/quarantine.ts`: die Quarantäne kennt kein Konto |
| T1 | mittel | Rundgang durch 29 Seiten als B. Zwei Stellen zeigen Gesundheitsnahes von A: das Feld «Einschränkungen» im Profil (der Beispieltext der App nennt eine Schulterbeschwerde) und unter «Läufe» die Pulszonen, gerechnet aus dem Höchstpuls eingelesener Läufe. | `src/domain/sensitiveData.ts`, `athleteWithoutSensitive`: `profile.constraints` und der Puls in `activities` fehlen in der Liste |
| T8 | leicht | Die Suche nach Schreibaufrufen ohne Tor übersieht zehn von zehn anderen Schreibweisen, darunter `supabase?.from(…)`. So stand der Aufruf bis zu dieser Änderung in `push.ts`. Ausserdem gelten die Ausnahmen je Datei: ein neuer Aufruf in einer der sechs ausgenommenen Dateien fällt nicht auf (gelesen). | `tests/ausgehend.spec.ts`, die vier Muster in «jeder Schreibaufruf …» |

T8 ist eine Lücke der Prüfung, kein Fehler der App: Eine zweite Suche über den Syntaxbaum (T9) fand ausserhalb der ausgenommenen Dateien keinen Schreibaufruf an den Dienst am Tor vorbei.

### Beobachtung zu «Einschränkungen»

Dieselbe Liste entscheidet, was ohne Einwilligung abgeglichen wird. Das Freitextfeld «Einschränkungen» steht nicht darauf, geht nach dem Quelltext also auch ohne Einwilligung in gesundheitsnahe Angaben auf den Server. Ob es dazugehört, entscheidet der Betreiber; Einwilligungstext und Datenschutzerklärung nennen die Bereiche der Liste. Dasselbe gilt für andere Freitexte wie Notizen. Nur gelesen, kein eigener Fall. Eingelesene Läufe gehen nicht in den Abgleich.

### Was den Angriffen standhielt

- Schreibwege: `rpc`, `functions.invoke`, `fetch`, `sendBeacon` und der Service Worker durchgesehen. `push-sw.js` sendet nichts; `sendBeacon` und das schreibende `fetch` stehen nur in der Nutzungszählung.
- Kontowechsel zwischen Prüfung und Anfrage: durch die mitgelieferten Fälle an jeder Anfrage der 32 Wege gedeckt.
- Zwei Fenster: Ein Fenster von A schreibt nichts mehr, sobald B angemeldet ist (mitgeliefert, alle Wege).
- T6, T7: Bestand ohne Eigentümer. Sechs Wege als Stichprobe und ein Gast, der sich anmeldet: nichts zu Unrecht gesperrt.
- T2: Der Export des ganzen Bestands enthält für B keine der gesuchten Gesundheitsangaben.
- Heute, Wochenseite, Montagsbrief, Fragen, Hinweise, Cockpit, Tagebuch und Gesundheit zeigten B keinen der gesuchten Werte. Die Gegenprobe T0 zeigt, dass A sie auf Cockpit, Tagebuch, Läufe, Gesundheit und Profil sieht.

### Nicht geprüft

- Suche und die Wochenberichte des Trainers (`/trainer/…`): im Rundgang nicht enthalten.
- Körperbilder und Fotos in der Anzeige: nur durch den mitgelieferten Fall an der Funktion gedeckt.
- Der Rundgang sucht feste Werte. Eine Aussage, die ohne Zahl auf einen Gesundheitswert schliessen lässt, fände er nicht.
- Kontowechsel in dem Augenblick, in dem der Dienst-Client nach der Prüfung noch seine Sitzung liest.
- Der echte Server.

## Entzug der Freigaben an `15001be0`

Gelesen: der Unterschied zu `92a348e4`. Prüffälle: `tests/fremdpruefung-entzug.spec.ts`, dazu T10 in `tests/fremdpruefung-tor.spec.ts`, je dreimal, jedes Mal gleich.

**Behoben:** W1, W2, W7 (je dreimal grün). **Weiter rot:** W3, W4, W8 sowie T1, T3, T4, T5 (je dreimal). Die mitgelieferten 194 Fälle in `freigabe-entzug`, `sync-gesundheit`, `ausgehend` und `health-share` sind grün (ein Lauf).

### Neue Funde

| Fall | Schwere | Schritte | Fundstelle |
|---|---|---|---|
| E2 | **schwer** | Alle Uhren gehen richtig. A widerruft Laborwerte. B weiss davon noch nichts und gibt den alten Befund frei. A willigt neu ein, beide gleichen ab. Der alte Befund ist auf beiden Geräten weg, die Abschrift beim Trainer bleibt lesbar, auch nach neuem Öffnen der App. Ohne die neue Einwilligung wird sie entfernt. | `src/lib/supabase/shareRetraction.ts`, `mustRetract`: vergleicht nur mit dem Widerruf. Eine Abschrift, die vor der geltenden Einwilligung (`grantedAt`) entstand, gilt als gültig |
| E1 | mittel | Die Uhr des Geräts geht eine Stunde vor. Widerrufen, neu einwilligen, neu freigeben. Beim nächsten Öffnen ist die neue Freigabe ohne Meldung weg. Nach dem Quelltext wiederholt sich das, bis die richtige Zeit den Widerruf eingeholt hat. | dieselbe Stelle: `updated_at` nach der Uhr des Servers gegen `withdrawnAt` nach der des Geräts |
| E8 | mittel | As Uhr geht eine Stunde vor, A widerruft. C, ein neues Gerät mit richtiger Uhr, willigt danach neu ein und trägt einen Befund ein. Nach dem Abgleich ist der Befund auf C weg. Gegenstück zur bekannten nachgehenden Uhr, hier liegt der Fehler aber beim anderen Gerät. | `src/lib/health/sync.ts`, `settleMeta`: `c.grantedAt <= there.withdrawnAt` entscheidet, bevor die Uhr gemessen wird |
| E7 | mittel | Wie W1, aber die Zeile wird zuletzt von einer älteren App geschrieben. Die kennt `arrived` nicht und lässt es weg. Cs gültige Zusage gilt wieder als widerrufen, der neue Befund ist weg. Betrifft die Zeit, bis alle Geräte die neue Fassung haben. | `src/lib/health/sync.ts`, `arrivedAt`: Rückfall auf den Zeitpunkt der Zeile |
| E9 | mittel | Freigegeben aus einem Bestand, der nie abgeglichen wurde, danach das Gerät neu eingerichtet. Das neue Profil hat eine andere Kennung. Die laufende Freigabe wird weder gezeigt noch zurückgezogen. Es bleibt nur, die Verbindung zum Trainer zu beenden. | `src/features/health/SharePanel.tsx`: `running` zeigt nur Freigaben der gewählten Person |
| E3 | leicht | As Entzug kam nicht durch und bleibt vorgemerkt. B zieht zurück, willigt neu ein und gibt neu frei. Öffnet A die App, löscht der alte Vermerk Bs neue Freigabe. Es geht nichts nach aussen, der Trainer verliert nur den Zugang. | `src/lib/supabase/shareRetraction.ts`, `retract`: der Vermerk trägt keinen Zeitpunkt |
| E6 | leicht | Widerrufen, während eine Freigabe noch unterwegs ist. Sie kommt nach dem Entzug an und bleibt lesbar, bis die App neu geöffnet wird. | `src/lib/supabase/healthShare.ts`, `shareCategory`: der ausstehende Entzug wird nur am Anfang geprüft |

### Was den Angriffen standhielt

- E4: An zwei Trainer freigegeben und nur einem entzogen: der andere behält die Freigabe, ein späterer Widerruf nimmt auch sie.
- E5: Person ohne Netz gelöscht, der Entzug kam nie an: ein zweites und ein neu eingerichtetes Gerät ziehen ihre Freigabe nach dem Abgleich zurück.
- E1: Mit richtiger und mit nachgehender Uhr geht die alte Freigabe, und die neue bleibt.
- E8: Drei weitere Uhrenfälle. Geht Cs Uhr vor, bleibt eine Zusage nach dem Widerruf, und eine davor fällt weg. Geht As Uhr nach, fällt die frühere Zusage ebenfalls weg.
- Kontowechsel mit ausstehendem Entzug: durch die mitgelieferten Fälle gedeckt.

### Fremder Bestand: Suche und Trainerseiten (T10)

Rundgang als B im Trainermodus über elf Trainerseiten mit Suche, dazu die Suche mit zwei Angaben als Suchwort. Keiner der gesuchten Werte war zu sehen. Die Suche liest nur Kataloge und die Sportart. Im Wochenbericht zählt B 0 Tage mit Check-in, A zählt 1.

Zwei Einschränkungen: Auch A sieht auf diesen Seiten keinen der Merkwerte, der Rundgang belegt dort also wenig. Aussagekräftig ist die Zählung der Check-ins. Und der Wochenbericht nennt B für Ada «Check-in an 0 Tagen», obwohl es einen gab; geprüft, kopiert und weitergegeben wäre das eine falsche Angabe.

### Nicht geprüft

- Der echte Server, darunter die Zugriffsregeln für `health_shares`.
- FP und Z wurden an diesem Stand nicht wiederholt.
- Fotos in der Anzeige und in einer Freigabe.

## Vorbereitet: Kennung je Zusage

Die steuernde Sitzung stellt den Umbau so auf: Einträge, Freigaben und Vermerke tragen die Zusage, unter der sie entstanden, statt dass Uhrzeiten verschiedener Geräte verglichen werden. Gebaut ist davon noch nichts. Die Gegenfälle in `tests/fremdpruefung-zusage.spec.ts` prüfen nur das Verhalten. Gemessen an `15001be0`, je dreimal, jedes Mal gleich:

| Fall | Was gelten muss | Heute |
|---|---|---|
| G1 | C kennt den Widerruf nicht und willigte vor oder nach ihm ein: Cs Eintrag ist nicht verloren und nicht ungefragt gesendet | rot: «vor» ist er weg, «nach» wird er gesendet |
| G2 | Eine ältere App schreibt die Einwilligungen neu: Widerrufenes lebt nicht wieder auf | grün |
| G3 | As Zusage kommt durch eine ältere App zu C, C widerruft: As Einträge gehen | grün |
| G4 | «Neue Phrase» auf einem Gerät, das den Widerruf nicht kennt: Bs widerrufene Einträge kommen nicht ins Konto zurück | **rot, neuer Fund, mittel** |
| G5 | Nach neuer Zusage frischt eine ältere App die Freigabe mit altem Befund auf: sie geht | rot, Spielart von E2 |
| G6 | Widerruf auf einem Gerät ohne Phrase: die Freigabe geht | grün |
| G7 | Freigabe vermerkt, Schreiben gescheitert: der zweite Versuch gilt auf jedem Gerät | grün |
| G8 | Eine Änderung an einem widerrufenen Eintrag holt ihn nicht zurück | grün |
| G9 | As Lauf bricht irgendwo ab: der Eintrag unter der neuen Zusage bleibt | grün |

G4 im Einzelnen: A widerruft und gleicht ab. Ein leeres Gerät legt eine neue Phrase an, dabei löscht `resetHealthKey` alle Zeilen, auch den Widerruf. B war so lange aus und gleicht danach mit der neuen Phrase ab: der widerrufene Befund steht wieder im Konto. Das Löschen ist im Prüffall nachgestellt.

G1 folgt der Vorgabe der steuernden Sitzung (halten und einmal nachfragen); die Entscheidung des Betreibers steht aus. Gilt sie, widersprechen ihr die bisherigen Erwartungen in W1, W2, E7 und E8, wonach die Zusage von selbst gilt oder fällt. Sie sind inzwischen angepasst, siehe unten.

### Angepasste Erwartungen in W1, W2, E7 und E8

Vorsichtige Fassung bis zur Antwort des Betreibers, vorgegeben von der steuernden Sitzung. Entscheidet er anders, ändern sich Bau und Fälle.

**Bisherige Fassung:** In allen vier Fällen war C ein neues Gerät ohne jeden Abgleich. W1, W2, E7 und E8 («nach dem Widerruf»): Cs Zusage gilt, der Eintrag bleibt. E8 («vor dem Widerruf»): der Eintrag fällt weg. Der frühere Wortlaut der Fälle steht im Stand `d3425972`.

**Neue Fassung:** Jeder Fall läuft zweimal.

| | Abstammung eindeutig | Nicht feststellbar |
|---|---|---|
| Wann | C hatte den Widerruf vor der neuen Zusage abgeglichen, oder A hatte Cs Zusage vor dem Widerruf abgeglichen | Keiner kannte den Stand des anderen; nur zwei verschiedene Uhren sagen etwas darüber |
| Erwartet | wie bisher scharf: die neue Zusage gilt und der Eintrag kommt an, oder der widerrufene geht | der Eintrag ist nicht verloren und nicht ungefragt gesendet |
| An `15001be0` | alle grün | alle rot |

Dazu neu in `tests/fremdpruefung-zusage.spec.ts`: G10 (die laufende Freigabe einer unklaren Zusage ist zurückgezogen, eine neue gibt es nicht) und G11 (Antwort ja, Antwort nein). Beide sind rot; G11 kann erst grün werden, wenn es die Nachfrage gibt. Der Fall ruft sie über `antworte` in `tests/zusageHilfen.ts` auf. Dass die App den Rückzug und die Nachfrage auch zeigt, prüft noch kein Fall.

Die Prüffälle erfassen Einträge jetzt über `changeHealth`, wie die App. Alle Fälle in den drei Dateien liefen dreimal, jedes Mal gleich.

## Gelöschte Person an `26c1cce9`

Prüffälle: `tests/fremdpruefung-person.spec.ts`, 13 Läufe je Durchgang, dreimal, jedes Mal gleich: zehn grün, drei rot. Die mitgelieferten Fälle (`gesundheit-person`, `freigabe-entzug`, `sync-gesundheit`, `ausgehend`, `health-share`) waren in einem Lauf grün, 215 von 215. Die E-, W- und G-Fälle geben dreimal dasselbe Bild wie an `15001be0`; T-, FP- und Z-Fälle sind an diesem Stand nicht wiederholt.

**Hält:** Gerät mit altem Bestand nach über 90 Tagen, gleich was es zuerst abgleicht (P1); Sicherung nach einer Woche (P2); zurückgeholt und nochmals gelöscht (P4), auch mit Widerruf dazwischen (P5); neu angelegt oder als Athletendatei aufgenommen (P6); ein nie abgeglichener Wert auf dem zweiten Gerät (P7); Zeilen, die eine ältere App noch einmal schreibt, nach dem nächsten Start (P8; nachgestellt durch Zurücklegen der alten Zeilen); Athletendatei auf einem neuen Gerät vor dessen erstem Abgleich (P9).

**Neue Funde**, alle nach demselben Muster: Laborwerte widerrufen, Person gelöscht, aus einer Sicherung von vor dem Widerruf zurückgeholt. Danach gilt die widerrufene Einwilligung wieder, und Widerrufenes steht im Konto.

| Fund | Schwere | Wann | Ursache |
|---|---|---|---|
| P2 | mittel | über 90 Tage nach dem Löschen, auf einem neuen Gerät. **Heilt nicht**, auch wenn das Gerät abgleicht, das widerrufen hat | Der Vermerk über Widerrufe steht in einer als gelöscht vermerkten Zeile, und `purge_expired()` entfernt solche nach 90 Tagen. Das Gerät, das den Widerruf noch kennt, zieht sein Wissen nur heran, wenn der Server keine Zeile hat (`healthSync.ts`, `source = theirs ?? …`); hier steht dort schon die neue mit der alten Zusage |
| P3 | mittel | ein Gerät ohne Phrase löscht und holt zurück. Heilt, sobald das widerrufende Gerät abgleicht | Ohne Schlüssel entfernt `clearPeople` die lebende Zeile mit den Einwilligungen, ohne den Widerruf festzuhalten (`healthPerson.ts`) |
| P10 | mittel, nur mit der Migration | ein Gerät mit Phrase, das den Widerruf noch nicht abgeglichen hat, löscht und holt zurück. Heilt wie P3. Ohne Migration grün | Der Auslöser `health_person_tombstone` löscht die Zeile mit den Einwilligungen, bevor die App sie lesen kann |

P10 spricht dagegen, die Migration so einzuspielen: Sie nimmt der App den einzigen Ort, an dem der Widerruf stand. Die Migration selbst ist hier nur nachgestellt (`clearsHealth`), nicht in einer Datenbank ausgeführt.

**Beobachtung, kein Fund dieses Umbaus:** Wer nach einem Widerruf eine alte Athletendatei auf demselben Gerät aufnimmt, bekommt eine zweite Person mit neuer Kennung und der alten, geltenden Einwilligung. Das gilt mit und ohne Löschung (einmal nachgestellt, kein Prüffall).

**Geändert:** In E2 darf die Freigabe von B auch abgelehnt werden; es zählt, was der Trainer am Ende liest. In E8 verlangt die unklare Fassung seit `369fcae0` keine leere Liste mehr. In der eindeutigen Fassung («A hatte Cs Zusage vor dem Widerruf abgeglichen») bleibt sie verlangt, weil dort feststeht, dass der Eintrag widerrufen ist.

## Athletendatei und Kontolöschung an `432744e0`

Prüffälle: `tests/fremdpruefung-loeschen.spec.ts` (K) und `tests/fremdpruefung-tor.spec.ts` (T), je dreimal, jedes Mal gleich.

**Behoben:** T3 und T5. **Weiter rot:** T1, T4 und zehn der elf Schreibweisen in T8. P2, P3 und P10 sind hier erwartungsgemäss noch rot (ein Lauf). E, W, G, FP und Z sind an diesem Stand nicht wiederholt.

**Hält:** ein zweites offenes Fenster (K3), auch wenn dort kurz vor dem Löschen getippt wird (K7); ein laufender Abgleich im selben oder in einem zweiten Fenster (K4); das andere Konto meldet sich wieder an, und was nur auf dem Gerät lag, kommt hinauf (K5); ein Fenster, das noch das frühere Konto zeigt, löscht niemanden (K6); nach dem Abbruch aus K1 taucht der Bestand bei einem anderen Konto nicht auf (K8). Fotos liegen im Bestand selbst, eine eigene Ablage für Fotos oder Videos hat die App nicht.

| Fund | Schwere | Was geschieht | Ursache |
|---|---|---|---|
| K1 | mittel | Das Fenster schliesst nach dem Leeren des `localStorage`, aber bevor IndexedDB geräumt ist. Zweitschrift samt Laborwerten, Sicherungen und Gesundheitsschlüssel des gelöschten Kontos bleiben liegen, und kein späterer Start räumt sie. Liegt fremder Bestand da, bleiben Sicherung und Schlüssel | `wipeAccount` löscht zuerst Anmeldung und Verzeichnis der Sicherungen, danach die Inhalte. Was noch zu tun war, steht nirgends. `wipeDevice` räumt in derselben Reihenfolge; das Muster ist also älter |
| K2 | mittel | Der Server hat gelöscht, die Antwort ging verloren. Der zweite Versuch meldet «Die Sitzung ist abgelaufen. Bitte neu anmelden und erneut versuchen.» Anmelden geht nicht mehr, die Daten bleiben auf dem Gerät. Es bleibt nur «Abmelden und Gerät leeren», und das nimmt den Bestand anderer Konten mit | `deleteAccount` unterscheidet eine abgelaufene Sitzung nicht von einem Konto, das es nicht mehr gibt |
| K9 | leicht | Eine Eingabe vor fremdem Bestand fehlt in der Sicherung, wenn die Seite unmittelbar danach neu lädt | Die abgewiesene Eingabe wird erst nach einem Umweg über IndexedDB gesichert |

In K1 ist der Abbruch nachgestellt, indem IndexedDB ab der Bestätigung nicht mehr antwortet; in K2 antwortet der nachgestellte Dienst erst gar nicht, dann mit 401.

K9 hat keinen eigenen Prüffall. Er zeigt sich im mitgelieferten Fall `sync-abmelden.spec.ts` («Check-in, Profil, Athlet löschen und Plan»), der deshalb schwankt: zwei von fünf Läufen rot, am Stand davor vier von fünf. Mit einer Sekunde Pause nach dem Check-in waren acht von acht grün. Die Pause gehört nicht in den Fall, sie verdeckte den Fehler.

Die übrigen mitgelieferten Fälle (`konto-loeschen`, `ausgehend`, `schranke`, `sync-abmelden`, `gesundheit-person`) waren in einem Lauf grün.

## «Kennung je Zusage» an `69ebc18d`

Prüffälle: `tests/fremdpruefung-umbau.spec.ts` (U). Die ältere App ist nicht nachgeahmt: `tests/altKern.ts` bündelt ihren eigenen Quelltext (`fcb5f5c8`, der Stand auf `main`) und lässt ihn gegen denselben nachgestellten Server laufen. Alle U-Fälle je dreimal, jedes Mal gleich.

**Behoben (je dreimal grün):** E1 bis E9, G1 bis G11, W3, P2, P3, P10. Damit ist E2, der schwere Fund, nicht mehr nachstellbar. P10 ist nur mit nachgestelltem Auslöser geprüft; die Migration lief hier in keiner Datenbank.

**Weiter rot:** W4 und W8 (je dreimal), dazu in einem Lauf FP5, FP10, FP14, FP15, Z1, Z2, Z7, Z8, Z10, Z13, T1, T4, K1, K2 und zehn der elf Schreibweisen in T8. Der Umbau beansprucht keinen davon.

| Fund | Schwere | Was geschieht | Ursache |
|---|---|---|---|
| U4 | mittel | A widerruft. B weiss es noch nicht und nimmt eine Athletendatei derselben Person auf; sie bekommt eine neue Kennung. Nach dem Abgleich ist die Person selbst geräumt, an der Kopie gilt die widerrufene Zusage weiter, und die widerrufenen Laborwerte stehen unter der Kopie wieder am Server. **Heilt nicht** durch weiteres Abgleichen | `recognised` erkennt die Zusage aus der Datei wieder und fragt deshalb nicht nach. Der spätere Widerruf steht nur bei der ersten Kennung (`src/domain/healthConsent.ts`, `src/lib/store/handover.ts`) |
| U5 | mittel | Laborwerte aus einer alten Sicherung in eine Person ohne Einwilligung zurückgeholt: Sie gehen ins Konto. Die Bildschirme zeigen sie nicht | Ein Eintrag ohne Kennung einer Zusage zählt als gültig, wenn es gar keine Einwilligungszeile gibt (`entryStanding`); `applyRestore` prüft es nicht (`src/domain/restore.ts`) |
| U2 | mittel, nur mit älterer App | Das neue Gerät widerruft, seine Uhr geht eine Stunde vor. Die ältere App kennt den Widerruf, willigt danach neu ein und erfasst einen Wert. Beim nächsten Abgleich ist der Wert auf beiden Geräten und am Server weg, ohne Nachfrage | Zusagen der älteren Fassung werden nach der Uhrzeit beurteilt; der Kopfkommentar nennt das als Regel. Die Nachfrage, die es für Unklares gibt, kommt hier nicht. Geht stattdessen die Uhr der älteren App nach, bleibt der Wert dort liegen, fehlt aber am Server und auf dem neuen Gerät |

**Geht Zurückgehaltenes hinaus?** Gefunden wurde kein Weg:

- Trainerfreigabe, Athletendatei und Abgleich: Neben einem gültigen Eintrag bekommen sie nur den gültigen (U6).
- 28 Seiten, darunter Bericht, Einseiter, Fragen, Suche und Trainerseiten: Zurückgehaltenes ist nirgends zu sehen und steht in keiner Anfrage im Klartext. Die Gegenprobe, ein gültiger Wert, ist zu sehen (U9).
- Eine Frage an KYDON abgeschickt und eine echte Push-Nachricht ausgelöst wurde nicht. Laut Quelltext lesen beide die Gesundheitslisten nicht.
- Zweite App-Fassung: Sie benutzt Unklares nicht, und nach «behalten» ist auf allen Geräten alles da (U3). Widerruft sie selbst, gilt die Zusage auf dem neuen Gerät nicht weiter, und die Freigabe endet (U1).
- «Behalten», «verwerfen» und die beendete Freigabe in der App: die mitgelieferten Fälle in `zusage.spec.ts`, ein Lauf, grün.

**Zufallsläufe (U7):** 60 feste Abläufe mit drei Geräten der neuen Fassung, jede Uhr bis zu zwei Stunden falsch, je 22 Schritte. Widerrufenes war am Ende überall weg, Gültiges überall da, alle Geräte einig, und keine Freigabe stand ohne geltende Einwilligung. Die ersten Fassungen dieser Läufe waren rot, weil die Buchführung des Prüffalls falsch war (doppelte Kennung; «verwerfen» nicht als Widerruf gezählt), nicht die App.

**Beobachtungen, keine Funde:**

- Der Gesamtexport im Profil enthält zurückgehaltene Einträge. Er ist die eigene Sicherung; ob das so sein soll, entscheidet der Betreiber.
- Die Abschrift für den Trainer enthält je Eintrag die Kennung der Zusage, also ihren Zeitpunkt. Der Trainer braucht sie nicht.
- Geht die Uhr der älteren App nach, schickt sie ihren eigenen Widerruf nie ab: Sie hält ihn für längst gesendet. Das kann die neue Fassung nicht beheben. Es spricht dafür, ältere Fassungen bald abzulösen.

**Mitgelieferte Fälle:** 248 in einem Lauf grün (`zusage`, `gesundheit-person`, `freigabe-entzug`, `sync-gesundheit`, `ausgehend`, `health-share`, `widerruf`, `handover`, `konto-loeschen`, `abgleich*`).

**Nicht geprüft:** echter Server, Zugriffsregeln der Datenbank, Migration in einer Datenbank, Fotos, Zufallsläufe mit gemischten Fassungen.

## Kürzen der Trainerabschrift an `1a5a718f`

Prüffälle: `tests/fremdpruefung-kuerzen.spec.ts` (S), je dreimal, jedes Mal gleich.

| Fund | Schwere | Was geschieht | Ursache |
|---|---|---|---|
| S1 | leicht | «Auffrischen» ist noch unterwegs, da löscht der Mensch einen Eintrag. Die Abschrift kommt danach mit dem gelöschten Eintrag an, und er bleibt beim Trainer, bis die App neu startet, das Gesundheitsprofil neu geöffnet wird oder das Netz wiederkommt. **Heilt** dann | Eine Löschung zählt `retractionCount` nicht hoch, und `placeCopy` prüft nach dem Schreiben nur die Einwilligung (`shareCopy.ts`, `retractionQueue.ts`). Für den Widerruf ist derselbe Fall gelöst (E6) |
| S6 | leicht | Scheitert das Kürzen zweimal am Server, beendet der dritte Versuch die Freigabe, statt sie zu kürzen. Dasselbe geschieht, wenn «Auffrischen» zweimal scheiterte und danach ein Eintrag gelöscht wird (S10). Es geht nichts Falsches hinaus; der Mensch muss neu freigeben, und der Hinweis sagt es | Jeder Versuch legt vorher einen Vermerk ab, und nur die zwei jüngsten behalten ihren Inhalt (`DETAILED` in `shareNotes.ts`). Der Vermerk der laufenden Freigabe rutscht nach hinten, ihr Inhalt gilt als unbekannt |

**Hält:**

- Kürzen und eine neue Freigabe zugleich, 40 zufällige Abfolgen: Gelöschtes ist weg, die Freigabe steht (S2).
- Zwei Trainer, Abbruch an jeder einzelnen Anfrage auf vier Arten, darunter ein Fenster, das mitten darin schliesst: nach dem nächsten Start sind beide gekürzt, mit altem Datum (S3).
- Zwei Geräte löschen zugleich Verschiedenes, zwei Trainer, 30 Abfolgen (S4).
- Kontowechsel an jeder Stelle: Danach wird nichts mehr geschrieben, Freigaben und Gesundheitszeilen des anderen Kontos bleiben gleich, obwohl es eine Person derselben Kennung hat, es sieht keinen Hinweis, und das erste Konto holt das Kürzen nach (S5).
- Geänderter Eintrag neben dem gelöschten: Die neue Fassung geht nicht hinaus, die alte verschwindet mit. Die App erkennt, dass die Abschrift nicht mehr dem Stand entspricht, und nach dem Auffrischen ist alles da (S7).
- Freigabe ohne Vermerk, gelöscht auf einem Gerät mit nachgehender Uhr: Das nächste Gerät beendet sie (S8).
- `share-ended`: Der Hinweis nennt Kategorie, Trainer, Grund und was zu tun ist. Er steht nur bei der gemeinten Person und nur unter ihrem Konto (S9).

**Beobachtungen zum Hinweis, keine Funde:**

- Er steht nur auf dem Gerät, das die Freigabe beendet hat. Wer auf dem Telefon löscht und wessen Tablet die Freigabe beendet, liest ihn am Tablet: «Du hast einen Eintrag gelöscht».
- Wer mehrere Personen betreut, sieht ihn erst, wenn die betroffene Person gewählt ist.
- Ist der Gesundheitsbereich wegen des Alters zu und läuft keine Freigabe mehr, erscheint er laut Quelltext nicht (`SharePanel`, `revokeOnly`). Nicht nachgestellt.

**Erledigt:** Die Abschrift für den Trainer enthält die Kennung der Zusage nicht mehr.

**Weiter rot (ein Lauf):** U2, U4, U5, W4, W8. Die übrigen Einwilligungsfälle und die mitgelieferten sind grün (326). FP, Z, T und K sind an diesem Stand nicht wiederholt.

**Nicht geprüft:** echter Server. Der Schutz vor dem Überschreiben hängt daran, dass die Datenbank `updated_at` bei jeder Änderung neu setzt; der Auslöser dafür steht in der Migration `20260922160000_health_shares.sql`, gelaufen ist er hier nicht.

## Gemischte App-Fassungen und Fotos an `1a5a718f`

Prüffälle: `tests/fremdpruefung-gemischt.spec.ts` (M, F), je dreimal. «Ältere App» ist der echte Quelltext der ausgelieferten Fassung `fcb5f5c8`.

| Fund | Schwere | Was geschieht | Ursache |
|---|---|---|---|
| M2 | leicht | Gerät B widerruft und willigt neu ein. Die ältere App erfasst danach etwas, ohne davon zu wissen. Gerät A hält den Eintrag für unklar und fragt, auf Gerät B gilt er, und B kann ihn dem Trainer freigeben. Das bleibt so, auch nach weiteren Abgleichen. Alle Uhren gehen richtig | Einträge der älteren App tragen keine Kennung. Jedes Gerät ergänzt sie selbst (`labelled` in `healthConsent.ts`), nach dem Stand, den es gerade kennt. A kennt noch die alte Zusage, B schon die neue. Der Abgleich vergleicht nur `updatedAt` und bemerkt den Unterschied nicht |

**Zufallsläufe (M1):** 120 feste Abläufe mit richtigen Uhren und 120 mit Uhren, die bis zu zwei Stunden falsch gehen. Zwei neue Geräte und ein älteres, Laborwerte und Fotos, je 26 Schritte, danach vier Abgleiche je Gerät.

- Was auf einem neuen Gerät widerrufen, verworfen oder gelöscht wurde, war am Ende auf beiden neuen Geräten, am Server und beim Trainer weg (274 Einträge).
- Keine Freigabe stand ohne geltende Einwilligung.
- Mit richtigen Uhren fehlte nichts ohne Grund auf allen Geräten. In einem von drei Durchgängen blieb ein Eintrag der älteren App nur auf ihrem Gerät. Das lag am nachgestellten Server, siehe nächster Abschnitt.
- In 9 von 480 Vergleichen (je Lauf Laborwerte und Fotos) waren sich die neuen Geräte uneinig: 3 mit richtigen, 6 mit falschen Uhren. Fünf sind im Einzelnen angesehen: Jedes Mal fragt ein Gerät nach und das andere hält denselben Eintrag für gültig, wie in M2.

**Schwächen der älteren App, für die Entscheidung über ihre Ablösung:**

- Ihr Widerruf kann verloren gehen (M3). Hat ein anderes Gerät inzwischen irgendetwas an den Einwilligungen geändert, überschreibt sie beim nächsten Abgleich ihren eigenen Widerruf. Die Zusage gilt wieder, der Befund bleibt am Server. Das geschieht genauso, wenn beide Geräte die ältere App haben, ist also heute schon so. In den Läufen galten so 28 (richtige Uhren) und 24 (falsche Uhren) Einträge weiter, die in der älteren App widerrufen waren; nicht jeder davon ist einzeln auf die Ursache geprüft.
- Mit nachgehender Uhr schickt sie auch neue Einträge nie ab. In den Läufen mit falschen Uhren lagen 38 Einträge am Ende nur auf dem älteren Gerät.
- Geht die Uhr beim Widerruf vor, löscht sie Eigenes, das sie danach erfasst hat, beim nächsten Abgleich selbst (ein Eintrag in diesen Läufen, ein zweiter in einem weiteren Lauf). Das ist U2 von der anderen Seite. **Die beschlossene Nachfrage hilft hier nicht:** Kam der Eintrag nie zum Server, sieht ihn kein neues Gerät.

**Fotos, hält:**

- Acht Fotos in voller Grösse (160 000 Zeichen): Abgleich, Freigabe, Löschen eines einzelnen und Widerruf. Danach liegt auf keinem Gerät, am Server und beim Trainer noch etwas davon. Die Zeilen bleiben unter den Grenzen der Tabellen; acht Fotos belegen beim Trainer 1,63 von 8 MB (F1).
- Kein Platz auf dem zweiten Gerät: Der Abgleich meldet einen Fehler, am Server und auf dem ersten Gerät bleibt alles, und mit Platz kommt alles an (F2).
- Unklare Einwilligung in der App: Auf sechs Seiten ist kein Bild zu sehen, keines geht im Klartext hinaus, und nach «verwerfen» liegt es weder im Speicher des Browsers noch in der Zweitschrift (F3).

**Nicht geprüft:** echter Server, eine Freigabe über 8 MB (rechnerisch ab rund 40 Fotos in voller Grösse), Foto aufnehmen über die Kamera.

## Liegen gebliebener Eintrag und Wechsel der App-Fassung an `1a5a718f`

**Der Eintrag, der nur auf dem älteren Gerät blieb: kein Datenverlust.**

- Ursache im Zufallslauf: Die nachgestellte Serveruhr rückt bei jedem Schreiben mindestens 1 ms vor und lief der echten Uhr dadurch um wenige Millisekunden voraus. Für die ältere App sah der neue Eintrag schon abgeglichen aus. Mit kürzeren Pausen blieben in 720 Läufen 70 Einträge so liegen, alle noch auf dem älteren Gerät. Wartete jeder Schritt auf die Serveruhr, blieb in 720 Läufen keiner so liegen.
- Dabei fielen in Lauf 50 zwei Einträge ganz weg (in 2 von 3 Durchgängen). Das ist U2 im Kleinen und kommt vom Prüftempo: Folgen Zusage und Widerruf in derselben Millisekunde, legt die App den Widerruf bis zu eine halbe Sekunde später (`after` in `healthConsent.ts`), und was die ältere App in dieser halben Sekunde erfasst, gilt als widerrufen. Von Hand ist das bei richtiger Uhr nicht zu erwarten.
- Denselben Fehler gibt es auch mit richtigen Uhren (M4, feste Zeiten, dreimal gleich): Erfasst jemand etwas, **während** der Gesundheitsabgleich läuft, schickt die ältere App es auch bei sechs weiteren Abgleichen nicht ab. Diesen Abgleich startet dort nur ein Knopf, der Fall ist also selten.
- Der Eintrag bleibt auf dem Gerät. Nach dem Umstieg auf die neue App geht er beim ersten Abgleich hoch. Verloren ist er nur, wenn das Gerät vorher verloren geht oder geleert wird.

**Wann läuft die neue Fassung?** Prüffälle: `tests/fremdpruefung-fassung.spec.ts` (V), zwei echte Bauten und ein echter Service Worker in Chromium, je dreimal. Aufruf: `KYDON_ALT=<Bau von fcb5f5c8> KYDON_DIST=<Prüfbau>`; ohne diese Angaben werden sie übersprungen.

| Fund | Schwere | Was geschieht | Ursache |
|---|---|---|---|
| V1 | mittel | Die bisherige App ist offen, die neue Fassung wird ausgeliefert. Das Fenster bleibt alt: nach der Rückkehr in die App, nach dreimal Neuladen und auch in einem zweiten Fenster. Erst wenn **alle** Fenster zu waren, startet die neue. Kein Hinweis sagt es. So lange gelten M3, U2 und alles weiter, was die neue Fassung behebt | Die bisherige App ist mit `autoUpdate` gebaut und erwartet, dass sich der neue Service Worker selbst aktiviert. Der neue ist mit `prompt` gebaut und wartet auf `SKIP_WAITING`. Das schickt nur die neue App (`vite.config.ts`, `src/lib/pwaUpdate.ts`) |
| V4 | leicht | Zwei Fenster der neuen App: Wechselt eines den Bildschirm und übernimmt die nächste Fassung, lädt auch das andere neu, mitten in dem, was dort steht. R11.6 schliesst das nur für das eigene Fenster aus. Gemessen ist das Neuladen, nicht der Verlust einer bestimmten Eingabe | Beide Fenster laden neu, sobald der neue Service Worker übernimmt (`registerSW`, Ereignis `controlling`) |

**In der Praxis:**

- **Installierte App auf dem Telefon:** Sie wechselt, wenn das System sie beendet oder der Mensch sie wegwischt. Blosses Weglegen und Wiederholen genügt nicht.
- **Wochenlang offenes Fenster, vor allem am Rechner:** Es bleibt alt, ohne Grenze. Die App fragt zwar beim Start, stündlich, bei der Rückkehr und bei neuem Netz nach, kann die gefundene Fassung aber nicht übernehmen.
- **Ohne Netz:** Die alte Fassung startet weiter. Kommt das Netz wieder, bleibt das offene Fenster alt; nach dem Schliessen startet die neue (V5).
- **Danach, von der neuen zur übernächsten Fassung:** Sie wartet und kommt beim nächsten Bildschirmwechsel, nie mitten auf dem Bildschirm (V3).

**Möglicher Ausweg für V1:** Aktiviert sich die erste neue Fassung sofort, übernimmt das offene alte Fenster sie von selbst (V6, ein Versuch mit einer zusätzlichen Zeile im Service Worker). Der Preis: Das alte Fenster lädt neu, auch mitten in einer Eingabe. Das tut es heute bei jeder Auslieferung (V2). Ab der übernächsten Fassung muss wieder das Warten gelten.

**Nicht geprüft:** iPhone und Safari, eine wirklich installierte App, welche Fassung tatsächlich ausgeliefert ist (angenommen: `main` bei `fcb5f5c8`), und wie sich die alte App nach den neuen Migrationen am echten Server verhält. In 2 von 25 Durchgängen von V4 lud das erste Fenster nicht innerhalb von 20 Sekunden neu; das ist nicht geklärt.

**Nachtrag zum letzten Satz:** Die steuernde Sitzung führt das auf das Werkzeug zurück: Playwright hängt sich an den Service Worker, derselbe Bau blieb so in 5 von 14 Läufen hängen und direkt gesteuert in 0 von 18. Das ist ihre Messung; hier nicht nachgemessen. V1 und V4 behebt sie auf einem eigenen Zweig.

## «Im Zweifel fragen» an `aaad00fd`

Prüffälle: `tests/fremdpruefung-nachfrage.spec.ts` (N), je dreimal. Nachgestellter Server und synthetische Daten, bei N1, N2, N3 und N10 mit dem Kern der älteren App (`fcb5f5c8`).

**Behoben:** U2, U4, U5, M2, S1, S6, K1, K2 (je mindestens dreimal grün) und K9 (`tests/geraet-raeumen.spec.ts`, dreimal grün). Mit der eingemischten Integration sind auch FP14 und FP15 je dreimal grün. M1 bis M4 und F1 bis F3 liefen dreimal ohne Beanstandung durch.

### Neue Funde

| Fund | Schwere | Was geschieht | Ursache |
|---|---|---|---|
| N1 (Rest von U2) | mittel | Die ältere App willigt ein, ihre Uhr geht 30 Minuten vor. Danach widerruft der Mensch auf dem neuen Gerät, das von dieser Zusage nichts weiss. Nach dem Abgleich gilt die Zusage ohne Nachfrage, der Widerruf ist übergangen, und der Eintrag liegt am Server. Mit richtiger Uhr fragt die App | `strangers` in `healthConsent.ts` zweifelt nur, wenn der Widerruf nach der Uhr **später** liegt als die Zusage. Liegt sie nach der Uhr danach, gilt sie. Der Commit sagt «gleich was die Uhr sagt»; das stimmt nur in einer Richtung |
| N10 (Rest von M2) | leicht | Die Uhr des neuen Geräts A geht 30 Minuten vor. A widerruft, willigt neu ein und erfasst einen Wert. Die ältere App holt ihn und schickt ihn ohne Kennung zurück, bevor B ihn sieht. A hält ihn für gültig, B fragt nach. Es bleibt dabei, bis jemand antwortet | A behält seine eigene Kennung (`mergeHealth`), schreibt sie aber nicht an den Server zurück. B sieht nur die Fassung ohne Kennung |

N1 lässt sich nicht allein an der Uhr lösen. Ein Widerruf und eine Zusage der älteren App, die nichts voneinander wussten, sind in beiden Reihenfolgen unklar. Der Preis wäre eine Nachfrage mehr, wenn jemand nach einem Widerruf auf dem älteren Gerät neu einwilligt, bevor es vom Widerruf weiss. `tests/zusage.spec.ts` («liegt die neue Zusage nach dem Widerruf, gilt sie ohne Frage») schreibt heute das Gegenteil fest.

### Zu den zwei Fragen der steuernden Sitzung

1. **U4 und die Änderung an P6: richtig.** P6 nimmt eine gelöschte Person aus ihrer Datei unter neuer Kennung auf. Die alte Erwartung (geht sofort ins Konto) war genau die Lücke U4. Der geänderte Fall prüft beides: vor der Antwort geht nichts hinaus, danach alles. Die Ausnahme hält ebenfalls: Kennt das Konto dieselbe Person, Kennung und Zusage, gilt sie ohne Rückfrage, und ein späterer Widerruf auf einem anderen Gerät trifft sie trotzdem (N11). Eine wartende Kopie geht mit dem Widerruf am Original (N4), eine Datei holt nichts Widerrufenes zurück (N5, N9), und die Kopie einer Kopie gilt nicht von selbst (N6).
2. **M2: Die Regel ist richtig, bis auf N10.** Ohne Kennung nur alte, nicht widerrufene Zusagen von vorher zu zählen, macht zwei neue Geräte in den geprüften Abläufen einig, auch wenn sie zugleich verschieden antworten (N3). Lästig wird sie nicht: Hat der Mensch in der älteren App neu eingewilligt, kam bei vier Einträgen keine Nachfrage (N2).

In 600 weiteren Zufallsläufen (400 mit falschen Uhren, 200 mit richtigen; 200 weitere brachen ab, weil dem Rechner der Speicher ausging) waren zwei neue Geräte noch zweimal uneinig, auch nach drei weiteren Abgleichen, beide Male mit falschen Uhren. Ein Fall ist N10. Im anderen ergänzte ein Gerät am Eintrag ohne Kennung eine alte Zusage, während das Gerät, auf dem er entstand, die richtige kannte. Dieser zweite Fall hat keinen eigenen Prüffall.

### Was den Angriffen standhielt

- 250 Einträge auf einmal gelöscht, während «Auffrischen» unterwegs ist: keiner bleibt beim Trainer (N7).
- Zweimal hintereinander während der Übertragung gelöscht, und die nächste Abschrift kommt nicht an: Danach steht nur noch da, was es noch gibt, und die Freigabe läuft weiter (N8). «Auffrischen» meldet dabei einen Fehler, obwohl die Freigabe besteht.
- 404 bestehende Prüffälle zu Einwilligung, Gesundheitsabgleich, Freigabe, Athletendatei und Kontolöschung: einmal grün.

### Rot, aber kein Fund an der App

`tests/abgleich-felder.spec.ts` ist an zwei Stellen rot, zweimal gleich: `workouts[].exercises[].sets[].rirOver5` ist nicht eingeordnet, und `strength_plateau` steht noch in der erwarteten Liste. Beides kam mit der Integration. Jemand muss entscheiden, wohin das neue Feld gehört, und die Liste nachführen.

### Noch offen

Weiter rot (ein Lauf): FP5, FP10, T1, T4, T8, W4, W8, Z1, Z7, Z8, Z13. V1 und V4 wurden hier nicht erneut gemessen. Z2 und Z10 waren an diesem Stand dreimal grün, obwohl ihre Behebung erst angekündigt ist. Sie zählen deshalb weiter als offen, bis der Commit da und eigens geprüft ist.

**Nicht geprüft:** der echte Server mit seinen Zugriffsregeln, die Migrationen in einer Datenbank, iPhone und Safari.

`sync-abmelden.spec.ts`, `r11-konto-daten.spec.ts` und `abnahme-abgleich.spec.ts` (68 Fälle) liefen einmal ganz durch, alle grün. In einem früheren Lauf war ein Fall aus `abnahme-abgleich.spec.ts` rot; damals ging dem Rechner der Speicher aus. Danach war er dreimal grün.

## Wechsel der App-Fassung am Zweig `cloud/umbau-fassungswechsel` (`97a2f597`)

Prüffälle: `tests/fremdpruefung-uebernahme.spec.ts` (L), je dreimal, jedes Mal gleich. Drei echte Bauten, echter Service Worker, Chromium ohne Playwright dazwischen, angemeldet mit eigenem Bestand. Aufruf: `KYDON_ALT=<Bau von fcb5f5c8> KYDON_DIST=<Bau des Zweigs> KYDON_NAECHSTE=<derselbe Stand mit einer Bestandsversion mehr>`; ohne diese Angaben werden sie übersprungen. Die vier mitgelieferten Fälle in `tests/fassungswechsel.spec.ts` liefen einmal, alle grün.

### Neue Funde

| Fund | Schwere | Was geschieht | Ursache |
|---|---|---|---|
| L1 | mittel | Zwei Fenster, im zweiten steht eine getippte Messung. Das erste übernimmt eine Fassung, die den Bestand anhebt, und schreibt. Im zweiten erscheint der Hinweis «neuere KYDON-Version». Drückt der Mensch trotzdem «Ergebnis speichern», zeigt die App die Ergebnisseite, lädt neu, und die Messung ist **weg** | Der Bestand ist im alten Fenster schreibgesperrt (`saveData`, richtig so). Der Bildschirm wertet das nicht aus und wechselt weiter; der Wechsel lädt neu (`applyPendingUpdate`) |
| L2 | leicht | Im überholten Fenster ist eine Messung getippt, und jemand öffnet zum ersten Mal den Timer. **Mit Netz** lädt das Fenster neu, **ohne Netz** ersetzt eine Fehlerseite den Bildschirm. Die Eingabe ist beide Male weg. Es trifft auch ein **einzelnes** Fenster, wenn die Übernahme später als drei Sekunden kommt (L6) | Die alten Teilpakete sind mit der Übernahme gelöscht (`cleanupOutdatedCaches`), der Server hat sie auch nicht mehr. `RouteError` lädt neu und nimmt an, dass gerade der Bildschirm gewechselt wurde. Hier wurde er es nicht |

**Zu L1:** Das alte Fenster führt den Code der **ersten** neuen Fassung aus. Die Behebung muss deshalb schon in dieser stecken; später nachgeliefert, hilft sie beim ersten Wechsel nicht. Kleinste Lösung: Ist der Bestand gesperrt, bleibt der Bildschirm mit der Eingabe stehen und sagt, dass nicht gespeichert wurde.

**Wie oft L2 ein einzelnes Fenster trifft:** Angemeldet schob der Browser die Übernahme in den meisten Läufen auf (12 von 15 Läufen mit einem Fenster), wo gemessen um rund 30 Sekunden. Auf der leeren Startseite kam sie in 8 von 8 Läufen sofort. Die mitgelieferten Prüffälle laufen nur dort. Warum der alte Worker angemeldet länger arbeitet, ist nicht geklärt.

### Zu den drei Fragen der steuernden Sitzung

1. **Kann die Sofort-Ablösung noch einmal auslösen? Ja, aber nicht schlimmer als heute.** Fehlt der Vermerk, übernimmt die nächste Fassung sofort. Kein Fenster lädt dabei neu, die Eingabe bleibt, beide kommen beim nächsten Bildschirmwechsel nach, und danach wird wieder gewartet (L3). Es gilt dann nur L2. Im Code der App löscht nichts den Vermerk. Räumt der Browser unter Speicherdruck, nimmt er nach unserem Wissen den ganzen Speicher der Adresse; das ist nicht gemessen.
2. **Reicht `RouteError` im zweiten Fenster? Beim Bildschirmwechsel ja, sonst nein.** Das ist L2. Betroffen ist alles, was auf demselben Bildschirm nachlädt, zum Beispiel Timer, Kamerazähler und das Fenster «Wiederherstellen». Gemessen ist der Timer. Schlimmer als heute ist es nicht: Die ausgelieferte App lädt bei jeder neuen Fassung neu.
3. **Altes Fenster und neue Fassung schreiben nebeneinander:**
   - **Heutige App neben der ersten neuen:** hält. Alle alten Fenster wechselten, auch eines im Erstbesuch und eines, das im Hintergrund eingefroren war (L4, L5). Keines schrieb danach mit altem Code. Das ist wichtig, denn die heutige App kennt keine Schreibsperre.
   - **Erste neue Fassung neben der übernächsten:** Der Bestand ist geschützt, die Eingabe im alten Fenster nicht (L1).

**Zur Kenntnis, Zurückrollen (L7):** Wird nach der neuen Fassung die bisherige noch einmal ausgeliefert, zeigt sie den Einstieg, als wäre das Gerät leer. Der Bestand lag im Versuch noch unverändert da. Nach dem Code überschreibt ihn das erste Speichern (`saveData` ohne Sperre); das ist gelesen, nicht gemessen. Nach der ersten Auslieferung also nicht auf die bisherige Fassung zurückgehen, sondern nach vorn beheben.

**Nicht geprüft:** iPhone und Safari, installierte App, Firefox. Safari meldet ein fehlendes Teilpaket womöglich mit anderem Wortlaut, weil der Server dafür `index.html` liefert (`public/_redirects`); dann griffe das Neuladen in `RouteError` nicht. Am echten Gerät prüfen.

## «Eingabe gehört ihrer Person» an `bea652ef`

Prüffälle: `tests/fremdpruefung-einheit.spec.ts` (B1 bis B12), je dreimal, jedes Mal gleich, am nachgestellten Server. `tests/fremdpruefung-zuordnung.spec.ts` und `tests/sync-eingabe.spec.ts` liefen dreimal, 102 von 102 grün.

### Behoben

Z1, Z2, Z7, Z8, Z10 und Z13. Auch die eigenen Gegenbeispiele hielten:

- «Beides» in der Gegenrichtung: Wert im eigenen Bereich, das andere Fenster wechselt zu Bea (B4).
- Die Rückfrage «Athlet löschen» ist offen, während die Person verschwindet: gelöscht wird niemand anderes (B5).
- Der Vermerk über Verschwundene geht mit dem Konto (B6).
- Das Fenster ist verdeckt, während die Uhr läuft (B8).
- Gewicht im Profil und ein Versuch am Kiosk, während die Person verschwindet (B9, B10).

### Neue Funde

| Fund | Schwere | Was geschieht | Auf `aaad00fd` |
|---|---|---|---|
| B1 | mittel | Zwei Fenster: Im ersten läuft Beas Uhr, im zweiten ist Ada gewählt. Bea wird auf einem anderen Gerät gelöscht. Die laufende Einheit wird **mitten im Training beendet**, obwohl das erste Fenster Bea noch zeigt | lief weiter |
| B2 | mittel | Frisches Trainergerät, die Uhr läuft, dann kommen **zwei** Personen an. Die Einheit wird beendet | lief weiter |
| B12 | leicht | Der Bestand stammt aus einer neueren Fassung und ist hier nicht lesbar. Beim Öffnen wird die laufende Einheit beendet | lief weiter |
| B3 | leicht | Frisches Gerät, ein Messwert ist getippt, dann kommen die Personen an: Der Bildschirm beginnt neu, der Wert ist weg. Er landet bei niemand anderem | ebenso |
| B7 | leicht | Eine Plandatei wird auf dem frischen Gerät noch gelesen. Bea kommt an, der Trainer legt eine neue Person an, dann ist die Datei fertig: Der Plan geht an die neue Person statt an Bea | ebenso |

**Gemeinsame Ursache von B1, B2 und B12:** `useForgottenWorkout` hält eine Einheit für verwaist, wenn dieses Fenster ihre Person nicht kennt. Die Einheit gehört aber dem ganzen Gerät. Unbekannt heisst auch nicht gelöscht: Der leere Platzhalter ist nur mehreren gewichen, oder der Bestand liess sich nicht lesen. Kleinste Lösung: nur bei einer bekannten Löschung beenden, nicht solange ein Fenster die Person zeigt, und nie bei gesperrtem Bestand; sonst liegen lassen.

**Kann eine Einheit ohne Kopie verschwinden? Ja.** Läuft sie unter einer Minute und ist kein Satz erfasst, gibt es keine Kopie und keinen Hinweis (B1, B2 «seit Sekunden»). Läuft sie länger, liegt eine Kopie da; in B2 und B12 trägt sie keinen Namen. Gelesen, nicht gemessen: Die Kopie enthält Dauer und Sätze, aber keine Strecke eines Laufs.

**Zu B7:** `yielded` merkt sich nur, dass der Platzhalter gewichen ist, nicht wem. Eine verspätete Eingabe geht deshalb an die gerade gewählte Person.

**Prüffall von P0 rot:** `tests/sync-zuordnung.spec.ts:359` («frisches Gerät, zwei Personen») scheiterte in drei von drei Läufen, auf `aaad00fd` in zwei von zwei. Ursache ist B3: Der getippte Wert, den er erwartet, ist weg.

**K6** war ein Mangel des Prüffalls: Das Verdeckfenster liegt über dem Knopf. B11 ersetzt ihn: «Konto löschen» ist dort weder zu sehen noch mit der Tastatur zu erreichen.

### Breiter Lauf

Alle Prüfdateien des Stands einmal, in Chromium am Telefonformat, ohne B1 bis B12: **5496 grün, 23 rot, 16 übersprungen**. Kein roter Fall ist neu gegenüber `aaad00fd`, soweit dort nachgelaufen (mit * bezeichnet).

| Rot | Anzahl | Einordnung |
|---|---|---|
| FP5, FP10, T1, T4, T8, W4, W8 | 16 | bekannte offene Funde |
| K6 | 1 | Mangel des Prüffalls, siehe oben |
| `abgleich-felder` * | 2 | bekannt, Felder einordnen |
| `sync-zuordnung:359` * | 1 | B3 |
| `abnahme-a11y:964` * | 1 | der Mangel A14-5 (Rollposition) ist behoben, der Prüffall erwartet ihn noch |
| `schutz-schmerz:69` * | 1 | der Schmerzhinweis steht trotz gesetzter Einwilligung da; vermutlich setzt der Prüffall sie noch ohne Konto. Nicht geklärt |
| `umbau-maengel:240` * | 1 | findet keinen Messwert mit knappem Abstand mehr. Nicht geklärt |

Nicht vollständig: `r12Belastung` (Dauerbelastung) brach nach 15 Minuten ab, ohne roten Fall bis dahin. `a11y-axe` kam in der Zeit auf 9 von 24 Fällen, alle grün. Die Fälle für den fertigen Auslieferungsbau (`auslieferung*.spec.ts`) haben eine eigene Einstellung und liefen nicht.

**Nicht geprüft:** echter Server, Zeilenschutz, Migrationen in einer Datenbank, iPhone und Safari, installierte App.

## Zweite Runde an `a2b83a05` und `aec35a4d`

### Nachgeprüft

| Stand | Behoben | Läufe |
|---|---|---|
| `a2b83a05` | B1, B2, B3, B7, B12 | zweimal |
| `a2b83a05` | FP5, FP10, T1, T4, T8, W4, W8, N1, N10; dazu Zuordnung, Zusage, Entzug, gelöschte Person | einmal |
| `aec35a4d` | L1, L2; L3 bis L7 und `fassungswechsel.spec.ts` | zweimal, mit drei echten Bauten |

P0 hat drei unserer Prüffälle geändert (`p0`, `tor`, `loeschen`). Gelesen: Sie prüfen dasselbe, nichts ist abgeschwächt.

Zwei Fälle waren im gemeinsamen Lauf einmal rot und danach dreimal grün: `fremdpruefung-kuerzen` S3 (offline) und `sync-zuordnung:303` (Zeitüberschreitung). Drei Läufe liefen zugleich; vermutlich Last, nicht bewiesen.

### «Nach dem Aktualisieren wird gefragt» (A1): eigene Gegenbeispiele

Prüffälle: `tests/fremdpruefung-aktualisiert.spec.ts`. Gehalten haben: Zwei Geräte antworten verschieden (C1), Abbruch nach der Antwort an den ersten sechs Anfragen (C3), ein anderes Gerät löscht, während gefragt wird (C4), ein drittes Gerät erfasst ohne Netz und lädt später hoch (C5). A3 und der Personenwechsel bei offener Frage sind nicht eigens angegriffen.

**C2, mittel, dreimal gleich:** Die Uhr eines dritten Geräts geht drei Stunden nach. Es erfasst einen Befund, nachdem das alte Gerät zuletzt abgeglichen hat. Das aktualisierte Gerät zählt ihn zu den «fehlenden» Einträgen. Die Frage nennt nur Zahl und Art, und es gibt nur alles oder nichts. **«Endgültig löschen» löscht den neuen Befund mit, auf dem Server und auf dem dritten Gerät.** Geht die Uhr drei Stunden vor, geschieht es nicht. Vorschlag: je Eintrag Datum und Marke zeigen und einzeln wählen lassen, oder nur Zeiten des Servers vergleichen.

### Überholtes Fenster (`aec35a4d`)

Prüffälle: `tests/fremdpruefung-ueberholt.spec.ts`, je dreimal gleich. Sie laufen nur dort, wo es `OutdatedWindow` gibt.

- **H1 hält:** Läuft die Uhr, liegt der Hinweis über ihr, und die Einheit übersteht das Neuladen.
- **H4 hält, zur Kenntnis:** Im Profil lässt sich weitertippen, gespeichert wird nichts. Das sagt der Hinweis.
- **H2, mittel:** Liegt eine Einheit seit vier Stunden vergessen da, räumt das überholte Fenster sie weg, obwohl es nichts speichern kann. Sie ist dann ohne Sicherung verloren. Auf `a2b83a05` bleibt sie liegen (zweimal): Die Behebung von B12 deckt den Fall, sobald der Stand eingemischt ist. Danach H2 noch einmal fahren.
- **H3, leicht:** Ist «Neu bei KYDON» offen, wenn das Fenster überholt wird, tut sein Knopf nichts mehr, und «Neu laden» liegt unerreichbar dahinter. Hinaus führt nur ein Tippen neben das Fenster. Die Rückfrage zum Abgleich im Profil benutzt dieselbe Bauart (gelesen, nicht gemessen). Vorschlag: Knöpfe in einem offenen `<dialog>` freigeben, die nur schliessen, oder solche Fenster beim Überholen schliessen.

**Nicht geprüft:** Fenster ohne steuernden Worker im überholten Zustand, der volle Satz auf beiden Ständen, echter Server, Zeilenschutz, Migrationen, iPhone und Safari, installierte App.

## Nachgeprüft an `df2e758e`

Alle Dateien `tests/fremdpruefung-*` ausser `ueberholt` und den drei Bauten, dazu `sync-zuordnung` und `laufende-einheit`, je einmal: grün bis auf C2 und einmal S3.

- **Behoben:** B1, B2, B3, B7, B12, N1, N10, FP5, FP10, T1, T4, T8, W4, W8. B13 (Konto noch ohne Person: der getippte Wert bleibt) ist ebenfalls grün.
- **Einheit in mehreren Fenstern (`fb314108`, `tests/fremdpruefung-einmal.spec.ts`):** Drei Fenster, im ersten scheitert das Speichern (G1): ein anderes sichert, genau einmal. Zwei Einheiten kurz nacheinander (G2): jede genau einmal. Je viermal gemessen.
- **A3 mit Personenwechsel (C6, C7), je dreimal grün:** Steht die Frage zu Ada offen und wechselt dieses oder ein zweites Fenster zu Bea, trifft «Nein» nur Ada. Wichtig für Prüffälle: Auf dem Server gelöscht wird erst mit dem nächsten Abgleich.
- **S3 (offline) in `fremdpruefung-kuerzen` war einmal rot (Anfrage 14).** Der Prüffall öffnet das neue Fenster nach 700 ms, auch wenn das alte noch arbeitet. Er erlaubt dem neuen Fenster jetzt in genau diesem Fall einen zweiten Durchgang; verlangt wird weiter, dass danach beide Abschriften gekürzt sind. Danach 16-mal grün mit zusätzlicher Rechenlast. Dass dies die Ursache war, ist nicht bewiesen: Der rote Lauf liess sich nicht noch einmal erzeugen.

## Nachgeprüft an `e41335f4` und `e4fdc1ad`

**Behoben:** C2 (sechsmal grün), H2 und H3 (dreimal), L1 bis L7 mit drei echten Bauten (einmal, L1 zweimal). Den Prüffall S3 hat der Bearbeiter in zwei Fälle zerlegt; gelesen: strenger als unsere Fassung, darum übernommen.

**Zu C2, Entscheid des Prüfers:** Nachfragen ohne Kreuz ist richtig. Der Server kann einen neuen Eintrag mit nachgehender Uhr nicht von einem gelöschten unterscheiden; still zurückkommen darf Gelöschtes nicht. Unser Fall verlangt jetzt: gefragt werden darf nach beiden, gelöscht wird ohne Kreuz nur das alte. Ohne ein einziges Kreuz ist «Endgültig löschen» gesperrt. Schwäche: Zwei Einträge derselben Art vom selben Tag sehen in der Liste gleich aus.

**C8, mittel, sechsmal gleich (`tests/fremdpruefung-aktualisiert.spec.ts`): Ein weggenommenes Kreuz kommt von selbst zurück.** Beide Kreuze weggenommen, ein anderes Gerät ändert einen der Einträge, Abgleich: sein Kreuz steht wieder da, und «Endgültig löschen» löscht den gerade geänderten Eintrag auf dem Server. Ursache: `splitMissing` (`src/lib/supabase/healthMissing.ts`) merkt sich nur «umgestellt»; wird aus «sicher» «unsicher», dreht sich die Wahl um. Vorschlag: die Wahl selbst merken. Ein Kreuz darf von allein höchstens verschwinden.

**V7, verworfen:** Ein ohne Netz gestartetes altes Fenster schien nach der Auslieferung unbrauchbar («Failed to fetch dynamically imported module»). Das zeigt sich nur, wenn Playwright den Service Worker beobachtet. In unbeobachtetem Chrome übernimmt die neue Fassung, und alle vier Bildschirme gehen auf: je dreimal mit nicht erreichbarem Server und mit einem Fenster, das sich als offline kennt. Der Fall steht jetzt in `tests/fremdpruefung-uebernahme.spec.ts`.

**V3, unser Prüffall war untauglich:** In fünf Läufen dreimal rot, auch nach 75 Sekunden. Unbeobachtet übernimmt die weitere Fassung zwölfmal von zwölf beim ersten Bildschirmwechsel. Den Fall deckt `tests/fassungswechsel.spec.ts`; unserer ist gestrichen. V5 verlangte, dass die neue Fassung wartet; das gilt seit der Sofortübernahme nicht mehr, der Fall ist angepasst.

**Nicht geprüft:** der volle Satz auf `e4fdc1ad`, echter Server, Zeilenschutz, Migrationen, iPhone, Safari, Firefox, installierte App; der Sonderfall in `mergeHealth` nicht eigens.

## Nachgeprüft an `edd8001b`, `b264f7dd` und `9cc0f38e`

**`cloud/p0-uhrzeit` @ `edd8001b`:** C8 behoben. Dazu C1 bis C7, Z1 bis Z13, `alteAppAktualisiert`, `-nachfrage`, `-zusage`, `-gemischt` und `schutz-schmerz` grün. Eigene Gegenbeispiele, alle gehalten (`tests/fremdpruefung-aktualisiert.spec.ts`):

- C9: Hier gelöscht, anderswo inzwischen geändert: Die Löschmarke löscht die neue Fassung über keinen Weg.
- C10: Nach der zweiten Frage wiederhergestellt und dann gewöhnlich gelöscht: überall weg, keine neue Frage.
- C11: Zwei Geräte beantworten dieselbe Frage verschieden, ein drittes ändert dazwischen: Die neue Fassung bleibt, in beiden Reihenfolgen. Hat das andere Gerät wiederhergestellt, fragt das erste nicht noch einmal; das ist richtig so.
- C12: «Endgültig löschen» bricht an einer der ersten sieben Anfragen ab: Die neue Fassung geht nie verloren.
- FP4: 13-mal grün, davon fünfmal unter starker Rechenlast. Der Ausfall beim Bearbeiter («Abmelden» nicht in 20 s) liess sich nicht erzeugen, die Ursache ist offen.

**Restlücke, leicht:** Mehrere Laborwerte derselben Abnahme sehen in der Frage gleich aus. Wer die Voreinstellung ändert, muss raten und kann den falschen Wert auf allen Geräten löschen. Vorschlag: Inhalt je Zeile auf Tippen zeigen.

**Für die Echtprüfung:** «Endgültig löschen» vergleicht `updated_at` auf Gleichheit. Die echte Datenbank speichert Mikrosekunden, der nachgestellte Server Millisekunden.

**`cloud/kandidat-abgleich` @ `9cc0f38e`, voller Gerätespeicher (`tests/fremdpruefung-vollspeicher.spec.ts`):** Kontowechsel (M1, M2, M4), zweites Fenster unter anderem Konto (M3, M7) und Neustart mit Neuem von einem anderen Gerät (M8) halten, je zweimal grün.

**M5, mittel, dreimal gleich: Die Eingabe der neuen Fassung geht still verloren.** Der Speicher ist voll, das Fenster mit der neuen Fassung trägt ein. Das steht nur in der Zweitschrift; der localStorage bleibt auf der alten Fassung, das alte Fenster erfährt nichts. Seine nächste Eingabe überschreibt die Zweitschrift. Fundstelle: `writeBackup` und `onBackupNewer` (`src/lib/store/backup.ts`, `AppDataProvider.tsx`). Auf `e4fdc1ad` geht sie genauso verloren. Den Schaden richtet die alte Fassung an, darum muss die Behebung in die erste ausgelieferte. Vorschlag: Ist die vorhandene Zweitschrift aus einer neueren Fassung, nicht schreiben und das Fenster als überholt sperren. M6 (altes Fenster neu geladen) hat dieselbe Ursache, dreimal rot. M5 und M6 brauchen einen zweiten Bau (`KYDON_NAECHSTE`), sonst werden sie übersprungen.

**M9, mittel, dreimal rot: Bei ganz vollem Speicher gelingt die Anmeldung nicht.** Der Knopf stand nach acht Sekunden noch auf «Einen Moment …», ohne Grund. Auf `e4fdc1ad` ebenso (einmal gemessen). In M3 trat es in zwei von vier Läufen von selbst auf. Der Bestand bleibt erhalten, aber ohne Anmeldung kommt niemand an die App.

**R1, leicht, dreimal rot auf `b264f7dd`, einmal auf `9cc0f38e` (`tests/fremdpruefung-abweisung.spec.ts`):** Weist der Server eine alte Fassung auch beim Erneuern der Anmeldung mit 426 ab, wird der Mensch abgemeldet und liest «Deine Anmeldung ist abgelaufen» statt «Jetzt aktualisieren». Mit 503 bleibt er angemeldet. Vorschlag: unter `/auth/` nie mit 426 abweisen, oder die App reicht sie dort als 503 weiter.

**Drei echte Bauten:** auf `b264f7dd` 31 Fälle grün, auf `9cc0f38e` 23 (H1 bis H4, L1 bis L7, V, `fassungswechsel`). Nachbarn auf `9cc0f38e`: 64 grün, rot nur R1.

**Votum:** Übernahme in `cloud/integration` ja, wenn der Gesamtlauf auf genau diesem Stand grün ist; M5 vor der ersten Auslieferung beheben. Das ist keine Abnahme.

**Nicht geprüft:** Gesamtlauf auf `9cc0f38e`, echter Server, Zeilenschutz, Migrationen, iPhone, Safari und Firefox (andere Speichergrenzen), installierte App.

## Zufallsläufe und Nachladen an `505c37fa` und `ab98ebe8`

| Nr. | Befund | Stand |
|---|---|---|
| Y2, Y4, Y5, Y7 | Je eine rote Reihenfolge im Zufallslauf, `tests/fremdpruefung-zufall.spec.ts` | an Entwicklung gemeldet |
| Y8 | Bei gleichzeitigem Abgleich ist ein Training auf Gerät A spurlos weg | an Entwicklung gemeldet |
| Y9 | Antwort auf die Rückfrage durch Eintippen löscht das eigene Feld im Konto und meldet «abgeglichen»; über die Knöpfe richtig | an Entwicklung gemeldet |
| Wächter | Von zwölf eingebauten Fehlern (`tests/gegenproben/`) bemerkte der Zufallswächter sieben | an Entwicklung gemeldet |
| N1 | Hängendes Netz: das Nachladen wartet ohne Ende; schon in der Grundfassung | an Entwicklung gemeldet |
| N5 | Liegt statt eines Skripts die Startseite im Browserspeicher, startet die App nicht; schon in der Grundfassung | an Entwicklung gemeldet |

## Kontolöschung: `b22ddac0`, `94d4a6f6`, Anleitung `ccae8b3d`

Gemessen am echten lokalen Stapel (Datenbank, Anmeldedienst, Edge Runtime; Zahlungsdienst nachgestellt) und mit zwei
Geräten im Browser. Skripte: `tests/fremdpruefung-hilfen/konto/`. Eigene Liste der Abbruchstellen vor der Tabelle.

| Stand | Urteil |
|---|---|
| `b22ddac0` allein mit der heutigen App | **Ja**, und besser als heute; vorher nach Teams sehen (B2) |
| `94d4a6f6`, neue App samt Funktion | **Nein**, bis B1 behoben ist |
| Anleitung Stufe 1 | **Noch nicht lückenlos**: drei Ergänzungen (B2, B5) |

**Heute kann niemand sein Konto in der App löschen.** Der Browser weist die Anfrage ab (`x-client-info` fehlt in den
erlaubten Kopfzeilen), nichts wird gelöscht. Mit `b22ddac0` geht derselbe Ablauf durch.

| Nr. | Schwere | Befund | Nachstellen |
|---|---|---|---|
| B1 | mittel | Neue App: Daten gelöscht, Anmeldekonto nicht, Antwort verloren. Sagt der nächste Versuch `billing_cancel_failed`, zeigt sie «deshalb wurde nicht gelöscht», vergisst den Verdacht und gleicht weiter ab. Der Server ist leer, und schon beim Neuladen leert sich auch dieses Gerät (eine Sicherung bleibt liegen). Bei `delete_failed` ist der Verdacht ebenso vergessen | `tests/fremdpruefung-konto.spec.ts` L1, L2 (rot); Stapel N1 |
| B2 | mittel | `b22ddac0` löscht ein Team mit Mitgliedern ohne Hinweis; beim nächsten Abgleich ist der Teambestand auch auf den Geräten der Mitglieder weg. Heute verhindert das nur die blockierte Anfrage. Die Anleitung nennt Teams nicht | Stapel T1 |
| B3 | leicht | Zweites Gerät nach halber Löschung: Es leert seinen Bestand und meldet «Alles abgeglichen». Ändert man dort etwas, liegt wieder etwas auf dem Server, während das erste Gerät weiter «Deine Daten auf dem Server sind entfernt» zeigt | Stapel M1, K2 |
| B4 | leicht | Reihenfolge: Die neue App mit der heutigen Funktion zeigt «weiss nicht, ob gelöscht» und bietet das Räumen an, obwohl nichts geschah. Mit `b22ddac0` sagt sie dem Teaminhaber «lässt sich nicht löschen», gelöscht wird trotzdem | Stapel L6, T1 |
| B5 | leicht | Rückweg: `--no-verify-jwt` fehlt dort, obwohl es beim Einspielen steht. Ohne Docker braucht es `--use-api`. Die Anleitung sagt nicht, dass der Rückweg das Löschen wieder ganz sperrt | gelesen |
| B6 | leicht | Heutige App mit `b22ddac0`: «Es wurde nichts entfernt» ist nach halber Löschung und nach verlorener Antwort falsch (steht in der Anleitung). Hochgeladen wird dort nur auf Knopfdruck, nicht von selbst, anders als in `docs/zahlung-konto.md` | Stapel L2, L3 |

**Was hielt:** Nach voller Löschung kann kein Gerät mehr etwas hochladen, auch nicht mit noch gültiger Anmeldung
(Fremdschlüssel, 409). Zwei Fenster zugleich: achtmal sauber. Bricht der Aufrufer ab, löscht der Server zu Ende.
Zahlungsdienst gestört: nichts gelöscht, zweiter Versuch genügt. `unpaid`, `paused`, `incomplete`: `b22ddac0` lässt das
Abo stehen, `94d4a6f6` beendet es. Teamsperre: vom Server durchgesetzt (409 bei direktem Aufruf), vor jeder Änderung.
Kulanz: ausgeschaltet ohne Wirkung; die Meldung zur gescheiterten Zahlung erscheint davon unabhängig, sobald Bezahlen
an ist. 55 vorhandene Prüffälle dazu an `94d4a6f6` grün.

**Fehlt in der Tabelle:** B1, zweites Gerät leert sich (B3), Team, vorübergehend gestörter Anmeldedienst
(401, «Sitzung abgelaufen»), Mischstände von App und Funktion.

**Nicht geprüft:** gehostetes Projekt und dessen vorgeschaltete Schnittstelle, echter Zahlungsdienst (auch nicht, wie
er auf ein schon beendetes Abo antwortet), die Einspielbefehle selbst (nur gegen die Hilfe der CLI), welche Fassung
heute wirklich eingespielt ist, Safari, Beitritt zum Team genau während der Löschung.

## Nachladen an `ce0cedd7`: Ja

Baue nur mit Platzhalter statt Serveradresse, Browser vom Netz getrennt. Prüffälle: `tests/fremdpruefung-nachladen.spec.ts`,
`tests/fremdpruefung-vorrat.spec.ts` (Aufruf steht jeweils im Kopf).

- **N1 bis N7** und die Nachbarn: 29 von 29 grün, dazu 97 grün, 1 übersprungen. N1 und N5 sind behoben.
- **`abnahme-ladezeit.spec.ts:164`, in Actions zweimal rot:** Ursache ist `vorab.js` mit `modulepreload`. Ältere
  Chrome-Fassungen (Actions 151, hier 159) merken sich den gescheiterten Abruf bis zum Neuladen. Nachgebildet (S1):
  `umbau/pruefung-1330` und Grundlage `169c0b96` je zweimal rot mit demselben Bild, `ce0cedd7` grün. Der Fall selbst
  120 von 120 grün, die Hälfte unter Last. In Chrome 151 selbst nicht gelaufen.
- **Weiter grün:** Datei reisst ab, stockt oder tröpfelt (A1), Hintergrundbaustein hängt (A2), Offline-Start (O1, O2),
  Auslieferung bei offenem Fenster (F1), Fassungswechsel mit zwei Fenstern (V1), ein Bildschirm fehlt beim Holen (V2;
  mit der Grundlage rot).

### Fund V3: leere App, auch in der ausgelieferten Fassung

**Mittel: selten, aber dann geht nichts mehr.** Fehlt das Startpaket auf dem Server, während der Service Worker die neue
Fassung holt (etwa bei zwei Auslieferungen kurz nacheinander), liegt danach die Startseite an seiner Stelle im Vorrat.
Die App bleibt leer, auch nach dreimaligem Neuladen und obwohl die Datei wieder da ist. Rot an `origin/main` (sofort,
auch im offenen Fenster) und an `ce0cedd7` (nach der Übernahme). Ursache: `/* /index.html 200` in `public/_redirects`
und `netlify.toml`; Workbox prüft den Inhalt nicht. Gegenprobe `KYDON_404=1`: Mit echtem 404 sind beide grün, die alte
Fassung läuft weiter. Nicht geprüft: Verhalten des echten Anbieters, ob die nächste Auslieferung das Gerät heilt.

Leicht, schon in der Grundlage: Angemeldet kommt eine neue Fassung erst nach rund 30 s Ruhe und beim übernächsten
Bildschirm; wer alle 6 s weitertippt, bekam sie in 200 s nicht (zweimal). `fassungswechsel.spec.ts` prüft nur abgemeldet.

## Kontolöschung an `71b79bab`: noch nicht

| Nr. | Schwere | Befund | Nachstellen |
|---|---|---|---|
| B1 | mittel, teilweise behoben | Der direkte Weg ist behoben. Offen: Nach unklarem Ausgang rät die Meldung zur neuen Anmeldung; danach sagt ein Nein wegen des Abos wieder «wurde nicht gelöscht», obwohl der Server leer ist. `signIn` löscht über `accountExists` den Vermerk (`auth.ts:174`) | L3, Stapel P6 |
| B3 | behoben | Das zweite Gerät behält seinen Bestand, lädt nichts hoch und sagt, was ist | B3, Stapel P1 |
| B3b | mittel, neu | `data_deleted` fällt nie. Wer das Konto bewusst weiter nutzt, bekommt auf jedem neuen Gerät und nach jeder neuen Anmeldung den Abgleich ausgeschaltet; der neue Stand kommt dort nicht an | B3b, Stapel P2, P7 |
| B7 | leicht | Nach halber Löschung «Abgleich wieder einschalten»: ohne Warnung leert sich das Gerät, der Bestand liegt nur noch als Sicherung da | Stapel P3, P5 |

Der umgeschriebene Fall in `geraet-raeumen.spec.ts` ist zu Recht geändert: Der alte verlangte genau B1. Verloren ging
die Zeile «unklar, dann 401: das Angebot bleibt». 53 vorhandene Fälle grün. Nur gelesen: Scheitert das Schreiben oder
Lesen von `data_deleted`, gleicht das zweite Gerät ab wie früher. Anleitung Stufe 1 (`5da234dd`): Ja.

## Kontolöschung an `cef1adaa`: Ja für den Zweig, B3b bleibt bewusst offen

Am echten lokalen Stapel mit zwei Geräten im Browser, dazu 57 Fälle grün, rot nur B3b (Entscheidung: `data_deleted` fällt
erst mit Migration B, nur auf dem Server).

- **B1/L3 behoben:** Halb gelöscht, Antwort verloren, neu angemeldet, Abo gestört: Die App sagt, dass die Daten auf dem
  Server entfernt wurden, und nennt auch das Abo.
- **B7 behoben:** Vor dem Wiedereinschalten kommt eine Warnung; danach wird hochgeladen, das Gerät behält alles.
- **B3b gemildert:** Ein neues Gerät sagt, was zu tun ist; nach dem Einschalten kommt der Stand an.
- **Eigenes Gegenbeispiel:** Die Löschanfrage kam nie an, ein zweites Gerät löscht inzwischen eine Messung und eine
  Einheit und ändert die Notiz. Beim Einschalten kommt nichts still zurück; die App stellt drei Fragen.
- **Reste, leicht:** Nach unklarem Ausgang muss man zweimal einschalten (beim ersten Mal geht der Abgleich trotz «Einschalten
  und hochladen» gleich wieder aus). Der Hinweis nach unklarem Ausgang sagt weiter «Der Abgleich ist ausgeschaltet», auch
  wenn er wieder läuft.
- **Nur gelesen:** Team gründen oder beitreten schaltet den Abgleich ohne diese Warnung ein (`TeamPanel.tsx:69`); nach halber
  Löschung dürfte sich das Gerät dabei leeren, mit Sicherung.

## Löschschutz in der App an `bd1799c1` (enthält `cef1adaa` und `02971b1f`): noch nicht

Migration B nur nachgestellt, sie liegt noch nicht vor. Prüffälle: `tests/fremdpruefung-loeschschutz.spec.ts`.

- **D1, mittel, neu:** `delete-account` entfernt jetzt zwischen Datenlöschung und Vermerk `data_deleted` alle Dateien (je
  Athlet bis zu zwei Anfragen nacheinander). Bricht es dort ab, sind die Daten weg, der Vermerk fehlt, und die App sagt «deine
  Daten auf dem Server sind noch da». «Konto weiter nutzen» startet den Abgleich gegen den leeren Stand: Das Gerät leert sich.
  Am echten lokalen Stapel (nur die zwei Funktionen von Migration B nachgestellt) 2 von 2, Kontrolle mit vorhandenen
  Daten 2 von 2 unversehrt; eine Sicherung bleibt auf dem Gerät. Naheliegend: Vermerk unmittelbar nach dem Löschen der Daten setzen, und nach
  «Konto weiter nutzen» immer den gemeinsamen Stand vergessen, wie beim Wiedereinschalten.
- **D2, leicht:** Nach «Konto weiter nutzen» steht im Profil weiter «Bitte lösche noch einmal».
- **Prüffall wackelt:** «Erneut löschen braucht zwei Tipps» (7 von 10 rot): Er liest während des Seitenwechsels.
- **Gelesen:** Die entfernten Berichte sind genau die der Athleten, die auch die Datenbank löscht.

Nicht geprüft: Kasse (`02971b1f`), echte Migration B, Entfernen der Dateien am echten Speicher.

## Stufe 1 (`b22ddac0`) nach D1: Ja bleibt

`b22ddac0` rührt keine Dateien an, und die heutige App entfernt nichts, nur weil es auf dem Server fehlt. Echter lokaler
Stapel, Datenbank und App aus `origin/main`: Abbruch nach dem Löschen der Daten, zwei Geräte, keines leert sich; das zweite
Löschen räumt vollständig. Gerätestand danach in die neue App (`20892101`) übernommen: bleibt voll. Bekannte Schwäche der
heutigen App: Sie sagt dann «Es wurde nichts entfernt», und der nächste Abgleich lädt die Daten wieder hoch.

## Zusammenbau `20892101` (Abgleich `f3713e50` in die Integration `e79ff7ad`)

Beim Mischen ging nichts verloren: `lib/supabase` ist bis auf zwei neue Helfer in `syncState.ts` der Stand des Abgleichs, `auth.ts` und
`healthSync.ts` hat nur er geändert. Jede fehlende Zeile beider Seiten hat eine Entsprechung, alle Texte in 8 Sprachen sind
da, die Zahl der Prüffälle geht auf (5796). Typprüfung sauber. Lauf: 71 grün, 11 übersprungen, 3 rot (vorher grün):

- **U1, mittel, besteht schon im Abgleich (`f3713e50`):** Gibt der Abgleich der eigenen Person eine neue Kennung
  (`separate`: früher gelöschter Athlet gleicher Kennung, oder Team), gilt sie im Fenster als gelöscht («nicht mehr in deinem
  Bestand»), auch nach Neuladen. Eine Messung geht bis «Weiter» in eine Sicherung statt zur Person. Fall
  `tests/fremdpruefung-umbenennung.spec.ts`, 2 von 2, Kontrolle grün. Dadurch rot: `beschwerdenLoeschen:56`,
  `abnahme-p1p2:50`. Naheliegend: `departed` die Umbenennung mitgeben, wie es `followRenamedAthletes` schon erkennt.
- **`beschwerdenKonto:81`:** Der Fall legt einen Bestand ohne Konto an; ihn übernimmt jetzt das zweite Konto, danach ist er
  für das erste fremd. Vermutlich ist der Aufbau veraltet; der Bauende soll es bestätigen.

Nicht gelaufen: übrige Fälle, echter Stapel. Nur gelesen: Ist die Einheit schon erledigt und nimmt der Bestand danach das
Training nicht an, bleibt sie liegen und hängt die Beschwerden beim nächsten Versuch ein zweites Mal an (`saveForgotten.ts`).

## Fassungswechsel und leere App (`cloud/b-nachladen-klein` `b27c19ad`): noch nicht

Echter Chromium mit eigenem Server, Platzhalter-Baue; «alt» ist auch ein Bau aus `main` `fcb5f5c8`. Nicht geprüft: iPhone,
Firefox, installierte App, der echte Auslieferungsdienst.

**V5/V8, mittel, neu durch das 404:** `_headers` gibt allem unter `/assets/` ein Jahr (`immutable`). Gilt das auch für das 404,
merkt sich der Browser «gibt es nicht». `sw-vorrat.js` und `bausteine.ts` (`frisch`) holen nur bei HTML am Zwischenspeicher
vorbei, nicht bei 404.

- V5: Fehlt beim Holen eine Datei und ist danach wieder da, kommt die neue Fassung nicht an (4 Versuche mit Neuladen). Die alte
  läuft weiter, nichts geht verloren. Trägt die Datei auch in der nächsten Fassung denselben Namen, bliebe auch die aus (gelesen).
- V8: Ohne Service Worker (erster Besuch) bleibt ein Bildschirm bei der Fehleransicht, «Neu laden» hilft nicht (2 von 2). Mit der
  Startseite statt 404 half es.
- Gegenprobe ohne die Haltbarkeit: beide grün.
- Offen ist, ob der Dienst die Frist auf ein 404 legt. Der Prüfserver des Projekts tut es; ein [Forumsbeitrag](https://answers.netlify.com/t/set-headers-depending-on-http-status/4518)
  sagt es für `/assets/`, die amtliche Beschreibung schweigt. Unabhängig davon behebbar: bei jeder schlechten Antwort einmal
  mit `cache: 'reload'` holen.

**Fragen:**

- *Leer oder Messungen weg?* Nicht gesehen. Umstieg aus `fcb5f5c8` mit Netzausfall an fünf Zeitpunkten (V7): App da, Bestand und Probewert
  erhalten. Kein geänderter Weg löscht Gerätedaten.
- *Heilt ein leeres Gerät?* Ja (V4): aus `fcb5f5c8` nach zweimaligem Neuladen von Hand mit Netz.
- *Neuladen ohne Netz beim Wechsel (V6):* nachgestellt, 12 Wechsel. In 2 war die Seite höchstens etwa eine Sekunde leer und kam von selbst
  wieder. Gegenprobe mit der alten `theme-init.js`: 2 von 9 blieben leer, bis man noch einmal lud.
- *Endlosschleife?* Keine gefunden: ein eigenes Neuladen je Minute, danach nur bei einer Übernahme durch einen neuen Service Worker.
- *Geänderte Prüffälle:* V2 und `nachladen-vorrat` begründet. `auslieferung.spec.ts` verdeckt V5/V8: Die Zeile zur Haltbarkeit fiel
  weg statt umgestellt zu werden.
- *404 bei Adressen, die keine Dateien sind?* Ja, bei allem unter `/assets/`; die App hat dort keinen Bildschirm, andere Adressen
  liefern weiter die Startseite. Vorhandene Dateien gehen vor.
- *Speicherreserve:* gelesen, kein Fund. 46 Fälle der betroffenen Dateien grün, 1 übersprungen.

## Stufe 1 (`b22ddac0`): Abgleich läuft während der Löschung

Echter lokaler Stapel, Datenbank und App aus `origin/main` (`fcb5f5c8`). Kam die Löschung durch, blieb auf dem Server keine Zeile
des Kontos zurück und keine entstand neu. Ja bleibt.

| Fall | Antwort auf das Schreiben | Danach |
|---|---|---|
| App, erster Upload kommt nach der Löschung an (3 Läufe) | 409, `23503` | 0 Zeilen |
| App, Änderung kommt danach an (3 Läufe) | 200, `[]` | 0 Zeilen |
| App, zweites Fenster desselben Geräts (3 Läufe) | 409, `23503` | 0 Zeilen |
| Schreiben hängt in der Datenbank, Löschung läuft durch | 409 | 0 Zeilen |
| Schreiben fertig, noch nicht festgeschrieben | 201, Löschung wartet | 0 Zeilen |
| Zwischen Datenlöschung und Anmeldekonto (Schritte einzeln nachgespielt) | 201 | fällt mit dem Anmeldekonto |
| 6 Schreiber ohne Pause, 8 Konten | 3820-mal 201, 4319-mal 409 | 0 Zeilen |

Durchsucht: alle Tabellen in `public`, `auth`, `storage` nach der Kontokennung, ohne das Protokoll des Anmeldedienstes. Grund ist
`owner_id … references auth.users on delete cascade`. Ob die Produktion diese Schlüssel hat, ist nicht geprüft; der Betreiber kann es
lesend abfragen (`pg_constraint`).

Grenzen: Bricht die Löschung vor dem Anmeldekonto ab, bleiben späte Zeilen bis zum zweiten Versuch. Ein zweites offenes Fenster der
heutigen App schreibt den Bestand beim nächsten Tippen wieder auf das Gerät (2 von 2), nicht auf den Server.
`auth.audit_log_entries` behält 3 Einträge mit Kontokennung und Benutzername. Nicht geprüft: Team, Gesundheitsangaben unter Last,
`track`, Dateiablage.

## Notiz für den Betreiber: Anfragen an die Produktion am 23.12.2026

Ein Fehler dieser Prüfung. Zwei alte Baue mit der echten Serveradresse liefen in einem eigenen Browsergerüst ohne
Netzsperre.

- **Wann:** 23.12.2026, 13:59 bis etwa 14:05 UTC, vier Läufe.
- **Was:** nur lesend, `GET /auth/v1/user` (Abfrage der eigenen Anmeldung) mit dem ungültigen Token «stub».
- **Wie viele:** geschätzt rund 16, nicht gezählt.
- **Was nicht bekannt ist:** ob alle ankamen (Netzzugang bestand, also wahrscheinlich ja) und was der Server antwortete.
  Ob ältere Läufe mit solchen Bauen eine Anfrage durchliessen, ist nicht im Einzelnen nachgesehen; sie liefen mit den
  Abfangregeln der Prüfgerüste.
- **Nicht dabei:** echte Konten, echte Daten, Schreibzugriffe.
- **Seither:** alle Baue mit echter Adresse gelöscht, Netzsperre im eigenen Gerüst, Baue nur über `scripts/cloud/bau.sh`.

## Löschschutz in der App an `90ed4b3d`: Nein

Echter lokaler Stapel (Datenbank, Anmeldung, `delete-account` aus `90ed4b3d`), zwei Geräte in Chromium, Migration B aus dem Entwurf
`docs/sync/entwurf-migration.sql` (`3e475c45`), Gegenlauf ohne sie. Im Zeitplan stand keine Aufgabe mit fremder Adresse. Das Gerüst
reicht die Anfragen der App an den Stapel weiter. Fälle: `tests/fremdpruefung-loeschen-echt.spec.ts`, Aufruf im Kopf.

| Nr. | Schwere | Befund | Nachstellen |
|---|---|---|---|
| L1 | hoch | **Ein Abgleich, der schon läuft, leert das Gerät.** `heedServerDeletion` fragt den Zeitpunkt nur einmal, vor dem Lauf. Werden die Daten danach gelöscht und bleibt das Anmeldekonto bestehen, liest der Lauf den leeren Stand und entfernt alles, ohne Hinweis. In `localStorage` und IndexedDB fand sich keine Kopie der Messung. Mit B 6 von 6, ohne B 1 von 1; Kontrolle ohne Löschung unversehrt. **Ohne künstlichen Halt**, nur 300 ms je Anfrage: 5 von 5 Läufen, wenn die Löschung 2,8 bis 3,4 s nach dem Öffnen kommt, sonst 0 von 6 | E1, E1k, E8 |
| L1b | hoch | **Dasselbe mit nur einem Gerät:** Hängt sein Abgleich über 10 s, löscht `deleteAccount` ohne Sperre. Der hängende Lauf leert danach das einzige Gerät, obwohl der Abgleich da schon aus ist. Mit B 2 von 2, ohne B 1 von 1 | E7 |
| L2 | leicht | Halb gelöscht, dann im Profil von Hand abgeglichen: Der Hinweis wechselt von «sind gelöscht» zu «soweit feststellbar noch da». Der Lauf merkt sich den Zeitpunkt, obwohl das Konto gesperrt ist; danach gilt er nicht mehr als neu | E4 |
| L3 | leicht | Nach «Konto weiter nutzen» steht «Bitte lösche noch einmal» im noch offenen Löschdialog, bis zum Neuladen | E3 |

**Naheliegend für L1/L1b:** den Zeitpunkt in jedem Durchgang noch einmal lesen, NACH den Zeilen und VOR dem Vergleichen, wie es der Lauf
beim Team mit `my_pool_owner` schon tut. Der Zeitpunkt entsteht in derselben Transaktion wie das Löschen: Wer den leeren Stand
gelesen hat, sieht danach auch ihn. Ohne B gibt es diese Gewissheit nicht. Nicht erprobt.

**Hält:**

- D1 behoben, sobald B da ist (Abbruch gleich nach dem Löschen der Daten: Gerät voll, nach «weiter nutzen» alles wieder oben). **Ohne B
  bleibt ein Rest:** Bricht es vor dem Vermerk ab, leert sich Gerät 2 weiter (1 von 1). Das Fenster ist jetzt nur noch kurz.
- D2 nach dem Neuladen behoben; im offenen Dialog bleibt L3.
- Gerät 2 offline bei halber Löschung, Gerät 1 nutzt weiter: beide voll, Server vollständig. Offline bei vollständiger Löschung: Gerät
  voll, Server leer. Vollständige Löschung mitten im Abgleich: ebenso.
- Einwilligungen von vorher gelten danach nicht mehr, auf dem Gerät (beide) und auf dem Server (`sensitive_consents`).

Vorhandene Fälle der betroffenen Dateien: grün, soweit gelaufen; zwei Läufe endeten an der Zeitgrenze, ihre Reste liefen nach.

**Nicht geprüft:** Team, Gesundheitsangaben, Dateiablage mit echten Dateien, Safari und Firefox, der gehostete Dienst, `ai_consents` auf dem Server
(bleibt nach dem Entwurf stehen), weitere Ablagen des Browsers nach L1.

## Zweitschrift je Fassung an `b672f1e1`: Nein

Fälle: `tests/fremdpruefung-zweitschrift.spec.ts`.

| Nr. | Schwere | Befund | Nachstellen |
|---|---|---|---|
| Z2 | mittel, still, **neu** | Nach dem Aktualisieren bleibt die Zweitschrift unter dem alten Schlüssel `current` liegen und wird nie nachgeführt. Löscht jemand danach eine Person, stehen Name und Angaben dort weiter, ohne dass es jemand erfährt. Auf `e850eea8` war sie überschrieben. Dasselbe gilt für jede spätere Fassung, weil jede ihren eigenen Schlüssel hat (gelesen). Widerruf, Kontolöschung und Gerät leeren räumen alle Schlüssel | Z2, Gegenlauf auf `e850eea8` grün |
| Z3a | mittel, **still** | Im neueren Reiter gelöscht, danach im älteren noch bearbeitet: Die spätere Eingabe ist weg, ohne Sicherung. Umgekehrt (dort gelöscht, hier später geändert) bleibt sie. Der Kommentar in `joinOlder` nennt es als Absicht («was hier gelöscht ist, bleibt es»), aber kein Prüffall und keine Grenze im Zweig sagt, dass dabei eine Eingabe verloren geht | Z3a |
| Z1 | leicht | Auf einem anderen Gerät gelöscht, dessen Uhr vor dem Anlegen des Eintrags steht: Beim Zusammenführen kommt eine Messung zurück, und zwar auf allen Geräten. Mit richtiger Uhr nicht, bei Einheiten auch mit falscher nicht | Z1 «geht nach», mit einer Uhr von 2020 |

**Hält:** Ohne Z3a 20 000 Zufallsabfolgen mit neuem und altem Reiter ohne Fund (Tage, Einheiten, Löschungen), geprüft an der reinen Regel. Dass
eine Löschung ohne Marke zurückkommt, steht im Zweig als bekannte Grenze. Prüffälle des Zweigs: 138 grün, 0 rot; die drei dort übersprungenen (ausgelieferte Fassung, nächste Bestandsfassung) nachgeholt, alle grün.

## Nachladen an `60ebbc06`: V5 und V8 behoben, Nein wegen V9

33 von 33 Fällen grün (V1 bis V8, `auslieferung`, `nachladen-vorrat`, `abnahme-ladezeit`). Unsere Fälle sind dort unverändert übernommen.

**V9, mittel:** Fehlte beim ersten Besuch das **Startpaket** selbst (`/assets/index-….js`, 404 ein Jahr haltbar), bleibt die Seite danach weiss,
auch wenn die Datei längst wieder da ist: zweimal neu geladen und einmal neu geöffnet, dreimal nichts. Das Startpaket holt der Browser, nicht
`bausteine.ts`; ein Service Worker ist beim ersten Besuch noch nicht da. Beim Stil des Startpakets hilft erst das zweite Neuladen. Ohne die Haltbarkeit
(`KYDON_FREI=1`) startet beides sofort. Verloren geht nichts, aber der Nutzer hat keine Ansicht und keinen Hinweis, bis eine neue Fassung mit anderem Dateinamen
kommt. Offen wie bei V5/V8: ob der Auslieferungsdienst die Frist auf ein 404 legt. Nachstellen: `fremdpruefung-nachladen404.spec.ts`, V9.

## Kasse an `97fee6d5`: K6 behoben, von uns kein offener Mangel mehr

Echter lokaler Stapel, `stripe-webhook` aus `97fee6d5` (sonst gleich mit `17b52735`), Anbieter nachgestellt. Geht die Zeile an ein Abo eines
anderen Kunden über, zieht `stripe_customer_id` mit, und `billing-portal` öffnet diesen Kunden (beides gemessen). Alle Fälle aus
`scripts/fremdpruefung/kasse-echt.mjs` erfüllt, 56 Prüffälle des Zweigs grün. **Nicht geprüft:** der echte Zahlungsanbieter, auch nicht dessen
Testmodus. Dafür ist das keine Abnahme.

## Tagesregel (Entwurf) an `34e9f059`: TR1 behoben, Restfall 71/72 (`e0bb0b35`) behoben

**TR1** (`c3f38cfc`): behoben, am echten lokalen Stapel mit der heutigen App gemessen, dieselbe Migration zweimal eingespielt. Nach dem Widerruf
stehen Schlaf und Stress weder im Klartext noch in `felder` (TR1), auch nicht, wenn dort zwei Schlafwerte nebeneinander (TR5) oder nur noch in den
Listen (TR6) standen. Was danach jemand anderes einträgt, bleibt, wenn der Inhaber das Gewicht ändert (TR4; den fremden Eintrag haben
wir direkt in die Datenbank geschrieben, nicht aus einem Trainerkonto). TR2 und TR3 weiter grün, 34 von 34 Fällen des Zweigs grün.
**Kein bekannter Mangel der Migration mehr. Vor dem Einspielen bleibt offen:** der Einbau in den Abgleich (eine App mit Listen räumt
sie selbst, der Auslöser lässt ihre Zeilen durch), ein echter Teambestand mit Widerruf, die ausgelieferte Fassung am Stapel.

**`e0bb0b35`:** behoben. Derselbe Tag neu auf zwei Geräten, alle Abfolgen bis drei Handlungen: 4491, keine rot (Gewicht und Gewicht 1624,
vorher 4 rot). Am gemeinsamen Tag sind weiter 91 von 903 rot, **still**, alle mit «setzt zurück»; das nennt `RESTE-STUFE1.md`. S1a ist auch hier offen.

**Zufallslauf** (400 frische Startwerte ab 9400000, `sync-zufall`): 3 rot, dieselben drei auch auf `e850eea8`, also durch `e0bb0b35` weder neu noch behoben.

- 9400115 (Gewicht) und 9400290 (Schlaf): Ein Tagebuchtag verschwindet, und der Wert steht nirgends mehr im Konto. **Verlust**; das Bild passt zu Zeile 3 der Resteliste («ein ganzer Tag fehlt»), den Ablauf haben wir nicht einzeln verfolgt.
- 9400239 (`remindersEnabled`): kein Verlust. Gerät 2 antwortete nur auf «Person gelöscht» mit «behalten» und hatte die Angabe nie geändert; das Prüfbuch `getippt.ts` wertet das zu streng als eigene Aussage.

Kernfälle ohne Browser: 707 wie erwartet. Darin zehn mit `test.fail` markierte, die bekannte Reste belegen (Zeilen 3 bis 7); sie zeigen den Fehler weiterhin.

## Tagesregel (Entwurf) an `72afc76f`, überholt: Regeln tragen, Migration `20261223100000` so nicht einspielen

Echter lokaler Stapel, Migration eingespielt, die heutige App ohne Listen aus demselben Stand. So stünde es zwischen Migration und
neuer App. Fälle: `tests/fremdpruefung-tagesregel-echt.spec.ts`, Gegenlauf mit `OHNE_AUSLOESER=1`.

| Nr. | Schwere | Befund | Nachstellen |
|---|---|---|---|
| TR1 | hoch | **Der Widerruf räumt das Konto nicht mehr.** Nach einem Widerruf schreibt die heutige App ihre Tage ohne Schlaf und Stress. Der Auslöser setzt beides aus der vorigen Fassung wieder ein, im Klartext und in `felder`. Danach vermerkt die App das Räumen als erledigt (`cleared_withdrawal`): Kein Gerät versucht es noch einmal, und niemand erfährt davon. Ohne den Auslöser ist die Zeile geräumt | TR1 |

Der Schutz im Auslöser soll verhindern, dass eine alte App nach dem Widerruf Angaben **zurückbringt**. Er unterscheidet das nicht vom Räumen. Im
eigenen Bestand müssten gesundheitsnahe Angaben beim Schreiben nach einem Widerruf fallen; was für Einträge anderer im Teambestand gilt, ist eine
eigene Entscheidung. Der Prüffall des Zweigs («widerrufen: die
alte App bringt … nichts zurück») beginnt mit einer Zeile ohne solche Angaben; das Räumen einer gefüllten prüft er nicht. Das Gegenstück
`dayTrigger` hat dieselbe Regel, darum stimmt der Vergleich mit Postgres überein.

**Hält:** zwei Geräte mit demselben Tag, eine schon doppelt gesendete Zeile, danach schreibt niemand weiter (TR2, TR3). Die reinen Regeln in
eigenem Buch mit vier Feldern zugleich, 20 000 Läufe (`tests/fremdpruefung-tagesregel.spec.ts`); ohne `over` schlägt es an. Die Prüffälle des
Zweigs sind grün. **S1a ist weiter offen** (`fremdpruefung-person-frage`, 1 rot).

**Nicht geprüft:** der Einbau in den Abgleich (gibt es noch nicht), Teambestand mit Widerruf, ausgelieferte ältere Fassungen am Stapel. Die Suche zum
Restfall 71/72 (`e0bb0b35`) läuft noch.

## Löschschutz an `a1a482ff`: Nein

Echter lokaler Stapel (Datenbank, Anmeldung, `delete-account` aus `a1a482ff`), Migration B aus dem Entwurf (`990d8d98`), zwei Geräte in
Chromium. Keine Aufgabe im Zeitplan rief eine fremde Adresse auf. Fälle: `tests/fremdpruefung-loeschen-echt.spec.ts`.

| Nr. | Schwere | Befund | Nachstellen |
|---|---|---|---|
| L1c | hoch | **L1 ist nur zum Teil behoben, Gerät 2 leert sich weiter still.** Der Lauf fragt zuerst `heedServerDeletion`, merkt sich den Stand der Löschungen aber erst in `round()`. Dazwischen liegen mehrere Anfragen (Anmeldung, Einwilligung, Bestand). Wird in dieser Zeit halb gelöscht, kennt der Lauf schon den neuen Zeitpunkt als Ausgangsstand, und der zweite Blick sieht keinen Unterschied. **Ohne künstlichen Halt**, 300 ms je Anfrage: Löschung 2,7 bis 3,9 s nach dem Öffnen leert das Gerät in 9 von 10 Läufen, bei 1,2 bis 2,4 s in 0 von 10. Kein Hinweis; in `localStorage` und IndexedDB fand sich keine Kopie der Messung | E8, E11 |

**Naheliegend, nicht erprobt:** den Ausgangsstand aus derselben Antwort nehmen, auf die sich `heedServerDeletion` stützt, und an den Lauf weitergeben.

**Behoben:** L1 an der alten Stelle (E1, 3 von 3), L1b (E7), L2 (E4), L3 (E3), D1 und D2.
**Hält ausserdem am Stapel:** vollständige Löschung im selben Zeitfenster (E11), Gerät 2 offline, Teaminhaber mit Mitglied (nichts gelöscht,
nichts gesperrt, klare Meldung), zwei Fenster zugleich, verlorene Antwort samt zweitem Versuch, Einwilligungen von vorher.

Vorhandene Fälle gegen die Nachbildung: 68 grün, 1 rot. Rot ist B3b und betrifft nur den Betrieb **ohne** Migration B: Nach halber Löschung
und bewusstem Weiternutzen schaltet jedes neue Gerät den Abgleich aus, weil der Vermerk am Konto nie fällt.

**Nicht geprüft:** L1c ohne Migration B, die Laufmarke (T9) über die vorhandenen Fälle hinaus, Dateiablage mit echten Dateien, Safari und Firefox,
 der gehostete Dienst.

## Gesundheitseinträge an `8defd0a9`: Nein

| Nr. | Schwere | Befund | Nachstellen |
|---|---|---|---|
| H1 | hoch | **Nach einem abgebrochenen Lauf geht eine Änderung still verloren.** Ein Gerät schickt einen Eintrag zum ersten Mal, die Antwort kommt nicht an. Danach wird er dort geändert und auf dem anderen Gerät gelöscht: Der geänderte Wert ist überall weg, ohne Sicherung. Das Dokument nennt die Lücke «ohne gemeinsamen Stand» und führt sie auf neue Phrase oder geräumten Merkstand zurück; eine verlorene Antwort genügt | `tests/fremdpruefung-gesundheit-zugleich.spec.ts`, H1 lost |
| H1b | hoch | Verwandt: Das Gerät hat nach einem Abbruch schon geholt, löscht dann, und eine fremde Änderung, die es nie zeigte, verschwindet aus dem Konto. Gesehen in einem Zufallslauf, als kurzer Fall nicht nachgestellt | `gesundheit-zufall`, Startwert 700019; H1: 700016 |
| H2 | leicht | Tragen zwei Fassungen dieselbe Millisekunde, hält `knewRow` die fremde für die eigene: Fassung verloren oder Geräte bleiben uneins | `KYDON_GLEICH=1` |
| H3 | leicht | Die Sicherung nennt nur den Tag, nicht den Wert. Zum Vergleichen muss man eine Datei speichern | gelesen |

2 von 250 frischen Startwerten («alle Geräte ändern») sind rot.

**Hält:** alle 3256 Abfolgen aus vier Schritten zweier Geräte, wenn beide vorher abgeglichen waren. Der Widerruf auf dem anderen Gerät räumt die Sicherung, auch bei
sofortiger neuer Einwilligung. Ein anderes Konto am selben Gerät sieht die Sicherung nicht und schickt nichts davon. Frühere Fremdprüfungs-
und Projektfälle grün, vier davon erst im Browser mit eigenem Bau. Auf `e850eea8` verliert schon «beide ändern» einen Wert: Der
Stand ist also eine klare Verbesserung.

**Nicht geprüft:** echter Stapel, gelöschte Person mit liegender Sicherung, Import der Datei neben dem vorhandenen Eintrag.

## U1 nachgeprüft an `e850eea8` (Behebung `9f021e4f`): Ja, mit einem Rest

Die ursprüngliche Nachstellung und die 34 Fälle aus `neue-kennung`, `fremdpruefung-umbenennung` und `sync-eingabe` sind grün. Eigene Gegenbeispiele: `tests/fremdpruefung-kennung.spec.ts`, 6 Fälle, 3 grün.
Kein eingegebener Wert ging verloren oder geriet zu jemand anderem.

| Nr. | Schwere | Befund | Nachstellen |
|---|---|---|---|
| U1a | mittel | **Testtag anlegen:** Kommt die neue Kennung, während das Formular offen ist, steht Ada dort als abgewählt, wird beim Speichern aber trotzdem aufgenommen. Hakt der Trainer sie wieder an, steht sie doppelt im Testtag («Teilnehmer: 3» statt 2), auch nach dem Neuladen. `TestDayScreen` hält die alten Kennungen in `picked`; `withIds` übersetzt erst beim Speichern und entfernt keine Doppelten | G1, G1b |
| U1b | leicht | Athletenvergleich: Ada fällt aus der Auswahl, es geht nichts verloren | G5 |

**Hält:** halb eingegebene Einheit im Tagebuch, gleichzeitig geänderter Name aus einem zweiten Fenster, geöffneter Testtag.
**Nicht geprüft:** Entwürfe der Trainernachrichten (`CoachToday`), Gesundheitseinträge und Freigaben während des Wechsels, Teambestand
im Browser, echter Stapel.

## Kasse an `02971b1f`: Nein

Echter lokaler Stapel (Datenbank, Anmeldung, Funktionen aus `02971b1f`) mit nachgestelltem Zahlungsanbieter:
`scripts/fremdpruefung/kasse-echt.mjs`. Dazu `tests/fremdpruefung-kasse.spec.ts` gegen die Nachbildung. Beide kommen zum selben
Ergebnis. Die 45 vorhandenen Fälle (`konto-abo-server`) sind grün. `90ed4b3d` enthält dieselbe Kasse und denselben Webhook.

| Nr. | Schwere | Befund | Nachstellen |
|---|---|---|---|
| K2 | hoch | **M2 nur halb behoben:** Endet das eingetragene Abo und hängt das zweite, bezahlte an einem anderen Kunden desselben Kontos, bleibt die Zeile «canceled». Der Mensch zahlt ohne Zugang, bis der Anbieter wieder etwas zum zweiten Abo meldet. Doppelte Abos aus der Zeit vor «ein Kunde je Konto» sehen so aus, denn vor der ersten eingetragenen Zahlung legte jede Kasse einen eigenen Kunden an. Der Webhook sucht nur beim Kunden des beendeten Abos | K2 |
| K1 | mittel | Dasselbe, wenn das eingetragene Abo auf `unpaid` oder `paused` fällt: Der Zugang läuft ab, obwohl das zweite bezahlt ist. Die Übergabe greift nur bei `canceled` und `incomplete_expired`. Das nächste Ereignis des zweiten Abos stellt es richtig | K1 |
| K4 | mittel | **Sackgasse bei `unpaid`:** Kasse für dieselbe Stufe «already_owned», für eine andere «use_change_plan», der Wechsel sagt «no_subscription». «Abo verwalten» zeigt `AccountPanel` bei abgelaufener Zeile nicht, obwohl der Server das Portal öffnen würde. Neu seit `b37aa7f2`. Tritt nur auf, wenn der Anbieter Abos nach gescheiterten Zahlungen auf `unpaid` stellt statt sie zu beenden; diese Einstellung kenne ich nicht | K4, K4b |
| K5 | leicht | Ist der bekannte Kunde beim Anbieter gelöscht, scheitert jeder weitere Kauf mit 502. Nach dem Quelltext schon vor diesem Paket so | K5 |
| K3 | leicht | Geht die Zeile über, bleibt die vorgemerkte Herabstufung des beendeten Abos stehen | K3 |

**Hält, am Stapel:** M1 (alte Kasse nicht schliessbar: keine neue). M2 beim selben Kunden. M3 (Lastschrift läuft: gesperrt,
gescheitert: frei). Vier gleichzeitige Aufrufe: genau eine Kasse offen. Konto löschen bei 429: nichts gelöscht, Abo läuft, der zweite
Versuch genügt. Nach dem Löschen bezahlt: Abo endet.

**Zu wissen:** Bei vier gleichzeitigen Aufrufen bekamen in einem Lauf alle vier eine Adresse, drei davon führten auf eine schon
geschlossene Kasse. Doppelt zahlen kann damit niemand.

**Nicht geprüft:** der echte Anbieter, auch sein Testmodus (Suchverzug, Zustände, Wiederholungen), die Kasse im Browser, Trainerstufen
mit Gutschein, Streitfälle und Erstattungen von Abos.

## Kasse an `17b52735`: K1 bis K5 behoben, Abnahme Nein wegen K6

Echter lokaler Stapel mit Funktionen und Datenbank aus `17b52735`, Zahlungsanbieter nachgestellt (`scripts/fremdpruefung/kasse-echt.mjs`).

| Nr. | Schwere | Befund | Nachstellen |
|---|---|---|---|
| K6 | mittel | **Neu durch die Behebung von K2:** Geht die Zeile auf das zweite Abo an einem anderen Kunden über, bleibt `stripe_customer_id` beim alten. `billing-portal` öffnet das Portal mit dieser Kennung: Der Mensch zahlt weiter, sieht dort aber das laufende Abo nicht und kann es nicht kündigen. Das Update im Webhook schreibt den Kunden nicht mit (`subscriptionState` liefert ihn neben `patch`) | K6 |

**Hält am Stapel:** K1 bis K5, M1, M2, M3, vier gleichzeitige Aufrufe, Löschen bei 429 und danach, Hin- und Rückweg zwischen zwei Abos (K7), beide
beendet mit vertauschten Ereignissen (K8). 113 vorhandene Fälle grün.

**Nicht geprüft:** der echte Anbieter und sein Testmodus, wie er auf Listen eines gelöschten Kunden antwortet, die Kasse im Browser, Gutscheine der
Trainerstufen, Erstattungen von Abos. Das Portal selbst habe ich für K6 nicht geöffnet: Belegt ist der falsche Kunde in der Zeile, der Rest ist gelesen.

## V5/V8: noch nicht nachprüfbar (überholt, siehe `60ebbc06`)

`cloud/b-nachladen-klein` steht am 23.12. weiter auf `b27c19ad`; eine Behebung liegt dort nicht vor.

## Vorschlag zur Tagesentscheidung, gegengelesen an `e8e65e0b`: Kern trägt, so noch nicht bauen

Eigenes Modell: `tests/gegenlesen-tagesentscheidung.spec.ts` (Aufruf mit `KYDON_TIEFE=9`). Die Zahlen des Vorschlags sind
nachgerechnet und stimmen: sechs Schritte, drei Geräte fünf, 0 Funde, alle vier Gegenproben schlagen an.

**Der Kern hält auch in meinem Modell:** Vereinigen von `live` und `over`, bis neun Schritte (drei Geräte acht), rund 64 000 Lagen, kein
Fund. Dabei liest ein Gerät die Zeilen einzeln und entscheidet beim Schreiben nur mit Gelesenem. Im Modell des Vorschlags sieht es beim
Schreiben in den Server.

**Schwäche des Prüfers:** Er übernimmt die Liste «abgelöst» aus derselben Zeile Code wie die Regel. Löst die Regel das Falsche ab, gilt es
auch im Buch des Prüfers als gewollt. Und ein Abgleich mitten im Tippen kommt nicht vor.

| Nr. | Schwere | Befund | Nachstellen |
|---|---|---|---|
| T1 | hoch | **Regel 3 ist zweideutig, und die Lesart des Modells verliert Werte.** Jemand beginnt zu tippen, der Abgleich holt einen anderen Wert, dann «Fertig»: Abgelöst wird der geholte Wert, den niemand sah. Vier von vier Ausgangslagen. Es muss heissen: abgelöst wird, was beim **Beginn** der Eingabe oder beim Öffnen der Frage zu sehen war. `saveDiaryEntry` bekommt heute nur den neuen Wert; die Kennungen müssen vom Bildschirm mitkommen | T1 |
| T2 | mittel | «Was nie gesendet war, muss nicht hinein»: Misst man das am bestätigten Senden, kommt nach einer verlorenen Antwort ein abgelöster Wert als Frage zurück. Massgeblich ist der **Versuch**, vermerkt vor dem Absenden; so gerechnet kein Fund | T2 |
| T3 | hoch | 80, hier 81, in der alten App wieder 80: Das zweite 80 verschwindet ohne Frage. Der Vorschlag nennt die Lücke selbst, hat aber keine Regel dafür. Ohne sie ist der Umbau nicht verlustfrei | T3 |
| T4 | mittel | Die alte App ändert nur ein anderes Feld und lässt die Listen weg. Ein Gerät erkennt seinen Wert wieder, ein drittes bildet eine abgeleitete Kennung. Danach kommt der abgelöste Wert als Frage zurück | T4 |
| T5 | mittel | «Fehlt ein Feld, das hier gilt: auch fragen» fragt auch, wenn die alte App eine **eigene** Zeile ohne dieses Feld anlegt. Dort hat niemand etwas geleert. Fragen nur, wenn dieselbe Zeile das Feld vorher hatte | T5 |

**Nur gelesen, nicht gerechnet:**

- Fehlen die Listen eines Felds, kann das alte App, Widerruf oder «nie eingetragen» heissen. Die Zeile braucht ein Kennzeichen des neuen
  Formats, sonst fragt nach einem Widerruf jedes Gerät nach jedem Feld.
- Regel 6 widerspricht der App: `saveDiaryEntry` entfernt einen leeren Tag (`isEmptyEntry`, drei Stellen). Bleibt er stehen, dürfen
  Auswertungen ihn nicht als erfassten Tag zählen. «Leer» gehört nur in Felder, die einen Wert hatten.
- `sessions` wird als ganze Liste vom Bildschirm geschrieben. «Jede Einheit ein eigenes Feld» braucht deshalb Hinzufügen und Entfernen
  als eigene Handlungen, sonst gilt T1 auch dort.
- Eine Sicherung zurückspielen muss neue Einträge anlegen; alte Kennungen wären schon abgelöst.

**Vor dem Bau:** T1 und T2 im Text festlegen, für T3 bis T5 eine Regel entwerfen und die alte App ins Modell nehmen (Schritt 1 des
Vorschlags), den Prüfer vom Verfahren trennen.

**Nicht geprüft:** alte App in allen Reihenfolgen (T3 bis T5 sind einzelne Abläufe), Widerruf, Einheiten, mehrere Fenster eines Geräts,
echte Funktionen und echter Server.

## P0-A1, `91d69116` auf `e850eea8`: **Nein** zu «Zeile 1 und 2 gelöst»; die Behebung selbst ist ein Fortschritt

Echte Rechenregeln, nachgebauter Server, keine Abnahme. Eigener Suchlauf: `tests/fremdpruefung-tag-zugleich.spec.ts`, alle Abfolgen bis drei
Schritte aus Abgleich, gleichzeitigem Abgleich, verlorener Antwort, geschlossener App, Ändern, Leeren, Antworten.

**A1a, hoch, still: Eine Variante derselben Lage verliert den Wert weiter.** 8 von 3719 Abfolgen, alle dieselbe Lage, am Stand davor ebenso:

1. A trägt 71 ein, B 72. A sendet, dazwischen gleicht B ganz ab.
2. B sendet, dazwischen gleicht A ganz ab; die Antwort an B geht verloren. Beide fragen richtig: 71 oder 72.
3. Auf A antwortet jemand «hier», A gleicht ab: Im Konto steht 71.
4. B gleicht ab und schreibt **leer** darüber. Danach ist auch A leer. Kein Hinweis; B fragt noch, zeigt aber «leer» statt 71.

*Ursache, belegt:* `reconcileSeries` sucht eine Löschung der zweiten Zeile durch einen Menschen und nimmt seit `91d69116` nur die **eigene**
Löschung aus. Hier hat A die Zeile beim Zusammenlegen gelöscht. In einer Kopie ohne diese Stelle bleibt 71 stehen und B fragt richtig.
Abschalten ist keine Behebung: Für echte Löschungen wird die Stelle gebraucht. Am sichersten hilft die Tagesentscheidung.

**A1b, leicht, still, nicht neu:** Stand der Tag vorher auf beiden Geräten mit 70 und setzt ihn jemand bewusst auf 70 zurück, gilt danach der
Wert des anderen Geräts ohne Frage (91 von 903 Abfolgen, davor dieselben 91), auch ganz ohne Störung. Der Inhalt allein kann das nicht
unterscheiden. Es gehört in `RESTE-STUFE1.md`.

| Frage | Ergebnis |
|---|---|
| Die vier Fälle | vorher 4 rot, jetzt 4 grün; die Prüfungen darin sind unverändert |
| Markierungen `test.fail` entfernt | gerechtfertigt |
| Startwert 52357 durch 52463 ersetzt | gerechtfertigt: 52357 ist jetzt grün, 52463 davor und danach rot, gleiche Art |
| Bekannte Startwerte | 18 statt 21 rot, keiner neu |
| 600 frische (ab 9300000) | 4 rot, davor dieselben 4, keiner neu |

Von den vier frischen ist 9300215 («gelöschter Athlet zurück») ein Fehlalarm: Die App schliesst mitten in der Löschung, die Person steht danach
sichtbar noch da. 9300092 gehört zu Zeile 3 der Reste. Die beiden anderen sind nur nach ihrer Meldung zugeordnet.

**Übernehmen?** Ja, als Verbesserung: nichts wird schlechter. Zeile 1 und 2 müssen aber in der Resteliste bleiben, mit A1a als Prüffall.

**Nicht geprüft:** echter Server, drei Geräte im eigenen Suchlauf, mehr als drei Schritte, Browser.

## Prüfcommit Stufe 1, `e850eea8`: **Nein**, die Resteliste ist unvollständig und ein stiller Verlust steht nicht darin

Die früheren Funde sind behoben. Nachgebauter Server und echter Browser, kein echter Server: keine Abnahme.

**S1a, hoch, still, nicht in `RESTE-STUFE1.md`: Körperwert weg, wenn die Person anderswo gelöscht wird.**
Prüffall: `tests/fremdpruefung-person-frage.spec.ts`, am Stand `91d69116` ebenso rot.

1. Gerät A trägt für Bea 74.4 kg als Körperwert ein, Gerät B für denselben Tag 73.9 kg. A fragt richtig, welcher gilt.
2. Bevor jemand antwortet, wird Bea auf B gelöscht.
3. A gleicht ab: Bea, die Frage und die 74.4 sind weg. Keine Rückfrage, keine Sicherung, Meldung «abgeglichen».

Die löschende Seite hat die 74.4 nie gesehen. Ohne offene Frage fragt A richtig, beim Tagebuch auch mit offener Frage.
*Ursache, gelesen:* `untouched` in `sync.ts` vergleicht mit dem gemeinsamen Stand; ein Feld mit offener Frage zählt dort nicht als geändert.
Der Zufallslauf des Projekts findet es mit Startwert 23; seine Vorgabe endet bei 16.

**Resteliste:** Es fehlen S1a und A1b (Zurücksetzen auf den alten Wert). A1a gehört zu Zeile 1.

| Geprüft | Ergebnis |
|---|---|
| Frühere Fälle ohne Browser | 136 von 136 grün, darunter Y2 bis Y9 |
| Frühere Fälle im Browser | 97 grün, 5 rot, 3 übersprungen; die drei (M5, M6) danach mit zweitem Bau grün. M9 und R1 grün |
| Rot: vier Fälle zur Kontolöschung (L1, L2, L3, B3) | Nicht Teil dieses Stands. Die Behebung liegt auf `cloud/b-laufmarke-p0`, dort noch zu prüfen |
| Rot: G1, drei Fenster | Kein Mangel: Die Einheit liegt zuerst in der Zweitschrift und ist nach dem Neuladen da. Der Prüffall ist angepasst |
| Neue Fassung neben der ausgelieferten | V1, V2, V4, V5, V6 grün, ebenso die Abweisung alter Fassungen |
| Prüffälle des Projekts ohne Browser | 705 grün, darin die mit `test.fail` markierten Reste |

**Eingebaute Fehler** (`tests/gegenproben/`), je einzeln in `e850eea8` gesetzt. Zufallslauf mit 250 Startwerten ab 9300346 und die Prüffälle
des Projekts ohne Browser; die Fälle der Fremdprüfung liefen nicht mit.

| Fehler | Zufallslauf | feste Fälle |
|---|---|---|
| B, C, D, E, K, L | bemerkt | bemerkt |
| G, H, I | nein | bemerkt |
| **A, F, J** | **nein** | **nein** |
| drei eigene | einer bemerkt | die anderen zwei bemerkt |

Drei der zwölf fallen niemandem auf. Das sind Lücken der Prüffälle, kein Nachweis eines Fehlers der App:

- **J** wiegt am schwersten: Fällt der Schutz weg, darf ein Gerät nach dem Widerruf aus einer offenen Frage alte gesundheitsnahe Angaben wieder ins Konto schreiben.
- **A:** Fehlt ein Eintrag hier ohne Löschmarke, würde er im Konto gelöscht statt behalten.
- **F:** Die Behandlung halb gesendeter Läufe entfällt. Ob andere Regeln sie inzwischen abdecken, ist offen.

**Nicht geprüft:** echter Server, echte Geräte, eingefrorenes zweites Fenster, geräumter Browser-Speicher.

## Kontolöschung KL-1 an `104d9664`: Nein

Echter lokaler Stapel (Datenbank, Anmeldung, Dateiablage, `delete-account`, `create-checkout`, `stripe-webhook` und Migrationen aus
`104d9664`), Docker-Netz nach aussen gesperrt, keine fremde Adresse im Zeitplan. Zahlungsanbieter mit eigenem Nachbau
(`scripts/fremdpruefung/kl1-anbieter.mjs`). App in Chromium gegen denselben Stapel, zwei Geräte und zwei Fenster.

| Nr. | Schwere | Befund | Nachstellen |
|---|---|---|---|
| KL-a | hoch | **Nach dem Löschen kann weiter abgebucht werden.** `docs/kl-1-loeschen.md` sagt «laufende Abos und offene Kassen enden vorher». Gesucht wird nach Kunden mit der Kennzeichnung `app=kydon`; die setzt erst die neue Kasse (`b-kasse`). Das `create-checkout` dieses Stands legt keinen Kunden an. Die offene Kasse bleibt zahlbar. Wird sie bezahlt, antwortet der Webhook dieses Stands zweimal 500 (Konto fehlt), das Abo läuft weiter, ohne Konto und ohne Kundenportal | `kl1-echt.mjs` E8, E14 |
| KL-b | hoch | Gleiche Ursache: Ein eben bezahltes Abo, dessen Meldung noch nicht verarbeitet ist, wird nicht gefunden und läuft weiter. Der Kommentar «sonst beendet es der Webhook» gilt auf dieser Linie nicht | E9 |
| KL-c | mittel | Zwei Fenster: Nach dem Räumen genügt eine Eingabe im zweiten, noch offenen Fenster, und der ganze Bestand liegt wieder auf dem Gerät. Zu sehen ist nur die Anmeldung. Das Räumen selbst hat KL-1 nicht geändert | `fremdpruefung-kl1-browser`, B4 |
| KL-d | mittel, dokumentiert | Hängt ein Schreiben des eigenen Abgleichs, während gelöscht wird, und bleibt das Anmeldekonto stehen, liegt danach wieder ein Dokument am Server. Die Meldung sagt da schon «Deine Daten auf dem Server sind gelöscht». Der zweite Anlauf räumt es | B5 |
| KL-e | leicht | Beim späten Nein (Beitritt während der Löschung) steht der Vermerk `account_deleted` schon im Protokoll, obwohl das Konto lebt. Der neue Webhook prüft ihn erst, wenn das Konto fehlt; heute also ohne Wirkung | E6 |
| KL-f | leicht | Lädt der Inhaber im zweiten Fenster zwischen letzter Teamprüfung und Löschen neu ein, verliert das beigetretene Mitglied das Team ohne Meldung. Fenster künstlich auf 3 s gedehnt | E7 |

**Einordnung zu KL-a und KL-b:** kein Rückschritt, denn die Löschung in `main` spricht gar nicht mit dem Anbieter. Falsch ist die Zusage.
Der Nachbau nimmt an, dass eine offene Kasse mit `customer_email` noch keinen Kunden trägt; am echten Anbieter nicht geprüft.
**Naheliegend, nicht erprobt:** KL-1 nur zusammen mit neuer Kasse und neuem Webhook ausliefern; vorher angelegte Kassen fänden sich
damit noch nicht. Sonst die Zusage auf Abos mit eigener Zeile beschränken.

**Hält:** vollständige Löschung ohne Rest ausser dem Sicherheitsprotokoll; halber Abbruch und zweiter Anlauf; verlorene Antwort, während der
Server weiterarbeitet; zwei Aufrufe im Abstand 0 bis 240 ms; Teaminhaber mit Mitglied (nichts geändert); Fehler 401, 429 und 500 des
Anbieters (nichts gelöscht); teilweise beendete Abos werden genannt; fremde Kennung im Aufruf wirkungslos; Berichte, Logo und Bild weg, fremdes
Bild unberührt. Zweites Gerät mit neuer App schreibt nichts und nennt den Grund. Die 23 mitgelieferten Fälle sind grün.

**Nicht geprüft:** echter Anbieter, Safari und Firefox, zweites Gerät mit alter App (dort dokumentierte Grenze), gehosteter Dienst.

## P0-B2 (laufender Abgleich nach Löschung) an `a1a482ff`, Nachtrag: weiter Nein

Kein neuer Stand seit der letzten Prüfung. Nachgeholt ist der dort offene Punkt **L1c ohne Migration B**, also die Lage der Produktion:
Stapel mit Funktionen und Migrationen aus `a1a482ff`, ohne die Tabelle `account_deletions`.

| Fall | Ergebnis |
|---|---|
| E8, 300 ms je Anfrage, halbe Löschung 3,0 s und 3,4 s nach dem Öffnen | rot, 2 von 2: Gerät 2 ist leer |
| E11, halbe Löschung zwischen Frage und erstem Lesen | rot: Gerät 2 ist leer, kein Hinweis, keine Kopie der Messung |
| E11, vollständige Löschung im selben Fenster; Kontrolle E1k | grün |
| Abnahmefall `loeschen-haengt` | 3 von 3 grün |

Der Abnahmefall allein genügt also nicht: Er deckt das Schreiben nach der Löschung ab, nicht das Leeren des zweiten Geräts.

## Nachladen, V9 an `330f12f5`: Ja, V9 behoben

Nachgestellt gegen `60ebbc06` als Gegenprobe, jeder Stand mit eigenem Bau, Chromium. Fehlte das Startpaket beim ersten Besuch (404, ein Jahr
haltbar), startet die App nach dem ersten Neuladen (V9: 3 von 3 Öffnungen, vorher 0 von 3). Kommt die Datei binnen 0,5 s wieder, heilt die
Seite von selbst. Weitere Ränder in `tests/fremdpruefung-startpaket.spec.ts`: dauerndes 404, 500 oder HTML ergibt zwei Seitenaufrufe, keine
Schleife (S1); hängender zweiter Abruf (S3) und gesperrter `sessionStorage` (S4) heilen. Das Startpaket hat keine statisch
eingebundenen Nebenpakete, die einzeln fehlen könnten.

| Nr. | Schwere | Rest | Nachstellen |
|---|---|---|---|
| V9a | leicht | Kam statt des Skripts eine HTML-Seite mit Status 200, zählt sie als «wieder da» und verbraucht den Versuch: Erst das zweite Neuladen hilft (vorher: nach einem Neuladen ebenfalls weiss). Der eigene Server schickt seit `b27c19ad` 404; bleibt für Reste und fremde Zwischenstellen | S2 html 5000 (rot) |
| V9b | leicht, bekannt | Fehlte der Stil des Startpakets, hilft weiter erst das zweite Neuladen. Steht in `docs/offen.md` | V9, Stil |

**Die drei roten Fälle in `auslieferung.spec`** sind auch ohne die Änderung rot, wie gemeldet: Die Inhaltsrichtlinie kennt nur die
echte Serveradresse, der Prüfbau nutzt den Platzhalter. Mit im Prüfordner ergänzter
Platzhalter-Adresse sind fünf von sechs Fällen grün, auch Offline-Start und Messen ohne Netz. Der Rundgang durch alle Bildschirme meldet dann keinen
CSP-Verstoss mehr, bleibt aber rot, weil er die Anfragen an den Platzhalter selbst als fremd zählt; andere fremde Anfragen gab es nicht.

**Nicht geprüft:** Safari und Firefox; ob der Auslieferungsdienst die Frist auf ein 404 legt.

## Kontolöschung KL-1 an `4fb61e28`: Ja mit Rest

Gleicher Aufbau wie bei `104d9664`, Stapel mit Funktionen und Migrationen aus `4fb61e28`, Netz nach aussen gesperrt. Der Nachbau des
Anbieters kennt jetzt Seiten, `starting_after` und `created[gte]`.

| Früherer Mangel | Ergebnis |
|---|---|
| KL-a offene Kasse | behoben: Kasse aus dem `create-checkout` dieses Stands ist danach `expired` (E8, E14) |
| KL-b eben bezahlt | behoben, auch bei Zahlung zwischen Kassenliste und Schliessen (E9, E18) |
| KL-c zweites Fenster | behoben: beginnt neu, nichts kommt zurück (B4); auch bei «Alle Daten löschen» nichts aus der Zweitschrift (B7) |
| KL-e Vermerk trotz spätem Nein | behoben (E6) |
| KL-d hängendes Schreiben, KL-f neue Einladung | unverändert, jetzt dokumentiert (B5, E7) |

| Nr. | Schwere | Rest | Nachstellen |
|---|---|---|---|
| KL-g | mittel, selten | Zwei Abos derselben Stufe: `create-checkout` legt je Kauf einen neuen Kunden an, die Zeile kennt nur das neuere. Ist das ältere länger als vier Tage her, findet die Löschung es nicht, es läuft weiter. Die App sperrt den zweiten Kauf nur, solange sie die Stufe als aktiv kennt; der Server prüft es nicht | E16 |
| KL-h | leicht | Eine Kasse, die ein zweites Fenster anlegt, nachdem die offenen Kassen gelesen sind, bleibt zahlbar. Der Webhook dieses Stands beendet ein daraus entstehendes Abo nicht. Fenster künstlich auf 2 s gedehnt | E15 |
| KL-i | leicht, theoretisch | Schreibt das zweite Fenster im selben Augenblick (alle 5 ms erzwungen), liegt der Bestand wieder da. Von Hand kaum zu treffen | B6 |
| KL-j | leicht, nur Prüffall | `loeschen-app` «Antwort verloren, Konto weg» wackelt (4 von 12 rot unter Last): liest mitten im gewollten Seitenwechsel. Das Produkt verhält sich richtig | `--repeat-each=12 --workers=5` |

KL-g und KL-h fehlen in den bekannten Grenzen von `docs/kl-1-loeschen.md`; der Satz «laufende Abos und offene Kassen enden vorher» gilt dort nicht.
Kein Rückschritt, `main` spricht beim Löschen nicht mit dem Anbieter.

**Hält weiter:** E1 bis E5, E10 bis E13 und B1 bis B3 wie zuvor; Fehler beim Lesen der Kassen löscht nichts (E19); 150 und 1999 fremde Kassen je Art werden
durchblättert und nicht angerührt, bei 2001 wird nichts gelöscht (E17). Mitgeliefert: 27 Löschfälle grün bis auf KL-j, 47 Abgleichs- und weitere Fälle grün,
Typprüfung ohne Befund.

**Nicht geprüft:** echter Anbieter (auch die neue Kassensuche), Safari und Firefox, zweites Gerät mit alter App, gehosteter Dienst.

## Rückfrage bei Bestand ohne Besitzer, `cloud/p0-kontowechsel` `5d990683`: Nein

Fälle: `tests/fremdpruefung-besitzer.spec.ts` (F1 bis F8), `scripts/fremdpruefung/abmelden-ohne-netz.mjs`. Nachgestellter Server, nur Chromium.

| Vorgabe | Ergebnis |
|---|---|
| Bis zur Antwort nichts zeigen, nichts senden | Ja, wo die Frage steht: 11 Adressen, zweites Fenster, Zurück-Taste, keine Anfrage an den Server (F4) |
| «Nein» löscht nicht | Ja: unverändert beiseite, auch bei zwei Fenstern, nach Kontolöschung durch B (F5) und bei Abbruch nach 0 bis 60 ms (F6) |
| Kein Weg an der Frage vorbei | **Nein**: BR-a, BR-b |

| Nr. | Schwere | Mangel | Nachstellen |
|---|---|---|---|
| BR-a | **schwer** | A meldet sich in der ausgelieferten Fassung ab, ohne Netz oder bei Serverfehler 503, und der Zugang ist abgelaufen: Die Sitzung bleibt im Gerät, nur das Konto (`kydon.account.v1`) ist weg. Nach der Aktualisierung steht das Anmeldetor da, `noteUnowned` kehrt aber wegen `hasStoredSession()` früh zurück. Meldet sich B an, fragt niemand: B sieht As Bestand, wird Besitzer, und As Daten gehen in Bs Konto. Die dokumentierte Grenze «wer angemeldet bleibt» deckt das nicht, A hat sich abgemeldet | F1; Herkunft des Zustands an `fcb5f5c8` gemessen: abgelaufen → Sitzung bleibt, gültig → Sitzung weg |
| BR-b | mittel | Hat A im Beispielathleten Name oder Profil ausgefüllt, aber keinen Eintrag gemacht, gilt der Bestand als reine Beispieldaten (`isDemoOnly` sieht nur Listen, Notizen und Protokoll). Keine Frage, B wird Besitzer und sieht As Vornamen im Profil. Gesendet wurde nichts | F3 |
| BR-c | leicht, theoretisch | Antwortet IndexedDB nie, bleibt nach «Nein» die Seite leer (60 s beobachtet), ohne Hinweis; Neuladen hilft nicht. Nichts wird gezeigt oder verloren. Wirft IndexedDB dagegen einen Fehler, kommt der Hinweis | F7 |

Ansatz für BR-a: beim Start nicht nur die Sitzung, sondern auch das Konto prüfen; ohne Konto steht das Tor, also ist niemand angemeldet.

**Hält weiter:** Nach abgelaufener Sitzung und Anmeldung eines anderen in der neuen Fassung liegt As Bestand auf seinem Platz (F2). Lädt das Programmstück
der Frage nicht, bleibt der Bestand zu (F7). Bei gegensätzlichen Antworten aus zwei Fenstern bleibt der Bestand erhalten; im Lauf galt «Ja» (F8).

**Mitgeliefert:** `besitzer-rueckfrage` und `raeumen-zweites-fenster` 14 von 14 grün. Nachbardateien (Kontobindung, Abmelden, Löschen, Räumen, Besitz,
Zweitschrift): 89 grün, 5 übersprungen, 2 rot. `sync-abmelden:592` nur unter Last (allein 2 von 2 grün). `sync-besitz:473` stabil rot, aber nur die Erwartung ist
überholt: As Bestand liegt unversehrt auf seinem Platz, B sieht und sendet nichts. Sprachprüfung in 8 Sprachen ohne Befund.

**Nicht geprüft:** Z2, Z3a und die sechs gemeldeten roten Fälle, die 5 übersprungenen Fälle (brauchen Bauten der alten Fassung), Güte der mitgelieferten Fälle
mit eingebauten Fehlern, Safari und Firefox, echter Supabase-Stapel.

## Zweitschrift, Nachprüfung an `0a6da064`: Z1 und Z2 behoben, Z3a nur teilweise, insgesamt Nein

Nur Z1, Z2, Z3a und die im Zweig genannten Grenzen (es sind drei, nicht zwei). BR-a bis BR-c sind dort noch nicht behandelt. Fälle:
`tests/fremdpruefung-zweitschrift.spec.ts` (unverändert, alle grün) und neu `tests/fremdpruefung-nachloeschung.spec.ts` (Y1 bis Y7).

| Früher | Ergebnis |
|---|---|
| Z1 Löschung mit nachgehender Uhr | behoben für Messungen und Personen; für Einheiten, Tage und Mahlzeiten bleibt es als Grenze dokumentiert |
| Z2 Zweitschrift der vorigen Fassung | behoben: das Gelöschte geht dort heraus, in allen Listenbereichen (Y6) |
| Z3a spätere Eingabe still weg | behoben für Einträge in allen Listenbereichen (Y3); **nicht** für Name, Notiz und Profil einer gelöschten Person |

| Nr. | Schwere | Mangel | Nachstellen |
|---|---|---|---|
| ZN-a | mittel, **still** | In einem Fenster wird eine Person gelöscht, im anderen danach ihre Notiz, ihr Name oder ihr Profil geändert: Die Änderung ist weg, ohne Sicherung und ohne Hinweis, in beide Richtungen. `keptOf` sieht nur die Listen. Im Browser nachgestellt: Notiz nirgends auf dem Gerät, eine Messung im selben Ablauf liegt als Sicherung da | Y1, Y7 |
| ZN-b | mittel, selten, **still** | Dokumentierte Grenze 2: Person mit einer Uhr vor ihrem Anlegen gelöscht, danach noch für sie gemessen. Die Messung ist ohne Sicherung weg, in beide Richtungen. Derselbe Absatz in `docs/offen.md` sagt am Ende «Bis dahin geht keine Eingabe still verloren»; das stimmt so nicht | Y2, Y2b |
| ZN-c | leicht | Von zwei Personen löscht jedes Fenster eine andere: Die hier gelöschte kommt zurück, samt einer vorher gelöschten Messung. Die Zeile dazu ist älter als dieser Stand | Y4, Lauf 1161 |
| ZN-d | leicht | Jede weitere Eingabe für die gelöschte Person ergibt eine eigene Sicherung: drei Messungen, drei Sicherungen | Y7 |

**Zu den Grenzen:** Grenze 1 (Einheit, Tag, Mahlzeit kommen zurück) verliert nichts und ist als Grenze vertretbar. Grenze 2 ist ein stiller Verlust (ZN-b). Grenze 3
(spätere Eingabe als Sicherung) verhält sich wie beschrieben, mit der Lücke ZN-a.

**Hält:** 2000 Zufallsabfolgen aus Anlegen, Ändern und Löschen von Messungen, Einheiten und Personen in zwei Fenstern, ohne die frühere Ausnahme für Z3a; einziger
Fund ZN-c. Mitgeliefert: `geloescht-zweitschriften` grün, `zwei-reiter-regel` 9 von 9, Zweitschrift, Fassungswechsel, Räumen und Rückfrage 35 grün, 6 übersprungen.

**Nicht geprüft:** ein echtes Fenster der ausgelieferten Fassung (hier nachgeahmt durch ihr Schreiben), Safari und Firefox, eine Zweitschrift ohne Besitzer neben
einem Bestand mit derselben Anfangskennung `athlete-1`, echter Supabase-Stapel.

## Tagesregel, Einbau in den Abgleich, Prüfung an `36aaefb6` (Migration `34e9f059`): Nein

**Geänderte Hilfsfunktion (Abgleich gleich nach jeder Antwort): zulässig.** Die App tut genau das: `SyncPanel.resolve` ist der einzige Antwortweg und gleicht nach
jeder angenommenen Antwort ab. Gegenprobe: Scheitert dieser Abgleich (ohne Netz oder Antwort verloren), bleiben alle Abfolgen grün. Fällt er ganz weg, wird
391 von 552 Mal nach sechs Runden noch gefragt; verloren geht auch dann nichts.

| Nr. | Schwere | Mangel | Nachstellen |
|---|---|---|---|
| TD | schwer, **still**, neu | Team: Der Inhaber widerruft und räumt. Danach bekommt ein Gerät der Trainerin, das noch die ausgelieferte App hatte, die neue: Beim ersten Abgleich steht sein Schlaf wieder im Konto, ohne Frage, und bleibt. Am Stand davor (`60b13f3a`) wurde gefragt, und im Konto stand nichts. Ursache: `cleared` in `syncDays.ts` verlangt eigene Listen (`was`); nach dem Umstieg gibt es keine | `fremdpruefung-tagesregel-alt` TD |
| TB-a | mittel bis schwer, neu | Platz: Ein voll geführtes Jahr wächst auf dem Gerät von 140 000 auf 471 000 Zeichen. Zwölf Personen mit einem Jahr oder 25 mit einem halben: Jeder Abgleich endet mit «Speicher voll», nichts kommt ins Konto. Am Stand davor gehen beide durch. Auf dem Gerät geht nichts verloren, die App meldet es | `fremdpruefung-tagesregel-voll` |
| TB-b | leicht bis mittel, nur Übergangszeit | Löscht die neue App einen Tag, zeigt ihn die ausgelieferte weiter (`updatedAt` der leeren Zeile bleibt gleich). Nach ihrer Aktualisierung kommt der gelöschte Wert als Frage auf alle Geräte | `fremdpruefung-tagesregel-alt` TA |
| TE | mittel, schon vorher da | Wie TD, wenn das Gerät der Trainerin seinen gemeinsamen Stand verloren hat. Auch an `60b13f3a` rot | `fremdpruefung-tagesregel-team`, «gemeinsamer Stand verloren» |
| TB-d | leicht | Löscht jemand den Tag, während abgeglichen wird, bleibt eine Rückfrage ohne Inhalt stehen, vermutlich bis zum nächsten Abgleich | `sync-zufall` ab 7300387 und 7300596 |
| TB-c | Schönheit | Die ausgelieferte App führt geleerte Tage als leere Einträge | |

**Hält (nachgebauter Server mit Auslöser):** alle Abfolgen zweier Geräte am selben Tag bis Tiefe 2 (je 552; Antworten «hier», «dort», gemischt; Netz da, weg, Antwort
verloren) und bis Tiefe 3 mit «hier» (6408): 0 rot. Zwei neue Geräte neben der ausgelieferten App: 450 Zufallsläufe, dazu 600 mit Umstieg mitten im Lauf: kein stiller
Verlust, keine Uneinigkeit. Gemeldet wurden dabei nur alte Eigenheiten der ausgelieferten App (sie überschreibt eigenes Ungesendetes, ihre Löschungen erreichen das Konto
nicht). 18 von 20 Widerrufslagen im Team grün, rot nur TE. `fremdpruefung-zufall` 250 Läufe grün.

**`sync-zufall`, 700 neue Läufe, 5 Meldungen:** zweimal TB-d; zweimal Körperwerte (7300640, 7300115), auch am Stand davor rot, nicht Teil der Tagesregel; einmal
Fehlalarm (7300568: ganze Person gelöscht, die Werte standen dort schon in der offenen Frage). 920377 ist rot und war davor grün, betrifft aber ebenfalls Körperwerte.

**Echter Postgres (lokaler Stapel, Netz nach aussen gesperrt, Zeitpläne auf eine tote Adresse):** gebaute App mit einem Konto, TR1 bis TR6 grün. Die Migration lässt sich ein
zweites Mal einspielen.

S1a (Körperwert, Person gelöscht) ist weiter rot, wie gemeldet.

**Mitgelieferte Abgleichfälle:** 705 von 705 grün (ohne die Zufallsdateien, die oben einzeln stehen). TD und TB-a findet keiner davon.

**Nicht geprüft:** TD und TB-a auf echtem Stapel, Teambestand dort überhaupt, Sicherung und Import mit den Listen, Tiefe 3 mit gemischten Antworten, Safari und Firefox,
eine gezielte Gegenprobe der mitgelieferten Fälle mit eingebauten Fehlern.

## SRV-1, App-Teil, Prüfung an `b1f53bfb`: Ja mit Rest

Fälle: `tests/fremdpruefung-srv1-app.spec.ts` (SA1 bis SA6), nachgebauter Server.

**409 «retry»: hält.** Am Server (`cloud/srv-1-server`, `3a553ead`) kommt die Antwort nur beim Wiederbeleben und Umhängen eines Gesundheitseintrags; beide Schreibwege der
App, die wiederbeleben, wiederholen. Andere 409 werden nicht wiederholt, die Zahl der Versuche ist begrenzt. Widerruft jemand, während gewartet wird, lebt nach dem Lauf
nur noch die Zeile mit dem Widerruf (SA1).

**Hinweis nach Neuladen: hält** für den gemeldeten Fall, auch nach eigenem Widerruf der Einwilligung (SA5, SA6).

| Nr. | Schwere | Mangel | Nachstellen |
|---|---|---|---|
| SV-a | leicht bis mittel, neu | Falscher Hinweis: Der Entzug der App kam nie an, danach zieht der Mensch die Freigabe an einem anderen Gerät zurück, oder hier, und nur die Antwort fehlt. Die App sagt trotzdem, sie habe sie zurückgezogen. Eine fehlende Zeile beweist nicht, wer es war. Vor `6516addf` kam hier kein Hinweis. Weg ist die Freigabe in beiden Fällen | SA2, SA3 |
| SV-b | leicht bis mittel, schon vorher da | Gibt ein anderes Gerät zwischen Lesen und Beenden neu frei, löscht die Anfrage richtig nichts, die App meldet die Freigabe aber als beendet, obwohl sie läuft. `settled` prüft nur auf Fehler, nicht auf getroffene Zeilen. Auch an `a1a482ff` rot | SA4 |

Ansatz: bei SV-b die gelöschten Zeilen zurückgeben lassen; bei SV-a den Hinweis neutral fassen («ist beendet»), wenn die Antwort fehlte.

**Mitgeliefert:** Gesundheit und Freigaben 190 von 190 grün, mit gebauter App. **Nicht geprüft:** echter Server (die 3 von 3 und 8 von 8 im Bericht des Bauenden sind nicht
wiederholt), das Zusammenführen mit `b-freigaben-seiten`, Safari und Firefox.

## Kontowechsel, Nachprüfung an `4030ccb5` und `3e44215c`: BR-a bis BR-c behoben, sechs geerbte Fälle fünf von sechs grün, insgesamt Ja mit Rest

Bau und Läufe an `3e44215c`. Fälle: `fremdpruefung-besitzer` (unverändert), neu `-besitzer2` (DB1 bis DB3), `-besitzer3` (G1 bis G4), `-teamwechsel` (TW1 bis TW8).
Nachgestellter Server, nur Chromium.

| Früher | Ergebnis |
|---|---|
| BR-a alte Sitzung ohne Konto | behoben: gefragt, B sieht und bekommt nichts (F1); A selbst antwortet «Ja» und hat alles (G3) |
| BR-b Angaben im Beispielathleten | behoben (F3). Unberührte Beispieldaten der ausgelieferten Fassung lösen keine unnötige Frage aus, auch 40 Tage alte (DB2) |
| BR-c IndexedDB antwortet nie | behoben: nach rund 6 s kommt der Hinweis (G4). Bis dahin ist die Seite leer, bei jedem Aufruf; wer seinen eigenen Bestand hat, wartet nicht |

| Nr. | Schwere | Mangel | Nachstellen |
|---|---|---|---|
| TW-a | mittel, **alt** (auch an `4030ccb5`) | Der Gesundheitsabgleich kennt nur Konto und Personenkennung, nicht den Bestand. Im Team heisst die erste Person der Trainerin auch `athlete-1`: Dort erscheinen die Befunde des angemeldeten Kontos, und ein für die Trainerin erfasster Befund liegt nach der Rückkehr bei der eigenen Person. In den Bestand der Trainerin gesendet wird nichts. Neu durch `3e44215c` steht dort auch die Frage nach dem Gelöschten; dafür kommt es nicht mehr still zurück | TW6 |
| TW-b | bekannt, in `docs/offen.md` | `freigabe-eintrag:139` bleibt rot: Nach dem Wechsel ins Team sieht der Trainer einen gelöschten, freigegebenen Befund weiter. Kein Fehler des Prüffalls | mitgeliefert |

**Merkstand beim Wechsel ins Team hält:** dreimal hin und zurück in vier Varianten (TW1), Löschung in der neuen App noch nicht gesendet (TW2), beide Antworten noch nicht
gesendet (TW3), Löschung durch ein anderes Gerät in der Zwischenzeit (TW4), auf dem Server geräumte Zeile (TW5), neuer Befund eines anderen Geräts kommt ohne
Frage (TW7), voller Speicher (TW8: der Wechsel scheitert und gelingt danach, vergessen wird nichts).

**Weitere Wege an der Frage vorbei:** keiner gefunden. Aktualisiert mit abgelaufener Sitzung, Abgleich an oder aus (G1), und ohne Netz abgemeldet (G2): As Bestand liegt
auf As Platz, B sieht und bekommt nichts.

**Angeglichene Prüffälle, gegengelesen:** keine Erwartung unzulässig aufgeweicht.

- `fremdpruefung-loeschen` K1 und K5: Der Aufbau folgt dem Platz je Konto. Die Erwartungen stehen unverändert, dazu kommt «und seinen Bestand».
- `sync-eingabe` 164: Die alte Erwartung (Wert als Sicherung) galt dem früheren Verhalten. Neu bleibt verdeckt, solange der fremde Bestand liegt, und der Wert kommt an den richtigen Ort. Strenger.
  Den Platzwechsel ahmt der Fall nach.
- `security` 179: Ausgenommen ist nur `kydon.reserve`, und geprüft wird, dass darin nur Füllung steht. Zulässig.
- `sync-besitz` 473: prüft jetzt den Platz, dass nichts offen liegt und dass nach der Rückkehr alles da ist. Strenger.

**Mitgeliefert:** Rückfrage, Löschen, Eingabe, Sicherheit und Besitz 94 von 94 grün (mit F1 bis F8); 22 Nachbardateien (Gesundheit, Freigaben, Zusage, Kontobindung, Zweitschrift, Platz,
Startpaket) 324 grün, 5 übersprungen, 1 rot (TW-b). Typprüfung ohne Befund. Das Startpaket ist grün, liegt laut `docs/offen.md` aber genau an der Grenze.

**Nicht geprüft:** ZN-a und ZN-b (noch nicht gemeldet), Güte der Prüffälle mit eingebauten Fehlern, Safari und Firefox, echter Supabase-Stapel, `npm run security`.

## Abgleichkern `cloud/p0-a2-einbau` @ `64360b4f`: alle früheren Funde behoben, kein offener Verlustfall in den Läufen, Ja mit Rest

| Früher | Ergebnis |
|---|---|
| TD, TE | behoben, im Nachbau und am echten lokalen Stapel (4 von 4: Stand verloren oder wie nach dem Umstieg, beide Antworten; `tests/real/fremd-td.real.ts`) |
| TB-a | behoben (`fremdpruefung-tagesregel-voll`) |
| L1c | behoben, auch **ohne** Migration B am echten Stapel (E1, E1k, E2, E5, E6, E8, E11: 15 von 15). Die Löschfunktion selbst lief dabei nicht: Ihre beiden Schritte wurden unmittelbar in der Datenbank ausgeführt |
| «Aus dem Team entfernt» | behoben; `abgleich.real.ts` 15, 17, 17b, 18b, 19, 20b, 21 (beide), 21b und 22 am echten Stapel 10 von 10 |
| tag-abbruch | behoben: «erst geantwortet» 4 von 4 mit der alten Erwartung, «erst abgeglichen» 6 von 6 mit der berichtigten |
| Löschung trotz 426 | hält: fremder Tag, neuer Tag oder Name vor, zwischen und nach dem Zähler, verlorene Antwort, offene Frage (Nachbau) |

| Nr. | Schwere | Rest | Nachstellen |
|---|---|---|---|
| L1d | leicht bis mittel, still, selten | **Nur ohne Migration B**: War ein Gerät mindestens 80 Tage weg und wurde das eigene Konto inzwischen halb gelöscht, leert es sich ohne Hinweis. Mit 1 oder 79 Tagen und mit Migration B nicht. Die Grenze ist im Code begründet (`wiped()`), der Nutzer erfährt davon nichts | `fremdpruefung-nachfolge` NL, 2 rot |
| ZP | leicht, **alt** (auch an `36aaefb6`) | Zwei Rückfragen zu einem Körperwert ohne sichtbaren Inhalt (ohne Einwilligung). Bei der verfolgten Saat 62200809 ging sie mit der Antwort weg | `KYDON_SAAT=62200809` und `63000172` |
| ZL | leicht | Eine Person wird geleert und gleich gelöscht, ein anderes Gerät antwortet «Person behalten»: Mit ihr kommen die geleerten Körperwerte wieder. Eingegebenes geht nicht verloren | `KYDON_SAAT=62000368` |

**Angepasste Prüffälle.** `sync-zufall` (TB-d): zulässig. Mit der strengen Regel im ruhigen Schluss bleibt die leere Frage nicht stehen. `getippt.ts`: drei Lockerungen, vertretbar.
`fremdpruefung-tagesregel-alt`: Die Lockerung betrifft nur Handlungen der ausgelieferten App; ohne sie sind die Saaten 43, 59 und 109 rot, an `36aaefb6` ebenso.
`tag-abbruch.real.ts`: dem Sinn nach zulässig, aber noch auf keinem Zweig angepasst. Statt nur `[82]`/`[87]` im Klartext sollte der Fall verlangen, dass während der Frage **beide** Werte in
`felder.weightKg.live` stehen. So lief er hier.

**Eigene Zufallsläufe** (Nachbau): 7650 mit der mitgelieferten Regel, Saaten 61200000, 61300000, 61400000 (je 150) und 62000000, 62100000, 62200000 (je 2400). Ohne Meldung 7645.
Die fünf Meldungen: ZL und ZP je einmal, dazu dreimal Eigenheiten des Prüffalls: Der Speicher war gesperrt und die Löschung schon am Gerät abgewiesen (62001975, 62201261); zwei Geräte
trugen unabhängig dieselbe Zahl ein (62102217). Vier der fünf Saaten melden an `36aaefb6` dasselbe.

**Eingebaute Fehler:** A, F und J, die vorher niemand bemerkte, fallen jetzt je durch einen Kernfall auf, ebenso ein neuer (geräumter Zweifel geht trotzdem hinaus).

**Nicht geprüft:** alle Prüffälle des Zweigs mit gebauter App, Migration B am echten Stapel, Safari und Firefox, lange Laufzeit.

## SRV-1, App-Teil `cloud/srv-1-app` @ `6758f6a72`, dann `0b8a24213`: SV-a und SV-b behoben, Ja

`fremdpruefung-srv1-app` SA1 bis SA6 und alle `freigabe-*` mit gebauter App 57 von 57, die eigenen eingerechnet (ein Fall erst allein grün, unter Last war die Zeit um). Die eigenen Lagen: neu freigegeben zwischen
Lesen und Beenden, eindeutig von der App beendet, eigener Rückzug ohne Netz. Es kommt zur Ruhe, und der Hinweis behauptet nur, was sicher ist. Neuer Text in 8 Sprachen vorhanden, Sprach- und
Typprüfung ohne Befund. `0b8a24213` schliesst TW-b (gelöscht, dann ins Team gewechselt): Ohne Einwilligung im neuen Bestand und mit eigener Vormerkung endet die Freigabe.
**Nicht geprüft:** echter Server, `alte-app.real.ts` A3 (erwartet bei verlorener Antwort noch den Wortlaut mit Grund und ist anzupassen).

## Trainerfreigabe TRF-1 `cloud/b-trainerfreigabe` @ `98706272`: Vorauswahl, Nachweis und unklarer Bestand stimmen, ein Fund, noch Nein

| Nr. | Schwere | Mangel | Nachstellen |
|---|---|---|---|
| TRF-a | **mittel bis schwer, still**, beim Puls Art. 9 | Jeder Haken schickt alle vier Freigaben mit, so wie sie beim Öffnen standen. Wer den Puls auf einem anderen Gerät widerrufen hat und hier bei offener Seite nur «Sätze» **ausschaltet**, gibt den Puls damit wieder frei. Ebenso «Sätze» durch «Dauer und RPE» und umgekehrt. Der Nachweis hält das als neue Einwilligung mit Textfassung fest. Zwischen Puls und «Dauer und RPE» bestand das schon vorher; mit «Sätze» ist es neu, weil der Schalter bisher allein gesendet wurde | `fremdpruefung-trf1`, 4 rot |

Ansatz: `null` heisst schon bei «Sätze» «dazu nichts gesagt». Dasselbe für alle vier, gesendet wird nur der berührte Haken; «erledigt» aus nimmt weiter alles mit.

**Hält** (Migration im vollen Schema des lokalen Stapels, in einer Transaktion mit Rückabwicklung, zweimal eingespielt): Vorgabe «aus»; Annehmen gibt keine Sätze frei; unklarer Bestand für den
Trainer unsichtbar und nicht gelöscht; Trainer kann weder bestätigen noch den Nachweis lesen; Rechte wie vorgesehen; Kontolöschung nimmt den Nachweis mit. Mit dem Entwurf von **Migration B**
gelingt der Widerruf auch, während das Trainerkonto gelöscht wird. Mitgeliefert: Datenbank- und Bildschirmfälle, Zuweisung, Kalender, Recht grün (zwei Fälle erst allein, unter Last war die Zeit
um), 8 Sprachen und Typprüfung ohne Befund. **Nicht geprüft:** Rechtstext durch einen Menschen, `npm run security`.

## Abgleichkern, Nachprüfung am Endstand `7336d5547` (Produktcode gleich `a044ecf4d`) und am zusammengeführten Stand `5de3852d8`: L1d und H2 behoben, kein offener Verlustfall in den Läufen

| Gegenstand | Ergebnis |
|---|---|
| L1d | behoben. Neben den alten Fällen vier Nachbarlagen (`fremdpruefung-l1d`): gemischte Antworten je Person, Neuladen bei offener Frage, zwei Geräte zugleich, nur eine Person. Gegenprobe: Eine ordentlich gelöschte Person geht weiter ohne Frage. Nur im Nachbau |
| H2 | behoben, auch mit stehender Uhr (`KYDON_GLEICH=1`, 8 von 8). Nur im Nachbau |
| Echter Stapel **ohne** Migration B, Stand `5de3852d8` | TD 4, tag-abbruch 10, `abgleich.real.ts` 12, 15, 17, 17b, 18b, 19, 20b, 20c, 20d, 21, 21b, 22, `drei-geraete` 5: alle grün mit den Erwartungen aus `cloud/p0-a2-stapelfaelle`. Halbe Kontolöschung 17 grün, 3 übersprungen; statt der Löschfunktion liefen ihre beiden Datenbankschritte |
| Angepasste Stapelfälle | zulässig. 12 und tag-abbruch verlangen jetzt beide Werte in der Liste des Tages, das ist strenger als vorher. Mit der alten Erwartung sind 12, 20c und 20d rot |
| Seitenfälle des Abgleichs mit gebauter App, `7336d5547` | 272 von 274 |

**Zwei rote Prüffälle, kein Fehler der App:** `sync-besitz:117` und `:139` sind an beiden Ständen wiederholbar rot, obwohl die Übergabe 401 von 401 meldet. Ursache ist die Prüfhilfe `changeHere` in
`tests/syncServer.ts`: Sie liest die kurz gespeicherten Tageslisten, ohne sie auszupacken, und trägt die Änderung dadurch falsch ein. Mit `unpackAthletes` davor sind alle 18 Fälle grün.

**Eigene Zufallsläufe am Endstand** (Nachbau): 9200, davon 9190 ohne Meldung und **keiner mit Verlust**. Saaten 71000000, 71100000, 71200000 (je 2400) an `7336d5547`; 72000000, 72100000 (je 1000) an `a044ecf4d`
mit dem berichtigten Prüfer. Jede Meldung wurde verfolgt:

| Saat | Hergang |
|---|---|
| 71000830, 71200229, 71200484, 71200552, 71200877 | Die Seite schloss mitten im Löschen, die Person war nie weg. Der berichtigte Prüfer meldet nichts mehr |
| 71101753, 71200659 | Der Schlafwert steht auf den Geräten weiter; nur im Konto fehlt er, weil dort die Einwilligung fehlt |
| 71001905 | Ein Gerät hatte den Wert gesehen und geändert, das andere behielt nur den unveränderten alten gegen eine Löschung |
| 72000605 | Zwei Geräte trugen unabhängig dasselbe ein, geleert wurde nur der eine Eintrag |
| 71200183 | ZP, leere Rückfrage, geht von selbst weg |

Dazu an `64360b4f` 800 Läufe mit verschärfter Regel (Saaten 63000000, 63100000): eine Meldung, wieder ZP.

**Eingebaute Fehler** an `64360b4f`: zehn eigene, alle bemerkt. Einen davon bemerkte nur `fremdpruefung-nachfolge` (NP); die Datei liegt inzwischen auch auf dem Zweig.

**Nicht geprüft:** die übrigen Teile der Zusammenführung (Kasse, Löschfunktion, von Hand gelöste Konflikte), L1d und H2 am echten Stapel, Migration B am echten Stapel, Safari und Firefox. Das ist keine Abnahme.

## Trainerfreigabe TRF-1, Nachprüfung an `53094dfef`: TRF-a behoben, Ja

Gesendet wird nur der berührte Haken, der Server ergänzt den Rest aus seinem Stand. Im vollen Schema des lokalen Stapels: Puls aus und danach «Sätze» aus vom alten Bildschirm lässt den Puls aus; Einschalten ohne
«erledigt» wirkt nicht; «erledigt» aus nimmt alles mit; der Nachweis nennt nur, wozu sich jemand geäussert hat. Auch mit dem Entwurf von Migration B. `fremdpruefung-trf1`, `trainerfreigabe`, Zuweisung, Kalender und Recht
mit gebauter App 74 von 74, 8 Sprachen ohne Befund. **Nicht geprüft:** Rechtstext durch einen Menschen, `npm run security`.

## Kontowechsel `cloud/p0-kontowechsel` @ `44650b0b` (ZN-a bis ZN-d): Ja. @ `8b12445a` (TW-a): Nein, neuer Fund TW-c

**ZN-a bis ZN-d** sind behoben: `fremdpruefung-nachloeschung` und `geloescht-zweitschriften` grün, die Erwartungen unverändert. Die neuen Grenzen (eine Sicherung kann auch ohne Änderung entstehen) stehen in `docs/offen.md`.

**TW-a** ist behoben, solange der eigene Bestand beim Beitritt zurückbleibt: `health-team`, TW6 und die eigenen Lagen NW4, NW5 grün. `freigabe-eintrag:139`: Die Anpassung ist zulässig; die Freigabe endet weiter, nur der Hinweis
erscheint erst wieder bei der eigenen Person.

| Nr. | Schwere | Mangel | Nachstellen |
|---|---|---|---|
| TW-c | **schwer, still, Art. 9, neu durch `8b12445a`** | Wer seinen Bestand beim Beitritt **mitnimmt** (`kydon.team.carry`), ist im Team selbst «athlete-1». `rowId` hält ihn trotzdem für jemand anderes. Sein Widerruf im Team trifft die alten Zeilen nicht: Die Befunde bleiben auf dem Server, eine laufende Freigabe an die Trainerin läuft weiter, und nach der Rückkehr sind Befunde **und Einwilligung** wieder da. Ein im Team gelöschter Befund kommt ebenso zurück. Mit und ohne eigene erste Person im Team | `fremdpruefung-teambestand` NW2, NW3, NW7: fünf rot; an `44650b0b` alle fünf grün |

Ansatz: Nicht der Bestand entscheidet, ob «athlete-1» jemand anderes ist, sondern ob er mitgenommen wurde.

**Trifft TW-a auch die ausgelieferte Fassung `main` (`fcb5f5c8d`)?** Nachgestellt mit dem echten Code aus `main` und nachgebautem Server:

- Löschen und Widerruf der ersten Person des Teams löschen **keine** eigenen Gesundheitszeilen. Der Grund ist selbst ein Fehler: Geholt wird nur, was jünger ist als der letzte Abgleich, als gelöscht gilt nur, was
  älter ist. Damit trägt die ausgelieferte Fassung **nie** eine Löschung oder einen Widerruf zum Server.
- **Ja** beim Einwilligungsstand: Schon ein Gesundheitsabgleich im Team (von Hand, unter «Gesundheit») überschreibt die eigene Einwilligung auf dem Server mit dem Stand der dortigen ersten Person, also leer oder widerrufen.
- Beim Umstieg auf die neue Fassung bleiben die Befunde in beiden Lagen erhalten (NW6). Nach einem Widerruf im Team steht die eigene Einwilligung danach als widerrufen da.

Mit gebauter App (`8b12445a`): Freigabe, zwei Reiter, Rückfrage, Kontobindung, Zweitschrift, Teams und Startpaket 151 grün, 5 übersprungen. Typ- und Sprachprüfung ohne Befund. **Nicht geprüft:** echter Stapel, `npm run security`.

**Angepasste Stapelfälle** (`cloud/p0-a2-stapelfaelle`): Y6 gelesen und gelaufen. Dass nur noch C antwortet, ist richtig, denn nach der Tagesregel steht die Frage auf jedem Gerät. Bei «server» lässt der Fall offen, welcher der beiden
anderen Werte gilt; das ist vertretbar, weil alle drei Geräte denselben zeigen müssen.

## Zusammenführung `cloud/p0-a2-integration` @ `5de3852d`, Serverteil und Konflikte: Nein, zwei Stände fehlen

Lokaler Stapel mit echter Datenbank und echtem Anmeldedienst; die Funktionen liefen in Node (`scripts/fremdpruefung/torwart.mjs`), weil die Edge-Laufzeit hier fehlt. Zahlungsanbieter nachgestellt.

| Nr. | Schwere | Mangel | Nachstellen |
|---|---|---|---|
| INT-1 | **hoch** | **Die Kasse ist die alte.** Enthalten ist `02971b1f`, nicht das abgenommene `97fee6d5`. K1 bis K6 sind wieder offen: Wer zwei Abos hatte, zahlt ohne Zugang (K1, K2), das Kundenportal öffnet den falschen Kunden (K6), Sackgasse bei `unpaid` (K4), Kauf scheitert bei gelöschtem Kunden (K5) | `kasse-echt.mjs`: 9 nicht erfüllt, an `97fee6d5` 0 |
| INT-2 | **hoch, Übergangszeit** | **KL-1 `4fb61e28` fehlt.** Käufe aus der ausgelieferten Kasse haben keinen gekennzeichneten Kunden. Löscht so jemand sein Konto, bleibt die offene Kasse zahlbar und ein eben bezahltes Abo läuft weiter, die App meldet «gelöscht». Wird KL-1 zuerst ausgeliefert, nimmt dieser Stand die Behebung wieder zurück | `kl1-echt.mjs` E9, E17, E18: Abo `active`; an `4fb61e28` `canceled` |
| INT-3 | leicht | Aus demselben Grund: Beim späten Nein steht der Vermerk `account_deleted` trotzdem im Protokoll, und die Antwort nennt ein schon beendetes Abo nicht | E6 |

`97fee6d5` lässt sich ohne Konflikt übernehmen; an dieser Probe ist die Kasse wieder ganz erfüllt. KL-1 braucht Handarbeit in den gemeinsamen Dateien.

**Hält:** Löschen mit Team, halber Abbruch, zwei Fenster, verlorene Antwort, Fehler des Anbieters, fremde Kennung (E1 bis E5, E7, E10 bis E12); die Kasse aus dem zweiten Fenster (E15) ist besser als bei KL-1.

**Von Hand gelöste Konflikte:** Zeilen beider Seiten verglichen, die in der Zusammenführung fehlen. Alle sind umgeschrieben, keine verloren. 194 Seitenfälle grün (Bezahlen, Löschen, laufende und vergessene Einheit, Beschwerden, Team). Nur gelesen, nicht
nachgestellt: Scheitert in `saveForgotten` die Sicherung der zweiten Einheit (Trainer, volles Gerät), beginnt der nächste Anlauf wieder bei der ersten.

`npm run security`: TRF-1 `53094dfe` und dieser Stand ohne Fehler; die Paketprüfung nennt 4 mittlere Meldungen, die Schwelle ist «hoch». **Nicht geprüft:** Dateiablage (E13), echte Edge-Laufzeit, Zusammenspiel mit `begin_account_deletion` (Migration B).

## Kontowechsel @ `d1a57039` (Behebung TW-c): Nein, TW-d fehlt noch

**TW-c ist behoben.** NW1 bis NW7 grün, dazu Zweitgerät (vor, nach und erst im Team), aus dem Team gelöscht und erneut mitgenommen (TW3), Cem kommt nach Adas Löschung (TW1). Eigene Zufallsreihe mit zwei Geräten, Beitritt, Austritt,
Löschen und Widerruf (`fremdpruefung-teamzufall`): **1150 Läufe, kein Befund** (150 ab Saat 1, je 500 ab 1001 und 2001). Dieselben ersten 150 Läufe: 88 rot an `8b12445a`, 54 an `44650b0b`. Nicht Gesendetes liegt nach dem Wechsel als Sicherung da.

| Nr. | Schwere | Mangel | Nachstellen |
|---|---|---|---|
| TW-d | **hoch, still, Art. 9** | Benennt jemand die mitgenommene Person im Team um (die Trainerin schreibt «Ada M.»), erkennt ein zweites Gerät sie nicht: Ihre Befunde fehlen dort, und **ihr Widerruf dort lässt die Zeilen auf dem Server stehen**. `docs/offen.md` nennt das nur für Personen ohne gemeinsamen Eintrag. Verglichen wird aber das Dokument, und dort stehen Einheiten, Tagebuch, Entscheidungen und Mahlzeiten nicht (`stripSeries`). Wer nur trainiert, hat also nie einen gemeinsamen Eintrag | TW4, beide Lagen rot, auch mit gemeinsamer Einheit; an `44650b0b` beide grün |
| TW-e | mittel, selten | `self` wird nie nachgeprüft. War Ada im Team «athlete-1», wird dort gelöscht, und ein Mitglied, das vor der Löschung angelegt wurde, belegt den Platz, zeigt Adas Gerät **ihre Befunde bei diesem Menschen**. Ein Widerruf für ihn träfe nach dem Quelltext ihre Zeilen | TW1 «vor der Löschung angelegt» |

Ansatz: Für TW-d genügt der Anlagezeitpunkt samt Einträgen aus den Zeitreihen, oder die Kennung reist mit dem Konto; ohne sichere Antwort sollte der Gesundheitsabgleich ruhen und das sagen, statt weiterzulaufen. Für TW-e: vor jedem Lauf
prüfen, ob unter `self` noch dieselbe Person steht.

Kein Mangel, zur Kenntnis: Steht zur eigenen Person noch die Frage «im Team gelöscht» offen, wird ein Widerruf erst nach der Antwort gesendet (TW3).

**Startpaket:** 1 536 345 Byte = 1500,3 KB. `loading.spec.ts` ist nur grün, weil es rundet; der nächste Zusatz macht es rot. Seitenfälle 131 grün, 5 übersprungen. Die neue Abfrage (`document->>createdAt`) antwortet am echten lokalen Server
richtig: Mitglieder sehen die Zeile, Fremde nichts. **Nicht geprüft:** der ganze Ablauf am echten Stapel.

## Zusammenführung @ `d9d67c59`: INT-1 bis INT-3 behoben, neu GZ-1 im Kern

**Berichtigung:** Die Endmeldung «0 offene Verlustfälle, 9200 Zufallsläufe ohne Verlust» gilt nicht mehr. **Offen ist 1 (GZ-1).** Er steckt wiederholbar schon in `a044ecf4d` und `5de3852d`; die früheren Reihen trafen ihn nicht.

| Nr. | Schwere | Mangel | Nachstellen |
|---|---|---|---|
| GZ-1 | **hoch, still, Art. 9** | Ging beim Anlegen einer Gesundheitsangabe eine Uhr vor (zehn Minuten genügen), liegt ihr Stempel in der Zukunft. `later` (`healthConsent.ts`) gibt jeder Änderung «letzter Stempel + 1 ms», auf jedem Gerät denselben. A schreibt 101, B 102. Ändert oder löscht A danach noch einmal, hält `knewRow` (`bothVersions.ts`: `version === last.mine`) die Fassung von B für die bekannte. 102 ist überall weg, ohne Sicherung, der Lauf meldet «ok» | `fremdpruefung-stempel`: 4 rot, Gegenprobe mit richtiger Uhr 2 grün. `gesundheit-zufall` Saaten 70082, 80187, 80228, 80296 |

Belegt: Bekommt der Folgestempel probeweise einen zufälligen Abstand, sind alle vier Saaten und alle sechs festen Fälle grün. Das ist der Nachweis der Ursache, kein Vorschlag. Ansatz: Gleicher Stempel gilt nur als bekannt,
wenn auch der Inhalt gleich ist.

| Punkt | Urteil | Beleg |
|---|---|---|
| INT-1 Kasse | behoben | `97fee6d5` ist enthalten, `kasse-echt` am lokalen Stapel: 0 verletzt |
| INT-2 KL-1 | behoben | `4fb61e28` ist enthalten, Sperre `begin_account_deletion` erhalten. `kl1-echt`: E9 beendet, E17 bei 150 und 1999 fremden Kassen geschlossen, bei 2001 sauberes Nein ohne Löschung, E18 beendet |
| INT-3 Vermerk | behoben | E6: Antwort 409 mit `subscriptions_ended`, kein Vermerk, Konto und Daten da; die App sagt es |

520 Seitenfälle grün, 10 übersprungen; `npm run security` Ausgang 0; Startpaket 1497,9 KB. Eigene Reihen am Stand: 480 (Y1) und 300 Saaten `sync-zufall` ohne Befund; `gesundheit-zufall` 400 Saaten «alle Geräte ändern» mit
3 Verlusten, alle GZ-1. Dessen Lagen «Widerruf» und «nur ein Gerät» liefen in die Zeitgrenze und zählen nicht.

**Prüffälle:** Die Anpassungen sind zulässig, eine nur mit Vermerk: B3b («nach halber Löschung weiter genutzt») ist ohne Migration B jetzt als erwartet rot markiert. Dort bleibt der Abgleich aus, bis ihn jemand von Hand einschaltet. Der Fall
verlangte das vorher auch ohne B; es spricht dafür, Migration B vor der App einzuspielen. **Mein Massstab** in `fremdpruefung-zufall` hatte eine Lücke (Saat 70236): Ein gefragtes und bewusst verworfenes Feld zählte als still verloren, wenn die andere
Seite dort nie etwas hatte. Berichtigt.

Bekannte Reste unverändert: KL-g (E16), Dateiablage und echte Edge-Laufzeit nicht geprüft. `srv-1-app` und der Kontowechsel sind nicht enthalten.

## Voller Gerätespeicher @ `311457a9e` mit `umbau-speicherrand` `0f092181c`: Ja mit Rest

Geprüft als eigene Zusammenführung der beiden Zweige, in `adoptExternal` erst `adoptData`, dann `noteSaved`; sonst kein Konflikt.

| Beleg | Ergebnis |
|---|---|
| Mitgelieferte und benachbarte Fälle (Gruppentest, Kiosk, Testtag, Zweitschrift, `r11Performance`, `loading`) | 199 grün, 1 übersprungen |
| Eigene Zufallsreihe: voll, frei, neu laden, berichtigen (`fremdpruefung-speichervoll`, Saaten 1 bis 6 und 101 bis 160) | 66 Läufe ohne Befund: «gespeichert» stand genau dann da, wenn der Wert auf dem Gerät lag |
| Zweimal neu geladen bei vollem Speicher (SV1), zweites Fenster speichert (SV2), Demo (SV4) | grün |
| Typprüfung, `npm run security`, `checkLocale` | ohne Befund; Startpaket 1496,0 KB |

| Nr. | Schwere | Mangel |
|---|---|---|
| SV-a | mittel, selten | Das zweite Fenster übernimmt den ungesicherten Wert (41) aus der Zweitschrift, trägt ihn aber nicht in `failedRef` ein. Wird er dort zu 42 berichtigt, stehen danach **41 und 42** im Bestand. Die Naht zwischen beiden Zweigen: Der Weg beim Neustart füllt `failedRef`, der über `onBackupNewer` nicht (SV3, auch wenn beide Fenster voll sind) |

**Noch nicht mit dem neuen Kern vereinbar.** Gegen `d9d67c59` gibt es Konflikte in `AppDataProvider`, `GroupTestScreen` und `KioskScreen`; `umbau-speicherrand` ist dort schon enthalten. Aus dem Quelltext, nicht ausgeführt: `commitStore` antwortet im neuen Kern auch dann
`false`, wenn der Bestand einem anderen Konto gehört. `if (count === 0) return` im Gruppentest überspringt dann `setWaiting`, der Entwurf bliebe trotz Sicherung stehen und liesse sich ein zweites Mal speichern; `failedRef` hielte die Abweisung für einen vollen Speicher. Die
zusammengeführte Fassung muss «Speicher voll» von «abgewiesen» trennen und wird neu geprüft.

Nicht geprüft: echte Geräte mit wirklich voller Quote ausser den Fällen in `r11Performance`, WebKit.

## Kontowechsel @ `4746ae01` (Behebung TW-d, TW-e): Nein, TW-f offen

**TW-d und TW-e sind in den gemeldeten Lagen behoben**: TW1 bis TW4 grün. Die Zufallsreihe `fremdpruefung-teamzufall` lief 1150-mal ohne Befund, davon 400-mal mit `KYDON_NAMEN=1` (neu: die Trainerin benennt zwischendurch um).

**Der Anlagezeitpunkt bleibt aber nicht gleich.** Führt der Abgleich im eigenen Bestand zwei Stände derselben Person zusammen, gilt danach der frühere (`mergeDocuments`, `syncMerge.ts:454`). Das geschieht, wenn jemand zwei Geräte schon vor der ersten
Anmeldung benutzt hat. Der Satz in `docs/offen.md`, er reise mit der Person und bleibe, stimmt darum nicht.

| Nr. | Schwere | Mangel | Nachstellen (`fremdpruefung-anlagezeit`) |
|---|---|---|---|
| TW-f | **hoch, still, Art. 9, Rest von TW-d** | Handy im Team mitgenommen, der Rechner desselben Kontos hatte einen eigenen, früher angelegten Bestand. Im Konto steht danach der frühere Zeitpunkt, im Team der spätere. Der Rechner hält «niemand» für die Antwort: Der Abgleich ruht **nicht** und sagt nichts, ihre Befunde fehlen dort, und ihr Widerruf dort lässt die Zeilen auf dem Server | AZ1 «rechner früher angelegt», beide Reihenfolgen rot; ebenso an `d1a57039` |
| TW-g | mittel, selten, **neu durch `4746ae01`** | Die Trainerin meldet ein zweites, früher begonnenes Gerät an; ihr eigener Zeitpunkt wird früher. Ein Mitglied hält ihre erste Person jetzt für jemand anderes (`bornAnew`): Seine noch nicht gesendete Einheit kommt nicht an, sondern liegt ohne Frage in einer Sicherung, die sie als gelöschte Person führt | AZ3 «Mitglied» rot; an `d1a57039` und `44650b0b` grün |
| TW-h | leicht | Nach Heimkehr und zweitem Beitritt steht sie im Team doppelt | AZ2 rot, auch an beiden Vorständen |

Ansatz: Der Zeitpunkt darf beim Zusammenführen nicht verloren gehen, oder die Person trägt ein eigenes, unveränderliches Merkmal. «Niemand gefunden» ist nur dann eine sichere Antwort, wenn auch kein früherer oder späterer Stand derselben Person bekannt ist; sonst ruhen.

**Prüfhelfer `person()`: zulässig.** Die App gibt jeder Person einen eigenen Zeitpunkt, der alte Helfer allen denselben. Mit dem alten Helfer sind an `4746ae01` 21 Fälle rot (`health-mitgenommen` 15, `health-team` 5, `fremdpruefung-teambestand` 1):
Ada und Bea sind dort im selben Augenblick angelegt, die App hält sie nicht sicher auseinander und ruht. Das ist die vorsichtige Seite und kommt nur bei Personen aus demselben sehr alten Bestand vor. Keine Erwartung wurde gelockert. Er verdeckt aber TW-f: Dieselbe Kennung mit demselben Namen bekommt auf jedem Gerät denselben Zeitpunkt.

Kein Mangel: Ein nur geöffnetes, leeres zweites Gerät verschiebt den Zeitpunkt nicht (AZ4 grün).

Übrige Fälle: ohne Browser 725 grün, ein Abbruch wegen Speichermangel meiner Umgebung (`sync-verschraenkt:88`, allein wiederholt grün). Mit gebauter App 72 grün, rot nur `sync-besitz:139`, bekannt. Typen, Sprachen, `npm run security` ohne Befund. **Nicht geprüft:** echter Stapel.

## Körperwerte, Profil und GZ-1 @ `f91d8043`: Datenlogik Ja, Einbau noch Nein

**GZ-1 ist behoben.** Alles gegen den nachgebauten Server, also keine Abnahme.

| Beleg | Ergebnis |
|---|---|
| `fremdpruefung-stempel` | 6 von 6 grün, vorher 4 rot |
| `gesundheit-zufall`, Saaten 70082, 80187, 80228, 80296 | grün, vorher still verloren |
| `gesundheit-zufall`, neue Saaten: «alle Geräte» 300 ab 300001, «Widerruf» und «nur ein Gerät» je 120 ab 310001 | ohne Befund |
| `fremdpruefung-zufall` Y1, 700 Läufe ab 300001 | ohne Befund |
| `fremdpruefung-zuruecksetzen` (neu): drei Geräte setzen Gewicht, Körpergrösse und Notiz ständig auf Bekanntes zurück, je 400 Läufe ab 1000 | nichts Ungesehenes still überschrieben |
| `sync-kennung`, `bekannte-reste`, Zurückspielen, zwei Fenster, `security` | grün |

| Nr. | Schwere | Offen |
|---|---|---|
| KP-1 | Einbau gesperrt | Startpaket 1521,9 KB, Grenze 1500 (`loading` rot); `d9d67c59` hatte 1497,9 |
| KP-2 | niedrig, nur Prüffall | `r11Performance` «Auswahl, die man gleich zurücknimmt» zweimal rot: Das Zurücknehmen vergibt eine neue Kennung, der Text ist nicht mehr wortgleich. Ohne diese Vorbedingung sind beide grün, das Verhalten stimmt. Den Fall anpassen, nicht streichen |
| KP-3 | hoch, still, vom Schreiber selbst benannt | Messergebnis und Trainingseinheit: geändert und zurückgesetzt, daneben ohne Netz geändert, dann gilt das Letzte ohne Frage (`reste-datensaetze`) |

Berichtigt: Die Fassung von `fremdpruefung-zufall` auf diesem Zweig war veraltet; ihr fehlte der sofortige Abgleich nach einer Antwort. Darum blieben scheinbar Fragen offen, auch in `d9d67c59`. Jetzt steht hier die richtige.

## Kennung je Eintrag `cloud/p0-a5-koerperwerte` @ `d304e49e`, zweite unabhängige Prüfung: kein Verlust gefunden, wegen KE noch Nein

Alles am nachgebauten Server, also keine Abnahme. GZ-1 war nicht Gegenstand. Schwerpunkt: Verliert jemand still etwas, wenn Werte wiederkommen, und was verlässt ohne Einwilligung das Gerät?

| Beleg | Ergebnis |
|---|---|
| `fremdpruefung-koerperwerte` KW (neu, eigene Buchführung): Körperfett, Gewicht, Grösse, Ruhepuls, Notiz, Name, Planname, Erledigung auf drei Geräten; allein, mit Trainerin ohne Einwilligung, mit wechselnder Einwilligung | 890 Läufe, kein stiller Verlust, keine überflüssige Frage. Vorstand `a617c6f8`: 49 von 60 Läufen rot |
| KM ganzer Messtag gelöscht und neu eingetragen (4 Fälle), KF Schmerz zurückgenommen und wieder angekreuzt, dann Widerruf | grün, am Vorstand rot |
| `sync-zufall`, Saat 970043 und 60 Läufe ab 3300000 | grün |
| Zehn Dateien mit gebauter App (alte Bestände, alte App, Sicherung, Konflikte, Profil) | 176 grün, 2 rot (KG und das Startpaket, siehe KP-1), 1 übersprungen |
| Typen, `npm run security` | ohne Befund |

| Nr. | Schwere | Mangel | Nachstellen |
|---|---|---|---|
| KE | **mittel, Art. 9, neu durch das Paket** | Ohne Einwilligung kreuzt jemand an einer Erledigung nur «Schmerz» an oder trägt nur den Puls ein. Die Werte bleiben auf dem Gerät, aber die neue Kennung geht ins Konto (`trainingBlocks[].eintrag`, mit Einheit und Tag). Weil sich sonst nichts ändert, ist daran zu sehen, dass zu diesem Training etwas Gesundheitsnahes eingetragen wurde. `athleteWithoutSensitive` nimmt die Kennungen bei Profil und Körperwerten heraus, bei den Plänen nicht | KE «Schmerz» und «Puls» rot, am Vorstand grün; ebenso rot an `6b205898` |
| KG | Prüffall | Vier neue Felder `eintrag{}` waren nicht eingeordnet, die Wache dagegen rot. In `6b205898` nachgeholt | `abgleich-felder:62` |

Zu KE gehört eine Abwägung: Die Erledigung ist ein einziges Feld. Lässt man die Kennung weg, darf das Zurücknehmen und Wiedereintragen der Dauer daneben nicht wieder still untergehen.

**Nicht geprüft:** echter Stapel; verlorene Antworten nur über `sync-zufall`.

## Kennung je Datensatz `cloud/p0-a5-koerperwerte` @ `6b205898` (Messergebnisse, Training, alles Übrige als Ganzes): KP-3 mit Einwilligung behoben, ohne Einwilligung zwei Funde, noch Nein

Alles am nachgebauten Server, also keine Abnahme.

| Beleg | Ergebnis |
|---|---|
| `fremdpruefung-datensaetze` DZ (neu, eigene Buchführung): Messergebnis, Einheit, Mahlzeit, Entscheidung, Termin auf drei Geräten, mit Löschen und Zurückholen; Saaten 1001 bis 1400, mit Trainerin 5001 bis 5200 | 600 Läufe, kein stiller Verlust, 25 überflüssige Fragen. Vorstand `f91d8043`: 34 von 60 Läufen rot |
| `fremdpruefung-koerperwerte`, 30 Läufe | grün bis auf KE |
| `abgleich-felder` | grün, KG behoben |
| `alteAppAktualisiert`, `fassungswechsel`, `loading` mit gebauter App | 57 grün, 1 rot (Startpaket, KP-1), 1 übersprungen |
| `npm run security`, Typen | ohne Befund |

| Nr. | Schwere | Mangel | Nachstellen |
|---|---|---|---|
| MT-1 | **mittel, still, Rest von KP-3** | Ohne Einwilligung bleibt die Kennung bei einem Termin mit Tagesform und bei einer Entscheidung mit gesundheitsnahem Anlass zurück, und `matches` fällt auf den Inhalt zurück. Notiz geändert, übertragen, zurückgestellt; daneben ohne Netz geändert: Die andere Fassung gilt überall, ohne Frage | DR (Einwilligung false) zweimal rot; mit Einwilligung grün |
| MT-2 | **mittel, Art. 9, neu durch das Paket** | Das Fehlen verrät dasselbe. Wird ein Datensatz mit Tagesform oder solchem Anlass geändert, steht er im Konto ohne Kennung, jeder andere geänderte mit einer. Wer das Konto liest, erkennt daran, welche Datensätze Gesundheitsnahes tragen | DS zweimal rot, am Vorstand grün |
| MT-3 | leicht | Hier gelöscht und wortgleich wieder angelegt, dort inzwischen gelöscht: Der neue Eintrag geht ohne Frage. Der Löschende kannte genau diesen Inhalt; so gewollt (`asKnown`), aber gegen den Satz, eine Rückkehr sei eine Eingabe | DZ zählt es, wertet es nicht |

**KE, MT-1 und MT-2 haben dieselbe Ursache:** eine einzige Kennung für Reisendes und Zurückgehaltenes. Vorschlag: Die Kennung, die reist, gilt nur für den Teil, der reisen darf, und eine rein gesundheitsnahe Eingabe ändert sie nicht. Für den zurückgehaltenen Teil steht eine zweite nur auf dem Gerät.

**Unverändert offen:** KP-1 (Startpaket, hier 1523 KB). **Nicht geprüft:** echter Stapel; verlorene Antworten in dieser Reihe.

## Nachprüfung Kontowechsel, `ccabc333` (24.12.): Nein

Nachgestellter Server, erfundene Daten; der echte Supabase-Stapel ist nicht geprüft. Seitenfälle, Startpaketgrösse und
`npm run security` habe ich an diesem Stand nicht selbst laufen lassen.

**TW-f, TW-g, TW-h sind behoben:** AZ1 bis AZ4 in unveränderter Fassung grün, dazu 400 Zufallsläufe im Team (Saaten ab
110001 und ab 160001, die zweite Reihe mit `KYDON_NAMEN=1`) ohne Befund. Die Ergänzungen an `tests/syncServer.ts` bilden
zwei neue Abfrageformen nach und lockern nichts; ob der echte Dienst sie gleich beantwortet, ist offen.

**TW-j, hoch, still, NEU (AZ5 «Rechner zuerst»): Zwei Menschen werden im Team zu einem.** `learnBirths` übernimmt den
Zeitpunkt der ersten Person des eigenen Kontos für die eigene Person im Team, ohne dass beide einen gemeinsam haben. Ablauf:
Ada ist mitgenommen, der Rechner hat danach kein Netz. Das Handy verlässt das Team, dort wird Cem angelegt und Ada gelöscht.
Bea meldet ein schon benutztes Gerät an und beantwortet die Rückfrage mit «behalten»; sie steht nun als `athlete-1` im
eigenen Konto. Zurück im Team gleicht zuerst der Rechner ab: Ada trägt danach dauerhaft Beas Zeitpunkt. Nimmt das Handy Bea
mit, gilt sie als Ada: Beas Einheit steht bei Ada, Bea fehlt im Team. An `4746ae01` bleiben beide getrennt. Der Weg ist
selten. Vorschlag: nur übernehmen, wenn das Dokument im Konto mindestens einen bekannten Zeitpunkt trägt. Zu klären ist dabei
der Fall, dass das eigene Konto erst nach dem Mitnehmen von einem zweiten Gerät erfährt (`anlagezeiten.spec.ts`): Dort gibt
es ebenfalls keinen gemeinsamen Zeitpunkt, und aus den Daten allein ist er von AZ5 nicht zu unterscheiden. Dann fragen oder ruhen.

**TW-i, mittel, Art. 9, nicht neu (AZ5, alle drei Fälle):** Im selben Ablauf zeigt der Rechner Beas Befund bei Ada, auch an
`4746ae01`. `self` bleibt gültig, obwohl unter `athlete-1` im eigenen Konto inzwischen jemand anderes steht. In meiner
Prüfung von `4746ae01` hatte ich das nicht gefunden.

**`sync-zufall`, Saat 23: ein echter stiller Verlust, kein Fehler des Prüffalls.** Auf Gerät A steht eine unbeantwortete
Rückfrage, der eigene Wert war nie im Konto. Gerät B löscht die Person. Beim nächsten Abgleich verschwindet sie auf A samt
dem Wert und der Frage, ohne Rückfrage und ohne Sicherung. Ohne offene Rückfrage fragt A richtig nach.
`fremdpruefung-offene-frage.spec.ts` (OF):

| Stand | Körperwert | Notiz | Profil | Messergebnis | Einheit |
|---|---|---|---|---|---|
| `d1a57039`, `4746ae01`, `ccabc333` | rot | rot | rot | rot | grün |
| `f91d8043`, `6b205898` | grün | grün | grün | grün | grün |

Der Fehler ist also älter als der Kontowechsel und auf dem Zweig `cloud/p0-a5-koerperwerte` nicht mehr da. Nach dem
Zusammenführen müssen Saat 23 und OF grün sein.

**Beim Zusammenführen:** Der Schemaschritt geht hier von 53 auf 57. Er muss danach bei 56 beginnen, sonst kann ein
Bestand der Fassung 53 die Schritte 54 bis 56 überspringen (aus dem Quelltext geschlossen, nicht nachgestellt).

## Endstand Kennungen, `97e5a7a2` (24.12.): Nein

Geprüft am nachgestellten Server mit erfundenen Daten. **Der echte Supabase-Stapel ist nicht gelaufen.** Der Kontowechsel
(`ccabc333`) ist in diesem Stand nicht enthalten; TW-i und TW-j sind hier also nicht beurteilt.

Gegenüber `6b205898` ändert sich am Produktcode nur `src/domain/entryStamps.ts`: Neue Datensätze bekommen keine Kennung mehr.
KE, MT-1 und MT-2 werden davon nicht berührt und sind **unverändert rot**:

| Punkt | Schwere | Ergebnis ohne Einwilligung |
|---|---|---|
| KE | mittel, Art. 9 | Schmerz oder Puls an einer Erledigung geändert: Im Konto ändert sich die Kennung, obwohl die Angabe selbst nicht mitgeht |
| MT-1 | mittel, still | Termin mit Befinden oder Entscheidung mit gesundheitsnahem Anlass, geändert und zurückgestellt: Die Änderung eines anderen Geräts gilt ohne Rückfrage |
| MT-2 | mittel, Art. 9 | Am selben Datensatz verrät das Fehlen der Kennung, dass Gesundheitsnahes daran steht |

Mit Einwilligung sind die Fälle zu MT-1 grün.

**Grün:**

- `sync-zufall` ab Saat 23 und die ganze Datei; dazu 300 Läufe ab 41001.
- `fremdpruefung-offene-frage`: alle zehn Fälle.
- Export und Import: `fremdpruefung-rueckspielen` (neu). RS5, derselbe Bestand nach Export und Import, war an `6b205898` rot.
  `backup` und `persistence` ebenfalls grün.
- Zufallsläufe: Datensätze 600 (ab 21001, Team ab 25001), 17 überflüssige Fragen; Körperwerte 890 (ab 31001 und ab 35001).
  Kein stiller Verlust. Eine Reihe brach am Speicher der Prüfumgebung ab und wurde in Teilen vollständig wiederholt.
- `fassungswechsel`, `alteAppAktualisiert`, `fremdpruefung-umbau`, `widerruf`, `sync-kennung`, `sync-merge`, `storeSchema49`,
  `zusage`, Typen, `npm run security`.

Rot bleibt ausserdem das bekannte Startpaket (1523 statt 1500 KB); ein Fall in dieser Reihe wird übersprungen.

**Beobachtung, kein Mangel gezählt:** Wird ein Eintrag ohne Netz gelöscht und gleich wieder zurückgeholt, während ein anderes
Gerät ihn löscht, gilt die Löschung ohne Rückfrage. Der Löschende kannte genau diesen Inhalt. An `6b205898` ist es ebenso.
