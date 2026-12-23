# Migrationen zum Abgleich: eine Reihenfolge

Stand 23.12.2026. **Nichts eingespielt.** B ist ein Entwurf ohne Freigabe: [entwurf-migration.sql](entwurf-migration.sql). Die sechs sind auf `cloud/s-supabase` geprüft
(`docs/sprint/MIGRATIONEN-EINSPIELEN.md`).

## 1. Reihenfolge

| | Migration | Hängt ab von | Allein nützlich? |
|---|---|---|---|
| 1 | `20261222100000_sync_revisions` | – | nein, erst mit der neuen App. Für sie zwingend |
| 2 | `…110000_new_user_identity` | – | **ja**, sofort für neue Konten |
| 3 | `…120000_account_both` | – | erst mit der neuen App |
| 4 | `…130000_consent_cleared` | – | erst mit der neuen App |
| 5 | `…140000_health_entries_touch_insert` | – | ja, kleine Absicherung |
| 6 | `…150000_health_person_tombstone` | – | **ja** |
| 7 | **B**, eine neue Datei mit späterer Nummer | **1, 3 und 6**, verlangt sie beim Start | B2 und B3 ja; B1 erst mit der neuen App |

**Danach die App, zuletzt `delete-account`** mit dem neuen Aufruf. Zurück in umgekehrter Folge; B muss vor Nummer 1 weg.

**Berichtigt:** Früher stand hier `delete-account` vor der App. Das wäre falsch. Erst dieser Aufruf setzt den Vermerk, und scheitert danach das Löschen, ist das Konto gesperrt. «Konto weiter nutzen» bietet bisher
keine App an, weder die ausgelieferte noch `cloud/p0-nachtrag` oder `cloud/b-konto-abo` (Hinweis der Sitzung Zahlung/Konto, nachgesehen). B allein sperrt niemanden. Der Bildschirm ist also Voraussetzung für den Aufruf, nicht für B.

**Überholt:** `delete_person` aus `VORSCHLAG-PERSON-LOESCHEN.md` und der Löschschutz aus `vorschlag-loeschschutz.md`, beide in B enthalten. Zwei Fassungen von `delete_person` nebeneinander
darf es nicht geben: Sie haben verschiedene Parameter, Postgres behielte beide.
**Nicht in B:** `einwilligung-schutz.sql` (Schutz des Widerrufs). Nach dem Code nicht nötig, solange keine ausgelieferte App bedingungslos in `sensitive_consents` schreibt.

### Gemessen (lokales Postgres 16, 46 ausgelieferte Migrationen)

Die sechs bleiben unverändert; der frühere Patch für `…100000` ist hinfällig und entfernt. B schützt den Zähler jetzt selbst, mit einem Auslöser an `sync_revisions`, den kein erneuter Lauf der sechs wegnimmt.

| Prüfung | Ergebnis |
|---|---|
| Die sechs, dann B, auch zweimal | läuft durch, gleiches Schema |
| Die sechs, B, dann die sechs noch einmal | läuft durch. Unterschied nur im Text von `handle_new_user`, gleiche Wirkung |
| **B vor den sechs** oder nach nur einem Teil | **bricht mit klarer Meldung ab**, ändert nichts |
| Rückweg | genau das Schema ohne B |

Unter Last, acht Verbindungen auf einem Konto, 15 s. Die Last ist weit über dem Alltag:

| | Kontolöschungen gelungen | gescheitert | Verklemmungen |
|---|---|---|---|
| die sechs, dann B | 94 | 0 | 0 |
| danach die sechs noch einmal (Fassung vor der letzten Ergänzung) | 108 | 0 | 0 |
| zum Vergleich ohne den Auslöser am Zähler | 40 | **27** | 86 |


**Zweiter Fund, unabhängig von B:** `…110000` und `…120000` legen beide `handle_new_user` an. Läuft `…110000` zuletzt, geht `self_testing` bei neuen Konten still verloren (18 der 40 Zufallsreihenfolgen). In der Nummernfolge passiert das nicht,
auch nicht beim Wiederholen. Regel deshalb: **die sechs immer in ihrer Nummernfolge**, nie `…110000` einzeln nachholen.

Nachsehen, nur lesend, muss zweimal `true` ergeben:

```sql
select exists (select 1 from pg_trigger where tgname = 'a_refuse_deleted' and tgrelid = 'public.sync_revisions'::regclass);
select position('self_testing' in prosrc) > 0 or position('ensure_account_rows' in prosrc) > 0 from pg_proc where oid = 'public.handle_new_user()'::regprocedure;
```

## 2. Der zusätzliche Aufruf in `delete-account`

```ts
// nach dem Beenden der Abos, vor delete_account_data, als EIGENE Anfrage
const { error: markError } = await admin.rpc('begin_account_deletion', { p_user_id: userId })
if (markError && markError.code !== 'PGRST202') {
  console.error('delete-account: Vermerk', markError.message)
  return json(req, { error: 'delete_failed' }, 500)
}
```

| Punkt | Festlegung |
|---|---|
| Rechte | nur `service_role`; die Kennung kommt wie bisher nur aus dem geprüften Token |
| Rückgabe | keine. Mehrfach aufrufbar |
| Wartezeit | wartet, bis laufende Schreiber dieses Kontos fertig sind |
| `PGRST202` | Funktion fehlt, B ist nicht eingespielt: weiter wie heute. Jeder andere Fehler: nichts löschen |
| Warum nach Stripe | Scheitert das Beenden der Abos, darf das Konto nicht gesperrt zurückbleiben |
| Warum eigene Anfrage | In einer Transaktion mit dem Löschen verklemmt es sich (gemessen) |
| Scheitert danach `delete_account_data` | Daten noch da, Konto nimmt nichts an. Erneut löschen genügt; behalten kann man es erst mit dem neuen Bildschirm |
| `auth_delete_failed` | Daten weg, Konto nimmt nichts an. Erneut löschen genügt |
| Gelingt alles | Der Vermerk verschwindet mit dem Konto |

### Was die App liest

| Aufruf | Antwort | Was die App tut |
|---|---|---|
| `my_account_deletion()` | `true`: gesperrt | Abgleich ruht. Zwei Wege: «Erneut löschen», «Konto weiter nutzen» |
| `my_data_deleted_at()` | Zeitpunkt oder `null`: seit wann der Serverstand leer ist. **Bleibt nach «Konto weiter nutzen» stehen** | Mit dem auf diesem Gerät gemerkten Wert vergleichen (Gleichheit, keine Uhr). Ist er neu: **vor** dem Abgleich den gemeinsamen Stand vergessen (`forgetSharedState`), dann merken |
| `resume_account()` | – | nur auf ausdrücklichen Tipp |

- **`app_metadata.data_deleted` nicht mehr lesen**, sobald es die Funktionen gibt; nur bei `PGRST202` wie bisher. Damit spielen alte Tokens keine Rolle, und `auth.users` muss niemand ändern. Ob das beim gehosteten Dienst erlaubt wäre, ist so
  gegenstandslos und nicht geprüft. Konten, die schon vorher so vermerkt sind, übernimmt B beim Einspielen.
- **Warum der Zeitpunkt stehen bleibt** (gemessen mit der neuen App am Nachbau): Ein zweites Gerät, das Löschung und Fortsetzen verpasst hat, hält das leere Konto für «dort gelöscht» und **leert sich still und vollständig**. Vergisst es vorher den
  gemeinsamen Stand, kommen alle Daten wieder ins Konto. Der Abgleich muss dafür nicht ausgehen.
- Den Zeitpunkt setzt die Datenbank selbst, in derselben Transaktion wie das Löschen.

### «Konto weiter nutzen» nach dem Löschen der Daten

| Gemessen | Ergebnis |
|---|---|
| Zeilen in `accounts`, `profiles`, `athletes` | werden angelegt wie bei der Registrierung, über dieselbe Hilfsfunktion |
| Rolle | die der **Registrierung**, nicht eine später geänderte; lässt sich danach speichern |
| Gesundheitszeilen | der Server nimmt sie wieder an |
| Löschen läuft noch, dann «weiter nutzen» | wartet das Ende ab, alle Zeilen da |
| «Weiter nutzen» zuerst, Löschen wird danach fertig | das Löschen gilt, das Konto ist wieder gesperrt und fragt noch einmal |

### Was nach dem Löschen der Daten bleibt, wenn das Konto bleibt

Gemessen: jede Tabelle gefüllt, die auf ein Konto verweist, dann gelöscht und «weiter nutzen». Nach dem vollständigen Löschen des Kontos fällt alles mit ihm, auch der Vermerk (`on delete cascade`).

| Tabelle | Bisher | Mit B |
|---|---|---|
| `sensitive_consents`, `ai_consents` | blieben, die Zusage galt weiter | Geltende Zusage fällt, die App fragt neu. **Ein Widerruf bleibt** |
| `health_shares` (Gesundheitsfreigabe an Trainer) | fällt | fällt |
| `coach_athlete_links`, `athlete_invitations` | fallen mit der Athleten- oder Profilzeile | ebenso. «Weiter nutzen» legt eine **neue** Athletenzeile an, keine alte Verbindung passt darauf |
| `shared_checkins`, `plan_assignments` samt Freigaben | fallen | fallen |
| **`team_invites`** des eigenen Teams | offene Einladungen blieben bis zu 14 Tage gültig: Wer sie annimmt, sähe den neuen Bestand | offene fallen |
| **`calendar_feeds`** (Kalender-Abo) | blieb. Enthält Angaben aus dem Bestand und ist über seine geheime Adresse ohne Anmeldung lesbar | fällt, und während der Sperre entsteht keines neu |
| `health_connections` | blieb (die App nutzt die Tabelle nicht) | fällt |
| `push_due`, `push_agenda`, `push_training` | blieben, Erinnerungen kämen weiter | fallen |
| `teams`, `team_members` | bleiben. Ein eigenes Team mit weiteren Mitgliedern verhindert das Löschen schon vorher (409) | unverändert. Die Mitgliedschaft in einem **fremden** Team bleibt: Sie öffnet dessen Bestand, nicht den eigenen |
| `push_subscriptions`, `push_prefs`, `entitlements`, Nutzungszähler | bleiben | unverändert: Geräteanmeldung, Einstellung, Abo |

**Während der Sperre** nimmt der Server Einwilligungen und Erinnerungstermine weiter an. Beim Weiternutzen wird deshalb noch einmal geräumt, aber nur, wenn die Daten wirklich gelöscht waren. Wer nur gesperrt war, behält seine Einwilligung.

**Die Sperre hält keinen Widerruf auf.** Wird das Konto des Trainers gelöscht, kann der Athlet seine Freigaben an ihn weiter zurücknehmen (vorher abgewiesen, gemessen). Der Trainer selbst schreibt nichts mehr.

**Kalender-Abo:** Die alte Adresse antwortet nach dem Löschen noch bis zu 60 Sekunden (Zwischenspeicher der Edge Function), danach 404. **Ohne B** bleibt es lesbar, wenn die Löschung nach den Daten und vor dem Anmeldekonto abbricht (am Code gelesen).

**Keine alte Freigabe des eigenen Bestands lebt wieder auf.** `delete_account_data` selbst bleibt unverändert; Vermerk und Zusatz laufen als Auslöser in derselben Transaktion und nur, wenn vorher `begin_account_deletion` lief.

## 3. Ausgelieferte App gegen den neuen Server

| Server | Stand |
|---|---|
| mit den sechs | **gemessen** von `cloud/s-supabase` am echten Stapel: gleiches Endergebnis wie ohne (ALT1, ALT2) |
| mit den sechs **und B** | **gemessen** von `cloud/s-supabase` am echten Stapel. Alltag der alten App mit der früheren Fassung (`7a2dc01c`); Löschen, Weiternutzen, Registrierung und Rückweg mit `3e475c45` (`5d9f5a73`), alles grün. Auch `59860090` (KI-Einwilligung, Einladungen, Kalender-Abo) ist dort grün. Die jetzige Fassung `990d8d98`, mit zweitem Räumen und dem Widerruf bei gesperrtem Trainer: 11 von 12 Fällen grün, Rückweg läuft durch. **Nicht gemessen:** der zwölfte, B zusammen mit der neuen Trainerfreigabe (TRF-1); der Prüffall brach vor der Messung ab |

Ergebnis dieser Messung, übernommen und nicht selbst wiederholt:

1. Alltag der alten App (messen, korrigieren, löschen, Labor, Person): gleiches Ergebnis wie ohne B.
2. Ungesendetes zu einer gelöschten Person wird zum Löschvermerk, andere Personen im selben Paket kommen an. Die verschlüsselten Inhalte der vermerkten Gesundheitszeilen bleiben, bis ein neues Gerät abgleicht.
3. Konto mit Vermerk: jeder Schreibversuch 403, das Gerät behält alles.
4. «Weiter nutzen» nach blossem Vermerk: alles kommt an. Nach dem Löschen der Daten war es rot; das behebt die jetzige Fassung (oben, nur am lokalen Postgres).
5. Kontolöschung mit und ohne B grün, `PGRST202` bestätigt. Nach einem Abbruch genügt erneutes Löschen (`ab5a6460`, ein Lauf).

## 4. Was niemand geprüft hat

«Die Liste der Ursachen ist nicht nachweislich vollständig» heisst konkret:

**Beobachtet, Ursache unbekannt**
- Rote Saaten 8000087, 8000454, 8000520 auf `8c392e6a`.
- Sechs weitere dort rote Saaten (9000028, 217, 256, 477, 488, 834) sind nicht einzeln untersucht.

**Vom Zufallslauf nicht abgedeckt** (er kennt Dokument und Zeitreihen, zwei oder drei Geräte, einen nachgebauten Server)
- Die Gesundheitsschicht: dort gibt es nur Einzelfälle, keinen Zufallslauf über Eintragen, Löschen, Widerruf, Freigabe und Abbruch.
- Alte und neue App durcheinander im selben Konto; nur Einzelfälle.
- Zwei Menschen im selben Bestand (Inhaber und Teamtrainer) mit gleichzeitigen Änderungen; nur Einzelfälle.
- Zwei Reiter eines Geräts, die gleichzeitig tippen und abgleichen; nur Einzelfälle.

**Keinen Prüffall gefunden** (Suche nach Stichworten in den Prüffällen, kein Beweis des Fehlens)
- Abgleich in WebKit und Firefox. Alles zum Abgleich lief in Chromium, das iPhone also ungeprüft.
- Der Browser räumt nur einen Teil des Speichers, etwa die Daten, nicht aber den gemeinsamen Stand.
Inzwischen geprüft: Monate aus, Zeitzonen, Lesen in Seiten ([RANDLAGEN.md](RANDLAGEN.md)).

**Nur am nachgebauten oder lokalen Server**
- Der gehostete Dienst: Zeitgrenzen, Verbindungsabbrüche, Wiederholungen durch Zwischenstellen, Schreiben während einer Sicherung.
