# Einspielanleitung: sechs Migrationen vom 22.12.2026

Für den Betreiber. **Nichts davon ist eingespielt**; das geschieht nur mit gesonderter Freigabe. Geprüft auf einer
abgeschotteten lokalen Datenbank (Supabase-Postgres 17, ohne Netz), nicht am gehosteten Dienst.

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

Werden Migrationen im SQL-Editor eingespielt, fehlen sie im Migrationsverzeichnis von Supabase. Ein späteres `db push`
führt sie dann erneut aus; das ist folgenlos, alle sechs sind zweimal ausführbar.

## Was gemessen ist

**Ab dem ausgelieferten Stand (23.12.2026):** 46 Migrationen, dann Testdaten, dann die Sammeldatei.

| Prüfung | Ergebnis |
|---|---|
| `was_fehlt.sql` vorher und nachher | vorher genau die sechs «FEHLT», nachher alle «vorhanden» |
| `…revoke_truncate_delete` an seiner Stelle oder als letzte eingespielt | gleiches Schema, vor und nach der Sammeldatei |
| Inhalte und Zeitpunkte aller Zeilen | unverändert; jede Zeile hat eine eigene Nummer |
| Sammeldatei zweimal | Schema gleich |
| Rückweg (zweimal), die alte App schreibt, neues Konto, wieder einspielen | läuft durch; Inhalte unverändert; Schema gleich; alle neuen Nummern über dem alten Stand |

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

**Zuerst: die alte App wieder ausliefern und die Datenbank lassen, wie sie ist.** Die alte App (Schema 42) lief am Stack mit allen
Migrationen neben der neuen. Rot bleiben dabei nur ihre bekannten Mängel (E6, E8, S7).
Dokumente, die die neue App schon geschrieben hat, nimmt die alte nicht an: Bei diesen Konten steht dann der Abgleich, die Daten bleiben auf Gerät und Server.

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
gelesen und überspränge sie. So gehen die Nummern darüber weiter, und jedes Gerät liest einmal alles neu. Das ist an der Datenbank
geprüft, nicht mit der App.

## Offen

- Am gehosteten Dienst ungeprüft: Zeitgrenze des SQL-Editors (wichtig nur bei sehr vielen Zeitreihen), Tempo, Datenmenge.
- Zeiten stammen von einer kleinen Maschine unter Last; sie zeigen die Grössenordnung.
- Eigener Befund: ältere Migrationen legen Zeitpläne an, die fest die Produktionsadresse aufrufen. In einem Test- oder
  Zweitprojekt danach abschalten: `select cron.unschedule(jobid) from cron.job where command like '%http_post%';`
