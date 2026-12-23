# Leistungsprofil ohne Fremdvergleich — Bestand und Entwurf

Stand: 23. Dezember 2026, Zweig `cloud/b-profil`. Auftrag:
`docs/masterauftraege/08-BETREIBERENTSCHEIDUNGEN-2312.md`, Abschnitt 1 Nr. 6 und
Abschnitt 2. **Nicht abgenommen.**

## 1. Was an einer Einstufung hängt und heute ohne sie dasteht

Ausgangslage: Kein Test ergibt zurzeit eine Einstufung (`score` je Achse ist null).

| Stelle | Ohne Einstufung heute | Mit dem Einbau aus Abschnitt 3 |
|---|---|---|
| Profil: Netzdiagramm | nur ein Hinweistext | wählbare Bezugsgrösse, Entwicklung vorausgewählt |
| Profil: Dimensionen, Stärke, Lücke | «keine Referenz», «nicht ermittelbar» | unverändert, dazu die drei Schwerpunktlisten |
| Analyse | «Potenzial» ist die erste nicht gemessene Achse | dazu Schwerpunkte |
| Übersicht: Hebel | leer | Schwerpunkte, kurz |
| Übersicht: Kugel (`PerformanceOrb`) | **gefüllte Fläche** durch alle Achsen auf gleichem kleinem Radius | unverändert, siehe Abschnitt 5 |
| Bericht | leeres Netz, keine Stärken und Begrenzer | Abschnitte Entwicklung und Ziele |
| Gruppen-Heatmap | alle Zellen «ohne Referenz», keine Muster | Umschalter Vergleich, Entwicklung, Ziele |
| Trainerliste, Trainersignale | kein Gesamtwert, kein Begrenzer | nicht bearbeitet |
| CSV-Export | Spalten zum Rang leer | nicht bearbeitet |
| Teilbild im Jahresrückblick (`performanceCard`) | Netz ohne Werte | nicht bearbeitet |
| Trainingsschwerpunkte, Planvorschau, nächster Test | greifen auf Lücken zurück, die es nicht gibt | nicht bearbeitet |

Die Zeilen ohne «Profil», «Analyse», «Übersicht», «Bericht» und «Heatmap» sind aus
dem Code gelesen, nicht am Bildschirm nachgeprüft.

## 2. Entwurf

**Eine Ansicht, eine Bezugsgrösse.** Der Mensch wählt: Vergleich, Entwicklung,
Ziele, Bestwert. Die gewählte Grösse steht als Satz über der Grafik. Ohne
Fremdvergleich ist im Profil «Entwicklung» vorausgewählt; die Gruppenansicht
beginnt beim Vergleich, weil Namenssuche, CSV und Nachweis an ihrer Tabelle hängen.

**Netz ohne Fläche.** Jede Achse ist eine eigene Speiche. Entwicklung und Ziele
verbinden die Achsen nicht, weil jede aus anderen Tests stammt. Nicht gemessen
ist schraffiert, ohne Aussage gepunktet, nie null.

- *Entwicklung:* drei Stufen gegen den ersten vergleichbaren Wert: schlechter,
  im Messfehler oder uneinheitlich, besser. Keine Prozente im Netz, denn
  Prozente verschiedener Tests sind nicht vergleichbar.
- *Ziele:* Anteil des eigenen Wegs vom Start zum Ziel; bei mehreren Zielen auf
  einer Achse zählt das am weitesten entfernte.

Die Liste unter dem Netz ist die gleichwertige Textfassung. Die Marken im Netz
(− = + ±) tragen die Aussage auch ohne Farbe.

**Schwerpunkte statt Rangfolge der Schwächen.** Drei getrennte Listen:

1. Rückschritt über dem Messfehler (`changeReport`),
2. offene eigene Ziele, nach dem Anteil des eigenen Wegs,
3. Tests, die wieder fällig sind.

Darunter steht, was sich **nicht** sagen lässt: Die Listen werden nicht
gegeneinander gereiht, und ohne Fremdvergleich ist keine Fähigkeit «schwächer»
als eine andere oder als bei anderen Menschen.

**Gruppe.** Jede Person gegen ihren Ausgangswert und ihre Ziele. Die Fusszeile
zählt Rückschritte und erreichte Ziele mit Nenner. Kein Vergleich untereinander.

**Schnittstellen.** Das Urteil gegen den Ausgangswert und die Einschätzung
«Abstand zum Ziel kleiner als die Schwankung» kommen aus `domain/evaluation.ts`,
der Zielstand aus `goalProgress`. `domain/profilBezug.ts` ordnet nur den Achsen
zu, es rechnet nicht selbst. Jede Achse nennt ihren Zeitraum, weil jede einen
anderen Ausgangstag haben kann. Ein Ziel, das schon die erste Messung erfüllte,
heisst nicht «erreicht».

## 3. Einbau in die Bildschirme

Die Bausteine liegen in `src/features/profil/`. Der Einbau ist ein eigener
Commit (`831f2a03`), weil dieselben Dateien zugleich für das neue Erscheinungsbild
umgebaut werden: Beim Zusammenführen sind dort Konflikte zu erwarten.

| Bildschirm | Einbau |
|---|---|
| `PerformanceScreen` | `<BezugsProfil />` ersetzt Netz und Umschalter; `<Schwerpunkte />` nach den vier Karten |
| `AnalysisHome` | `<Schwerpunkte />` nach «analysis-potential» |
| `OverviewScreen` | `<Schwerpunkte kompakt />` unter dem Hebel, nur wenn der Fremdvergleich nichts reiht |
| `ReportScreen` | `<BezugsBericht />` nach dem Netz, nur ohne Einstufung |
| `GroupHeatmapScreen` | `<GruppenBezug athletes={athletes}>` um die Tabellen |

Die neuen Texte stehen nur in den `*.extra.json`, nicht im Startpaket.

## 4. Geprüft

`tests/profil-bezug.spec.ts`: Entwicklung, Ziele,
Tastatur, Schwerpunkte, Bericht, Gruppe, 320 px in allen Sprachen für das
Profil und auf Deutsch für Analyse, Übersicht, Bericht und Gruppe, doppelte
Schrift bei 320 px für Profil und Gruppe, axe in hell und dunkel für das
Profil, in dunkel für die Gruppe. Bilder vorher und nachher mit
`PROFIL_BILDER=<Verzeichnis>`. Nicht geprüft: Ausdruck auf Papier,
Bildschirmleser, echtes Gerät, Muttersprachler.

## 5. Offen

- **Übersicht, Kugel:** `PerformanceOrb` zeichnet ohne jede Referenz eine
  gefüllte Fläche. Im neuen Erscheinungsbild (`cloud/s-design-konto`) ist die
  Datei gelöscht, deshalb hier nicht geändert. Wird `cloud/integration` vorher
  allein ausgeliefert, muss es dort behoben werden.
- Zusammenführung: zuerst das neue Erscheinungsbild, dann `b-bewertung`,
  `b-entwicklung` und dieser Zweig. Der Einbau ist auf den neuen Bildschirmen
  von Hand nachzuziehen, vor allem Übersicht und Hebel.
- Trainerliste, Export, Teilbild, Trainingsschwerpunkte: siehe Tabelle 1.
- Im Bericht tragen die zwei neuen Abschnitte keine Nummer wie die übrigen.
- `profilBezug`-Texte sind nicht muttersprachlich geprüft.
