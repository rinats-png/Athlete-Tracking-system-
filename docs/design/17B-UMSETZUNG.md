# Marke 17B – Umsetzung in der App

> **Masse, Farben und Bausteine sind abgelöst durch [DESIGN.md](DESIGN.md).** Bei Widerspruch gilt DESIGN.md.

Stand: 22.12.2026. Grundlage sind sechs verbindliche Produktvorschauen (Start, Messung, Diagnostik, Vergleich, Leistungsprofil, Coach). Die Bilder liegen bewusst nicht im Repository; hier stehen ihre Werte in eigenen Worten. Zahlen und Namen in den Vorschauen sind Beispiele und keine Inhalte der App.

Vorrang: Wo eine Vorschau einer harten Regel widerspricht (keine Referenz ohne Quelle, keine Einstufung ohne Messfehler, Kontrast AA, Ziele ab 44 px), gilt die Regel. Solche Stellen sind unten mit «Abweichung» markiert.

## 1. Farben

Gemessen bei 390 px Breite, hell. Dunkel gibt es in den Vorschauen nicht; die Werte sind abgeleitet.

| Aufgabe | Vorschau hell | App hell | App dunkel | Rolle |
|---|---|---|---|---|
| Grund | `#F4F4EF`, grüner Schimmer oben rechts `#DFECDC` | gleich | `#101813`, Schimmer `rgb(40 92 62 / .3)` | `--plane`, `--atmo` |
| Karte | `#FEFEFD` | gleich | `#17211B` | `--surface`, `.panel` |
| Schrift | `#202924` | `#212A25` | `#F1F4EF` | `--ink` |
| Nebentext | `#667269` | `#47524B` / `#59655E` (Abweichung, AA auf allen Flächen) | `#D8E0DA` / `#ADBAB1` | `--ink-secondary`, `--ink-muted` |
| Kennung | `#527161` | `#4C6A5A` (Abweichung, AA) | `#A9C9B4` | `--eyebrow` |
| Link, Wert, aktiver Bereich | `#147643`, `#078644` | `#146F40` | `#ABEB8A` | `--accent-text` |
| Haupttaste auf hellem Grund | `#176A45`, Schrift weiß | gleich | Limette mit dunkler Schrift | `--k-action` |
| Haupttaste auf dunkler Karte | `#B8F791`, dunkle Schrift | Limettenverlauf | gleich | `--k-action` in `.deep-card`, `.measure-hero`, `.photo-card` |
| Wertkarte | `#143C30` | `#153D30` | `#17382B` | `--k-deep`, `.deep-card` |
| Fortschritt | `#1A9C59` auf `#E8EEE8` | gleich | `#6FD391` auf 12 % Weiß | `--k-progress`, `--k-progress-track` |
| Umschalter | Bahn `#E5E9E1`, Segment weiß | gleich | Bahn 10 % Weiß, Segment weiß | `--segment-track`, `--segment-on` |
| Hinweis bestätigend | `#E4EEDF` | gleich | `#1B3427` | `--k-tone-ok` |
| Hinweis warnend | `#FFF0D9` / `#73491C` | gleich | `#3A2D16` / `#F4D49A` | `--k-tone-note` |
| Trennlinie | `#DFE4DC` | `#E1E5DD` | `#2E3D33` | `--line` |

Kein Lila, kein Pink. Auf einem Grund steht nie mehr als eine Aktionsfarbe.

## 2. Schrift

Inter (lokal, OFL). Eine Familie für alles, Zahlen mit festen Ziffernbreiten.

| Aufgabe | Wert |
|---|---|
| Kennung über dem Titel | 11 px, 700, Versalien, Laufweite 0,14 em (`.eyebrow`) |
| Seitentitel | 32 px, ab 640 px 40 px, 700, Laufweite −0,035 em |
| Titel der Bildkarte | 24–32 px, 700 |
| Abschnittstitel | 21 px, 700, −0,025 em (`.section-title`) |
| Kartentitel | 17 px, 700 |
| Zeilentitel / Unterzeile | 16 px, 600 / 13 px |
| Messwert | rund 52 px, 700; Einheit halb so groß |
| Leiste | 10–11 px, aktiv 600 |

## 3. Maße und Formen

- Seitenrand 20 px, Kartenabstand 12 px, Innenabstand der Karten 18 px.
- Rundungen: Karte 24, Bildkarte 32 (Vorschau rund 24–28), Listenbild 14, Tasten und Etiketten als Pille.
- Schatten weich und grün getönt, höchstens drei Stufen. Keine Glasfläche ohne Inhalt dahinter.
- Haupttaste 48–52 px hoch, auf dem Telefon über die ganze Breite, wenn sie allein steht; die zweite Möglichkeit darunter als Textlink.
- Umschalter: Bahn mit 4 px Innenabstand, gleich breite Segmente. Abweichung: 52 statt 43 px hoch, damit jedes Segment 44 px erreicht.

## 4. Bausteine

| Baustein | Ort | Regel |
|---|---|---|
| Taste | `components/ui/Button.tsx`, `.k-action` | `primary` nur einmal je Bildschirm |
| Liste | `components/ui/Row.tsx` | `RowGroup flat` für Bildlisten direkt auf dem Grund, ohne `flat` für Kennwerte und Einstellungen in einer Karte |
| Listenbild | `RowThumb`, `testThumbImage` | 66 × 53 px, kleine Fassung aus `public/testbilder/klein`; ein Test zeigt in Listen nie das Motiv eines anderen Tests |
| Umschalter | `components/ui/SegmentedControl.tsx` | wechselt die Ansicht derselben Daten, nie die Seite |
| Zeilensymbol | `RowThumb` mit Symbol | 44 × 44 px, leise grüne Fläche `--accent-quiet` |
| Bildkarte | `MeasureHero`, `PhotoCard` | Schrift immer auf dunklem Verlauf, auch ohne Bild lesbar |
| Wertkarte | `.deep-card` | ein Messwert mit Einheit, Verlauf und Messunsicherheit |
| Perzentilband | `.percentile-track` | nur mit belegter Vergleichsgruppe; die Zahl steht immer als Text daneben |

## 5. Navigation

Die Vorschau zeigt Übersicht, Messen, Leistungsprofil, Entwickeln. Die App hat dieselben vier Bereiche in dieser Reihenfolge.

- Der Plus-Knopf saß früher in der Mitte der Leiste. Er steht jetzt auf jeder Breite in der Kopfzeile neben der Suche; seine Aktionen sind unverändert.
- Das Profil steht als Kürzel oben rechts und führt über «Mehr» zu allen weiteren Bereichen.
- Trainer (Leiste): Heute, Athleten, Test, Team, Profil. Der Testtag ist damit einen Tipp entfernt statt zwei. Planung bleibt über die Schnellaktionen und «Mehr» erreichbar.
- Ab 1024 px trägt die Kopfzeile die Bereiche mittig als Text, darunter eine feine Linie.
- Ohne Trainingsbereich ersetzt «Profil» den Bereich «Entwickeln».

## 6. Diagramme

- Linie 3 px, Punkte rund 4,5 px Radius, gestrichelte Hilfslinien, Zeitachse mit Datum.
- Einheit steht am Wert, die Richtung («weniger ist besser») in Worten daneben.
- Eine Veränderung heißt nur dann besser oder schlechter, wenn sie den Messfehler übersteigt (`src/domain/change.ts`). Sonst steht «im Messfehler» oder «Messfehler unbekannt».
- Die Formvorhersage zeigt ihr volles Band als Fläche. Das Band ist auffälliger als die Mittellinie.

## 7. Zustände

- Leer: sagt, was zu tun ist, und trägt eine eigene Taste.
- Kein geprüfter Vergleich: warnende Hinweiskarte statt eines leeren Bandes.
- Fehler: Text und Symbol, nie Farbe allein.
- Fokus: 3 px Ring in `--focus`.

## 8. Stand der Ansichten

Stand 23.12.2026. `src/App.tsx` bindet 98 Bausteine ein, davon sind vier keine Ansicht
(Konto-Anbindung, Abo-Anbindung, Sperre, Schalter des Vorspanns): 94 Ansichten.
79 sind einzeln umgebaut, 15 tragen Farben, Schrift, Karten und Navigation aus den gemeinsamen Bausteinen.

| Zweig | Ansichten | Stand |
|---|---|---|
| `cloud/s-design-fundament` | Farben, Schrift, Tasten, Listen, Umschalter, Kopfzeile, Leiste | in `cloud/integration` |
| `cloud/s-design-konto` | Start, Einstieg, Anmeldung, Training, Uhr, Tagebuch, Gesundheit, Ernährung, Profil, Einstellungen | gebaut, Nachprüfung läuft |
| `cloud/s-design-messen` | Messen, Testkatalog, Testdetail, Durchführung, Termine, Beobachtung | gebaut, zweite Nachprüfung mit Befunden, in Korrektur |
| `cloud/s-design-coach` | Trainer-Start, Personen, Testtag, Gruppentest, Kiosk, Athletenvergleich, Berichte | gebaut, Korrekturen in Nachprüfung |
| `cloud/s-design-profil` | Ergebnis, Verlauf, Vergleich, Leistungsprofil, Diagnostik | gebaut, Nachprüfung mit Befunden, in Korrektur |

Nur über gemeinsame Bausteine: Community, Jahresrückblick, Teambeitritt, Team, Fuel, Hinweise, Vorspann, Mehr,
Laufanalyse, Plan wählen, Echtgeräte-Prüfmodus, Läufe, Check-in, Kalibrieren, Kamera zählt.

«Gebaut» heißt mit den Prüffällen des Pakets geprüft, nicht abgenommen. Übernommen wird erst nach abgeschlossener Gegenprüfung.

### Nachtrag 23.12., Gesamtstand `cloud/s-design-basis12`

Die Zweige der Tabelle sind hier zusammengeführt. **94 Ansichten: 79 einzeln gebaut, 15 über gemeinsame Bausteine, abgenommen 0; offen ist die unabhängige Gesamtprüfung.**

- Voller Telefonlauf auf `9846bc26`: 8 von 10 Teilen grün, drei Fälle rot (Hantelweg-Video, Strain-Rundung, Sprachdatei-Abbruch).
- Reflow bei 320, 390, 768 und 1440 px hell und dunkel (feste Adressen): kein seitlicher Überlauf.
- Abschnittsnummern im Bericht und Ergebnis-Skala jetzt mindestens 12 px. In der Skala steht der eigene Wert unter der Achse, die Gruppenmitte eine Zeile höher.
- Offen: Lauf im Profil desktop, Ansichten mit Platzhalter-Adresse, die im Alltag nur mit Daten erreichbar sind.


## 098 Trainerstart: Abweichungen vom Entwurf

- Trainerfoto und Motive der Kacheln fehlen (Bildregister: Rechte offen); dort steht die neutrale Fläche.
- Die Kopfzeile zeigt den Namen der aktiven Person statt nur des Kürzels; die Auswahl ist ein Blatt.
- Unter dem Messstand steht sichtbar «Kein Urteil über eine Person»; dazu das ⓘ mit der Erklärung.
- Die Begrüssung erscheint ab 900 px Höhe oder auf breiten Schirmen, sonst gingen die Kacheln unter die Leiste.
- Am niedrigen Telefon steht nur der dringendste Fall, die Zahl der Markierten neben dem Titel.
- Ohne Scrollen sind die Kacheln bei 390 × 844 und 100 % Schrift geprüft, nicht bei 320 × 640 oder 130 %.
