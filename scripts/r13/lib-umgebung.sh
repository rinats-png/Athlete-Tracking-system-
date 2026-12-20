# shellcheck shell=bash
# Gemeinsame Funktionen für die R13-Skripte (setup-wsl2.sh, run-all.sh, fiftyone.sh, vlm-*.sh).
# Nur einbinden (`source`), nicht ausführen. Keine Geheimnisse, kein sudo-Zwang.
#
# Wiederverwendbar für andere Pakete (z. B. R13-L, lokale Vision-Language-Modelle):
#   source "$(dirname "$0")/lib-umgebung.sh"
#   kydon_gpu_erkennen        → KYDON_GPU, KYDON_GPU_NAME, KYDON_GPU_VRAM_MB, KYDON_CUDA_TREIBER
#   kydon_ort_erkennen        → KYDON_ORT (lenovo-wsl2 | gehostet | linux)
#   kydon_arbeiter            → Ausgabe: sinnvolle Arbeiterzahl
#   kydon_platz_pruefen DIR GB
#   kydon_lauf CMD…           → führt aus oder zeigt nur (KYDON_DRY_RUN=1)

: "${KYDON_DATEN:=$HOME/kydon-daten}"
: "${KYDON_DRY_RUN:=0}"

kydon_log()    { printf '[r13 %s] %s\n' "$(date +%H:%M:%S)" "$*"; }
kydon_warn()   { printf '[r13 %s] WARNUNG: %s\n' "$(date +%H:%M:%S)" "$*" >&2; }
kydon_fehler() { printf '[r13 %s] FEHLER: %s\n' "$(date +%H:%M:%S)" "$*" >&2; }

# Führt einen Befehl aus; im Trockenlauf wird er nur angezeigt.
kydon_lauf() {
  if [ "$KYDON_DRY_RUN" = "1" ]; then
    printf '  (trocken) %s\n' "$*"
    return 0
  fi
  "$@"
}

# sudo nur, wenn nötig und vorhanden; sonst Rückgabe 1 mit Hinweis.
kydon_als_root() {
  if [ "$(id -u)" = "0" ]; then kydon_lauf "$@"
  elif command -v sudo >/dev/null 2>&1; then kydon_lauf sudo "$@"
  else kydon_warn "kein root/sudo – bitte selbst ausführen: $*"; return 1
  fi
}

# Verarbeitungsort (Betreiberentscheidung 20.12.2026: Lenovo lokal ≠ gehostete Umgebung).
kydon_ort_erkennen() {
  if grep -qi microsoft /proc/version 2>/dev/null; then
    KYDON_ORT="lenovo-wsl2"
  elif [ -n "${CLAUDE_CODE_REMOTE:-}${CCR_AGENT_PROXY_ENABLED:-}" ]; then
    KYDON_ORT="gehostet"
  else
    KYDON_ORT="linux"
  fi
  export KYDON_ORT
}

# GPU zur Laufzeit ermitteln. Unter WSL2 liegt nvidia-smi unter /usr/lib/wsl/lib, die GPU-Brücke ist /dev/dxg.
# Ergebnis:
#   KYDON_GPU=nvidia         NVIDIA-GPU mit Treiber nutzbar (CUDA möglich)
#   KYDON_GPU=dxg-ohne-nvidia  /dev/dxg vorhanden, aber kein nvidia-smi (z. B. nur Intel-iGPU; DirectML/OpenCL ggf.)
#   KYDON_GPU=keine          nur CPU
kydon_gpu_erkennen() {
  KYDON_GPU="keine"; KYDON_GPU_NAME=""; KYDON_GPU_VRAM_MB=0; KYDON_CUDA_TREIBER=""
  local smi=""
  if command -v nvidia-smi >/dev/null 2>&1; then smi="nvidia-smi"
  elif [ -x /usr/lib/wsl/lib/nvidia-smi ]; then smi="/usr/lib/wsl/lib/nvidia-smi"
  fi
  if [ -n "$smi" ] && "$smi" -L >/dev/null 2>&1; then
    KYDON_GPU="nvidia"
    KYDON_GPU_NAME="$("$smi" --query-gpu=name --format=csv,noheader 2>/dev/null | head -1)"
    KYDON_GPU_VRAM_MB="$("$smi" --query-gpu=memory.total --format=csv,noheader,nounits 2>/dev/null | head -1 | tr -d ' ')"
    KYDON_CUDA_TREIBER="$("$smi" 2>/dev/null | sed -n 's/.*CUDA Version: *\([0-9.]*\).*/\1/p' | head -1)"
  elif [ -e /dev/dxg ]; then
    KYDON_GPU="dxg-ohne-nvidia"
  fi
  export KYDON_GPU KYDON_GPU_NAME KYDON_GPU_VRAM_MB KYDON_CUDA_TREIBER
}

# Arbeiterzahl: Kerne − 2 (Rest für System und Browser), mindestens 1, höchstens KYDON_MAX_ARBEITER (Std. 12).
kydon_arbeiter() {
  local n; n="$(nproc 2>/dev/null || echo 2)"
  local a=$(( n > 2 ? n - 2 : 1 ))
  local max="${KYDON_MAX_ARBEITER:-12}"
  [ "$a" -gt "$max" ] && a="$max"
  echo "$a"
}

# Speicher (GB) des Systems, für Hinweise zu Speicherbedarf.
kydon_ram_gb() { awk '/MemTotal/ {printf "%d", $2/1024/1024}' /proc/meminfo; }

# Freien Platz prüfen: kydon_platz_pruefen <ordner> <mindestens_GB>
kydon_platz_pruefen() {
  local ordner="$1" min_gb="$2" p="$1"
  while [ ! -d "$p" ]; do p="$(dirname "$p")"; done
  local frei_gb; frei_gb="$(df -Pk "$p" | awk 'NR==2 {printf "%d", $4/1024/1024}')"
  if [ "$frei_gb" -lt "$min_gb" ]; then
    kydon_fehler "zu wenig Platz in $ordner: ${frei_gb} GB frei, mindestens ${min_gb} GB nötig"
    return 1
  fi
  kydon_log "Platz in $ordner: ${frei_gb} GB frei (Minimum ${min_gb} GB)"
}

kydon_umgebung_zeigen() {
  kydon_ort_erkennen
  kydon_gpu_erkennen
  kydon_log "Ort: $KYDON_ORT · Kerne: $(nproc) · RAM: $(kydon_ram_gb) GB · Arbeiter: $(kydon_arbeiter)"
  kydon_log "GPU: $KYDON_GPU ${KYDON_GPU_NAME:+($KYDON_GPU_NAME, ${KYDON_GPU_VRAM_MB} MB, CUDA-Treiber $KYDON_CUDA_TREIBER)}"
  kydon_log "Daten: $KYDON_DATEN"
}
