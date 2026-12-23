#!/bin/bash
# bauen.sh <arbeitsbaum> <ausgabe> <port>
set -e; . /root/kydon-stack/env.sh; cd "$1"
export VITE_SUPABASE_URL=$REAL_API_URL VITE_SUPABASE_PUBLISHABLE_KEY=$REAL_ANON_KEY VITE_BILLING=${VITE_BILLING:-off} VITE_RACE_WEATHER=on VITE_CHECKIN_SHARE=on VITE_AI_PHRASE=on VITE_TRAINING_PLAN=preview VITE_PLAN_ASSIGN=on
npx vite build --outDir "$2" --emptyOutDir 2>&1 | tail -2
! grep -rhoE --exclude=_headers 'https://[a-z]{20}\.supabase\.co' "$2" | grep .
