# Designsystem KYDON (Marke 17B)

Verbindlich für alle Ansichten. Grundlage ist allein der freigegebene Originalentwurf (Marke 17B); seine Bilder liegen privat
beim Betreiber und nie im Repository. Die Werte hier stammen unmittelbar aus dem Gestaltungskit dieses Entwurfs. Bei
Widerspruch geht dieses Dokument [17B-UMSETZUNG.md](17B-UMSETZUNG.md) und [REGELN-13.md](REGELN-13.md) vor.

Vorrang: Entscheide des Betreibers, Originalentwurf, Designauftrag, dieses Dokument, bestehende Umsetzung (nur Technik).
Gemeinsame Bausteine und `src/styles/theme.css` ändert nur der Designsystem-Auftrag. Fehlt etwas: lokal bauen und melden.

## 1. Grundsätze

- **Grösse wie im Entwurf.** Bei 390 px Breite gelten die Masse unten genau. Die frühere Umsetzung war durchgehend zu gross;
  dadurch passte zu wenig in den ersten Bildschirm. Nicht «zur Sicherheit» vergrössern.
- **Ziel ab 44 px, sichtbar oft kleiner.** Der Unterschied ist durchsichtige Trefferfläche (Kopfzeile, Umschalter).
- Jede zentrale Ansicht beantwortet: Wo stehe ich, wie habe ich mich entwickelt, was heisst das, was kommt als Nächstes.
- Eine Haupttaste je Ansicht. Eine Bildkarte oben, sonst Karten und Zeilen. Keine Karte in einer Karte, keine Zierrahmen.
- Limette ist Aktion auf Dunkel, Waldgrün Aktion auf Hell. Nie Lila, Pink, neue Blautöne, Lichtwellen.
- Der Testname steht einmal je Ansicht. Kein Fülltext («Relevante Krafttests»), höchstens Testbeispiele.

## 2. Farben (`theme.css`)

| Rolle | hell | dunkel | Variable |
|---|---|---|---|
| Grund | `#F4F5EF` | `#0E1915` | `--plane` |
| Schein oben rechts | `#DCEFD9` | `#203A2B` | `--k-shade-glow` in `--atmo` |
| Karte | `#FFFFFF` | `#192A22` | `--surface`, `.panel` |
| Leise Fläche, Symbolgrund | `#E8EEE6` | `#243E30` | `--k-faint`, `--accent-quiet` |
| Bahn des Umschalters | `#EBEEE6` | `#22352C` | `--segment-track` |
| Schrift, Titel | `#142B22` | `#F4F7F0` | `--ink`, `--title` |
| Nebentext | `#58695F` | `#B6C8BC` | `--ink-secondary`, `--ink-muted` |
| Kennung, Link, Zeichen, Haupttaste | `#116640` | `#BAFB87` | `--accent`, `--accent-text`, `--k-action` |
| Limette auf dunkler Karte | `#BAFB87`, Schrift `#123827` | gleich | `--k-lime`, `--k-lime-ink` |
| Trennlinie | `#E4E9E2` | `#33463B` | `--line` |
| Wertkarte | `#10392C` mit Schein `#265A42` | gleich | `--k-deep-field` |
| Fortschritt | `#25A564` | gleich | `--k-progress` |
| Hinweis | `#FFF1D9` / `#644013` | `#453621` / `#FFE4B6` | `--k-tone-note` |
| Abbruch, Gefahr | `#FBE6E2` / `#7A1F22` | `#4A2526` / `#FFD3CC` | `--k-tone-stop` (abgeleitet) |
| Messstand | `#48A974`, `#B9C6BD`, `#EDA154` | mittlerer Ton `#7F9085` | `--k-meter-*` |

Gerechnet: Alle Schriftrollen erreichen auf Grund, Karte und leisen Flächen mindestens 4,5:1. Verläufe gibt es nur als Schein
im Grund, in der Wertkarte und als Schleier auf Bildern. Glas nur beim Etikett auf Fotos.

## 3. Schrift

Inter. Die Klassen stehen in rem und wachsen mit der Grundschrift. Breit gilt ab 1024 px.

| Klasse | Telefon | breit | Einsatz |
|---|---|---|---|
| `.eyebrow` | 11 px, 750, Versalien | gleich | Kennung mit Strich |
| `.k-h1` | 30 px, 730 (320 px: 26) | 44 px | Seitentitel (`ScreenHeader`) |
| `.k-h2` | 20 px, 690 | gleich | Titel in einer Karte |
| `.section-title` | 18 px, 690 | 21 px | Abschnitt zwischen Karten |
| `.k-h3` | 15 px, 650 | 17 px | Zeile, Kachel, kleine Karte |
| `.k-text` | 14 px | 16 px | Lauftext |
| `.k-small` | 12 px | 14 px | Nebentext; darunter nur Leiste und Achsen |
| `.k-wert` | 32 px; `sm` 25, `giant` 50 | `giant` 65 | Messwert, Einheit klein daneben |

## 4. Masse

| | Telefon | breit |
|---|---|---|
| Seitenrand (`--k-gutter`, auch für randlose Leisten: `-mx-[var(--k-gutter)]`) | 18 px | 24 px |
| Abstand zwischen Karten / Kacheln | 12 / 10 px | 16 / 16 px |
| Abschnittstitel: davor / danach | 21 / 11 px | 23 / 11 px |
| Innenabstand Karte / Zeilenkarte / Bildkarte | 17 / 3 × 15 / 18 px | 23 / 6 × 20 / 27 px |
| Radius Karte / Kachel / Feld / Listenbild | 23 / 20 / 16 / 14 px | gleich |
| Kopfzeile / Leiste | 66 / 73 px | 90 px / – |
| Bildkarte / flach / Kachel | 214 / 156 / 131 px | 350 / 230 / 182 px |
| Haupttaste / Taste in Bildkarte | 49 / 44 px | gleich |
| Umschalter | 44 px, Segment sichtbar 36 px | gleich |
| Zeile | ab 64 px, mit Bild 74 px | ab 82 px |

Schatten: `--elev-1` (0 3 14 px, 2 %) für Karten, `--elev-3` nur für Blätter und Menüs.
Breiten: eine Spalte bis 759 px, ab 1024 px echte Spalten. Geprüft wird von 320 bis 1920 px.

## 5. Bausteine (`src/components/ui`)

| Baustein | Datei | Einsatz |
|---|---|---|
| `Panel`, `PanelHeader` | `Panel.tsx` | helle Karte |
| `PhotoHero` (`short`), `PhotoTile` | `PhotoHero.tsx` | Bildkarte mit einer Taste; Bildkachel. Bild über `motiv={motivFuer({ …, ansicht })}` aus `src/data/motive.ts` |
| `SportHero` | `SportHero.tsx` | Bildkarte der Sportart: freigegebenes Foto, sonst vorhandenes Motiv |
| `MotivImage` | `CoverImage.tsx` | Bild aus `motive.ts`; auch in `PhotoCard` (`motiv`) |
| `MetricCard`, `MetricValue`, `DeepCard` | `DeepCard.tsx` | dunkle Wertkarte: Wert, Änderung, Deutungssatz (`statement`), Verlauf |
| `StatusPill` | `DeepCard.tsx` | Etikett `ok`, `note`, `stop` |
| `ResultRow`, `Row`, `RowGroup` (`inset`) | `Row.tsx` | Ergebniszeile (zwei Textzeilen), Zeile, Liste in einer Karte |
| `Stat`, `IconTile`, `Disclosure` | `Row.tsx` | Kennzahl, Symbolkachel, Aufklapper |
| `Tabs` | `SegmentedControl.tsx` | Reiter mit eigener Tafel (Entwicklung, Ziele, Vergleich) |
| `SegmentedControl` | `SegmentedControl.tsx` | Darstellung derselben Daten wechseln |
| `ProgressCard`, `ProgressBar`, `StatusMeter` | `Progress.tsx` | Kerntests 5 / 6; Messstand mit drei Zählern in EINER Karte |
| `NumberField`, `DurationField` | gleichnamig | Messwerteingabe mit Prüfung, Gestalt wie `FieldCard` |
| `TrendChart` (`compareWith`) | `charts/TrendChart.tsx` | Verlauf; markiert das verglichene Punktepaar samt Datum |
| `Button` | `Button.tsx` | `primary`, `secondary` (= `outline`), `danger`, `ghost` |
| `ActionArea` | `ActionArea.tsx` | Aktionsfläche im Fluss, `before` für Pflichthinweise |
| `TextFieldCard`, `SelectFieldCard`, `FieldCard`, `SearchField` | `FieldCard.tsx` | Felder; `before`/`after` für Minus und Plus |
| `Notice`, `SafetyBlock` | `Notice.tsx` | Hinweis; Sicherheitsblock |
| `EmptyState`, `LoadingState`, `ErrorState` | `EmptyState.tsx` | leer, lädt, Fehler |
| `ScreenHeader` (`sub`) | `features/shared/ScreenHeader.tsx` | Kennung, Titel, kurze Angabe |
| `BrandMark` | `kydon/BrandMark.tsx` | Signet und Wortmarke, Originalzeichnung |

## 6. Regeln für Verhalten

1. **Nichts verdeckt Bedienelemente.** Aktionsflächen liegen im Inhaltsfluss, direkt nach den Eingaben. `fixed` und `sticky`
   nur für Kopfzeile, Leiste und Blätter. Prüfen bei 320 × 568, 130 % und 200 % Grundschrift und offener Tastatur, dass die
   Mitte jedes Feldes und jeder Taste nach dem Hinscrollen getroffen wird (`elementFromPoint`).
2. **Sicherheit bleibt offen.** `SafetyBlock` ist nicht aufklappbar und steht vor dem Start. Kritisches zuerst, wortgleiche
   Sätze einmal; der Wortlaut ändert sich nicht.
3. **Aktive Person** ist im Profilwechsel immer lesbar: höchstens zwei Zeilen, Umbruch nur zwischen Wörtern.
4. **Farbe trägt nie allein.** Zahl, Wort oder Zeichen steht dabei. «Besser» nur aus `src/domain/change.ts`.
5. Bilder kommen aus `motivFuer(…)` ([BILDREGISTER.md](BILDREGISTER.md)); `MotivImage` reicht `srcSet`, Zuschnitt und
   Alternativtext durch. Ohne Freigabe bleibt die grüne Fläche, nie ein fremdes Motiv. Schrift steht auf dem Schleier. Je
   Fähigkeit ein klar anderes Motiv. Nach der Freigabe erscheint das Foto ohne Umbau der Ansicht.
6. Bewegung 150 bis 300 ms, nur `transform` und `opacity`; bei «Bewegung reduzieren» aus.
7. Lange Wörter trennen (`hyphens-auto`), nie abschneiden; Messwerte nie umbrechen.

## 7. Dokumentierte Abweichungen vom Entwurf

| Abweichung | Grund |
|---|---|
| Kennung 11 statt 10,5 px | Lesbarkeit |
| Ziele 44 px bei sichtbaren 36 px in der Kopfzeile | Bedienung |
| Felder mit Rahmen (3:1), Eingabe 16 statt 14 px | WCAG 1.4.11; kein Zoom unter iOS |
| Punkte in Zählerfarbe unter dem Messstand | Balken ohne Farbe verständlich |
| Zusätzlicher leichter Schleier hinter der Schrift auf Bildern | Kontrast auch auf hellen Fotos |
| Zeichen am Abbruch-Ton (rot) | im Entwurf nicht vorhanden, Sicherheit |

## 8. Offen

- Fotos: Die App hat noch keine freigegebenen Sportfotos wie im Entwurf; bis dahin vorhandene Motive oder die grüne Fläche.
- `src/lib/performanceCard.ts` (geteilte Bildkarte) zeichnet noch mit den alten Farbwerten.
- Bestehende Ansichten nutzen teils noch eigene Schriftgrössen; sie werden je Ansicht umgestellt.
