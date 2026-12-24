# Serverschutz vor alten App-Fassungen (Entwurf)

Auftrag: Betreiberentscheidung 3 vom 24.12.
Zweig `cloud/serverschutz-alte-apps`, von `cloud/integration` (Schema 52) abgezweigt.
**Migrationsentwurf.** Nichts ist produktiv eingespielt, nichts ist abgenommen, eine unabhängige Prüfung fehlt.

Grundsatz: eine Zeile überspringen oder bereinigen, nicht abweisen. Ein abgewiesener Stapel würde bei der alten App
den ganzen Abgleich anhalten.

## Was gebaut ist

| Datei | Inhalt |
|---|---|
| `supabase/migrations/20261223200000_stale_client_a.sql` | **Stufe A.** Eine Änderung am Sportlerdokument entfällt, wenn sie aus einem älteren Schema kommt oder einen Grabstein wieder mit Inhalt füllt |
| `supabase/migrations/20261223210000_delete_person.sql` | **Migration B, SQL-Seite:** `delete_person`, `series_after_person`, `health_after_person`. Den Aufruf in der App baut P0-A5 |
| `supabase/migrations/20261223220000_stale_client_b.sql` | **Stufe B.** Für Schreiber ohne Kopf `kydon-schema/<n>`: neue sensible Werte entfallen aus Dokument und Reihen; nach einem Widerruf entfällt das Hochladen der Gesundheitsschicht; ein zurückgezogenes Ja wird nicht wiederbelebt |

Keine neuen Tabellen, keine neuen Zugriffsregeln. Jede Datei trägt am Ende ihren Rückbau.
Nicht gebaut: B3 aus Migration B (Sperre beim Löschen des Kontos).

## Reihenfolge beim Einspielen

1. Die sechs Migrationen (`20261222100000`–`150000`) und `20261223100000_series_day_lists`.
   Auf `cloud/integration` liegen davon nur drei; die übrigen auf `cloud/p0-a5-koerperwerte`.
2. `…200000` (Stufe A).
3. `…210000` (Migration B).
4. `…220000` (Stufe B) **erst, wenn eine App ausgeliefert ist, die den Kopf sendet.** Heute sendet ihn weder
   `cloud/integration` noch `cloud/p0-a5-koerperwerte`; er kommt mit dem Paket `srv-1-app`. Vorher würde Stufe B
   auch eine neu erteilte Einwilligung der neuen App still verwerfen.
5. SRV-1 (`20261224…`) danach. Mit SRV-1 kann Stufe B entfallen, Stufe A bleibt.

`…210000` bricht ohne `lock_sync_revision` ab, `…220000` ohne `series_day_lists`.

## Gemessen (lokaler Stapel, Netz nach aussen gesperrt, je ein Lauf)

Stapel: Datenbank, Anmeldedienst und PostgREST in einem internen Docker-Netz. Zeitpläne mit Adressen nach aussen: 0.

| Lauf | Ergebnis |
|---|---|
| Stapelprüfung (`pruefung.test.mjs`) ohne SRV-1 | 11 bestanden, 0 Fehler, 1 übersprungen (nur mit SRV-1) |
| Stapelprüfung mit SRV-1 darüber | 11 bestanden, 0 Fehler, 1 übersprungen (nur ohne SRV-1) |
| Gegenprobe: eigene Auslöser entfernt (SRV-1 da) | 3 bestanden, 8 Fehler |
| Echte Apps (`echte-app.mjs`, ohne SRV-1) | 18 von 18 |
| Gegenprobe mit den echten Apps, ohne eigene Auslöser | 14 von 18; rot: alte App überschreibt das neue Dokument, bringt sensible Werte zurück, belebt die gelöschte Person, lädt ihren Tag hoch |
| Migrationen zweimal angewendet; Rückbau und erneutes Anwenden | ohne Fehler; nach dem Rückbau keine eigene Funktion übrig |
| `npm run security` | bestanden (4 mittlere Funde in `npm audit`, unter der Schwelle) |

Die fünf Messungen aus der Architekturprüfung:

| Nr. | Frage | Echte Apps | Nur PostgREST |
|---|---|---|---|
| 1 | Verhält sich die alte App beim übersprungenen Schreiben richtig? | ja: Konfliktfrage, Server bleibt beim neuen Stand | ja |
| 2 | Übersprungene Zeile hält den Stapel nicht an | ja (200 Tage, einer gelöscht) | ja |
| 3 | Upsert verhält sich wie Update | nicht eigens gemessen | ja |
| 4 | Nach der Aktualisierung geht keine Eingabe verloren | ja für die ungesendete Messung; siehe unten | – |
| 5 | Neue App mit gültiger Einwilligung bleibt unverändert | ja (schreiben, ändern, nach Widerruf räumen), Einwilligung per SQL | ja |

## Beobachtungen und Grenzen

- **Messung 4, Körperwerte:** Nach der Aktualisierung stand im letzten Lauf das auf dem alten Gerät eingegebene
  Gewicht (80) auf dem Server statt des Werts der neuen App (77), ohne offene Frage. Davor war in der alten App
  «Diesen Bestand hochladen» gedrückt worden. In einem früheren Lauf ohne diesen Druck kam eine Konfliktfrage und
  der Server behielt 77. Dass der Knopfdruck die Ursache ist, ist eine Vermutung, nicht geprüft.
- Stufe A hält auch echte Änderungen eines alten Geräts am Dokument zurück, bis die App aktualisiert ist.
- Grabsteine werden nach 90 Tagen entfernt; danach kann eine alte App die Person neu anlegen.
- `health_after_person` lässt den Chiffretext in den als gelöscht markierten Zeilen stehen.
- Der Kopf ist fälschbar. Er schützt vor alten Apps, nicht vor Absicht.
- Freitext wird nicht geprüft.
- Im Team zählt nur der Widerruf der schreibenden Person, nicht der des Eigentümers.

## Nicht gemessen

- Der gehostete Dienst und die Produktion.
- SRV-1 zusammen mit den echten Apps.
- Gesundheitsschicht in den echten Apps (Passphrase, Verschlüsselung).
- Löschen und Wiederherstellen einer Person über die Oberfläche der neuen App.
- Widerruf und Einwilligung über die Oberfläche (beides per SQL nachgestellt).
- Team-Szenarien, Gleichzeitigkeit, Sperrkonflikte, Last.
- WebKit und Firefox.

## Nachstellen

```bash
D=<leerer Ordner ausserhalb des Repos>; mkdir -p $D/mig   # alle Migrationen samt der vier aus p0-a5 nach $D/mig
tests/real/serverschutz/stapel.sh $D
set -a; . $D/stapel.env; set +a
node --test tests/real/serverschutz/pruefung.test.mjs     # mit SRV-1 im Stapel: SSZ_SRV1=1
```

`echte-app.mjs` braucht zusätzlich je einen Bau der alten und der neuen App; die Variablen stehen im Kopf der Datei.
