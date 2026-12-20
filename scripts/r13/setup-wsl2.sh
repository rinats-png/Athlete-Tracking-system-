#!/usr/bin/env bash
# R13: Einrichtung der Validierungswerkzeuge auf dem Lenovo ThinkPad P15 Gen 2 (WSL2, Ubuntu 24.04) – ein Befehl.
#
#   bash scripts/r13/setup-wsl2.sh [--dry-run] [--daten DIR] [--ohne-fiftyone] [--ohne-crawl] [--ohne-apt]
#
# Idempotent: bereits vorhandene Teile werden erkannt und übersprungen. Keine Geheimnisse, keine Konten,
# keine Telemetrie. sudo nur für apt (aria2, ffmpeg), sonst alles im Benutzerkonto.
# Verarbeitungsort: alles läuft lokal auf dem Lenovo (KYDON_ORT=lenovo-wsl2), nichts wird hochgeladen.
#
# Was eingerichtet wird:
#   apt:     aria2, ffmpeg, python3-venv, curl (nur falls fehlend)
#   uv:      Python-Paketverwaltung (Benutzerkonto, ~/.local/bin)
#   venvs:   $KYDON_DATEN/_venv (Werkzeuge: OpenCV, NumPy, SciPy, pandas, DVC, Scrapy)
#            $KYDON_DATEN/_venv-fiftyone (FiftyOne, lokal, Telemetrie aus)
#            $KYDON_DATEN/_venv-crawl (Crawl4AI ohne LLM-API)
#   npm:     Abhängigkeiten des Repos (npm ci), Playwright-Chromium (auf dem Lenovo erlaubt)
#            Playwright CLI in $KYDON_DATEN/_werkzeuge/node
#   DVC:     lokaler Cache $KYDON_DATEN/_dvc-cache (in .dvc/config.local, nicht im Git)
#   Datei:   $KYDON_DATEN/_umgebung.env mit Ort, GPU, Arbeiterzahl (von run-all.sh und vlm-*.sh gelesen)
#
# GPU: wird nur erkannt und festgehalten. GPU-Pakete (z. B. CUDA-Builds) installieren die Pakete, die sie
# brauchen (R13-L, R13-X2), anhand von KYDON_GPU aus _umgebung.env.

set -euo pipefail
HIER="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HIER/../.." && pwd)"
INFRA="$REPO/tools/motion-validation/infra"

MIT_FIFTYONE=1; MIT_CRAWL=1; MIT_APT=1
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run|--trocken) export KYDON_DRY_RUN=1 ;;
    --daten) export KYDON_DATEN="$2"; shift ;;
    --ohne-fiftyone) MIT_FIFTYONE=0 ;;
    --ohne-crawl) MIT_CRAWL=0 ;;
    --ohne-apt) MIT_APT=0 ;;
    -h|--hilfe|--help) sed -n '2,25p' "$0"; exit 0 ;;
    *) echo "Unbekannte Option: $1" >&2; exit 2 ;;
  esac
  shift
done
# shellcheck source=lib-umgebung.sh
source "$HIER/lib-umgebung.sh"

kydon_umgebung_zeigen
[ "$KYDON_ORT" = "lenovo-wsl2" ] || kydon_warn "nicht unter WSL2 erkannt (Ort: $KYDON_ORT) – das Skript läuft trotzdem, ist aber für den Lenovo gedacht"
if [ -r /etc/os-release ]; then . /etc/os-release; kydon_log "System: ${PRETTY_NAME:-unbekannt}"; fi

# 1. Platz: Werkzeuge ~5 GB, Datensätze Priorität 1–7 ~40 GB, Reserve
kydon_lauf mkdir -p "$KYDON_DATEN"
kydon_platz_pruefen "$KYDON_DATEN" "${KYDON_MIN_GB:-60}" || { [ "$KYDON_DRY_RUN" = "1" ] || exit 1; }

# 2. Systempakete (nur fehlende)
fehlend=()
command -v aria2c >/dev/null || fehlend+=(aria2)
command -v ffmpeg >/dev/null || fehlend+=(ffmpeg)
command -v curl   >/dev/null || fehlend+=(curl)
python3 -c 'import venv' 2>/dev/null || fehlend+=(python3-venv)
if [ ${#fehlend[@]} -gt 0 ]; then
  if [ "$MIT_APT" = "1" ]; then
    kydon_log "apt: ${fehlend[*]}"
    kydon_als_root apt-get update -qq || true
    kydon_als_root env DEBIAN_FRONTEND=noninteractive apt-get install -y "${fehlend[@]}" || kydon_warn "apt nicht möglich – aria2-Hülle fällt dann auf den eigenen Downloader zurück"
  else
    kydon_warn "fehlend, aber --ohne-apt: ${fehlend[*]}"
  fi
else
  kydon_log "Systempakete vorhanden (aria2, ffmpeg, curl, venv)"
fi

# 3. Node ≥ 22
if command -v node >/dev/null; then
  nv="$(node -p 'process.versions.node.split(".")[0]')"
  [ "$nv" -ge 22 ] || kydon_warn "Node $nv gefunden, benötigt ≥ 22 (z. B. über nvm: nvm install 22)"
  kydon_log "Node $(node --version)"
else
  kydon_fehler "Node fehlt. Empfehlung ohne sudo: nvm (https://github.com/nvm-sh/nvm), dann: nvm install 22"
  [ "$KYDON_DRY_RUN" = "1" ] || exit 1
fi

# 4. uv (Benutzerkonto)
export PATH="$HOME/.local/bin:$PATH"
if ! command -v uv >/dev/null; then
  if command -v pipx >/dev/null; then kydon_lauf pipx install uv
  else
    kydon_log "uv über das offizielle Installationsskript (astral.sh, Benutzerkonto, ohne sudo)"
    if [ "$KYDON_DRY_RUN" = "1" ]; then echo "  (trocken) curl -LsSf https://astral.sh/uv/install.sh | sh"
    else curl -LsSf https://astral.sh/uv/install.sh | env UV_NO_MODIFY_PATH=1 sh; fi
  fi
fi
kydon_log "uv: $(command -v uv >/dev/null && uv --version || echo 'noch nicht vorhanden')"
export UV_CACHE_DIR="$KYDON_DATEN/_uv-cache"

venv_aus_sperrdatei() { # <ziel> <requirements>
  local ziel="$1" req="$2"
  if [ -x "$ziel/bin/python" ] && [ -f "$ziel/.kydon-req.sha256" ] && sha256sum -c --status "$ziel/.kydon-req.sha256" 2>/dev/null; then
    kydon_log "venv aktuell: $ziel"; return 0
  fi
  kydon_log "venv: $ziel ← $(basename "$req")"
  kydon_lauf uv venv --allow-existing --python 3.12 "$ziel"
  kydon_lauf uv pip install --python "$ziel/bin/python" -r "$req"
  [ "$KYDON_DRY_RUN" = "1" ] || sha256sum "$req" > "$ziel/.kydon-req.sha256"
}

# 5. Python-Umgebungen aus den gepinnten Sperrdateien
venv_aus_sperrdatei "$KYDON_DATEN/_venv" "$INFRA/requirements-werkzeuge.txt"
[ "$MIT_FIFTYONE" = "1" ] && venv_aus_sperrdatei "$KYDON_DATEN/_venv-fiftyone" "$INFRA/requirements-fiftyone.txt"
[ "$MIT_CRAWL" = "1" ] && venv_aus_sperrdatei "$KYDON_DATEN/_venv-crawl" "$INFRA/requirements-crawl.txt"

# 6. Repo-Abhängigkeiten und Browser (auf dem Lenovo ist playwright install zulässig)
if [ -d "$REPO/node_modules" ] && [ "$REPO/node_modules/.package-lock.json" -nt "$REPO/package-lock.json" ]; then
  kydon_log "node_modules aktuell"
else
  kydon_lauf bash -c "cd '$REPO' && npm ci --no-audit --no-fund"
fi
if [ "$KYDON_ORT" != "gehostet" ]; then
  kydon_lauf bash -c "cd '$REPO' && npx playwright install chromium"
fi

# 7. Playwright CLI (Agenten-Browsersteuerung), außerhalb des Repos
if [ ! -x "$KYDON_DATEN/_werkzeuge/node/node_modules/.bin/playwright-cli" ]; then
  kydon_lauf mkdir -p "$KYDON_DATEN/_werkzeuge/node"
  kydon_lauf bash -c "cd '$KYDON_DATEN/_werkzeuge/node' && { [ -f package.json ] || echo '{\"name\":\"kydon-werkzeuge\",\"private\":true}' > package.json; } && npm install --no-audit --no-fund @playwright/cli@0.1.27"
fi

# 8. DVC: lokaler Cache, keine Analytik
if [ -x "$KYDON_DATEN/_venv/bin/dvc" ] || [ "$KYDON_DRY_RUN" = "1" ]; then
  kydon_lauf mkdir -p "$KYDON_DATEN/_dvc-cache"
  kydon_lauf bash -c "cd '$REPO' && '$KYDON_DATEN/_venv/bin/dvc' cache dir --local '$KYDON_DATEN/_dvc-cache' && '$KYDON_DATEN/_venv/bin/dvc' config --local core.analytics false"
fi

# 9. Umgebungsdatei für run-all.sh und vlm-*.sh
ARBEITER="$(kydon_arbeiter)"
if [ "$KYDON_DRY_RUN" = "1" ]; then
  kydon_log "(trocken) würde $KYDON_DATEN/_umgebung.env schreiben: ORT=$KYDON_ORT GPU=$KYDON_GPU ARBEITER=$ARBEITER"
else
  cat > "$KYDON_DATEN/_umgebung.env" <<EOF
# Erzeugt von scripts/r13/setup-wsl2.sh am $(date -Iseconds). Keine Geheimnisse.
KYDON_DATEN=$KYDON_DATEN
KYDON_ORT=$KYDON_ORT
KYDON_GPU=$KYDON_GPU
KYDON_GPU_NAME="$KYDON_GPU_NAME"
KYDON_GPU_VRAM_MB=$KYDON_GPU_VRAM_MB
KYDON_CUDA_TREIBER=$KYDON_CUDA_TREIBER
KYDON_ARBEITER=$ARBEITER
FIFTYONE_DO_NOT_TRACK=true
FIFTYONE_DATABASE_DIR=$KYDON_DATEN/_fiftyone/db
UV_CACHE_DIR=$KYDON_DATEN/_uv-cache
EOF
  kydon_log "geschrieben: $KYDON_DATEN/_umgebung.env"
fi

# 10. Kurzprüfung
[ "$KYDON_DRY_RUN" = "1" ] || bash "$HIER/werkzeuge-pruefen.sh" || true
kydon_log "Fertig. Gesamtlauf: bash scripts/r13/run-all.sh"
