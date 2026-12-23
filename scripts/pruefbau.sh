#!/bin/bash
# Prüfbau in ein eigenes Verzeichnis (R12.0).
#
#   scripts/pruefbau.sh <Ausgabeverzeichnis>
#
# Setzt die Variablen aus .env.example und VITE_TRAINING_PLAN=preview, prüft die
# Typen und baut nach <Ausgabeverzeichnis>. Danach prüfen mit
#   KYDON_DIST=<Ausgabeverzeichnis> KYDON_PORT=<Port> npx playwright test …
# So prüft jeder Lauf genau seinen eigenen Bau (kein geteiltes dist, kein geteilter Port).
set -euo pipefail
OUT="${1:?Ausgabeverzeichnis angeben}"
cd "$(dirname "$0")/.."
while IFS='=' read -r k v; do [[ "$k" =~ ^[A-Z_]+$ ]] && export "$k=$v"; done < .env.example
export VITE_TRAINING_PLAN=preview VITE_PLAN_ADVICE=preview
echo "Prüfbau → $OUT (VITE_TRAINING_PLAN=$VITE_TRAINING_PLAN, VITE_BILLING=${VITE_BILLING:-}, VITE_PLAN_ASSIGN=${VITE_PLAN_ASSIGN:-})"
npx tsc -b
npx vite build --outDir "$OUT" --emptyOutDir
# Die Schalter des Baus neben dem Bau ablegen (nicht darin: das Verzeichnis wird ausgeliefert).
# playwright.config.ts liest sie bei KYDON_DIST, damit Prüffälle, die nach einem Schalter
# fragen, denselben Stand sehen wie der Bau — sonst würden sie still übersprungen.
env | grep -E '^VITE_(TRAINING_PLAN|BILLING|PLAN_ASSIGN|PLAN_ADVICE|RACE_WEATHER|CHECKIN_SHARE|AI_PHRASE)=' | sort > "${OUT%/}.env"
echo "Schalter: ${OUT%/}.env"
