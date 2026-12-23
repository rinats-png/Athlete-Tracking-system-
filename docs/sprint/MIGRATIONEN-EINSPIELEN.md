# Einspielanleitung: drei Migrationen vom 22.12.2026

Für den Betreiber. **Nichts davon ist eingespielt**; das geschieht nur mit gesonderter Freigabe. Geprüft auf einer
abgeschotteten lokalen Datenbank (Supabase-Postgres 17, ohne Netz), nicht am gehosteten Dienst.

| Migration | Wirkung | Ohne sie |
|---|---|---|
| `20261222130000_consent_cleared` | Der Server merkt sich, für welchen Widerruf schon geräumt ist | Ein zweites Gerät räumt noch einmal und löscht dabei, was ein Trainer inzwischen mit eigener Einwilligung eingetragen hat |
| `20261222140000_health_entries_touch_insert` | Den Zeitpunkt setzt auch beim Anlegen der Server | Ein Gerät könnte bei eigenen Zeilen einen falschen Zeitpunkt eintragen; die App tut das nicht |
| `20261222150000_health_person_tombstone` | Mit einer gelöschten Person werden ihre Gesundheitszeilen als gelöscht vermerkt | Fällt das Gerät direkt nach dem Löschen aus und meldet sich keines mehr, bleiben die Zeilen ohne Frist |

## Zuerst wissen: es sind wahrscheinlich sieben, nicht drei

Nach dem Stand im Repository fehlen in Produktion auch `20261013110000`, `20261222100000`, `20261222110000` und
`20261222120000`. Nachgesehen haben wir dort nicht. Die Abfrage unten zeigt es für die meisten.

- `20261222100000_sync_revisions` ist die einzige, die **dauert**: sie nummeriert jede Zeile in `athlete_documents` und
  `athlete_series`. Gemessen: 86 Sekunden für 2 Millionen Zeitreihenzeilen, etwa 4 Sekunden je 100 000. Solange
  steht der Abgleich aller Nutzer. Bei wenigen tausend Zeilen rechnerisch unter einer Sekunde.
- `supabase/einspielen/offene_migrationen.sql` auf `cloud/p0-gesamt` enthält die vier und `…130000`, aber **nicht**
  `…140000` und `…150000`. Vor der Freigabe ergänzen (zwei Zeilen in `scripts/buildSqlBundle.mjs`, dann
  `npm run sql:bundle`).

## Ablauf

1. **Sicherung.** Im Supabase-Dashboard prüfen, dass eine aktuelle Sicherung da ist.
2. **Nachsehen** (nur lesend):

```sql
select
  exists (select 1 from information_schema.columns where table_schema='public' and table_name='athlete_documents' and column_name='deleted_at') as "Vorbedingung 20261011100000",
  exists (select 1 from information_schema.columns where table_schema='public' and table_name='athlete_documents' and column_name='revision') as "20261222100000",
  exists (select 1 from information_schema.columns where table_schema='public' and table_name='accounts' and column_name='self_testing') as "20261222120000",
  exists (select 1 from information_schema.columns where table_schema='public' and table_name='sensitive_consents' and column_name='cleared_withdrawal') as "20261222130000",
  coalesce((select (tgtype & 4) <> 0 from pg_trigger where tgname='health_entries_touch' and tgrelid='public.health_entries'::regclass), false) as "20261222140000",
  exists (select 1 from pg_trigger where tgname='athlete_documents_health_tombstone' and tgrelid='public.athlete_documents'::regclass) as "20261222150000";
select relname, n_live_tup from pg_stat_user_tables
 where schemaname = 'public' and relname in ('athlete_documents','athlete_series','health_entries','sensitive_consents');
```

   Die Vorbedingung muss `true` sein, sonst anhalten. Über 200 000 Zeilen in `athlete_series`: eine ruhige Stunde wählen.
3. **Einspielen**, im SQL-Editor, **eine** Transaktion: die ergänzte Sammeldatei. Direkt nach `begin;`
   einfügen: `set local lock_timeout = '3s'; set local statement_timeout = '15min';`. Kommt `canceling statement due to lock timeout`, ist nichts geändert: kurz warten, noch
   einmal ausführen.
4. **Noch einmal nachsehen** mit derselben Abfrage: alles `true`.
5. **Danach die App ausliefern.** Die Datenbank kommt zuerst. Zwingend ist das für `20261222100000`. Die drei neuen
   setzt die App nicht voraus: geprüft ohne `…130000` (Widerrufsfälle 11 von 11) und ohne `…150000` (voller Satz), für
   `…140000` nur aus dem Code gelesen.

Werden Migrationen im SQL-Editor eingespielt, fehlen sie im Migrationsverzeichnis von Supabase. Ein späteres `db push`
führt sie dann erneut aus; das ist folgenlos, alle sieben sind zweimal ausführbar.

## Was gemessen ist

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

`supabase/einspielen/rueckweg_20261222130000_bis_150000.sql`, je Migration ein Block. Alle drei zurückgenommen, gleicht das Schema
dem vorherigen Zeichen für Zeichen (leerer Bestand).

| Migration | Was verloren geht |
|---|---|
| `…150000` | nichts. Schon vermerkte Zeilen bleiben vermerkt, ihre Frist läuft weiter |
| `…140000` | nichts |
| `…130000` | **die Merkung, für welchen Widerruf geräumt ist.** Danach kann ein zweites Gerät Einträge des Trainers wieder löschen. **Empfehlung: nicht zurücknehmen.** Die Spalte stört auch eine ältere App nicht; der Block ist deshalb auskommentiert |

Die App nach dem Einspielen zurückzusetzen geht ohne den Rückweg: die alte App (Schema 42) lief am Stack neben der neuen
mit allen Migrationen. Rot bleiben dabei nur ihre bekannten Mängel (E6, E8, S7).

Einen Rückweg für `20261222100000` bis `…120000` enthält diese Anleitung nicht; dafür bleibt die Sicherung.

## Offen

- Am gehosteten Dienst ungeprüft: Zeitgrenze des SQL-Editors (wichtig nur bei sehr vielen Zeitreihen), Tempo, Datenmenge.
- Zeiten stammen von einer kleinen Maschine unter Last; sie zeigen die Grössenordnung.
- Eigener Befund: ältere Migrationen legen Zeitpläne an, die fest die Produktionsadresse aufrufen. In einem Test- oder
  Zweitprojekt danach abschalten: `select cron.unschedule(jobid) from cron.job where command like '%http_post%';`
