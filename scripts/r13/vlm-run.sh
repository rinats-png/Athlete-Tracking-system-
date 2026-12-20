#!/usr/bin/env bash
# R13-L: Gesamtlauf lokaler Vision-Language-Modelle über abstrahierte (und nur nach Freigabe: Original-)Bildfolgen.
#
#   bash scripts/r13/vlm-run.sh [--dry-run] [--eingabe DIR] [--punkte DIR] [--aus DIR] [--darstellung kontakt_2d]
#                               [--variante normalisiert] [--original DIR] [--threads N]
#
# Ablauf (alles lokal, nichts verlässt den Rechner):
#   1. _umgebung.env (R13-W) und _umgebung-vlm.env (vlm-setup-wsl2.sh) lesen; Ort muss lenovo-wsl2 sein,
#      sonst wird als «entwicklungsumgebung» gekennzeichnet.
#   2. Optional: Punktdateien (--punkte, z. B. $KYDON_DATEN/_ergebnisse/mydeadlift) mit abstrahiere.py
#      neu rendern → $KYDON_DATEN/_abstrakt/lenovo (nie ins Repo).
#   3. vlm_lauf.py: je Kontaktbogen blinde Frage nach der Wiederholungszahl; Rohantwort zuerst sichern,
#      dann kydon.annotation.v1 mit Herkunft ki_visuell_geprueft, Label ort=lenovo_lokal.
#   4. Originalbilder (--original DIR mit blinden Bildpaketen von R13-V) nur, wenn
#      $KYDON_DATEN/_freigabe-original.txt in der ersten Zeile «zulaessig» enthält (Betreiberentscheidung).
#   Vergleich mit Referenzen getrennt danach: tools/motion-validation/abstrakt/vlm_auswertung.py.
#
# Idempotent im Sinne von: bereits gerenderte Kennungen werden nicht neu gerendert, wenn --punkte fehlt;
# Rohantworten werden nur angehängt (jede Zeile mit Zeit, Modell, Ort). Keine Geheimnisse.

set -euo pipefail
HIER="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HIER/../.." && pwd)"
ABSTRAKT="$REPO/tools/motion-validation/abstrakt"

EINGABE=""; PUNKTE=""; AUS=""; DARST="kontakt_2d"; VARIANTE="normalisiert"; ORIGINAL=""; THREADS=""
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run|--trocken) export KYDON_DRY_RUN=1 ;;
    --eingabe) EINGABE="$2"; shift ;;
    --punkte) PUNKTE="$2"; shift ;;
    --aus) AUS="$2"; shift ;;
    --darstellung) DARST="$2"; shift ;;
    --variante) VARIANTE="$2"; shift ;;
    --original) ORIGINAL="$2"; shift ;;
    --threads) THREADS="$2"; shift ;;
    -h|--hilfe|--help) sed -n '2,22p' "$0"; exit 0 ;;
    *) echo "Unbekannte Option: $1" >&2; exit 2 ;;
  esac
  shift
done
# shellcheck source=lib-umgebung.sh
source "$HIER/lib-umgebung.sh"
# shellcheck disable=SC1091
[ -f "$KYDON_DATEN/_umgebung.env" ] && set -a && . "$KYDON_DATEN/_umgebung.env" && set +a
if [ -f "$KYDON_DATEN/_umgebung-vlm.env" ]; then
  # shellcheck disable=SC1091
  set -a; . "$KYDON_DATEN/_umgebung-vlm.env"; set +a
elif [ "${KYDON_DRY_RUN:-0}" = "1" ]; then
  kydon_warn "_umgebung-vlm.env fehlt – im Trockenlauf mit Platzhaltern"
  KYDON_VLM_CLI="llama-mtmd-cli"; KYDON_VLM_LM="modell.gguf"; KYDON_VLM_MMPROJ="mmproj.gguf"; KYDON_VLM_REPO="?"; KYDON_VLM_NGL=0; KYDON_LLAMA_COMMIT="?"
else
  kydon_fehler "_umgebung-vlm.env fehlt – zuerst: bash scripts/r13/vlm-setup-wsl2.sh"; exit 1
fi

kydon_ort_erkennen
case "$KYDON_ORT" in
  lenovo-wsl2) ORT="lenovo_lokal" ;;
  *) ORT="entwicklungsumgebung"; kydon_warn "nicht auf dem Lenovo (Ort: $KYDON_ORT) – Ergebnisse werden als «entwicklungsumgebung» gekennzeichnet" ;;
esac
: "${THREADS:=$(kydon_arbeiter)}"
EINGABE="${EINGABE:-$KYDON_DATEN/_abstrakt/lenovo}"
AUS="${AUS:-$KYDON_DATEN/_annotationen/vlm-$(date +%Y%m%d)}"
case "$AUS$EINGABE" in "$REPO"*) kydon_fehler "Ein-/Ausgaben nie im Repo"; exit 1 ;; esac

PY="$KYDON_DATEN/_venv-l/bin/python"; [ -x "$PY" ] || PY="python3"
TROCKEN=(); [ "${KYDON_DRY_RUN:-0}" = "1" ] && TROCKEN=(--trocken)

# 2. Rendern aus Punktdateien (optional)
if [ -n "$PUNKTE" ]; then
  mapfile -t DATEIEN < <(find "$PUNKTE" -maxdepth 3 -name '*.json' ! -name '_*' ! -name '*.wahrheit.json' | sort)
  kydon_log "rendern: ${#DATEIEN[@]} Punktdateien → $EINGABE"
  if [ "${#DATEIEN[@]}" -gt 0 ]; then
    kydon_lauf "$PY" -I "$ABSTRAKT/abstrahiere.py" --ausgabe "$EINGABE" --varianten "$VARIANTE" --darstellungen skelett2d,koerper,winkel "${DATEIEN[@]}" || kydon_warn "einzelne Dateien nicht gerendert"
  fi
fi

# 3. Abstrahierte Kontaktbögen
if [ -d "$EINGABE" ] || [ "${KYDON_DRY_RUN:-0}" = "1" ]; then
  kydon_log "VLM: $KYDON_VLM_REPO · $(basename "$KYDON_VLM_LM") · Ort $ORT · Threads $THREADS · GPU-Schichten $KYDON_VLM_NGL"
  kydon_lauf nice -n 10 "$PY" -I "$ABSTRAKT/vlm_lauf.py" --cli "$KYDON_VLM_CLI" --lm "$KYDON_VLM_LM" --mmproj "$KYDON_VLM_MMPROJ" \
    --repo "$KYDON_VLM_REPO" --llama-commit "$KYDON_LLAMA_COMMIT" --eingabe "$EINGABE" --aus "$AUS" --ort "$ORT" \
    --datensatz "${KYDON_DATENSATZ:-unbekannt}" --darstellung "$DARST" --variante "$VARIANTE" --threads "$THREADS" --ngl "$KYDON_VLM_NGL" "${TROCKEN[@]}"
else
  kydon_warn "keine abstrahierten Darstellungen in $EINGABE (mit --punkte rendern)"
fi

# 4. Originalbilder nur nach Freigabe
if [ -n "$ORIGINAL" ]; then
  if [ "$(head -1 "$KYDON_DATEN/_freigabe-original.txt" 2>/dev/null)" = "zulaessig" ]; then
    kydon_log "Originalbildpakete (Freigabe vorhanden): $ORIGINAL"
    kydon_lauf nice -n 10 "$PY" -I "$ABSTRAKT/vlm_lauf.py" --cli "$KYDON_VLM_CLI" --lm "$KYDON_VLM_LM" --mmproj "$KYDON_VLM_MMPROJ" \
      --repo "$KYDON_VLM_REPO" --llama-commit "$KYDON_LLAMA_COMMIT" --eingabe "$ORIGINAL" --aus "$AUS/original" --ort "$ORT" \
      --threads "$THREADS" --ngl "$KYDON_VLM_NGL" --original-freigabe "${TROCKEN[@]}"
  else
    kydon_warn "Originalbilder übersprungen: keine Freigabe ($KYDON_DATEN/_freigabe-original.txt)"
  fi
fi
kydon_log "Fertig. Rohantworten und Annotationen: $AUS"
