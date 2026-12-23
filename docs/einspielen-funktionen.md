# Einspielen der Zahlungs- und Kontofunktionen (nur Betreiber)

Erst nach deiner Freigabe und nach der unabhängigen Gegenprüfung. Befund: [zahlung-konto.md](zahlung-konto.md).
Die Befehle sind gegen die Hilfe der CLI 3.8.0 geschrieben, **am gehosteten Projekt aber nicht ausprobiert**.

## Welcher Stand

`df2e758e` (auf `cloud/p0-gesamt`). Er enthält die Kopfzeilen und behebt die Fehler bei Doppelkauf,
verspäteten Ereignissen, verzögerter Zahlung und Löschen mit Abo. Er braucht **keine neue Migration**.

Nicht empfohlen: `cloud/b-funktionen-kopfzeilen` (nur die Kopfzeilen auf `main`). Damit würde «Konto löschen»
wieder erreichbar, beendet aber kein Abo. Vertretbar nur, wenn es in Stripe und in der Tabelle
`entitlements` sicher kein einziges Abo gibt.

`phrase` (nicht eingerichtet) und `push` (in Ordnung) bleiben unberührt. Keine Migrationen, keine App.

## Vorbereiten

```bash
git fetch origin cloud/p0-gesamt
git worktree add ../kydon-einspielen df2e758e
cd ../kydon-einspielen
npx supabase@3.8.0 login
npx supabase@3.8.0 link --project-ref <PROJEKT-REF>
npx supabase@3.8.0 functions list      # Stand und Version je Funktion notieren
npx supabase@3.8.0 secrets list        # zeigt Namen, keine Werte
```

Im Dashboard je Funktion notieren, ob «Verify JWT» an ist (`stripe-webhook`: muss aus sein).

Gebraucht werden `STRIPE_SECRET_KEY` (neu auch für den Webhook, und zum Löschen mit Abo),
`STRIPE_WEBHOOK_SECRET` und die `STRIPE_PRICE_…`. Ohne Stripe-Einrichtung geht «Konto löschen» trotzdem,
solange kein Abo besteht.

## Sicherung für den Rückweg (vor dem ersten Einspielen)

```bash
mkdir ../kydon-vorher && cd ../kydon-vorher
npx supabase@3.8.0 init
npx supabase@3.8.0 link --project-ref <PROJEKT-REF>
for f in delete-account create-checkout billing-portal change-plan stripe-webhook; do npx supabase@3.8.0 functions download $f; done
ls -R supabase/functions               # auch _shared/stripe.ts muss dabei sein
cd ../kydon-einspielen
```

Fehlt eine Datei oder ist eine Funktion gar nicht vorhanden (`functions list`), vermerken. Ohne vollständige
Sicherung nicht weitermachen.

## Einspielen, in dieser Reihenfolge

Zuerst, was Ereignisse verarbeitet und Abos beendet; erst danach, was Käufe beginnt.

```bash
npx supabase@3.8.0 functions deploy stripe-webhook --no-verify-jwt
npx supabase@3.8.0 functions deploy delete-account
npx supabase@3.8.0 functions deploy create-checkout
npx supabase@3.8.0 functions deploy billing-portal
npx supabase@3.8.0 functions deploy change-plan
```

War «Verify JWT» bei einer der vier unteren aus, auch dort `--no-verify-jwt` (die Funktionen prüfen das Token selbst).

Nur wenn Stripe eingerichtet ist: beim Webhook müssen diese Ereignisse gewählt sein:
`checkout.session.completed`, `checkout.session.async_payment_succeeded`,
`checkout.session.async_payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`.

## Prüfen, ohne etwas zu verändern

```bash
B=https://<PROJEKT-REF>.supabase.co/functions/v1
O=https://baseline-diagnostics.netlify.app
for f in delete-account create-checkout billing-portal change-plan; do
  echo "== $f"
  curl -si -X OPTIONS $B/$f -H "Origin: $O" -H 'Access-Control-Request-Method: POST' | grep -iE '^HTTP|access-control-allow'
  curl -s -w ' %{http_code}\n' -X POST $B/$f -H "Origin: $O"
done
curl -s -w ' %{http_code}\n' -X POST $B/stripe-webhook
```

Erwartet: Voranfrage 200 mit `authorization, x-client-info, apikey, content-type` und dem Ursprung der App;
ohne Anmeldung 401; der Webhook ohne Unterschrift 400 `bad_signature` (500 `server_misconfigured` heisst:
ein Geheimnis fehlt).

Im Browser auf der App, **abgemeldet**, in der Konsole:

```js
await fetch('https://<PROJEKT-REF>.supabase.co/functions/v1/delete-account',
  { method: 'POST', headers: { apikey: 'x', 'x-client-info': 'pruefung' } }).then(r => r.status)
```

Eine Zahl (401) heisst: Der Browser lässt die Anfrage durch. «TypeError: Failed to fetch» heisst: noch blockiert.
Ohne Anmeldung kann dabei nichts gelöscht werden. Kein echtes Konto zum Probelöschen benutzen.

## Zurück

Je Funktion aus der Sicherung neu einspielen, in umgekehrter Reihenfolge:

```bash
cd ../kydon-vorher
npx supabase@3.8.0 functions deploy change-plan
# billing-portal, create-checkout, delete-account ebenso
npx supabase@3.8.0 functions deploy stripe-webhook --no-verify-jwt
```

Die alten Stände blockieren den Browser wieder. Die Datenbank bleibt unberührt, also ist nichts zurückzurollen;
bereits gelöschte Konten und beendete Abos bleiben gelöscht und beendet.

## Danach

`VITE_BILLING=on` erst, wenn alles oben geprüft ist **und** eine App-Fassung mit der neuen Fehleranzeige
ausgeliefert ist.
