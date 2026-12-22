# Realprüfung Abgleich und Zugriffsschutz am lokalen Supabase-Stack (22.12.2026)

Nachprüfung der 16 Szenarien aus [supabase-lokal.md](../audit/supabase-lokal.md) mit dem heutigen Stand (AP-02).
Erwartungen nach der Nutzerentscheidung ([ENTSCHEIDUNGEN.md](../../ENTSCHEIDUNGEN.md), N8 und N9).

**Ergebnis: 15 von 16 Szenarien grün (vorher 6), Szenario 12 in einer von fünf Varianten rot. Zugriffsschutz: 98 von 98
eigenen Prüfpunkten und 6 von 6 Fällen aus `authz-live.spec.ts` grün. Der Abgleich ist damit nicht abgenommen:
der rote Fall ist offen, und die Grenzen unten gelten.**

## Geprüfter Stand

- App-Bau aus `cf8b9c1` (Abgleichscode zuletzt geändert in `a676ba8`), Prüfsumme über `src` und `supabase`: `17e47d7c68469ec5`.
- Bis `454d36e` (13:22 UTC) sind `src/lib/supabase`, `src/domain/sync*`, `restore`, `unsent`, `useAutoSync`, `SyncAttentionNotice`
  und `supabase/` unverändert. Geändert hat sich u. a. `AppDataProvider.tsx` (Alter am Messtag in den Ansichten); auf diesem
  jüngeren Stand wurde **nicht** neu gebaut und nicht erneut gelaufen.
- Supabase-CLI 3.7.0, echte Datenbank, echter Anmeldedienst mit der Vorgabe von 150 Sitzungsauffrischungen je 5 Minuten.
  Alle 48 Migrationen eingespielt; `20261222110000_new_user_identity.sql` kam in dieser Prüfung **nur auf dem lokalen Stack** dazu.
- Keine Produktionsadresse im Bau; der Browser weist jede Adresse ausser 127.0.0.1 ab. In keinem Szenario gab es einen Versuch.
- Je Gerät ein eigener Browserkontext mit eigener Sitzung, synthetische Konten je Fall, Bedienung über die Oberfläche.
  Nach jedem Fall wurden Gerätespeicher **und** Datenbankzeilen gelesen (an den Zugriffsregeln vorbei).

## Szenarien

Zahlen sind Cooper-Distanzen in Metern, wenn nichts anderes dasteht. «Überall» heisst: Datenbank, Gerät A und Gerät B.

| Nr | Szenario | Vorher | Jetzt | Tatsächlich gespeichert |
|---|---|---|---|---|
| 01 | Unabhängige Messungen, gleichzeitig gesendet | rot | **grün** | 3000, 3100, 3200 überall, keine Rückfrage |
| 01b | Zufällig derselbe Wert, je Gerät eigens gemessen (neu) | – | **grün** | 3000, 3100, 3100 überall; keine der beiden verworfen |
| 02 | Derselbe Messwert auf beiden korrigiert | rot | **grün** | Bis zur Wahl: Datenbank 3111, B 3222, beide Werte angezeigt. «Meine Version» → 3222 überall, «Andere Version» → 3111 überall, «Beide behalten» → 3111 und 3222 überall |
| 03 | Nur anderswo geändert | grün | **grün** | 3150 und 80 kg überall, ohne Rückfrage |
| 04 | Vier Tage offline | rot | **grün** | Alle 5 Messungen und 4 Tagebuchtage überall; genau 1 Sitzungsauffrischung, danach Ruhe |
| 05 | Abbruch vor dem Server / Antwort verloren, je Dokument und Zeitreihe | grün | **grün** | 5 Messungen, 4 Tage, jede genau einmal; kein Konflikt mit sich selbst |
| 06 | Fünfmal wiederholt, zwei Geräte | grün | **grün** | Zähler (2), Dokument- und Zeilenrevision unverändert |
| 07 | Auf A gelöscht, B offline unverändert | grün | **grün** | Nur 3100 überall, Löschmarke im Dokument |
| 08 | Auf A gelöscht, B offline mit neuer Messung | rot | **grün** | 3100 und 3300 überall; die gelöschte 3000 kommt nicht zurück |
| 08b | Auf A gelöscht, B hat genau diese korrigiert (neu) | – | **grün** | Es wird gefragt («Auf dem anderen Gerät gelöscht»). Behalten → 3055 und 3100, gelöscht lassen → 3100, je überall |
| 09 | Alte Sicherung zurückspielen | rot | **grün** | Vorschau: 1 gelöscht, 1 geändert, 2 gleich, nichts davon angekreuzt; Ansehen ändert nichts. Gelöschtes ausdrücklich geholt → 3000, 3150, 3200 überall (Korrektur 3150 bleibt). Rückgängig → 3150, 3200 überall |
| 10 | Zwei laufende Trainingspläne | rot | **grün** | Beide `active` mit ihrer Einheit überall, Hinweis auf beiden Geräten. Nach der Wahl: A `active`, B `paused`, überall, Einheiten erhalten |
| 11 | Uhr von A drei Tage vor | rot | **grün** | 80 gegen 81 kg am selben Tag wird gezeigt; gewählte 81 kg überall. In rund 40 s 24 Anfragen, keine Auffrischungsschleife |
| 12 | Derselbe Tagebuchtag auf zwei Geräten | rot | **rot** (1 von 5) | Siehe unten |
| 13 | Benutzerwechsel ohne Räumen | grün | **grün** | Zweites Konto: 0 Zeilen, Hinweis «anderes Konto»; nach dem Rückwechsel 3000 und 3333 im ersten |
| 14 | Widerrufene Sitzung | rot | **grün** | Hinweis sofort und nach Neustart; Datenbank 3000, Gerät 3000/3200, Messen geht weiter (3300). Nach neuer Anmeldung 3000, 3200, 3300 in Datenbank und auf B |
| 15 | Trainer entfernt, Messung noch nicht gesendet | rot | **grün** | Ungesendete 3333 bleibt als eigene Sicherung und steht als einzige Messung in der gespeicherten Datei; Team behält 3000/3222, eigenes Konto 0 Zeilen |
| 16 | Zwei Konten parallel | grün | **grün** | 3001/61 kg und 3002/62 kg, getrennt |

### Szenario 12 im Einzelnen

Beide Geräte legen denselben Tag neu an (A 71 kg, B 72 kg), A gleicht zuerst ab, B entscheidet. Der Widerspruch wird in jedem Fall
gezeigt, vorher ist nichts überschrieben (Datenbank 71, B 72). Es bleibt die kleinere der beiden Kennungen; Kennungen sind Zufall,
deshalb stellt der Fall beide Reihenfolgen fest ein.

| Bleibende Kennung | Wahl auf B | Datenbank | B | A danach | |
|---|---|---|---|---|---|
| die von A | «Meine Version» | 72 | 72 | 72, keine Frage | grün |
| die von A | «Andere Version» | 71 | 71 | 71, keine Frage | grün |
| die von B | «Meine Version» | 72 | 72 | **71, wird erneut gefragt** | **rot** |
| die von B | «Andere Version» | 71 | 71 | 71, keine Frage | grün |
| 12b: A Gewicht, B Notiz | keine nötig | 70 kg + Notiz | gleich | gleich | grün |

**Ursache:** `src/domain/syncSeries.ts:100`. Kommt derselbe Tag unter einer anderen Kennung an, vergleicht
`decide('diary', entry, row.value, undefined)` ohne den gemeinsamen Stand des eigenen Eintrags. Ein seit dem letzten Abgleich
unveränderter Eintrag gilt dadurch als konkurrierende Änderung.

**Folge:** Kein Datenverlust, aber eine überflüssige Rückfrage auf dem Gerät, das nichts geändert hat (gegen N8: nur anderswo
Geändertes kommt von selbst). Wer dort «Meine Version» wählt, macht die Entscheidung vom anderen Gerät rückgängig. Bei zufälligen
Kennungen betrifft es etwa jeden zweiten solchen Fall; im ersten Lauf trat es ungestellt in Szenario 11 auf.

**Vorschlag (nicht eingebaut):** den gemeinsamen Stand mitgeben, ``base[`${area}/${id}`]?.[1]`` statt `undefined`. In einer Kopie
ausprobiert: der unveränderte Eintrag übernimmt 81 ohne Frage, ein auch hier geänderter wird weiter gefragt, `sync-merge.spec.ts`
bleibt grün (30 von 30). Der Lauf gegen den Stack mit dieser Änderung steht aus.

## Weitere Befunde

1. **Nach dem Entfernen aus dem Team keine Erklärung (15).** Das Gerät landet im Einstieg («Schritt 1 von 6»). Dass die
   Zugehörigkeit endete und eine Messung ungesendet gesichert ist, steht dort nicht; der Hinweis erscheint erst nach dem Einstieg.
   Er hängt in `src/routes/AppShell.tsx:128`, der Einstieg liegt davor (`src/App.tsx`, `OnboardingGate`). Kein Datenverlust.
2. **Teambeitritt ohne Bestätigung.** Mit leerem Gerät gelingt der Beitritt (Mitgliedszeile vorhanden, Teambestand da), aber statt
   «beigetreten» steht wieder das leere Formular da und fragt, was mit «1 Athleten auf diesem Gerät» geschehen soll: es ist der
   des Teams. In beiden Läufen, die so weit kamen. Vermutete Ursache aus dem Code, nicht einzeln nachgestellt: der geräumte
   Bestand schaltet kurz auf den Einstieg, `JoinTeam` (`src/features/coach/TeamPanel.tsx`) wird neu aufgebaut und vergisst `joined`.
3. **Nicht lesbare Sicherungsdatei: keine Meldung.** `src/features/profile/ProfileScreen.tsx:83` fängt einen Lesefehler nicht ab. Aufgefallen,
   weil die Vorschau in den ersten beiden Läufen von 09 stumm ausblieb, als die Datei als Pfad mit Umlauten übergeben wurde;
   mit demselben Inhalt direkt übergeben ist 09 grün. Dass der Pfad der Grund war, ist daraus geschlossen, nicht gesondert belegt.

## Zugriffsschutz

`tests/real/rls.real.ts`, 98 von 98 grün. Anfragen gehen über die öffentliche Schnittstelle mit dem Token des jeweiligen Kontos;
eine falsch gestellte Anfrage zählt nicht als Abweisung.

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
- Kleine Bestände. Nicht geprüft: über 1000 Zeilen, Altdokumente, Gesundheitseinträge, Edge Functions (liefen nicht), Push, mehr als zwei Geräte.
- 01–08, 10, 12–14 und 16 stammen aus einem Gesamtlauf; 09, 11 und 15 aus Einzelläufen danach auf demselben Bau, nach Korrekturen
  **an den Prüfskripten**. 11 war auch im Gesamtlauf grün und stellt seitdem die Kennungen fest ein (siehe 12).
- Echte Geräte und die Produktionsumgebung sind nicht Teil dieser Prüfung.

## Wiederholen

Skripte: `tests/real/` (eigene Endung `*.real.ts`, laufen im gewöhnlichen Prüflauf nicht mit). Schlüssel nur aus der Umgebung.

1. Lokalen Stack starten (`npx supabase start`), alle Migrationen einspielen.
2. Zertifikat für 127.0.0.1 ausserhalb des Repos ausstellen, `REAL_TLS_KEY` und `NODE_EXTRA_CA_CERTS` setzen, `node tests/real/vermittler.mjs`.
3. App mit `VITE_SUPABASE_URL=https://127.0.0.1:54843`, lokalem öffentlichem Schlüssel, `VITE_BILLING=off` und `VITE_TRAINING_PLAN=preview`
   in ein eigenes Verzeichnis bauen, mit `vite preview` auf 127.0.0.1 ausliefern. Nie `scripts/pruefbau.sh`.
4. `REAL_APP_URL`, `REAL_API_URL`, `REAL_ANON_KEY`, `REAL_DB_URL`, `REAL_OUT` setzen, dann
   `npx playwright test -c tests/real/playwright.real.config.ts`. Die Stände je Fall liegen unter `REAL_OUT/stand`.
