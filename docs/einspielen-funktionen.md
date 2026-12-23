# Einspielen der Kontolöschung und der Zahlungsfunktionen (nur Betreiber)

Erst nach deiner Freigabe und nach der unabhängigen Gegenprüfung. Befund: [zahlung-konto.md](zahlung-konto.md).
Die Befehle sind gegen die Hilfe der CLI 3.8.0 geschrieben, **am gehosteten Projekt aber nicht ausprobiert**.

Jede Stufe hat genau einen Stand. Eingespielt werden nur die genannten Funktionen (samt `_shared`), keine App,
keine Migration.

| Stufe | Was | Stand | Wann |
|---|---|---|---|
| 1 | nur `delete-account` | `514f25d9` (`cloud/b-funktionen-einspielen`) | sofort möglich |
| 2 | die vier Zahlungsfunktionen und `delete-account` erneut, danach `VITE_BILLING=on` | `2ac710b0` (`cloud/b-konto-abo`) | erst, wenn der Abgleich samt seinen Migrationen und seiner App eingespielt ist |

`push` bleibt unberührt, `phrase` in Stufe 1 ebenfalls (siehe unten).

## Vorbereiten (einmal)

```bash
git fetch origin cloud/b-funktionen-einspielen
git worktree add ../kydon-einspielen 514f25d9
cd ../kydon-einspielen
npx supabase@3.8.0 login
npx supabase@3.8.0 link --project-ref <PROJEKT-REF>
npx supabase@3.8.0 functions list      # Stand, Version und «Verify JWT» je Funktion notieren
npx supabase@3.8.0 secrets list        # zeigt Namen, keine Werte
```

Sicherung für den Rückweg:

```bash
mkdir ../kydon-vorher && cd ../kydon-vorher
npx supabase@3.8.0 init
npx supabase@3.8.0 link --project-ref <PROJEKT-REF>
for f in delete-account create-checkout billing-portal change-plan stripe-webhook; do npx supabase@3.8.0 functions download $f; done
ls -R supabase/functions               # je Funktion die index.ts, dazu _shared, wo sie benutzt wird
cd ../kydon-einspielen
```

Fehlt etwas oder gibt es eine Funktion nicht (`functions list`), vermerken. Ohne Sicherung der Funktion, die
du überschreibst, nicht weitermachen.

## Stufe 1: nur «Konto löschen»

### Vorher nachsehen (SQL-Editor, nur lesend)

```sql
select to_regprocedure('public.delete_account_data(uuid)') as loeschfunktion;   -- nicht leer
select status, count(*) from public.entitlements where stripe_subscription_id is not null group by status;
```

Die zweite Abfrage zeigt, ob es schon Abos gibt. Zusätzlich im Stripe-Dashboard nachsehen, falls Stripe je
eingerichtet war.

### Welche Fassung, und was bei Abos geschieht

Eingespielt wird die Fassung aus `514f25d9`.

| Lage | Fassung des Abgleichs (empfohlen) | `main` mit Kopfzeilen allein |
|---|---|---|
| Kein Abo | löscht | löscht |
| Abo `active`, `trialing`, `past_due` | beendet es sofort, ohne anteilige Erstattung, dann löschen | löscht, **das Abo bucht weiter** |
| Abo vorhanden, `STRIPE_SECRET_KEY` fehlt | bricht ab, nichts gelöscht | löscht, das Abo bucht weiter |
| Abo `unpaid`, `paused`, `incomplete` | löscht, das Abo bleibt bei Stripe: von Hand beenden (Stufe 2 behebt das) | ebenso |

Gibt es laut Abfrage Abos, muss vorher `STRIPE_SECRET_KEY` gesetzt sein. Gibt es keine, braucht Stufe 1
**kein** Geheimnis. Lokal gegen die Datenbank aus den Migrationen von `main` ohne Schlüssel belegt: ohne Abo
200 und Konto weg, mit Abo 500 `billing_cancel_failed` und Konto noch da.

### Einspielen

```bash
npx supabase@3.8.0 functions deploy delete-account
```

War «Verify JWT» vorher aus, `--no-verify-jwt` anhängen (die Funktion prüft das Token selbst).

### Prüfen, ohne ein Konto zu löschen

```bash
B=https://<PROJEKT-REF>.supabase.co/functions/v1
O=https://baseline-diagnostics.netlify.app
curl -si -X OPTIONS $B/delete-account -H "Origin: $O" -H 'Access-Control-Request-Method: POST' | grep -iE '^HTTP|access-control-allow'
curl -s -w ' %{http_code}\n' -X POST $B/delete-account -H "Origin: $O"
```

Erwartet: Voranfrage 200 mit `authorization, x-client-info, apikey, content-type` und dem Ursprung der App;
ohne Anmeldung 401. Dazu im Browser auf der App, **abgemeldet**, in der Konsole:

```js
await fetch('https://<PROJEKT-REF>.supabase.co/functions/v1/delete-account',
  { method: 'POST', headers: { apikey: 'x', 'x-client-info': 'pruefung' } }).then(r => r.status)
```

401 heisst: Der Browser lässt die Anfrage durch. «TypeError: Failed to fetch» heisst: noch blockiert.
Kein echtes Konto zum Probelöschen benutzen.

### Zurück

```bash
cd ../kydon-vorher && npx supabase@3.8.0 functions deploy delete-account
```

Der alte Stand blockiert den Browser wieder. Gelöschte Konten und beendete Abos bleiben so.

### Was die heute ausgelieferte App mit den Antworten macht

| Antwort | Anzeige | Stimmt sie? |
|---|---|---|
| 200 | Konto gelöscht | ja |
| 401 | Sitzung abgelaufen, neu anmelden | ja |
| 500/502 `billing_cancel_failed` | Löschen fehlgeschlagen, nichts entfernt | ja |
| 500 `delete_failed` | dieselbe | ja; war schon ein Abo beendet, bleibt es beendet |
| 500 `auth_delete_failed` | dieselbe | **nein**, die Daten sind weg. So schon auf `main`; erst die App des Abgleichs sagt «unklar» |

Von den vier Funktionen kann ein Nutzer in der ausgelieferten App heute nur `delete-account` anstossen
(Profil, angemeldet). Kaufen, «Abo verwalten» und Tarifwechsel sind ausgeblendet, weil der Bau ohne
`VITE_BILLING` ist; nur wer den Speichereintrag `kydon.billing.mode` von Hand setzt, sieht sie.

## Stufe 2: Bezahlen

Voraussetzungen: Die Migrationen und die App des Abgleichs sind eingespielt (deren Anleitung), Stripe ist
eingerichtet. Die Funktionen selbst brauchen keine neue Migration. Ist der Stand des Abgleichs bis dahin weiter
als `df2e758e`, zuerst `git diff 2ac710b0 <neuer Stand> -- supabase/functions` ansehen.

```bash
git fetch origin cloud/b-konto-abo
git worktree add ../kydon-stufe2 2ac710b0 && cd ../kydon-stufe2
npx supabase@3.8.0 link --project-ref <PROJEKT-REF>
```

Die Sicherung wie oben vorher noch einmal ziehen (in einen neuen Ordner).

**Fremde Abos im selben Stripe-Konto** beendet diese Fassung nicht: nur was die Kennzeichnung der Kasse oder
einen Preis aus `STRIPE_PRICE_…` trägt, und im Webhook nur für ein hier gelöschtes Konto. Alles andere wird nur
festgehalten (`select occurred_at, detail from public.security_events where event = 'billing_without_account';`).
Konten, die schon mit der Fassung aus Stufe 1 gelöscht wurden, haben keinen Löschvermerk; ihre Fälle stehen dort
mit `proven: false` und sind von Hand zu prüfen.

**Ist Stripe beim Löschen nicht erreichbar**, antwortet `delete-account` mit `billing_cancel_failed`: Die App sagt
«Löschen fehlgeschlagen, nichts entfernt», ein neuer Versuch genügt. Bricht es zwischen zwei Abos ab, bleibt das
erste beendet; Konto und Daten sind unverändert.

Secrets (nur Namen): `STRIPE_SECRET_KEY` (auch für den Webhook), `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_…`
je angebotener Stufe.

Beim Webhook in Stripe wählen: `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
`checkout.session.async_payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`.

Reihenfolge: zuerst, was Ereignisse verarbeitet; dann, was Käufe beginnt.

```bash
npx supabase@3.8.0 functions deploy stripe-webhook --no-verify-jwt
npx supabase@3.8.0 functions deploy delete-account
npx supabase@3.8.0 functions deploy create-checkout
npx supabase@3.8.0 functions deploy billing-portal
npx supabase@3.8.0 functions deploy change-plan
```

Prüfen: Voranfrage und 401 wie in Stufe 1 für `create-checkout`, `billing-portal`, `change-plan`; der
Webhook ohne Unterschrift (`curl -s -w ' %{http_code}\n' -X POST $B/stripe-webhook`) antwortet 400
`bad_signature` (500 `server_misconfigured` heisst: ein Geheimnis fehlt). Erst danach `VITE_BILLING=on`.

Zurück: zuerst `VITE_BILLING` wieder weg, dann aus `../kydon-vorher` in umgekehrter Reihenfolge einspielen
(`stripe-webhook` mit `--no-verify-jwt`).

### `phrase`: eigene Entscheidung

`phrase` ist heute nicht ausgeliefert (404). Die Behebung der Kopfzeilen bekäme sie nur über `_shared/stripe.ts`,
also erst beim Einspielen. Sie gehört zu keiner der beiden Stufen: Dahinter kann ein kostenpflichtiger Dienst
stehen, das entscheidest du gesondert.
