# Stripe im Testmodus einmal von Hand durchspielen (nur Betreiber)

Was die Prüfungen hier nicht können: mit Stripe selbst sprechen. Alles läuft **auf deinem Rechner**, gegen eine
lokale Datenbank; am gehosteten Projekt wird nichts verändert, es fliesst kein Geld. Dauer: nicht gemessen.
Die Schritte sind **noch nie so ausgeführt worden**; weicht etwas ab, Meldung mitsamt Schritt zurückgeben.

## Vorbereiten

1. Du brauchst Docker, Node, die Supabase-CLI (3.8.0), die Stripe-CLI und ein Stripe-Konto im **Testmodus**.
2. Im Stripe-Dashboard (Testmodus): je ein Produkt mit Preis anlegen, mindestens Athlet Plus und Pro (jährlich) und
   Termin (einmalig). Preis-Kennungen (`price_…`) notieren.
3. Testmodus → Einstellungen → Kundenportal: aktivieren, Kündigen erlauben.
4. `stripe login`, dann in einem eigenen Fenster offen lassen. Es nennt ein `whsec_…`:

```bash
stripe listen --forward-to http://127.0.0.1:54321/functions/v1/stripe-webhook \
  --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,customer.subscription.updated,customer.subscription.deleted
```

5. Datei `stripe-test.env` **ausserhalb des Repositorys** anlegen:

```
STRIPE_SECRET_KEY=sk_test_…
STRIPE_WEBHOOK_SECRET=whsec_…
APP_ORIGIN=http://localhost:5173
STRIPE_PRICE_ATHLETE_PLUS_YEARLY=price_…
STRIPE_PRICE_ATHLETE_PRO_YEARLY=price_…
STRIPE_PRICE_ATHLETE_TERMIN_ONCE=price_…
```

6. Stapel und App starten (im Repository, Zweig `cloud/b-zahlung-konto`, nach `git fetch origin` und `npm ci`):

```bash
STRIPE_TESTDATEI=/pfad/stripe-test.env scripts/cloud/zahlung/aufbau.sh origin/cloud/b-kasse ../kydon-stripetest
git worktree add ../kydon-app origin/cloud/b-kasse && cd ../kydon-app && npm ci
. ../kydon-stripetest/zugang.env
VITE_SUPABASE_URL=$API_URL VITE_SUPABASE_PUBLISHABLE_KEY=$ANON_KEY VITE_BILLING=on npm run dev -- --port 5173
```

Die Datenbankabfragen unten: `docker exec -it supabase_db_projekt psql -U postgres`.

## Durchspielen

Testkarte: `4242 4242 4242 4242`, beliebiges künftiges Datum und Prüfziffer. Abgelehnt: `4000 0000 0000 0002`.
Konten nur mit erfundenen Adressen anlegen.

| Nr | Was du tust | Muss herauskommen |
|---|---|---|
| 1 | Konto A, Preise → Plus jährlich, abgelehnte Karte | Stripe lehnt ab, in der App nichts freigeschaltet |
| 2 | Dieselbe Kasse, gute Karte | Zurück in der App, Plus ist aktiv; in Stripe **ein** Kunde mit `metadata.user_id` |
| 3 | Noch einmal Plus, dann Pro kaufen | Keine zweite Kasse: Hinweis bzw. Weg zum Stufenwechsel |
| 4 | Stufe auf Pro wechseln, dann zurück auf Plus | Hoch: anteilig berechnet, sofort Pro. Runter: vorgemerkt zur Verlängerung. Weiter ein Abo |
| 5 | Profil → Abo verwalten, zum Periodenende kündigen | Portal öffnet; Stripe zeigt die Kündigung, Zugang bleibt bis dahin |
| 6 | Konto B: Kasse in Tab 1 öffnen, **nicht zahlen**; in Tab 2 dieselbe öffnen; dann in Tab 1 zahlen | Tab 1 ist abgelaufen und nicht zahlbar. In Stripe genau eine offene Kasse, ein Kunde |
| 7 | Konto C: zwei Tabs, beide Kaufknöpfe so gleichzeitig wie möglich | Höchstens eine Kasse bleibt offen |
| 8 | Konto C kaufen; im Dashboard für denselben Kunden ein zweites Abo anlegen, Metadaten `user_id`, `product=athlete_pro`, `app=kydon` wie beim ersten | Im Protokoll `billing_duplicate_subscription`, nichts beendet, nichts erstattet |
| 9 | Termin kaufen (Konto D) | Freischaltung ohne Ablauf; kein Abo in Stripe |
| 10 | Konto E: Kasse öffnen, nicht zahlen, in der App Konto löschen | Kasse in Stripe abgelaufen, Konto weg |
| 11 | Konto C löschen (zwei Abos aus Nr. 8) | Beide Abos beendet, keine Erstattung, Konto weg |
| 12 | In `../kydon-stripetest/projekt/supabase/functions/.env` den Schlüssel verfälschen, Stapel mit `supabase stop` und `supabase start` neu starten, Konto A löschen | «Nichts gelöscht, später erneut versuchen»; Protokoll `account_deletion_blocked` mit Status 401. Danach Schlüssel richtigstellen |

```sql
select product, status, stripe_customer_id, stripe_subscription_id, current_period_end from public.entitlements order by granted_at;
select occurred_at, event, detail from public.security_events where event like 'billing_%' or event like 'account_%' order by id;
```

In Nr. 6 und 10 bis 2 Minuten warten, falls ein Kunde nicht gefunden wird: Die Kundensuche bei Stripe hinkt nach.

## Nicht abgedeckt

Verzögerte Zahlarten (Lastschrift), Zahlungsverzug bei der Verlängerung (braucht Stripe-Testuhren), Steuer,
Gründerrabatt, Rechnungsangaben. Das bleibt vor dem Start gesondert zu prüfen.

## Aufräumen

`cd ../kydon-stripetest/projekt && supabase stop --no-backup`, `git worktree remove ../kydon-app`, `stripe-test.env`
löschen.
