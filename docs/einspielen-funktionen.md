# Einspielen der Kontolöschung und der Zahlungsfunktionen (nur Betreiber)

Erst nach deiner Freigabe und nach der unabhängigen Gegenprüfung. Befund: [zahlung-konto.md](zahlung-konto.md).
Die Befehle sind gegen die Hilfe der CLI 3.8.0 geschrieben, **am gehosteten Projekt aber nicht ausprobiert**.

Jede Stufe hat genau einen Stand. Eingespielt werden nur die genannten Funktionen (samt `_shared`), keine App,
keine Migration.

| Stufe | Was | Stand | Wann |
|---|---|---|---|
| 1 | nur `delete-account` | `b22ddac0` (`cloud/b-funktionen-einspielen`) | sofort möglich |
| 2 | die vier Zahlungsfunktionen und `delete-account` erneut, danach `VITE_BILLING=on` | `16fd8d45` (`cloud/b-konto-abo`) | erst, wenn der Abgleich samt seinen Migrationen und seiner App eingespielt ist |

`push` bleibt unberührt, `phrase` in Stufe 1 ebenfalls (siehe unten).

## Stufe 1: nur «Konto löschen»

Steht vollständig in [einspielen-konto-loeschen.md](einspielen-konto-loeschen.md).

## Stufe 2: Bezahlen

**Noch nicht freigegeben:** Laut Gegenprüfung (`cloud/s-supabase`, `eeb9b123`; `e30f779d` geprüft) erst nach einem
Durchlauf mit Stripe im Testmodus. Die Änderungen in `16fd8d45` (Anmeldekonto, Meldungen) sind noch nicht geprüft.

Voraussetzungen: Die Migrationen und die App des Abgleichs sind eingespielt (deren Anleitung), Stripe ist
eingerichtet. Die Funktionen selbst brauchen keine neue Migration. Ist der Stand des Abgleichs bis dahin weiter
als `df2e758e`, zuerst `git diff 16fd8d45 <neuer Stand> -- supabase/functions` ansehen.

```bash
git fetch origin cloud/b-konto-abo
git worktree add ../kydon-stufe2 16fd8d45 && cd ../kydon-stufe2
npx supabase@3.8.0 link --project-ref <PROJEKT-REF>
```

Vorher sichern, in einen neuen Ordner, je Funktion aus `functions list`:

```bash
mkdir ../kydon-vorher2 && cd ../kydon-vorher2 && npx supabase@3.8.0 init && npx supabase@3.8.0 link --project-ref <PROJEKT-REF>
for f in delete-account create-checkout billing-portal change-plan stripe-webhook; do npx supabase@3.8.0 functions download $f; done
cd ../kydon-stufe2
```

**Fremde Abos im selben Stripe-Konto** beendet diese Fassung nicht: nur was die Kennzeichnung der Kasse oder
einen Preis aus `STRIPE_PRICE_…` trägt, und im Webhook nur für ein hier gelöschtes Konto. Alles andere wird nur
festgehalten (`select occurred_at, detail from public.security_events where event = 'billing_without_account';`).
Konten, die schon mit der Fassung aus Stufe 1 gelöscht wurden, haben keinen Löschvermerk; ihre Fälle stehen dort
mit `proven: false` und sind von Hand zu prüfen.

**Lässt sich der Löschvermerk nicht schreiben**, löscht `delete-account` bei gesetztem `STRIPE_SECRET_KEY` nichts
(`delete_failed`, neuer Versuch).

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

Prüfen: Voranfrage und 401 wie in der Anleitung zu Stufe 1 für `create-checkout`, `billing-portal`, `change-plan`; der
Webhook ohne Unterschrift (`curl -s -w ' %{http_code}\n' -X POST $B/stripe-webhook`) antwortet 400
`bad_signature` (500 `server_misconfigured` heisst: ein Geheimnis fehlt). Erst danach `VITE_BILLING=on`.

Zurück: zuerst `VITE_BILLING` wieder weg, dann aus `../kydon-vorher2` in umgekehrter Reihenfolge einspielen
(`stripe-webhook` mit `--no-verify-jwt`). Eine Funktion, die es vorher nicht gab: `functions delete <Name>`.

### `phrase`: eigene Entscheidung

`phrase` ist heute nicht ausgeliefert (404). Die Behebung der Kopfzeilen bekäme sie nur über `_shared/stripe.ts`,
also erst beim Einspielen. Sie gehört zu keiner der beiden Stufen: Dahinter kann ein kostenpflichtiger Dienst
stehen, das entscheidest du gesondert.
