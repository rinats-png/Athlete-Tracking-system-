#!/bin/bash
# aufbau.sh <git-ref> <arbeitsordner> [ref-der-migrationen] – lokaler Stapel (Datenbank, Anmeldedienst, Edge Runtime) mit den
# Funktionen und Migrationen des genannten Stands. Der Zahlungsanbieter ist nachgestellt (anbieter.mjs).
# Voraussetzung: laufender Docker-Dienst, SUPABASE=<Pfad zur Supabase-CLI>, npm ci im Repository.
# Nichts hier spricht mit einem gehosteten Projekt.
set -euo pipefail
repo=$(cd "$(dirname "$0")/../../.." && pwd); ref=$1; mkdir -p "$2"; werk=$(cd "$2" && pwd); cli=${SUPABASE:-supabase}
export HOME="$werk/home"; mkdir -p "$HOME" "$werk/projekt"; cd "$werk/projekt"
[ -f supabase/config.jsonc ] || "$cli" init >/dev/null
rm -rf supabase/functions supabase/migrations; mkdir -p supabase/functions supabase/migrations
git -C "$repo" archive "$ref" supabase/functions | tar -x -C .
git -C "$repo" archive "${3:-$ref}" supabase/migrations | tar -x -C .
# Nur im Prüfordner: Anbieter auf die Nachbildung umlenken; supabase-js mitliefern statt von esm.sh laden.
sed -i 's#https://api.stripe.com/v1/#http://host.docker.internal:12111/v1/#g' supabase/functions/_shared/stripe.ts
! grep -rq 'api\.stripe\.com/v1' supabase/functions
mkdir -p supabase/functions/_vendor
echo "export * from '@supabase/supabase-js'" | (cd "$repo" && node_modules/.bin/esbuild --bundle --format=esm --platform=browser --outfile="$werk/projekt/supabase/functions/_vendor/supabase.js" --log-level=warning)
grep -rl 'https://esm.sh/@supabase/supabase-js@2' supabase/functions | xargs sed -i "s#'https://esm.sh/@supabase/supabase-js@2'#'../_vendor/supabase.js'#"
{ echo STRIPE_SECRET_KEY=sk_test_nachgestellt; echo STRIPE_WEBHOOK_SECRET=whsec_nachgestellt
  for p in ATHLETE_PLUS ATHLETE_PRO COACH_START COACH_TEAM COACH_PRO; do echo "STRIPE_PRICE_${p}_YEARLY=price_${p,,}_y"; done
  echo STRIPE_PRICE_ATHLETE_TERMIN_ONCE=price_termin; } > supabase/functions/.env
grep -q '"functions": {"stripe-webhook"' supabase/config.jsonc || sed -i 's#"edge_runtime": {#"functions": {"stripe-webhook":{"verify_jwt":false},"track":{"verify_jwt":false}},\n  "edge_runtime": {#' supabase/config.jsonc
"$cli" stop --no-backup >/dev/null 2>&1 || true
"$cli" start -x studio,imgproxy,vector,logflare,realtime,supavisor,postgres-meta,mailpit > "$werk/start.log" 2>&1 || { tail -30 "$werk/start.log"; exit 1; }
"$cli" status -o env 2>/dev/null | grep -E '^(ANON_KEY|API_URL)=' | tr -d '"' > "$werk/zugang.env"
pgrep -f "$repo/scripts/cloud/zahlung/anbieter.mjs" >/dev/null || { nohup node "$repo/scripts/cloud/zahlung/anbieter.mjs" > "$werk/anbieter.log" 2>&1 & echo $! > "$werk/anbieter.pid"; }
echo "Stapel steht (Funktionen $ref, Datenbank ${3:-$ref})."
