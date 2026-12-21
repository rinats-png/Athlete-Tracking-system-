# KYDON Website

Eigenständige Website (Vite, ohne Framework), unabhängig von der App im
Wurzelverzeichnis. Redesign nach den Referenzen 63461/63462 wie die App
(`docs/redesign.md`): Sand bzw. Graphit, Glasflächen, breite Bühne mit ruhigen
Glasbögen, Inter; das Rauschband bleibt der wiederkehrende Baustein. **Preise stehen nur in der App**; der Abschnitt «Kosten» nennt nur,
was der kostenlose Kern und die Stufen enthalten (`src/data/pricing.ts`).

    npm install
    npm run dev       # lokal
    npm run build     # -> dist/

Umgebungsvariablen beim Bauen:

- `VITE_APP_URL`   Ziel von «Zur App» (Standard: https://kydon.app)
- `VITE_MERCH_URL` Ziel von «Wear the New Era». Leer: der Knopf zeigt «Bald verfügbar».

## Design: woher was kommt

| Website | App |
|---|---|
| Farben hell/dunkel (`src/style.css`, `:root`) | `src/styles/theme.css` |
| `.scope-dark` (Training, Leitstand, Kosten, Schluss immer dunkel) | `.scope-dark` (Session Player) |
| `.slab` (dunkle Bereiche als eigene Tafel: auf Sand Graphit, auf Graphit eine Ebene tiefer, Lichtkante variabler Stärke, lokale Lichter Grün/Bordeaux, räumlicher Schatten; `.slab--wave` mit grüner Welle) — R6 | Glas und Wellen aus `src/components/kydon/` |
| Landschaft im Hero und im gezeichneten Telefon (`--land`, Foto des Modus als Hintergrund, nur eines wird geladen): `src/assets/landschaft-hell.webp` (= App `landschaft-hell-a`), `landschaft-dunkel.webp` (= App `landschaft-dunkel-b`) | `src/assets/foto/` |
| Bildmarke `public/favicon.svg` und `apple-touch-icon.png`: Messkurve in der gerundeten Ink-Kachel; Strich hell grüner, dunkel gelber Aktionsverlauf | `src/components/kydon/BrandMark.tsx`, `public/favicon.svg` |
| `.band-row`, `.legend` (Rauschband: schraffierter Messfehler, Punkt gefüllt = besser, hohl = im Rauschen, gestrichelt = unbekannt, orange = schlechter) | Veränderungskarten, `src/domain/change.ts` |
| `.axes` (Profil, schraffiert = keine belegte Referenz) | Leistungsprofil |
| Inter (lokal, `@fontsource-variable/inter`), normale Großschreibung, halbfett; Knöpfe als Pille mit Aktionsverlauf | `ScreenHeader`, Knöpfe der App |

Die App-Ansichten («Heute» im Telefon, Trainingsblock, Leitstand) sind
gezeichnet, keine Bildschirmaufnahmen: Beispielwerte einer erfundenen
Athletin und eines erfundenen Kaders, alle Texte in den 8 Sprachdateien
(`ui.*`, `rb.*`, `pf.*`, `dash.*`). Dekorative Ansichten sind für
Screenreader ausgeblendet.

## Bilder und Film

- **Testbilder** `public/bild/`: verkleinerte Kopien aus `public/testbilder`
  der App (CMJ, Griffkraft, Sprint, SJFT, Yo-Yo, Standweitsprung, Übungen).
- **Fotos** `public/foto/` (640 und 1024 px) und `public/foto/thumb/` (96 px).
  Sportmotive hell/dunkel `public/sport/`.
- **Erklärfilm** `public/film/` («Besser – oder Messschwankung?», 60 s, nur auf der
  deutschen Seite): Untertitel eingebrannt, zusätzlich als WebVTT; bei
  `prefers-reduced-motion` lädt die ruhige Fassung. `preload="none"`: der Film
  lädt erst beim Abspielen.

## Produktaufnahmen (Abschnitt «Aus der App», `#app`)

Echte Bildschirme der App, je Ansicht hell und dunkel; sichtbar ist die des
Modus, die andere lädt nicht (`loading="lazy"` + `display: none`).

| Datei in `public/produkt/` | Ansicht der App | Zustand |
|---|---|---|
| `heute-hell.webp`, `heute-dunkel.webp` | «Heute» (`/`) | Demobestand, oben |
| `satz-hell.webp`, `satz-dunkel.webp` | Training, laufender Satz | fortgeschrittener Satz |
| `woche-hell.webp`, `woche-dunkel.webp` | Coach · Woche (`/woche`) | oben |

**Zwischenstand:** die Dateien sind vorläufig aus `design/redesign/nachher/`
(R3, vor der R6-Verfeinerung, 390 × 844 bei 1×). Nach Abschluss von R6
werden sie durch aktuelle Aufnahmen ersetzt: gleiche Dateinamen, Hochformat
390 : 844, am besten 780 × 1688 (2×), WebP Qualität ~84, ohne Statusleiste
des Geräts. Markup und Texte (`shots.*` in allen 8 Sprachen) bleiben gleich;
ein anderes Seitenverhältnis braucht `width`/`height` im Markup und
`aspect-ratio` in `.shot__frame`.

## Prüfen

Kein eigenes Testpaket. Geprüft wird mit Playwright gegen `dist/`
(Bildschirmaufnahmen 1440 und 390 px, hell und dunkel; Kontrast, Überlauf,
Alternativtexte, Bedienelemente ≥ 44 px, Tastaturreihenfolge).

## Marke KYDON Motion 17B

- Originale: `landing/brand/17b/` (unverändert). Verbindlich für die Website: `logo.svg` (gestapelt, Hero), `signet.svg` (Zeichen), `wortmarke.svg` (Schriftzug). Quelle: `landing/public/brand/17b/`.
- Kopfzeile und Fußzeile: Signet und Wortmarke nebeneinander, Seitenverhältnis erhalten, kein Schriftersatz. Der zugängliche Name steht einmal pro Lockup.
- Favicon: `public/favicon.svg` aus dem unveränderten Signet, quadratisch ausgeschnitten. Touch-Icon `public/apple-touch-icon.png` (180 px) und Social-Bild `public/og-image.png` (1200 × 630) aus den Originaldateien gerendert.
- Social-Preview braucht eine absolute Adresse. Die endgültige Domain ist noch offen: beim Bauen `VITE_SITE_URL=https://…` setzen. Ohne Angabe entfallen `og:image`, `og:url` und `twitter:image` (Warnung im Build).
