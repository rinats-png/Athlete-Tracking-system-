# Redesign nach 63461 (Hell) und 63462 (Dunkel) — Wiederanlaufstand

> **22.12.2026 — Marke 17B:** Farben, Marke, Kopf, Fußleiste, Übersicht und
> Leistungsprofil folgen den Produktvorschauen der Marke 17B (`src/styles/theme.css`,
> Originale in `src/assets/brand/`). Wo die Tafeln 63461/63462 unten abweichen
> (Farbwerte, Vier-Kachel-Logo, schwebendes Dock, Landschaftsfoto, Ring), gilt 17B.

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
| R5 | Abnahme: alle Routen beide Modi, Tests, Tabellen, Bericht | erledigt bis auf zwei Gruppen — 94/94 Routen und 23/25 Zusatzgruppen je Modus belegt (offen: Barrierearme Darstellung; blockiert: Kamera und Sensoren); Prüffälle Telefon 2066 grün / 0 rot / 3 übersprungen, Tablet und Desktop nach Korrekturen grün (R7: alle drei in einem Lauf belegt); Abschnitt «Abnahme» unten |
| R6 | Visuelle Verfeinerung und Referenztreue (Ergänzungsauftrag 19.12.) | umgesetzt, Designfreigabe offen — Pakete G (Material, Heute, Woche, Ernährung), T (Timer, Training), L (Landing, Einstieg, Druck); Aufnahmen `design/redesign/r6/{g,t,l}/`, Abnahmebögen `r6/abnahme/`; Landing-Produktaufnahmen 780×1688 |
| R7 | Bildarchitektur, Logo-Vergleich, Feinschliff, technische Abnahme (19.12.) | freigegeben als Designgrundlage (R8-Auftrag) — Abschnitt «R7» unten; Belege `design/redesign/r7/` |
| R8 | Vier-Kachel-Marke, drei Pilotfreisteller (3 Credits), eine Bildauflösung für 128 Übungen, Welle ohne Kante, Serienplan (19.12.) | umgesetzt; Piloten freigegeben (R9-Auftrag) — Abschnitt «R8» unten; Belege `design/redesign/r8/` |
| R9 | Serie 61 Motive + RDL v2 (75 Credits), Übersichten ohne Partikel, neutrales Ersatzbild, technische Abschlussprüfung (19.12.) | umgesetzt; fachliche Motivabnahme und Restserie offen — Abschnitt «R9» unten; Belege `design/redesign/r9/` |

## Entscheidungen

- **Logo (R8):** Vier-Kachel-Marke überall — hell Graphit mit grüner, dunkel Silber mit Champagner-Akzentkachel;
  App-Symbol Graphit mit silbernen Kacheln und Champagner-Akzent. Die frühere Puls-Kachel liegt als Rückfall in
  der Git-Geschichte (letzter Stand: Commit `3235336`). Kein zweites Logo.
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

## Abnahme (R5 nach R6, 19.12.)

**Läufe.** Alle Routen aus `routen.csv` als Athlet (Demo) und — für `/`, Trainerwege und `/plan/zuweisen` — als
Trainer, je Hell und Dunkel bei 390 × 844 (`mockups/redesign-alle.spec.ts`): 93 Bilder je Modus als Athlet,
12 als Trainer, kein seitlicher Überlauf, keine Fehler der App (nur die im Prüflauf gesperrten Dienstanfragen).
Nicht im Routenlauf: `/trainer/testtag/:id` (Demobestand ohne Testtag) und `/admin/analytics` (nur Admin,
Umleitung auf `/`) — beide in der Zusatzaufnahme (`mockups/redesign-zusatz.spec.ts`) nachgeholt, dazu leerer
Bestand, Dialoge, Belegschublade, Orb (1280), vergessene Einheit, teilweise geladener Bestand. Sprachen: alle
67 festen Routen in EN FR ES NL DA SV NB bei 390 px und auf Deutsch bei 360 × 800 ohne Überlauf;
`checkLocale` für alle Sprachen stimmig. Kontaktbögen und Ergebnisdateien: `design/redesign/r6/abnahme/`.

**Kennzeichnung.** In den Tabellen steht neben «geprüft» im Beleg, ob eine Route *gesperrt* ist
(`/admin/analytics`: nur Admin), *nur eine Hinweisseite* zeigt (`/community` ohne Vergleichsdaten,
`/team/beitreten` ohne Anmeldung beim Dienst, Trainerseiten im Einzelmodus) oder im Prüflauf *nicht
erreichbar* ist (Dienst gesperrt). Ein besuchter Pfad gilt nicht als Beleg: belegt ist, was als Bild in beiden
Modi vorliegt und dessen Prüffälle grün sind; nicht aufgenommene Teilzustände stehen im Beleg.

**Befunde der Abnahme (behoben).**

- Tagebuch: die gewählte Stufe der Skala war unsichtbar — `--k-action` ist ein Verlauf und wurde als
  `background-color` gesetzt (ungültig); im Dunkeln stand dunkle Schrift auf dunklem Glas. Prüffall in
  `design-system.spec.ts`.
- Netzdiagramm (`/uebersicht`): «Kampfausdauer» und «Schnellkraft» wurden am Rand abgeschnitten; die
  Zeichenfläche öffnet sich jetzt nach gemessener Beschriftung (Prüffall für de, fr, nl).
- Athletenvergleich und Gruppenbericht zeigten Achsenkennungen (`strength_endurance`) statt Namen — jetzt
  `axisLabel()` wie überall (Prüffall in `compare.spec.ts`).
- Heute: Raster teilte sich erst ab `lg`; ein Tablet im Hochformat bekam die gestreckte Telefonansicht. Jetzt ab
  `md`, Veränderungen neben dem Check-in; bei 360 px kein Überlauf mehr.
- Testtag-Detail: die Stationszeile sprengte die Seite um 12 px; sie bricht jetzt um.
- Druck: die Schrift blendete beim Wechsel 0,5 s — ein Ausdruck in dem Moment hätte Zwischentöne; im Druck
  laufen keine Übergänge mehr.
- Gewichte auf den Trainingsbühnen: «42,50 kg» → «42,5 kg» (höchstens zwei Stellen, keine angehängten Nullen).
- Prüffälle: die Leiste wurde auch auf dem Desktop verlangt, wo ab `lg` die Kopfzeile übernimmt; Profil ab
  `lg` über «Mehr». Der Push-Fall hatte einen Wettlauf mit der vorigen Seite (unter Last rot).

**Offen.** Barrierearme Darstellung: erzwungene Farben, Bildschirmleser-Durchgang und 200 % Text nicht geprüft.
Kamera und Sensoren: nur auf einem echten Gerät. Glas auf schwächeren Android-Geräten nicht gemessen.

## R7 – Bildarchitektur, Logo, Feinschliff, technische Abnahme (19.12.)

Richtung aus R6 bleibt. Kein Merge, kein Deployment, keine Servermigration, **keine kostenpflichtige
Bildgenerierung** (die 190 Credits sind nicht freigegeben; für die Piloten nur Kostenangabe, siehe unten).

### 1. Übungsbilder

**Bestand** (vollständig in `design/redesign/r7/bildtabelle.md`, erzeugt von `bildtabelle.py`): 128 Übungen in
der Datenbank, 72 Bewegungssequenzen (`public/testbilder/U_<key>.jpg`, alter Katalog), 35 Zuordnungen über
`legacyExerciseMap.ts`. Von den 128 haben 35 eine Sequenz, 93 keine. In Plänen verwendet: 65, davon 35 ohne
Bild (Priorität A, z. B. Goblet Squat, Nordic, Step-Up, Pallof, Dead Bug); 30 mit Sequenz, aber ohne
Vorschaubild (B: Unterarmstütz, RDL, Kniebeuge, Bankdrücken, Klimmzug …); 63 in keinem Plan (C). 37 Sequenzen
haben kein Datenbank-Gegenstück (Logs, Import, Suche). Testbilder (`T###`, `S_*`) sind getrennt und unberührt.

**Anzeigeorte** (alle über eine Stelle, `exerciseThumbImage` / `pictureProps`): Satzbühne (92 px), «Als
Nächstes» und Pause (64 px), SetLogger (64 px), Zeilen und Fotokarten (44/48 px), Übungsdatenbank und
-bibliothek (40 px), Heute/Trainingsstart (Einheitsbild), Suche, freies Training. Ausführliche Anleitungen
zeigen weiter die Bewegungssequenz.

**Umbau ohne neue Bilder.** Freigestellte Vorschaubilder haben einen eigenen Pfad
`public/uebungen/<key>-<80|128|184|276>.webp` (Liste `EXERCISE_CUTOUT_KEYS`, heute leer; `srcset`/`sizes` je
Anzeigegröße; Werkzeug `design/redesign/r7/freisteller.py`: transparente PNG → quadratisch beschnittene WebP
mit Alpha). Wo es kein Vorschaubild gibt, gilt wie bisher die Sequenz. Die Filter auf Fotos sind entfernt:
kein `grayscale`/`invert`/`multiply`/`screen` mehr (`training.css`, `StageBackdrop`); die Sequenz steht in
beiden Modi als ruhige dunkle Fotokachel, ein Freisteller (`img[data-cutout]`) immer ungefiltert, ohne Maske.
Prüffälle: `tests/exerciseImages.spec.ts` (Dateien je Breite, keine verwaisten Dateien, `pictureProps`).

**Piloten (Kniebeuge, Rumänisches Kreuzheben, Klimmzug).** Freies, passendes Material gibt es nicht: im Repo
nur die Partikel-Sequenzen (Freistellung per Helligkeit unbrauchbar: Partikel, Mehrfachbelichtung, blass), im
Generierungsverlauf nur Sportkarten, Essen, Landschaften. Kosten nur angefragt (Probelauf, nichts erzeugt):
Seedream 5.5, 2K, transparenter Hintergrund **1 Credit je Bild, 3 Credits** für die drei (≈ 0,09 $); Nano Banana
Pro 2K 2,7 je Bild, 8 Credits, ohne Alpha (Freistellung nötig). Volle Abdeckung (128 + 37) ≈ 165 Credits mit
Seedream bzw. ≈ 446 mit Nano Banana Pro. Wartet auf Freigabe.

**Vorher/Nachher der Darstellung:** `design/redesign/r7/vergleich/vorher-nachher-{hell,dunkel}.png`
(Spalten «Aktiver Satz» und «Satzpause»: R6 invertiert/gefiltert, R7 ungefiltert).

### 2. Logo (keine Umstellung)

Vergleich Puls-Kachel (heute) gegen Vier-Kachel (Entwurf nach 63462, `design/redesign/r7/logo/vier-kachel.svg`:
vier schräg gestellte, gerundete Kacheln, rechts oben Akzent; hell Graphit/Grün, dunkel Silber/Champagner) in
Kopfzeile Telefon und Bildschirm (echte App, Marke per DOM getauscht, `mockups/r7-logo.spec.ts`), Landingpage,
App-Symbol 120/60 px und Favicon 16/32 px im Reiter: `design/redesign/r7/logo/logo-vergleich-{hell,dunkel}.png`.
Beobachtung: die Vier-Kachel bleibt bei 16 px als Form lesbar, die Pulslinie wird dort zum Strich; in der
Kopfzeile wirkt die Vier-Kachel ohne eigene Grundkachel leichter. Umstellung erst nach Entscheidung (dann
`BrandMark.tsx`, `public/favicon.svg`, `icon-*.png`, `landing/`).

### 3. Feinschliff (Palette und Asymmetrie unverändert)

- Glas: **eine** Kontur statt Doppelkante — helle Lichtkante `--k-rim` nur oben links, Innenschatten nur unten,
  keine obere 1-px-Linie; Kartentiefe über `--elev-1/2` (Kontaktschatten und weicher Körper). Dunkel ebenso
  zurückgenommen.
- Wochenrückblick: die grüne Welle endet nicht mehr hart — neuer Verlauf zur Kante, Ausblendung rechts und
  unten (`KydonCurve fade`).
- Ernährung: keine verschachtelten gleichen Kästchen mehr; Makros als ruhige Zeilen neben dem Ring, Raster
  asymmetrisch (1,12 : 1).
- Demo: «Unterkoerper/Oberkoerper», «spaeten», «Naechten», «zurueck» korrigiert; bereits gespeicherte
  Demobestände werden beim Laden repariert (`repairDemoTexts`, nur `demo-`-Einträge; Prüffall `demoTexts.spec.ts`).
- Keine neuen Schmuckelemente, kein stärkeres Leuchten, Karten nicht vereinheitlicht.

Vorher/Nachher: `design/redesign/r7/vergleich/vorher-nachher-{hell,dunkel}.png` (Woche, Ernährung, Heute,
aktiver Satz, Pause); Einzelbilder `design/redesign/r7/{g,t}/`.

### 4. Technische Abnahme gegen den finalen Bau

**Widerspruch `sprache-de-360.json`.** Die Datei in `r6/abnahme/ergebnis/` war die Messung *vor* der
Rasterkorrektur auf «Heute» (Überlauf 3 px durch `div.lg:col-span-2`); der Bericht nannte den Stand nach der
Korrektur, die Datei wurde nicht neu erzeugt. Neu gemessen gegen den R7-Bau: `design/redesign/r7/abnahme/
sprache-*.json` — 67 Routen je Sprache, **Seitenüberlauf 0** in allen acht (DE 360 px, übrige 390 px). Breite
Elemente liegen nur noch in horizontalen Scrollbereichen (Wertetabellen, Chipleisten, Segmentleiste von
`/woche`, `/ernaehrung`, `/hinweise`, deren letzter Eintrag bei 360 px eingeschoben wird).

**102,5 kg.** Aktiver Satz und Pause zeigen «102,5 kg» (hell und dunkel, `design/redesign/r7/t/`); die
R6-Aufnahmen mit «102.5» stammten von vor der Umstellung auf `formatAmount`.

**Navigationsweg Bildschirm.** Eigener Prüffall «Trainer → Testtag → Mehr → Profil über die Kopfzeile»
(`tests/coachToday.spec.ts`, ab 1024 px). Dabei gefunden und behoben: `/trainer/testtag` hatte zwei H1
(Leerzustand), `/trainer/kiosk` keine (`EmptyState heading`).

**Suiten** (volle Suite gegen den Bau von `d5a214a`, ein Lauf, 3 Worker, 32 min): Telefon 2076 grün / 10 übersprungen, Tablet 2077 / 9, Desktop 2065 / 21 — 6218 grün, 0 rot, 0 wackelig. Übersprungen sind Fälle, die nur für eine andere Breite gelten. `npm run lint` und `checkLocale` (alle Sprachen) grün.

**Barrierefreiheit** (`mockups/r7-barriere.spec.ts`, Ergebnisse `design/redesign/r7/barriere/`; laufend geprüft
in `tests/a11yStruktur.spec.ts`):

| Prüfung | Ergebnis | Art |
|---|---|---|
| Struktur (eine H1, Namen für Bedienelemente, `alt` an Bildern, ein `main`) | 67 Athleten- und 12 Trainerrouten ohne Befund (behoben: Kiosk ohne H1, Testtag mit zwei H1, unbenanntes Dateifeld beim Planimport) | automatisch |
| Tastatur und Fokus | Sprunglink zuerst, 30 Tabstopps auf «Heute», alle mit sichtbarem Ring; Aktionsfächer: Fokus wanderte nicht hinein (Fächer steht vor dem Knopf) — behoben, Fokus hinein beim Öffnen, Escape zurück | automatisch |
| Erzwungene Farben (`forced-colors`) | 6 Kernrouten hell/dunkel ohne Überlauf, Bedienelemente sichtbar; die farbigen Makropunkte verschwinden (Bedeutung steht im Text) | automatisch + Sichtprüfung der Bilder |
| 200 % Zoom (640 × 400 CSS-px) | 67 Routen ohne Überlauf | automatisch |
| 200 % Text (Simulation: jede Schriftgröße × 2) | 6 Kernrouten ohne Überlauf (behoben: Kennzahl «kg·Wdh», Geschlecht-Umschalter, Check-in-Karte, Wochen- und Profilraster, Knöpfe brechen um statt überzulaufen, lange Kartentitel trennen); Dock-Beschriftungen werden gekürzt | Simulation, nicht die Systemeinstellung eines Telefons |
| Glas und Leistung | 11–12 Weichzeichner-Ebenen; Bildlauf bei CPU × 4: Mittel 16,5 ms, p95 16,8 ms, kein Bild > 50 ms (Heute, Woche, Ernährung, hell/dunkel) | Simulation am Rechner, keine echte GPU |
| Bildschirmleser | nur strukturell (Rollen, Namen, Überschriften); kein TalkBack/VoiceOver-Durchgang | — |

Dabei gefunden: auf «Profil» standen elf Formelnamen als roher Schlüssel (`metrics.fuel_sport_carbs_g_per_kg`
u. a.) — jetzt in allen 8 Sprachen, Prüffall `tests/formelNamen.spec.ts`.

**Nur am echten Gerät (nicht als bestanden gewertet):** TalkBack/VoiceOver-Durchgang, Schriftgröße der
Systemeinstellung, Glas und Bildlauf auf schwächeren Android-Geräten (GPU), Kamera und Sensoren.

## R8 – Marke, Piloten, Bildauflösung, Welle (19.12.)

R7 ist als Designgrundlage freigegeben. Kostenfreigabe dieses Auftrags: höchstens 3 Credits — verbraucht
**3,0** (Kontostand 1230,3 → 1227,3), keine Wiederholung. Kein Merge, kein Deployment, keine Servermigration.

### 1. Vier-Kachel-Marke

Exakt die Geometrie der R7-Tafeln (`translate(2.65 0) skewX(-17)`, vier Kacheln 10 × 9,6, `rx` 3,4, Akzent
rechts oben). Farben über Tokens `--k-logo`/`--k-logo-accent` (`theme.css`, `print.css`; Landing
`--logo`/`--logo-accent`): hell `#2A2E35`/`#16A34A`, dunkel `#C9CDD2`/`#E6D8BE`.

| Stelle | Datei |
|---|---|
| App-Kopf, Einstieg, Anmeldung, Sequenz | `src/components/kydon/BrandMark.tsx` (eine Komponente für alle) |
| Favicon App und Landing (hell/dunkel per `prefers-color-scheme`) | `public/favicon.svg`, `landing/public/favicon.svg` |
| App-Symbole, Apple-Symbol, maskierbar (Marke in der sicheren Zone) | `public/icon-{192,512,maskable-512}.png`, `public/apple-touch-icon.png`, `landing/public/apple-touch-icon.png` — erzeugt von `node scripts/appIcons.mjs` |
| Landingpage-Kopf | `landing/index.html` (`.brand__mark`), `landing/src/style.css` |
| Benachrichtigungen, Manifest | nutzen `icon-192.png`/`icon-512.png` (unverändert verdrahtet) |

Aufnahmen: `design/redesign/r8/marke/` (Einstieg, Kopf 390/1280, Landing 390/1280, je hell/dunkel; `mockups/r8-marke.spec.ts`).

### 2. Pilotmotive (Seedream 5.5, 2K, quadratisch, transparent, je ein Bild)

Gleiche Person, gleiche Kleidung (anthrazit/schwarz, ohne Marken), weiches Studiolicht, kein Boden, kein
Schatten, keine Partikel. Originale in voller Auflösung: `design/redesign/r8/piloten/*-original-2048.webp`
(verlustfrei), Prompts und Auftragsnummern `piloten/prompts.json`; Tafeln `r8/vergleich/piloten-original-{hell,dunkel}.jpg`.

| Motiv | Prüfung (Hände, Gelenke, Griff, Stangenweg, Haltung) |
|---|---|
| Kniebeuge mit Langhantel | Tiefe Position, Stange auf dem oberen Rücken, geschlossener gleichmäßiger Griff, Hantel vollständig. Leichte Dreiviertelansicht kippt die Stange optisch. |
| Rumänisches Kreuzheben | Obergriff korrekt, Stange auf Kniehöhe nah am Bein, Rücken neutral. Oberkörper ca. 30–35° statt der verlangten 45°, Knie etwas mehr gebeugt, Kopf leicht angehoben. |
| Klimmzug im Obergriff | Proniert (Handrücken vorn), Kinn auf/knapp über Stangenhöhe, Schultern gesenkt. Stange als kurzes Segment wie verlangt; das Motiv ist hoch und schmal — bei 40 px die kleinste Figur. |

Lesbarkeit 40/64/92 px auf hell und dunkel: `r8/vergleich/piloten-40-64-92.png` — alle drei erkennbar. Freisteller
(`freisteller.py`, Alphaschwelle jetzt > 24, weil die Generierung 4–5 % Randpixel mit sehr kleinem Alpha hinterlässt)
in `public/uebungen/`, je 4 Breiten, 9–15 KB bei 276 px.

### 3. Eine Bildauflösung für alle 128 Übungen

Behoben: die Datenbank lud Bilder nur, wenn eine alte Zuordnung existierte (`ExerciseDatabase.tsx`), und der
Prüffall ließ nur Freisteller-Schlüssel des alten Katalogs zu. Jetzt gilt **ein kanonischer Bildschlüssel**
(`exerciseImageKey` in `src/data/exerciseImages.ts`): Datenbankkennung mit alter Zuordnung → alter Schlüssel
(72 alte Schlüssel bleiben gültig, keine Doppeldateien), ohne Zuordnung → die Kennung selbst. Alle Anzeigeorte
(Datenbank, Detail, Bibliothek, Training, eigener Plan, Kamera-Start, Satzbühne, Pause) laufen über
`exerciseThumbUrl`/`exerciseImageUrl`. Prüffälle (`tests/exerciseImages.spec.ts`): jede der 128 Übungen hat
genau einen Schlüssel, alte und neue Kennung liefern dasselbe Bild; Goblet Squat (ohne alte Zuordnung) mit
lokaler Testgrafik `tests/fixtures/` (keine bezahlte Generierung), Alpha in allen vier Breiten geprüft.

### 4. Welle im Wochenrückblick

Ursache: die hintere Wellenschicht ist um 9 Einheiten nach links versetzt und endete wie die vordere bei
x = 100 — dadurch eine senkrechte Kante bei x = 91. Jetzt läuft jede Welle tangentenstetig über die Kante
hinaus (`WAVE_TAILS` in `KydonFormen.tsx`), die Fläche wird außerhalb geschlossen und vom SVG beschnitten
(`.k-curve { overflow:hidden }`). Formen, Verläufe und Versatz unverändert; gilt für alle Wellen.
Vorher/Nachher: `r8/vergleich/welle-vorher-nachher.png`.

### 5. Visuelle Abnahme

`design/redesign/r8/vergleich/vorher-nachher-{hell,dunkel}.png`: aktiver Satz, Satzpause, nächste Übung,
Übungsdatenbank (Kniebeuge, Klimmzug), Trainingsübersicht (Einheit, `/training`) — vorher R7 ohne Freisteller,
nachher mit Piloten (`mockups/r8-bilder.spec.ts`). Dabei behoben: «Als Nächstes» schnitt Satz und Last ab
(«92,5 kg …») — jetzt bis drei Zeilen (`StageNext`).

### 6. Serie (gesperrt bis zur Freigabe)

`design/redesign/r8/serienplan.md` (erzeugt von `serienplan.py`): 62 offene Planübungen (35 ohne Bild, 27 nur
Sequenz) in drei Losen nach Planverwendung — Los 1: 20 Motive decken 66 % der Planverwendungen, Los 2: 21
(25 %), Los 3: 21 (9 %). Je Motiv Bildschlüssel und Bewegungsphase; Prompt = Pilotvorlage (`prompts.json`)
mit getauschter Übung und Phase.

| Posten | Credits | ≈ US-$ (1 Credit = 0,03 $) |
|---|---:|---:|
| 62 Motive × 1 Credit (Seedream 5.5, 2K, transparent; Probelauf-Preis) | 62 | 1,86 |
| Rücklage Wiederholungen (Hände/Griff/Gerät), höchstens 1 je Motiv nach Sichtprüfung, gedeckelt auf 13 | 13 | 0,39 |
| **Obergrenze** | **75** | **2,25** |

Ablauf je Los: Probelauf (Preis), Erzeugung mit `max_credits` 1 je Auftrag und fester `request_id`
(`kydon-r8-serie-<schlüssel>-01`, keine Doppelbelastung), Sichtprüfung nach der Liste aus Abschnitt 2,
`freisteller.py`, Schlüssel eintragen, Prüffall, Vorher/Nachher; nächstes Los erst nach Sichtfreigabe.
Einsparung möglich: Pausen-Kniebeuge und beide Goblet-Einträge könnten ein Motiv teilen (dann 59–60 Motive);
das braucht eine Alias-Zuordnung im Bildschlüssel und ist nicht umgesetzt.


### 7. Prüfung

`npm run lint` grün. Gezielte Prüffälle gegen den R8-Bau (20 Dateien: Übungsbilder, Struktur und
Barrierefreiheit, Designsystem, Trainer, Bibliotheken, Training, Satz und Pause, Wochenbericht, Einstieg,
Anmeldung, Kalender), Telefon und Desktop in einem Lauf: **400 grün, 0 rot, 8 übersprungen** (nur andere
Breiten). Volle Suite und Tablet für R8 nicht erneut gelaufen.

## R9 – Übungsserie, Bildwelt ohne Partikel, technische Abschlussprüfung (19.12.)

Kostenfreigabe: höchstens 75 Credits — verbraucht **75,0** (Kontostand 1227,3 → 1152,3, zum Schluss
abgefragt). Kein Merge, kein Deployment, keine Servermigration. Kostenprotokoll und Sichtprüfung je Los:
`design/redesign/r9/kostenprotokoll.md`. Die Sichtprüfung ist eine KI-Prüfung (Anatomie, Griff, Gelenke,
Gerät, Phase) und **keine sportfachliche Expertenfreigabe**.

### 1. Serie

| | Anzahl |
|---|---:|
| Aufträge erzeugt (Seedream 5.5, 2K, 1:1, transparent, ohne Referenzbild) | 75 |
| angenommen und eingebaut (61 neue Motive + RDL v2) | 62 |
| verworfen und neu aufgenommen (Los 1: 6, Los 2: 4, Los 3: 2 Frontablage) | 12 |
| verworfen ohne Ersatz (Aktives Beinschwingen: gebeugtes Knie, schwebende Stütze) | 1 |
| Freisteller gesamt (mit den drei R8-Piloten) | **64** |

Originale verlustarm 2048 px in `design/redesign/r9/originale/` (8,4 MB, nicht ausgeliefert), verworfene
Fassungen 512 px in `r9/verworfen/`, Prompts in `r9/prompts.json` (`serie.py`), Kontaktbögen 40/64/92 px hell
und dunkel in `r9/kontakt/los{1,2,3}.png`. Ausgeliefert: `public/uebungen/` (2,0 MB, 4 Breiten je Motiv plus
Klimmzug-Kleinausschnitt `pull_up-k` für 40 px). Einziges wiederkehrendes Fehlerbild: Frontablage mit
hängenden Ellbogen (dreimal); gelöst mit strenger Seitenansicht und der Formulierung «Olympic rack».

**Abdeckung:** 64 von 128 Datenbankübungen; alle 59 Übungen der Plan-Vorlagen (100 % der
Planverwendungen); von den 65 Planübungen des Serienplans 64 (es fehlt Aktives Beinschwingen). Rest und
Kostenplan (nicht freigegeben): `design/redesign/r9/kostenplan-rest.md`.

### 2. Bildwelt der Übersichten ohne Partikel

Partikelsequenzen (`public/testbilder/`) erscheinen nicht mehr auf Übersichten und Schmuckkarten. Quelle
überall ein Freisteller oder das neutrale Ersatzbild:

| Baustein | Datei |
|---|---|
| Ersatzbild groß (Graphit, Licht, Welle) / klein (transparent, zwei Wellenstriche, ab ≤ 96 px) | `public/bilder/kydon-neutral.svg`, `kydon-neutral-klein.svg` |
| Übung → Freisteller, sonst neutral | `exerciseThumbUrl` (`src/data/exerciseImages.ts`) |
| Test → Übung → Freisteller, sonst neutral (`TEST_EXERCISE`) | `testThumbImage` (`src/data/testImages.ts`) |
| Ziel, Einheitstyp, Bereich, Diagnostikbereich → Freisteller | `src/data/visuals.ts` |
| Karte mit Freisteller rechts und Lichtverlauf | `src/components/ui/CoverImage.tsx`, `.cover-cutout` in `training.css` |

Umgestellt: Heute (Athlet, Trainer, Team), Trainingsübersicht und -start, aktiver Satz, Satzpause,
Übungsdatenbank und -bibliothek, fertige Pläne, Plan-Hub, Wochenrückblick (`/woche`: «Klimmzüge maximal»
zeigt den Klimmzug-Freisteller), Empfehlungen, Diagnostik und Testkatalog, Verlauf, Suche, freies Training.
Klimmzug und Chin-up werden nie verwechselt: Chin-up-Tests, Judogi-Klimmzüge, Klimmzug mit Zusatzlast und
Trap-Bar-Kreuzheben (AFT) bleiben bewusst neutral (Prüffall «R9 Übersichten»). Sequenzen bleiben für
ausführliche Anleitungen und Auswertung: Übungsdetail, Übungseditor, Testdetail, Testdurchführung,
Kiosk-Band; außerdem die Einstiegskarten (eigene Bilder). Die Mischregel `.photo-card__img[data-blend]`
(«screen» für Partikelbilder) ist entfernt.

Dunkelmodus: kein Rechteck, keine Invertierung, kein Graustufen- oder Neonfilter — nur der vorhandene
weiche lokale Lichtverlauf hinter dem Motiv (`--cutout-glow`). Aufnahmen aller 12 Übersichten hell und
dunkel: `design/redesign/r9/uebersichten/` (`mockups/r9-uebersichten.spec.ts`).

### 3. Anzeigefehler

Dezimalkomma in der Lasteingabe (de-DE, «92,5») und Neuaufnahme «Als Nächstes»/Einheit: R9 Los 1
(`0244309`), Aufnahmen `design/redesign/r9/nachher/`.

### 4. Datenmenge und Laden (vorher R8-Bau `87fd3af`, nachher R9)

`mockups/r9-messung.spec.ts`, 390 × 844, ohne Service Worker und Browser-Zwischenspeicher, Demobestand,
jede Übersicht ganz durchgescrollt; Rohdaten `design/redesign/r9/messung.json`.

| Übersicht | vorher KB (Bilder / davon Sequenzen) | nachher KB (Bilder / davon Freisteller) |
|---|---:|---:|
| Heute | 86 (3 / 1) | 32 (3 / 0) |
| Plan | 380 (5 / 4) | 14 (5 / 3) |
| Training starten | 127 (2 / 1) | 6 (2 / 1) |
| Training | 692 (9 / 6) | 32 (8 / 7) |
| Woche | 219 (4 / 3) | 18 (5 / 2) |
| Fertige Pläne | 849 (10 / 9) | 25 (7 / 5) |
| Übungsbibliothek | 3197 (33 / 29) | 109 (43 / 41) |
| Freies Training | 1 | 1 |
| Diagnostik | 431 (6 / 5) | 27 (7 / 4) |
| Testkatalog | 6081 (73 / 72) | 59 (16 / 13) |
| Suche «klimm» | 622 (9 / 7) | 18 (5 / 3) |
| Gesundheit | 157 (3 / 2) | 1 (2 / 0) |
| **Summe** | **12 842** | **342** (−97 %) |

Kaltstart (erste Seite bis «load»): 1460 → 1462 KB, 8 Antworten, **keine Originale** (`design/` liegt nicht
in `public/`). Vorab-Cache des Service Workers: 437 → 440 Dateien, 11,58 → 11,59 MB (neu nur die beiden
SVGs); `/uebungen/` und `/testbilder/` bleiben «CacheFirst» bei Bedarf, nicht vorab geladen.
Bestehende Installationen: die Freisteller-Adressen tragen `?v=r9` (`CUTOUT_VERSION`), ein neuer Service
Worker lädt also neue Dateien statt alter Bilder aus dem Cache; die SVGs kommen mit dem neuen Vorab-Cache.

### 5. Breiten und Sprachen

`mockups/r9-breiten.spec.ts`: 12 Übersichten × 8 Sprachen × 360 und 390 px = 192 Ansichten auf
waagrechten Überlauf und Bilder außerhalb ihrer Karte geprüft (`design/redesign/r9/breiten.json`). Ein
Befund (390 px, Dänisch, Gesundheit, `scrollWidth` 800) ließ sich in zwei Wiederholungen nicht nachstellen —
Messung während des Seitenwechsels; sonst ohne Befund. Aufnahmen 360 px Deutsch und Niederländisch hell und
dunkel: `r9/breiten/`. `checkLocale` für en, fr, es, nl, da, nb, sv: stimmig (R9 bringt keine neuen Texte).

### 6. Prüfung

`npm run lint` grün. Volle Suite gegen den R9-Bau, Telefon, Tablet und Desktop in einem Lauf (6276 Fälle,
32 min): **6233 grün, 3 rot, 40 übersprungen** (nur andere Breiten). Rot war derselbe Fall auf allen drei
Geräten — `raceSim` «Runden erfassen»: die R9-Dezimaleingabe (`DecimalInput`, Textfeld statt `type=number`)
hatte die Rolle «spinbutton» verloren; für Bildschirmleser und Prüffall wieder gesetzt (`role="spinbutton"`,
`aria-valuenow/-min/-max`). Nachlauf gegen den neuen Bau (raceSim, Dezimal, Ernährung, Bereitschaft,
Prüfregeln, Import, Training, Spielerwerkzeuge, Barrierefreiheit; drei Geräte): **279 grün, 0 rot**.
Bildzuordnung, fehlende Dateien, Alphakanal und Breiten: `tests/exerciseImages.spec.ts` (in der Suite).

Noch am echten Gerät: Bildschirmleser (TalkBack/VoiceOver) mit der neuen Dezimaleingabe, Systemschriftgröße,
Update einer bestehenden Installation (neuer Service Worker, `?v=r9`) — strukturell geprüft, nicht am Gerät.

## R10 – Restserie, Planfehler, Dezimaleingabe, Übungsdatenbank, Abschluss (20.12.)

Grundlage R9 (`9106f9c`), Zweig `kydon-redesign`. Kostenfreigabe Variante A: höchstens 80 Credits
einschließlich aller Wiederholungen — verbraucht **76,0** (Kontostand 1152,3 → 1076,3). Kein Merge, kein
Deployment, keine Servermigration. Die fachliche Freigabe der Übungsbilder bleibt ausdrücklich separat.

### 1. Restserie (R10.1)

| | Anzahl |
|---|---:|
| geplant (alle noch neutralen Datenbankübungen) | 64 |
| Bilder erzeugt (Seedream 5.5, 2K, 1:1, transparent) | 76 |
| aufgenommen | **61** |
| verworfen (Gründe je Fassung im Protokoll) | 15 |
| zurückgestellt — bleiben neutral: Pendlay-Rudern, Copenhagen-Adduktion, Einbeiniger Hop | 3 |
| Freisteller gesamt | **125 von 128** |

Vorrang wie beauftragt: Aktives Beinschwingen im ersten, A-/B-Skip im zweiten Anlauf. Protokoll,
Ausschuss und Anmerkungen: `design/redesign/r10/kostenprotokoll.md`; Prompts `r10/prompts.json`
(`serie.py`); Originale `r10/originale/` (nicht ausgeliefert); Kontaktbögen aller 61 Motive bei
40/64/92 px hell und dunkel: `r10/kontakt/kontaktbogen-{1..4}.webp`. Prüffall «R10.5 Bildzuordnung»
(`tests/exerciseImages.spec.ts`) prüft alle 128 Übungen einzeln: 125 mit allen vier Breiten, genau die drei
zurückgestellten neutral.

### 2. Plan-Übungskennungen (R10.2)

15 Verweise `EX_PLYO_093` im 5-km- und 10-km-Plan → `EX_SPD_093_A_SKIP_B_SKIP` (Quelle
`content/library/…v4_1.json`, Pläne, Übersetzungen in 7 Sprachen neu verschlüsselt). Neu:
`exerciseTextRefs` und `PlanAudit.unresolvedTextRefs` (`src/domain/library.ts`); Prüffälle verlangen für
alle 16 Pläne und alle Übersetzungen, dass jede Kennung auflösbar ist (`tests/library.spec.ts`).

### 3. Dezimaleingabe (R10.3)

«92 5» wurde zu 925. Jetzt `readInputNumber` (`src/lib/format.ts`): leer, unvollständig («92,»), gültig,
ungültig — nie still umgedeutet. Komma und Punkt; Tausendertrenner-Form («1.250» in de) ungültig statt
1250; Einfügen bleibt sichtbar und wird markiert; Pfeiltasten in Schrittweite innerhalb min/max;
`aria-invalid`, `aria-valuetext` und ein Hinweis für Bildschirmleser (`validation.notANumber`, 8 Sprachen).
Prüffälle `tests/decimal.spec.ts`.

### 4. Übungsdatenbank mobil und «Als Nächstes» (R10.4)

`mockups/r10-exdb.spec.ts`, 390 × 844; Aufnahmen und Messwerte `design/redesign/r10/datenbank/{vorher,nachher}/`.

| | vorher | nachher |
|---|---:|---:|
| Oberkante der Liste | 962 px (unter dem Bildschirm) | 338 px |
| ganz sichtbare Übungen beim Öffnen | **0** | **4** |
| Höhe eines Eintrags / Vorschaubild | 143 px / 127 × 127 | 60 px / 40 × 40 |

Suche immer oben; Schnellmuster in einer seitlich scrollbaren Zeile; erweiterte Filter (Muster, Gerät,
Kategorie, Komplexität, «allein ausführbar») im zuklappbaren Glasfeld (`k-glass`, Blattform, grünes Licht,
`aria-expanded`); aktive Filter als entfernbare Marken mit Zähler und «Alle zurücksetzen» (die Suche bleibt).

Ursache der übergroßen Vorschaubilder: in R9 (`d4e9413`) war die Regel
`.image-card__img[data-cutout]` durch einen eingeschobenen Kommentar zu `img[data-cutout]` zerfallen und
machte jedes Freistellerbild 40 % seines Behälters breit — auch Satzkarte, Bühne und «Als Nächstes».
Behoben in `training.css`; Satzkarte und Bühne danach nachgesehen (`nachher/satz-karte-360`, `buehne-360`).

«Als Nächstes»: Name oben (höchstens zwei Zeilen), Satz und Last darunter, jede Angabe unteilbar
(«92,5 kg × 5», «Satz 2 von 3»); Prüffall bei 360 px (`tests/workout.spec.ts`).

### 5. Ladevolumen, Cache, Offline, Breiten (R10.5)

Ladevolumen (`mockups/r9-messung.spec.ts`, gleiche Methode wie R9, Rohdaten `design/redesign/r10/messung.json`):
alle Übersichten bis auf die Übungsbibliothek unverändert zu R9. Übungsbibliothek ganz durchgescrollt
109 → **271 KB** (102 statt 41 Freisteller, je Bild die 80-px-Breite, 2–3 KB); Summe der 12 Übersichten
342 → **508 KB** (R8: 12 842 KB). Kaltstart 1465 KB, 8 Antworten, keine Originale. Vorab-Cache des Service
Workers unverändert 440 Dateien, 11,59 MB — `/uebungen/` (502 Dateien, 4,0 MB) wird nicht vorab geladen,
sondern beim ersten Ansehen («CacheFirst», höchstens 600 Einträge, also Platz für alle Breiten).
`CUTOUT_VERSION` bleibt `r9`: R10 fügt nur neue Dateinamen hinzu und überschreibt keine.

Offline (`mockups/r10-offline.spec.ts`, Ergebnis `r10/offline.json`): Übungsdatenbank einmal mit Netz
geöffnet (19 Bilder im Cache), dann Netz getrennt und neu geladen — 128 Einträge, alle 5 sichtbaren Bilder
aus dem Cache, Übungsdetail (A-/B-Skip) erreichbar, freies Training mit «92,5» × 5 erfasst und Pause mit
«Als Nächstes» angezeigt.

Breiten und Sprachen (`mockups/r9-breiten.spec.ts`): 12 Übersichten × 8 Sprachen × 360/390 px = 192
Ansichten, **kein Befund** (`r10/breiten.json`, Aufnahmen `r10/breiten/`). `checkLocale` für alle 7
Übersetzungen stimmig (neu: `lib.filter.{toggle,active,reset,remove,selfShort}`, `validation.notANumber`).

### 6. Prüfung

`npm run lint` grün. Volle Suite gegen den Endbau, Telefon, Tablet und Desktop in einem Lauf (30,8 min):
**6260 grün, 0 rot, 40 übersprungen** (nur andere Breiten). Danach neu hinzugekommen und auf drei Geräten
grün: «R10.5 Bildzuordnung» (`tests/exerciseImages.spec.ts`, 36 Fälle).

Offen: fachliche Freigabe aller 125 Motive (separat); drei zurückgestellte Motive (Foto oder
Schemazeichnung); `EX_STR_ACC_033` Name «Hip Thrust Maschine/Sissy Squat» passt nicht zum Inhalt
(Kabel-Beinbeuger) — in der Registry zu klären; Bildschirmleser und Systemschrift am echten Gerät.
