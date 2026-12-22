#!/bin/bash
# lauf.sh <logdatei> <port> <bau> <sekunden> <arbeiter> <projekt> <playwright-argumente…>
# Mehrere Aufrufe mit eigenem Port und eigener Logdatei dürfen nebeneinander laufen.
log=$1; port=$2; dist=$3; t=$4; w=$5; proj=$6; shift 6
cd "$(dirname "$0")/../.."
KYDON_DIST=$dist KYDON_PORT=$port timeout --signal=INT "$t" npx playwright test "$@" --project="$proj" --workers="$w" --trace off --output="${log}-ergebnis" > "$log" 2>&1; rc=$?
grep -E "^ +[0-9]+ (passed|failed|flaky|skipped|did not run|interrupted)" "$log"; grep -E "^    \[$proj\]" "$log"
exit $rc
