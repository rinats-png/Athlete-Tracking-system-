# Übergabe der Koordination, 24.12.2026 (ca. 06:15 UTC)

Berlin = UTC+1. Kontingent-Reset 29.12. 12:00 UTC.

## Lesen (nur das, in dieser Reihenfolge)
1. Diese Datei.
2. `docs/masterauftraege/16-ENTSCHEIDUNGEN-2412.md`, `15-KONTINGENT-2412.md`.
3. `docs/sprint/berichte/2026-12-24_0700.md`, `docs/sprint/BERICHT-ANLEITUNG.md`.
4. Bei Bedarf: `12-BETREIBER-UND-NACHTSPRINT-2312-1900.md`, `13-DESIGN-UX-2312.md`, `14-DESIGNREFERENZ-2312.md`,
   `02-SPRINTAUFTRAG.md`, `docs/offen.md`, `CLAUDE.md`. Frühere Entscheidungen gelten und werden nicht erneut vorgelegt.

## Freigabegrenzen
Kein Merge in `main`, kein Deployment, kein Force-Push, keine Historienumschreibung, keine Produktionszugriffe, keine
echten Konten oder Zahlungen, keine produktive Migration, keine externen Nachrichten oder Kontaktaufnahme, keine
Änderung der Sichtbarkeit oder an der Website-Entwicklung, `rinats-png/KYDON` bleibt unberührt, keine neuen
Bibliotheken oder Werkzeuge ohne Freigabe, keine kostenpflichtige Nutzung. Repository ist öffentlich: keine
Geheimnisse, Personenangaben, E-Mail-Adressen, Modellnamen, Verbrauchszahlen oder Referenzarchive.
Nichts «abgenommen» ohne Nachweis; keine Abnahme durch den Erbauer; keine Abnahme bei bekanntem stillem Verlust.
Konnektoren für Datenbank, Hosting, Zahlung nicht verwenden.

## Integrationsstand
`cloud/integration` = `cloud/kandidat-2212` (Kopf: Bericht-/Übergabe-Commit nach `e4392c29`).
Einbau: eigener Worktree, `git push -q origin HEAD:refs/heads/cloud/integration HEAD:refs/heads/cloud/kandidat-2212`.
Vor Einbau `npm run lint`, betroffene Fälle, `checkLocale`; Migrationen: `npm run security`.
Commits: `git -c user.name=Claude -c user.email=noreply@anthropic.com`, Trailer
`Co-Authored-By: Claude Code <noreply@anthropic.com>`, keine Modellnamen. Builds `scripts/cloud/bau.sh`, nie
`scripts/pruefbau.sh`, kein `playwright install`. Lokaler Supabase-Stapel: Zeitplan-Aufgaben mit Produktionsadresse
abschalten, Netz nach aussen sperren.
Volllauf im Browser: GitHub Actions «Security Gate»; ein neuer Push ersetzt nur den wartenden Lauf. Letzter beendeter
Lauf (`7e357ac1`) rot (u. a. `feedbackUi:33`, `r12Belastung:518`), nicht untersucht.

## Laufende Sitzungen (weiterarbeiten lassen)
| Sitzung | Auftrag | Stand |
|---|---|---|
| `session_01CYuuHiafpjfyi4PvzPQVe8` | P0-A5, **einziger Schreiber des Abgleichkerns**, `cloud/p0-a5-koerperwerte` | 6b205898 (Schema 56). Offen: MT-1, MT-2, KE, Startpaket (ca. 1522 KB, Grenze 1500; nicht anheben), `r11Performance`-Prüffall, `loading:231`; meldete 2 echte Browserfehler in Arbeit |
| `session_01CYuuHhBFNpt49T2N3ryvJx` | Fremdprüfung 5, nur prüfen | `p0-kontowechsel ccabc333` (TW-f/g/h) und sync-zufall Saat 23 (Verlust oder nicht) in Arbeit; danach Nachprüfung MT-1/MT-2/KE |
| `session_01CYuuHiBTZfzsvVyZ5jA2sz` | Design-Leitung, `cloud/design-stand` | Nachprüfung der 8 Prioritätsansichten, Behebung `design-behebung-3` (M1–M3). Übrige Ansichten P2 gestoppt. 14 von 106 umgebaut, 0 integriert. Noch nicht von Entscheidung 5 und 6 informiert |
Beendet oder ruhend (nicht wecken ohne Grund): Fremdprüfung 4, P0-A4 und alle älteren.
Alle drei melden an die alte Koordination: nach bestätigter Übernahme die neue Adresse mitteilen.

## Offene Pakete und Abhängigkeiten
1. **Kern:** `p0-a5` enthält `p0-a2-integration-2` (Integration, Kern, Kasse `97fee6d5`, KL-1 `4fb61e28`). Migration B
   **vor** der App einspielen (Reihenfolge; nichts ist eingespielt).
2. **`p0-kontowechsel`** (Schema 57, Migration ab 53; beim Zusammenführen `from` in `schema.ts` auf 56): Konflikte mit
   dem Kern in ca. 8 Dateien, danach erneut prüfen. Startpaket dort 1494 KB.
3. **`b-speichervoll` 311457a9 + `umbau-speicherrand`** (inzwischen neuerer Stand 0f092181, 05:34): Ja mit Rest SV-a; in
   den Kern einbauen (Falle: `commitStore` liefert bei fremdem Bestand auch «false»; «voll» und «abgewiesen» trennen),
   dann erneut prüfen. Fall `tests/fremdpruefung-speichervoll.spec.ts`.
4. **`srv-1-app` 0b8a2421:** Ja, nicht integriert; Konflikte mit Kontowechsel (Lösung in Übergabe P0-C); bei
   `b-freigaben-seiten` «if (!now && !complete) continue»; `alte-app.real.ts` A3 anpassen.
5. **KL-1 `ce5b3a10`** ungeprüft (Stripe-Testmodus nie). GR-1 ungeprüft. QUE-1-Bilanz offen. PLN-2 wartet auf Fachperson.
6. **Design in die Integration:** erst nach bestandener Nachprüfung; `b-bedienung`, `b-profil`, `abnahme-marken` nicht
   als Ganzes übernehmen (ca. 575 fremde Commits, ungeprüft). `abnahme-ladezeit`: 4 Fälle erwarten die alte Überschrift.
7. **P1 zuzuteilen:** M7 (`nextTests` macht aus Profilreihenfolge/Perzentil über Gruppen einen Schwerpunkt), M5
   («Grösste Veränderung» zeigt die neueste). Mit Entscheidung 5 zusammen denken.

## Neu aus den Entscheidungen, noch an niemanden vergeben
- **Sofortkorrektur** (Zweig von `main`, ohne Auslieferung): Einwilligung im Team wird durch Gesundheitsabgleich
  überschrieben (nachgestellt, «TW-a»); Kommazahlen («7,5» wird 75; 21,5 °C wird 215 und lässt den Testtag verschwinden).
  Eigene Sitzung oder Agent, danach unabhängige Prüfung.
- **Serverschutz gegen alte Clients** (Entscheidung 3): Migration nur als Entwurf, an lokaler Datenbank prüfen; Stand
  `docs/sync/` und Migration B / TRF-1 beachten; RLS in derselben Migration.
- **Vorgemerkte Löschung** (Entscheidung 4): an drei Bedingungen nachprüfen (Fälle), Ergebnis dokumentieren.
- **Stärken/Schwerpunkte** (Entscheidung 5): Design-Leitung oder P1.
- **Referenzteile** (Entscheidung 6): an Design-Leitung; einmal zentral laden, je Worker nur seine Bilder; die acht
  Vergleiche (001, 002, 007, 013, 056, 098, 102, 104) per `SendUserFile` spätestens mit dem 13:00-Bericht.
- **Architekturprüfung Abgleich** (Entscheidung 7): neue Sitzung, Opus, zeitlich begrenzt, nur lesend; Vorprüfung
  vom 23.12. (`session_01CYuuHgkLgjMaXpUKrUTnui`, `docs/sync/`) als Ausgang nutzen.

## Modellrouting und Sparen
Sonnet Koordination/Entwicklung, Opus Kern, Architektur, Abnahme, Haiku Inventur/Logs/Doku. Meldungen nur als
Endergebnis, höchstens 80–100 Wörter. Kurze Aufträge mit Dateiverweisen. Läufe per Skript/Actions. Nach fünf
Verdichtungen Übergabe. Fortschrittswache bleibt pausiert. ast-grep brauchbar, RTK verworfen (`cloud/werkzeuge`, TOOL-1).

## Automatisierungen
- Bericht: `trig_01UNB5gjmy4aJL4AP1THV8F8` (06/12/18:52 Europe/Berlin), an die alte Sitzung gebunden. **Neue
  Koordination legt ihre eigene Aufgabe an; die alte wird danach abgeschaltet.**
- Monatlicher Wissenschaftslauf `trig_011Dr3b5vJ6UF4MvnsDz4xk2`: unverändert.
- Fortschrittswache `trig_0189nQxqLaxoRyNuxJN1QPW5`: pausiert.
- Design-Leitung hat eine eigene Erinnerung (06:52 UTC).
Berichte: deutsch, kurz; in Dateien ohne Modellnamen und Verbrauchszahlen, im Chat mit beidem; PushNotification.
Verbrauch je Sitzung über `get_session` (`usage.cost_usd`, rechnerisch); Wochenprozent nicht auslesbar.

## Übernahme (24.12., ca. 06:00 UTC)
Neue Koordination: `session_01CYuuHi9uoLNgZL5VZnQQVm`, Berichtsaufgabe `trig_01E1TdtSdFKSKz2qXypESNAp`.
Nachtrag: Fremdprüfung 5 zu `p0-kontowechsel ccabc333`: **Nein** (TW-j, TW-i; `83579e3d`). An P0-A5 zugeteilt,
samt Zusammenführen mit dem Kern (nach dessen offenen Punkten).

| Neu vergeben | Sitzung | Zweig |
|---|---|---|
| Sofortkorrektur (Einwilligung im Team, Kommazahlen) | `session_01CYuuHhnEZCeyXS653RrCcA` | `cloud/sofortkorrektur` |
| Architekturprüfung Abgleich, nur lesend | `session_01CYuuHfGFDbaJuv8DMgfJcQ` | `cloud/architekturpruefung-abgleich` |

An Design-Leitung: Entscheidungen 5 und 6, acht Vergleiche bis 12:30 Europe/Berlin.
Noch nicht vergeben: Serverschutz gegen alte Clients (nach der Architekturprüfung), Nachprüfung der vorgemerkten
Löschung (mit der nächsten unabhängigen Prüfung), unabhängige Prüfung der Sofortkorrektur.

## Nach der Architekturprüfung (24.12., ca. 06:07 UTC)
Ergebnis (`cloud/architekturpruefung-abgleich` 9cbf8272): kein Neubau, keine Abnahme.
- P0-A5: zwei Kennungen je Körperwert, Startpaket, Sperrfrist, Aufruf `delete_person`, Zusammenführen. TW-i/TW-j warten.
- Neue Sitzung `session_01CYuuHhefPwStUwJP24gWPq`: Serverschutz Stufe A/B und SQL-Seite Migration B (Entwurf,
  `cloud/serverschutz-alte-apps`).
- Fremdprüfung 5: Nachprüfung `97e5a7a2`.
- **Offen beim Betreiber:** (1) Stufe A hält Dokumentänderungen alter Geräte bis zur Aktualisierung zurück – annehmen?
  (2) Feste Personenkennung vor der ersten Auslieferung oder Zwischenlösung mit Nachfrage? Empfehlung: ja; feste Kennung.
