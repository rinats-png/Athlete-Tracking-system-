# Datensatzsuche (R13.2)

Suche nach realen Bewegungsdatensätzen über offizielle, kontofreie APIs – Ergebnis im gemeinsamen Schema
`kydon.quelle.v1`, damit das Quellenregister automatisch entsteht. Node 22, keine Abhängigkeiten.
Nur Metadaten; Datensatzdateien lädt der Download-Schritt (R13-D), nicht dieses Werkzeug.

```bash
node tools/motion-validation/sources/suche/suche.mjs --n 10 --dateien           # alle Abfragen, alle APIs
node tools/motion-validation/sources/suche/suche.mjs --sprachen de,ja --themen sprung --apis zenodo,datacite
node tools/motion-validation/sources/suche/pruefe.mjs 10.5281/zenodo.23979972     # Prüfung am Original
node --test tools/motion-validation/sources/suche/suche.test.mjs                   # Prüffälle ohne Netz
```

Ausgaben und Cache: `/home/user/kydon-daten/_suche/` (außerhalb des Repositorys; `KYDON_DATEN` überschreibt den Ort).

| API | Adapter | Hinweis |
|---|---|---|
| Zenodo | `zenodo` | Dateiliste direkt; robots.txt sperrt `/api` für Crawler → dokumentierte API-Regel (≤ 30 Suchen/min, Seite ≤ 25) |
| Figshare | `figshare` | Dateien mit `--dateien` |
| DataCite | `datacite` | Abfrage mit `prefix` (z. B. 10.17632 = Mendeley Data) |
| Crossref, OpenAlex, OpenAIRE (Graph v2) | `crossref`, `openalex`, `openaire` | Typ «dataset» |
| OSF / SHARE | `osf` | robots.txt sperrt Crawler → dokumentierte API-Regel |
| Hugging Face Hub | `huggingface` | `gated` wird als Bedingung vermerkt |
| Harvard Dataverse | `dataverse` | Dateien und Lizenz mit `--dateien` |
| Europe PMC | `europepmc` | Publikationen als Spur (Datenverfügbarkeit im Artikel prüfen) |
| NCBI E-Utilities | `ncbi` | standardmäßig aus (`--apis ncbi`): NCBI erbittet eine E-Mail je Anfrage, wir senden keine |
| Mendeley Data | – | eigene API nur mit Konto, robots.txt sperrt `/api/` → über DataCite |

Höflichkeit (`http.mjs`): robots.txt je Host (Ausnahmen nur für die vier dokumentierten APIs, protokolliert in
`robotsAbweichungen`), Mindestabstand je Host (Standard 1,1 s), Wiederholung mit Rückzug bei 429/5xx,
neutraler User-Agent ohne personenbezogene Angaben.

Abfragen: `abfragen.json` (Schwerpunkte aus R13.2, Sprachen de, en, fr, es, pt, zh, ja, ko).
Bewertete Ergebnisse: `docs/r13/recherche.md` und `docs/r13/recherche.json`.
