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
| R1 | Designsystem: beide Paletten an der Quelle (`src/styles/theme.css`), Schrift, Radien 8/12/16/24/32, Glas, Formen (`src/components/kydon/`) | erledigt (27c48ca) |
| R2 | Hülle und gemeinsame Bausteine: AppShell, Kopf, Navigation mit 5 Positionen, ActionOrb, ScreenHeader, Panel, PhotoCard, Button, Row, Sheet | erledigt |
| R3 | Sechs Referenzansichten: Heute, Training (Satz, Pause), Coach (`/woche`) — Hell und Dunkel, Bildvergleich | erledigt — `design/redesign/vergleich-hell.png`, `vergleich-dunkel.png`, Bilder in `nachher/` |
| R4 | Übertragung auf alle 43 Bereiche, Landingpage, Druck | erledigt — vier Gruppen (A Training, B Diagnostik, C Gesundheit/Trainer, D Konto/Landing) in eigenen Worktrees, zusammengeführt; Belege `pruefung/belege-a…d.csv`, Bilder `nachher/a…d/`; Nachzug Designsystem e0c53da |
| R5 | Abnahme: alle Routen beide Modi, Tests, Tabellen, Bericht | läuft — `mockups/redesign-alle.spec.ts`, Zusammenführung der Belege per Skript |

## Entscheidungen

- **Logo:** Die bestehende autorisierte Bildmarke (Puls im abgerundeten Quadrat, `landing/public/favicon.svg`)
  bleibt in beiden Modi; Wortmarke und Kontrast werden an die Vorlage angepasst (Auftrag §1). Kein zweites Logo.
- **Werkzeuge:** Graphify 0.9.131 (Wheel-Prüfsumme geprüft, eigene venv, nur `src`, `--code-only`,
  `GRAPHIFY_BACKEND=none`), ast-grep 0.39 (außerhalb des Projekts), Playwright, axe-core und pixelmatch
  (Entwicklungsabhängigkeiten). TokenEconomizer und Serena lassen sich nur beim Start einer neuen
  Claude-Hauptsitzung einhängen (`--plugin-dir` bzw. MCP-Server); der Auftrag schließt eine weitere
  Hauptsitzung aus — nicht eingesetzt. RTK nicht vorhanden.
- **Navigation (R2):** Dock mit fünf Positionen nach Vorlage — Athlet: Heute, Leistung, Plus, Fuel (Bestecksymbol),
  Profil; Trainer: Heute, Athleten, Plus, Team, Profil. Plus: Training starten, Timer, (Trainer: Testtag),
  Test durchführen, Ergebnis eintragen, Termin anlegen. Alles Weitere über Profil → Mehr (`/mehr` enthält jetzt
  auch Training/Plan, Gesundheit, Peak Week, Freigaben, für Trainer Athleten, Team, Testtag; Messbereiche für alle
  Rollen). Ab lg trägt die Kopfzeile weiter die volle Navigation. Seiten ohne Dock-Position (z. B. Diagnostik)
  markieren keine Position.
- **Kein backdrop-filter auf Karten:** er machte jede Karte zum Bezugsrahmen für `position: fixed` (das Satz-Vollbild
  lag dann in der Karte). Glaswirkung über halbtransparente Glasur; Weichzeichner nur am Dock und an der Kopfzeile.
- **Schrift:** `@fontsource-variable/inter` als neue Abhängigkeit (OFL, lokal, nur Latin/Latin-Ext gebündelt) —
  runde Systemschrift fehlt auf Android/Windows; ohne Inter wäre die Typografie der Vorlage nicht erreichbar.
- **Heute (R3):** Landschaft als gezeichneter Lichtverlauf mit Bergsilhouette (**Bildlücke:** kein freigegebenes
  Landschaftsfoto im Bestand; Rückfall laut Auftrag). Ring = Kerntest-Abdeckung (gemessen/gesamt), Zeilen =
  Datenlage, Wettkampf, aktive Minuten der Woche (nur erfasste Dauer); Wochenfläche aus Block-Terminen und Log
  (`src/domain/weekStrip.ts`, ohne Plan kein Nenner). «Bereit für heute?» der Vorlage entfällt (Produktdoktrin:
  keine Bereitschaftsaussage; Prüffall athleteToday) → «Dein Überblick für heute.»
- **Training (R3):** Satz-Ring = echter Satzfortschritt (erledigte/gesamt), kein Countdown im Wiederholungsmodus;
  Pause-Ring = verbleibende Pause. Hell Dreierzeile, dunkel breite Übungsfläche (nach `resolved`-Theme gerendert,
  damit Prüf-IDs eindeutig bleiben). Player folgen jetzt dem Modus (kein `scope-dark` mehr).
- **Coach (R3):** `/woche` mit Segmentleiste (Links zu `/woche`, `/ernaehrung`, `/plan`, `/hinweise`), Wochenbilanz
  (Belastung), belegter Fortschritt, Check-in-Ring, fälliger Test als Fotokarte. Keine Empfehlung erfunden.
- **Klassenname:** `.k-stage` der Startvorlage ist der Ring-Rahmen; die Vollbildfläche heißt `.k-scene`.
- **Ebenen (R4):** Die k-Klassen stehen in `@layer components`; Tailwind-Utilities (`fixed`, `rounded-*`)
  gewinnen an derselben Stelle. `.panel` bleibt außerhalb der Ebenen (Bestand).
- **Datenfarbe (R4):** Diagramme (Trend, Radar, Orb) zeichnen in `--series-1`, nicht in der Aktionsfarbe
  (dunkel wäre das Gelb). `panel-ticked` zeichnet keinen Akzentbalken mehr.
- **Druck dunkel:** bleibt wie bisher dunkel (bestehende, ausdrückliche Entscheidung in `theme.css`); der Bericht
  weist darauf hin. Nicht geändert, weil das eine Produktentscheidung ist.
- **Eine Bildmarke:** `src/components/kydon/BrandMark.tsx` für App-Kopf, Anmeldung, Intro, Bestandswahl.
