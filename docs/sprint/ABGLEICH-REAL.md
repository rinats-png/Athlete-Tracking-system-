# Realprüfung Abgleich und Zugriffsschutz am lokalen Supabase-Stack (22.12.2026)

Vollständige Wiederholung auf dem zusammengeführten Stand, dazu die Szenarien 17 bis 22. Der vorige Lauf (`cf8b9c1`, 15 von 16 grün)
steht in der Versionsgeschichte dieser Datei. Erwartungen nach der Nutzerentscheidung ([ENTSCHEIDUNGEN.md](../../ENTSCHEIDUNGEN.md), N8 und N9).

**Ergebnis auf `c53d72e`: 01 bis 19 grün, auch der früher rote Fall von 12. Rot sind 21 und 22 (Abmelden und wieder anmelden) und bei
Szenario 20 zwei der vier Fälle (20c, 20d: viele Athleten auf einmal). Zugriffsschutz: 110 von 110 eigenen Prüfpunkten und 6 von 6 Fällen
aus `authz-live.spec.ts` grün. Der Abgleich ist damit nicht abgenommen.**

## Geprüfter Stand

- App-Bau aus `c53d72e` in einem eigenen Arbeitsverzeichnis, Prüfsumme über `src` und `supabase`: `97a6f8f170542f0d`, nach den Läufen unverändert.
- Alle 49 Migrationen eingespielt. `20261222120000` (Rolle «Beides») ein zweites Mal eingespielt: keine Änderung. Sie wurde lokal direkt per
  SQL eingespielt und fehlt deshalb im Migrationsverzeichnis der Datenbank; der gewöhnliche Einspielweg ist für sie nicht geprüft.
- Bis `ec72439` (15:39 UTC) sind Abgleich, Anmeldung und `supabase/` unverändert, im Speicher nur `AppDataProvider.tsx` geändert.
  Dieser jüngere Stand wurde **nicht** gebaut und nicht geprüft.
- Supabase-CLI 3.7.0, echte Datenbank, echter Anmeldedienst mit der Vorgabe von 150 Sitzungsauffrischungen je 5 Minuten.
- Keine Produktionsadresse im Bau; der Browser weist jede Adresse ausser 127.0.0.1 ab.
- Je Gerät ein eigener Browserkontext mit eigener Sitzung, synthetische Konten je Fall. Bedienung über die Oberfläche, Ausnahmen stehen unter
  «Grenzen». Nach jedem Fall wurden Gerätespeicher **und** Datenbankzeilen gelesen (an den Zugriffsregeln vorbei).

## Szenarien

Zahlen sind Cooper-Distanzen in Metern, wenn nichts anderes dasteht. «Überall» heisst: Datenbank, Gerät A und Gerät B.

| Nr | Szenario | Ergebnis | Tatsächlich gespeichert |
|---|---|---|---|
| 01 | Unabhängige Messungen, gleichzeitig gesendet | **grün** | 3000, 3100, 3200 überall, keine Rückfrage |
| 01b | Zufällig derselbe Wert, je Gerät eigens gemessen | **grün** | 3000, 3100, 3100 überall; keine der beiden verworfen |
| 02 | Derselbe Messwert auf beiden korrigiert | **grün** | Bis zur Wahl: Datenbank 3111, B 3222, beide Werte angezeigt. «Meine Version» → 3222 überall, «Andere Version» → 3111 überall, «Beide behalten» → 3111 und 3222 überall |
| 03 | Nur anderswo geändert | **grün** | 3150 und 80 kg überall, ohne Rückfrage |
| 04 | Vier Tage offline | **grün** | Alle 5 Messungen und 4 Tagebuchtage überall; genau 1 Sitzungsauffrischung, danach Ruhe |
| 05 | Abbruch vor dem Server / Antwort verloren, je Dokument und Zeitreihe | **grün** | 5 Messungen, 4 Tage, jede genau einmal; kein Konflikt mit sich selbst |
| 06 | Fünfmal wiederholt, zwei Geräte | **grün** | Zähler (2), Dokument- und Zeilenrevision unverändert |
| 07 | Auf A gelöscht, B offline unverändert | **grün** | Nur 3100 überall, Löschmarke im Dokument |
| 08 | Auf A gelöscht, B offline mit neuer Messung | **grün** | 3100 und 3300 überall; die gelöschte 3000 kommt nicht zurück |
| 08b | Auf A gelöscht, B hat genau diese korrigiert | **grün** | Es wird gefragt («Auf dem anderen Gerät gelöscht»). Behalten → 3055 und 3100, gelöscht lassen → 3100, je überall |
| 09 | Alte Sicherung zurückspielen | **grün** | Vorschau: 1 gelöscht, 1 geändert, 2 gleich, nichts davon angekreuzt; Ansehen ändert nichts. Gelöschtes ausdrücklich geholt → 3000, 3150, 3200 überall (Korrektur 3150 bleibt). Rückgängig → 3150, 3200 überall |
| 10 | Zwei laufende Trainingspläne | **grün** | Beide `active` mit ihrer Einheit überall, Hinweis auf beiden Geräten. Nach der Wahl: A `active`, B `paused`, überall, Einheiten erhalten |
| 11 | Uhr von A drei Tage vor | **grün** | 80 gegen 81 kg am selben Tag wird gezeigt; gewählte 81 kg überall. In rund 40 s 26 Anfragen, keine Auffrischungsschleife |
| 12 | Derselbe Tagebuchtag auf zwei Geräten (A 71 kg, B 72 kg), beide Kennungsfolgen, beide Wahlen | **grün** (4 von 4) | Bis zur Wahl Datenbank 71, B 72. «Meine Version» → 72 überall, «Andere Version» → 71 überall; A wird in keinem Fall erneut gefragt. Der früher rote Fall (Kennung von B bleibt, «Meine Version») ist behoben |
| 12b | Derselbe Tag, A Gewicht, B Notiz | **grün** | 70 kg und Notiz überall, ohne Rückfrage |
| 13 | Benutzerwechsel ohne Räumen | **grün** | Zweites Konto: 0 Zeilen, Hinweis «anderes Konto»; nach dem Rückwechsel 3000 und 3333 im ersten |
| 14 | Widerrufene Sitzung | **grün** | Hinweis sofort und nach Neustart; Datenbank 3000, Gerät 3000/3200, Messen geht weiter (3300). Nach neuer Anmeldung 3000, 3200, 3300 in Datenbank und auf B |
| 15 | Trainer entfernt, Messung noch nicht gesendet | **grün** | Ungesendete 3333 bleibt als eigene Sicherung und steht als einzige Messung in der gespeicherten Datei; Team behält 3000/3222, eigenes Konto 0 Zeilen |
| 16 | Zwei Konten parallel | **grün** | 3001/61 kg und 3002/62 kg, getrennt |
| 17 | Teamtrainer ohne Einwilligung gleicht ab und ändert | **grün** | Datenbank und Gerät des Inhabers danach: Ruhepuls 52, Körperfett 14 %, gestern 7,5 h/Stress 2, heute 8 h. Die Änderungen des Trainers (Gewicht, Messung 3222) kamen an. Im Gerätespeicher des Trainers keine Gesundheitsangabe, in seinem eigenen Konto 0 Zeilen |
| 17b | Trainer willigt ein und widerruft | **grün** | Die Angaben des Inhabers bleiben in Datenbank und auf seinem Gerät |
| 18 | Neues Gerät, Abfrage der Einwilligung scheitert: einmal mit 500, einmal ohne Verbindung | **grün** (2 von 2) | Erster Abgleich schreibt 0 Zeilen; Datenbank bleibt 52, 14 %, 7,5 h/Stress 2, auch nach einer Gewichtsänderung ohne Auskunft. Nach der nächsten Antwort alles auf beiden Geräten |
| 18b | Gegenprobe: eigener ausdrücklicher Widerruf | **grün** | Datenbank geräumt, beide Geräte behalten die Angaben, das zweite schreibt sie nicht zurück |
| 19 | Teambeitritt «im eigenen Konto lassen», Löschungen und Testtag noch nicht übertragen | **grün** | Eigenes Konto: 3002, 3003, 66 kg; Bea und 3001 gelöscht. Team: nur 3000. Der Testtag liegt in der Sicherung und in der gespeicherten Datei. Nach dem Austritt 3002, 3003 und 66 kg auf dem Gerät, Testtag nach dem Zurückspielen wieder da |
| 20 | 1250 Tagebuchzeilen | **grün** | 1250 in Datenbank, auf A und auf dem neuen Gerät; Holen schreibt nichts, zwei Änderungen ergeben genau zwei Schreibvorgänge |
| 20b | 1050 Athleten, neue Geräte | **grün** | 1050 auf dem neuen Gerät; nach einer Löschung 1049 in Datenbank und auf zwei Geräten, genau der gewählte fehlt |
| 20c | Abgeglichenes Gerät, inzwischen kamen 250 Athleten dazu | **rot** | Gerät hat weiter 1 Athleten, seine neue Messung 3100 fehlt in der Datenbank, der Abgleich wird nicht fertig |
| 20d | 250 Athleten mit Ruhepuls, dann Widerruf der Einwilligung | **rot** | In der Datenbank stehen weiter alle 250 Ruhepulse; der Bildschirm zeigt «Alles abgeglichen» |
| 21 | Teamtrainer meldet sich ab und wieder an, weiter im Team | **rot** | In seinem eigenen Konto liegen danach Dokument (3000) und Tagebuchzeile (75 kg) des Teams. Teambestand unverändert |
| 21 | Dasselbe, inzwischen entfernt | **rot** | Wie oben; zusätzlich bleibt der Teambestand (3000) auf seinem Gerät |
| 21b | Wie 21, weiter im Team, mit einer ungesendeten Messung | **rot** | 3333 steht nur im eigenen Konto des Trainers (3000, 3333). Sie fehlt im Team (3000), in der Sicherung und auf dem Gerät |
| 22 | Athlet und Messung gelöscht, vor dem Abgleich ab- und wieder angemeldet | **rot** | Bea ist wieder da: auf A, auf B, in der Datenbank. Die gelöschte 3001 bleibt auf A gelöscht, dort wird gefragt; bis zur Antwort steht sie in Datenbank und auf B |

## Rote Fälle

### 21, 21b, 22: Abmelden vergisst, wem der Bestand gehört und was gelöscht wurde

**Ursache:** `src/features/auth/AccountPanel.tsx:101` ruft beim gewöhnlichen Abmelden `clearSyncState()` auf, obwohl die Daten auf dem Gerät
bleiben. Damit gehen die Zuordnung zum Team, die vorgemerkten Löschungen und der gemeinsame Stand verloren.

- 21: `src/lib/supabase/sync.ts:243` (`state.pool ?? me`) hält den Teambestand danach für den eigenen und sendet ihn ins eigene Konto.
- 21b ist der schwerere Fall: Die Messung ist zwar gespeichert, aber am falschen Ort, und niemand im Team erfährt davon.
- 22: Ohne die Vormerkung gilt der gelöschte Athlet als anderswo neu und kommt zurück.

Die Korrektur entsteht auf `cloud/p0-abmelden`. **Sie ist hier nicht geprüft; danach ist ein weiterer Lauf nötig.**

### 20c, 20d: Bei rund 200 bis 250 Athleten auf einmal wird die Anfrage zu lang

**Ursache:** `src/lib/supabase/sync.ts:450` hängt alle betroffenen Kennungen in die Adresse (`athlete_id=in.(…)`), aufgerufen in Zeile 487.
Bei 250 Kennungen hat sie rund 10 000 Zeichen; der lokale Dienst antwortet mit 414, der Durchgang bricht ab. Einzeln gemessen gehen
200 Kennungen (8029 Zeichen) durch, 250 nicht. In 20c und 20d scheiterten je zwei Versuche hintereinander.

**Folge:** Betroffen ist ein bereits abgeglichenes Gerät, wenn viele Athleten auf einmal neu sind (20c) oder alle neu gelesen werden, etwa nach
dem Widerruf (20d). Der Durchgang bricht vor jedem Schreiben ab: Es wird nichts gelöscht, aber auch die eigene neue Messung geht nicht
hinaus, und der nächste Versuch scheitert an derselben Stelle. Beim Widerruf bleiben die Gesundheitsangaben auf dem Server, während
der Bildschirm «Alles abgeglichen» meldet. Ein neues Gerät ist nicht betroffen (20b), es liest ohne diese Liste.
**Welche Länge der Dienst in der Produktion annimmt, ist nicht geprüft.**

**Vorschlag (nicht eingebaut, nicht erprobt):** die Kennungen in Gruppen abfragen, etwa zu je 100.

## Weitere Befunde

1. **Nach dem Entfernen aus dem Team keine Erklärung (15), besteht weiter.** Das Gerät landet im Einstieg. Dass die Zugehörigkeit endete und
   eine Messung ungesendet gesichert ist, steht dort nicht. Der Hinweis hängt in `src/routes/AppShell.tsx:134`, der Einstieg liegt davor
   (`src/App.tsx:351`, `OnboardingGate`). Kein Datenverlust.
2. **Teambeitritt ohne Bestätigung, besteht weiter.** Mit leerem Gerät gelingt der Beitritt, danach steht aber wieder das leere Formular da und
   fragt, was mit «1 Athleten auf diesem Gerät» geschehen soll: es ist der des Teams. Vermutete Ursache aus dem Code:
   `JoinTeam` (`src/features/coach/TeamPanel.tsx`) wird neu aufgebaut und vergisst den Beitritt.
3. **Nicht lesbare Sicherungsdatei: keine Meldung.** `src/features/profile/ProfileScreen.tsx:85` fängt einen Lesefehler weiterhin nicht ab
   (im Code nachgesehen, nicht erneut nachgestellt).
4. **«Abmelden» beendet die Sitzungen aller Geräte des Kontos (22).** So dokumentiert ([sicherheit.md](../sicherheit.md), Abschnitt 5);
   das zweite Gerät muss sich danach neu anmelden.

## Zugriffsschutz

`tests/real/rls.real.ts`, 110 von 110 grün (12 davon neu für die Rolle «Beides»). Anfragen gehen über die öffentliche Schnittstelle mit dem
Token des jeweiligen Kontos; eine falsch gestellte Anfrage zählt nicht als Abweisung.

- **Rolle «Beides»:** Nur ein Trainerkonto kann den Schalter setzen, nur das eigene; ein Athletenkonto wird abgewiesen (Prüfbedingung 23514).
  Fremde und Unangemeldete lesen und ändern ihn nicht, `pool_measured_count` ist für Clients gesperrt (401/403), Freischaltungen entstehen
  keine. Gezählt werden 2 Athleten mit, 3 ohne «Beides». Teammitglieder sehen den Bestand, nicht die Kontozeile.
- **Abdeckung:** Alle Tabellen haben Zeilenschutz. Vier ohne Regel (`analytics_events`, `push_events`, `push_log`, `push_releases`)
  sind für Clients geschlossen (403).
- **Alter Befund behoben:** Neue Konten bekommen `accounts`, `profiles` und `athletes`. Ein vor der Migration angelegtes Konto hatte
  0/0 Zeilen in `profiles`/`athletes` und danach je 1; ein zweites Einspielen ändert nichts. **Ob in Produktion Konten ohne diese Zeilen
  bestehen, bleibt ungeprüft.**
- **Bestand:** Fremdes Konto und Unangemeldete lesen, ändern, löschen, unterschieben und überschreiben nichts, auch nicht über
  `push_series` oder `lock_sync_revision`; der Zähler ist nicht verstellbar. Datenbank vorher und nachher gleich.
- **Revision:** Veraltete Revision wird abgewiesen, der Server vergibt die nächste, Wiederholtes wird nicht neu geschrieben.
- **Einwilligungen, Check-ins, Konto, Freischaltung:** nur die eigene Zeile; Freischaltungen lassen sich nicht selbst schreiben.
- **Team:** Mitglieder lesen und schreiben, löschen nicht hart; Aussenstehende nichts; ein Code gilt einmal; nach dem Entfernen
  sofort kein Zugriff.
- **Trainer–Athlet:** keine Selbstverknüpfung, keine Selbstaktivierung, kein selbst erteiltes Schreibrecht. Die Verknüpfung öffnet weder
  Dokument, Zeitreihen noch Einwilligung. Planangebot nur bei aktiver Verknüpfung; Widerruf wirkt sofort.

Per SQL gesät wurden Freischaltung (Teamstufe) und Einladung, weil beides sonst der Server schreibt.

## Grenzen dieser Prüfung

- Nur Chromium, nur Telefonbreite, ohne Service Worker. «Offline» heisst: Anfragen an den Dienst werden abgebrochen.
- Die falsche Uhr ist im Browser nachgestellt; mehrere Tage offline sind gestellte Uhrzeiten, keine gewartete Zeit.
- Über die Schnittstelle statt die Oberfläche: Teamaustritt in 19 (dieser Bau zeigt das Teamfeld ohne Abrechnung nicht), Entfernen eines
  Mitglieds, die zusätzlichen Athleten in 20b bis 20d und die Einwilligung in 20d.
- **Gegenprobe:** 18 (Fehler 500) schlägt auf dem alten Bau `cf8b9c1` an, Schlaf und Stress verschwinden aus der Datenbank. 17 und 19
  scheiterten dort schon am Aufbau. Nachgeholt an zwei absichtlich verfälschten Fassungen von `74b35733` (je ein Lauf): 17 wird rot, weil
  der Beitritt des Trainers Ruhepuls, Körperfett und Schlaf des Inhabers entfernt; 19 wird rot, weil gewechselt wird, bevor das Eigene
  gesendet ist.
- Nicht geprüft: Altdokumente, Edge Functions (liefen nicht), Push, mehr als drei Geräte.
- 01 bis 16 stammen aus einem Gesamtlauf (25 von 25), 15 danach einzeln wiederholt. 17 bis 22 sind Einzelläufe auf demselben Bau. 19, 20b und
  22 liefen mehrfach: 19 und 22 nach Fehlern **im Prüfskript**, 20b wurde umgebaut, nachdem der erste Lauf den Fehler aus 20c zeigte.
- Echte Geräte und die Produktionsumgebung sind nicht Teil dieser Prüfung.

## Nachtrag: Bruchfälle, zweites Konto, Gesundheitsschicht

Dateien `bruch-widerruf`, `bruch-abmelden`, `gesundheit`. Ergebnisse je Stand: `ABGLEICH-REGRESSION.md`.

**Schritte von W3** (Widerruf, dann Kontowechsel, während geräumt wird):

1. Einwilligen, messen, Ruhepuls und Schlaf eintragen, abgleichen.
2. Widerrufen; den Lauf bei seinem ersten Schreiben anhalten, im zweiten Fall beim ersten Lesen danach.
3. «Abmelden», ein zweites Konto anmelden oder «Abmelden und Gerät leeren». Dann den angehaltenen Lauf freigeben.
4. Konto A wieder anmelden, **auf einem geleerten Gerät den Einstieg abschliessen**, zwei Abgleiche abwarten.
5. Im Konto A steht nichts Gesundheitsnahes mehr, im zweiten Konto nichts von A.

Ohne abgeschlossenen Einstieg läuft kein Abgleich. Folge: Wer widerruft und das Gerät leert, dessen Angaben bleiben im Konto, bis sich
wieder ein Gerät anmeldet und eingerichtet ist.

**Gesundheitsschicht (`/gesundheit`, Tabelle `health_entries`), Fälle G1 bis G8.** Am Stand `cb6e54de` sind alle neun Fälle in zwei Läufen rot:

| Fall | Beobachtet |
|---|---|
| G1, G2, G4 einzelner Befund gelöscht | Zeile bleibt lebend auf dem Server; Gerät 1 holt ihn sich zurück; ein neues Gerät bekommt ihn; auch nach Ab- und Anmelden |
| G3 Gerät 2 widerruft, Gerät 1 löscht | Befunde bleiben auf Server und Gerät 1, obwohl der Widerruf dort angekommen ist |
| G5 Widerruf, während das andere Gerät zwischen Lesen und Schreiben steht | Widerruf verloren, alle Befunde wieder da |
| G5b dasselbe ohne Widerruf | der in der Lücke gesendete Befund kommt auf dem anderen Gerät nie an |
| G6 Widerruf und neue Einwilligung vor dem Abgleich | alte Befunde bleiben auf dem Server |
| G7 Geräteuhr eine Stunde nach, G8 Widerruf während des eigenen Laufs | auf dem Server bleibt «erteilt» |

Ursachen: Löschvermerke werden nur für Zeilen gebildet, die vorher gar nicht geholt wurden; der erste Abgleich eines Geräts stempelt alle
Zeilen neu; gemerkt wird der neueste Zeitstempel des Servers statt des gelesenen; Geräteuhr und Serverzeit werden verglichen; ein
ankommender Widerruf räumt die Kategorie nicht.

## Wiederholen

**Vor dem nächsten Neuaufbau (Vorgabe der Koordination, 23.12.):** `scripts/cloud/stapel.sh` von `cloud/p0-a2` nehmen (ersetzt die Produktionsadresse in den
Zeitplänen) und den Stapel nur in einem Docker-Netz mit `--internal` starten, also ohne Weg nach aussen. Zu prüfen: `--internal` gibt keine Ports am Rechner frei.

**Nach jedem Neuaufbau zuerst:** Die Migrationen legen fünf Zeitpläne an, die fest die Produktionsadresse der Function `push`
aufrufen. Abschalten mit `select cron.unschedule(jobid) from cron.job where command like '%http_post%';`. Auf diesem Stack liefen
sie bis zum 23.12. mit, ohne gültiges Geheimnis. Die noch belegten 56 Versuche scheiterten vor dem Senden; ältere sind nicht mehr nachweisbar.

Skripte: `tests/real/` (eigene Endung `*.real.ts`, laufen im gewöhnlichen Prüflauf nicht mit). Schlüssel nur aus der Umgebung.

1. Lokalen Stack starten (`npx supabase start`), alle Migrationen einspielen.
2. Zertifikat für 127.0.0.1 ausserhalb des Repos ausstellen, `REAL_TLS_KEY` und `NODE_EXTRA_CA_CERTS` setzen, `node tests/real/vermittler.mjs`.
3. App mit `VITE_SUPABASE_URL=https://127.0.0.1:54843`, lokalem öffentlichem Schlüssel, `VITE_BILLING=off` und `VITE_TRAINING_PLAN=preview`
   in ein eigenes Verzeichnis bauen, mit `vite preview` auf 127.0.0.1 ausliefern. Nie `scripts/pruefbau.sh`.
4. `REAL_APP_URL`, `REAL_API_URL`, `REAL_ANON_KEY`, `REAL_DB_URL`, `REAL_OUT` setzen, dann
   `npx playwright test -c tests/real/playwright.real.config.ts`. Die Stände je Fall liegen unter `REAL_OUT/stand`.
