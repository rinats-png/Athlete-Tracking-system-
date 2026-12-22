> Lokaler Prüfbericht vom 22.12.2026, bereinigt (Pfade, Modellbezeichnungen). Belege sind Quelltextstellen im Produktcode; Befunde ohne Nachweis sind als solche gekennzeichnet.

# Lokale Realprüfung: Supabase-Teststack und Abgleichsszenarien (22.12.2026)

Grundlage: ENTSCHEIDUNGEN.md, Sync-Abschnitt Punkt 5.
**Ergebnis: Stack läuft, Abgleich NICHT abnahmefähig (6 von 16 Szenarien grün).**

Geprüfter Stand: `d2f66ec1` (Gesamtlauf). Die Integration ist währenddessen auf `bf4d863f` gewandert;
`src/lib/supabase`, `src/lib/store`, `documentMerge`, `useAutoSync`, Profil und `supabase/` sind zwischen beiden
unverändert. Auf `bf4d863f` nachgeprüft: Bau, RLS, Szenario 03.

## Aufbau

- Nur Rootless-Daemon unter `werk/docker` (`DOCKER_HOST` fest, `DOCKER_CONFIG=werk/docker/config`).
  System-Daemon und fremde Container nicht angefasst, kein sudo, kein `supabase login/link`.
- CLI 3.7.0, Postgres 17.12; gotrue, postgrest, kong, storage. Studio, Realtime, Edge Functions u. a. aus.
- Ports nur auf 127.0.0.1: 54821 (API), 54822 (DB), 54843 (https-Vermittler, die App verlangt https), 4770 (App).
- Die App wird aus einer Kopie gebaut (`bauen.sh`, `vite build`, nie `pruefbau.sh`); der Bau bricht ab, wenn die
  produktive Adresse darin steht. Die Browser weisen jede Adresse ausser 127.0.0.1 ab (im Lauf kein Versuch).
- Alle 46 Migrationen laufen auf leerer Datenbank durch (einzige Meldung: veralteter Konfigurationsschlüssel).

## Wiederholung in der Cloud

Die lokalen Hilfsskripte (`start.sh`, `migrationen.sh`, `pruefen.sh`, `rls.mjs`) liegen im privaten Arbeitsordner und wurden **nicht**
übertragen (sie enthalten lokale Testschlüssel und Zertifikate). Neu aufzubauen: lokaler Supabase-Stack über die Supabase-CLI
auf einem Container-Daemon, alle Migrationen aus `supabase/migrations/` auf leerer Datenbank, App mit Platzhalter-URL auf den lokalen
Stack bauen (https-Vermittler nötig, die App verlangt https), zwei bis drei Browserkontexte mit synthetischen Konten, danach die 16
Szenarien (Gleichzeitigkeit, Offline über Tage, Abbruch beim Schreiben, Löschung bei Offline-Gerät, Restore, zwei aktive Pläne, Gerätezeit,
Benutzerwechsel, fehlende Rechte, Kontentrennung) und die RLS-Prüfung. Ohne Container-Daemon in der Cloud gilt dieser Schritt als **blockiert**.

Zum Ende der Prüfung ist alles gestoppt. Images und Testdaten liegen in `werk/docker/data` (4,3 GB).

## RLS: 59 von 60 grün (Datenbankzeilen nachgesehen)

- Zwei Konten und `anon`: kein Lesen, Einfügen, Upsert, Ändern, Löschen im fremden Bestand
  (Dokumente, Zeitreihen; Lesen auch Konto, Einwilligung, Check-ins). Kein Unterschieben per `owner_id`.
  Alle Tabellen haben Zeilenschutz. Freischaltungen nicht selbst schreibbar.
- Team: Trainer liest und schreibt im Bestand des Inhabers, löscht nicht hart; Aussenstehende und
  Ausgetretene weder lesen noch schreiben.
- Trainer–Athlet: keine Selbstverknüpfung, keine Selbstaktivierung, kein selbst erteiltes Schreibrecht; Widerruf
  wirkt sofort; die Verknüpfung öffnet weder Dokument noch Zeitreihen; Planangebot nur bei aktiver Verknüpfung.
- **Rot (Befund):** Neue Konten bekommen keine `profiles`-/`athletes`-Zeile. `20260906_baseline_core.sql`
  überschreibt `handle_new_user`; im App-Code gibt es auch keinen Weg, `coach_athlete_links` anzulegen. Auf einer
  frisch aufgebauten Datenbank sind Planzuweisung, geteilte Check-ins und Gesundheitsfreigabe damit nicht
  erreichbar. Die Prüfungen dazu säen die Zeilen per SQL. **Ob das in Produktion ebenso ist, ist ungeprüft.**

## Szenarien (je eigene Konten; Geräte = eigene Browserkontexte mit eigener Sitzung)

Erwartungen nach der Nutzerentscheidung. Nach jedem Szenario stehen Gerätestände und DB-Zeilen in
`supabase-test/ergebnisse/stand/NN.json`.

| Nr | Szenario | Ergebnis | Was tatsächlich gespeichert war |
|---|---|---|---|
| 01 | Unabhängige Messungen gleichzeitig | **rot** | Konflikt statt Zusammenführung; DB 3000/3100, die 3200 nur auf B |
| 02 | Gleicher Messwert konkurrierend | **rot** | Keine Gegenüberstellung der Werte; nach «dieses Gerät» ist 3111 nirgends mehr |
| 03 | Nur anderswo geändert | grün | übernommen ohne Rückfrage |
| 04 | Mehrtägig offline | **rot** | Tagebuch kommt an, die drei Messungen bleiben im Konflikt nur auf B; Anmeldeschleife |
| 05 | Abbrüche beim Schreiben (vor Server, Antwort verloren, Dokument/Zeitreihe) | grün | genau einmal, kein Selbstkonflikt |
| 06 | Fünffache Wiederholung | grün | keine Zeile neu geschrieben |
| 07 | Löschung auf A, B offline ohne Änderung | grün | bleibt gelöscht |
| 08 | Löschung auf A, B offline mit neuer Messung | **rot** | **gelöschte Messung nach «dieses Gerät» wieder in DB, A und B** |
| 09 | Alte Sicherung zurückspielen | **rot** | keine Vorschau, keine lokale Vorsicherung; nach «dieses Gerät» Gelöschtes wieder da und Korrektur 3150 durch 3100 ersetzt, auch auf B |
| 10 | Zwei aktive Trainingspläne | **rot** | **Plan A in DB, A und B automatisch `closed`** |
| 11 | Verstellte Gerätezeiten | **rot** | frühere Eingabe (Uhr +3 Tage) gewinnt, spätere 81 kg still weg; Anmeldeschleife |
| 12 | Gleicher Tagebucheintrag auf zwei Geräten | **rot** | 71 kg still durch 72 kg ersetzt, kein Konflikt |
| 13 | Benutzerwechsel ohne Räumen | grün | nichts im zweiten Konto, Offenes geht nach Rückwechsel hoch |
| 14 | Widerrufene Sitzung | **rot** | DB unverändert, lokal erhalten, aber **kein Hinweis**: Sitzung wird still entfernt, App läuft ohne Abgleich weiter |
| 15 | Trainer aus Team entfernt, Messung noch nicht gesendet | **rot** | **ungesendete Messung ist gelöscht**, Gerät zurück im Einstieg |
| 16 | Zwei Konten parallel | grün | getrennt |

### Zusätzliche Befunde (über den bisherigen Auftrag hinaus)

1. **Uhr geht vor → Endlosschleife (04, 11):** Bei +3 Tagen folgen ununterbrochen `token?grant_type=refresh_token`,
   `auth/v1/user` und `rpc/is_analytics_admin` (rund 10 je Sekunde). Mit dem produktiven Ratenlimit (Vorgabe 150
   Auffrischungen je 5 min; hier auf 1000 angehoben) ist mit Abweisung zu rechnen — nicht geprüft.
2. **Sitzung widerrufen (14):** `autoSync.spec.ts` ist mit dem nachgestellten 401 grün, gegen den echten Dienst
   erscheint der Hinweis nicht.
3. `TrainingBlock.status` kennt nur `active`/`closed`; «pausiert» braucht eine Schemaänderung.

## Umbau-Zweig

`wt/p0sync` (Stand beim Nachsehen: `4d8b486f`) wurde **nicht** mit den Szenarien geprüft. Nur die Migration
`20261222100000_sync_revisions.sql` (aus `6f915f8a`) wurde auf den lokalen Stand mit Daten zweimal
hintereinander angewendet und zurückgerollt: fehlerfrei, keine Zeile ohne Revision. Die Szenarien 02, 08–10
klicken die heutigen Knöpfe (`conflict-keep-local`); bei neuer Konfliktoberfläche (drei Optionen, Vorschau mit
Bestätigung) ist `konfliktBehalten`/Szenario 09 in `szenarien/abgleich.spec.ts` anzupassen.

## Grenzen der Prüfung

- Nur Chromium; Service Worker gesperrt. «Offline» = Anfragen an den Dienst abgebrochen, `navigator.onLine`
  bleibt wahr.
- Gerätezeit über verschobenes `Date`; in 11 zusätzlich `updatedAt` direkt gesetzt. Mehrtägig = simuliert.
- Trainingspläne (10) direkt in den Gerätespeicher geschrieben, nicht über die Plan-Oberfläche. Messen,
  Korrigieren, Löschen, Tagebuch, Export/Import und Abgleich laufen über die Oberfläche.
- Nicht geprüft: Gesundheitsabgleich und Storage, Edge Functions (auch Kontolöschung), Push, Realtime,
  Löschen ganzer Athleten, gesundheitsnahe Angaben mit Einwilligung, Bestände über 500 Zeilen.
- Beim ersten `supabase --version` schrieb die CLI `~/.supabase/{cli-latest,telemetry.json}` und
  `repo/supabase/.temp/`. Letzteres ist entfernt, `~/.supabase` blieb; die Skripte nutzen seither ein eigenes HOME.
