#!/usr/bin/env bash
# R13-L: synthetische Punkte erzeugen und die Prüffälle des abstrahierten Renderers ausführen.
#   bash tools/motion-validation/abstrakt/pruefen.sh
# Nur synthetische Daten. Ausgaben unter $KYDON_DATEN/_abstrakt/_synth (nie im Repo).
set -euo pipefail
HIER="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HIER/../../.." && pwd)"
: "${KYDON_DATEN:=$HOME/kydon-daten}"
PY="$KYDON_DATEN/_venv-l/bin/python"; [ -x "$PY" ] || PY=python3
SYNTH="$KYDON_DATEN/_abstrakt/_synth"
# esbuild aus dem nächsten node_modules aufwärts (Worktrees teilen das des Hauptbaums)
ESBUILD=""; D="$REPO"
while [ "$D" != "/" ]; do
  [ -x "$D/node_modules/.bin/esbuild" ] && { ESBUILD="$D/node_modules/.bin/esbuild"; break; }
  D="$(dirname "$D")"
done
[ -n "$ESBUILD" ] || { echo "esbuild nicht gefunden (npm install im Repo ausführen)" >&2; exit 1; }
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
"$ESBUILD" "$HIER/synthExport.ts" --bundle --platform=node --format=esm --outfile="$TMP/synthExport.mjs" --log-level=warning
node "$TMP/synthExport.mjs" "$SYNTH" alle
cd "$HIER" && KYDON_SYNTH="$SYNTH" nice -n 10 "$PY" -m unittest test_abstrakt -v
