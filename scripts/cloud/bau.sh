#!/bin/bash
# bau.sh <ausgabe> [supabase-url] – Prüfbau mit Platzhalter-Server, nie mit der produktiven Adresse.
# Ohne Vorschau: VITE_TRAINING_PLAN=off scripts/cloud/bau.sh <ausgabe>
# Wie die Auslieferung (Vorschau ohne automatische Empfehlungen, Teamziele aus): VITE_PLAN_ADVICE=off scripts/cloud/bau.sh <ausgabe>
# Für den lokalen Stack: KEY=<lokaler Schlüssel> scripts/cloud/bau.sh <ausgabe> http://127.0.0.1:54321
set -euo pipefail
cd "$(dirname "$0")/../.."
OUT=$1; URL=${2:-https://kydon-pruefung-platzhalter.supabase.co}
case "$URL" in https://kydon-pruefung-platzhalter.supabase.co|http://127.0.0.1:*) ;; *) echo "Nur Platzhalter oder 127.0.0.1 erlaubt"; exit 1;; esac
export VITE_SUPABASE_URL=$URL VITE_SUPABASE_PUBLISHABLE_KEY=${KEY:-platzhalter}
export VITE_BILLING=off VITE_RACE_WEATHER=on VITE_CHECKIN_SHARE=on VITE_AI_PHRASE=on VITE_TRAINING_PLAN=${VITE_TRAINING_PLAN:-preview} VITE_PLAN_ASSIGN=on VITE_PLAN_ADVICE=${VITE_PLAN_ADVICE:-preview} VITE_TEAM_GOALS=${VITE_TEAM_GOALS:-$([ "${VITE_PLAN_ADVICE:-}" = off ] && echo off || echo on)}
npx vite build --outDir "$OUT" --emptyOutDir 2>&1 | tail -2
if grep -rhoE --exclude=_headers 'https://[a-z]{20}\.supabase\.co' "$OUT" | grep -q .; then echo "ABBRUCH: fremde Serveradresse im Bau"; exit 1; fi
env | grep -E '^VITE_(TRAINING_PLAN|BILLING|PLAN_ASSIGN|PLAN_ADVICE|RACE_WEATHER|CHECKIN_SHARE|AI_PHRASE|TEAM_GOALS)=' | sort > "$OUT.env"
