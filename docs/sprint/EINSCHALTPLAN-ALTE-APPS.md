# Einschaltplan: alte App-Fassungen abweisen

Auftrag: Betreiberentscheidung 3 vom 26.12. Zweig `cloud/alte-apps-hitze`, auf `cloud/integration`.
**Nichts ist produktiv eingespielt oder eingeschaltet, nichts ist unabhängig geprüft oder abgenommen.**

## Was schon da war und was fehlte

| Schutz | Stand |
|---|---|
| Datenbank weist einzelnes Wiederbeleben ab (Stufen A bis C, `delete_person`, Kontolöschung) | vorhanden, [SERVERSCHUTZ.md](SERVERSCHUTZ.md) |
| Neue App: Hinweis «Jetzt aktualisieren» in 8 Sprachen, Rückfrage vor dem Wiederhochladen | vorhanden |
| **Grenze nach Fassung** (`20261224100000_app_gate.sql`, bisher nur auf `cloud/srv-1-server`) | fehlte, jetzt übernommen und erweitert |

Erweitert wurde die Grenze um vier Punkte:

- Ein altes Gerät mit eingeschaltetem Teilen lädt widerrufene Check-ins nicht wieder hoch (`shared_checkins`, Bereich `health`).
- Teambeitritt am alten Gerät ist gesperrt (`accept_team_invite`), denn beim Beitritt räumt die alte App ihren Bestand.
- Wechselt das Team an anderer Stelle, räumte die alte App das Gerät bei **jedem** Lauf, samt dem seither Eingetragenen (Quelltext der alten App).
  Ab dem Einspielen merkt sich die Datenbank darum je Sitzung, welchen Bestand sie zuletzt nannte, und `my_pool_owner` bleibt der
  alten App gegenüber dabei, auch nach einem Rückfall auf Grenze 0. Lesen und schreiben kann sie während der Sperre nichts.
- Heben geht erst, wenn sich mindestens ein Gerät mit der neuen Fassung gemeldet hat. Sonst sperrte die Grenze auch die neue App aus.

## Was die ausgelieferte App tut

Gemessen mit dem echten Bau von `d951eec9` am lokalen Stapel (`tests/real/alteApps/echte-app.mjs`):

| Lage | Verhalten |
|---|---|
| Abgleich von selbst wird abgewiesen | **Kein Hinweis.** Die App misst weiter, der Abgleich ruht |
| «Jetzt abgleichen» | **Kein Fehler, kein Grund.** Nur «Zuletzt abgeglichen» bleibt stehen |
| Ungesendetes | Bleibt vollständig auf dem Gerät, auch nach dreimal Laden; die Anmeldung bleibt |
| Neue App ist ausgeliefert | Die alte ersetzt sich ohne Zutun (gemessen rund 5 s, sobald sie nachsieht: beim Start, beim Zurückkehren, wieder online, stündlich) |
| Danach | Ungesendetes geht von selbst ins Konto (rund 3 s), ohne Rückfrage |
| Konto wurde geleert | Ohne Grenze füllt die alte App es wieder (Gegenprobe). Mit Grenze bleibt es leer; nach der Aktualisierung fragt die neue App |
| Person anderswo gelöscht | Lebt nicht auf. Die neue App zeigt beide Fassungen zur Wahl |
| Konto gelöscht | Kein Rest entsteht. Hinweis der alten App: «Deine Anmeldung ist abgelaufen …» |
| Teamwechsel vor dem Heben (Gerät seither ohne Abgleich) oder während der Sperre | Gerät behält alles, auch nach mehreren Läufen. Nach der Aktualisierung geht Eigenes ins eigene Konto, Ungesendetes aus dem Team in die Sicherung im Profil |

Der alten App lässt sich der verständliche Hinweis nicht nachträglich beibringen. Er gilt für Fassungen ab Schema 58. Für die
alte hilft, dass sie sich selbst ersetzt. Darum zuerst ausliefern, dann warten, dann sperren.

**Vorschlag:** kurze Nachricht an alle (Betreiber): «Öffne KYDON einmal mit Netz, dann bist du auf dem neuesten Stand.»

## Reihenfolge

Die **Sofortkorrektur `bcfc40785` genügt nicht**: Sie trägt weiter Schema 48 und keinen Fassungskopf. Nach ihr allein würde die
Grenze alle aussperren. Nötig ist eine App mit Kopf `kydon-schema/58` oder höher.

| Nr. | Schritt | Weiter, wenn |
|---|---|---|
| 1 | Externe Sicherung, Wiederherstellung erprobt | Beleg liegt vor |
| 2 | Alle Migrationen in Nummernfolge einspielen (`--include-all`, falls eine höhere vorausging) | Grenze steht auf 0, niemand wird abgewiesen |
| 3 | App mit Schema 58 ausliefern und produktiv nachprüfen | Neue App gleicht ab |
| 4 | Fassung vermerken: `insert into public.app_releases (schema_version) values (58);` | |
| 5 | Prüfung einschalten, Grenze bleibt 0 (unten) | Alte und neue App gleichen weiter ab |
| 6 | Zählen: `select * from public.app_version_share(58);` | Mindestens ein Gerät mit 58. Fehlt es, kommt der Kopf nicht an: **nicht** heben |
| 7 | Grenze heben, erst `documents`, dann `health` (unten) | Neue App gleicht ab; Antwort 426 ist im Browser lesbar |
| 8 | Eine Woche beobachten: Anteil alter Geräte, Rückmeldungen | |

Schritt 5, mit den Rechten des Datenbankbetreibers:

```sql
alter role authenticator set pgrst.db_pre_request = 'public.check_app_version';
notify pgrst, 'reload config';
```

Schritt 7. Ohne Beleg verlangt die Funktion 14 Tage seit der Auslieferung und weniger als 2 % alte Geräte. Mit Beleg geht es sofort:

```sql
select public.set_app_gate('documents', 58, '<Beleg, mindestens 20 Zeichen>');
select public.set_app_gate('health',    58, '<Beleg, mindestens 20 Zeichen>');
```

**Empfehlung:** Zwischen Schritt 3 und 7 mindestens 48 Stunden (KYDON-Festlegung, kein Messwert). Wer die App in dieser Zeit
einmal öffnet, merkt von der Sperre nichts.

## Rückfall

| Fall | Schritt | Wirkung |
|---|---|---|
| Neue Geräte werden abgewiesen, viele Rückmeldungen | `select public.set_app_gate('documents', 0); select public.set_app_gate('health', 0);` | Sofort. Alte Apps holen Ungesendetes nach (gemessen) |
| Prüfung stört selbst | `alter role authenticator reset pgrst.db_pre_request; notify pgrst, 'reload config';` | Nach dem Neuladen |
| App muss zurück auf Schema 48 | **Zuerst** Grenze 0, dann App zurück | Sonst ist die zurückgenommene App ausgesperrt |
| Migration ganz zurück | Rückbau am Ende der Migrationsdatei, **mit der Warnung unten** | Erprobt: Rückbau und Wiedereinspielen ergeben denselben Fingerabdruck |

Nach dem Rückfall können alte Geräte geleerte Konten wieder füllen.

**Teamwechsel und Rückfall (gemessen):** Hat jemand während der Sperre das Team gewechselt, nennt die Datenbank dem alten Gerät
auch nach Grenze 0 den bisherigen Bestand. Eigenes geht ins eigene Konto, Ungesendetes aus dem alten Team bleibt auf dem Gerät, bis die neue
App es in die Sicherung legt. Den neuen Bestand zeigt erst die neue App.

**Der Rückbau der Migration ist nicht verlustfrei.** Danach räumt jedes alte Gerät mit solchem Vermerk beim nächsten Abgleich
seinen Bestand samt Ungesendetem. Vorher zählen; nur bei 0 zurückbauen, sonst bei Grenze 0 stehen bleiben:

```sql
select count(*) from public.app_session_pools where held;
```

## Restfälle: Hier kann ein altes Gerät noch Ungesendetes verlieren

Alle setzen einen Teamwechsel **und** eine nicht aktualisierte App voraus. Der Server kennt nur seine Antwort, nicht den Speicher des Geräts.

1. **Teamwechsel vor dem Einspielen**, und das alte Gerät hat seither nicht abgeglichen. Es gilt der Teamstand vom Tag des Einspielens.
2. **Der letzte Abgleich vor dem Heben brach nach dem Teamwechsel ab** (Netz weg zwischen Antwort und Abschluss). Das Gerät ist dann schon
   geräumt, wie immer bei einem Wechsel, und räumt während der Sperre bei jedem Lauf wieder.
3. **Anmeldung abgelaufen und auf demselben alten Gerät neu angemeldet**, während es einen Teambestand trägt. Die neue Sitzung gilt als eigener Bestand.
   Nach einem gewollten Abmelden stimmt das, denn dabei vergisst die App ihren Bestand.

Je länger zwischen Schritt 2 und 7, desto mehr alte Geräte sind vermerkt. Die drei Fälle sind aus dem Quelltext abgeleitet, nicht gemessen.

## Was frei bleibt

Anmelden, Einwilligung und Widerruf, Freigabe beenden, Person oder Zweitschrift löschen, Team verlassen. Eine Sperre darf niemanden
daran hindern, Daten zu entfernen.

## Grenzen

- Der Fassungskopf lässt sich fälschen. Die Grenze schützt vor alten Apps, nicht vor Angriffen; dafür gelten die Zugriffsregeln.
- Geräte, die nur lesen, melden ihre Fassung nicht und zählen als alt. Der Anteil ist eine Obergrenze.
- Ein Gerät, das nie wieder online geht, behält sein Ungesendetes nur bei sich.
- Setzt jemand am alten Gerät den Gesundheitsschlüssel neu, fehlt die Zweitschrift am Server bis zur Aktualisierung (aus dem Quelltext, nicht gemessen).
- Am gehosteten Dienst ist nichts gemessen. Dass der Kopf ankommt und 426 im Browser lesbar ist, zeigt erst Schritt 6 und 7.

## Vom Betreiber

1. `app_sessions` speichert je Anmeldung Nutzer, Sitzung, Fassung und Tag, 60 Tage lang (täglicher Löschlauf `app-sessions-purge-daily`).
   `app_session_pools` speichert für Trainer in Teams den Bestand je Anmeldung, bis die Anmeldung endet. Für beides braucht die Datenschutzerklärung einen Satz, **vor** Schritt 5.
2. Zeitpunkt von Schritt 7 und die Nachricht an alle.

## Nachweis

| Prüfung | Ergebnis |
|---|---|
| `tests/real/alteApps/grenze.mjs` (Datenbank, Anmeldedienst, PostgREST) | 7 von 7 |
| `tests/real/alteApps/echte-app.mjs` (alter und neuer Bau im Browser, mit Service Worker) | 29 von 29 |
