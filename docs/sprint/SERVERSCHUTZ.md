# Serverschutz vor alten App-Fassungen (Entwurf)

Auftrag: Betreiberentscheidung 3 vom 24.12.
Zweig `cloud/serverschutz-alte-apps`, von `cloud/integration` (Schema 52) abgezweigt.
**Migrationsentwurf.** Nichts ist produktiv eingespielt, nichts ist abgenommen.

Die Nachprüfung (`cloud/abnahme-serverschutz`, `d44fe507`, Stand `152d0c98`) hat mit **Nein** geurteilt. Danach sind
N1 bis N4 und der Testausfall bearbeitet; diese Änderungen sind **noch nicht** unabhängig geprüft. N2 ist erst mit einer
Änderung in der App ganz geschlossen (unten, «Was die App tun muss»).

Grundsatz: eine Zeile überspringen oder bereinigen, nicht abweisen. Ein abgewiesener Stapel würde bei der alten App
den ganzen Abgleich anhalten. Eine Ausnahme: das Einfügen eines Personendokuments (`…230000`). Dort liest die alte App
«keine Zeile» als Erfolg, einen Fehler dagegen als Konflikt dieser einen Person.

## Was gebaut ist

| Datei | Inhalt |
|---|---|
| `supabase/migrations/20261223200000_stale_client_a.sql` | **Stufe A.** Eine Änderung am Sportlerdokument entfällt, wenn sie aus einem älteren Schema kommt oder einen Grabstein wieder mit Inhalt füllt. Eine Trainings-, Entscheidungs- oder Mahlzeitenzeile einer neueren App wird auf dem direkten Tabellenweg nicht überschrieben. **Neu (N1):** Die Eingabe des alten Geräts bleibt in `athlete_series_held` stehen, bis jemand entscheidet |
| `supabase/migrations/20261223210000_delete_person.sql` | **Migration B, SQL-Seite:** `delete_person`, `series_after_person`, `health_after_person`. Den Aufruf in der App baut P0-A5. Neu (F2): `person_health_unseen` sieht im Team auch die Gesundheitszeilen des Inhabers und antwortet nur mit ja oder nein. Neu: `conflict`, `held`, solange zu der Person etwas unentschieden ist |
| `supabase/migrations/20261223220000_stale_client_b.sql` | **Stufe B.** Für Schreiber ohne Kopf `kydon-schema/<n>`: neue sensible Werte entfallen aus Dokument und Reihen; nach einem Widerruf entfällt das Hochladen der Gesundheitsschicht; ein zurückgezogenes Ja wird nicht wiederbelebt. Neu: Ein Widerruf räumt Anlass und Metrik auch aus `athlete_series_held` |
| `supabase/migrations/20261223230000_purged_person.sql` | **Stufe C, ersetzt den Merker (N2 bis N4).** Speichert nichts. Eine alte App kann eine geräumte Person nicht unbemerkt neu anlegen: Ist die Person vor mehr als 89 Tagen angelegt, wurde im Bestand schon etwas geräumt und fehlt ihr Dokument, wird das Einfügen abgewiesen, und die alte App meldet «Abweichender Stand» |

Neue Tabelle nur `athlete_series_held`, mit RLS: lesen und löschen darf, wer im Bestand arbeiten darf; schreiben kann nur
der Auslöser. `deleted_persons` gibt es nicht mehr. Jede Datei trägt am Ende ihren Rückbau; der von `…200000` entfernt
auch offene Eingaben, vorher also nachsehen.
Nicht gebaut: B3 aus Migration B (Sperre beim Löschen des Kontos).

## Reihenfolge beim Einspielen

1. Die sechs Migrationen (`20261222100000`–`150000`) und `20261223100000_series_day_lists`.
   Auf `cloud/integration` liegen davon nur drei; die übrigen auf `cloud/p0-a5-koerperwerte`.
2. `…200000` (Stufe A).
3. `…210000` (Migration B).
4. `…220000` (Stufe B) **erst, wenn eine App ausgeliefert ist, die den Kopf sendet.** `cloud/p0-a5-koerperwerte` sendet
   ihn, `cloud/integration` noch nicht. Vorher würde Stufe B auch eine neu erteilte Einwilligung still verwerfen.
5. `…230000` (Stufe C) nach Stufe B, aus demselben Grund: Sie erkennt alte Apps am fehlenden Kopf.
6. SRV-1 (`20261224…`). Die Gesundheitsschicht schützt Stufe B **erst mit SRV-1**: Ihr Nachweis entsteht dort.
   Bis dahin gehen Gesundheitszeilen alter Apps auch nach einem Widerruf durch (F6).

`…210000` bricht ohne `lock_sync_revision` oder `…200000` ab, `…220000` ohne `series_day_lists` oder `…200000`,
`…230000` ohne `…220000`.

## Aufgehobene Eingaben (`athlete_series_held`)

- Die Zeile der neuen App gilt weiter. Die Fassung des alten Geräts liegt unverändert daneben, jede andere Eingabe für
  sich, dieselbe nur einmal.
- **Paket mit 200 Zeilen, eine geschützt:** 199 werden geschrieben, die eine aufgehoben. Scheitert eine Zeile wirklich,
  gilt keine, und die Antwort ist ein Fehler.
- **Ein Vermerk endet**, wenn die Zeile denselben Inhalt bekommt, wenn jemand ihn löscht, wenn die gelöschte Zeile nach
  90 Tagen geräumt wird, mit der Person oder mit dem Konto. Für Unentschiedenes gibt es keine Frist: Sie wäre ein stiller
  Verlust.
- Kein Vermerk entsteht, wenn das alte Gerät nichts geändert hat, nur Felder nicht kennt oder die Zeile wiederbelebt.

## Was die App tun muss (nicht gebaut, `src/**` gehört einem anderen Paket)

**1. Aufgehobene Eingaben zeigen.** Ohne das geht nichts verloren, aber niemand erfährt davon.

- Bei jedem Abgleich alle Zeilen aus `athlete_series_held` des Bestands lesen (`id, athlete_id, kind, entry_id, day, payload,
  device_id, held_at`, nach `held_at`), nicht nur neue. Fehlt die Tabelle (404), weiter wie bisher.
- Je Vermerk eine Konfliktfrage im bestehenden Weg. `payload` vorher durch dieselbe Prüfung wie eine Zeile schicken
  (Schema 42).
- **Übernehmen:** `push_series` mit der gewählten Fassung und der bekannten Revision; erst nach `ok` oder `same` den Vermerk
  löschen. **Behalten:** nur löschen. Immer nach `id` löschen, nie nach Eintrag: Es kann ein weiterer dazugekommen sein.
- `delete_person`: Antwort `conflict` mit `why: 'held'` behandeln wie die übrigen: erst fragen, dann erneut.
- In den Datenexport aufnehmen.

**2. Geräumte Person: fragen statt neu anlegen (N2).** `src/lib/supabase/sync.ts` auf `cloud/p0-a5-koerperwerte`
(`52fe778a`, Zeile 1015), `goneThere` ohne Kopf am Server:

```ts
known !== undefined
  ? purgedThrough >= known.revision
  : legacy?.seen[id] !== undefined || base.conflicts.some((c) => c.area === 'person' && c.id === id && !c.mineGone)
```

Der zweite Teil ist nötig: Nach dem ersten Abgleich ist `legacy` weg, und der nächste legte die Person doch an.
In einem Wegwerf-Bau gemessen: Es entsteht nichts, die Frage steht offen, die Person bleibt auf dem Gerät.

**3. Messung 4 (F1)** bleibt wie unten beschrieben.

## Was der Betreiber entscheiden müsste

Nichts davon ist eingebaut; der Entwurf verlängert die Aufbewahrung gelöschter Personen nicht.

- **Leere Personen-Grabsteine länger als 90 Tage behalten** (Kennung und Zeitpunkt, kein Inhalt), etwa bis keine alte App mehr
  zugelassen ist. Damit wäre die Erkennung sicher statt aus dem Anlagedatum erschlossen. Ohne diese Entscheidung bleibt es
  bei Stufe C.
- **Eine Frist für unentschiedene Eingaben.** Heute keine. Jede Frist verwirft am Ende etwas ungefragt.

## Gemessen (lokaler Stapel, Netz nach aussen gesperrt, je ein Lauf)

Stapel: Datenbank, Anmeldedienst und PostgREST in einem internen Docker-Netz. Zeitpläne mit Adressen nach aussen: 0.

| Lauf | Ergebnis |
|---|---|
| Unveränderter Stand `152d0c98`, echte Apps, Abschnitte 7 bis 9 | 5 von 10: N1, N2 und N3 nachgestellt |
| Stapelprüfung (`pruefung.mjs`) ohne SRV-1, sechsmal auf frischem Stapel | je 19 bestanden, 0 Fehler, 1 übersprungen (nur mit SRV-1) |
| Stapelprüfung mit SRV-1 darüber | 19 bestanden, 0 Fehler, 1 übersprungen (nur ohne SRV-1) |
| Gegenprobe: Zeilenschutz, Stufe C und Räumen nach Widerruf entfernt | 6 Fälle rot |
| Echte Apps (`echte-app.mjs`, alte App `fcb5f5c8` und `p0-a5` `52fe778a`, ohne SRV-1) | 38 von 39; offen nur N2 nach der Aktualisierung |
| Abschnitt 8 mit der Änderung aus «Was die App tun muss», Punkt 2 (Wegwerf-Bau) | 4 von 4, Frage steht offen |
| Migrationen zweimal erneut angewendet; Rückbau; zweimal erneut | ohne Fehler, danach gleich viele Funktionen, Auslöser und Tabellen |
| `npm run lint`, `npm run security` | bestanden |

**Testausfall:** `stapel.sh` kehrte zurück, bevor PostgREST horchte. Nach fünf Neustarts nahm der Dienst 160 bis 205 ms lang
keine Verbindung an. Jetzt wartet das Skript auf Anmeldedienst und PostgREST. Dass der frühere Ausfall derselbe war, ist ohne
seine Ausgabe nicht beweisbar.

**Playwright:** `pruefung.test.mjs` wurde vom normalen Lauf geladen, die Fälle liefen dort ohne Stapel an; gezählt wurden sie
nicht. Die Datei heisst jetzt `pruefung.mjs`; der Lauf nennt sie nicht mehr. Kein Fall ist entfallen; der zum Merker ist durch
den zu Stufe C ersetzt.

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
- **Stufe C schliesst aus dem Anlagedatum.** Auch eine alte, noch nie hochgeladene Person (etwa aus einer Sicherung) wird
  einer alten App abgewiesen, wenn im Bestand schon etwas geräumt wurde: sichtbar, bis zur Aktualisierung. Eine falsch
  gehende Geräteuhr beim Anlegen kann die Erkennung umgehen.
- Trainings- und Gesundheitszeilen einer abgewiesenen Person entfallen; gemeldet ist die Person, nicht jede Zeile.
- Auf dem alten Gerät selbst ersetzt der neuere Stand weiterhin die eigene Eingabe; sie liegt dann nur noch im Konto.
- Der alte Löschweg (F5) nimmt offene Vermerke ohne Frage mit; erst `delete_person` prüft sie.
- Einzelne geräumte Trainingszeilen lebender Personen bleiben ungeschützt.
- `health_after_person` lässt den Chiffretext in den als gelöscht markierten Zeilen stehen.
- Der Kopf ist fälschbar. Er schützt vor alten Apps, nicht vor Absicht.
- Freitext wird nicht geprüft.
- Im Team zählt nur der Widerruf der schreibenden Person, nicht der des Eigentümers.

## Nicht gemessen

- Der gehostete Dienst und die Produktion.
- SRV-1 zusammen mit den echten Apps.
- Gesundheitsschicht in den echten Apps (Passphrase, Verschlüsselung).
- Entscheiden über einen Vermerk in der App (nur über PostgREST), und Gleichzeitigkeit beim Aufheben.
- Löschen und Wiederherstellen einer Person über die Oberfläche der neuen App.
- Widerruf und Einwilligung über die Oberfläche (beides per SQL nachgestellt).
- Team-Abläufe in der App, Gleichzeitigkeit, Sperrkonflikte, Last (die Teamprüfung oben läuft nur über PostgREST).
- WebKit und Firefox.

## Nachstellen

```bash
D=<leerer Ordner ausserhalb des Repos>; mkdir -p $D/mig   # alle Migrationen samt der vier aus p0-a5 nach $D/mig
tests/real/serverschutz/stapel.sh $D
set -a; . $D/stapel.env; set +a
node --test tests/real/serverschutz/pruefung.mjs     # mit SRV-1 im Stapel: SSZ_SRV1=1
```

`echte-app.mjs` braucht zusätzlich je einen Bau der alten und der neuen App; die Variablen stehen im Kopf der Datei.
Mit gesetztem `SSZ_JWT` behält ein neuer Stapel den Schlüssel, die Bauten bleiben brauchbar.
