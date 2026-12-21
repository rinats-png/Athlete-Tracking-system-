#!/usr/bin/env bash
# R13-H: Vollauf des Modellvergleichs über alle 131 zulässigen MyDeadlift-Entwicklungsvideos.
#
#   bash scripts/r13/h-vollauf.sh [--dry-run]
#
# Reihenfolge (Priorität aus der Betreiberentscheidung 21.12., Abschnitt 7):
#   1. MediaPipe lite   → extract für alle 131 (R13-P-Punkte bleiben als Vergleich; bitgleich geprüft)
#   2. MoveNet Thunder  → erkennen (fehlende Videos)
#   3. MoveNet Lightning → erkennen
#   4. MediaPipe full   → extract (Browser, CPU)
#   5. MediaPipe heavy  → extract (Browser, CPU)
#   6. Hybride über alle 131 (hybride.py --alle, ohne Posenerkennung) und Zählung aller Quellen
#
# Wiederaufnehmbar: Jede Datei ist ein Video, benannt nach seiner SHA-256. Vorhandene Dateien werden
# nicht neu gerechnet. Bricht der Lauf ab, startet dieselbe Befehlszeile dort weiter, wo er aufgehört hat.
# Jede Posenerkennung und der Zählschritt laufen über die gemeinsame Rechensperre
# `flock $KYDON_DATEN/_rechenlauf.lock` (andere Pakete warten dort ebenfalls).
#
# Nicht Teil dieses Laufs: RTMPose, LiteHRNet, YOLOX (nur Benchmark), ViTPose+ (ausgeschlossen).
# Testgruppe S04/S07 wird über `gemeinsam.entwicklung` ausgeschlossen (siehe modelle.mjs).
# Fortschritt und Prüfsummen: `node tools/motion-validation/modelle/vollauf.mjs`.
set -euo pipefail

HIER="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HIER/../.." && pwd)"
DATEN="${KYDON_DATEN:-/home/user/kydon-daten}"
export KYDON_DATEN="$DATEN"
TROCKEN=0
[ "${1:-}" = "--dry-run" ] && TROCKEN=1

LOGS="$DATEN/_ergebnisse/r13-20h/logs"
mkdir -p "$LOGS"
LOG="$LOGS/h-vollauf-$(date +%Y%m%d-%H%M%S).log"
SPERRE="$DATEN/_rechenlauf.lock"
cd "$REPO"

if [ "$TROCKEN" = "1" ]; then
  node tools/motion-validation/modelle/modelle.mjs --alle --schritt erkennen,mediapipe --modelle movenet-thunder,movenet-lightning --mp full,heavy --trocken
  exit 0
fi

{
  echo "# h-vollauf $(date -u +%Y-%m-%dT%H:%M:%SZ) Commit=$(git rev-parse --short HEAD) Kerne=$(nproc)"
  echo "## 1: MediaPipe lite (extract, Neulauf für den Vergleich mit R13-P)"
  node tools/motion-validation/modelle/modelle.mjs --alle --schritt mediapipe --mp lite
  echo "## 2+3: MoveNet Thunder und Lightning (erkennen)"
  node tools/motion-validation/modelle/modelle.mjs --alle --schritt erkennen --modelle movenet-thunder,movenet-lightning --faeden 2
  echo "## 4+5: MediaPipe full und heavy (extract)"
  node tools/motion-validation/modelle/modelle.mjs --alle --schritt mediapipe --mp full,heavy
  echo "## 6: Hybride über alle Entwicklungsvideos (keine Posenerkennung)"
  flock "$SPERRE" nice -n 15 /home/user/kydon-daten/_venv-modelle/bin/python -I tools/motion-validation/modelle/hybride.py --datensatz mydeadlift --alle
  echo "## Zählung aller Quellen durch den Produktzähler"
  flock "$SPERRE" nice -n 15 node tools/motion-validation/modelle/zaehlen.mjs --datensatz mydeadlift
  echo "## Ende $(date -u +%Y-%m-%dT%H:%M:%SZ)"
} 2>&1 | tee "$LOG"
