# Redesign nach 63461 (Hell) und 63462 (Dunkel) — Wiederanlaufstand

Auftrag: `KYDON-Redesign.zip` aus dem Drive-Ordner des Auftraggebers
(`KYDON-Claude-Auftrag.md`, `Bereiche.md`, `GitHub-Auswahl.md`). Die beiden
Referenzbilder sind die verbindliche Sollvorgabe und liegen unverändert unter
`design/redesign/referenzen/` (Prüfsummen in `SHA256SUMS`).

**Nach einer Unterbrechung zuerst lesen:** dieser Abschnitt «Stand», dann
beide Referenzbilder erneut ansehen, dann die Aufgabenliste unten.

## Stand

- Zweig: `kydon-redesign` (lokal angelegt von `claude/sports-diagnostics-pwa-jnqy42` @ `d951eec`;
  als Sicherung nach `origin/kydon-redesign` gepusht, kein Merge, kein Deployment).
- Ausgangsbilder (vorher): `design/redesign/vorher/` — Heute, Satz, Pause, Wochenrückblick je Hell/Dunkel, 390 × 844.
  Aufnahme: `SHOTS=<ordner> npx playwright test -c playwright.mockups.config.ts mockups/redesign.spec.ts --project=phone`
  (im selben Befehl `.env.example` und `VITE_TRAINING_PLAN=preview` setzen).
- Arbeitslisten der Abnahme: `design/redesign/pruefung/routen.csv` (94 Routen) und `zusatz.csv` (25 Prüfgruppen);
  Vollständigkeit: `python3 design/redesign/abdeckung.py design/redesign/pruefung --streng`.
- Index: `node design/redesign/kydon-index.mjs --out <ordner>` — Stand 19.12.: 94 Routen, 43 Feature-Ordner,
  259 TSX, 569 Module, 3006 Importkanten (deckt sich mit der Bestandsaufnahme des Pakets).

## Aufgaben

| # | Schritt | Stand |
|---|---|---|
| R0 | Bestand, Werkzeuge, Ausgangsbilder, dieser Wiederanlaufstand | erledigt |
| R1 | Designsystem: beide Paletten an der Quelle (`src/styles/theme.css`), Schrift, Radien 8/12/16/24/32, Glas, Formen (`src/components/kydon/`) | offen |
| R2 | Hülle und gemeinsame Bausteine: AppShell, Kopf, Navigation mit 5 Positionen, ActionOrb, ScreenHeader, Panel, PhotoCard, Button, Row, Sheet | offen |
| R3 | Sechs Referenzansichten: Heute, Training (Satz, Pause), Coach (`/woche`) — Hell und Dunkel, Bildvergleich | offen |
| R4 | Übertragung auf alle 43 Bereiche, Landingpage, Druck | offen |
| R5 | Abnahme: alle Routen beide Modi, Tests, Tabellen, Bericht | offen |

## Entscheidungen

- **Logo:** Die bestehende autorisierte Bildmarke (Puls im abgerundeten Quadrat, `landing/public/favicon.svg`)
  bleibt in beiden Modi; Wortmarke und Kontrast werden an die Vorlage angepasst (Auftrag §1). Kein zweites Logo.
- **Werkzeuge:** Graphify 0.9.131 (Wheel-Prüfsumme geprüft, eigene venv, nur `src`, `--code-only`,
  `GRAPHIFY_BACKEND=none`), ast-grep 0.39 (außerhalb des Projekts), Playwright, axe-core und pixelmatch
  (Entwicklungsabhängigkeiten). TokenEconomizer und Serena lassen sich nur beim Start einer neuen
  Claude-Hauptsitzung einhängen (`--plugin-dir` bzw. MCP-Server); der Auftrag schließt eine weitere
  Hauptsitzung aus — nicht eingesetzt. RTK nicht vorhanden.
