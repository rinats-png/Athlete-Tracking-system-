# R11.8 – UX/UI: Breiten, Sprachen, Darstellungsmodi, Bedienbarkeit

Stand: R11, Zweig `kydon-redesign`. Geprüft gegen den Produktionsbau (`VITE_TRAINING_PLAN=preview`).
Ein Redesign oder eine Änderung der visuellen Identität war ausdrücklich nicht Teil des Auftrags.
Behoben wurden nur Fehler: Überlauf, abgeschnittene Werte und zu kleine Trefferflächen.

## 1. Methode

**Automatische Abtastung** (`mockups/r11-ux.spec.ts`): Sie läuft über alle 66 statischen Routen mit Demobestand.
Je Ansicht misst sie:

- waagrechter Überlauf der Seite (`scrollWidth > clientWidth`)
- Bedienelemente und Text außerhalb des Bildschirms, ohne gewollte Querleisten
- abgeschnittener Text: Überlauf ohne Auslassungspunkte oder Zeilenbegrenzung
- Trefferflächen unter 24 × 24 px nach WCAG 2.5.8 (AA). Ausgenommen sind, wie in der Norm:
  - Links im Fließtext
  - Bedienelemente mit gleichwertiger Alternative
  - Kästchen, deren `<label>` die wirksame Fläche bildet
- Konsolenfehler und fehlgeschlagene Anfragen (Anfragen an Supabase zählen nicht, die Prüfumgebung hat kein Netz nach außen)

| Stufe | Breiten | Sprachen | Modus | Ansichten | Ergebnis |
|---|---|---|---|---|---|
| `breiten` | 320, 360, 375, 390, 412, 430, 768, 820, 1024, 1280, 1440, 1920 | de | hell | 792 | `design/redesign/r11/ux/breiten.json` |
| `sprachen` | 320, 390, 1280 | alle 8 | hell | 1.584 | `…/sprachen.json` |
| `dunkel` | 390 | de | dunkel | 66 | `…/dunkel.json` |

**Erfassen im Training** (`mockups/r11-erfassen.spec.ts`): Freies Krafttraining mit Kniebeuge.
Gemessen in fünf Lagen, jeweils hell und dunkel:

- hochkant: 320 × 640, 360 × 780, 390 × 844
- quer: 667 × 375, 844 × 390

Erfasst werden Trefferflächen im Satz-Log, die Sichtbarkeit von «Satz fertig» und die Zahl der Tipps je Satz.
Ergebnis: `…/ux/erfassen/messung.json` mit Aufnahmen.

## 2. Befunde und Behebungen

| # | Befund | Schwere | Ursache | Behebung | Prüffall |
|---|---|---|---|---|---|
| U1 | **Satz-Fokus: Die Last «100» erschien als «1»** (320–390 px) | **hoch**, Kernbedienung im Training | Zwei Felder nebeneinander. Neben den beiden 44-px-Knöpfen blieben ~21 px für eine Zahl in 40-px-Schrift. | In Spalten unter 14rem steht der Wert über den Knöpfen (Container-Abfrage). Die Schrift folgt der Spaltenbreite (28–40 px). Die Knöpfe bleiben ≥ 44 px. Ab etwa 430 px gilt die bisherige Anordnung. | `tests/workout.spec.ts` «R11.8 Satz-Fokus …» (320/360/390) |
| U2 | `/tagebuch` 36 px zu breit bei 320 px | mittel | Fallback-Breite 320 im Streifendiagramm weitete die Rasterspalte | `min-w-0` am Rasterelement | `horizontal-overflow.spec.ts` «R11.8 Tagebuch …» |
| U3 | Einzeln stehende Links nur 21–23 px hoch (Entwicklung, Kalender, Sportanalyse) | mittel | Textlink ohne Mindesthöhe | `inline-flex min-h-11` | «R11.8 einzelne Links …» |
| U4 | `/uebersicht` auf Niederländisch 43 px zu breit bei 320 px | mittel | «Wedstrijduithoudingsvermogen» in 22-px-Schrift ohne Umbruchstelle | `hyphens-auto [overflow-wrap:anywhere]` wie in ScreenHeader und Panel | «R11.8 Übersicht passt bei 320 px auch auf Niederländisch» |
| U5 | Landeseite zeigte den Rohschlüssel `legal.imprint.title` | mittel (Regel 10) | Text kam erst mit den nachgeladenen Bildschirmen | Kernschlüssel `welcome.legalImprint` in 8 Sprachen | `legal.spec.ts` (de, en) |

Vorher/Nachher: `design/redesign/r11/ux/vorher-nachher/`
(`satzfokus-360-vorher/nachher`, `satzfokus-320-nachher`, `uebersicht-nl-320-vorher`).

## 3. Was ohne Fehler blieb

- **Breiten:** Nach U2/U3 gibt es keinen Überlauf und nichts außerhalb des Bildschirms.
  Abgeschnittener Text kommt in keiner der 792 Ansichten vor.
- **Sprachen:** Nach U4 gibt es keinen bleibenden Überlauf.
  - `/verlauf` auf Französisch und Norwegisch meldete bei 320 px einmal 28 px. Ursache war die Bildleiste mit den letzten Tests, die gerade lud.
  - Nach dem Laden ist die Seite genau 320 px breit. Die Leiste ist eine gewollte Querleiste.
  - Keine abgeschnittenen Texte in 1.584 Ansichten.
  - `checkLocale` ist für alle 7 Übersetzungen vollständig.
- **Dunkel:** Gleiches Bild wie hell. Die Kontraste prüfen bestehende Fälle (`a11y.spec.ts`, `design-system.spec.ts`).
- **Konsole:** Gemeldet wurden nur `ERR_ABORTED`. Sie entstanden, weil der Bau während der Abtastung neu geschrieben wurde. Es ist kein Fehler der App.
- **Trefferflächen < 24 px:** Alle verbleibenden Meldungen sind Ausnahmen nach WCAG 2.5.8:
  - Kästchen mit 44 px hohem Label: Diagnostik, Erinnerungen, Profil, Uhr, Mehr, Wochenbericht
  - Links im Fließtext der Rechtsseiten und Quellen
  - die Muskelkarte: Die Balkenliste direkt darüber zeigt dieselben Werte und ist bedienbar
  - Die Abtastung zählt diese Fälle seit dieser Runde richtig.
  - Neuabtastung in R11.13 mit dieser Zählung: 82 Meldungen statt 119. Keine Konsolenmeldung mehr.
  - Übrig sind Quellenangaben in Listen (Ernährung, Fuel) und Eingabefelder mit 15–19 px Höhe auf
    /cockpit, /ernaehrung, /fuel, /profil, /tagebuch, /gesundheit und /verlauf/erinnerungen.
  - Stichprobe bei 320 px mit Demodaten, nach vollständigem Laden: Auf /profil, /tagebuch, /fuel
    und /cockpit liegt kein Eingabefeld unter 24 px. Kästchen sitzen in Labels mit 44–102 px Höhe.
  - **Nachtrag R12.0, Ursache gefunden:** Die Abtastung hat bei Feldern mit `<label for>` nur das Label gemessen,
    nicht das Feld selbst. Alle Feldmeldungen betreffen 44 px hohe Felder mit 15–19 px hoher Beschriftung.
    Es waren also Fehlalarme. Die Abtastung wertet jetzt die größere der beiden Flächen.
  - Die Quellenlinks in den Listen von Fuel waren dagegen wirklich nur 14 px hoch, mit 2 px Abstand.
    Sie sind jetzt mindestens 24 px hoch, mit Prüffall in `horizontal-overflow.spec.ts`.

## 4. Erfassen im Training

| Lage | Überlauf | «Satz fertig» sichtbar | Größe «Satz fertig» | Tipps je Satz mit vorbelegten Werten |
|---|---|---|---|---|
| 320 × 640 | 0 | ja | 248 × 64 | 1 |
| 360 × 780 | 0 | ja | 288 × 64 | 1 |
| 390 × 844 | 0 | ja | 318 × 64 | 1 |
| 667 × 375 (quer) | 0 | ja | 587 × 64 | 1 |
| 844 × 390 (quer) | 0 | ja | 764 × 64 | 1 |

- Für einen Satz mit vorbelegter Last und Wiederholungszahl genügt **ein Tipp**.
  Je ±-Schritt kommt ein Tipp dazu, die Knöpfe sind ≥ 44 × 44 px. Ein Feld kann man auch direkt antippen und tippen (Dezimalkomma de-DE, R10.3).
- Die Satz-Menüs (`setlog-menu-*`) sind 36 × 44 px: über der AA-Grenze von 24 px, unter dem Komfortziel von 44 px.
  In der Satzliste sind sie Nebenfunktionen. Belassen, weil eine Verbreiterung bei 320 px die Spalten für Last, Wdh. und RIR verengt.
- Die Satzzeilen der Liste sind bei 320 px 44 px hoch und je Feld etwa 51 px breit.
  Werte bis 4 Zeichen passen; erfasst wird ohnehin über den Satz-Fokus oben.
- **Offen, Gestaltungsfrage (nicht geändert):** Auf 360 × 780 liegt die Eingabezeile des Satz-Fokus beim Start der Einheit unter der Navigationsleiste.
  Davor stehen das Heldenbild der Einheit und der Kopf des Satz-Logs. Man muss einmal scrollen.
  Vorschlag: Während einer laufenden Einheit den Satz-Fokus beim Start in den Blick scrollen oder den Kopf verkleinern.
  Beides verändert das Erscheinungsbild der Trainingsansicht und braucht daher eine Freigabe.

## 5. Barrierefreiheit (Stand)

Bestehende Prüffälle, in R11 grün:

- `a11y.spec.ts` und `a11yStruktur.spec.ts`: Überschriften, Orientierungspunkte, Namen der Bedienelemente, Sprunglink
- `touch-targets.spec.ts`: Trefferflächen der Hauptbedienung
- `design-system.spec.ts`: Kontraste der Tokens hell und dunkel

Zusätzlich:

- **Textvergrößerung (WCAG 1.4.4/1.4.10):** 200 % Zoom auf einem 640-px-Gerät entspricht einer Breite von 320 CSS-px.
  Die 320-px-Stufe deckt das ab und ist frei von Überlauf.
  Die Systemschriftgröße (Android «Schriftgröße», iOS «Dynamischer Typ») wirkt im Browser unterschiedlich.
  Sie wird am echten Gerät geprüft: `echtgeraete-pruefplan.md`, Abschnitt L.
- **Bewegung:** `prefers-reduced-motion` wird beachtet. Die Abtastung lief damit.
- **Bildschirmleser:** Die Struktur ist automatisch geprüft. Ein Durchgang mit TalkBack und VoiceOver steht aus (Echtgerät).

## 6. Offen

- Gestaltungsfrage Satz-Fokus beim Start (§4), Freigabe nötig.
- Echtgeräte: Systemschriftgröße und Bildschirmleser (`echtgeraete-pruefplan.md`, Abschnitt L).
- Muttersprachliche Abnahme der Übersetzungen (`offene-entscheidungen.md` B4). Die Abtastung prüft nur die Darstellung, nicht die Sprache.
