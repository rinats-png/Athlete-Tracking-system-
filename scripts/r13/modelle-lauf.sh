#!/usr/bin/env bash
# R13.20-H: großer Modellvergleich auf dem Lenovo ThinkPad P15 Gen 2 (WSL2) – alle 131 MyDeadlift-Entwicklungsvideos.
#
#   bash scripts/r13/modelle-lauf.sh [--dry-run] [--alle | --stichprobe N] [--schritt erkennen,mediapipe,…]
#                                    [--modelle movenet-lightning,…] [--mp lite,full,heavy] [--faeden N] [--daten DIR]
#
# Ablauf:
#   1. _umgebung.env (R13-W) und _umgebung-modelle.env (modelle-setup-wsl2.sh) lesen; Ort, GPU, Kerne, Platz zeigen
#   2. `node tools/motion-validation/modelle/modelle.mjs` mit den Schritten erkennen → mediapipe → hybride →
#      zaehlen → bericht. Jede Posenerkennung über die Rechensperre `flock $KYDON_DATEN/_rechenlauf.lock`
#      (je Person ein Aufruf). Zwischenspeicher je Video und Modell: Abbruch und Neustart setzen fort.
#   3. Lauf-Protokoll mit Ort, GPU, Kernen und Fadenzahl unter $KYDON_DATEN/_ergebnisse/r13-20h/logs/
#
# Standard auf dem Lenovo: --alle (131 Videos). Fäden: ONNX Runtime/LiteRT bekommen min(Arbeiter, 8) – ein Prozess,
# der Rest bleibt für Chromium und System. CUDA (nur RTMPose), wenn modelle-setup-wsl2.sh es eingerichtet hat.
# Die Testgruppe (S04, S07) bleibt gesperrt; nichts verlässt den Rechner; Ergebnisse nie im Repo außer dem
# aggregierten docs/r13/r13-20-modelle.json.

set -euo pipefail
HIER="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HIER/../.." && pwd)"
WEITER=(); AUSWAHL=(--alle)
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run|--trocken) export KYDON_DRY_RUN=1 ;;
    --daten) export KYDON_DATEN="$2"; shift ;;
    --alle) AUSWAHL=(--alle) ;;
    --stichprobe) AUSWAHL=(--stichprobe "$2"); shift ;;
    --schritt|--modelle|--mp|--faeden) WEITER+=("$1" "$2"); shift ;;
    -h|--hilfe|--help) sed -n '2,18p' "$0"; exit 0 ;;
    *) echo "Unbekannte Option: $1" >&2; exit 2 ;;
  esac
  shift
done
# shellcheck source=lib-umgebung.sh
source "$HIER/lib-umgebung.sh"
# shellcheck disable=SC1091
[ -f "$KYDON_DATEN/_umgebung.env" ] && set -a && . "$KYDON_DATEN/_umgebung.env" && set +a
if [ -f "$KYDON_DATEN/_umgebung-modelle.env" ]; then
  # shellcheck disable=SC1091
  set -a; . "$KYDON_DATEN/_umgebung-modelle.env"; set +a
elif [ "${KYDON_DRY_RUN:-0}" = "1" ]; then
  kydon_warn "_umgebung-modelle.env fehlt – im Trockenlauf mit Standardwerten"
else
  kydon_fehler "_umgebung-modelle.env fehlt – zuerst: bash scripts/r13/modelle-setup-wsl2.sh"; exit 1
fi

kydon_umgebung_zeigen
case "$KYDON_ORT" in
  lenovo-wsl2) ;;
  *) kydon_warn "nicht auf dem Lenovo (Ort: $KYDON_ORT) – Laufzeiten gelten nur für diesen Rechner" ;;
esac
FAEDEN="$(kydon_arbeiter)"; [ "$FAEDEN" -gt 8 ] && FAEDEN=8
case " ${WEITER[*]-} " in *" --faeden "*) ;; *) WEITER+=(--faeden "$FAEDEN") ;; esac
[ "${KYDON_MODELLE_CUDA:-0}" = "1" ] && WEITER+=(--cuda)
command -v flock >/dev/null 2>&1 || { kydon_fehler "flock fehlt (util-linux)"; exit 1; }
kydon_platz_pruefen "$KYDON_DATEN" "${KYDON_MIN_GB:-5}" || { [ "${KYDON_DRY_RUN:-0}" = "1" ] || exit 1; }

LOGS="$KYDON_DATEN/_ergebnisse/r13-20h/logs"
STEMPEL="$(date +%Y%m%d-%H%M%S)"
TROCKEN=(); [ "${KYDON_DRY_RUN:-0}" = "1" ] && TROCKEN=(--trocken)
kydon_log "Modellvergleich: ${AUSWAHL[*]} ${WEITER[*]-} (Python ${KYDON_PY:-venv})"
cd "$REPO"
if [ "${KYDON_DRY_RUN:-0}" = "1" ]; then
  node tools/motion-validation/modelle/modelle.mjs "${AUSWAHL[@]}" "${WEITER[@]}" "${TROCKEN[@]}"
else
  mkdir -p "$LOGS"
  { echo "# modelle-lauf $STEMPEL Ort=$KYDON_ORT GPU=$KYDON_GPU ${KYDON_GPU_NAME:-} Kerne=$(nproc) RAM=$(kydon_ram_gb)GB Faeden=$FAEDEN CUDA=${KYDON_MODELLE_CUDA:-0} Commit=$(git rev-parse --short HEAD 2>/dev/null || echo ?)"
    node tools/motion-validation/modelle/modelle.mjs "${AUSWAHL[@]}" "${WEITER[@]}"; } 2>&1 | tee "$LOGS/lenovo-$STEMPEL.log"
fi
kydon_log "Fertig. Bericht: docs/r13/r13-20-modelle.json und $KYDON_DATEN/_ergebnisse/r13-20h/bericht-detail.json"
