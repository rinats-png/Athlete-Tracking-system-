# R11.11 — Freemium und kommerzielle Nutzbarkeit

**Stand:** 20.12.2026 · geprüft auf `kydon-redesign` ab 8e883e3 · Worktree-Zweig
`worktree-agent-aa411d3d6e883195d`

Keine echte Zahlung, kein Stripe-Konto, kein Supabase-Zugriff. Abläufe sind mit
gestubbten Antworten simuliert (`tests/r11-bezahlweg.spec.ts`). Preise,
RLS und Rechtstexte sind **nicht** geändert; wo sie betroffen sind, steht
der Befund als Betreiberentscheidung da.

## Kurzlage

- **In der Auslieferung kann heute nichts gekauft werden.** `netlify.toml`
  setzt `VITE_BILLING` nicht; damit gibt es keine Schranke und die Preisseite
  sagt «Noch kann nichts gekauft werden» (`pricing.notYet`). Jede Funktion ist
  für alle frei. KYDON ist damit derzeit **nicht kommerziell nutzbar** — das
  ist eine bewusste Einstellung, keine Panne, aber die Startvoraussetzung.
- Der Bezahlweg selbst (Kasse, Webhook mit Signatur, Portal, Trainerwechsel,
  Freischaltung nur durch den Server) ist gebaut und in sich schlüssig.
  Regel 5 hält: der Client schreibt nie in `entitlements`
  (`src/lib/billing.ts`, RLS nur Lesen `20260829120600_rls.sql:284`).
- Vor dem Einschalten sind die unten genannten hohen Befunde zu klären —
  vor allem: **Termin verkauft ein Merkmal, das es nicht gibt (M-02)**, und
  **mehrere bezahlte Merkmale sind gar nicht gesperrt (M-04)**.

## Pakete (aus `src/data/pricing.ts`, unverändert)

| Stufe | Preis | Was sie über «Frei» hinaus schaltet (laut Liste) | tatsächlich gesperrt |
|---|---|---|---|
| Frei | 0 | Kern: Messen, Verlauf, Messfehlerband, Profil, Export, Erinnerungen, Tagebuch light, Abgleich | — |
| Plus | 49 €/J · 4,90 €/M | forecast, seasonPlan, requirementGap, percentile, card, yearReview, multiAthlete, diaryFull, trainingLog, loadMonitoring, durability, sportAnalysis | forecast, requirementGap, yearReview, diaryFull, trainingLog, loadMonitoring, durability, sportAnalysis — **nicht:** seasonPlan, percentile, card, multiAthlete |
| Pro | 99 €/J · 9,90 €/M | + nutrition, runAnalysis, decisionLog, cockpit | alle vier (cockpit über decisionLog) |
| Elite | 199 €/J · 19,90 €/M | + health, peakWeek, sportModule | alle drei |
| Termin | 69 € einmalig | Plus + targetStandards, reportPdf | **keins der beiden** |
| Coach Free/Start/Team/Pro/Club | 0 / 149 / 349 / 649 / 999 €/J | Zählung gemessener Athleten (server), heatmap, whiteLabel, multiCoach, Plus für Athleten | Zählung, heatmap, Teamplätze (Server), Plus über Trainer (Server-RPC) — **nicht:** whiteLabel im Client |

Serverseitig geschützt sind nur: Freischaltungen (Webhook), Teamplätze,
Zählstand, Reports/Branding (`has_entitlement`) und die Umformulierung
(`phrase`, Pro+). Alles andere ist eine Schranke auf dem Gerät.

## Befunde

### Kritisch (für den Verkaufsstart)

**M-01 — Bezahlweg in der Auslieferung aus** · *Entscheidung*
`netlify.toml` (kein `VITE_BILLING`), `.env.example:11`. Voraussetzungen zum
Einschalten: Stripe-Konto, Produkte/Preise und Secrets
(`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_*`), Webhook-
Endpunkt mit den Ereignissen `checkout.session.completed`,
`checkout.session.async_payment_succeeded|failed` (seit M-07),
`customer.subscription.updated|deleted`, Kundenportal konfiguriert (ohne
Stufenwechsel im Portal — der Wechsel läuft über `change-plan`, damit die
Stufe in den Abo-Metadaten mitzieht), dazu M-02 bis M-05, M-08 und die
Rechtsprüfung (unten). Der Webhook braucht seit M-07 auch
`STRIPE_SECRET_KEY` (liest Abos frisch); Secrets gelten im Supabase-Projekt
für alle Functions.

### Hoch

**M-02 — «Termin» verkauft ein Merkmal, das nicht existiert** · *Entscheidung*
`src/data/pricing.ts:159` (`targetStandards`, «Zielwerte des konkreten
Einstellungstests»), `:314`; beworben in `landing/src/i18n/de.ts:238`
(«Zielwerte deines Einstellungstests»). Im Code gibt es kein solches Merkmal
(nur die Testauswahl der Profile Polizei/Feuerwehr in `sportProfiles.ts`). Das
zweite Termin-Merkmal, `reportPdf`, ist nicht gesperrt (M-04). Ein Termin-Kauf
brächte heute nichts, was Plus nicht auch hat — bei 69 € statt 49 €.
Vorschlag: Termin bis zur Umsetzung nicht verkaufen (aus der Preisliste und
der Landingpage nehmen) **oder** die Zielwerte mit Quelle bauen.

**M-03 — Laufzeit von Termin: Versprechen und Umsetzung weichen ab** · *Entscheidung*
Text: «Gilt bis zu deinem Termin und dreissig Tage darüber hinaus»
(`src/i18n/de.extra.json:366`, `pricing.terminScope`). Umsetzung: der Webhook
schreibt den Einmalkauf mit `current_period_end: null`
(`supabase/functions/stripe-webhook/index.ts:73`) — unbefristet. Kein Code
liest das Termindatum. Entweder der Text oder die Laufzeit muss sich ändern
(Preis-/Produktfrage, daher nicht angefasst).

**M-04 — Bezahlte Merkmale ohne Schranke** · *Entscheidung*
`seasonPlan`, `percentile`, `card`, `multiAthlete` (Plus), `reportPdf`
(Termin/Trainer), `whiteLabel` (Trainer) stehen in den Paketen, werden aber
nirgends mit `Gate`/`can()` geprüft (Suche über `src/`). Mit eingeschaltetem
Bezahlweg zahlte ein Kunde für etwas, das Freie auch haben. Vorschlag:
je Merkmal entscheiden — sperren (mit Prüffall) oder aus der Paketliste
nehmen. Nicht eigenmächtig gesperrt: das ändert, was Bestandsnutzer heute
frei nutzen.

**M-06 — Athlet kann doppelt abonnieren; kein Wechsel Plus → Pro** · *behoben (Edge Function, nicht ausgerollt)*
`supabase/functions/create-checkout/index.ts:56` prüfte nicht, ob schon ein
laufendes Abo besteht; `change-plan` galt nur für Trainerstufen. Wer von Plus
auf Pro geht, hat danach **zwei** Abos (49 + 99 €), bis er Plus im Portal
selbst kündigt. Auch ein Doppelklick/zweites Gerät erzeugt ein zweites Abo
derselben Stufe. Vorschlag (Server, ohne Preisänderung):
```ts
// create-checkout, nach productOf(...)
const { data: owned } = await asCaller.from('entitlements')
  .select('product, status, stripe_subscription_id')
  .eq('user_id', userId).in('status', ['active', 'trialing', 'past_due'])
if ((owned ?? []).some((r) => r.product === choice.product))
  return json(req, { error: 'already_owned' }, 409)
if (choice.interval !== 'once' && (owned ?? []).some((r) => r.product.startsWith('athlete_') && r.stripe_subscription_id))
  return json(req, { error: 'use_change_plan' }, 409) // Athletenwechsel wie bei Trainern
```
plus `change-plan` für Athletenstufen öffnen (gleicher Mechanismus).

*Umgesetzt:* `create-checkout` liest vor der Kasse den eigenen Bestand
(Token des Aufrufers, RLS) und fragt `checkoutConflict()` in
`_shared/stripe.ts`: dieselbe Stufe läuft (active/trialing/past_due) →
409 `already_owned`; ein Abo derselben Familie läuft (Athlet: Plus/Pro/Elite;
Trainer: Start…Club) → 409 `use_change_plan`. Termin (Einmalkauf, ohne
Abo) sperrt nichts und wird nicht gesperrt; Gekündigtes/Abgelaufenes auch
nicht. Den Trainerfall prüft jetzt auch der Server (bisher nur die
Oberfläche). `change-plan` wechselt innerhalb der Familie (`planFamily`,
`planRank`), die Plan-Kennung im Körper wählt das Abo; Plätze und Zählstand
nur bei Trainern; Preise weiter aus `STRIPE_PRICE_*`. Läuft die Zielstufe
schon, 409 `already_owned` vor jedem Stripe-Aufruf (entschärft M-11).
Preisseite: `already_owned` → Hinweis «läuft schon … Stand prüfen»;
`use_change_plan` → Wechselangebot (`PlanSwitchOffer`) mit Vorschau von
Stripe und Bestätigung wie beim Trainerwechsel; ohne Betrag von Stripe kein
Knopf. Texte in 8 Sprachen. Prüffälle `tests/r11-bezahlweg.spec.ts`
(«M-06: …»). Wirksam erst nach dem Ausrollen (A7). Restfall: zwei Kassen
gleichzeitig offen (zwei Tabs, beide vor dem ersten Webhook bezahlt) — das
fängt nur eine Sperre bei Stripe ab, nicht diese Prüfung.

### Mittel

**M-05 — Funkloch am Verlängerungstag sperrte Merkmale** · *behoben*
`src/domain/entitlement.ts` (`activeProducts`): Ein Abo galt ab dem
gespeicherten Laufzeitende sofort als abgelaufen, auch wenn das Gerät seither
nie mit dem Server sprach — in der Halle ohne Netz am Verlängerungstag fielen
Plus-Merkmale weg (Widerspruch zu «ein Funkloch ist keine Kündigung» und
Regel 8). Fix: Hat das Gerät das Ende nicht bestätigt (`checkedAt` < Ende),
trägt das Abo `OFFLINE_GRACE_DAYS = 7` Tage weiter; nach einem Abruf gilt
allein der Serverstand. Prüffälle in `r11-sicherheit.spec.ts` und
`r11-bezahlweg.spec.ts`. **Betreiberentscheidung:** Länge der Frist.
Messen selbst war nie betroffen (Kern, FREE_CORE).

**M-07 — Webhook: Zahlungsstatus und Reihenfolge** · *behoben (Edge Function, nicht ausgerollt)*
1. `stripe-webhook/index.ts:61`: Im Abo-Modus wird auch bei
   `payment_status = 'unpaid'` (verzögerte Zahlarten wie SEPA) sofort
   `active` geschrieben. Für Einmalkäufe mit verzögerter Zahlung wird
   `checkout.session.async_payment_succeeded` nicht verarbeitet — bezahlt,
   aber nie freigeschaltet. Vorschlag: im Abo-Modus den Status aus dem Abo
   übernehmen (Ereignis `customer.subscription.*`), und
   `async_payment_succeeded` wie `completed` mit `paid` behandeln — oder
   verzögerte Zahlarten in der Kasse abschalten.
2. `:84 ff.`: Ereignisse werden in Ankunftsreihenfolge geschrieben; ein
   verspätetes älteres `updated` kann einen neueren Stand überschreiben, ein
   spätes `checkout.session.completed` ein bereits gekündigtes Abo wieder auf
   `active` setzen. Vorschlag: bei jedem Abo-Ereignis das Abo per
   `stripeGet('subscriptions/<id>')` frisch lesen und diesen Stand schreiben.

*Umgesetzt:* `planWebhook()` in `_shared/stripe.ts` entscheidet je Ereignis;
`stripe-webhook` führt aus. Abo-Kasse (`completed`/`async_payment_succeeded`
im Abo-Modus) und `customer.subscription.updated|deleted` lesen das Abo
frisch (`stripeGet`) und schreiben dessen Stand (`subscriptionState()`:
Status, Laufzeit, Preis, Intervall; Stufe und Konto aus den Abo-Metadaten
vor denen der Kasse). Kein festes `active` mehr für Abos; `incomplete` wird
`expired`. Einmalkauf: `completed` nur mit `paid`,
`async_payment_succeeded` schaltet frei, `async_payment_failed` nie. Stripe
nicht erreichbar → 500 (Stripe wiederholt), unbekanntes Abo (404) →
bestätigt. Ein spätes Ereignis eines alten Abos überschreibt nicht die
Zeile eines neuen, laufenden Abos derselben Stufe (`mayTakeOverRow`).
Signaturprüfung unverändert und zuerst. Prüffälle
`tests/r11-bezahlweg.spec.ts` («M-07: …»). Restfall: zwei gleichzeitig
verarbeitete Ereignisse desselben Abos können sich noch in Millisekunden
überholen; jedes schreibt aber einen Stand, den Stripe zu dem Zeitpunkt
hatte, und das nächste Ereignis korrigiert.

**M-08 — Zahlungsverzug sperrt sofort** · *Entscheidung*
`src/domain/entitlement.ts:75`: `past_due` trägt nicht. Stripe versucht die
Zahlung mehrere Tage erneut; so lange fehlen dem Kunden die Merkmale. Üblich
ist eine Kulanz während der Wiederholungen. Nicht geändert (Produktfrage).

**M-10 — `phrase` prüft das Laufzeitende nicht** · *behoben (Edge Function, nicht ausgerollt)*
`supabase/functions/phrase/index.ts:65` liest nur den Status. Bleibt ein
Ereignis aus, gilt ein abgelaufenes Abo weiter. Vorschlag:
`.or('current_period_end.is.null,current_period_end.gt.' + now)`.
*Umgesetzt* als Filter im Code (Einmalkauf ohne Ende gilt weiter), Prüffall in
`tests/phrase.spec.ts`. Wirksam erst nach dem Ausrollen der Function (A7).

**M-12 — Stufenlabels der Registrierung nur deutsch (K01)** · *behoben*
`src/features/auth/account.ts` lieferte fertige deutsche Preiszeilen
(«kostenlos, dauerhaft», «… € einmalig · bis zum Termin»). Jetzt:
Schlüssel `auth.planPrice.*` mit Zahlen aus der Preisliste, Texte in 8
Sprachen, Namen über `pick()`. Zahlen unverändert. Prüffälle in
`r11-konto-daten.spec.ts` (alle Sprachen, englische Oberfläche).

### Niedrig

**M-09 — Schranken auf dem Gerät sind umgehbar** · *bewusst*
Wer den Code im Browser ändert, umgeht jede Gerätschranke. Für ein
gerätezentriertes Produkt vertretbar, solange die teuren Leistungen (KI,
Reports, Teamplätze) serverseitig geprüft sind — das sind sie. Behoben ist
nur der triviale Weg über `kydon.billing.mode=off` (S-03 in `sicherheit.md`).

**M-11 — `change-plan` löscht Zeilen derselben Stufe** · *entschärft mit M-06*
`supabase/functions/change-plan/index.ts:202` löscht jede andere Zeile des
Ziel-Produkts — auch eine noch laufende (siehe M-06). Mit dem Doppelabo-Schutz
aus M-06 entfällt der Fall; zusätzlich lehnt `change-plan` jetzt mit 409
`already_owned` ab, wenn die Zielstufe noch läuft, bevor es etwas ändert.
Gelöscht werden nur noch beendete Zeilen. Der Stufenwechsel im Webhook
(`delete … neq(id)`) hat diese Prüfung nicht; dort greift der Schutz aus M-06.

**M-13 — Jede Kasse legt einen neuen Stripe-Kunden an** · *behoben (Edge Function, nicht ausgerollt)*
`create-checkout` übergab `customer_email`, nicht `customer`. Mehrere Käufe
= mehrere Kunden; das Portal zeigte nur den jüngsten. Jetzt liest die
Funktion (mit dem Token des Aufrufers) die zuletzt bekannte
`stripe_customer_id` des Nutzers und gibt sie als `customer` mit, dazu
`customer_update[address|name]=auto`, damit die automatische Steuer mit
der an der Kasse erfassten Adresse rechnet. Ohne bekannten Kunden bleibt
es bei `customer_email` (`customerFields` in `_shared/stripe.ts`,
Prüffall in `tests/r11-bezahlweg.spec.ts`).

**M-14 — Landingpage: Formulierungen an der Grenze**
`landing/src/i18n/de.ts:235, 253` «Läufe aus Strava oder Garmin»: Import von
Exportdateien (CSV/FIT/GPX/TCX), keine Kontoverbindung. `index.html:141`
«16 Pläne aus belegten Regeln»: Regeln laufen in der Auslieferung als
Vorschau, fachlich ungeprüft (die Seite sagt das an anderer Stelle). Zahlen
(50+, 130+, 16, 128) prüft die Funktionsinventur.

## Abläufe (simuliert)

| Ablauf | Ergebnis | Beleg |
|---|---|---|
| Abo aktiv | Plus offen, Pro-Schranke nennt Stufe und Preis | `r11-bezahlweg.spec.ts` |
| Abo abgelaufen/gekündigt | Serverstand ersetzt Gerätekopie; Schranke sagt «bleibt in deinem Bestand» | dito; Export bleibt (`billing.spec.ts`) |
| Offline am Verlängerungstag | keine Sperre (Frist), nach bestätigtem Ende Sperre | dito, M-05 |
| Rückkehr aus der Kasse | Stand wird geholt, neue Stufe genannt | dito |
| Trainerwechsel hoch | Vorschau mit Stripe-Betrag, Wechsel, Körper nur `{action, plan}` | dito |
| Athlet mit Plus wählt Pro | Kasse abgelehnt (`use_change_plan`), Wechselangebot mit Stripe-Betrag, kein zweites Abo | dito, M-06 |
| Dieselbe Stufe noch einmal (zweites Gerät) | Kasse abgelehnt (`already_owned`), Hinweis statt Kasse | dito, M-06 |
| Webhook: spätes/älteres Ereignis, SEPA unbezahlt | Abo frisch gelesen, kein festes «aktiv» (reine Funktionen, kein echter Stripe-Aufruf) | dito, M-07 |
| Käufe wiederherstellen | an das Konto gebunden: Anmelden + «Stand prüfen» holt sie; App-Store-Käufe gibt es noch nicht | Code `lib/billing.ts` |
| Konto löschen mit Abo | Abo wird vorher beendet, sonst keine Löschung | `sicherheit.md` S-01 |
| Abmelden / Kontowechsel | Freischaltungen gehen mit dem Konto | S-04 |
| Erhalt der Daten nach Ablauf | Schranken halten Merkmale, nie Daten; Export immer frei | `billing.spec.ts`, Gate.tsx |

Nicht simuliert: echte Stripe-Ereignisse, Rechnungen, Steuern, Portal.

## Rechtlicher Prüfbedarf (nur benannt)

- Widerrufsrecht bei digitalen Inhalten/Abos und dessen vorzeitiges Erlöschen
  (Zustimmung + Bestätigung vor Leistungsbeginn), Bestellknopf-Beschriftung,
  Kündigungsbutton für Abos, Preisangaben inkl. USt (`STRIPE_AUTOMATIC_TAX`),
  AGB/Abo-Bedingungen, Laufzeit Termin (M-03).
- Steuerliche Behandlung (OSS) und Rechnungsstellung über Stripe.

## Was bis zum Verkauf fehlt (Reihenfolge)

1. Entscheidungen M-02, M-03, M-04, M-08, Frist M-05.
2. Server-Patches M-06, M-07, M-10 sind im Code (nicht ausgerollt): ausrollen
   (A7) und an einer Stripe-Testumgebung prüfen (Testmodus, keine echten
   Zahlungen) — besonders Athletenwechsel Plus → Pro hoch/runter, SEPA im
   Abo- und Einmalkauf, verspätete Ereignisse. Webhook-Endpunkt um
   `checkout.session.async_payment_succeeded|failed` ergänzen; im
   Kundenportal den Stufenwechsel ausgeschaltet lassen.
3. Rechtsprüfung (oben), Stripe-Konto und Secrets, `VITE_BILLING=on`.
4. Ein vollständiger Testkauf je Stufe im Stripe-Testmodus.
