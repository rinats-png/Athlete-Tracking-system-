# Offen: Rolle «Beides» (AP-11)

Stand: 22.12.2026, abends. Beide Migrationen (`20261222120000_account_both.sql`,
`20261222140000_personal_profile.sql`) sind am lokalen Supabase-Stack mehrfach
eingespielt; produktiv ist nichts eingespielt. **Nicht abgenommen.**

## Trennung vom Teambestand: Stand

Entwurf: [ROLLE-BEIDES-ENTWURF.md](ROLLE-BEIDES-ENTWURF.md).

| Schritt | Stand |
|---|---|
| Tarif: laufende eigene Trainerstufe enthält Athleten-Pro | gebaut |
| Datenbank: eigene Tabellen, Übernahme, Einwilligung je Bereich | gebaut; Zugriff und Übernahme am echten Stack geprüft (`tests/real/rls-persoenlich.real.ts`) |
| Fachlogik: Kennung `own-…`, Übergangsentscheid (`src/domain/ownProfile.ts`) | gebaut, noch von keinem Bildschirm benutzt |
| Abgleich (`sync.ts`) und Oberfläche | nicht gebaut; wartet auf die zusammengeführten Abgleichkorrekturen |

**Bis der Abgleich umgestellt ist, sehen Teammitglieder das eigene Profil eines
Inhabers weiterhin.** «Beides» mit Team darf bis dahin nicht als getrennt gelten.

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

- Bestandsfassung 52 ist gebaut (`tests/storeSchema52.spec.ts`, Ausgangsstände 40 bis 51). Eine offene alte App neben der neuen verliert keine Messung und zeigt «App aktualisieren» (`tests/real/fassung.real.ts`, V1 und V2, ein Lauf am echten Stack; zweiter Lauf offen).
- Die Übernahme zieht auch `health_entries` um. Deren Abgleich hat am Stand `cb6e54de` nachgewiesene Fehler (`ABGLEICH-REAL.md`, G1 bis G8); erst danach Schritt 5.
- Erledigt: Sammeldatei mit den offenen Migrationen zweimal auf einem nachgebauten Grundstand eingespielt, fehlerfrei (Zeitplaner nachgestellt; `20260924100000_push.sql` brach dort mangels Tresor ab).
- Abnahme auf zwei echten Geräten nach dem Einspielen.
