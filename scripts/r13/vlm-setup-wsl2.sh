#!/usr/bin/env bash
# R13-L: Lokale Vision-Language-Modelle auf dem Lenovo ThinkPad P15 Gen 2 (WSL2, Ubuntu 24.04) einrichten.
#
#   bash scripts/r13/vlm-setup-wsl2.sh [--dry-run] [--modell auto|smolvlm2-500m|qwen3vl-2b|qwen3vl-4b|qwen3vl-8b|gemma4-e2b]
#                                      [--laufzeit llamacpp|ollama|beide] [--daten DIR] [--ohne-build]
#
# Voraussetzung: scripts/r13/setup-wsl2.sh (R13-W) wurde ausgeführt; dieses Skript nutzt dessen
# lib-umgebung.sh (GPU-/Ort-Erkennung) und ergänzt nur das, was für lokale VLM nötig ist.
#
# Was passiert (idempotent, alles im Benutzerkonto außer optional apt für Build-Werkzeuge):
#   1. Ort, GPU (nvidia-smi, /usr/lib/wsl/lib/nvidia-smi, /dev/dxg, lspci), RAM, Kerne ermitteln
#   2. Modell nach GPU-Speicher und RAM wählen (oder --modell)
#   3. llama.cpp aus Quelle bauen (gepinnter Stand; CUDA, wenn nvcc vorhanden, sonst CPU) – Ziel llama-mtmd-cli
#      optional Ollama (offizielles Installationsskript, braucht sudo) – nur mit --laufzeit ollama|beide
#   4. Gewichte (GGUF + mmproj) von Hugging Face laden, SHA-256 gegen die festgehaltene Prüfsumme prüfen
#   5. venv $KYDON_DATEN/_venv-l (NumPy, Pillow, Matplotlib, scikit-learn; gepinnt)
#   6. $KYDON_DATEN/_umgebung-vlm.env schreiben (von vlm-run.sh gelesen)
#
# Keine Geheimnisse, keine Konten, keine Telemetrie, keine Cloud-Modelle. Nach dem Laden läuft alles offline.

set -euo pipefail
HIER="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

MODELL="auto"; LAUFZEIT="llamacpp"; MIT_BUILD=1; LADEN=0
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run|--trocken) export KYDON_DRY_RUN=1 ;;
    --laden) LADEN=1 ;;
    --modell) MODELL="$2"; shift ;;
    --laufzeit) LAUFZEIT="$2"; shift ;;
    --daten) export KYDON_DATEN="$2"; shift ;;
    --ohne-build) MIT_BUILD=0 ;;
    -h|--hilfe|--help) sed -n '2,20p' "$0"; exit 0 ;;
    *) echo "Unbekannte Option: $1" >&2; exit 2 ;;
  esac
  shift
done
# Nachladesperre (R13.21-R §4): ohne ausdrückliches --laden keine Gewichte-Abrufe von Hugging Face.
if [ "$LADEN" != "1" ] && [ "${KYDON_DRY_RUN:-0}" != "1" ]; then
  echo "Abgebrochen: VLM-Gewichte werden nur mit --laden geladen (Nachladesperre, R13.21-R §4)." >&2
  echo "Vorschau ohne Abruf: bash scripts/r13/vlm-setup-wsl2.sh --dry-run" >&2
  exit 3
fi
# shellcheck source=lib-umgebung.sh
source "$HIER/lib-umgebung.sh"

# Gepinnter llama.cpp-Stand (Quelltextstand vom 20.12.2026; der Bau in der Entwicklungsumgebung wurde nach der
# Betreiberentscheidung «keine VLM-Gewichte hier» abgebrochen – auf dem Lenovo erstmals vollständig gebaut).
LLAMA_REPO="https://github.com/ggml-org/llama.cpp"
LLAMA_COMMIT="${KYDON_LLAMA_COMMIT:-80d05b1e6341d6b2c40833417e9b9ce9ea82d3b7}"
LLAMA_DIR="$KYDON_DATEN/_werkzeuge/llama.cpp"
MODELLE_DIR="$KYDON_DATEN/_modelle/vlm"

# Modellkatalog: Kennung | HF-Repo | Revision | Sprachmodell-Datei | SHA-256 | mmproj-Datei | SHA-256 | Lizenz
# Prüfsummen = LFS-SHA-256 laut Hugging-Face-API (abgerufen 20.12.2026). Nur Apache-2.0-Modelle im Katalog.
katalog() {
  case "$1" in
    smolvlm2-500m) echo "ggml-org/SmolVLM2-500M-Video-Instruct-GGUF|ccd7aae53bcb1997355c2f094959e72b3642ce17|SmolVLM2-500M-Video-Instruct-Q8_0.gguf|6f67b8036b2469fcd71728702720c6b51aebd759b78137a8120733b4d66438bc|mmproj-SmolVLM2-500M-Video-Instruct-Q8_0.gguf|921dc7e259f308e5b027111fa185efcbf33db13f6e35749ddf7f5cdb60ef520b|apache-2.0" ;;
    qwen3vl-2b) echo "Qwen/Qwen3-VL-2B-Instruct-GGUF|52d6c8ffea26cc873ac5ad116f8631268d7eb503|Qwen3VL-2B-Instruct-Q4_K_M.gguf|089d75c52f4b7ffc56ba998ffc50aae89fcafc755f9e7208aacca281dca6c2ae|mmproj-Qwen3VL-2B-Instruct-Q8_0.gguf|f9a68fabba69c3b81e153367b2c7521030b0fa8bb0de400c9599c8e6725f9c82|apache-2.0" ;;
    qwen3vl-4b|qwen3vl-8b|gemma4-e2b)
      # Noch ohne festgeschriebene Prüfsumme («api»): hole() bricht ab. Vor dem Lenovo-Lauf die LFS-SHA-256 aus der
      # HF-Metadaten-API in diese Zeilen eintragen (nur Metadaten, keine Gewichte).
      case "$1" in
        qwen3vl-4b) echo "Qwen/Qwen3-VL-4B-Instruct-GGUF|main|Qwen3VL-4B-Instruct-Q4_K_M.gguf|api|mmproj-Qwen3VL-4B-Instruct-Q8_0.gguf|api|apache-2.0" ;;
        qwen3vl-8b) echo "Qwen/Qwen3-VL-8B-Instruct-GGUF|main|Qwen3VL-8B-Instruct-Q4_K_M.gguf|api|mmproj-Qwen3VL-8B-Instruct-Q8_0.gguf|api|apache-2.0" ;;
        gemma4-e2b) echo "ggml-org/gemma-4-E2B-it-GGUF|main|gemma-4-E2B-it-Q8_0.gguf|api|mmproj-gemma-4-E2B-it-Q8_0.gguf|api|apache-2.0" ;;
      esac ;;
    *) return 1 ;;
  esac
}

# 1. Umgebung
kydon_umgebung_zeigen
RAM_GB="$(kydon_ram_gb)"
if command -v lspci >/dev/null 2>&1; then
  kydon_log "lspci (Grafik): $(lspci 2>/dev/null | grep -Ei 'vga|3d|display' | sed 's/^[^ ]* //' | tr '\n' ';' || true)"
else
  kydon_log "lspci nicht vorhanden (unter WSL2 zeigt es die GPU meist ohnehin nicht; maßgeblich ist nvidia-smi)"
fi
[ -e /dev/dxg ] && kydon_log "/dev/dxg vorhanden (WSL2-GPU-Brücke)"

# 2. Modellwahl
if [ "$MODELL" = "auto" ]; then
  if [ "$KYDON_GPU" = "nvidia" ] && [ "${KYDON_GPU_VRAM_MB:-0}" -ge 7500 ]; then MODELL="qwen3vl-8b"
  elif [ "$KYDON_GPU" = "nvidia" ] && [ "${KYDON_GPU_VRAM_MB:-0}" -ge 3500 ]; then MODELL="qwen3vl-4b"
  elif [ "$RAM_GB" -ge 16 ]; then MODELL="qwen3vl-4b"   # CPU: 4B läuft, ist aber langsam (Minuten je Kontaktbogen)
  else MODELL="qwen3vl-2b"
  fi
  kydon_log "Modell automatisch gewählt: $MODELL (GPU $KYDON_GPU, VRAM ${KYDON_GPU_VRAM_MB:-0} MB, RAM $RAM_GB GB)"
fi
EINTRAG="$(katalog "$MODELL")" || { kydon_fehler "unbekanntes Modell $MODELL"; exit 2; }
IFS='|' read -r REPO REV LM LM_SHA MMP MMP_SHA LIZENZ <<<"$EINTRAG"
kydon_log "Modell: $REPO ($LM + $MMP), Lizenz $LIZENZ"

# 3a. llama.cpp bauen
baue_llama() {
  if [ -x "$LLAMA_DIR/build/bin/llama-mtmd-cli" ] && [ "$(git -C "$LLAMA_DIR" rev-parse HEAD 2>/dev/null)" = "$LLAMA_COMMIT" ] \
     && [ -f "$LLAMA_DIR/build/.kydon-backend" ] && [ "$(cat "$LLAMA_DIR/build/.kydon-backend")" = "$1" ]; then
    kydon_log "llama.cpp vorhanden ($LLAMA_COMMIT, $1)"; return 0
  fi
  for w in git cmake g++; do command -v "$w" >/dev/null || kydon_als_root env DEBIAN_FRONTEND=noninteractive apt-get install -y git cmake build-essential || true; done
  if [ ! -d "$LLAMA_DIR/.git" ]; then
    kydon_lauf mkdir -p "$(dirname "$LLAMA_DIR")"
    # Abrufschutz (entscheidungen-api-recherche.md §4): keine LFS-Dateien, Blobs erst beim Auschecken,
    # Ordner models/ (Test-Vokabulare als GGUF) wird nicht ausgecheckt.
    kydon_lauf env GIT_LFS_SKIP_SMUDGE=1 git clone --filter=blob:none --no-checkout "$LLAMA_REPO" "$LLAMA_DIR"
    kydon_lauf git -C "$LLAMA_DIR" sparse-checkout set --no-cone '/*' '!/models/'
  fi
  kydon_lauf git -C "$LLAMA_DIR" fetch --depth 1 origin "$LLAMA_COMMIT" || true
  kydon_lauf env GIT_LFS_SKIP_SMUDGE=1 git -C "$LLAMA_DIR" checkout --detach "$LLAMA_COMMIT"
  local opt=(-DLLAMA_CURL=OFF -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_SERVER=ON -DCMAKE_BUILD_TYPE=Release)
  [ "$1" = "cuda" ] && opt+=(-DGGML_CUDA=ON)
  kydon_lauf cmake -S "$LLAMA_DIR" -B "$LLAMA_DIR/build" "${opt[@]}"
  kydon_lauf cmake --build "$LLAMA_DIR/build" --target llama-mtmd-cli llama-server -j "$(kydon_arbeiter)"
  [ "$KYDON_DRY_RUN" = "1" ] || echo "$1" > "$LLAMA_DIR/build/.kydon-backend"
}
BACKEND="cpu"
if [ "$KYDON_GPU" = "nvidia" ]; then
  if command -v nvcc >/dev/null 2>&1 || [ -x /usr/local/cuda/bin/nvcc ]; then
    export PATH="/usr/local/cuda/bin:$PATH"; BACKEND="cuda"
  else
    kydon_warn "NVIDIA-GPU erkannt, aber kein CUDA-Toolkit (nvcc). Gebaut wird für CPU."
    kydon_warn "Für GPU: CUDA-Toolkit für WSL-Ubuntu nach NVIDIA-Anleitung installieren (keinen Linux-Treiber in WSL installieren),"
    kydon_warn "dann dieses Skript erneut ausführen. Der Windows-Treiber stellt die GPU bereits über /dev/dxg bereit."
  fi
fi
if [ "$LAUFZEIT" != "ollama" ] && [ "$MIT_BUILD" = "1" ]; then baue_llama "$BACKEND"; fi

# 3b. Ollama (optional; installiert einen Systemdienst, braucht sudo)
if [ "$LAUFZEIT" = "ollama" ] || [ "$LAUFZEIT" = "beide" ]; then
  if command -v ollama >/dev/null 2>&1; then kydon_log "Ollama vorhanden: $(ollama --version 2>/dev/null | head -1)"
  elif [ "$KYDON_DRY_RUN" = "1" ]; then echo "  (trocken) curl -fsSL https://ollama.com/install.sh | sh"
  else
    kydon_log "Ollama über das offizielle Installationsskript (ollama.com)"
    curl -fsSL https://ollama.com/install.sh | sh
  fi
  kydon_warn "Ollama-Modelle kommen aus der Ollama-Bibliothek (Modellname dort nachsehen, hier nicht geprüft), nicht von HF; Prüfung per Digest."
fi

# 4. Gewichte mit Prüfsumme
# Keine Prüfsumme aus der HF-API beim ersten Abruf (kein Vertrauen beim Erstabruf, R13.21-R §4):
# jede Datei braucht eine im Skript festgeschriebene SHA-256 (64 Hex-Zeichen). Fehlt sie: nicht laden.
hole() { # <datei> <sha256>
  local datei="$1" sha="$2" ziel="$MODELLE_DIR/$REPO/$1"
  kydon_lauf mkdir -p "$MODELLE_DIR/$REPO"
  if ! echo "$sha" | grep -Eq '^[0-9a-f]{64}$'; then
    if [ "$KYDON_DRY_RUN" = "1" ]; then kydon_warn "(trocken) $datei: keine festgeschriebene SHA-256 – beim echten Lauf nicht geladen"; return 0; fi
    kydon_fehler "keine festgeschriebene SHA-256 für $datei – Modell nicht geladen (Prüfsumme vorher im Katalog eintragen)"; exit 1
  fi
  if [ -f "$ziel" ] && echo "$sha  $ziel" | sha256sum -c --status 2>/dev/null; then kydon_log "Gewicht geprüft: $datei"; return 0; fi
  kydon_lauf curl -fL -C - --retry 3 -o "$ziel" "https://huggingface.co/$REPO/resolve/$REV/$datei"
  if [ "$KYDON_DRY_RUN" != "1" ]; then
    echo "$sha  $ziel" | sha256sum -c --status || { kydon_fehler "Prüfsumme falsch: $datei (Datei entfernt)"; rm -f "$ziel"; exit 1; }
    kydon_log "Gewicht geladen und geprüft: $datei"
  fi
}
kydon_platz_pruefen "$KYDON_DATEN" 12 || { [ "$KYDON_DRY_RUN" = "1" ] || exit 1; }
if [ "$LAUFZEIT" != "ollama" ]; then
  hole "$LM" "$LM_SHA"
  hole "$MMP" "$MMP_SHA"
fi

# 5. Python-Umgebung für Renderer und Lauf (eigene venv, R13-W-venvs bleiben unberührt)
REQ="$(cd "$HIER/../.." && pwd)/tools/motion-validation/abstrakt/requirements.txt"
VENV_L="$KYDON_DATEN/_venv-l"
export PATH="$HOME/.local/bin:$PATH" UV_CACHE_DIR="$KYDON_DATEN/_uv-cache"
if [ -x "$VENV_L/bin/python" ] && [ -f "$VENV_L/.kydon-req.sha256" ] && sha256sum -c --status "$VENV_L/.kydon-req.sha256" 2>/dev/null; then
  kydon_log "venv aktuell: $VENV_L"
elif command -v uv >/dev/null 2>&1 || [ "$KYDON_DRY_RUN" = "1" ]; then
  kydon_lauf uv venv --allow-existing --python 3.12 "$VENV_L"
  kydon_lauf uv pip install --python "$VENV_L/bin/python" -r "$REQ"
  [ "$KYDON_DRY_RUN" = "1" ] || sha256sum "$REQ" > "$VENV_L/.kydon-req.sha256"
else
  kydon_warn "uv fehlt – zuerst scripts/r13/setup-wsl2.sh (R13-W) ausführen"
fi

# 6. Umgebungsdatei
NGL=0; [ "$BACKEND" = "cuda" ] && NGL=99
if [ "$KYDON_DRY_RUN" = "1" ]; then
  kydon_log "(trocken) würde $KYDON_DATEN/_umgebung-vlm.env schreiben: MODELL=$MODELL BACKEND=$BACKEND NGL=$NGL"
else
  cat > "$KYDON_DATEN/_umgebung-vlm.env" <<EOF
# Erzeugt von scripts/r13/vlm-setup-wsl2.sh am $(date -Iseconds). Keine Geheimnisse.
KYDON_VLM_MODELL=$MODELL
KYDON_VLM_REPO=$REPO
KYDON_VLM_LM=$MODELLE_DIR/$REPO/$LM
KYDON_VLM_MMPROJ=$MODELLE_DIR/$REPO/$MMP
KYDON_VLM_LIZENZ=$LIZENZ
KYDON_VLM_BACKEND=$BACKEND
KYDON_VLM_NGL=$NGL
KYDON_VLM_CLI=$LLAMA_DIR/build/bin/llama-mtmd-cli
KYDON_LLAMA_COMMIT=$LLAMA_COMMIT
EOF
  kydon_log "geschrieben: $KYDON_DATEN/_umgebung-vlm.env"
fi
kydon_log "Fertig. Lauf: bash scripts/r13/vlm-run.sh --punkte \$KYDON_DATEN/_ergebnisse/mydeadlift"
