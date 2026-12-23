# Athleteneinladung: Serverteil (Entwurf)

Stand: Entwurf für die gebündelte Migrationsvorlage. **Nicht eingespielt, nicht abgenommen**, keine Oberfläche.

| Datei | Inhalt |
|---|---|
| `athleteneinladung.sql` | zwei Tabellen mit RLS, sechs Datenbankfunktionen, Aufräumaufgabe, Schliessen des alten Schreibwegs |
| `athleteneinladung_rueckweg.sql` | Rücknahme; entstandene Verknüpfungen bleiben stehen |
| `athleteneinladung_pruefung.mjs` | Prüffälle E1, E2, E3, E6, E9, E10, E11, E14 |

## Funktionen

| Wer | Aufruf | Ergebnis |
|---|---|---|
| Trainer | `coach_invite_create(personenkennung)` | `{ok, token, expires_at}`; der Schlüssel kommt nur hier |
| Trainer | `coach_invites_list()`, `coach_invite_revoke(id)` | offene und angenommene, zurückziehen |
| Athlet | `coach_invite_preview(token)` | wer einlädt, bis wann |
| Athlet | `coach_invite_accept(token, geburtsdatum)` | Verknüpfung ohne Schreibrecht |
| beide | `coach_link_revoke(link_id)` | trennen |

Absagen: `{ok:false, reason}` mit `invalid`, `age`, `own`, `already_linked`, `rate_limited`, `not_coach`, `unknown_athlete`, `no_athlete`.

## Nachweis

Lokaler Supabase-Stapel (CLI, Docker) mit allen Migrationen aus `cloud/integration`, Aufrufe über die echte Schnittstelle mit
eigens angelegten Konten. Die Produktionsadresse in den Zeitaufgaben war vorher ersetzt und alle Zeitaufgaben abgeschaltet.
Entwurf eingespielt, zurückgenommen und erneut eingespielt. 53 Prüfschritte grün. `scripts/auditPolicies.mjs` mit dem Entwurf:
0 blockierend, 2 mittlere Hinweise «RLS ohne Regel» für die neuen Tabellen — beabsichtigt, Zugriff nur über die Funktionen.
Gegenprobe mit eingebauten Fehlern: ohne Zeilensperre (E1), Ablauf nicht geprüft (E2), Klartext gespeichert (E3),
Schreibrecht für Trainer (E6), Alter ab 15 (E9), alter Schreibweg offen (E10), eigene Einladung erlaubt (E11),
RLS aus (E14): jeweils genau dieser Fall rot.

Nicht geprüft: E3 für App-Protokolle, Analytik und Netzverkehr (es gibt noch keine Oberfläche), E4, E5, E7, E8, E12, E13,
E15, E16; `npm run security` als Ganzes.

## Vor der Übernahme in eine Migration

1. `delete_account_data` um `coach_invites` und `coach_invite_attempts` ergänzen. Beide hängen heute nur per Kaskade am
   Konto (im Prüffall ausreichend); das Projekt führt die Löschung aber bewusst als Liste.
2. Die Oberfläche muss den Schlüssel im Teil nach `#` des Links führen, damit er in keinem Serverprotokoll landet.

## Offene Fragen

1. **Was der Trainer mit der Verknüpfung sofort sieht:** den Stammsatz in `athletes` (Name, Geburtsdatum, Kontaktadresse,
   Notiz), das Profilbild (`can_view_user_avatar`) und, falls je beschrieben, die alten Tabellen `biometric_entries`,
   `test_results`, `assessments`, `reports`. Messwerte der App liegen nicht dort. Reicht «Name ja, Rest leer», oder soll
   die Leseregel für eingeladene Verknüpfungen enger werden? E6 ist erst mit dieser Antwort vollständig.
2. **Hinweise an den Trainer:** `push_prefs.notify_coach` gilt für alle Trainer gemeinsam. Beim ersten Trainer schaltet die
   Zusage ihn aus; bei einem weiteren bleibt die frühere Wahl. Soll es je Verknüpfung einen Schalter geben?
3. **Geburtsdatum:** verlangt werden beide Angaben (Bestand des Trainers und eigene Angabe bei der Zusage). Die Angabe des
   Trainers zählt nur, wenn sein Bestand abgeglichen ist. Ist das so gewollt?
4. **Athlete+ inklusive:** eine aktive Verknüpfung zu einem zahlenden Trainer gibt dem Athleten die bestehende
   Mitversorgung (`my_coach_plan_grant`). Soll das für eingeladene Athleten gelten?
5. **Alte Tabelle `athlete_invitations`:** nur das Schreiben ist geschlossen. Später ganz entfernen?
6. **Grenzen:** 30 Links je Tag und Trainer, 10 Fehlversuche je Stunde und Konto, Aufräumen nach 30 Tagen. So lassen?
