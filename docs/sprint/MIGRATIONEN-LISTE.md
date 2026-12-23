# Alle offenen Änderungen an der Datenbank, in einer Reihenfolge

Stand 23.12.2026. **Nichts davon ist eingespielt.** Freigeben kann nur der Betreiber. Einzelheiten zu den sechs: [MIGRATIONEN-EINSPIELEN.md](MIGRATIONEN-EINSPIELEN.md).
Alles Gemessene stammt von einem lokalen Stapel, nicht vom gehosteten Dienst.

## Reihenfolge

| | Was | Stand | Muss vorher da sein |
|---|---|---|---|
| 1 | **Die sechs vom 22.12.**, in ihrer Nummernfolge, danach im Migrationsverzeichnis als erledigt eintragen | geprüft, wartet auf Freigabe | – |
| 2 | **B: Person löschen, Löschschutz** (`docs/sync/entwurf-migration.sql` auf `cloud/s-architektur`) | Entwurf; mit der ausgelieferten App geprüft, ein Mangel offen (unten) | 1 |
| 3 | Neue App | – | 1 |
| 4 | Funktion `delete-account` mit dem Aufruf `begin_account_deletion` | geprüft | 2 und ein Bildschirm «Konto weiter nutzen» |
| 5a | Gemeinsame Funktionen für Einladung und Rolle ([Entwurf](entwuerfe/gemeinsame-funktionen.sql), [Prüfung](entwuerfe/gemeinsame-funktionen-pruefung.sql)) | Entwurf, 12 Reihenfolgen geprüft | 1 |
| 5 | Athleteneinladung (`cloud/b-einladung-entwurf`) | Entwurf, Fragen offen | 5a |
| 6 | Eingangszeit der Einwilligung ([Entwurf](entwuerfe/einwilligung-eingangszeit.sql)) | Entwurf, zweimal ausführbar, 7 Fälle mit der neuen App grün | – |
| 7 | Schlüssel für versiegelte Reste nach dem Abmelden ([Entwurf 09](ENTWURF-ABMELDEN-VERSCHLUESSELT.md)) | Entwurf, SQL geprüft, App nicht gebaut | – |
| 8 | Aufbewahrung Stufe 1 ([Konzept](AUFBEWAHRUNG-90-TAGE.md)) | Konzept, Rechtsprüfung offen | 1 |
| 9 | Rolle «Beides», eigenes Profil (`cloud/s-supabase-rolle`) | Entwurf, Einbau erst nach P0; Datei jetzt `20261223100000_personal_profile.sql` | 1 und 5a |
| 10 | Löschsperre für Zusagen, Termine, Freigaben und Quellen ([Entwurf](entwuerfe/loeschsperre-ergaenzung.sql), [SRV-1](SRV-1.md)) | Entwurf, geprüft, Fremdprüfung offen; nach 12 noch einmal | 2 |
| 11 | Fassungsgrenze `20261224100000_app_gate.sql` ([SRV-1](SRV-1.md)) | lokal geprüft, Fremdprüfung offen; wirkt erst nach dem Einschalten | 1 |
| 12 | Einwilligung am Server `20261224110000_health_consent.sql` ([SRV-1](SRV-1.md)) | wie 11; Regel `health` erst mit einer App, die den Nachweis schreibt | 11 |
| 13 | Widerruf bleibt stehen `20261224120000_consent_keep_withdrawal.sql` ([SRV-1](SRV-1.md)) | lokal geprüft, auch mit Nr. 6; Fremdprüfung offen; wirkt sofort | die Tabellen der ausgelieferten Migrationen |
| – | Schutz des Widerrufs ([älterer Entwurf](entwuerfe/einwilligung-schutz.sql)), **ersetzt durch 13** | **nicht nötig**, solange nur ausgelieferte Fassungen im Umlauf sind: die heutige App kennt die Tabelle nicht | – |

5 bis 7 hängen nicht voneinander ab. Jede bekommt beim Einbau eine neue Nummer **nach** `20261222150000`.

**B nur ab `990d8d98`:** Ältere Fassungen halten den Widerruf der Planfreigabe auf, solange das Konto des Trainers gesperrt ist (gemessen, SRV-1 P1).

## Überschneidungen

| Objekt | Wer es anlegt | Was zu tun ist |
|---|---|---|
| Nummer `20261222140000` | war doppelt: die fünfte der sechs und die Rolle | **Erledigt:** Die Rolle heisst `20261223100000`. `20261222130000_consent_cleared.sql` ist dort Byte für Byte dieselbe Datei wie in den sechs |
| `lock_sync_revision` | die erste der sechs und B | Laufen die sechs nach B noch einmal, fehlt der Schutz vor Verklemmungen (gemessen, ohne Fehlermeldung). B danach erneut, oder den Patch der Architekturprüfung (`entwurf-schutzzeile.patch`) in die erste übernehmen, solange sie nicht eingespielt ist. **Den Patch haben wir nicht nachgemessen** |
| `handle_new_user` | die zweite und die dritte der sechs | Immer in der Nummernfolge |
| `push_activity_document`, `push_activity_series` | Einladung und Rolle | **Gemeinsame Fassung entworfen** (5a). Gemessen ohne sie: Läuft die Rolle zuletzt, bekommt ein eingeladener Trainer Hinweise ohne Erlaubnis; läuft die Einladung zuletzt, melden Einträge betreuter Personen sich als eigene Aktivität |
| `delete_account_data` | Rolle; die Einladung müsste ergänzen | Gemeinsame Fassung (5a), löscht auch die Einladungen beider Seiten und die Versuche |
| `purge_expired` | Rolle; Aufbewahrung Stufe 1 ergänzt sie | Gemeinsame Fassung (5a), ohne Stufe 1. Der Platz ist bezeichnet: Stufe 1 muss **vor** dem Räumen der Dokumente laufen |

**So einbauen:** 5a zuerst. In Einladung und Rolle die vier Funktionen dann ersatzlos streichen, auch im Rückweg der Einladung. Stehen sie dort noch, muss 5a nach jeder der beiden noch einmal laufen.
Der Löschschutz aus B für die neuen Tabellen steht am Ende von 5a. Dafür muss 5a **einmal nach** B, Einladung und Rolle laufen; davor gibt es die Tabellen nicht.

**B und Einladung vertragen sich** (gemessen): in beiden Reihenfolgen gleiches Schema, die Prüfung des Entwurfs je 98 von 98. Beide Rückwege laufen durch. Danach unterscheiden sich nur zwei Rechte an
`athlete_invitations` für `anon`: vorher trug die Tabelle INSERT und UPDATE, danach nicht mehr, also enger als vorher.

## Offen an den Entwürfen

**B** (Fassung `598600907` auf `cloud/s-architektur`), am echten Stapel gemessen: alle neun Fälle grün (B2, B3, B5, B6, B7 in `tests/real/loeschschutz.real.ts`)
- `resume_account` nach geräumten Daten: Konto, Profil und Athlet sind wieder da, die Rolle ist speicherbar, der Widerruf einer Einwilligung bleibt.
- Zweiter Lauf von B und erneuter Lauf der sechs bei gesperrtem Konto: kein Fehler, die Sperre hält. Rückweg geprüft.
- Registrierung über den Anmeldedienst (Athlet, Trainer), Konto ganz löschen, Löschen nach einem Abbruch wiederholen: in Ordnung.
- Nach dem Räumen sind geltende KI-Einwilligung, offene Einladungen ins eigene Team, Kalender-Abo, Gesundheitsquellen und Erinnerungstermine weg. Der Widerruf und die Push-Anmeldung der Geräte bleiben, ein Nachbarkonto verliert nichts (B7).
- **Kalender-Abo:** Anlegen während der Sperre 403. Die alte Adresse liefert nach dem Räumen noch bis zu einer Minute aus dem Zwischenspeicher der Function, danach 404; ein neues Abo nach dem Weiternutzen geht.
- **Lücke:** Ein noch angemeldetes Gerät kann während der Sperre weiter `ai_consents`, `push_due`, `push_agenda` und `push_training` schreiben (201). Nach dem Weiternutzen gelten diese Zeilen. Bei der KI-Einwilligung wäre das eine Zusage aus der Zeit der Sperre. Vorschlag: `a_refuse_deleted` auch dort. **Entworfen: Nr. 10**, dort auch `health_shares` und `health_connections`.
- **Für die App zu wissen:** Nach «Konto weiter nutzen» fehlt der Schlüssel der Gesundheitsangaben am Konto. Die alte Phrase gilt nicht mehr, das Gerät legt eine neue an; danach sind alle Angaben vom Gerät wieder im Konto und auf einem neuen Gerät lesbar. Die App muss das sagen.
- **Schon heute so, nicht durch B:** Der Server verlangt für `health_entries` keine Einwilligung. Das hält nur die App ein. **Entworfen: Nr. 12.**

**Einladung**
- Kein zweiter Lauf möglich (`relation "coach_invites" already exists`), keine Transaktion darum.
- `delete_account_data` und der Löschschutz für Einladungen: in 5a enthalten.
- Wird die Person beim Trainer gelöscht, bleibt die Einladung mit ihrer Kennung stehen, eine angenommene ohne Frist.
- Konten ohne Zeile in `athletes` bekommen `no_athlete`; die zweite der sechs ergänzt sie.
