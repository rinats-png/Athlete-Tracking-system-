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

Die Bausteine liegen in `src/features/profil/`. Der Einbau ist auf den
gemeinsamen Designstand (`cloud/s-design-gesamt` `feeb06a4`, vorläufig) samt
`cloud/b-bewertung` und `cloud/b-entwicklung` zusammengeführt.

| Bildschirm | Einbau |
|---|---|
| `PerformanceScreen` | `<BezugsProfil />` ersetzt Netz und Umschalter; `<Schwerpunkte />` nach den Karten |
| `AnalysisHome` | `<Schwerpunkte />` nach «analysis-potential» |
| `OverviewScreen` | `<Schwerpunkte compact />` unter dem Hebel, nur wenn der Fremdvergleich nichts reiht |
| `ReportScreen` | `<BezugsBericht />` nach dem Netz, nur ohne Einstufung |
| `GroupHeatmapScreen` | `<GruppenBezug athletes={athletes}>` um die Tabellen |

Die neuen Texte stehen nur in den `*.extra.json`, nicht im Startpaket.

## Die acht Nutzerfragen (B15 bis B22), bezogen auf Profil, Analyse, Bericht, Gruppe

«Ergebnis» meint den Ergebnisbildschirm; dort antworten die Zweige Bewertung,
Entwicklung und Design. Jede Zeile im Profil verlinkt zum Verlauf des Tests.

| Frage | In den Bausteinen dieses Zweigs | Fundstelle (`data-testid`) | Fehlt hier |
|---|---|---|---|
| B15 Was wurde gemessen? | Testname, Wert, Einheit, Datum | `bezug-test-*`, `bezug-ziel-*` | Protokoll und Verfahren: nur im Ergebnis und Verlauf |
| B16 Was bedeutet es? | **nein** | – | Sinn der Grösse: nur im Ergebnis |
| B17 Wie habe ich mich entwickelt? | Urteil gegen den Ausgangswert, Werte, Zeitraum | `bezug-entwicklung`, `bezug-zeitraum`, `bericht-entwicklung`, `gruppe-person` | – |
| B18 Mit wem vergleichen? | Reiter «Vergleich» (Netz oder «keine Referenz»); Entwicklung sagt «Kein Vergleich mit anderen» | `bezugs-profil`, `bezug-basis` | Gruppe, Personenzahl, Quelle: nur im Ergebnis |
| B19 Wie weit zum Ziel? | Abstand in der Einheit, Anteil des Wegs; ohne Ziel der Weg zum Setzen | `bezug-ziel`, `bezug-keine-ziele`, `fokus-ziele` | – |
| B20 Was trainieren? | **nein**, die Schwerpunkte geben keinen Trainingsvorschlag | – | Verweise: nur im Ergebnis |
| B21 Wann erneut testen? | letzte Messung und Abstand, eigener oder als unbelegte KYDON-Vorgabe benannt | `fokus-faellig` | – |
| B22 Wie zuverlässig? | Urteil nur über dem Messfehler, mit Grenze; «innerhalb der Schwankung» beim Ziel | `bezug-test-*`, `bezug-ziel-schwankung` | Quelle des Messfehlers und Zahl der Messungen: nur im Ergebnis |

## 4. Geprüft

`tests/profil-bezug.spec.ts`: Entwicklung, Ziele,
Tastatur, Schwerpunkte, Bericht, Gruppe, 320 px in allen Sprachen für das
Profil und auf Deutsch für Analyse, Übersicht, Bericht und Gruppe, doppelte
Schrift bei 320 px für Profil und Gruppe, axe in hell und dunkel für das
Profil, in dunkel für die Gruppe. Bilder vorher und nachher mit
`PROFIL_BILDER=<Verzeichnis>`. Nicht geprüft: Ausdruck auf Papier,
Bildschirmleser, echtes Gerät, Muttersprachler.

## Aufnahmen und letzter Prüfstand (23.12.)

Aufnahmen der Einbauten: [`profil-bezug-bilder/`](profil-bezug-bilder/)
(Profil, Analyse, Übersicht, Bericht, Gruppe; 320 und 390 px; hell und dunkel;
nur Prüfdaten).

Nach dem Zusammenführen mit `cloud/s-design-gesamt` `00c6e863`,
`cloud/b-entwicklung` `9f9d0898` und `cloud/b-bewertung` `5656ffe6`: Typprüfung
und Sprachprüfung grün, 14 Prüfdateien zu Profil, Design, Bericht, Gruppe und
Mathematik 281 grün, 2 rot, 20 übersprungen. Die ganze Suite lief nicht.

Die zwei roten Fälle (`design-befunde` «Urteil aus Literaturwert»,
`design-nachpruefung` «Literaturwert nur am einzelnen Ergebnis») erwarten den
Literaturwert am Ergebnis. Der neue Messfehler-Stand aus `cloud/b-entwicklung`
verlangt dafür zusätzliche Angaben; die Prüfdaten haben sie nicht.

## Anforderungslücke ohne Rangfolge (P9)

`requirementGap` sortiert nicht mehr: Die Achsen stehen in der festen
Reihenfolge des Profils, die verrechnete Zahl (Anforderung × Abstand zu 100)
gibt es nicht mehr. Damit folgen auch Planvorschlag, Empfehlung, «Heute»,
Leistungsprofil und Trainerübersicht (dort jetzt «Achsen mit Vergleich»).
«Offen» bleibt als gekennzeichnete KYDON-Regel.

## 5. Offen

- Der Designstand ist vorläufig; spätere Commits sind nachzuziehen.
- Gegenüber dem B-Stand lässt das Profil bei «Wieder zu testen» Tests auch ohne
  eigenen Abstand erscheinen (mit Hinweis), der Ergebnisbildschirm nennt ohne
  eigene Angabe keinen Termin. Das sollte einheitlich entschieden werden.
- Trainerliste, Export, Teilbild, Trainingsschwerpunkte: siehe Tabelle 1.
- Im Bericht tragen die zwei neuen Abschnitte keine Nummer wie die übrigen.
- `profilBezug`-Texte sind nicht muttersprachlich geprüft.

## Nie leer ohne Norm (Betreibervorgabe 23.12., 13:00)

- Ohne Einstufung beginnt das Profil bei «Entwicklung», auch ohne jede Messung:
  dann steht statt des Netzes der Einstieg mit Verweis zum Messen.
- Neuer Achsenzustand «erst eine Messung», getrennt von «noch keine Aussage»
  (verglichen, Messfehler unbekannt). Darunter der nächste Schritt: denselben
  Test wiederholen bzw. einen passenden Test messen.
- Der Vergleich gegen den Ausgangswert bekommt die Angaben zur Person mit
  (`baselineComparisons(results, context)`), wie die Analyse.
- Bilder: `profil-bezug-bilder/profil-0-messungen-*`, `profil-1-messungen-*`.
- Die externe Einordnung bleibt der Reiter «Vergleich»; Quartile ab 120
  Personen sind nicht eingebaut und würden dort hinzukommen.
