# Serverschutz vor alten App-Fassungen (Entwurf)

Auftrag: Betreiberentscheidung 3 vom 24.12.
Zweig `cloud/serverschutz-alte-apps`, von `cloud/integration` (Schema 52) abgezweigt.
**Migrationsentwurf.** Nichts ist produktiv eingespielt, nichts ist abgenommen.

Die Fremdprüfung (`cloud/abnahme-serverschutz`, `57d5efaf`, Stand `4e57a368`) hat mit **Nein** geurteilt. Danach sind
F2, F3 und F4 bearbeitet (siehe unten); diese Änderungen sind **noch nicht** unabhängig geprüft.

Grundsatz: eine Zeile überspringen oder bereinigen, nicht abweisen. Ein abgewiesener Stapel würde bei der alten App
den ganzen Abgleich anhalten.

## Was gebaut ist

| Datei | Inhalt |
|---|---|
| `supabase/migrations/20261223200000_stale_client_a.sql` | **Stufe A.** Eine Änderung am Sportlerdokument entfällt, wenn sie aus einem älteren Schema kommt oder einen Grabstein wieder mit Inhalt füllt. Neu (F3): Eine Trainings-, Entscheidungs- oder Mahlzeitenzeile einer neueren App wird auf dem direkten Tabellenweg nicht mehr überschrieben |
| `supabase/migrations/20261223210000_delete_person.sql` | **Migration B, SQL-Seite:** `delete_person`, `series_after_person`, `health_after_person`. Den Aufruf in der App baut P0-A5. Neu (F2): `person_health_unseen` sieht im Team auch die Gesundheitszeilen des Inhabers und antwortet nur mit ja oder nein |
| `supabase/migrations/20261223220000_stale_client_b.sql` | **Stufe B.** Für Schreiber ohne Kopf `kydon-schema/<n>`: neue sensible Werte entfallen aus Dokument und Reihen; nach einem Widerruf entfällt das Hochladen der Gesundheitsschicht; ein zurückgezogenes Ja wird nicht wiederbelebt |
| `supabase/migrations/20261223230000_person_marker.sql` | **Neu (F4), braucht eine Entscheidung.** Nach dem Räumen eines Grabsteins bleibt ein Merker (Konto, Person, Zeitpunkt; kein Inhalt). Damit legt eine alte App (Schema 42) die Person nicht neu an; eine neuere darf sie zurückholen |

Eine neue Tabelle nur in `…230000` (`deleted_persons`, RLS ohne Regel, kein Zugriff für Nutzer); sonst keine, und
keine neuen Zugriffsregeln. Jede Datei trägt am Ende ihren Rückbau.
Nicht gebaut: B3 aus Migration B (Sperre beim Löschen des Kontos).

## Reihenfolge beim Einspielen

1. Die sechs Migrationen (`20261222100000`–`150000`) und `20261223100000_series_day_lists`.
   Auf `cloud/integration` liegen davon nur drei; die übrigen auf `cloud/p0-a5-koerperwerte`.
2. `…200000` (Stufe A).
3. `…210000` (Migration B).
4. `…220000` (Stufe B) **erst, wenn eine App ausgeliefert ist, die den Kopf sendet.** `cloud/p0-a5-koerperwerte` sendet
   ihn, `cloud/integration` noch nicht. Vorher würde Stufe B auch eine neu erteilte Einwilligung still verwerfen.
5. `…230000` (Merker) nur nach der Entscheidung zur Aufbewahrung; unabhängig von den anderen, nach `…200000`.
6. SRV-1 (`20261224…`). Die Gesundheitsschicht schützt Stufe B **erst mit SRV-1**: Ihr Nachweis entsteht dort.
   Bis dahin gehen Gesundheitszeilen alter Apps auch nach einem Widerruf durch (F6).

`…210000` bricht ohne `lock_sync_revision` ab, `…220000` ohne `series_day_lists`.

## Gemessen (lokaler Stapel, Netz nach aussen gesperrt, je ein Lauf)

Stapel: Datenbank, Anmeldedienst und PostgREST in einem internen Docker-Netz. Zeitpläne mit Adressen nach aussen: 0.

| Lauf | Ergebnis |
|---|---|
| Stapelprüfung (`pruefung.test.mjs`) ohne SRV-1 | 14 bestanden, 0 Fehler, 1 übersprungen (nur mit SRV-1) |
| Stapelprüfung mit SRV-1 darüber | 14 bestanden, 0 Fehler, 1 übersprungen (nur ohne SRV-1) |
| Gegenprobe: Zeilenschutz, Merker und Teamprüfung entfernt | die 3 zugehörigen Fälle rot |
| Echte Apps (`echte-app.mjs`, alte App und `p0-a5` `97e5a7a2`, ohne SRV-1) | 29 von 29 |
| Gegenprobe mit den echten Apps ohne den Zeilenschutz | 26 von 29; der neuere Trainingseintrag geht ohne Frage verloren |
| Migrationen erneut angewendet; Rückbau und zweimal erneut | ohne Fehler; nach dem Rückbau keine eigene Funktion und Tabelle übrig |
| `npm run security` | bestanden (4 mittlere Funde in `npm audit`, unter der Schwelle) |

Ein Lauf der Stapelprüfung nach den Änderungen hatte 1 Fehler von 15; die Ausgabe dazu ging verloren. Sieben weitere
Läufe auf frischem Stapel waren ohne Fehler. Die Ursache ist **nicht** bekannt.

Zeilenschutz mit den echten Apps (F3): Ändert nur das alte Gerät eine Zeile der neuen App, hält der Server sie bis zur
Aktualisierung fest; danach kommt die Änderung ohne Frage ins Konto. Haben beide geändert, bleibt am Server der Wert
der neuen App, und nach der Aktualisierung fragt die App.

Die fünf Messungen aus der Architekturprüfung:

| Nr. | Frage | Echte Apps | Nur PostgREST |
|---|---|---|---|
| 1 | Verhält sich die alte App beim übersprungenen Schreiben richtig? | ja: Konfliktfrage, Server bleibt beim neuen Stand | ja |
| 2 | Übersprungene Zeile hält den Stapel nicht an | ja (200 Tage, einer gelöscht) | ja |
| 3 | Upsert verhält sich wie Update | nicht eigens gemessen | ja |
| 4 | Nach der Aktualisierung geht keine Eingabe verloren | ja für die ungesendete Messung; siehe unten | – |
| 5 | Neue App mit gültiger Einwilligung bleibt unverändert | ja (schreiben, ändern, nach Widerruf räumen), Einwilligung per SQL | ja |

## Beobachtungen und Grenzen

- **Messung 4, Körperwerte (F1), offen:** Die Fremdprüfung hat die Ursache belegt. Wer in der alten App «Diesen Bestand
  hochladen» drückt, verliert nach der Aktualisierung den neueren Wert der neuen App ohne Rückfrage. Der Fehler liegt in
  der neuen App (`sync.ts`, Vermerk `seen`) und wird dort behoben (P0-A5), nicht in SQL.
- Im Team bleibt eine Löschung durch den Trainer offen, solange der Inhaber lebende Gesundheitszeilen zu der Person hat.
  Der Trainer kann sie nicht kennen; löschen kann dann nur der Inhaber.
- Der alte Löschweg (PATCH auf `deleted_at`) bleibt offen, solange eine App ihn nutzt (F5).
- Nie erteilte Einwilligung zählt nicht als Widerruf (F7). Ein `trainingBlocks`-Eintrag, der kein Objekt ist, weist das
  Schreiben ab (F8). Beides unverändert.
- Stufe A hält auch echte Änderungen eines alten Geräts am Dokument zurück, bis die App aktualisiert ist.
- Ohne `…230000` kann eine alte App die Person nach 90 Tagen neu anlegen. Mit ihr bleiben einzelne geräumte
  Trainingszeilen lebender Personen weiter ungeschützt.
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
- Team-Abläufe in der App, Gleichzeitigkeit, Sperrkonflikte, Last (die Teamprüfung oben läuft nur über PostgREST).
- WebKit und Firefox.

## Nachstellen

```bash
D=<leerer Ordner ausserhalb des Repos>; mkdir -p $D/mig   # alle Migrationen samt der vier aus p0-a5 nach $D/mig
tests/real/serverschutz/stapel.sh $D
set -a; . $D/stapel.env; set +a
node --test tests/real/serverschutz/pruefung.test.mjs     # mit SRV-1 im Stapel: SSZ_SRV1=1
```

`echte-app.mjs` braucht zusätzlich je einen Bau der alten und der neuen App; die Variablen stehen im Kopf der Datei.
