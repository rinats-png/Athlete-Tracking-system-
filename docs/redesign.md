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
| R5 | Abnahme: alle Routen beide Modi, Tests, Tabellen, Bericht | läuft — volle Prüffälle grün (2059/0/3, phone); Routenlauf `mockups/redesign-alle.spec.ts` (94 Athlet + 13 Trainer je Modus) |
| R6 | Visuelle Verfeinerung und Referenztreue (Ergänzungsauftrag 19.12.) | umgesetzt, Designfreigabe offen — Pakete G (Material, Heute, Woche, Ernährung), T (Timer, Training), L (Landing, Einstieg, Druck); Aufnahmen `design/redesign/r6/{g,t,l}/` |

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
  lag dann in der Karte). **R6 (Paket G):** Material mehrschichtig über Rollen in `theme.css` (`--k-fill`, `--k-sheen`,
  `--k-tint`, `--k-rim`, `--k-inner`, dreischichtige `--elev-1…3`). Weichzeichner nur auf isolierten Pseudoelementen
  (`.k-glass[data-frost]::before`, `.k-sculpt::before`, `.nav-glass::before`) und nur dort, wo ein Bild dahinter liegt;
  die Lichtkante ist ein maskiertes `::after`. Das Element selbst trägt nie `backdrop-filter`, `filter`, `transform`,
  `clip-path` oder `mask`. Konturen: `KydonSculpt` (focus-light, focus-dark, swell, scoop) und `k-shape-*`
  (asymmetrische Radien). Befund dabei: der Minifier fasste `backdrop-filter`/`-webkit-backdrop-filter` mit `var()` zu
  einer Angabe zusammen und behielt die letzte (Präfix) — Chromium zeichnete deshalb nie weich; jetzt Präfix zuerst.
- **Schrift:** `@fontsource-variable/inter` als neue Abhängigkeit (OFL, lokal, nur Latin/Latin-Ext gebündelt) —
  runde Systemschrift fehlt auf Android/Windows; ohne Inter wäre die Typografie der Vorlage nicht erreichbar.
- **Heute (R3, R6):** Landschaft seit R6 als Foto (`src/assets/foto/landschaft-hell-a.webp` / `-dunkel-a.webp`, je Modus
  nur eines geladen), nach unten maskiert, unter der weichgezeichneten Fokuskarte. Ring = Kerntest-Abdeckung (gemessen/gesamt), Zeilen =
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
- **Druck:** ab R6 immer hell (Entscheidung des Auftraggebers, siehe R6 Punkt 8): eigene Druckpalette in
  `src/styles/print.css` (als letztes Stylesheet geladen), unabhängig von System-, manueller und `.scope-dark`-Wahl.
- **Trainingsbühnen (R6, Paket T):** jede Vollbildbühne (Satz, Pause, Uhr, Lauf, Zeit, Player) über `StagePortal`
  direkt in `document.body` — kein Vorfahr kann `position: fixed` verschieben. Ring als vertiefte Spur mit
  Verlauf Grün → Gelb → Bernstein, Glanz und Lichtpunkt; Anteil nur aus echten Daten (Sätze, Pause). Offene
  Zeitmessung: runde Glasscheibe ohne Bogen und ohne Spur. Übungskarte mit geschwungener Unterkante (`CardEdge`).
  Eigenes Stylesheet `src/styles/training.css` (`--kt-*`). Werte in der Sprache formatiert (102,5 kg).
- **Fotos (R6):** Landschaften und Ernährung generiert über das vorhandene Guthaben des Auftraggebers; vier fehlende
  Sportbild-Fassungen (MMA, Schlitten hell; Kickboxen, Rudern dunkel) im Stil der vorhandenen ergänzt.
  **Übungsbilder** bleiben die «Particle Athlete»-Bildwelt (`docs/bildauftrag.md`, 238 Dateien); die Vorlage zeigt
  freigestellte Personenfotos — ein Austausch wäre eine neue Bildentscheidung (offen beim Auftraggeber).
- **Eine Bildmarke:** `src/components/kydon/BrandMark.tsx` für App-Kopf, Anmeldung, Intro, Bestandswahl.

## R6 – Visuelle Verfeinerung (Ergänzungsauftrag, verbindlich)

Paletten angenommen; Gestaltung noch ohne Designfreigabe. 63461/63462 bleiben verbindlich.

1. **Fotos statt Zeichnung:** Landschaft hell (Morgenlicht, Gipfel rechts) und dunkel (Gegenlicht, dunkler
   Vordergrund), fließend in die geschwungene Fokuskarte; Fotoqualität auch für Übungen, Ernährung, Einstieg.
   Quelle: Bildgenerierung über das vorhandene Guthaben des Auftraggebers (keine neue Buchung), Dateien unter
   `src/assets/foto/` (WebP, 1080 bzw. 1200 px). Übungsbilder bleiben die vorhandenen `public/testbilder`.
2. **Glas und Material:** mehrschichtig, Lichtkanten variabler Stärke, innere Reflexe, Tiefenebenen, Verläufe,
   lokale Lichtquellen, räumliche Schatten. Weichzeichner über isolierte Pseudoelemente bzw. eigene
   Hintergrundebene, Vollbilder über Portals — `position: fixed` darf nicht brechen. Kein Neon, keine
   gleichmäßig weißen Rahmen.
3. **Asymmetrie:** weniger Rechteckkarten; geschwungene Konturen (TodayHero, WeekReview, SetStage, RestRing,
   TimeStage, Panel, PhotoCard, KydonFormen, theme.css); dunkle Übungskarte mit geschwungener Unterkante.
   Tabellen und Formulare behalten ruhige Leselinien.
4. **Typografie:** keine abgeschnittenen Beschriftungen bei 390 px (truncate in TodayHero, SetStage).
5. **Timer:** räumlicher Ring, Lichtverlauf, Endmarke, integrierte Bedienung, Übungsbild, Vorschau; ohne
   Gesamtdauer kein Fortschritt, aber hochwertige Glasscheibe. Vergleichsaufnahmen mit fortgeschrittenem Satz
   und teilweise abgelaufener Pause.
6. **Persönlicher Coach** (`/woche`) grundlegend nach rechter Referenzansicht; Datengrundlage unverändert.
7. **Landing:** dunkle Übergänge, Favicon, Markenführung; danach aktuelle Produktaufnahmen.
8. **Druck:** immer heller, tintensparender Grund, unabhängig vom App-Modus (ersetzt die frühere Regel
   «dunkel bleibt dunkel»).
9. **QS:** R5 vollständig; gesperrt / nicht erreichbar / nur Hinweisseite getrennt kennzeichnen; Aufnahmen und
   Prüffälle nach R6 erneuern; Gegenüberstellung Original ↔ Umsetzung bei gleicher Größe; Abweichungen benennen.
10. **Prioritäten:** Designqualität zuerst; kein IONOS-Umzug, kein Migrationsplan; keine neuen Funktionen.
    Sicherungszweig bleibt, kein Merge, kein Deployment.
