# Athleteneinladung: Serverteil (Entwurf)

Stand: Entwurf für die gebündelte Migrationsvorlage. **Nicht eingespielt, nicht abgenommen**, keine Oberfläche.

| Datei | Inhalt |
|---|---|
| `athleteneinladung.sql` | zwei Tabellen mit RLS, enge Verknüpfung mit Einzelfreigaben, Datenbankfunktionen, geänderte Leseregeln |
| `athleteneinladung_rueckweg.sql` | trennt zuerst die eingeladenen Verknüpfungen, stellt dann Regeln und Funktionen wieder her |
| `athleteneinladung_pruefung.mjs` | Prüffälle E1, E2, E3, E6, E7, E8, E9, E10, E11, E14 |

## Was der Trainer sieht

Eine eingeladene Verknüpfung trägt `limited = true`: **nur der Name**. Einzeln freigebbar, voreingestellt aus, mit der
Trennung beendet: `birth_date`, `contact`, `notes`, `avatar`, `records` (alte Tabellen), `checkins`, `notify`
(Hinweise an diesen Trainer). Gesundheitsfreigaben bleiben der bestehende Weg; frühere leben bei neuer Zusage nicht auf.
Vorhandene Verknüpfungen (`limited = false`) bleiben unverändert.

## Funktionen

| Wer | Aufruf | Ergebnis |
|---|---|---|
| Trainer | `coach_invite_create(personenkennung)` | `{ok, token, expires_at}`; der Schlüssel kommt nur hier |
| Trainer | `coach_invites_list()`, `coach_invite_revoke(id)` | offene und angenommene, zurückziehen |
| Trainer | `coach_linked_athletes()` | eingeladene: Name, dazu nur Freigegebenes |
| Athlet | `coach_invite_preview(token)` | wer einlädt, bis wann |
| Athlet | `coach_invite_accept(token, geburtsdatum)` | enge Verknüpfung ohne Schreibrecht |
| Athlet | `coach_link_set_share(link_id, was, an)` | Freigabe erteilen oder widerrufen |
| beide | `coach_link_revoke(link_id)` | trennen |

Absagen: `{ok:false, reason}` mit `invalid`, `age`, `not_synced`, `own`, `already_linked`, `rate_limited`, `not_coach`,
`unknown_athlete`, `no_athlete`. Vorschlag für `not_synced`: «Die Daten deines Trainers sind noch nicht abgeglichen.
Versuche es später mit demselben Link noch einmal.» Der Link bleibt dabei gültig.

## Nachweis

Lokaler Supabase-Stapel (CLI, Docker) mit allen Migrationen aus `cloud/integration` 3bb37487, Aufrufe über die echte
Schnittstelle mit eigens angelegten Konten. Die Produktionsadresse in den Zeitaufgaben war ersetzt, alle Zeitaufgaben aus.

- 98 Prüfschritte grün.
- Gegenprobe mit eingebauten Fehlern: ohne Zeilensperre (E1), Ablauf nicht geprüft (E2), Klartext gespeichert (E3),
  Schreibrecht für Trainer, Enge ignoriert, Altbestand mit eingeengt, Freigabespalten ungeschützt (E6), Freigabe durch
  Fremde, Hinweise nicht je Verknüpfung (E7), Freigaben bleiben nach Trennung, Gesundheitsfreigaben offen (E8), Alter
  ab 15, ohne Abgleich angenommen (E9), alter Schreibweg offen (E10), eigene Einladung (E11), RLS aus (E14): jeder rot.
- Eine vor dem Entwurf angelegte Verknüpfung liest vorher, nachher und nach dem Rückweg dasselbe.

Nicht geprüft: E3 für App-Protokolle, Analytik und Netzverkehr, E4, E5, E12, E13, E15, E16; bei E7 und E8 die Oberfläche
und das Entfernen bereits übertragener Kopien auf dem Gerät des Trainers; Speicherzugriffe (Berichte, Profilbilddatei)
nur über die zugrunde liegende Regel; `npm run security` als Ganzes.

## Vor der Übernahme in eine Migration

1. `delete_account_data` um `coach_invites` und `coach_invite_attempts` ergänzen (heute nur Kaskade am Konto).
2. **App anpassen, bevor Einladungen sichtbar werden:** `src/lib/supabase/planAssign.ts` liest Namen über
   `coach_athlete_links → athletes`; für eingeladene Athleten ist das leer. Dort `coach_linked_athletes()` verwenden.
3. Der Entwurf ersetzt Funktionen (`can_view_athlete`, `can_edit_athlete`, `can_view_result`, `can_view_user_avatar`,
   `coach_shared_checkins`, `push_my_athletes`, `push_activity_*`) und Leseregeln. Ändert eine frühere offene Migration
   eine davon, beide zusammenführen, auch im Rückweg.
4. Die Oberfläche führt den Schlüssel im Teil nach `#` des Links, damit er in keinem Serverprotokoll landet.

## Offene Fragen an den Betreiber

1. **Athlete+ inklusive** (berührt Preise, nichts geändert): eine aktive Verknüpfung zu einem zahlenden Trainer gibt dem
   Athleten die bestehende Mitversorgung (`my_coach_plan_grant`). Soll das für eingeladene Athleten gelten?
2. **Mitteilungen des Trainers an eingeladene Athleten:** `push_my_athletes` meldet für sie `has_push = false`, weil das
   mehr als der Name ist. Damit bietet die App dort kein Senden an. So lassen oder freigebbar machen?
3. **Plan-Rückmeldungen:** beim Annehmen eines Plans gilt die bestehende Freigabewahl; `share_details` ist in der Tabelle
   mit «an» voreingestellt. Vor dem Start prüfen, ob die Oberfläche das ausdrücklich fragt.

## Vor dem Einbau nacharbeiten (Gegenlese durch den Bereich Supabase, 23.12.)

Verträgt sich laut Gegenlese mit den sechs offenen Migrationen und mit Entwurf B. Die Punkte 1 und 3 bis 5
sind dort am Code gelesen, nicht gemessen. Der Entwurf ruht bis nach dem Abgleich.

- Zusammen mit der Rolle «Beides» (`20261222140000_personal_profile.sql`, Zweig `cloud/s-supabase-rolle`):
  `push_activity_document`, `push_activity_series` und `delete_account_data` in EINER Fassung zusammenführen,
  sonst hebt die spätere Datei (oder der Rückweg) die andere still auf.
1. `delete_account_data`: auch `coach_invite_attempts` und `coach_invites` (`coach_id`, `accepted_by`) löschen.
2. Zweimal ausführbar machen (`if not exists`), beide Dateien in `begin`/`commit`.
3. Löscht der Trainer die Person, bleibt die Einladung stehen, eine angenommene ohne Frist.
4. Löschschutz aus B deckt Einladen und Annehmen nicht ab: `refuse_if_deleted` aufrufen, sobald vorhanden.
5. Konten ohne Zeile in `athletes` bekommen `no_athlete`: die zweite der sechs (…110000) vorher einspielen.

Beim Einbau eine Nummer nach 20261222150000 wählen (Übersicht: `docs/sprint/MIGRATIONEN-LISTE.md`, Zweig `cloud/s-supabase`).
