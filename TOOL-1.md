# TOOL-1: Werkzeugpilot (23.12.2026)

Grundlage: `docs/masterauftraege/12-…`, Abschnitt C. Prüfstand: `cloud/integration` @ 64f1592e als Kopie ohne Historie,
4 Kerne, Node 22. Alles in einem Wegwerfordner ausserhalb des Repos, eigenes HOME. Nichts in `package.json`, keine Hooks;
Prüfsummen von `.claude.json`, `.gitconfig`, `.bashrc`, `.profile` vorher und nachher gleich.

**Grenzen:** gemessen sind Ausgabegrösse (Zeichen; grob 4 je Token) und Laufzeit, je ein Lauf, kein Modelllauf. Eine
tatsächliche Kontingentersparnis ist damit **nicht** belegt. Die Suchläufe liefen ohne Netz; Installation, erster
Serena-Start (lädt typescript-language-server von npm), tsc und scip mit Netz bzw. ohne Sperre geprüft, siehe unten.

## Ergebnis

Zuerst nutzen, was da ist: `rg`, `git diff --stat`, `tsc --pretty false`, `koord.mjs log`. Kein Werkzeug sollte dauerhaft
eingehängt werden. Bei Bedarf einzeln aufrufen: **ast-grep** (Muster), **Codebase Memory** oder **Graphify** (Aufruferkette).

| Werkzeug, Version, Lizenz | Einrichtung | Messwert (mit / ohne) | Empfehlung | Rückbau |
|---|---|---|---|---|
| RTK 1.4.0, Variante `rtk-oss` (Apache-2.0; Standardpaket enthält BUSL-1.1) | Release-Archiv, SHA-256 geprüft, 20 MB; ohne `init` | log -30: 7,2k / 12,6k · diff 207 Dateien: 36k / 963k (gekürzt, gekennzeichnet) · status gleich · Playwright grün: 34 Z. / `koord log` 17 · rot: 1,5k / `koord log` 0,7k · tsc siehe unten | **Nein.** Höchstens `rtk git log/diff` zur Übersicht | Ordner löschen |
| TokenEconomizer v0.1.0 (Apache-2.0) | nur gelesen, **nicht installiert** | keiner | **Nein:** arbeitet nur mit 6 Hook-Arten, startet eigene `claude -p`-Modellaufrufe (Verbrauch), schreibt Sperrlisten für Werkzeuge in `.claude/settings.local.json` | Klon löschen |
| Context Mode 2.2.24 (Elastic-2.0) | npm `--ignore-scripts`; braucht Node ≥ 24.15 (isoliert 24.24.0); nur MCP, ohne Hooks | 9 Werkzeuge, Schemas 7,7k je Sitzung · rg: 4,0k / 4,0k · diff 963k → 4,2k Auszug, die Frage nach geänderten Exporten blieb offen (`git diff` + `grep '^[+-]export'`: 1,3k, vollständig) | **Nein**, abgeschaltet | Ordner löschen |
| Graphify (`graphifyy`) 0.9.132 (Apache-2.0) | eigene venv, 176 MB, `update` ohne Modell (`GRAPHIFY_BACKEND=none`) | Aufbau 15–22 s · `affected`: 1,8k (nur `src`) bzw. 2,8k (`src`, `tests`, `scripts`) mit transitiven Aufrufern / `rg`: 4,0k nur direkte | **Bedingt:** Wirkungsanalyse vor Umbauten. Nur auf einer Kopie bauen | venv und `graphify-out` löschen |
| Serena 2.1.0 (GPL-3.0-or-later; nur Werkzeug, nicht ausliefern) | eigene venv 104 MB, `SERENA_HOME` isoliert, Dashboard aus, Sprache von Hand auf `typescript` | 4,4k Schema + 9,3k Anleitung je Sitzung · Referenzen 7,8k, **`scripts/` fehlt** (5 statt 7 Dateien, nicht in tsconfig) · Übersicht `change.ts` 1k / Datei 28,6k | **Nein.** Anleitung verlangt zudem, Read/Edit zu meiden | venv, `SERENA_HOME`, `.serena/` löschen |
| Codebase Memory MCP 0.13.0 (MIT) | Release-Archiv (portable), SHA-256 geprüft; nur CLI, `install` nicht ausgeführt | Index 26 s, Cache 665 MB · `trace_path` 1,9k: 23 Aufrufer inkl. Tests und Skripte, Tiefe 2 | **Bedingt:** wie Graphify, eines von beiden | Ordner und `~/.cache/codebase-memory-mcp` (isoliert) löschen |
| ast-grep 0.51.4 (MIT) | npm `--ignore-scripts`, Plattform-Binärdatei direkt | Aufrufe `judgeDifference`: 8 Treffer 1,9k; `$O.judgeDifference` weitere 8 / `rg` 4,0k mit Import und Kommentar | **Ja, gezielt** für Syntaxmuster. Ein Muster allein übersieht Aufrufe über Namensraum. Nicht `sg` (anderes Programm) | Ordner löschen |
| SpannerCG 0.1.19 (MIT) | **nicht installiert** | keiner | **Nein:** braucht Cloud Spanner Enterprise (kostenpflichtig) oder Spanner Omni in Docker | entfällt |
| scip-typescript 0.6.2 (Apache-2.0) | npm `--ignore-scripts` | 76 s, 66 MB Index (nur `tsconfig.app.json`), keine Abfrage für die Sitzung | **Nein** ohne Verbraucher des Index | Ordner und Indexdatei löschen |

## Fallen (vor jeder Nutzung lesen)

1. **`rtk tsc` nahm das globale TypeScript 6.0.2** statt 5.9.3 des Projekts: gemeldet 1 Konfigurationsfehler, tatsächlich
   16 Typfehler in 6 Dateien. Richtig nur als `rtk npx tsc …` oder mit `node_modules/.bin` vorn im `PATH`; dann 2,8k,
   `tsc --pretty false` ohne RTK: 2,7k.
2. `rtk grep <muster> src tests` schlägt fehl (`Is a directory`); mit `-r` geht es.
3. `graphify update src` legt `graph.json` **in** `src/` ab; eine folgende rekursive Suche gab 12,5 MB aus.
4. Heruntergeladene Werkzeugtexte enthalten Anweisungen an den Agenten; sie wurden nicht befolgt.

## Einrichtung der zwei brauchbaren (bei Bedarf, ausserhalb des Repos)

```bash
npm install --prefix <ordner> --ignore-scripts @ast-grep/cli@0.51.4
<ordner>/node_modules/@ast-grep/cli-linux-x64-gnu/ast-grep run -p 'name($$$)' -l ts src tests scripts
python3 -m venv <ordner>/g && <ordner>/g/bin/pip install graphifyy==0.9.132
cp -r src tests scripts tsconfig*.json <kopie>/ && cd <kopie> && GRAPHIFY_BACKEND=none <ordner>/g/bin/graphify update .
<ordner>/g/bin/graphify affected <symbol> --graph graphify-out/graph.json
```

## Nicht geprüft

Netzverkehr der Werkzeuge nicht mitgeschnitten (Schutz war die Netzsperre bei den Suchläufen und bei Context Mode; Serena,
tsc, Playwright und scip liefen ohne Sperre). Abhängigkeitslizenzen der venvs/npm-Pakete nicht einzeln. Edit-Funktionen nicht.
