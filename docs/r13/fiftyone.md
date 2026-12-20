# R13 – FiftyOne: Prüfung, Messwerte, Entscheidung

## Entscheidung
**FiftyOne wird eingesetzt** – als lokaler Explorer für Einzelaufnahmen (Video, Skelett je Bild, Metadaten,
Vorhersage gegen Referenz, Filter, Ähnlichkeit). Die **aggregierten KYDON-Ansichten** (Matrix-Heatmap,
2D/räumlich/adaptiv, alt/neu, Winkelverlauf gegen Referenz, Export) liefert das leichte Dashboard
`tools/motion-validation/dashboard/`. Beide lesen dieselben Zwischenergebnisse; keines gelangt in den App-Bau.

Begründung mit Messwerten: Der mitgelieferte Datenbankdienst läuft im Container, App erreichbar nach 6–8 s,
Gesamtspeicher ≈ 0,9 GB bei laufender App. Das ist auf dem Lenovo (48 GB) unkritisch und hier vertretbar, wenn
nur bei Bedarf gestartet. Zu schwer ist FiftyOne nicht; für die Verdichtungen der R13-Berichte ist es aber
nicht gebaut, dort ist das eigene Dashboard schlanker und genauer.

## Messwerte (gehostete Umgebung, 4 Kerne, 15 GB, keine GPU, 20.12.2026)
| Größe | synthetische Probe (6 Videos, 600 Bilder mit Punkten) | MyDeadlift Entwicklung (128 Videos, davon 10 mit KYDON-Punkten, 1 302 Bilder) |
|---|---|---|
| Import `fiftyone` | 5,1 s | 9,4 s |
| Aufbau (Samples, Punkte, Metadaten) | 14,1 s | 57,6 s |
| Gesamt inkl. Prüfsummen, Merkmal, Ähnlichkeitsindex | 40,7 s | 285,8 s |
| RSS Python-Prozess | 256 MB | 290 MB |
| RSS mongod | 180 MB | 170–180 MB (Einzelmessung) |
| RSS FiftyOne-DB-Dienst (Python) | 217 MB | ≈ 230 MB |
| RSS App-Server | 236 MB | 235 MB |
| App-Start bis HTTP 200 | 8,2 s | 6,2 s |
| Platz Datenbank | 205 MB (davon ~200 MB WiredTiger-Journal, vorab belegt) | 204 MB |
| Platz Umgebung `_venv-fiftyone` | 789 MB (davon mongod-Binärdatei 210 MB) | – |

Messung mit `fiftyone_prototyp.py --bericht`; Rohwerte unter `kydon-daten/_proben/fiftyone/messung.json` und
`kydon-daten/_fiftyone/messung-mydeadlift.json`. Der Aufbau skaliert grob linear mit der Bildzahl; für alle
191 Videos mit Punkten sind einige Minuten zu erwarten.

## Datenschutz und Betrieb
- `FIFTYONE_DO_NOT_TRACK=true` wird im Skript erzwungen; kein Konto, keine Cloud, Server nur auf 127.0.0.1.
- Beobachtet (Browser-Prüfung an der Probe): Die App lädt Schriften von `fonts.googleapis.com`/`fonts.gstatic.com`.
  Das ist ein Netzabruf ohne Datenübertragung, aber ein Abruf bei Dritten; auf dem Lenovo ggf. offline betreiben.
  Im FiftyOne-Menü erscheint Werbung für die kostenpflichtige Enterprise-Fassung – nicht nutzen.
- `fo.launch_app(remote=True)` blieb im Container beim Beenden hängen; der Prototyp startet den App-Server deshalb
  direkt als Prozess und beendet ihn sauber.
- **Verarbeitungsort:** gehostet (technische Prüfung) und Lenovo. Nach der Betreiberentscheidung wurden **reale**
  Videos nur technisch geprüft (Aufbau, Zählung, HTTP-Status, Speicher); visuell angesehen wurde nur die
  synthetische Probe. Die Testgruppe MyDeadlift (S04, S07, 60 Videos) wird **nicht** geladen
  (`fiftyone_mydeadlift.py` lässt sie aus; `--mit-test` nur zur Endbewertung).
- Personen erscheinen nur mit den Datensatzkürzeln (S01 …). Datensatzlabels (`klasse`) sind Anzeigefelder, nie Eingabe der Erkennung.

## Prototyp
```bash
npm run motion:fiftyone                 # synthetische Probe (bewegte Testbilder + synthetische Punkte)
npm run motion:fiftyone -- mydeadlift   # Entwicklungsgruppe mit KYDON-Ergebnissen von R13-P
npm run motion:fiftyone -- probe --app  # App offen lassen: http://127.0.0.1:5151/datasets/kydon-r13-prototyp
```
Inhalt je Video: `person`, `uebung`, `perspektive`, `datensatz`, `gruppe`, `klasse`, `wdh_referenz`,
`referenz_herkunft`, `wdh_vorhersage`, `zaehlfehler`, `fehlzaehlung`, `sha256`; je Bild `frames.koerper` als
Keypoints mit MediaPipe-33-Skelett und Sichtbarkeit. Gespeicherte Ansichten: `fehlzaehlungen`,
`ohne-vorhersage`, `testgruppe`, `perspektive-*`.

Punkte werden direkt aus `kydon.benchmark.video.v1` (R13-P, `ergebnis.bilder[].raw`, Bildnummer aus dem echten
Zeitstempel `ms`) gelesen; ausgelassene Bilder bleiben leer.

Duplikate/Ähnlichkeit ohne GPU: exakte Duplikate über SHA-256; Ähnlichkeit über ein einfaches CPU-Merkmal
(8 Bilder, Graustufen 16×16) mit `fiftyone.brain.compute_similarity(backend="sklearn")`. Ergebnis Probe: die
absichtlich neu kodierte Kopie wurde gefunden (Kosinus 1,0), keine Fehlalarme. MyDeadlift: keine exakten
Duplikate; 18 Paare über Kosinus 0,98 – durchweg aufeinanderfolgende Aufnahmen derselben Person in derselben
Szene. Das Merkmal ist damit ein **Hinweis** für die manuelle Prüfung, kein Duplikatbeweis. Für Multi-View-Fitness
(A) braucht es ein stärkeres Merkmal (z. B. Bewegungs-/Posenverlauf statt Bildinhalt) – offen.

Befund nebenbei: Das R13-D-Manifest MyDeadlift führt 188 von 192 Dateien (`vollstaendig: false`); im FiftyOne-Manifest
landen 128 statt 131 Entwicklungsvideos. An R13-D gemeldet (Koordinator).

## Abdeckung des Dashboards aus R13.16
| Anforderung R13.16 | FiftyOne | eigenes Dashboard |
|---|---|---|
| Datensätze, Personen, Videos, Gruppen, Filter | ja (Seitenleiste, gespeicherte Ansichten) | Übersichtskacheln, Filter |
| Einzelvideo mit Original und Skelett | **ja** (Video mit Keypoint-Overlay je Bild) | nein (verweist auf FiftyOne) |
| Erkannte vs. tatsächliche Wiederholungen, Fehlzählungen filtern | ja (Felder, Ansicht `fehlzaehlungen`) | ja (Tabelle, Filter) |
| Duplikate, Ähnlichkeit, schwierige Fälle | ja (Brain, Ähnlichkeitssortierung) | nein |
| Fortschritt der Verarbeitung | nein | Übersicht (`verarbeitet`) |
| Heatmap der Verwechslungsmatrix | nein (nur für Bild-Klassifikation über `evaluate_classifications`, nicht für Wiederholungszählung mit Negativkontrollen) | **ja** |
| 2D / räumlich / adaptiv im Vergleich | nur als getrennte Felder, kein Vergleichsdiagramm | **ja** |
| Alt- gegen Neu-Algorithmus | nur Felder | **ja** |
| Winkelverläufe gegen Referenz | nein (keine Zeitreihen-Plots für Videos) | **ja** (Verlauf mit Fadenkreuz, Tabelle) |
| CSV/JSON-Export | über Python | **ja** (gefilterte Ansicht) |
| Fehlerverteilung je Übung/Perspektive | teils (Histogramme der Felder) | über Matrix/Vergleich; je Perspektive offen |

KYDON-spezifische Ergänzungen, die selbst gebaut sind: Matrix-Heatmap (mit Klasse «keine Übung» für
Negativkontrollen), Verfahrensvergleich, alt/neu, Winkelverlauf gegen Referenz mit Herkunftsangabe, Export.
Berichtsformate siehe Kopf von `tools/motion-validation/dashboard/app.js` (Feld `art`). Ohne Berichte zeigt das
Dashboard deutlich gekennzeichnete synthetische Beispieldaten.
Vergleich aller Verfahren (R13.20-D), Quellen und Formate: `tools/motion-validation/dashboard/README.md`.

```bash
npm run motion:dashboard   # http://127.0.0.1:5180/ (liest kydon-daten/_ergebnisse/berichte und docs/r13/*.json mit Feld "art")
```
