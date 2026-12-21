# Bezahlweg-Prüfung (D05)

Stand: 21. Dezember 2026. Basis: Zweig `kydon-redesign`, Kopf `30ded73`.
Geprüft: Clientschicht (`src/lib/billing.ts`, `src/lib/coachStatus.ts`,
`src/domain/entitlement.ts`, `src/domain/upgrade.ts`, `src/features/billing/*`,
Bildschirme mit Schranken), Edge Functions (`stripe-webhook`, `change-plan`,
`create-checkout`, `billing-portal`, `delete-account`, `phrase`,
`_shared/stripe.ts`), Datenbank-Richtlinien und Funktionen aus
`supabase/migrations` (nur gelesen), Tarifdaten (`src/data/pricing.ts`).

Maschinenlesbare Fassung: `docs/billing-audit.json`.

## Vorgehen und Grenzen

- Kein Aufruf von Stripe, keine Schlüssel, keine Deployments, keine Migrationen,
  keine RLS-Änderung. Stripe-Verhalten wurde aus dem Code und der Testabdeckung
  gelesen, nicht gegen die Live-API geprüft.
- Die Edge Functions sind nicht geändert. Jeder Serverbefund unten ist ein
  Vorschlag, nicht umgesetzt.
- Die Clientkorrekturen sind mit Prüffällen belegt (siehe Abschnitt «Tests»).

## Zusammenfassung nach Schwere

| Schwere | Befunde | Korrigiert (Client) | Vorschlag (Server) | Betreiberentscheidung |
|---|---|---|---|---|
| Hoch | F01, F02 | F01 | F02 | F02 |
| Mittel | F03–F11 | F10 | F03, F04, F05, F06 | F04, F07, F08, F09 (Karenz), F11 (Probezeit) |
| Niedrig | F12–F15 | – | F13, F14 | F12, F15 |
| Info | F16–F18 | – | – | F16, F17 (F18 = positiv geprüft) |

Die Zuordnung zu «Vorschlag» und «Betreiber» überschneidet sich teilweise; jeder
Befund nennt unten, was zu tun ist.

## Befunde

### Hoch

**F01 — Termin-Merkmale fallen weg, sobald Pro oder Elite daneben läuft.** Korrigiert.
- Ort: `src/domain/entitlement.ts` (vor der Korrektur `canUse`, Athletenzweig
  mit nur `athletePlan`), `src/data/pricing.ts:314` (Termin enthält
  `targetStandards` und `reportPdf`, Pro und Elite nicht).
- Risiko: Wer Termin und Pro hat, verliert Zielwerte und Report. Das ist ein
  bezahltes Merkmal, das weggenommen wird. Die Rangfolge (`ATHLETE_RANK`) wählt
  eine einzige Stufe; Termin steht darin unter Pro.
- Korrektur: `Access` führt jetzt `athleteOwned` (alle laufenden Athletenstufen,
  inkl. Zuschuss als Plus). `canUse` prüft, ob IRGENDEINE davon das Merkmal
  enthält. Die Anzeige (`athletePlan`) bleibt die höchste Stufe.
- Prüffall: `tests/billing.spec.ts`, «Termin geht nicht verloren, wenn daneben
  Pro oder Elite läuft» (vor der Korrektur wäre er rot, denn Pro enthält
  `targetStandards` nicht).

**F02 — Doppelkauf: zweites Abo wird bezahlt, aber nicht freigeschaltet und nicht beendet.** Vorschlag (Server).
- Ort: `supabase/functions/stripe-webhook/index.ts:137` (`superseded` → 200,
  nichts geschrieben). `supabase/functions/create-checkout/index.ts:74`
  (prüft nur die Zeilen in `entitlements`).
- Auslöser: Ein zweiter Kauf derselben Stufe, bevor der Webhook des ersten
  eingetroffen ist (Freischaltung braucht den Webhook). Zwei Tabs oder ein
  Doppelklick auf einem zweiten Gerät genügen.
- Risiko: Das zweite Abo wird bei Stripe jährlich/monatlich abgebucht und hat
  keine Zeile. `delete-account` (`index.ts:121`) beendet nur Abos aus den Zeilen,
  also läuft es nach einer Kontolöschung weiter. Das ist der schlechteste Fall
  aus der Sicht des Kunden.
- Empfehlung:
  1. `create-checkout`: vor dem Anlegen der Kasse die laufenden Abos des
     bekannten Stripe-Kunden bei Stripe abfragen (nicht nur die Zeilen lesen).
  2. `create-checkout`: `Idempotency-Key` je Nutzer, Stufe und Zeitfenster
     mitgeben (siehe F05).
  3. `stripe-webhook` bei `superseded`: das überzählige Abo bei Stripe beenden
     und den Vorgang protokollieren. Ob automatisch beendet oder erstattet wird,
     ist Betreiberentscheidung B1.

### Mittel

**F03 — Hochstufung hebt die Vormerkung vor der Zahlung auf und schreibt sie bei Fehlschlag nicht zurück.** Vorschlag (Server).
- Ort: `supabase/functions/change-plan/index.ts:207-210` (Vormerkung wird per
  `subscription_schedules/…/release` gelöst), danach `:211-217` (Preiswechsel).
  Scheitert `:211` (z. B. Karte abgelehnt), kehrt die Funktion mit
  `payment_failed` zurück, die Zeile behält `scheduled_product`.
- Risiko: Bei Stripe gibt es keine Herabstufung mehr, in der App steht sie noch
  als vorgemerkt. Die Anzeige stimmt dann nicht mit dem Abo überein.
- Empfehlung: Im Fehlerpfad nach erfolgreichem `release` die Zeile auf
  `scheduled_product = null` setzen, damit App und Stripe übereinstimmen, und
  dem Kunden sagen, dass die Herabstufung aufgehoben wurde. Alternativ den
  Schedule neu anlegen; das ist aufwendiger.

**F04 — Hochstufung scheitert bei Karten mit Zusatzprüfung (SCA/3-D-Secure) ohne Ausweg.** Vorschlag (Server) und Betreiberentscheidung B9.
- Ort: `supabase/functions/_shared/stripe.ts:192` (`payment_behavior:
  error_if_incomplete`), `change-plan/index.ts:216` (Abbildung auf
  `payment_failed`).
- Risiko: Eine Karte, die eine Bestätigung verlangt, bricht die Hochstufung ab.
  Die Kasse ist mit `use_change_plan` (409) gesperrt, also gibt es keinen Weg
  zur höheren Stufe außer dem Wechsel, der wieder scheitert
  (`src/features/billing/PlanSwitchOffer.tsx` zeigt nur den Fehler).
- Empfehlung: Für die Hochstufung einen Weg über die Kasse oder über eine
  bezahlbare Rechnung mit Bestätigungslink vorsehen. Das ist eine
  Produktentscheidung.

**F05 — Keine Idempotenz bei Stripe-Schreibaufrufen.** Vorschlag (Server).
- Ort: `supabase/functions/_shared/stripe.ts:96-105` (`stripePost` kennt keine
  Kopfzeilen), `create-checkout/index.ts:126-127` (zweiter Versuch ohne
  Gutschein), `change-plan/index.ts:211`.
- Risiko: Doppelklick oder Netzwiederholung legt zwei Kassen an (siehe F02).
- Empfehlung: `stripePost` um optionalen `Idempotency-Key` erweitern und in
  `create-checkout` und `change-plan` mit Nutzer, Aktion und Stufe füllen.

**F06 — Erstattungen und Rückbuchungen werden nicht verarbeitet.** Vorschlag (Server) und Betreiberentscheidung B5.
- Ort: `supabase/functions/_shared/stripe.ts:354-382` (`planWebhook` kennt nur
  Checkout- und Abo-Ereignisse). Im Webhook fehlt `charge.refunded` und
  `charge.dispute.*`.
- Risiko: Ein erstatteter Termin bleibt unbefristet aktiv.
- Empfehlung: Ereignis auswerten, Zeile auf `canceled` setzen (oder bei
  Teilerstattung nach Regel). Die Regel ist eine Betreiberentscheidung.

**F07 — Eigene Testdefinitionen: RLS verlangt exakt Coach Pro.** Betreiber- und RLS-Entscheidung, nicht geändert.
- Ort: `supabase/migrations/20260829120600_rls.sql:215-222`
  (`test_definitions_insert_own`, `has_entitlement(uid, 'coach_pro')`).
- Die übrigen Trainer-Schranken fragen seit `20260921130100_billing.sql` mit
  `has_coach_plan` nach «irgendeiner bezahlten Trainerstufe». Diese Policy wurde
  nicht nachgezogen: Coach Start, Team und Club werden ausgesperrt, Club sogar
  obwohl er über Pro liegt.
- Heute ohne Wirkung: Der Client schreibt keine Testdefinitionen
  (`src/data/testCatalog.ts` ist nur Lesekatalog). Latent, sobald eigene Tests
  gebaut werden.
- Empfehlung: Policy auf `has_coach_plan` umstellen, mit Migration und Prüffall.
  RLS-Änderungen nur nach Rückfrage (CLAUDE.md), daher hier nur gelistet.

**F08 — Automatische Hochstufung ohne Betrag im Moment der Buchung.** Betreiberentscheidung B4, nicht geändert.
- Ort: `src/features/billing/BillingProvider.tsx:85-101` ruft
  `applyPlanChange(limit.nextTier.id)` direkt auf, ohne Vorschau. Zustimmung ist
  nur der Schalter `set_auto_upgrade` (`supabase/migrations/20260925110000_teams.sql`,
  um Zeile 464).
- Risiko: Eine Mehrzahlung kann ausgelöst werden, ohne dass der Betrag dann
  angezeigt wurde. Die Regel in `src/domain/upgrade.ts` («Mehrzahlung, die
  niemand bestätigt hat») wird damit nur über den einmaligen Schalter erfüllt.
- Empfehlung: Schalttext mit Betrag-Regel und Folgen; Mitteilung nach der
  Buchung. Die Formulierung ist Rechtstext und liegt beim Betreiber.

**F09 — Zahlungsverzug sperrt sofort.** Betreiberentscheidung B2.
- Ort: `src/domain/entitlement.ts` (`activeProducts`, nur `active`/`trialing`),
  `supabase/migrations/20260829120500_commerce_and_reports.sql:41`
  (`has_entitlement`, nur `active`/`trialing`), `supabase/functions/phrase/index.ts:72`.
- Risiko: Schlägt eine Verlängerung fehl, fallen Merkmale sofort weg. Stripe
  wiederholt die Zahlung oft noch. Ob es eine Karenz gibt, ist eine Entscheidung.

**F10 — Trainer-Zuschuss wurde beim Abruf-Fehler auf «nein» gesetzt.** Korrigiert.
- Ort: `src/lib/billing.ts` (vor der Korrektur Zeile 116-119: der Fehler des RPC
  `my_coach_plan_grant` wurde nicht geprüft, `grant === true` ergab `false`).
- Risiko: Ein Funkaussetzer nimmt einem Athleten Plus, bis der nächste Abruf
  gelingt. Das widerspricht «ein Funkloch ist keine Kündigung».
- Korrektur: `coachGrantAfterRead` in `src/domain/entitlement.ts`. Bei Fehler
  bleibt der bisherige Stand, nur eine eindeutige Antwort ändert ihn.
- Prüffall: `tests/billing.spec.ts`, «ein fehlgeschlagenes Abfragen des
  Trainer-Zuschusses löscht ihn nicht».

**F11 — Probezeit ist nicht eingerichtet.** Betreiberentscheidung B3.
- Ort: `supabase/functions/create-checkout/index.ts:98-117` setzt kein
  `subscription_data[trial_period_days]`. Gelesen wird `trialing` überall
  (`_shared/stripe.ts:36`, `domain/entitlement.ts:75`, `phrase`), erzeugt wird
  es nie.
- Ob eine Probezeit angeboten wird, ist eine Geschäftsentscheidung.

### Niedrig

**F12 — Trainer-Zuschuss ohne Frist, wenn das Gerät offline bleibt.** Betreiberentscheidung B8.
- Ort: `src/domain/entitlement.ts` (`athletePlansOwned`, `athletePlanOf`).
  Die Frist `OFFLINE_GRACE_DAYS` gilt für Abos, nicht für den Zuschuss.
- Risiko: Ein Athlet behält Plus nach der Kündigung des Trainers, solange das
  Gerät keinen Abruf macht. Vorschlag: den Zuschuss an `checkedAt` binden wie
  die Abos. Nicht geändert, weil die Länge der Frist eine Entscheidung ist.

**F13 — Abo-Löschung beim Server ohne Zeile ändert nichts.** Vorschlag (Server).
- Ort: `supabase/functions/stripe-webhook/index.ts:95` (404 → `ignored`).
- Risiko: Kommt zu einer Abo-Löschung keine Antwort mit Stand, bleibt die Zeile
  `active`, bis sie das Laufzeitende überschreitet. Empfehlung: bei
  `plan.deleted` die Zeile über die Abo-Kennung auf `canceled` setzen.

**F14 — Kündigung zum Periodenende ist in der App nicht sichtbar.** Vorschlag (Server und Client).
- Ort: `supabase/functions/_shared/stripe.ts:393-418` (`subscriptionState` liest
  `cancel_at_period_end` nicht). Ein Kunde, der zum Periodenende kündigt, sieht
  bis dahin keinen Hinweis.

**F15 — `billing-portal` als «nicht erreichbar» geführt.** Betreiber- und Deploy-Entscheidung B10.
- Ort: `docs/live-audit.md:128`. Dort steht `verify_jwt` an, die Funktion ist
  «nicht erreichbar». Der Code prüft das Token selbst (`asCaller.auth.getUser()`),
  `verify_jwt` aus wäre also unbedenklich. Der Stand im Audit ist vermutlich
  veraltet oder das Deployment fehlt. Außerhalb des Repos nicht prüfbar.

### Info

**F16 — Schranken sind überwiegend Client-Schranken.** Betreiberentscheidung B7.
- Serverseitig erzwungen: Berichte (`reports`, Storage `reports`, `has_coach_plan`),
  KI-Texte (`phrase`, `PHRASE_PRODUCTS`), Teams und Kontozählung. Alle übrigen
  Merkmale sperrt nur die App (`src/App.tsx`, 12 Routen mit `<Gate>`, dazu
  `GateNotice` in den Feature-Komponenten). Ein Gerät kann die Schranke
  umgehen. Das ist bei lokalem Messbetrieb unvermeidbar; die Doktrin hält
  Merkmale zurück, nicht Daten.

**F17 — Trainer-Zählgrenze wirkt nur im Client.** Betreiberentscheidung, gewollt.
- `src/domain/upgrade.ts`, `mayMeasure` in `KioskScreen`, `GroupTestScreen`,
  `TestRunScreen`. Der Server zählt (`my_coach_status`), sperrt aber nicht.
  Gewollt nach Regel 8 (nie mitten am Testtag sperren); offline ist eine
  Server-Sperre ohnehin nicht möglich.

**F18 — Die Freischaltung kann nicht vom Gerät gesetzt werden.** Positiv, geprüft.
- Keine Schreibpfade auf `entitlements` im Client (`grep` über `src/`); RLS nur
  `select` (`20260829120600_rls.sql:284`); Entzug von `delete` für Nutzer
  (`20261013110000_revoke_truncate_delete.sql`). Die einzigen lokalen Werte sind
  der Zwischenspeicher `kydon.billing.v1` und der Schalter `kydon.billing.mode`,
  der nur einschalten darf (`billingModeFrom`).

## Geprüft und in Ordnung

- **Webhook-Signatur** (`verifyStripeSignature`): HMAC-SHA256 über
  `t.Körper`, Vergleich in konstanter Zeit, fünf Minuten Toleranz, Prüffall
  `tests/billing.spec.ts` «die Signatur wird geprüft».
- **Frischer Abo-Stand** (M-07): Der Webhook liest das Abo bei Stripe neu und
  schreibt den Stand, nicht den des Ereignisses. Ein verspätetes Ereignis
  überschreibt damit keinen neueren Stand.
- **Wer kauft**: kommt aus dem geprüften Token (`getUser`), nicht aus dem Körper.
  Preis-Kennungen aus der Umgebung. Die Rücksprungadresse ist eine feste Liste.
- **Herabstufung**: erst zur Verlängerung, ohne Erstattung (`downgradePhaseFields`),
  Sitzplatzprüfung vor dem Herabstufen (`too_many_members`).
- **Stufe ist nicht doppelt**: `checkoutConflict` und `already_owned` in
  `change-plan` verhindern zwei Abos derselben Familie (wenn die Zeilen
  stimmen, siehe F02).
- **Kontolöschung**: Abos werden vor den Fachdaten beendet; schlägt das fehl,
  wird nicht gelöscht (`billing_cancel_failed`).
- **Kundenportal**: Kundenkennung aus der eigenen Zeile, nicht aus dem Aufruf.
- **Zählstand**: `coach_usage` hat RLS mit Lesepolicy, Schreiben nur über
  `security definer` (`my_coach_status`).

## Betreiberentscheidungen (gebündelt)

- **B1** Doppelkauf (F02): Soll das überzählige Abo automatisch beendet werden?
  Mit oder ohne Erstattung, und wer informiert den Kunden?
- **B2** Zahlungsverzug (F09): Gibt es eine Karenz, und wie lange?
- **B3** Probezeit (F11): ja oder nein; wenn ja, wie lang und für welche Stufen?
- **B4** Automatische Hochstufung (F08): Wortlaut des Schalters, Vorschau oder
  Nachricht. Rechtstext, daher nur Vorschlag.
- **B5** Erstattung und Rückbuchung (F06): Regel für den Zugriff.
- **B6** RLS `test_definitions_insert_own` (F07): auf `has_coach_plan`
  umstellen? Dafür Rückfrage nötig.
- **B7** Client- oder Serverschranke (F16, F17): Welche Merkmale sollen der
  Server erzwingen, welche bleiben Darstellung?
- **B8** Frist des Trainer-Zuschusses offline (F12).
- **B9** Hochstufung mit Zusatzprüfung (F04): Weg für SCA-Karten.
- **B10** Deployment von `billing-portal` und den Vorschlägen (F02, F03, F05,
  F06, F13, F14): Der Stand in `docs/live-audit.md` ist zu prüfen.
- **B11** `VITE_BILLING`: In `netlify.toml` ist es nicht gesetzt, also ist der
  Bezahlweg im Auslieferungsbau aus und keine Client-Schranke greift. Wann er
  an geht, ist eine Entscheidung (`.env.example` setzt `off`).

## Korrekturen in diesem Zweig

| Datei | Änderung |
|---|---|
| `src/domain/entitlement.ts` | `Access.athleteOwned`, `athletePlansOwned`, Merkmalsprüfung über alle laufenden Athletenstufen, `coachGrantAfterRead` |
| `src/lib/billing.ts` | `refreshBillingState` nutzt `coachGrantAfterRead` |
| `tests/billing.spec.ts` | zwei neue Prüffälle (F01, F10) |

Keine Edge Function, keine Migration, keine RLS-Änderung, keine Texte.

## Tests

Siehe Abschnitt «Testergebnisse» im Abschlussbericht des Auftrags (Commit-Nachricht
und Protokoll). Ausgeführt: `npm run lint`, `npx playwright test
tests/billing.spec.ts tests/fuelGate.spec.ts tests/upgrade.spec.ts
tests/teams.spec.ts tests/health.spec.ts --project=phone --trace off`.
Die zwei UI-Prüffälle aus `billing.spec.ts` scheiterten im parallelen Lauf an
der Anmeldehilfe und bestanden einzeln (`--workers=1`), also Last-Flaky, kein
Fehler des Codes.
