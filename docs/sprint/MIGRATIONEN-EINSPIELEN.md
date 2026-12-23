# Einspielanleitung: sechs Migrationen vom 22.12.2026

Für den Betreiber. **Nichts davon ist eingespielt**; das geschieht nur mit gesonderter Freigabe. Geprüft auf einer
abgeschotteten lokalen Datenbank (Supabase-Postgres 17, ohne Netz), nicht am gehosteten Dienst.

> ## ⛔ Die heutige App nach der neuen NIE wieder ausliefern
>
> **Wer das tut, löscht Messungen von Nutzern.** Die heutige App hält den neuen Bestand für leer und beginnt mit der Ersteinrichtung. Was noch nicht abgeglichen war, ist danach
> endgültig weg, samt Zweitschrift (gemessen, R1).
>
> **Entschieden am 23.12.2026: Es geht nur vorwärts.** Fehler in der neuen App beheben und neu ausliefern; die Datenbank bleibt. Für den Notfall entsteht eine Rückfallfassung der heutigen App
> (`cloud/b-rueckfall`), die einen neueren Bestand erkennt, nichts schreibt und zum Aktualisieren auffordert. **Sie ist geprüft und schützt die Daten, ist aber noch nicht auslieferbar:** Ihr Knopf «Neu laden» holt die neue App nicht (siehe Rückweg).

**Ausgangslage, am 23.12.2026 von der Koordination im Katalog des ausgelieferten Systems gelesen:** Diese sechs fehlen, alles davor
ist da, auch `20261013110000_revoke_truncate_delete`. In dieser Reihenfolge, die Sammeldatei hält sie ein:

| | Migration | Wirkung | Ohne sie |
|---|---|---|---|
| 1 | `20261222100000_sync_revisions` | Jeder Datensatz bekommt eine Nummer vom Server | Die neue App kann nicht abgleichen |
| 2 | `20261222110000_new_user_identity` | Neue Konten bekommen Profil und Athletensatz, bestehende werden ergänzt | Neue Konten sind für Trainer-Verknüpfung und Freigaben nicht erreichbar |
| 3 | `20261222120000_account_both` | Rolle «Beides» am Konto | Die Rolle steht nur auf dem Gerät |
| 4 | `20261222130000_consent_cleared` | Der Server merkt sich, für welchen Widerruf schon geräumt ist | Ein zweites Gerät räumt noch einmal und löscht dabei, was ein Trainer inzwischen mit eigener Einwilligung eingetragen hat |
| 5 | `20261222140000_health_entries_touch_insert` | Den Zeitpunkt setzt auch beim Anlegen der Server | Ein Gerät könnte bei eigenen Zeilen einen falschen Zeitpunkt eintragen; die App tut das nicht |
| 6 | `20261222150000_health_person_tombstone` | Mit einer gelöschten Person werden ihre Gesundheitszeilen als gelöscht vermerkt | Fällt das Gerät direkt nach dem Löschen aus und meldet sich keines mehr, bleiben die Zeilen ohne Frist |

- Nur Nummer 1 **dauert**: sie nummeriert jede Zeile in `athlete_documents` und `athlete_series`. Solange steht der Abgleich aller
  Nutzer; das Messen läuft weiter.
- Alle Dateien liegen auf `cloud/s-supabase-einspielen` unter `supabase/einspielen/`: `offene_migrationen.sql` (die sechs samt Wartegrenze),
  `was_fehlt.sql` (nur lesend) und `rueckweg.sql`.

### Wie lange steht der Abgleich?

| Zeilen in `athlete_series` | Dauer von `…100000` |
|---|---|
| 1 000 | 0,2 s |
| 10 000 | 0,6 s |
| 100 000 | 3,7 s |
| 300 000 | 12,6 s |
| 2 000 000 | 86 s (frühere Messung) |

Die heutige Menge kennen wir nicht; `was_fehlt.sql` zeigt sie. **Bis 200 000 Zeilen genügt eine ruhige Stunde**, erwartet sind unter
zehn Sekunden. Wer in dieser Zeit abgleicht, wartet oder bekommt einen Fehler; die App versucht es später noch einmal.

**In Teilen geht es auch**, falls es einmal viel mehr sind: erst Spalten, Zähler und Auslöser anlegen (0,1 s), dann Konto für Konto nummerieren,
zuletzt den Index ohne Sperre bauen. Gemessen mit 300 000 Zeilen und 1 000 Konten, während ein altes Gerät weiter schrieb: längste Wartezeit
0,15 s, kein Fehler, keine doppelte oder fehlende Nummer, `updated_at` unverändert. Bedingungen: die neue App darf noch nicht ausgeliefert sein, und
es braucht eine direkte Datenbankverbindung statt des SQL-Editors (jedes Konto ist eine eigene Transaktion). Der Entwurf liegt in
`tests/real/einspielen/`; er ist **nicht** Teil der Auslieferung und am gehosteten Dienst nicht erprobt.

## Ablauf

1. **Sicherung.** Im Supabase-Dashboard prüfen, dass eine aktuelle Sicherung da ist.
2. **Nachsehen** (nur lesend): `supabase/einspielen/was_fehlt.sql` im SQL-Editor ausführen.
   Zeilen 0 und 1 sind Vorbedingungen und müssen «vorhanden» sein, sonst anhalten: die Sammeldatei enthält sie nicht. Über 200 000 Zeilen in `athlete_series`: eine ruhige Stunde wählen.
3. **Einspielen**, im SQL-Editor, **eine** Transaktion: die Sammeldatei, sie enthält die Wartegrenze schon. Kommt `canceling statement due to lock timeout`, ist nichts geändert: kurz warten, noch
   einmal ausführen.
4. **Noch einmal nachsehen** mit derselben Abfrage: Zeilen 0 bis 7 «vorhanden».
5. **Danach die App ausliefern.** Die Datenbank kommt zuerst. Zwingend ist das für `20261222100000`. Nummer 4 bis 6
   setzt die App nicht voraus: geprüft ohne `…130000` (Widerrufsfälle 11 von 11) und ohne `…150000` (voller Satz), für
   `…140000` nur aus dem Code gelesen.

**Danach im Migrationsverzeichnis von Supabase als erledigt eintragen.** Der SQL-Editor tut das nicht, und ein späteres `db push` führt die sechs dann erneut aus. Allein ist das folgenlos,
alle sechs sind zweimal ausführbar. **Mit der Migration «Person löschen, Löschschutz» (Entwurf B, `docs/sync/EINSPIELREIHENFOLGE.md` auf `cloud/s-architektur`) nicht mehr:** Nummer 1 nimmt ihr
ohne Fehlermeldung den Schutz vor Verklemmungen. **Darum kommt B immer zuletzt, und laufen die sechs noch einmal, danach B noch einmal.** Die Kontrollabfrage steht dort.

## Was gemessen ist

**Ab dem ausgelieferten Stand (23.12.2026):** 46 Migrationen, dann Testdaten, dann die Sammeldatei.

| Prüfung | Ergebnis |
|---|---|
| `was_fehlt.sql` vorher und nachher | vorher genau die sechs «FEHLT», nachher alle «vorhanden» |
| `…revoke_truncate_delete` an seiner Stelle oder als letzte eingespielt | gleiches Schema, vor und nach der Sammeldatei |
| Inhalte und Zeitpunkte aller Zeilen | unverändert; jede Zeile hat eine eigene Nummer |
| Sammeldatei zweimal | Schema gleich |
| Rückweg (zweimal), die alte App schreibt, neues Konto, wieder einspielen | läuft durch; Inhalte unverändert; Schema gleich; alle neuen Nummern über dem alten Stand |

**Mit der App (23.12.2026, echter Stapel, zwei Geräte, `tests/real/einspielen-ablauf.real.ts`):** alte App = heute ausgeliefert, neue App = `1295f6b8`. Messen, Tagebuch,
Gesundheit, zweite Person, löschen, abgleichen.

| Fall | Ergebnis |
|---|---|
| Alte App, Datenbank **mit** den sechs Migrationen (ALT1) | gleiches Endergebnis wie ohne sie, Gerät für Gerät und auf dem Server |
| Eingespielt, während zwei alte Geräte Ungesendetes haben (ALT2) | gleiches Endergebnis |
| Neue App **vor** der Datenbank, neues Konto (NEU1) | Messen und Speichern gehen, der Abgleich steht: «Noch nie abgeglichen». Nichts verloren; nach dem Einspielen ist alles überall |
| Neue App vor der Datenbank, Konto lief vorher mit der alten (NEU2) | Abgleich steht, «2 Änderungen warten». Nach dem Einspielen ist alles da; nach einer vorher gelöschten Messung fragt die App |
| Datenbank zuerst, dann die neue App (NEU3, der vorgesehene Weg) | Abgleich läuft sofort weiter; dieselbe Frage nach der gelöschten Messung, hier auf dem zweiten Gerät |
| Datenbank zurück und wieder eingespielt, neue App bleibt (R2) | alles überall |
| **Alte App wieder ausgeliefert (R1)** | **Verlust von Ungesendetem, wenn jemand die Ersteinrichtung durchläuft**, siehe Rückweg |

Eine falsche Reihenfolge kostet also nur Zeit, keine Daten. NEU1 bis NEU3 liefen im jetzigen Prüfstand je ein- bis zweimal, die übrigen je einmal grün.

**Frühere Messungen mit grossen Mengen** («die drei» sind Nummer 4 bis 6, «alle sieben» schliesst die inzwischen eingespielte ein):

| Prüfung | Ergebnis |
|---|---|
| Leerer Bestand: alle 49 früheren, dann die drei | laufen durch |
| Zweimal ausgeführt | Schema danach gleich, auch bei allen sieben in einer Transaktion |
| Gefüllt: 100 000 Konten, 200 001 Dokumente, 2,02 Mio. Gesundheitszeilen | jede der drei **unter 10 ms**; sie ändern keine Zeile, die Grösse spielt keine Rolle |
| Alle sieben auf demselben Bestand, dazu 2 Mio. Zeitreihenzeilen | 121 Sekunden, fast alles davon `…100000`; das Ergebnis gleicht dem von null an aufgebauten Schema |
| Sperren | je kurz ausschliesslich: `sensitive_consents`, `health_entries`, `athlete_documents` |
| Ein langer Vorgang hält die Tabelle | mit Wartegrenze bricht die Migration nach 3 s ab, Schema unverändert. In dieser Zeit warten auch gewöhnliche Lesezugriffe (gemessen 2,4 s). **Ohne** Wartegrenze warteten sie, bis der lange Vorgang endet |
| Eine Person mit 20 000 Zeilen löschen | 0,5 s mit `…150000`, wenige Millisekunden ohne; bei 10 Zeilen 3 ms mit ihr |

## Abbruch in der Mitte

- **In einer Transaktion** (so wie oben): alles oder nichts.
- **Ohne Transaktion**, Anweisung für Anweisung, ist nur `…140000` heikel. Zwischen `drop trigger` und
  `create trigger` setzt der Server beim Ändern keinen neuen Zeitpunkt mehr (nachgestellt). Die App erkennt daran, ob ein
  anderes Gerät dazwischen geschrieben hat; Änderungen könnten sich unbemerkt überschreiben. Abhilfe: die Migration
  noch einmal ausführen (nachgestellt, danach richtig).

## Rückweg

**⛔ Die heute ausgelieferte App darf nach der neuen nicht wieder ausgeliefert werden.** Hier stand vorher das Gegenteil; das war falsch.
Gemessen am 23.12.2026 (R1, alte App `fcb5f5c8`, neue `1295f6b8`): Die alte App hält den Bestand der neuen für leer und zeigt die Ersteinrichtung.

- Nur geöffnet: nichts geht verloren, weder auf dem Gerät noch auf dem Server. Kommt die neue App zurück, ist alles wieder da.
- **Neu eingerichtet und gemessen: Der bisherige Bestand auf dem Gerät ist weg, auch die Zweitschrift.** Was schon abgeglichen war, kommt mit der neuen App vom Server
  zurück. **Was noch nicht abgeglichen war, ist endgültig verloren.** Das trifft jeden, der ohne Netz gemessen oder den Abgleich ausgeschaltet hat.

Statt dessen, in dieser Reihenfolge:

1. **Vorwärts:** den Fehler in der neuen App beheben und sie noch einmal ausliefern. Die Datenbank bleibt.
2. **Nur im Notfall:** die Rückfallfassung `cloud/b-rueckfall`, nie die heutige. Stand 770a6d407, geprüft am 23.12.2026 mit `tests/real/rueckfall.real.ts` ([Bericht](berichte/rueckfallfassung-770a6d40.md)):
   - **Grün:** neue App mit Ungesendetem und angemeldet, dann die Rückfallfassung, dann wieder die neue: nichts fehlt, weder auf dem Gerät noch im Konto; dazwischen kein Schreibzugriff und keine Anfrage. Ebenso mit geräumtem
     localStorage, mit zwei Reitern und auf einem leeren Gerät am selben Konto.
   - **Behoben:** Ein Druck auf «Neu laden» holt die neue App. Braucht die Datenbank des Browsers länger als drei Sekunden, wartet die Rückfallfassung, statt die Startseite zu zeigen.
   - **Offen:** Läuft die ältere Fassung in einem zweiten Reiter weiter, kann sie eine noch nicht abgeglichene Messung der neuen App überschreiben (F4). Das betrifft schon die erste Auslieferung der neuen App (sie übernimmt sofort, ein zweites Fenster bleibt auf dem alten Code) und jede spätere Fassung. Behoben in `cloud/p0-kontowechsel` `b672f1e1` (am echten Stapel je 4 von 4), noch nicht eingebaut. Die Fremdprüfung steht aus.

Nur wenn eine Migration selbst stört: `supabase/einspielen/rueckweg.sql`, je Migration ein Block, jüngste zuerst, nur so weit wie nötig.
Danach gleicht das Schema dem ausgelieferten bis auf das, was absichtlich bleibt:

| Zurück von | Was verloren geht | Was absichtlich bleibt |
|---|---|---|
| 6 `…150000` | nichts. Schon vermerkte Zeilen bleiben vermerkt, ihre Frist läuft weiter | |
| 5 `…140000` | nichts | |
| 4 `…130000` | auskommentiert, **nicht empfohlen**: sonst kann ein zweites Gerät Einträge des Trainers wieder löschen | Spalte `cleared_withdrawal` |
| 3 `…120000` | Das eigene Profil zählt in der Trainerstufe wieder mit | Spalte `self_testing`, sonst wäre die Wahl «Beides» jedes Kontos weg (auskommentiert) |
| 2 `…110000` | Neue Konten bekommen wieder kein Profil | Ergänzte Zeilen; an ihnen können Verknüpfungen hängen |
| 1 `…100000` | Die Nummern an den Zeilen. **Nur, wenn die neue App nicht mehr ausgeliefert ist:** ohne sie gleicht sie nicht ab | Der Zähler `sync_revisions` |

**Warum der Zähler bleibt:** Finge er nach einem zweiten Einspielen wieder bei 1 an, hielte ein Gerät fremde Änderungen für schon
gelesen und überspränge sie. So gehen die Nummern darüber weiter, und jedes Gerät liest einmal alles neu. Geprüft an der Datenbank und
mit der neuen App auf zwei Geräten (R2): kein Stand übersprungen, eine Löschung kommt an, keine Frage.

## Offen

- Am gehosteten Dienst ungeprüft: Zeitgrenze des SQL-Editors (wichtig nur bei sehr vielen Zeitreihen), Tempo, Datenmenge.
- Zeiten stammen von einer kleinen Maschine unter Last; sie zeigen die Grössenordnung.
- Eigener Befund: ältere Migrationen legen Zeitpläne an, die fest die Produktionsadresse aufrufen. In einem Test- oder
  Zweitprojekt danach abschalten: `select cron.unschedule(jobid) from cron.job where command like '%http_post%';`
