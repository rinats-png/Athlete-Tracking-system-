# R11.10 — Sicherheit und Datenschutz (defensive Prüfung)

**Stand:** 20.12.2026 · geprüft auf `kydon-redesign` ab 8e883e3 · Worktree-Zweig
`worktree-agent-aa411d3d6e883195d`

Prüfung der eigenen App, nicht eines fremden Systems. Kein Zugriff auf das
lebende Supabase-Projekt, keine Zahlung, kein Deployment. Was am lebenden
System zu belegen ist, steht unter «Externer Prüfbedarf». Diese Seite ergänzt
[`docs/sicherheit.md`](../sicherheit.md) (Befunde B-01 … B-06, Checkliste) und
wiederholt deren Inhalt nicht.

## Geprüft

| Bereich | Wie | Ergebnis |
|---|---|---|
| Anmeldung, Sitzung, Passwort | `src/lib/supabase/auth.ts`, `client.ts`, `session.ts`, `features/auth/*` gelesen; Prüffälle | **S-02** (Passwort vergessen endete im Nichts) — behoben |
| Nutzerdatentrennung (RLS) | `npm run security` → `auditPolicies.mjs`: **keine Befunde**; `entitlements` nur `user_id = auth.uid()` (`20260829120600_rls.sql:284`); alle Tabellen nach 24.09. mit RLS in derselben Migration und `on delete cascade` auf `auth.users` | in Ordnung (statisch) |
| Edge Functions | alle zehn gelesen: Wer kommt aus dem JWT, nie aus dem Körper; CORS mit fester Liste; Webhook mit HMAC, konstanter Zeit, 5 min Toleranz | **S-01**, **S-05** behoben; S-08 behoben (Integration); S-09 offen (Vorschlag) |
| Eingabevalidierung Client | Import (zod, Formatkennung), CSV, Planimport (Grösse begrenzt), Fotos (verkleinert, Grenze) | S-10 behoben (25 MB, `domain/fileLimits.ts`) |
| Personen-/Gesundheitsdaten im Gerät | Schlüsselliste `kydon.*`; Gesundheitsschicht verschlüsselt (`lib/health/crypto`); Abmelden behält Bestand (§32), «Abmelden und leeren» räumt Präfix + IndexedDB + Gesundheitsschlüssel | **S-04** behoben |
| Kameradaten | `getUserMedia` nur in `CameraCounter.tsx:195` (Video) und `PunchCounter.tsx:45` (Audio); Modell lokal (`/models`, `/mediapipe`); gespeichert werden nur Kennzahlen (`barPathSummarySchema`, Laufanalyse); kein `MediaRecorder`, kein Upload von Bild/Video/Landmarken | in Ordnung |
| Belegbilder | gehen mit dem Ergebnis in den Abgleich (`athlete_documents`) — so steht es in der Datenschutzerklärung (`legal/texts.ts:83`); der Quelltextkommentar in `lib/photo.ts` sagte das Gegenteil | **S-07** (Kommentar) behoben |
| Protokollierung | Client: kein `console.*` ausser einer DEV-Warnung (`lib/analytics.ts:149`); Edge Functions protokollieren nur Fehlermeldungen, nie Körper, Token oder Fakten | in Ordnung |
| Geheimnisse | `scanSecrets.mjs` über Quelltext **und** `dist/`: keine Treffer; eigene Mustersuche (`sk_live_`, `whsec_`, `sb_secret_`, JWT, private Schlüssel) über `dist/`: keine; Git-Verlauf: nur Prüfwerte (`whsec_test`); keine Source-Maps im Bau; nur `.env.example` versioniert (Publishable Key, öffentlich gewollt) | in Ordnung |
| Abhängigkeiten | `npm audit`: 10 Meldungen (2 kritisch, 1 hoch, 7 mittel) | **S-06** offen (Entscheidung) |
| Export, Kontolöschung | Export vollständig, ohne Zugangsdaten; Löschung zuerst Server, dann Gerät | **S-01** behoben, Oberflächentest ergänzt |
| CSP / Header | `public/_headers`: CSP ohne `unsafe-eval`, `connect-src` je Herkunft benannt, `frame-ancestors 'none'`, HSTS, COOP/CORP, Permissions-Policy | in Ordnung |
| Service Worker | Scope `/`, nur eigene Herkunft gecacht (Modelle, Stimmen, Bilder); keine API-Antworten im Cache; Push-Klick öffnete jede mit `/` beginnende Adresse | **S-05** behoben |

## Befunde

### Hoch

**S-01 — Kontolöschung liess das Stripe-Abo weiterlaufen** · *behoben*
`supabase/functions/delete-account/index.ts` (vorher Z. 102–110): Die Zeile in
`entitlements` fällt mit dem Konto (`on delete cascade`,
`20260829120500_commerce_and_reports.sql:9`), das Abo bei Stripe nicht. Stripe
hätte weiter abgebucht, und der Mensch käme nicht mehr ins Kundenportal — die
Kundenkennung stand nur in der gelöschten Zeile.
Fix: Vor dem Löschen werden laufende Abos (aktiv, Probe, Verzug) per
`DELETE /v1/subscriptions/{id}` beendet; schlägt das fehl oder fehlt der
Stripe-Schlüssel bei laufendem Abo, wird **nicht** gelöscht
(`billing_cancel_failed`). Reine Auswahl in `_shared/stripe.ts`
(`subscriptionsToCancel`), Prüffall `tests/r11-sicherheit.spec.ts`.
Nicht geprüft: der Aufruf gegen Stripe selbst (keine Zahlungen in R11).
Betreiberentscheidung: anteilige Erstattung ja/nein (jetzt: nein, Stripe-Vorgabe).

**S-02 — «Passwort vergessen» ohne Weg zum neuen Passwort (K03)** · *behoben*
`requestPasswordReset` (`lib/supabase/auth.ts`) schickte die Mail; der Link
führt auf `/profil#access_token=…&type=recovery`. Es gab keine Behandlung des
Rücksprungs und keinen Aufruf von `updateUser` — der Mensch landete wieder vor
der Anmeldung. Für ein Konto-Pflicht-Produkt ein Aussperren.
Fix: `recoveryLinkOf` (`lib/supabase/session.ts`, ohne Client), `startRecovery`
und `setNewPassword` (`lib/supabase/auth.ts`), Bildschirm
`features/auth/RecoveryScreen.tsx` vor dem Tor (`App.tsx`); abgelaufener Link
führt zurück zur Anmeldung; das Token wird aus der Adresse entfernt. Texte in
8 Sprachen (`auth.recovery.*`). Prüffälle mit gestubbtem Dienst (gültig,
zu kurz, abgelaufen). Serverkonfiguration unverändert (`/profil` muss wie
bisher als Rücksprungadresse erlaubt sein).

### Mittel

**S-03 — Schranken per Gerätespeicher abschaltbar** · *behoben*
`src/lib/billing.ts:46` (vorher): `kydon.billing.mode=off` schaltete den
Bezahlweg auch in einer Auslieferung mit `VITE_BILLING=on` dauerhaft ab — kein
Abgleich setzte das zurück. Fix: `billingModeFrom` (`domain/entitlement.ts`):
der Speicher darf nur einschalten. Hinweis: Schranken auf dem Gerät bleiben
grundsätzlich umgehbar (Code im Browser); serverseitig geschützt sind nur
Reports/Branding und die Umformulierung (`phrase`). Das ist für die
gerätezentrierten Merkmale vertretbar, siehe `monetarisierung.md` M-09.

**S-04 — Freischaltungen überlebten das Abmelden** · *behoben*
`kydon.billing.v1` und `kydon.coachStatus.v1` blieben nach «Abmelden» liegen
(`clearBillingState` wurde nirgends aufgerufen). Das nächste Konto auf dem
Gerät erbte Stufe und Trainerstand, bis sein erster Abruf gelang. Fix:
`signOut()` räumt beides (`lib/supabase/auth.ts`). Prüffall vorhanden.

**S-06 — Abhängigkeiten mit bekannten Schwachstellen** · *offen, Entscheidung*
`npm audit`: `vite` ≤ 6.4.5 (kritisch, nur Entwicklungsserver),
`cross-spawn` (kritisch, nur Windows-Werkzeuge), `react-router` 7.0–7.18.4
(hoch; Angriffswege betreffen SSR/Datenrouten, die App ist eine reine SPA —
Restrisiko gering, Aktualisierung trotzdem empfohlen), `i18next` (mittel,
Bruchversion), `terser`, `glob`, `minimatch`, `semver` (mittel, Bau).
Nicht behoben: `npm audit fix` ändert die Lockfile für alle Teilagenten und den
geteilten `node_modules`-Ordner. Vorschlag: eigener Schritt
`npm audit fix` (ohne `--force`) + Vollprüflauf; `i18next` 27 separat.
**`npm run security` endet deshalb derzeit mit Exit 1** (Stufe `--audit-level=high`).

### Niedrig

**S-05 — Push-Klick konnte eine fremde Adresse öffnen** · *behoben*
`public/push-sw.js:22` prüfte nur `startsWith('/')`; `//fremd.example` erfüllt
das. Die Server-Nutzlasten setzen feste Pfade, ausnutzbar war es nur mit
Zugriff auf den Versand. Fix: Pfad muss mit genau einem `/` beginnen.

**S-07 — Kommentar widersprach dem Datenfluss** · *behoben*
`src/lib/photo.ts`: «wird nicht hochgeladen» — Belegbilder gehen aber im
Dokument mit (und so steht es in der Datenschutzerklärung). Kommentar
korrigiert; kein Verhaltenswechsel.

**S-08 — Cron-Geheimnis ohne Vergleich in konstanter Zeit** · *behoben (Koordinator, `a498b5e`: `sameSecret` in `push/index.ts`, Prüffall `pushExtended.spec.ts` verschärft)*
`supabase/functions/push/index.ts` (6 Stellen, `secret !== config.cron_secret`).
Praktisch kaum ausnutzbar (Netzlaufzeit überdeckt den Unterschied). Ein Fix
wurde gebaut und wieder zurückgenommen, weil `tests/pushExtended.spec.ts:186`
den Quelltext wörtlich prüft; Prüffälle werden nicht abgeschwächt.
Vorschlag: Helfer `sameSecret()` (wie `timingSafeEqual` in `_shared/stripe.ts`)
und die Prüfung im Prüffall auf «Cron-Geheimnis wird geprüft» umstellen —
Freigabe durch den Koordinator.

**S-09 — Portal-Abfrage verliess sich allein auf RLS** · *behoben*
`supabase/functions/billing-portal/index.ts`: zusätzlich `.eq('user_id', …)`
und jüngste Zeile zuerst — kommt je eine weitere Leseregel auf `entitlements`
dazu, öffnet sonst womöglich ein fremdes Kundenkonto.

**S-10 — Importe ohne Grössengrenze** · *behoben*
`ProfileScreen.tsx:70`, `CoachSettings.tsx:196`, `CsvImportScreen.tsx:40`
lesen Dateien ohne Grenze ein (Plan- und Trainingsimport haben eine). Folge
nur für das eigene Gerät (Tab hängt). Vorschlag: Grenze wie
`PLAN_FILE_MAX_BYTES` plus Fehlertext in 8 Sprachen.
*Umgesetzt:* gemeinsame Grenze `IMPORT_FILE_MAX_BYTES` (25 MB,
`src/domain/fileLimits.ts`) für Sicherung, Übergabe, CSV-Import, CSV im
Einstieg und Trainingslog; die Datei wird bei Überschreitung gar nicht erst
gelesen. Fehlertext ist der vorhandene `file.err.too_big` (8 Sprachen).
Prüffall: `tests/r11-konto-daten.spec.ts` „eine zu grosse Importdatei …“.

**S-11 — Sitzungstoken im localStorage** · *bewusst, kein Fix*
`kydon.auth` (supabase-js-Vorgabe für SPAs). Schutz davor ist die CSP ohne
Inline-Skripte und ohne fremde Skriptquellen; ein XSS hätte sonst Zugriff auf
Token und Bestand. Kein `dangerouslySetInnerHTML`/`innerHTML`/`eval` im Code
gefunden.

## Datenschutz-Bestand (was wo liegt)

- **Gerät:** Bestand `kydon.data.v1` (+ Zweitschrift IndexedDB), Konto
  `kydon.account.v1`, Sitzung `kydon.auth`, Einwilligungen, Freischaltungs-
  kopie, Kalender-Abo-Schlüssel (kontogebunden), Gesundheitsschlüssel (IDB).
- **Server (mit Abgleich):** Dokument je Athlet inkl. Belegbilder,
  Zeitreihen; gesundheitsnahe Angaben nur mit Art.-9-Einwilligung;
  Gesundheitsschicht verschlüsselt; Nutzungsstatistik nur mit Ja.
- **Nie übertragen:** Kamerabilder, Video, Landmarken, Audio.
- **Export:** vollständig, ohne Zugangsdaten (Prüffall V11).
- **Löschung:** Server zuerst (Fachdaten, dann Auth, jetzt vorher Abos),
  danach Gerät; bei Fehler bleibt alles (Prüffall K05).

## Externer Prüfbedarf (nur benannt, keine Rechtsberatung)

1. **Penetrationstest am lebenden System** — insbesondere RLS-Wirkung
   (`tests/authz-live.spec.ts` braucht eine Testinstanz), Edge Functions,
   Rate-Limits des Auth-Dienstes.
2. **Verzeichnis von Verarbeitungstätigkeiten** (Art. 30 DSGVO).
3. **AVV** mit Supabase, Netlify, Stripe, dem Sprachmodell-Anbieter (`phrase`,
   in der Auslieferung eingeschaltet) und dem Push-Dienst; Drittlandfragen.
4. **DSFA** (Art. 35) für Gesundheitsdaten nach Art. 9, Minderjährige,
   Trainerzugriff, Kamerafunktionen.
5. **Supabase-Einstellungen prüfen:** Bestätigungspflicht der E-Mail,
   Rate-Limits, erlaubte Rücksprungadressen (`/profil`), Leaked-Password-Schutz,
   MFA für Trainer/Admin.
6. **Wiederherstellung aus Sicherung proben** (offen seit `docs/sicherheit.md` §6).

## Prüfergebnisse

- `npm run lint`: grün. `auditPolicies.mjs`: keine Befunde. `scanSecrets.mjs`
  (Quelltext + `dist/`): keine Befunde. `npm audit`: 10 Meldungen (S-06).
- Neue Prüffälle: `tests/r11-sicherheit.spec.ts` (9), `tests/r11-konto-daten.spec.ts` (7), `tests/r11-bezahlweg.spec.ts` (6) — alle grün (phone).
- Regressionslauf (phone, Prüfbau): billing, security, push, pushExtended, teams, fuelGate, planGate, health-share, health, sport-module, loading, persistence, autoSync, sync, calendarFeed: 168 grün; auth: 14 grün.

