# Offen: Rolle «Beides» (AP-11)

Stand: 22.12.2026. Gebaut und mit nachgestelltem Server geprüft. Die Migration
`20261222120000_account_both.sql` ist **nur statisch geprüft**, gegen keine
Datenbank gelaufen und nirgends eingespielt. **Nicht abgenommen.**

## Gebaut

- `accounts.self_testing` (RLS: nur die eigene Zeile), Registrierung gibt ihn mit; ohne Migration läuft die App weiter und holt das Speichern nach.
- Anmeldung auf einem weiteren Gerät übernimmt die Rolle.
- Athleten- und Trainerbereich, Wechsel auf «Heute», «Mehr» und im Profil; «Beides» im Profil ein- und ausschaltbar.
- Eigenes Profil: nicht in Teamzahlen, Auswahl, Athletenliste und Stufenzählung.

## Entschieden am 22.12., 16:00 (Nachsteuerung Ziffer 5)

Vollständige Trennung vom Teambestand; der bezahlte Trainertarif enthält Athleten-Pro für den Kontoinhaber, das eigene Profil belegt keinen Platz; getrennte Einwilligungen und Datenschutzhinweise werden vorbereitet, die rechtliche Prüfung bleibt offen. Umsetzung: Sitzung Supabase. Die Tabelle zeigt die ursprünglichen Fragen.

## Ursprüngliche Fragen

| Nr. | Frage | Empfehlung |
|---|---|---|
| 1 | **Teambestand:** Trainer im Team eines «Beides»-Inhabers sehen dessen eigenes Profil weiterhin (Zugriffsregeln unverändert). Heute: Einladung erst nach Bestätigung, Hinweis beim Beitritt mit Mitnahme. Eine Trennung per RLS allein geht nicht: jeder frische Bestand heisst `athlete-1`; eine versteckte Zeile liesse den Abgleich beim Teammitglied dauerhaft scheitern. | Zuerst den Abgleich ändern (`sync.ts`: eigenes Profil bleibt aus dem Teambestand bzw. eigene Kennung), dann RLS. Bis dahin «Beides» mit Team nicht als getrennt bewerben. |
| 2 | **Einwilligung:** Bei «Beides» wird nur die Trainerfassung der Einwilligung für sensible Angaben erfasst, nicht die für die eigenen. | Rechtlich prüfen lassen; danach beide Fassungen erfassen. |
| 3 | **Datenschutzerklärung** (`src/features/legal/texts.ts`) nennt als Rolle nur «Athlet oder Trainer». | Um «Beides» (eigene Tests ja/nein) ergänzen, in Kontozeile und Anmelde-Metadaten. |
| 4 | **Stufen:** Im Athletenbereich gilt die Athletenstufe (ohne eigene Buchung: kostenlos), auch bei bezahlter Trainerstufe. | Entscheiden, ob die Trainerstufe das eigene Profil abdeckt. |

## Noch zu prüfen

- Migration und `supabase/einspielen/offene_migrationen.sql` gegen eine lokale Datenbank: zweimal ausführen, RLS mit zwei Konten, Stufenzählung.
- Abnahme auf zwei echten Geräten nach dem Einspielen.
