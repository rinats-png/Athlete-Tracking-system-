# Einspielen: nur «Konto löschen» (Stufe 1, nur Betreiber)

Erst nach deiner Freigabe. Ein Befehl, eine Funktion: `delete-account`. Keine App, keine Migration, ohne
bestehende Abos kein Geheimnis.

**Stand: `b22ddac0`** (`cloud/b-funktionen-einspielen`). Unabhängig geprüft mit Ja ist der Vorgänger `514f25d9`
(`cloud/s-supabase`, `ab8d3b38`). Neu seither: Das Anmeldekonto wird bis zu dreimal
gelöscht, und «schon weg» zählt als erledigt. `b22ddac0` am lokalen Stapel gegengeprüft, nicht am gehosteten
Projekt; dort sind auch die Befehle **nicht ausprobiert** (geschrieben gegen die Hilfe der CLI 3.8.0).

**Fragt die CLI zurück, ob sie fortfahren soll: zuerst die angezeigte Projektkennung mit `<PROJEKT-REF>`
vergleichen, dann bestätigen.** Das gilt für jeden Befehl unten.

## 1. Vorbereiten

```bash
git fetch origin cloud/b-funktionen-einspielen
git worktree add ../kydon-einspielen b22ddac0
cd ../kydon-einspielen
npx supabase@3.8.0 login
npx supabase@3.8.0 link --project-ref <PROJEKT-REF>
npx supabase@3.8.0 functions list      # gibt es delete-account schon? «Verify JWT» an oder aus? notieren
```

## 2. Sicherung (nur wenn `delete-account` in der Liste steht)

```bash
mkdir ../kydon-vorher && cd ../kydon-vorher
npx supabase@3.8.0 init
npx supabase@3.8.0 link --project-ref <PROJEKT-REF>
npx supabase@3.8.0 functions download delete-account
ls -R supabase/functions               # index.ts muss da sein
cd ../kydon-einspielen
```

Steht sie in der Liste, aber die Sicherung gelingt nicht: nicht weitermachen.

## 3. Drei lesende Abfragen (SQL-Editor)

**Jede Abfrage einzeln ausführen und das Ergebnis notieren.** Jede steht in einem eigenen Block; bei mehreren auf
einmal zeigt der Editor vermutlich nur das letzte Ergebnis.

Abfrage 1, die Löschfunktion (darf nicht leer sein):

```sql
select to_regprocedure('public.delete_account_data(uuid)') as loeschfunktion;
```

Abfrage 2, Abos:

```sql
select status, count(*) from public.entitlements where stripe_subscription_id is not null group by status;
```

Abfrage 3, **Teams mit Mitgliedern**, in zwei Schritten. Zuerst, ob es die Tabelle gibt (leer: keine Teams
möglich, weiter):

```sql
select to_regclass('public.team_members') as teamtabelle;
```

Nur wenn sie da ist:

```sql
select t.id as team, count(*) as mitglieder
  from public.teams t join public.team_members m on m.team_id = t.id and m.user_id <> t.owner_id
 group by t.id;
```

**Liefert die Abfrage eine Zeile: nicht einspielen, sondern melden.** Löscht ein Teaminhaber mit dieser Fassung
sein Konto, geschieht das ohne Hinweis, und beim nächsten Abgleich ist der Teambestand auch auf den Geräten der
Mitglieder weg. Heute verhindert das nur, dass die Anfrage aus dem Browser gar nicht durchgeht. Die Abfrage zeigt
den Stand beim Einspielen.

**Bis Stufe 2 die Teamabfrage wiederholen; liefert sie eine Zeile, Rückweg nach Abschnitt 6 und melden.**

Liefert die zweite nichts, gibt es keine Abos. Sonst muss vorher `STRIPE_SECRET_KEY` als Secret gesetzt sein
(`npx supabase@3.8.0 secrets list` zeigt nur Namen). War Stripe je eingerichtet, auch dort nachsehen.

Was diese Fassung mit Abos tut:

| Lage | Ergebnis |
|---|---|
| Kein Abo | löscht |
| Abo `active`, `trialing`, `past_due` | beendet es sofort, ohne anteilige Erstattung, dann löschen |
| dasselbe, `STRIPE_SECRET_KEY` fehlt | bricht ab, nichts gelöscht |
| Abo `unpaid`, `paused`, `incomplete` | **löscht, das Abo bleibt bei Stripe**: von Hand beenden |

## 4. Ein Befehl

```bash
npx supabase@3.8.0 functions deploy delete-account
```

War «Verify JWT» vorher aus, `--no-verify-jwt` anhängen (die Funktion prüft das Token selbst).

## 5. Zwei Prüfungen, ohne ein Konto zu löschen

**Massgeblich ist die Voranfrage mit `curl`:**

```bash
B=https://<PROJEKT-REF>.supabase.co/functions/v1
O=https://baseline-diagnostics.netlify.app
curl -si -X OPTIONS $B/delete-account -H "Origin: $O" -H 'Access-Control-Request-Method: POST' | grep -iE '^HTTP|access-control-allow'
curl -s -w ' %{http_code}\n' -X POST $B/delete-account -H "Origin: $O"
```

Erwartet: erst 200 mit `authorization, x-client-info, apikey, content-type` und dem Ursprung der App, dann 401.

Zusätzlich im Browser auf der App, **abgemeldet**, in der Konsole:

```js
await fetch('https://<PROJEKT-REF>.supabase.co/functions/v1/delete-account',
  { method: 'POST', headers: { apikey: 'x', 'x-client-info': 'pruefung' } }).then(r => r.status)
```

401 heisst: Der Browser lässt die Anfrage durch. «TypeError: Failed to fetch» kann bei eingeschaltetem
«Verify JWT» auch von der vorgeschalteten Schnittstelle kommen und trotzdem in Ordnung sein, wenn die
Voranfrage oben stimmt. Kein echtes Konto zum Probelöschen benutzen.

## 6. Zurück

**Der Rückweg sperrt das Löschen wieder ganz:** Danach kann wie heute niemand sein Konto in der App löschen.

Gab es die Funktion vorher:

```bash
cd ../kydon-vorher && npx supabase@3.8.0 functions deploy delete-account
```

War «Verify JWT» vorher aus, auch hier `--no-verify-jwt` anhängen. Läuft auf deinem Rechner kein Docker, zusätzlich
`--use-api` anhängen (gilt ebenso für den Befehl in Schritt 4).

Gab es sie nicht:

```bash
npx supabase@3.8.0 functions delete delete-account
```

Gelöschte Konten und beendete Abos bleiben so.

## Was die heute ausgelieferte App dazu anzeigt

| Lage | Anzeige | Stimmt sie? |
|---|---|---|
| gelöscht | Konto gelöscht | ja |
| 401 | Sitzung abgelaufen, neu anmelden | ja |
| `billing_cancel_failed` | Löschen fehlgeschlagen, nichts entfernt | ja |
| `delete_failed` | dieselbe | ja; war schon ein Abo beendet, bleibt es beendet |
| `auth_delete_failed` (jetzt erst nach drei Versuchen) | dieselbe; wird danach von Hand hochgeladen, liegen die Daten wieder auf dem Server | **nein**: gleich noch einmal löschen |
| gelöscht, aber die Antwort geht verloren | dieselbe; beim zweiten Anlauf «Sitzung abgelaufen» | **nein**, das Konto ist weg |

Die beiden falschen Aussagen gibt es schon heute; behoben werden sie erst mit einer neuen App.
