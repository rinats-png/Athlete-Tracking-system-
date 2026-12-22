#!/bin/bash
# Baut den Testkatalog aus dem Git-Stand (kein Arbeitsbaum) und schreibt forschung/out/TESTKATALOG.json
# Aufruf: katalog.sh [git-ref]   (Standard: umbau/integration)
set -euo pipefail
F=${KYDON_FORSCHUNG:-$(cd "$(dirname "$0")/.." && pwd)}
REPO=${KYDON_REPO:-$PWD}; REF=${1:-umbau/integration}
HASH=$(git -C "$REPO" rev-parse --verify "$REF^{commit}")
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir "$T/code" "$T/lauf"
git -C "$REPO" archive "$HASH" src | tar -x -C "$T/code"
{
  echo "export { TEST_CATALOG } from '@/data/testCatalog'"
  echo "export { REFERENCES } from '@/data/references'"
  echo "export { referencesForTest } from '@/domain/testModel'"
  echo "export { DISCIPLINES } from '@/data/sportProfiles'"
  echo "export { REFERENZBASIS } from '@/data/referenceBase/index'"
} > "$T/code/eintritt.ts"
"$REPO/node_modules/.bin/esbuild" "$T/code/eintritt.ts" --bundle --platform=node --format=esm \
  --alias:@="$T/code/src" --log-level=error --outfile="$T/lauf/app.mjs" --define:import.meta.env='{}'
cp "$F/lauf/dump.mjs" "$T/lauf/dump.mjs"
node "$T/lauf/dump.mjs" "$T/lauf/app.mjs" "$F/out" "$HASH" "$REF"
