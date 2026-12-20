# R13 – Installierte Werkzeuge (Nachweis R13-W)

Stand 20.12.2026, gemessen in der gehosteten Entwicklungsumgebung (4 Kerne, 15 GB RAM, keine GPU, Ubuntu 24.04,
Python 3.12/3.13, Node 22). Nichts davon ist Abhängigkeit des App-Produktionsbaus: Python-Pakete und die
Playwright CLI liegen außerhalb des Repos unter `/home/user/kydon-daten/` (Lenovo: `~/kydon-daten/`). Ins Repo
gehören nur die gepinnten Sperrdateien `tools/motion-validation/infra/requirements-*.txt`, Skripte und Doku.

**Verarbeitungsort** (Betreiberentscheidung, [entscheidungen-verarbeitungsort.md](entscheidungen-verarbeitungsort.md)):
«gehostet» = diese Entwicklungsumgebung, «Lenovo» = physischer Rechner des Betreibers (WSL2). Alle Werkzeuge
rechnen lokal am jeweiligen Ort; keines überträgt Videos oder Bilder an externe Dienste oder KI-Modelle.

| Werkzeug | Version | Lizenz | installiert | verwendet wofür | Ort | Rückfallweg | Ressourcenbedarf (gemessen) |
|---|---|---|---|---|---|---|---|
| aria2 (`aria2c`) | 1.37.0 (Ubuntu-Paket) | GPL-2.0+ mit OpenSSL-Ausnahme | ja (apt) | Hülle `infra/aria2.mjs` für R13-D: fortsetzbar, Prüfsumme mit `--check-integrity`, begrenzte Parallelität, Wiederholungen, Platzprüfung, Fehlerprotokoll; getestet mit einer 10-kB-Datei von Zenodo (md5 passt, zweiter Lauf übersprungen, falsche Prüfsumme → Exitcode 32 und Protokolleintrag, Platzmangel im Trockenlauf erkannt) | gehostet, Lenovo | eigener Range-Downloader von R13-D (Hülle meldet Exitcode 3, wenn aria2c fehlt) | ~5 MB Paket, wenige MB RAM |
| uv | 0.11.32 (vorinstalliert) | Apache-2.0 / MIT | vorhanden | Python-Umgebungen außerhalb des Repos | gehostet, Lenovo | `python3 -m venv` + pip | – |
| Python-Werkzeugumgebung `_venv` | Python 3.12.3; opencv-python-headless 5.1.0.95, numpy 2.5.5, scipy 1.18.1, pandas 3.1.2, dvc 3.67.1, scrapy 2.20.0 | Apache-2.0 (OpenCV, DVC), BSD-3 (NumPy, SciPy, pandas, Scrapy) | ja | Videoprüfung, Statistik, DVC, Extraktoren | gehostet, Lenovo | – | 565 MB Platz |
| DVC | 3.67.1, ohne Cloud-Extras | Apache-2.0 | ja (`_venv`) | Stufen `download → … → report` in `tools/motion-validation/infra/dvc.yaml`, lokaler Cache `kydon-daten/_dvc-cache`, `core.analytics=false` | gehostet, Lenovo | eigene Manifest-/Cacheverwaltung (R13-D-Manifeste mit SHA-256) | Cache 156 kB (nur Stempel) |
| Scrapy | 2.20.0 | BSD-3-Clause | ja (`_venv`) | bereitgestellt für wiederholbare Extraktoren (R13-D/R); `scrapy version` geprüft, eigener Spider noch nicht nötig – die offiziellen APIs decken die Priorität-1–7-Quellen | gehostet, Lenovo | Crawl4AI / eigene Skripte | – |
| FiftyOne | 1.22.1 (+ fiftyone-brain 0.25.0, fiftyone-db 1.4.1 mit mongod 8.0.17) | Apache-2.0; der mitgelieferte MongoDB-Server steht unter SSPL (quelloffen, kostenfrei lokal nutzbar, keine OSI-Lizenz) | ja, eigene Umgebung `_venv-fiftyone` | Datensatz-Explorer: Videos mit Metadaten, Skelett je Bild, Vorhersage gegen Referenz, Filteransichten, Ähnlichkeit; Prototyp mit Probe und 128 MyDeadlift-Entwicklungsvideos | gehostet (reale Daten nur technisch geprüft), Lenovo | leichtes Dashboard `tools/motion-validation/dashboard/` | 789 MB Umgebung, DB 205 MB (Journal), RAM ≈ 0,9 GB bei laufender App; Details [fiftyone.md](fiftyone.md) |
| Crawl4AI | 0.9.6 (Python-Playwright 1.66.1) | Apache-2.0 | ja, eigene Umgebung `_venv-crawl` | `infra/crawl.py`: Seite rendern → Markdown + Linkliste, robots.txt geprüft, ohne LLM; nutzt das vorinstallierte Chromium über CDP (kein `playwright install`). Test: Zenodo-Eintrag 18399031 → 8 715 Zeichen Markdown, 56 Links, Dateien mit md5 und Größe erkannt | gehostet, Lenovo | Scrapy / Playwright-Bibliothek | 459 MB Umgebung, ~5 s je Seite |
| Firecrawl / Firecrawl MCP | – | Firecrawl AGPL-3.0, MCP-Server MIT | **nein** | – | – | Crawl4AI | – |
| Playwright CLI (`@playwright/cli`) | 0.1.27 (playwright 1.67.0-alpha) | Apache-2.0 | ja, `kydon-daten/_werkzeuge/node` | Browsersteuerung durch Agenten; Konfiguration `infra/playwright-cli.config.json` mit `executablePath /opt/pw-browsers/chromium`, isoliert, headless. Test: Zenodo-Eintrag geöffnet, Snapshot, geschlossen. Mitgelieferter Skill: `node_modules/playwright-core/lib/tools/skills/playwright-cli/SKILL.md` | gehostet, Lenovo | Playwright-Bibliothek des Repos (`@playwright/test` 1.62) mit eigenen Skripten | 20 MB |
| Playwright MCP (`@playwright/mcp`) | 0.0.88 (npm, nur geprüft) | Apache-2.0 | nein (nur dokumentiert, Sitzungskonfiguration unverändert) | siehe unten | – | Playwright CLI / Bibliothek | – |
| Playwright-Bibliothek + Chromium | @playwright/test 1.62.1, Chromium 1243 (vorinstalliert) | Apache-2.0 / BSD | vorhanden | Rückfall für Browserskripte, Prüffälle, Dashboard-Bildschirmprüfung (synthetische Beispieldaten) | gehostet, Lenovo | – | – |
| FFmpeg / ffprobe | 6.1.1 (vorinstalliert) | LGPL-2.1+/GPL | vorhanden | Probe-Videos, Metadaten (FiftyOne `compute_metadata`) | gehostet, Lenovo | – | – |

## Firecrawl – begründet weggelassen
- Der gehostete Dienst verlangt einen API-Schlüssel und damit ein Konto (auch für das kostenlose Kontingent) – ausgeschlossen.
- Selbstbetrieb ist ohne Konto möglich (`USE_DB_AUTHENTICATION=false`, Docker Compose laut docs.firecrawl.dev), braucht aber
  mehrere Dienste (API, Worker, Redis, Playwright-Dienst) und dauerhaft Ressourcen, bei 4 geteilten Kernen nicht vertretbar.
  Der Nutzen gegenüber Crawl4AI (lokal, eine Umgebung, ohne LLM lauffähig) ist für die Recherche hier gering.
- Ersatz: Crawl4AI (`infra/crawl.py`). Auf dem Lenovo wäre der Selbstbetrieb technisch möglich; nicht vorbereitet, solange kein Bedarf belegt ist.

## Playwright MCP – lokale Einbindung (nicht eingerichtet)
Auf dem Lenovo in einer eigenen, nicht eingecheckten `.mcp.json` des Benutzers (oder `claude mcp add`):

```json
{
  "mcpServers": {
    "playwright": {
      "command": "npx",
      "args": ["-y", "@playwright/mcp@0.0.88", "--headless", "--isolated",
               "--executable-path", "/opt/pw-browsers/chromium"]
    }
  }
}
```
Auf dem Lenovo `--executable-path` weglassen (dort ist `npx playwright install chromium` erlaubt). Die CLI deckt
dieselben Werkzeuge ab und ist für Agenten sparsamer; MCP nur, wenn interaktive Untersuchung es erleichtert.

## Verfügbare MCP-Server (geprüft, nichts erfunden)
- Repo: keine `.mcp.json`; `~/.claude.json` ohne `mcpServers`.
- Sitzung (gehostete Umgebung, über claude.ai verbundene Connectoren, nicht projektgebunden): u. a. PubMed, Consensus,
  bioRxiv, ChEMBL, Open Targets, Clinical Trials, Elicit, Supabase, Vercel, Netlify, Figma, Google Drive/Kalender und
  mehrere Bild-/Audio-Generatoren. Für R13 fachlich relevant sind höchstens die Literaturdienste (PubMed, Consensus,
  bioRxiv) – nur für Metadaten-Recherche, nie für Videos oder Bilder. Kein Playwright-MCP, kein Firecrawl-MCP.
- R13-W hat keinen dieser Server benutzt.

## Pfade
| Pfad | Inhalt |
|---|---|
| `kydon-daten/_venv`, `_venv-fiftyone`, `_venv-crawl` | Python-Umgebungen |
| `kydon-daten/_werkzeuge/node` | Playwright CLI |
| `kydon-daten/_fiftyone/` | FiftyOne-Datenbank, Manifeste, Messungen |
| `kydon-daten/_proben/fiftyone/` | selbst erzeugte synthetische Probe |
| `kydon-daten/_dvc-cache` | DVC-Cache (lokal) |
| `kydon-daten/_ergebnisse/laeufe/` | Protokolle von `motion:all` |
| `tools/motion-validation/infra/` | aria2-Hülle, Crawl4AI-Skript, FiftyOne-Prototyp, `all.mjs`, `dvc.yaml`, Sperrdateien |
| `tools/motion-validation/dashboard/` | internes Dashboard (nie im Produktionsbau, Prüffall `tests/r13Werkzeuge.spec.ts`) |
| `scripts/r13/` | `setup-wsl2.sh`, `run-all.sh`, `lib-umgebung.sh`, `fiftyone.sh`, `werkzeuge-pruefen.sh` |

Prüfen: `npm run motion:werkzeuge`.
