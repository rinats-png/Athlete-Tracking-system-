# Sicherheit

Diese Datei beantwortet die *Security Master Checkliste für KI-/Vibe-Coded
Apps* für KYDON. Sie ist kein Werbetext: wo etwas offen ist, steht es
offen da, mit Grund und mit dem, was stattdessen gilt.

**Stand:** 10. September 2026 · Fassung 0.1.0 · geprüft an Zweig
`claude/sports-diagnostics-pwa-jnqy42`

Zwei Durchgänge: der erste gegen die *Security Master Checkliste*
(7. September), der zweite gegen den Standard aus
[`nerajlal/Website-Security-`](https://github.com/nerajlal/Website-Security-)
(10. September). Der zweite Durchgang brachte den Befund B-05, den der erste
nicht gefunden hatte — dazu unten mehr, denn das ist der interessanteste Teil
dieser Datei.

---

## Wovon wir ausgehen

Zwei Sätze, aus denen sich fast alles andere ergibt:

1. **Konto Pflicht, Gerät zuerst** (seit 13.10.2026; vorher lief KYDON ohne
   Konto). Gemessen wird auf dem Gerät, auch ohne Netz; mit dem Konto gleicht
   die App automatisch ab. Damit liegen die Daten fast aller Nutzer auch auf
   dem Server — die Zugriffsregeln (RLS) und die Besitzermarke des Geräts
   (`kydon.sync.user`, kein fremder Bestand in ein anderes Konto) tragen die
   Last, die früher die Abwesenheit eines Servers trug. Die
   Gesundheitsschicht bleibt Ende-zu-Ende verschlüsselt.
2. **Wo es doch einen Server gibt, ist er Supabase (PostgreSQL + PostgREST).**
   Es gibt keine eigene API-Schicht. Damit ist die **Row Level Security die
   Autorisierung** — nicht ein Teil davon, sondern die ganze. Jede Lücke dort
   ist unmittelbar ein Zugriff auf fremde Daten.

Punkt 2 ist der Grund, warum der Schwerpunkt dieser Arbeit auf den
Zugriffsregeln liegt und nicht auf Eingabevalidierung im Browser.

---

## Auditbericht

Sechs Befunde, alle geschlossen. Format nach Abschnitt 24 der Checkliste.

### B-01 — Zugriff auf beliebige fremde Athleten

| | |
|---|---|
| **Schwachstelle** | Broken Object Level Authorization (IDOR/BOLA) + Privilege Escalation |
| **Severity** | **CRITICAL** |
| **Komponente** | `supabase/migrations/20260829120600_rls.sql`, Policy `links_insert_as_coach` |
| **Endpoint** | `POST /rest/v1/coach_athlete_links` |

**Angriffsszenario.** Die Regel lautete
`with check (coach_id = auth.uid() and public.is_coach())`. Sie prüfte, *wer*
schreibt, aber nicht, *über wen*. `athlete_id` war frei wählbar, `status`
steht per Vorgabe auf `active`, `can_edit` auf `true`. Ein beliebiger
angemeldeter Nutzer setzt also in seinem eigenen Profil `is_coach = true` —
das darf er, Trainer ist in diesem Produkt eine Selbstauskunft — und schickt
dann eine einzige Zeile `(coach_id = ich, athlete_id = fremd)`. Ab diesem
Moment liefert `can_view_athlete()` und `can_edit_athlete()` für ihn `true`.

**Auswirkung.** Vollständiger Lese- **und Schreibzugriff** auf die gesamte
Historie dieses Athleten: Messwerte, Biometrie (Gewicht, Ruhepuls,
Körperfett), Notizen, Berichte. Bei Minderjährigen sind das besonders
schutzbedürftige Daten. Schreibzugriff heisst zusätzlich: stille Verfälschung
einer Messreihe, die als diagnostische Grundlage dient.

Der einzige Schutz war, dass `athlete_id` eine UUID ist. Eine Objekt-Kennung
ist kein Berechtigungsnachweis (Checkliste 2) — sie steht in Exportdateien,
in Übergabelinks und in Berichtspfaden.

**Fix.** `20260907120000_harden_coach_links.sql`: Ein Trainer darf eine
Verknüpfung nur noch **anfragen** (`status = 'pending'`) und nur zu einem
Athleten, den er selbst angelegt hat oder für den eine gültige, nicht
eingelöste Einladung vorliegt.

**Regression Test.** `tests/security.spec.ts` →
«keine Schreibregel ohne Prüfung der neuen Zeile».

**Verbleibendes Risiko.** Die statische Prüfung liest die Regel, nicht ihre
Wirkung. Der Nachweis am lebenden System steht aus, siehe *Restrisiken*.

---

### B-02 — Umhängen einer bestehenden Verknüpfung

| | |
|---|---|
| **Schwachstelle** | UPDATE-Policy ohne `WITH CHECK` |
| **Severity** | **CRITICAL** |
| **Komponente** | Policy `links_update_involved` |
| **Endpoint** | `PATCH /rest/v1/coach_athlete_links` |

**Angriffsszenario.** Fehlt `WITH CHECK`, prüft PostgreSQL die neue Zeile mit
dem `USING`-Ausdruck — und der meint die alte. `coach_id = auth.uid()` gilt
für die neue Zeile weiterhin, wenn man ausschliesslich `athlete_id` auf einen
Fremden dreht. Ein Trainer mit genau einem legitimen Klienten konnte diese
eine Verknüpfung auf jeden beliebigen Athleten umhängen.

**Auswirkung.** Wie B-01, aber ohne dass überhaupt eine neue Zeile nötig war.

**Fix.** `WITH CHECK` ergänzt. Zusätzlich der Trigger
`guard_coach_link_update()`: `coach_id` und `athlete_id` sind unveränderlich,
und **nur die Athletenseite** darf eine Verknüpfung aktivieren oder
Schreibrecht erteilen. Ein Trigger, weil `USING` die alte und `WITH CHECK` die
neue Zeile sieht — die Frage «ist dieser Übergang erlaubt?» braucht beide.

**Regression Test.** wie B-01, zusätzlich der Selbsttest «die Prüfung erkennt
eine fehlende WITH-CHECK-Klausel überhaupt».

---

### B-03 — Profilbilder öffentlich abrufbar

| | |
|---|---|
| **Schwachstelle** | Sensitive Information Disclosure |
| **Severity** | **MEDIUM** |
| **Komponente** | `20260829120700_storage.sql`, Bucket `avatars` |

**Angriffsszenario.** Der Bucket stand auf `public`, die Policy
`avatars_public_read` galt `to public` — also ohne Anmeldung. Die
Pfadkonvention ist `avatars/{user_id}.<ext>`. Wer eine Nutzerkennung kennt
(sie steht in geteilten Artefakten), lädt das Gesichtsbild ohne Konto.

**Auswirkung.** Kein Zugriff auf Messdaten, aber ein personenbezogenes Datum
ausserhalb jeder Zugriffskontrolle. Widerspricht der Datenminimierung
(Checkliste 15).

**Fix.** Bucket auf `public = false`. Neue Policy `avatars_read_permitted`
über `can_view_user_avatar()`: der Eigentümer, die eigenen Trainer, die
eigenen Athleten. Beide Blickrichtungen ausdrücklich — sie sind nicht
dasselbe. Ausgeliefert wird über signierte, kurzlebige Links.

**Regression Test.** `auditPolicies.mjs` Regel `no-anon-role` — sie schlägt
bei jeder Policy an, die `to public` oder `to anon` gilt.

---

### B-04 — Policy-Ausdruck kann die Abfrage abbrechen

| | |
|---|---|
| **Schwachstelle** | Fehlerbehandlung in Sicherheitsprüfung |
| **Severity** | **LOW** |
| **Komponente** | Storage-Policies, `split_part(name, '/', 1)::uuid` |

**Angriffsszenario.** Ein Objektname ohne gültige Kennung im ersten
Pfadsegment lässt den Cast fehlschlagen. Ein Fehler in einem Policy-Ausdruck
bricht die ganze Abfrage ab, statt `false` zu liefern — Denial of Service auf
den eigenen Berichtsordner, ausgelöst durch eine einzige falsch benannte
Datei.

**Fix.** `public.safe_uuid()` liefert bei ungültiger Eingabe `NULL`, und
`NULL` heisst hier: nein.

---

### B-05 — Kontolöschung hätte die Daten nicht gelöscht

| | |
|---|---|
| **Schwachstelle** | Unvollständige Löschung (DSGVO Art. 17), verwaiste Datensätze |
| **Severity** | **HIGH** |
| **Komponente** | `20260829120100_identity.sql`, `athletes.user_id`/`created_by` |

**Gefunden durch** Abschnitt 10 des Website-Security-Standards
(«Foreign keys must use proper constraints … preventing orphaned records»).
Die erste Checkliste fragt nach einem Löschkonzept und nach Fremdschlüsseln,
aber nicht danach, was beim Löschen eines Kontos mit den *Kindsätzen* passiert
— und genau dort lag es.

**Angriffsszenario.** Kein Angriff, sondern der Normalfall: Ein Athlet löscht
sein Konto. Beide Spalten stehen auf `on delete set null`. Der Auth-Eintrag
fällt, `profiles` kaskadiert — der **Athletendatensatz bleibt stehen**: Vorname,
Nachname, Geburtsdatum, Geschlecht, Kontakt-E-Mail, Notizen. Und weil alles
Fachliche per `on delete cascade` an *ihm* hängt und nicht am Konto, bleibt
auch die vollständige Messhistorie samt Biometrie.

**Auswirkung.** `can_view_athlete()` prüft `user_id = auth.uid()`, und NULL ist
nie gleich irgendetwas: der Betroffene selbst käme nicht mehr an seine Daten,
auch wenn er wollte. Ein Trainer mit bestehender Verknüpfung dagegen sieht sie
weiter. Gelöscht werden sie nie, weil niemand sie mehr sieht, um sie zu
löschen.

Das ist die schlimmste Sorte Fehler in einem Löschweg: **er sieht von aussen
aus wie ein Löschen.** Das Konto ist weg, die Anmeldung schlägt fehl, der
Mensch hält seine Daten für gelöscht — und sie liegen vollständig da. Art. 17
DSGVO wäre nicht erfüllt gewesen, sondern nur so aussehend.

Der Befund kam zur richtigen Zeit: Ich war im selben Durchgang dabei, den
Löschknopf zu bauen, den es bis dahin nicht gab. Ohne B-05 hätte dieser Knopf
genau die Täuschung erzeugt, gegen die er gedacht war.

**Fix.** `20260910100000_account_deletion.sql`: `delete_account_data()` räumt
ausdrücklich und in einer Transaktion, statt sich auf Kaskaden zu verlassen —
die tun, was das Schema zufällig sagt, nicht was gemeint ist. Dazu
`purge_orphaned_athletes()` für das, was vor dieser Migration liegen blieb.

**Regression Test.** `tests/security.spec.ts` → «die Löschfunktion nimmt keine
Kennung aus dem Anfragekörper»; die vollständige Wirkung braucht eine
Testinstanz (`tests/authz-live.spec.ts`).

**Verbleibendes Risiko.** Die Edge Function ist geschrieben, aber noch nicht
ausgerollt. Bis dahin gibt es weiterhin keinen Selbstbedienungsweg.

---

### B-06 — Registrierung verrät bestehende Konten

| | |
|---|---|
| **Schwachstelle** | Account Enumeration |
| **Severity** | **LOW** |
| **Komponente** | `src/lib/supabase/auth.ts`, `classify()` → `email_taken` |

**Angriffsszenario.** Wer eine E-Mail-Adresse in die Registrierung tippt,
erfuhr «Zu dieser E-Mail gibt es schon ein Konto» — eine Auskunft über einen
fremden Menschen an jemanden, der sie nicht haben soll. Bei einer App mit
Gesundheitsbezug ist schon die Mitgliedschaft eine Information.

**Fix, und seine Grenze.** Die Antwort ist jetzt dieselbe wie bei einer
erfolgreichen Registrierung («sieh in dein Postfach»). **Das nimmt die
Auskunft aus der Oberfläche, nicht aus der Leitung:** die Unterscheidung
steckt in der Antwort des Dienstes, und wer enumeriert, liest den
Netzwerkverkehr mit. Die wirksame Massnahme ist die Bestätigungspflicht per
E-Mail in den Supabase-Einstellungen — sie steht unten unter *Was der
Betreiber einrichten muss*. Die Codeänderung ist Beiwerk, und der Kommentar
an der Stelle sagt das auch.

---

## Die Checkliste, Abschnitt für Abschnitt

Legende: **✓** erfüllt · **–** nicht zutreffend, mit Grund · **offen** noch
zu tun.

### 1 Grundprinzipien — ✓
Frontend ist keine Sicherheitsgrenze; die Autorisierung liegt vollständig in
der RLS. Kein Geheimnis im Bundle ausser dem publizierbaren Schlüssel, der
öffentlich sein *darf* (`tests/security.spec.ts`). Getrennte Umgebungen,
`.env.local` nicht versioniert.
*Einschränkung:* Es gibt derzeit **nur ein Supabase-Projekt**. Produktion und
Entwicklung sind damit nicht getrennt — siehe *Restrisiken*.

### 2 Zugriff auf fremde Nutzerdaten — ✓ (nach B-01/B-02)
Jede Anfrage geht durch RLS; ohne Sitzung gibt es keine Rolle `authenticated`
und damit keine Zeile. Ressourcenbesitz wird serverseitig über
`can_view_athlete()` / `can_edit_athlete()` geprüft, und diese Funktionen
kennen genau zwei Wege: `athletes.user_id` oder eine aktive Verknüpfung.
Objekt-Kennungen gelten nirgends als Nachweis.

### 3 Rollen und Berechtigungen — ✓, mit einer bewussten Entscheidung
Rollen stehen serverseitig in `profiles.is_coach`. **`is_coach` ist eine
Selbstauskunft** — jeder darf sich zum Trainer erklären. Das ist gewollt: der
Trainerbetrieb ist ein Produktmodus, kein Vertrauensrang. Entscheidend ist,
dass diese Selbstauskunft **keinerlei Zugriff auf Fremde** verschafft; genau
das war B-01, und genau das ist geschlossen. Bezahlschranken (`coach_pro`)
hängen an `entitlements`, und diese Tabelle ist für Endnutzer **nur lesbar** —
geschrieben wird ausschliesslich vom Zahlungs-Webhook und von `change-plan`
mit `service_role`.

**Teams (seit 25.09.2026).** Trainer eines Teams arbeiten im Bestand des
Inhabers. `athlete_documents` und `athlete_series` fragen deshalb
`can_use_pool(owner_id)`: im eigenen Bestand immer, in einem fremden nur als
Mitglied des Teams dieses Inhabers **und** nur, solange dessen Stufe mehrere
Trainer trägt. Löschen bleibt beim Inhaber. Mitgliedschaft entsteht
ausschliesslich über `accept_team_invite` (Code 244 Bit, nur als SHA-256
gespeichert, optional an eine E-Mail gebunden, Platzprüfung unter Sperre); es
gibt keine Schreibregel auf `teams`, `team_members`, `team_invites` oder
`coach_usage`. Beitritt, Austritt, Entfernung und Auflösung stehen im
Sicherheitsprotokoll. Verlässt ein Trainer das Team, leert sein Gerät den
Teambestand vor jedem Schreiben — sonst trüge er ihn in sein eigenes Konto.
Restrisiko: Ein Gerät, das nach der Entfernung nie wieder abgleicht, behält
seine lokale Kopie; Zugriff auf den Server hat es nicht mehr.

### 4 Authentifizierung & Passwörter — ✓ (durch Supabase GoTrue)
Hashing, Salts, Reset-Tokens und Ratenbegrenzung liegen beim Dienst. Die App
legt eine **strengere** Mindestlänge fest als der Dienst (8 statt 6,
`MIN_PASSWORD_LENGTH`). Das Passwort verlässt das Eingabefeld nur Richtung
Dienst; es landet nie im lokalen Speicher.
**Account Enumeration** ist aus der Oberfläche entfernt (B-06) — mit der dort
genannten Grenze. Eine **Anmeldebremse** wächst nach drei Fehlversuchen von
2 s auf höchstens 60 s und endet mit dem ersten Erfolg; sie wirkt gegen das
Durchprobieren von Hand an einem fremden Gerät, **nicht** gegen ein Skript,
das diese Seite nie lädt. Die Begrenzung, die auch gegen ein Skript wirkt,
gehört zum Dienst und steht unten als einzurichtender Punkt.

**offen:** MFA für Trainerkonten ist nicht eingerichtet. Begründung: es gibt
noch keine Konten mit erhöhten Rechten — «Trainer» ist Selbstauskunft. Sobald
es eine Betreiberrolle gibt, wird MFA für sie zur Voraussetzung.

### 5 Sessions & Tokens — ✓
Ablauf, Rotation und Widerruf liegen bei GoTrue. `signOut()` läuft im
Vorgabebereich *global*, beendet also die Sitzung auch beim Dienst, nicht nur
die lokale Marke. Neu: **«Abmelden und Gerät leeren»** für geteilte Geräte.

### 6 Datenbank-Sicherheit — ✓
Keine offenen Ports (verwalteter Dienst). Kein Superuser im Anwendungspfad —
das Frontend spricht ausschliesslich als `anon`/`authenticated` über
PostgREST. Kein SQL aus Nutzereingaben: die Bibliothek erzeugt parametrisierte
Anfragen, es gibt keine Stelle, an der die App eine Abfrage zusammensetzt.
Fremdschlüssel und `CHECK`-Bedingungen sind gesetzt (Gewicht, Herzfrequenz,
Dokumentgrösse). RLS auf allen 18 Tabellen. Sicherungen macht der Dienst.
**offen:** Eine Wiederherstellung wurde noch nie geprobt.

### 7 Secrets & Schlüssel — ✓
`scripts/scanSecrets.mjs` prüft Quelltext **und** gebautes Paket, im
Sicherheitstor nach dem Bau. Der einzige Treffer auf `sb_secret_` im Bundle
ist die Supabase-Bibliothek, die selbst prüft, ob ihr jemand versehentlich
einen Dienstschlüssel übergeben hat — die Regel verlangt darum einen echten
Schlüsselkörper, sonst wäre der Fehlalarm dauerhaft und niemand schaute mehr
hin.

### 8 API Security — teils *nicht zutreffend*
Es gibt keine eigene API. Authentifizierung, Autorisierung und Zeilenfilter
macht PostgREST anhand der RLS. Ratenbegrenzung, Zeitlimits und
Anfragegrössen liegen beim Dienst und sind **nicht** von uns konfiguriert —
siehe *Restrisiken*. Es gibt keine Debug- oder Testendpunkte.

### 9 Input Validation & Injection — ✓
Alles, was in den Bestand geht, läuft durch ein **Zod-Schema mit versionierten
Migrationen** (`src/lib/store/schema.ts`, Fassung 19) — auch Importe aus CSV
und übernommene Dateien. Auf der Serverseite begrenzen `CHECK`-Bedingungen
Längen und Wertebereiche, inklusive einer Grössengrenze von 8 MB je Dokument.
Pfadangriffe und Command Injection sind mangels Dateisystem und Shell nicht
anwendbar; SSRF ebenso, weil die App keine vom Nutzer angegebenen URLs abruft.

### 10 XSS, CSRF & Browser — ✓
Kein `dangerouslySetInnerHTML`, kein `innerHTML`, kein `eval` — als Prüffall
festgehalten, nicht nur als Behauptung. CSRF ist strukturell nicht anwendbar:
die Authentifizierung läuft über einen `Authorization`-Header, nicht über
Cookies, und ein Header wird bei einer fremd ausgelösten Anfrage nicht
mitgeschickt. Clickjacking-Schutz über `X-Frame-Options: DENY` **und**
`frame-ancestors 'none'`.

### 11 HTTPS & Security Headers — ✓
`public/_headers` (gilt auch beim manuellen Hochladen, anders als
`netlify.toml`): HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`,
COOP, CORP und eine CSP ohne `unsafe-eval`, ohne `unsafe-inline` bei
Skripten und mit **genau einer** fremden Herkunft in `connect-src` — kein
Platzhalter über `*.supabase.co`, denn der erlaubte jedes fremde Projekt.
CORS ist Sache des Dienstes und nicht auf `*` gestellt.

### 12 File Uploads — ✓ (soweit vorhanden)
Buckets begrenzen Grösse und erlaubte MIME-Typen serverseitig
(Berichte 25 MB, nur PDF; Logos 2 MB). Pfade sind konventioniert und werden
in der Policy geprüft, nicht vom Client bestimmt.
`image/svg+xml` ist im Branding-Bucket **nicht mehr erlaubt**: SVG ist kein
Bild, sondern ein Dokument, das Skripte tragen kann. Es war nie eine offene
Tür — der Bucket ist privat, die CSP setzt `object-src 'none'` — aber eine
angelehnte, und ein Vereinslogo gibt es auch als PNG. Bereits hochgeladene
SVG-Dateien bleiben liegen; die Grenze wirkt beim Hochladen. Der Betreiber
sollte sie einmal durchsehen.

Dateinamen kommen nie vom Nutzer: die Pfade folgen einer Konvention aus
Kennungen (`reports/{athlete_id}/{report_id}.pdf`), und die Policy prüft das
erste Segment. Path Traversal hat damit keinen Angriffspunkt.

### 13 Fehlerbehandlung — ✓
Fehler des Dienstes werden in eigene **Kennungen** übersetzt
(`invalid_credentials`, `offline`, …), nie als Fremdtext angezeigt. Kein
Stacktrace, kein SQL-Fehler, kein Pfad erreicht die Oberfläche. Was nicht
erkannt wird, ist `unknown` — ein falsch einsortierter Fehler wäre schlimmer
als ein unspezifischer. Keine Quellkarten im Paket.

### 14 Logging & Monitoring — ✓ (war offen)
`security_events` ist ein **anhängendes** Protokoll der
Berechtigungsänderungen: Rollenwechsel, entstandene, geänderte und entzogene
Verknüpfungen, gelöschte Athleten. Geschrieben ausschliesslich von Triggern
(`SECURITY DEFINER`), nicht von der App — ein Client, der sein eigenes
Protokoll schreibt, protokolliert, was er zugeben möchte. Es gibt keine
Policy für UPDATE und keine für DELETE: auch der Verursacher kann seine Spur
nicht ändern.

Was **nicht** hineingeht, steht als Bedingung in der Tabelle und nicht als
Vorsatz im Code: keine Passwörter, keine Token, keine E-Mail-Adressen, keine
Messwerte. Nur Kennungen und Ereignisnamen, gedeckelt auf 2 KB je Zeile. Ein
Protokoll ist selbst ein Ort, an dem Daten liegen — und einer, den man beim
Löschkonzept gern vergisst; deshalb hat es eine eigene Frist.

Lesen darf, wen es betrifft. Das ist Art. 15 DSGVO: wer wissen will, wer
Zugriff auf seine Daten hatte, bekommt hier die Antwort.

**offen:** Alarme. Das Protokoll wird geschrieben, aber niemand wird geweckt.
Ohne Wirkbetrieb ist das vertretbar, ab dem Start nicht.

### 15 Datenschutz & Nutzerdaten — ✓ (war teils offen)
Datenminimierung ist die Grundeinstellung: ohne Konto verlässt nichts das
Gerät. Der Export ist immer vollständig und kostenlos (§32). Löschen des
lokalen Bestands geht sofort, auch beim Abmelden auf geteilten Geräten.

**Kontolöschung** gibt es jetzt — über eine Edge Function, weil der
Auth-Eintrag nur mit dem Dienstschlüssel fällt und der nie ins Frontend
gehört. Sie löscht **das Konto des Aufrufers und sonst keins**: welche
Kennung gemeint ist, entscheidet das geprüfte Token, nie der Anfragekörper.
Was dabei fällt und was bewusst stehen bleibt, steht ausgeschrieben in
`delete_account_data()` — insbesondere, dass betreute Klienten **mit** eigenem
Konto ihre Daten behalten, weil das andere Menschen sind.

Die Reihenfolge ist Absicht: erst die Fachdaten in einer Transaktion, dann
der Auth-Eintrag. Ein Abbruch dazwischen lässt jemanden mit gelöschten Daten
und funktionierender Anmeldung zurück — unangenehm, aber harmlos und
wiederholbar. Andersherum wäre er ausgesperrt und seine Daten lägen weiter da.

**Aufbewahrungsfristen** sind definiert, jede mit einem Grund statt einer
runden Zahl: Protokoll 365 Tage, abgelaufene Einladungen 30 Tage nach Ablauf
(sie tragen eine E-Mail-Adresse), entzogene Verknüpfungen 90 Tage. Dazu ein
Kehraus für Athletendatensätze, die vor B-05 verwaist zurückblieben.
`purge_expired()` erledigt alles zusammen — sie ist bewusst **nicht**
automatisch verplant; ein Zeitplan, der Daten löscht, gehört ausdrücklich
eingerichtet und nicht als Nebenwirkung einer Migration.

### 16 Dependencies & Supply Chain — ✓
`npm ci` gegen die Sperrdatei, `npm audit --audit-level=high` im Tor,
wöchentlich auch ohne Commit (Lücken entstehen ohne Zutun). Stand heute:
**0 Schwachstellen**. Geheimnis-Scan bei jedem Lauf. Ein externes SAST ist
nicht eingerichtet; die Typprüfung und die Regelprüfung decken die
Fehlerklassen ab, die hier tatsächlich vorkommen.

**Nachtrag 22.12.2026:** Die Sperrdatei hebt vite (6.4.6), react-router
(7.18.8) und cross-spawn (7.1.2) an; damit keine kritische oder hohe Meldung
mehr. Offen sind 4 mittlere: `i18next` (< 26.3.4, Behebung nur über einen
Hauptversionssprung) sowie `minimatch` → `glob` → `workbox-build` (Bauwerkzeug,
verarbeitet nur eigene Dateinamen). `npm audit fix` wurde verworfen: es stuft
`workbox-build` zurück und holt eine hohe Meldung (`serialize-javascript`) herein.

**Ältere App-Fassung im Abgleich (Schema 49):** Sie verwirft ein Training mit
leerem Satzgewicht oder über 100 Wiederholungen beim nächsten Laden in die
Quarantäne; die Serverzeile bleibt. Ab Schema 50 holt ein Gerät nach dem
Versionssprung die Zeitreihen einmal vollständig nach. Nicht behebbar für
Geräte, die auf der alten Fassung bleiben.

### 17 CI/CD Security Gate — ✓
`.github/workflows/security-gate.yml`, von billig nach teuer geordnet:
Typprüfung → Sprachdateien → Zugriffsregeln → `npm audit` → Bau →
Geheimnis-Scan → Tests. Bricht ab, statt zu warnen.
**Ehrlich dazu:** Es gibt **kein automatisches Deployment**. Das Paket geht
von Hand zu Netlify. Dieses Tor entscheidet also nicht *über* die
Auslieferung, es sagt, ob das Paket eines sein darf. Wer ohne grünen Lauf
hochlädt, umgeht kein System, sondern eine Zusage.
**offen:** Branch Protection ist nicht eingerichtet.

### 18 Browser-Konsole / DevTools — ✓
Es gibt nichts zu finden: keine Geheimnisse im JavaScript, keine sensiblen
Daten im ausgelieferten HTML (die Seite ist leer und wird erst im Browser
gefüllt), keine versteckten Adminfunktionen. Der lokale Speicher enthält die
eigenen Daten des Nutzers — auf seinem Gerät, für ihn. Das Backend weist
manipulierte Anfragen ab, weil die RLS nicht fragt, was der Client behauptet,
sondern wer die Sitzung führt.

### 19 PWA / Offline-Sicherheit — ✓ (nach dieser Arbeit)
Der Service Worker legt **nur das Programm** im Cache ab (`js`, `css`, `html`,
Bilder, Schriften) — keine Antworten des Dienstes, also keine
personenbezogenen Daten. Die eigenen Daten liegen in `localStorage` und, als
Zweitschrift gegen Browser-Räumung, in IndexedDB.
Bis heute behielt das Abmelden beides. Das ist auf einem persönlichen Gerät
richtig (§32) und auf einem geteilten falsch. Jetzt gibt es **beide Wege**,
mit Rückfrage vor dem endgültigen. Offline umgeht nichts: ohne Verbindung
gibt es keinen Serverzugriff, den man umgehen könnte.

### 20 Falls die App selbst KI verwendet — ✓ (Stand 11.10.2026)
Bis Etappe 7c stand hier «nicht zutreffend». Das stimmt nicht mehr: Die
Edge Function `phrase` ruft ein Sprachmodell (Anthropic, Claude) auf. Das
Modell **formuliert** nur Fakten um; Ergebnisse, Urteile und Zahlen kommen
weiter aus der Fachlogik. Die Vorkehrungen:

- **Eingang:** Nur bereinigte Fakten gehen hinaus.
  - `sanitizeFacts` in `_shared/phrase.ts` lässt nur Schlüssel, Zahlen und
    Zeichenketten fester Form durch.
  - Kein Name, kein Freitext, keine Kontokennung. Die IP-Adresse sieht der
    Anbieter nicht, weil der Aufruf vom Server kommt.
- **Ausgang:** Der Zahlenwächter (`domain/answerGuard.ts`) prüft jede Zahl
  im Text. Besteht der Text nicht, gilt die feste Vorlage.
- **Keine Werkzeuge und keine Handlungsvollmacht:** Das Modell bekommt einen
  einzigen Aufruf ohne Werkzeuge, mit höchstens 300 Tokens Ausgabe.
- **Einwilligung** (Migration `20261011120000_ai_consents.sql`):
  - Der Server prüft eine gültige Einwilligung für die aktuelle Fassung,
    bevor er etwas sendet.
  - Widerruf ist jederzeit möglich. Nachweis nach Art. 7 Abs. 1 DSGVO.
  - Siehe `docs/ki-einwilligung.md`.
- **Nur eigene Daten:** Trainerentwürfe über Athleten (`draft`) und der
  Trainermodus sind gesperrt, bis der Nachtrag zum AV-Vertrag angekündigt
  und angenommen ist.
- **Kennzeichnung:** Text des Modells trägt «Von einem Sprachmodell
  formuliert» (Art. 50 KI-Verordnung).
- **Geheimnis:** `ANTHROPIC_API_KEY` liegt nur in der Umgebung der Edge
  Function.

### 21 Vibe-Coding-Regeln — ✓
Als Arbeitsregeln in `CLAUDE.md` und in dieser Datei verankert. Der
inhaltlich wichtigste Fall aus diesem Durchgang: Die Regeln wurden **enger**
gemacht, obwohl der lockere Zustand funktionierte — der Preis dafür ist
null, weil die App an dieser Stelle ohnehin nichts schreibt.

### 22 Security Testing — ✓ statisch, **einsatzbereit** am lebenden System
Automatisiert und im Tor: Regelprüfung, Geheimnis-Scan, Abhängigkeiten,
XSS-Flächen, Header, Löschen auf geteilten Geräten, Anmeldebremse,
Kontolöschung (28 Fälle in `tests/security.spec.ts`).

`tests/authz-live.spec.ts` enthält jetzt die negativen Autorisierungstests
gegen echte Konten: A gegen B, gezielter Abruf über eine bekannte Kennung
(IDOR), der vollständige Rechteausweitungspfad aus B-01, Lesen *und*
Schreiben fremder Messwerte, fremder Bestand, und alles ohne Anmeldung.

Sie laufen nur mit Zugangsdaten und **überspringen sich sonst mit sichtbarer
Begründung**, statt grün zu melden. Ein Autorisierungstest, der ohne
Datenbank «bestanden» sagt, ist schlimmer als keiner: er beweist nichts und
behauptet das Gegenteil. Was noch fehlt, ist nicht der Test, sondern die
Instanz, gegen die er laufen darf — siehe Restrisiko 1.

### 23 Release Gate
Nach heutigem Stand:

| Ausschlusskriterium | Stand |
|---|---|
| Kritische Lücken | keine bekannt (B-01/B-02 geschlossen) |
| Fremde Nutzerdaten erreichbar | nein |
| Authentication umgehbar | nein |
| Authorization umgehbar | nein, statisch geprüft |
| Adminfunktionen ungeschützt | es gibt keine |
| Secrets im Repository/Frontend | nein, automatisch geprüft |
| Kritische Dependencies | 0 Schwachstellen |
| Datenbank ungeschützt | nein, RLS auf allen Tabellen |
| Sicherheitstests rot | nein, 22/22 grün |

**Trotzdem kein Freigabe-Häkchen.** Die drei Punkte unter *Restrisiken* sind
vor dem öffentlichen Start abzuarbeiten — sie sind keine Nachbesserung.

---

## Restrisiken

Nach Dringlichkeit, nicht nach Aufwand.

1. **Die Autorisierung ist gelesen, nicht erprobt.** Der Test dafür ist jetzt
   geschrieben (`tests/authz-live.spec.ts`) und deckt alle sechs Fragen ab,
   die zählen. Was fehlt, ist die **Instanz**, gegen die er laufen darf — und
   das ist Punkt 2. Bis dahin bleibt der Nachweis offen, und der Test sagt
   das bei jedem Lauf, statt es zu verschweigen.

2. **Ein einziges Supabase-Projekt.** Produktion und Entwicklung teilen sich
   die Datenbank. Jede Migration wird am Wirkbestand ausprobiert, und ein
   Fehler dort ist ein Fehler an echten Daten. Das blockiert Punkt 1 und ist
   damit der teuerste offene Punkt: **eine zweite Instanz löst zwei
   Probleme.**

3. **Die Kontolöschung ist gebaut, aber nicht ausgerollt.** Migration und
   Edge Function liegen im Zweig; bis beide eingespielt sind, gibt es
   weiterhin keinen Selbstbedienungsweg — und die vor B-05 verwaisten
   Datensätze liegen weiter da.

Dazu, kleiner: keine Alarme auf dem Protokoll (14); MFA für Betreiberkonten,
sobald es sie gibt (4); Ratenbegrenzung des Dienstes nicht selbst
konfiguriert (8); Wiederherstellung nie geprobt (6); Branch Protection nicht
eingerichtet (17).

---

## Was der Betreiber einrichten muss

Diese Punkte lassen sich nicht im Code erledigen. Sie stehen hier, damit sie
nicht als erledigt gelten, nur weil der Code sie vorbereitet.

| Was | Wo | Warum |
|---|---|---|
| ~~Migrationen einspielen~~ | erledigt am 17.09.2026 | alle 18 Migrationen sind im Projekt `bsbionvnsvqghaqijmpl`; B-01 ist auch live geschlossen |
| Edge Function ausrollen | `supabase functions deploy delete-account` | sonst gibt es keine Kontolöschung |
| **Projekt wach halten** | Supabase-Stufe oder wöchentlicher Zugriff | die kostenlose Stufe pausiert nach rund einer Woche ohne Zugriff — dann schlägt jede Anmeldung mit «Keine Verbindung» fehl |
| Leaked Password Protection | Auth → Passwords | Supabase prüft gegen HaveIBeenPwned; steht derzeit auf aus |
| Supabase Site URL + Redirect URLs auf `kydon.app` | Auth → URL Configuration | sonst läuft das Zurücksetzen des Passworts ins Leere |
| `APP_ORIGIN` nur für zusätzliche Herkünfte | Function-Umgebung | `kydon.app` ist fest hinterlegt; eine Wildcard gibt es nicht |
| **Bestätigungspflicht per E-Mail** | Auth → Sign-up | die eigentliche Massnahme gegen Account Enumeration (B-06) |
| Ratenbegrenzung | Auth → Rate limits | die einzige, die gegen ein Skript wirkt |
| `purge_expired()` verplanen | pg_cron, täglich | Aufbewahrungsfristen wirken sonst nicht |
| SVG-Bestand durchsehen | Bucket `branding` | die neue Grenze wirkt nur beim Hochladen |
| Wiederherstellung proben | einmalig | eine ungeprobte Sicherung ist eine Vermutung |
| Branch Protection | GitHub | damit das Sicherheitstor nicht umgehbar ist |

## Betriebsbefunde vom 17.09.2026

Beim Nachgehen einer gescheiterten Anmeldung aufgefallen — beides Betrieb, nicht Code:

**B-07 (hoch, behoben). Das Supabase-Projekt war pausiert.** Status `INACTIVE`.
Die kostenlose Stufe pausiert ein Projekt nach etwa einer Woche ohne Zugriff.
Für die App ist das nicht von einem Ausfall zu unterscheiden: sie meldet
«Keine Verbindung», und jede Registrierung und Anmeldung schlägt fehl. Der
lokale Betrieb lief weiter — genau so, wie §32 es vorsieht. Reaktiviert.

**B-08 (hoch, behoben). Fünf Migrationen waren nie eingespielt.** Das Projekt
stand auf dem Stand vom 29.08.2026. Es fehlten `drop_placeholder_norms`,
`baseline_core`, `harden_coach_links`, `audit_retention` und
`account_deletion` — also die Tabelle `athlete_documents`, in der die
Synchronisierung den Bestand ablegt, die Schliessung der kritischen Lücke
B-01, das Sicherheitsprotokoll und der Löschweg. Ein angemeldeter Nutzer
hätte seine Daten nicht ablegen können, und die Rechteausweitung stand im
Code repariert und im Betrieb offen. Alle fünf sind eingespielt; die
Kontozeile des bestehenden Nutzers ist nachgetragen, weil der Trigger nur
bei der Registrierung greift.

**B-09 (gering, behoben). Triggerfunktionen standen als RPC-Endpunkt.**
`touch_updated_at`, `handle_new_user`, `link_creator_as_coach`,
`set_updated_at` und die drei Protokollfunktionen waren über
`/rest/v1/rpc/...` aufrufbar, teils für `anon`. Aufrufbar heisst hier nicht
ausnutzbar — ohne Triggerkontext brechen sie ab —, aber eine Funktion, die
niemand aufrufen soll, gehört auch nicht angeboten. `execute` entzogen.

**Was hier NICHT geprüft werden konnte.** Der Netzwerkproxy der
Entwicklungsumgebung lässt keine Verbindung zu `*.supabase.co` zu. Der
Durchlauf Registrieren → Ablegen → Abmelden → Anmelden ist deshalb NUR
serverseitig belegt (Schema, Regeln, Trigger), nicht als echter Durchlauf
über die App. Er gehört einmal von Hand gemacht.

## Zeitreihen-Tabelle vom 21.09.2026

Mit Tagebuch, Trainingslog, Decision-Log und Ernährung ist eine zweite
Datentabelle dazugekommen: `athlete_series`, eine Zeile je Eintrag, Nutzlast
`jsonb`. Was dafür gilt:

- **Zugriff nur für den Eigentümer.** Vier Regeln (select, insert, update,
  delete), alle auf `(select auth.uid()) = owner_id`. Kein Trainerzugriff —
  Trainer sehen Zeitreihen ihrer Athleten heute nicht; kommt das, ist es
  eine eigene Regel mit eigenem Prüffall, nicht eine Erweiterung dieser.
- **Der Server prüft Form, nicht Inhalt.** Nutzlast muss ein Objekt sein und
  höchstens 256 kB wiegen; Kennungen höchstens 80 Zeichen; `kind` aus vier
  Werten. Alles Weitere prüft der Client gegen Zod (Schema v23). Damit kann
  ein Angreifer mit gültigem Token seine eigenen Zeilen mit Unsinn füllen —
  und nur seine.
- **Löschen ist ein Grabstein** (`deleted_at`), 90 Tage, dann räumt
  `purge_expired()`. Für die DSGVO-Löschung zählt die Kontolöschung:
  `delete_account_data` löscht die Zeilen hart, ohne Grabstein.
- **Kein neuer RPC-Endpunkt.** Beide Funktionen bleiben `security definer`
  ohne `execute` für `anon` und `authenticated`.
- `scripts/auditPolicies.mjs` kennt die Tabelle und meldet keine Befunde.

## Bezahlweg vom 21.09.2026

- **Nur der Webhook schreibt Freischaltungen.** `stripe-webhook` läuft ohne
  JWT-Prüfung (Stripe hat keins) und akzeptiert nur Aufrufe mit gültiger
  Signatur: HMAC-SHA256 über `t.body` mit dem Webhook-Geheimnis, Vergleich
  in konstanter Zeit, Zeitstempel höchstens fünf Minuten alt (Replay).
  Ohne Signatur: 400, kein Eintrag. Der Prüffall dazu steht in
  `tests/billing.spec.ts`.
- **Wer kauft, kommt aus dem Token.** `create-checkout` nimmt `user_id`
  nie aus dem Körper; die Preis-Kennung kommt aus der Umgebung. Rücksprung-
  adressen nur aus der Herkunftsliste, nie aus dem Aufruf.
- **Das Gerät kann sich nicht selbst freischalten.** Der lokale Stand
  (`kydon.billing.v1`) ist eine Kopie für die Anzeige; serverseitige
  Schranken (Reports, Branding) fragen die Tabelle über `has_coach_plan`.
  Wer den Speicher fälscht, sieht Knöpfe — und bekommt vom Server 403.
- **Kartendaten** sieht KYDON nie; die Kasse ist eine Seite von Stripe.
- **Secrets** (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) liegen nur als
  Edge-Function-Secrets, nie im Frontend oder im Repo.

## Rechtsprüfung Art. 9 und MDR (21.09.2026)

Die Entscheidungsvorlage zu Gesundheitsdaten und Medizinprodukterecht steht
in `docs/rechtspruefung-art9-mdr.md`. Für dieses Dokument relevant: CK ist
ein Laborwert und damit ein Art.-9-Datum, das heute ohne ausdrückliche
Einwilligung erfasst werden konnte — die Eingabe ist seit 21.09.2026 ausgesetzt (`retired: 'art9'`), bestehende Werte bleiben lesbar und im Export; die Datenschutzerklärung ist entsprechend präzisiert;
ein Auftragsverarbeitungsvertrag für Trainerkonten ist seit 21.09.2026 in der App (`/auftragsverarbeitung`, Annahme mit Fassung und Datum in `accounts.dpa_accepted_at`/`dpa_version`, nur vom Kontoinhaber schreibbar) — Text anwaltlich zu prüfen; für S5
sind Ende-zu-Ende-Verschlüsselung mit nutzergehaltenem Schlüssel, getrennte
Tabellen mit Einwilligung und Freigabe je Kategorie und eine DSFA
vorgesehen.

## Gesundheitsschicht vom 22.09.2026

Mit S5 verarbeitet die App Daten der besonderen Kategorien nach Art. 9
DSGVO. Für dieses Dokument die drei Punkte, die zählen:

- **Sie stehen nie im Klartext auf dem Server.** `stripHealth` entfernt sie
  aus dem Athletendokument — an genau einer Stelle, durch die jeder
  Schreibvorgang läuft. Seit 22.09.2026 gibt es eine Zweitschrift, aber nur
  **Ende-zu-Ende verschlüsselt** (`health_entries`): AES-GCM-256, Schlüssel
  aus einer Phrase des Nutzers über PBKDF2-SHA256 mit 600.000 Runden. Der
  Schlüssel entsteht auf dem Gerät und geht nie zum Server; dort liegen nur
  ein Salz und eine Probe, beide ohne die Phrase nutzlos.
- **Die Tabelle trägt keine Semantik.** Kein `kind`, kein `day`, kein Wert —
  anders als `athlete_series`. Dass jemand überhaupt Zyklusdaten oder
  Körperfotos führt, ist selbst eine Information und bleibt im Chiffrat.
  Sichtbar sind Eigentümer, Athlet, eine undurchsichtige Kennung und ein
  Zeitstempel. Seit 22.09.2026 ist die Kennung wirklich undurchsichtig: Sie
  stand bis dahin als `lab:…`, `cycle:…` im Klartext in `entry_id` und
  verriet damit genau die Kategorie, die das Chiffrat schützen sollte. Jetzt
  steht dort der HMAC-SHA256 der lokalen Kennung unter einem zweiten
  Schlüssel aus derselben Phrase (ein PBKDF2-Durchlauf, 64 Byte, geteilt in
  Chiffrier- und Kennungsschlüssel); die lokale Kennung reist im Chiffrat
  mit. Die Zeilen im alten Format wurden gelöscht
  (`20260922140000_health_opaque_entry_ids.sql`, zu dem Zeitpunkt null
  Zeilen); die Geräte schreiben sie im neuen Format neu.
- **Kein Trainerzugriff auf `health_entries`**, auch nicht über
  `can_view_athlete` — diese Regel bleibt unverändert. Seit 22.09.2026 gibt
  es stattdessen eine zweite Ablage, `health_shares`, und darin je Athlet,
  Trainer und Kategorie eine **Abschrift**: verschlüsselt mit einem frisch
  gewürfelten Freigabeschlüssel, daneben dieser Schlüssel im Umschlag,
  RSA-OAEP-verschlossen für den öffentlichen Schlüssel des Trainers. Jedes
  Konto hat dafür ein Schlüsselpaar; der private Teil liegt eingewickelt in
  den Schlüssel aus der eigenen Phrase. Der Betreiber sieht zwei Chiffrate
  und kann keines öffnen. Der Trainer darf **lesen, nie schreiben**, und nur
  solange die Verknüpfung aktiv ist — zwei Bedingungen, die gleichzeitig ja
  sagen müssen: die Zugriffsregel und der Umschlag.
  Drei Eigenschaften, die bewusst so sind: Eine Freigabe ist eine **Abschrift
  mit Datum**, kein Dauerfenster (der Athlet frischt von Hand auf, und der
  Bildschirm zeigt, wo sich seitdem etwas geändert hat). Der **Entzug
  löscht** die Zeile — was der Trainer vorher gelesen hat, holt niemand
  zurück, und der Bildschirm verspricht es auch nicht. Ein einzeln gelöschter
  Eintrag geht auch aus der Abschrift. Und **je Kategorie
  getrennt**: ein Umschlag für Laborwerte öffnet keine Zyklusdaten.
  `delete_account_data` nimmt Freigaben in beide Richtungen mit;
  `purge_expired` entfernt Freigaben ohne aktive Verknüpfung.
- **Einwilligung je Kategorie, Widerruf löscht.** Sechs Kategorien, jede
  mit Zeitpunkt und Textfassung. Der Widerruf entfernt die Einträge der
  Kategorie sofort aus dem Bestand; der Vermerk bleibt als Nachweis. Er gilt
  für die Zusagen, die das Gerät kannte, nicht für einen Zeitraum: eine falsch
  gehende Uhr lässt nichts Widerrufenes aufleben. Ist unklar, ob eine Zusage
  gilt, wird nichts gesendet oder freigegeben, bis der Mensch antwortet
  (`docs/architecture.md` §5).
- **Vergleichsfotos (seit 22.09.2026).** Die sechste Kategorie und die
  empfindlichste: eigene Einwilligung, längste Kante 900 px, höchstens
  160.000 Zeichen Data-URL — kleiner als beim Belegbild, damit das Chiffrat
  unter der Zeilengrenze von 256 KB bleibt. Die App vermisst nichts und
  vergleicht nichts; sie legt zwei Bilder derselben Pose nebeneinander. Kein
  Gesicht nötig, keine Gesichtserkennung, keine biometrischen Merkmale.
- **Ab achtzehn.** Ohne Geburtsdatum im Profil bleibt der Bereich zu.

Restrisiken, offen benannt:

- Ein Gerät, das mehrere Menschen benutzen, und ein Browser ohne
  Geräteverschlüsselung schützen diese Daten nicht. Der abgeleitete
  Schlüssel liegt als `extractable: false` in IndexedDB — nicht auslesbar,
  aber vom entsperrten Gerät aus benutzbar. Dagegen hilft nur die
  Gerätesperre; der Hinweis gehört in die Betreiberliste.
- Wer Phrase **und** Gerät verliert, verliert die Zweitschrift. Solange das
  Gerät die Daten trägt, ist nichts verloren: «Neue Phrase» verschlüsselt
  alles neu. Der Bildschirm sagt den Preis vor der ersten Eingabe und
  drängt auf einen Export (§32).
- Der Betreiber kann die Daten nicht lesen — er kann sie aber löschen. Das
  ist bei jedem Speicherdienst so und der Grund, warum der Export beim
  Nutzer bleibt.

## Was man selbst laufen lassen kann

```bash
npm run security          # Typprüfung + Regeln + Geheimnisse + Abhängigkeiten
npm run audit:policies    # nur die Zugriffsregeln
npm run audit:secrets     # nur die Suche nach Zugangsdaten
npx playwright test tests/security.spec.ts

# Nur mit Testinstanz — sonst übersprungen, nie stillschweigend grün:
E2E_SUPABASE_URL=... E2E_SUPABASE_KEY=... \
E2E_USER_A=... E2E_PASS_A=... E2E_USER_B=... E2E_PASS_B=... \
npx playwright test tests/authz-live.spec.ts --project=desktop
```

Der Regel-Prüfer hat einen Selbsttest: nimmt man die Migration vom 07.09.
heraus, meldet er B-01 und B-03 wieder. Eine Prüfung, von der niemand weiss,
ob sie etwas findet, ist keine.

## Wenn eine neue Zugriffsregel dazukommt

1. Schreibt sie? Dann braucht sie `WITH CHECK`. Ohne Ausnahme — bei `UPDATE`
   nimmt PostgreSQL sonst den `USING`-Ausdruck, und der meint die alte Zeile.
2. Hängt die Entscheidung vom **Übergang** ab (alter *und* neuer Zustand)?
   Dann kann eine Policy es nicht, und es braucht einen Trigger.
3. `SECURITY DEFINER` immer mit `set search_path` und ohne `EXECUTE` für
   `anon`/`public` — sonst ist der Helfer ein Endpunkt ohne Anmeldung.
4. `node scripts/auditPolicies.mjs` laufen lassen. Meldet er nichts, heisst
   das: kein *bekanntes* Muster verletzt. Es heisst nicht, dass die Regel
   richtig ist.

## Nutzungsstatistik vom 23.09.2026

Eine eigene Ereignistabelle statt eines Drittanbieters — kein weiterer
Empfänger personenbezogener Daten, kein weiterer AV-Vertrag.

- **Nur mit Einwilligung** (§ 25 TDDDG, Art. 6 Abs. 1 lit. a DSGVO). Ohne Ja
  legt der Browser keine Sitzungskennung an und schickt nichts ab — geprüft,
  indem die Prüffälle `sendBeacon` abfangen und mitzählen. «Ja» und «Nein»
  sind gleich gross; der Widerruf im Profil löscht die Kennung sofort.
- **Kein Client liest oder schreibt `analytics_events`.** RLS an, keine
  Regel, und das Standard-Tabellenrecht von `anon`/`authenticated` entzogen.
  Geschrieben wird nur über die Edge Function `track` mit dem
  Dienstschlüssel.
- **`track` läuft ohne `verify_jwt`**, begründet: `sendBeacon` kann keinen
  `Authorization`-Kopf setzen. Die Funktion prüft selbst Herkunft (Liste,
  keine Wildcard), Grösse (8 KB) und Form. Die Kontokennung kommt nur aus
  einem geprüften Token im Körper; eine `user_id` im Körper wird nicht
  gelesen. Restrisiko, offen benannt: Jeder kann anonyme Ereignisse
  einliefern und damit die Statistik verfälschen, nicht aber fremde Konten
  betreffen oder etwas lesen. Eine Drosselung je Herkunft fehlt noch.
- **Nichts aus der Gesundheitsschicht**, doppelt: Der Client schickt auf
  `/gesundheit`, `/peakweek`, `/freigaben` nichts, und der Server verwirft
  jedes Ereignis, das einen dieser Pfade irgendwo trägt.
- **Keine Inhalte.** Schlüssel wie `email`, `weight`, `note`, `value` werden
  serverseitig entfernt, in jeder Schreibweise. Keine Spalte für IP oder
  User-Agent.
- **Auswertung nur für `info@kydon.app` mit bestätigter Adresse** —
  geprüft in jeder Datenbankfunktion (`analytics_guard`, sonst 42501/403),
  gelesen aus `auth.users` statt aus dem Token. Die Route `/admin/analytics`
  prüft zusätzlich, aber nur als Bequemlichkeit.
- **90 Tage** über `purge_expired()`; die Kontolöschung nimmt alle
  Ereignisse des Kontos und seiner Sitzungen mit.
