# `kydon.app` einrichten (nur Betreiber, nach Freigabe)

Stand 23.12.2026: `kydon.app` zeigt eine Platzhalterseite bei IONOS, HTTPS schlägt fehl. Die App läuft unter
`https://baseline-diagnostics.netlify.app`. Es ist nichts geändert worden; die Schritte sind **nicht ausprobiert**.

**Das Wichtigste zuerst: Daten im Browser hängen an der Adresse.** Unter `kydon.app` beginnt jedes Gerät leer:
keine Anmeldung, kein Bestand, keine Einstellungen. Die alte Adresse deshalb **weiter laufen lassen, nicht
umbenennen und nicht weiterleiten**. Netlify leitet `*.netlify.app` nicht von selbst um.

## 0. Vorher notieren (Grundlage für den Rückweg)

Bei IONOS alle DNS-Einträge von `kydon.app` abschreiben; in Supabase (Authentication → URL Configuration) «Site URL»
und «Redirect URLs». `MX`, `TXT` (SPF, DKIM, DMARC) gehören zur E-Mail (`info@`, `preise@`) und **bleiben**.
Deshalb die Nameserver **nicht** zu Netlify umziehen.

## 1. Netlify

Projekt `baseline-diagnostics` → Domain management → `kydon.app` hinzufügen, `www.kydon.app` als Alias. Netlify
zeigt die nötigen Werte; massgeblich ist diese Anzeige.

## 2. DNS bei IONOS

| Name | Typ | Wert |
|---|---|---|
| `@` | ALIAS/ANAME, falls angeboten, sonst A | `apex-loadbalancer.netlify.com` bzw. `75.2.60.5` |
| `www` | CNAME | `baseline-diagnostics.netlify.app` |

Vorhandene `A`- **und `AAAA`**-Einträge für `@` und `www` (IONOS-Platzhalter) entfernen. Gibt es `CAA`-Einträge,
müssen sie Let's Encrypt zulassen. Danach in Netlify das Zertifikat ausstellen lassen. `.app` geht nur mit HTTPS:
bis das Zertifikat steht, ist die Adresse nicht benutzbar.

Prüfen: `curl -sI https://kydon.app/profil | head -5` (200), dasselbe für `www`, `dig +short MX kydon.app` unverändert.

## 3. Supabase: Anmeldung und Links in Mails

Authentication → URL Configuration:

- «Redirect URLs» **ergänzen**: `https://kydon.app/**`, `https://www.kydon.app/**`; die Netlify-Adresse bleibt.
- «Site URL» auf `https://kydon.app`, erst wenn Schritt 2 geprüft ist. Bestätigungsmails führen dann dorthin.

«Passwort vergessen» führt immer zu der Adresse, von der die Anfrage kam (`/profil`).

## 4. Was nicht angepasst werden muss

- Die Edge Functions im Repository lassen `kydon.app` und `www` schon zu. Der CORS-Fehler (Kopfzeilen) bleibt bis
  zum Einspielen der Behebung, an beiden Adressen.
- CSP (`public/_headers`) nennt nur fremde Ziele, nicht die eigene Adresse.
- Kalender-Abos zeigen auf Supabase und laufen weiter. Stripe-Webhook ebenso.
- Die Landingpage zeigt bis auf Weiteres auf die Netlify-Adresse (`landing/netlify.toml`, `VITE_APP_URL`); später
  umstellen.

## 5. Prüfen, mit einem eigenen Konto

Anmelden, Abgleich, Passwort-Mail, Offline-Start nach einem zweiten Laden, «Zum Startbildschirm», ein Kalenderlink.

## 6. Umzug der Nutzer (erst nach Schritt 5 ankündigen)

Auf der **alten** Adresse, in genau dem Browser oder der installierten App, die man benutzt hat (auf dem iPhone sind
das getrennte Speicher):

1. Abgleich einschalten und warten, bis er durch ist. **Zusätzlich** Profil → Exportieren.
2. Wer Gesundheitsdaten verschlüsselt abgleicht: die Phrase bereithalten. Ohne sie sind diese am neuen Ort nicht lesbar.
3. Unter `kydon.app` anmelden; fehlt etwas, die Exportdatei importieren. Neu zum Startbildschirm hinzufügen.
4. Push und Einstellungen (Sprache, Darstellung, Erinnerungen) neu setzen. Die alte App danach entfernen.

Wer ohne Abgleich arbeitet, hat **nur** die Exportdatei. Eine Weiterleitung der alten Adresse ist eine spätere,
eigene Entscheidung; vorher müssten alle umgezogen sein.

## Rückweg

DNS-Einträge aus Schritt 0 wiederherstellen, in Netlify die Domain entfernen, in Supabase «Site URL» zurücksetzen.
Die Netlify-Adresse lief die ganze Zeit. Was jemand unter `kydon.app` erfasst und nicht abgeglichen hat, ist danach
nicht mehr erreichbar: **vorher exportieren lassen**.

Quellen: [Netlify, externes DNS](https://docs.netlify.com/manage/domains/configure-domains/configure-external-dns/),
[Netlify-Forum, Weiterleitung von netlify.app](https://answers.netlify.com/t/permanently-forward-netlify-subdomain-to-custom-tld/15456).
