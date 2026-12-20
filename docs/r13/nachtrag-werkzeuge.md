# R13 Nachtrag – Autonome Recherche-, Browser-, Download- und Validierungsinfrastruktur

Auftrag des Betreibers vom 20.12.2026, ergänzt R13 (inhaltlich vollständig, in der Form gekürzt).

Freigegeben: kostenfreie Open-Source-Werkzeuge, CLI-Anwendungen, MCP-Server, Skills und Bibliotheken in der
Entwicklungsumgebung einrichten und verwenden – zuerst Vorhandenes prüfen, nichts Redundantes. Für die
Entwicklungswerkzeuge gilt diese Freigabe; neue Abhängigkeiten der **App selbst** (Produktionsbau) bleiben
rückfragepflichtig (CLAUDE.md).

| Nr. | Werkzeug | Zweck | Rückfallweg |
|---|---|---|---|
| 1 | Playwright CLI (microsoft/playwright-cli) mit Skills | Browsersteuerung für dynamische Portale, Downloadseiten, Versionen, fehlgeschlagene Downloads, KYDON-Validierung | Playwright-Bibliothek mit eigenen Skripten |
| 2 | Playwright MCP | ergänzend für interaktive Untersuchung | CLI / Bibliothek |
| 3 | Firecrawl (+ MCP) | Recherche, Extraktion, Downloadlinks, Lizenzen, DOIs, Supplements – nur kostenfrei, lokal nur wenn Nutzen den Aufwand rechtfertigt | Crawl4AI |
| 4 | Crawl4AI | lokale Browser-Extraktion, Markdown, Links, CSS/XPath, ohne kostenpflichtige LLM-APIs | Scrapy / eigene Skripte |
| 5 | Scrapy | wiederholbare Extraktoren; robots.txt, Abrufraten, Bedingungen beachten | – |
| 6 | Offizielle APIs: Mendeley, Zenodo, Figshare, DataCite, Crossref, OpenAlex, OSF, Hugging Face Hub, Dataverse, Europe PMC, NCBI E-Utilities, OpenAIRE | bevorzugt vor Browserautomatisierung; gemeinsame Such- und Importabstraktion | – |
| 7 | aria2 | fortsetzbar, kontrolliert parallel, Prüfsummen, Platzprüfung, Wiederholungen, keine Doppel-Downloads | eigener Range-Downloader |
| 8 | FFmpeg, OpenCV | Formatprüfung, echte Bildzeitpunkte, VFR, Einzelbilder, Rotation, ausgelassene Bilder, Bildqualität, identische Bilder, Duplikate, Störungen, Visualisierung; Originale und Zeitinformation bewahren, unnötige Neukodierung vermeiden | – |
| 9 | FiftyOne (lokal, Open Source) – **hohe Priorität** | zentrale interne Datensatz- und Validierungsplattform prüfen (Videos, Metadaten, Personen, Übungen, Perspektiven, Annotationen, Punkte, Vorhersagen, Modellvergleich, Referenzen, Fehlklassifikationen, Duplikate, Ähnlichkeit, schwierige Fälle, Aufteilung, Fehleranalyse); integrieren bei nachweisbarem Vorteil, prüfen welche Teile des R13.16-Dashboards abgedeckt sind, nur KYDON-spezifische Ergänzungen selbst bauen; keine Cloud, keine Übertragung | leichtes lokales Dashboard |
| 10 | CVAT, exercise-video-annotator | lokale Annotation, Segmentierung, Wiederholungen, Phasen, Korrekturen – schwere Installation vermeiden, wenn Leichteres genügt | eigenes leichtes Werkzeug |
| 11 | DVC | versionierte Datensatzbeschreibungen, reproduzierbare Stufen, lokale Caches, keine Rohvideos in Git; nur lokaler Speicher | eigene Manifest-/Cacheverwaltung |

**Gesamtpipeline** (ein Startbefehl `npm run motion:all`, Einzelschritte separat): Suche → Metadaten → Bedingungen →
Downloadwege → Download → Prüfung/Deduplizierung → Import/Kategorien → Referenzen → Video-/Bewegungsverarbeitung →
echte KYDON-Algorithmen → Referenzvergleich → Matrizen → problematische Bewegungen → Ursachen → Verbesserung →
Regressionstests → unabhängige Validierung → Dashboard.

**Ressourcen:** Umgebung prüfen (CPU, RAM, Platz, GPU, Container, Netz, Python, Node, Browser, MCP, CLI, Skills),
schonend konfigurieren, parallel arbeiten, nie wegen eines fehlenden Werkzeugs anhalten. Zusätzlich portable,
vollautomatische Startskripte mit einem Befehl für: Lenovo ThinkPad P15 Gen 2, i7-11850H, 64 GB, Windows 11 Pro,
WSL2 Ubuntu 24.04, 14 vCPU, 48 GB; GPU vor der Konfiguration ermitteln.

**Nachweis am Ende:** installierte und verwendete Werkzeuge, verfügbare MCP-Server, integrierte Repositories,
gefundene und geladene Datensätze, verfügbare und verarbeitete Videos, reale Wiederholungen, Verbesserungen,
Einschränkungen, Schritte für einen lokalen Gesamtlauf. Eine Empfehlungsliste allein genügt nicht.

## Umgebung (gemessen 20.12.2026)
4 CPU-Kerne, 15 GB RAM, ca. 54 GB frei, keine GPU (`nvidia-smi` fehlt), Docker vorhanden, Python 3.13, Node 22,
uv vorhanden, Chromium + Playwright vorinstalliert, ffmpeg/ffprobe vorhanden. Fehlen: aria2, DVC, Scrapy,
OpenCV (Python), Playwright CLI. PyPI und npm erreichbar. Netz über Proxy.
