#!/usr/bin/env bash
# R13.20-H: Modellvergleich (MediaPipe lite/full/heavy, MoveNet, RTMPose) auf dem Lenovo ThinkPad P15 Gen 2
# (WSL2, Ubuntu 24.04) einrichten.
#
#   bash scripts/r13/modelle-setup-wsl2.sh [--dry-run] [--laden] [--daten DIR] [--gpu auto|ja|nein] [--mit-gross]
#
# Nachladesperre (R13.21-R, Betreiberentscheidung 21.12.2026 §4): OHNE --laden lädt dieses Skript nichts
# (Abbruch mit Hinweis, Exit 3). --dry-run zeigt nur den Plan. Jede Datei braucht eine festgeschriebene
# SHA-256 im Katalog; fehlt sie, wird nicht geladen (kein Erstabruf-Vertrauen).
#
# Voraussetzung: scripts/r13/setup-wsl2.sh (R13-W) wurde ausgeführt (Node, Chromium für Playwright, uv, Manifeste).
# Was passiert (idempotent; nur im Benutzerkonto, kein sudo):
#   1. Ort, GPU (lib-umgebung.sh: nvidia-smi, /usr/lib/wsl/lib/nvidia-smi, /dev/dxg), Kerne, RAM, Platz
#   2. venv $KYDON_DATEN/_venv-modelle aus tools/motion-validation/modelle/requirements.txt (gepinnt);
#      mit NVIDIA (--gpu auto|ja) onnxruntime-gpu statt onnxruntime (nur RTMPose nutzt CUDA; LiteRT und
#      MediaPipe im Browser rechnen auf der CPU)
#   3. Gewichte EINZELN von festen URLs, jede mit SHA-256 aus tools/motion-validation/modelle/katalog.json bzw.
#      altpose/gewichte.json geprüft; falsche Prüfsumme → Datei gelöscht, Abbruch. Vor jedem Abruf Größe per
#      Kopfabfrage prüfen (Obergrenze 120 MB je Datei). Keine Repositories, kein Git-LFS, keine Massendownloads
#      (entscheidungen-api-recherche.md §4). RTMPose: aus dem Zip nur end2end.onnx und JSON (keine Bilder).
#      --mit-gross: zusätzlich RTMPose-l (105 MB). Ohne festgeschriebene Prüfsumme im Katalog wird sie NICHT geladen.
#   4. $KYDON_DATEN/_umgebung-modelle.env (von modelle-lauf.sh gelesen)
#
# Lizenzlage (Einzelheiten docs/r13/r13-20-modelle.md): MediaPipe und MoveNet Apache-2.0; RTMPose/YOLOX-Gewichte
# ungeklärt (K2) – nur lokale, interne Bewertung, nie im Produkt. Nicht geladen: ViTPose, YOLO-Pose, YOLO-NAS-Pose,
# Sapiens, OpenPose (Lizenz). Keine Geheimnisse, keine Konten, keine Telemetrie. Nach dem Laden läuft alles offline.

set -euo pipefail
HIER="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HIER/../.." && pwd)"
GPU_WAHL="auto"; MIT_GROSS=0; LADEN=0
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run|--trocken) export KYDON_DRY_RUN=1 ;;
    --laden) LADEN=1 ;;
    --daten) export KYDON_DATEN="$2"; shift ;;
    --gpu) GPU_WAHL="$2"; shift ;;
    --mit-gross) MIT_GROSS=1 ;;
    -h|--hilfe|--help) sed -n '2,30p' "$0"; exit 0 ;;
    *) echo "Unbekannte Option: $1" >&2; exit 2 ;;
  esac
  shift
done
# Nachladesperre: ohne ausdrückliches --laden keine Abrufe (auch kein venv, keine Zips).
if [ "$LADEN" != "1" ] && [ "${KYDON_DRY_RUN:-0}" != "1" ]; then
  echo "Abgebrochen: Modellgewichte werden nur mit --laden geladen (Nachladesperre, R13.21-R §4)." >&2
  echo "Vorschau ohne Abruf: bash scripts/r13/modelle-setup-wsl2.sh --dry-run" >&2
  exit 3
fi
# shellcheck source=lib-umgebung.sh
source "$HIER/lib-umgebung.sh"
MV="$REPO/tools/motion-validation"
MOD="$KYDON_DATEN/_modelle"
MAX_BYTES=$((120 * 1024 * 1024))

# 1. Umgebung
kydon_umgebung_zeigen
[ "$KYDON_ORT" = "lenovo-wsl2" ] || kydon_warn "nicht auf dem Lenovo (Ort: $KYDON_ORT) – Einrichtung trotzdem möglich, Ergebnisse werden so gekennzeichnet"
kydon_platz_pruefen "$KYDON_DATEN" 4 || { [ "$KYDON_DRY_RUN" = "1" ] || exit 1; }
CUDA=0
case "$GPU_WAHL" in
  ja) CUDA=1 ;;
  auto) [ "$KYDON_GPU" = "nvidia" ] && CUDA=1 ;;
  nein) CUDA=0 ;;
  *) kydon_fehler "--gpu auto|ja|nein"; exit 2 ;;
esac
kydon_log "RTMPose mit CUDA: $([ $CUDA = 1 ] && echo ja || echo nein) (GPU: $KYDON_GPU)"

# 2. venv
VENV="$KYDON_DATEN/_venv-modelle"
REQ="$MV/modelle/requirements.txt"
export PATH="$HOME/.local/bin:$PATH" UV_CACHE_DIR="$KYDON_DATEN/_uv-cache"
STEMPEL="$(sha256sum "$REQ" | cut -d' ' -f1)-cuda$CUDA"
if [ -x "$VENV/bin/python" ] && [ "$(cat "$VENV/.kydon-req" 2>/dev/null)" = "$STEMPEL" ]; then
  kydon_log "venv aktuell: $VENV"
elif command -v uv >/dev/null 2>&1 || [ "$KYDON_DRY_RUN" = "1" ]; then
  kydon_lauf uv venv --allow-existing --python 3.12 "$VENV"
  kydon_lauf uv pip install --python "$VENV/bin/python" -r "$REQ"
  if [ "$CUDA" = "1" ]; then
    ORT_V="$(sed -n 's/^onnxruntime==//p' "$REQ")"
    kydon_lauf uv pip uninstall --python "$VENV/bin/python" onnxruntime
    kydon_lauf uv pip install --python "$VENV/bin/python" "onnxruntime-gpu==$ORT_V"
    kydon_warn "onnxruntime-gpu braucht CUDA 12 und cuDNN 9 (Bibliotheken in WSL2: CUDA-Toolkit für WSL-Ubuntu, KEIN Linux-Treiber)"
  fi
  [ "$KYDON_DRY_RUN" = "1" ] || echo "$STEMPEL" > "$VENV/.kydon-req"
else
  kydon_fehler "uv fehlt – zuerst scripts/r13/setup-wsl2.sh (R13-W) ausführen"; exit 1
fi

# 3. Gewichte
groesse_ok() { # <url> → Größe per Kopfabfrage prüfen (Weiterleitungen folgen)
  local n
  n="$(curl -sIL --max-time 30 "$1" | tr -d '\r' | awk 'tolower($1)=="content-length:" {n=$2} END {print n+0}')"
  if [ "${n:-0}" -gt "$MAX_BYTES" ]; then kydon_fehler "zu groß ($n B > $MAX_BYTES): $1"; return 1; fi
  [ "${n:-0}" -gt 0 ] || kydon_warn "Größe unbekannt (keine Kopfangabe): $1"
}
hole() { # <url> <ziel> <sha256>  – ohne festgeschriebene Prüfsumme wird nichts geladen
  # Rückgabe: 0 = bereit/geladen, 2 = im Trockenlauf übersprungen (keine Prüfsumme; kein Fehler)
  local url="$1" ziel="$2" sha="$3"
  if ! echo "$sha" | grep -Eq '^[0-9a-f]{64}$'; then
    if [ "$KYDON_DRY_RUN" = "1" ]; then
      printf '  (trocken) übersprungen: %s – keine SHA-256 im Katalog, beim Abruf festschreiben; nicht geladen\n' "$(basename "$ziel")"
      return 2
    fi
    kydon_fehler "keine festgeschriebene SHA-256 für $(basename "$ziel") im Katalog – nicht geladen"; exit 1
  fi
  kydon_lauf mkdir -p "$(dirname "$ziel")"
  if [ -f "$ziel" ] && echo "$sha  $ziel" | sha256sum -c --status 2>/dev/null; then kydon_log "geprüft: $(basename "$ziel")"; return 0; fi
  if [ "$KYDON_DRY_RUN" = "1" ]; then printf '  (trocken) curl -fL %s → %s (SHA-256 %s)\n' "$url" "$ziel" "$sha"; return 0; fi
  groesse_ok "$url"
  curl -fL --retry 3 --max-filesize "$MAX_BYTES" -o "$ziel.teil" "$url"
  if ! echo "$sha  $ziel.teil" | sha256sum -c --status; then rm -f "$ziel.teil"; kydon_fehler "Prüfsumme falsch: $url"; exit 1; fi
  mv "$ziel.teil" "$ziel"; kydon_log "geladen und geprüft: $(basename "$ziel")"
}
# Liste aus dem Katalog: url|ziel|sha|art (art: datei | zip:<onnx-sha> | tflite:<tflite-sha>)
liste() {
  python3 - "$MV/modelle/katalog.json" "$MV/altpose/gewichte.json" "$MOD" "$MIT_GROSS" <<'PY'
import json, sys
kat, gew, mod, gross = json.load(open(sys.argv[1])), json.load(open(sys.argv[2])), sys.argv[3], sys.argv[4] == '1'
gw = {g['name']: g for g in gew['gewichte']}
for m in kat['modelle']:
    i = m['id']
    if i == 'mediapipe-heavy':
        d = m['dateien'][0]; print(f"{d['url']}|{mod}/mediapipe/{d['name']}|{d['sha256']}|datei")
    elif i.startswith('movenet-'):
        d = m['dateien'][0]; print(f"{d['url']}|{mod}/movenet/{d['name']}|{d['sha256']}|datei")
    elif i == 'rtmpose-t-halpe26':
        d = m['dateien'][0]; z = d['url'].rsplit('/', 1)[1]
        print(f"{d['url']}|{mod}/rtmlib/zip/{z}|{d['zipSha256']}|zip:{d['sha256']}")
    elif i == 'litehrnet-18-coco':
        d = m['dateien'][0]; z = d['url'].rsplit('/', 1)[1]
        print(f"{d['url']}|{mod}/litehrnet/zip/{z}|{d['zipSha256']}|tflite:{d['sha256']}")
    elif i == 'rtmpose-l-halpe26' and gross:
        d = m['dateien'][0]; z = d['url'].rsplit('/', 1)[1]
        # Keine Prüfsumme im Katalog: hole() bricht ab, RTMPose-l wird nicht geladen.
        print(f"{d['url']}|{mod}/rtmlib/zip/{z}|nicht-festgeschrieben|zip:")
for n in ('rtmpose-s-halpe26', 'rtmpose-m-halpe26', 'yolox-tiny-humanart'):
    g = gw[n]; z = g['url'].rsplit('/', 1)[1]
    print(f"{g['url']}|{mod}/rtmlib/zip/{z}|{g['zipSha256']}|zip:{g['onnxSha256']}")
PY
}
entpacke() { # <zip> <onnx-sha|leer>: nur end2end.onnx und JSON nach rtmlib/onnx/<name>/
  local zip="$1" soll="$2" name ordner
  name="$(basename "$zip" .zip)"; ordner="$MOD/rtmlib/onnx/$name"
  if [ -n "$soll" ] && [ -f "$ordner/end2end.onnx" ] && echo "$soll  $ordner/end2end.onnx" | sha256sum -c --status 2>/dev/null; then return 0; fi
  kydon_lauf mkdir -p "$ordner"
  kydon_lauf unzip -o -j -q "$zip" "*/end2end.onnx" "*.json" -d "$ordner"
  if [ "$KYDON_DRY_RUN" != "1" ] && [ -n "$soll" ]; then
    echo "$soll  $ordner/end2end.onnx" | sha256sum -c --status || { kydon_fehler "ONNX-Prüfsumme falsch: $ordner"; rm -f "$ordner/end2end.onnx"; exit 1; }
  fi
}
while IFS='|' read -r URL ZIEL SHA ART; do
  [ -n "$URL" ] || continue
  rc=0; hole "$URL" "$ZIEL" "$SHA" || rc=$?
  [ "$rc" = 2 ] && continue # Trockenlauf: nicht festgeschrieben → übersprungen, kein Entpacken
  [ "$rc" = 0 ] || exit 1
  case "$ART" in
    zip:*) entpacke "$ZIEL" "${ART#zip:}" ;;
    tflite:*) # nur die .tflite-Datei aus dem Zip (LiteHRNet, Qualcomm AI Hub), Prüfsumme danach
      t="$(dirname "$(dirname "$ZIEL")")/litehrnet.tflite"
      if ! { [ -f "$t" ] && echo "${ART#tflite:}  $t" | sha256sum -c --status 2>/dev/null; }; then
        kydon_lauf unzip -o -j -q "$ZIEL" "*.tflite" -d "$(dirname "$t")"
        if [ "$KYDON_DRY_RUN" != "1" ]; then
          echo "${ART#tflite:}  $t" | sha256sum -c --status || { kydon_fehler "TFLite-Prüfsumme falsch: $t"; rm -f "$t"; exit 1; }
        fi
      fi ;;
  esac
done < <(liste)
for v in lite full; do
  [ -f "$REPO/public/models/pose_landmarker_$v.task" ] && kydon_log "MediaPipe $v aus public/models (im Repo)" || kydon_warn "public/models/pose_landmarker_$v.task fehlt"
done

# 4. Umgebungsdatei
if [ "$KYDON_DRY_RUN" = "1" ]; then
  kydon_log "(trocken) würde $KYDON_DATEN/_umgebung-modelle.env schreiben: CUDA=$CUDA"
else
  cat > "$KYDON_DATEN/_umgebung-modelle.env" <<EOF
# Erzeugt von scripts/r13/modelle-setup-wsl2.sh am $(date -Iseconds). Keine Geheimnisse.
KYDON_PY=$VENV/bin/python
KYDON_MODELLE_CUDA=$CUDA
KYDON_MODELLE_ORT=$KYDON_ORT
KYDON_MODELLE_GPU=$KYDON_GPU
EOF
  kydon_log "geschrieben: $KYDON_DATEN/_umgebung-modelle.env"
fi
kydon_log "Fertig. Lauf: bash scripts/r13/modelle-lauf.sh [--dry-run] [--alle]"
