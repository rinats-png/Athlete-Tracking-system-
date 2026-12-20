# R13 – Lokaler Gesamtlauf auf dem Lenovo (WSL2)

Ziel: Werkzeuge einrichten und die ganze Validierungspipeline mit einem Befehl laufen lassen – vollständig lokal
auf dem Lenovo ThinkPad P15 Gen 2 (i7-11850H, Windows 11 Pro, WSL2 Ubuntu 24.04, 14 vCPU, 48 GB). Keine Konten,
keine Cloud, keine Telemetrie, keine externen KI-Dienste.

**Verarbeitungsort:** Lenovo lokal (`KYDON_ORT=lenovo-wsl2`). Das ist nicht dasselbe wie die gehostete
Entwicklungsumgebung; die Skripte erkennen den Ort und schreiben ihn in `~/kydon-daten/_umgebung.env`.

## Kurzfassung
```bash
git clone <repo> && cd <repo> && git checkout <r13-zweig>
bash scripts/r13/run-all.sh --setup     # einrichten (idempotent) und Gesamtlauf
```
Danach Ergebnisse ansehen:
```bash
npm run motion:dashboard                # http://127.0.0.1:5180/
npm run motion:fiftyone -- mydeadlift --app   # http://127.0.0.1:5151/
```

## Voraussetzungen
- WSL2 mit Ubuntu 24.04. In `%UserProfile%\.wslconfig` z. B. `memory=48GB`, `processors=14`.
- Node ≥ 22 (ohne sudo: nvm, `nvm install 22`). Git.
- Platz: mindestens 60 GB frei unter `~/kydon-daten` (Werkzeuge ~5 GB, Datensätze Priorität 1–7 ~40 GB, Reserve).
  Daten liegen im Linux-Dateisystem von WSL (nicht unter `/mnt/c`, dort ist es deutlich langsamer).
- sudo nur für `apt-get install aria2 ffmpeg` (falls fehlend); mit `--ohne-apt` überspringbar.

## Was `scripts/r13/setup-wsl2.sh` tut
1. Ort, Kerne, RAM, GPU erkennen (`lib-umgebung.sh`: `kydon_gpu_erkennen` prüft `nvidia-smi`, auch
   `/usr/lib/wsl/lib/nvidia-smi`, und `/dev/dxg`). GPU-Pakete werden **nur** gewählt, wenn eine NVIDIA-GPU mit
   Treiber gefunden wird; die Skripte der Pakete, die CUDA brauchen (z. B. `scripts/r13/vlm-*.sh` von R13-L),
   lesen dazu `KYDON_GPU` aus `_umgebung.env` bzw. binden `lib-umgebung.sh` ein.
2. Platz prüfen (`KYDON_MIN_GB`, Std. 60).
3. Fehlende Systempakete per apt (aria2, ffmpeg, curl, python3-venv).
4. uv im Benutzerkonto (pipx oder offizielles Installationsskript).
5. Python-Umgebungen aus den gepinnten Sperrdateien (`tools/motion-validation/infra/requirements-*.txt`);
   übersprungen, wenn die Sperrdatei unverändert ist.
6. `npm ci`, `npx playwright install chromium` (auf dem Lenovo zulässig), Playwright CLI unter `~/kydon-daten/_werkzeuge`.
7. DVC: lokaler Cache `~/kydon-daten/_dvc-cache` (in `.dvc/config.local`), Analytik aus.
8. `~/kydon-daten/_umgebung.env` schreiben (Ort, GPU, Arbeiterzahl, FiftyOne-Pfade).

Optionen: `--dry-run`, `--daten DIR`, `--ohne-fiftyone`, `--ohne-crawl`, `--ohne-apt`.

## Was `scripts/r13/run-all.sh` tut
- liest `_umgebung.env`, setzt `KYDON_DATEN` (Std. `~/kydon-daten`) und `KYDON_ARBEITER` (Kerne − 2, höchstens 12;
  auf dem Lenovo 12), prüft Platz (`KYDON_MIN_GB`, Std. 20),
- ruft `npm run motion:all` auf: `sources → download → verify → import → annotate → extract → benchmark → compare → report`.
  Jeder Schritt ist ein eigener npm-Befehl (`npm run motion:<schritt>`); fehlt einer noch, wird er übersprungen und gemeldet.
- Protokoll je Lauf: `~/kydon-daten/_ergebnisse/laeufe/<zeit>.json`.
- Optionen: `--dry-run`, `--setup`, `--dashboard`, `--daten DIR`, Weitergabe an `all.mjs` nach `--`
  (`--nur a,b`, `--ab schritt`, `--bis schritt`, `--weiter`).

Alternativ über DVC (gleiche Schritte, nur geänderte Stufen laufen neu):
```bash
~/kydon-daten/_venv/bin/dvc repro tools/motion-validation/infra/dvc.yaml
```

## Hier geprüft (gehostete Umgebung)
- `bash -n` für alle Skripte; Trockenlauf `setup-wsl2.sh --dry-run` und `run-all.sh --dry-run` durchgelaufen
  (Ort «gehostet», GPU «keine», Arbeiter 2, Platzprüfung greift).
- Sperrdateien gegen frische Umgebungen aufgelöst (`uv pip install --dry-run`, alle drei ohne Fehler).
- Nicht prüfbar hier: echter WSL2-Lauf, GPU-Zweig, `playwright install`, apt mit sudo.

## Bekannte Grenzen
- Die Einzelschritte `motion:sources` … `motion:report` legen R13-D/R13-P an; solange sie fehlen, meldet der Gesamtlauf «übersprungen».
- Die Testgruppe MyDeadlift bleibt in allen Hilfswerkzeugen gesperrt (nur zur Endbewertung).
- Abgeleitete Bilder realer Aufnahmen werden in der gehosteten Umgebung nicht mit KI-Bildverständnis angesehen;
  auf dem Lenovo gelten die Regeln aus [entscheidungen-verarbeitungsort.md](entscheidungen-verarbeitungsort.md).
