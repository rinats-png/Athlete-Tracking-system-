# CLOUD-START: Einstieg für eine Cloud-Sitzung

Zweck: Eine Sitzung ohne Zugriff auf den bisherigen lokalen Entwicklungsrechner kann hiermit die Arbeit am KYDON-Umbau
aufnehmen. Stand der Übergabe: 22.12.2026, Codestand `umbau/integration` (Basis `d785cd0a`, vorerst 104 Umbau-Commits).
Der Umbau ist **nicht abgeschlossen und nichts ist abgenommen**. Zahlen und Befunde: [MASTERSTATUS.md](MASTERSTATUS.md).

## 1. Zuerst lesen (in dieser Reihenfolge)

1. [CLAUDE.md](CLAUDE.md) (Produktregeln, harte Regeln, Übergabe-Zusatz) und [docs/offen.md](docs/offen.md)
2. [MASTERSTATUS.md](MASTERSTATUS.md): wo stehen wir, was ist offen
3. [ENTSCHEIDUNGEN.md](ENTSCHEIDUNGEN.md) und [docs/entscheidungen/ENTSCHEIDUNGEN-Nutzer.md](docs/entscheidungen/ENTSCHEIDUNGEN-Nutzer.md) (bindend)
4. [WIEDERANLAUF.md](WIEDERANLAUF.md) und [SPRINTPLAN.md](SPRINTPLAN.md): Arbeitsaufteilung, Warteschlange
5. [WISSENSCHAFT.md](WISSENSCHAFT.md) und [ABNAHMEMATRIX.md](ABNAHMEMATRIX.md)
6. Wortlaut der Aufträge: [docs/masterauftraege/](docs/masterauftraege/) (`MASTERORDER.md`, `AUFTRAG-WISSENSCHAFTSLAUF.md`, `01-UMSETZUNGSAUFTRAG.md`)
7. Was bewusst fehlt: [docs/AUSSCHLUSS.md](docs/AUSSCHLUSS.md)

## 2. Arbeitsumgebung herstellen

Node ab 22.18 (die Referenzbasis-Prüfung lädt `.ts` direkt). Von Zweig `cloud/uebergabe` aus arbeiten oder davon abzweigen
(nicht in `main`, nicht auf Zweige anderer Sitzungen pushen).

```bash
npm ci
npm run lint                         # tsc -b --noEmit
npm run check:refbase                # Referenzbasis gegen Schema, Dubletten, Einheiten
npm run build                        # check:refbase + tsc -b + vite build
node scripts/checkLocale.mjs <lang>  # Sprachdatei gegen Deutsch (8 Sprachen)
npm run security                     # Typen, RLS-Prüfung, Geheimnissuche, npm audit
npx playwright install chromium      # einmalig; Firefox/WebKit nur wenn die Umgebung sie erlaubt
```

Prüffälle (Playwright) immer **gegen einen eigenen Bau** mit Platzhalter-Backend, nie gegen Produktion:

```bash
VITE_SUPABASE_URL=<Platzhalter-URL> VITE_SUPABASE_PUBLISHABLE_KEY=<Platzhalter> VITE_TRAINING_PLAN=preview \
  npx vite build --outDir /tmp/kydon-dist
KYDON_DIST=/tmp/kydon-dist KYDON_PORT=4780 npx playwright test tests/<datei>.spec.ts --project=phone --workers=2 --trace off
```

- Die Tests fälschen die Netzantworten (Mock); die Platzhalter-URL darf **keine** produktive Adresse sein.
  Welche Adresse die Mock-Routen erwarten, steht in `playwright.config.ts` und den Hilfsfunktionen unter `tests/`.
- `scripts/pruefbau.sh` **nicht** verwenden, wenn es die produktive Adresse einsetzt (zuerst lesen).
- Trainingsplan-Schalter in allen drei Stufen prüfen: `VITE_TRAINING_PLAN` = `off`, `on`, `preview`.
- Höchstens 2 Playwright-Worker, 2 bis 3 gleichzeitige Build- oder Testläufe (CPU war der Engpass lokal).
- Volle Suite: rund 3400 Fälle, mehrere Stunden. Zuerst gezielte Dateien (`tests/umbau-*.spec.ts`, `tests/referenceBase.spec.ts`).
- Ohne Browser (nur Referenzbasis): `KYDON_NO_SERVER=1 npx playwright test tests/referenceBase.spec.ts --project=phone`

## 3. Umgebungsvariablen (nur Namen, keine Werte im Repository)

| Name | Zweck | Hinweis |
|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Backend-Adresse und öffentlicher Schlüssel beim Bau | Für Tests Platzhalter; nie produktiv |
| `VITE_TRAINING_PLAN` | `off` / `on` / `preview` | alle drei prüfen |
| `VITE_PLAN_ADVICE` | `preview` / `off` | nur für Prüfungen `preview`; in der Auslieferung `off` (`netlify.toml`) |
| `VITE_BILLING`, `VITE_RACE_WEATHER`, `VITE_CHECKIN_SHARE`, `VITE_AI_PHRASE`, `VITE_PLAN_ASSIGN` | Funktionsschalter | Standard aus; siehe `.env.example` |
| `KYDON_DIST`, `KYDON_PORT`, `KYDON_NO_SERVER` | Prüfbau-Verzeichnis, Port, Test ohne Server | Playwright-Konfiguration |
| `CHROMIUM_PATH`, `PLAYWRIGHT_BROWSERS_PATH`, `TZ`, `CI` | Browser und Zeitzone der Tests | einige Tests rechnen in UTC (bekannt) |
| `E2E_SUPABASE_URL`, `E2E_SUPABASE_KEY`, `E2E_USER_A`, `E2E_PASS_A`, `E2E_USER_B`, `E2E_PASS_B` | echte Zwei-Konto-Tests gegen einen **lokalen** Teststack | nur synthetische Konten; nie Produktion |
| `OPENALEX_API_KEY` | optional, kostenloser Schlüssel für den Recherchelauf | Wert nie ins Repository |
| `KYDON_FORSCHUNG`, `KYDON_FORSCHUNG_DATEN`, `KYDON_REPO`, `KYDON_PRIVAT`, `KYDON_NODE` | Pfade des Rechercheprogramms (`wissenschaft/lauf`) | siehe [WISSENSCHAFT.md](WISSENSCHAFT.md) |

Geheimnisse (Stripe-Schlüssel, Servicerollen-Schlüssel, Zugangsdaten) gehören nie ins Repository und werden für die
Übergabe nicht benötigt. Müsste eine Aufgabe sie brauchen: anhalten und den Nutzer fragen.

## 4. Blockierte oder eingeschränkte Schritte in der Cloud

| Schritt | Status | Grund / Ausweg |
|---|---|---|
| Realprüfung der Synchronisation mit lokalem Supabase-Stack | **blockiert**, falls kein Docker-Daemon verfügbar | Ohne diesen Nachweis keine Abnahme der Synchronisation (Entscheidung). Ausweg: Umgebung mit Container-Laufzeit, sonst Schritt als blockiert führen. Mock-Läufe getrennt kennzeichnen. |
| systemd-Timer für den Monatslauf | **nicht verfügbar** | Ersatz: Cloud-Zeitplan (Aufgabe, die `wissenschaft/lauf` startet). Erster regulärer Lauf bleibt 03.01.2027 02:00 Europe/Berlin. Neu einrichten erfordert Freigabe der Kosten durch den Nutzer. |
| Recherche (Europe PMC, NCBI E-utilities, Crossref, OpenAlex, PyPI) | **abhängig von Netzfreigabe** | Die Umgebung muss diese Hosts erlauben. Nicht geprüft. Ohne Zugang weiterarbeiten an allem anderen. |
| Zweitextraktion und Gegenprüfung durch eine stärkere Modellstufe | möglich, Kontingent unklar | Als KI-Prüfung kennzeichnen; keine menschliche Fachabnahme behaupten. |
| Firefox- und WebKit-Läufe, Lighthouse | unklar | je nach Cloud-Image; sonst ungeprüft führen. |
| Lokale Forschungsdaten (Cache, Datenbank, Extrakte, Zweitlesungen) | **fehlen absichtlich** | nicht übertragen (Lizenz, Größe); Verweise in [docs/AUSSCHLUSS.md](docs/AUSSCHLUSS.md). Erneut erzeugen oder nur Verweise nutzen. |
| Produktvorschauen (externer Ordner des Nutzers) | **nicht im Repository** | Zugriff nur über den Nutzer. |
| Rechteanfragen an Autoren, Behördenseiten mit Abrufverbot | **blockiert** | keine Kontaktaufnahme ohne Freigabe; Domain `bundeswehr.de` gesperrt (`wissenschaft/lauf/config/quellen.toml`). |
| Push in `main`, Deployment, Produktionsdatenbank | **untersagt** | Entscheidung des Nutzers. |
| Smartphone-Benachrichtigung | **offen** | aus Skripten keine Zustellung erprobt; nur über die Sitzung selbst. |

## 5. Erste Schritte in der Cloud-Sitzung

1. `git log --oneline -5` und `git status` prüfen; `npm run lint` und `npm run check:refbase` laufen lassen (Soll: grün).
2. Offene Pakete aus [MASTERSTATUS.md](MASTERSTATUS.md) Abschnitt 4 nach Priorität bearbeiten: P0 zuerst (Datenverlust im Abgleich, Alter am Messdatum, Protokollfehler).
3. Jede Änderung: kleiner Commit, Regressionsfall dazu, [ABNAHMEMATRIX.md](ABNAHMEMATRIX.md) nachführen.
4. Statusberichte (früher 07:00, 13:00, 19:00 Europe/Berlin) als Cloud-Zeitplan neu einrichten, sofern der Nutzer es will; Pflichtinhalt: [WIEDERANLAUF.md](WIEDERANLAUF.md).
5. Am Ende jeder Sitzung `MASTERSTATUS.md` fortschreiben und pushen (nur auf den eigenen Arbeitszweig).
