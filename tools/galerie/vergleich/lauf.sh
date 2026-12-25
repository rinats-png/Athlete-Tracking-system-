#!/bin/bash
# lauf.sh <referenzordner> <ausgabe> [D] – Vergleichstafeln A–C, mit D auch die korrigierte Spalte.
#   D: Commit/Zweig (wird gebaut) oder Ordner eines fertigen Baus (mit index.html).
#   C ist der unabhängig bewertete Stand: C_ATHLET (001–056) und C_TEAM (098–104).
#   NUR=001,104-130 begrenzt die Aufnahmen, OHNE_C=1 nimmt die vorhandenen C-Aufnahmen.
# Bau und Browser laufen hinter einer gemeinsamen Sperre (geteilter Rechner). Für nur einmaliges
# Anstehen: flock /tmp/kydon-browser.lock env KYDON_SPERRE=/tmp/kydon-innen.lock lauf.sh …
set -euo pipefail
WURZEL=$(cd "$(dirname "$0")/../../.." && pwd)
REF=$(cd "$1" && pwd); mkdir -p "$2"; AUS=$(cd "$2" && pwd); D=${3:-}
C_ATHLET=${C_ATHLET:-de71aef61}; C_TEAM=${C_TEAM:-6925bdb06}
PORT=${KYDON_PORT:-4763}; SPERRE=${KYDON_SPERRE:-/tmp/kydon-browser.lock}
case "$AUS/" in "$WURZEL"/*) echo "Ausgabe muss ausserhalb des Repositories liegen"; exit 1;; esac
MODULE=$(cd "$WURZEL" && node -p "require('path').resolve(require.resolve('vite/package.json'),'../..')")

# baue <stand> -> setzt DIST und NAME
baue() {
  if [ -f "$1/index.html" ]; then DIST=$(cd "$1" && pwd); NAME=$(basename "$DIST"); return; fi
  NAME=$(git -C "$WURZEL" rev-parse --short=9 "$1^{commit}")
  local baum="$AUS/_arbeit/baum-$NAME"
  DIST="$AUS/_arbeit/dist-$NAME"
  [ -f "$DIST.env" ] && return   # .env entsteht erst nach einem vollständigen Bau
  mkdir -p "$baum"
  git -C "$WURZEL" archive "$NAME" | tar -x -C "$baum"
  ln -sfn "$MODULE" "$baum/node_modules"
  cp "$WURZEL/scripts/cloud/bau.sh" "$baum/scripts/cloud/bau.sh"
  flock "$SPERRE" "$baum/scripts/cloud/bau.sh" "$DIST"
}

# aufnehmen <spalte> <Ansichten>: rot heisst Befund, die Aufnahmen entstehen trotzdem
aufnehmen() {
  local liste=$2
  [ -n "${NUR:-}" ] && liste=$(comm -12 <(tr , '\n' <<<"$2" | sort) <(tr , '\n' <<<"$NUR" | sort) | paste -sd,)
  [ -z "$liste" ] && return
  for n in ${liste//,/ }; do rm -f "$AUS/_arbeit/$1/$n.png" "$AUS/_arbeit/$1/$n.json"; done
  (cd "$WURZEL" && TZ=Europe/Berlin NUR="$liste" SHOT="$AUS/_arbeit/$1" KYDON_DIST="$DIST" KYDON_PORT="$PORT" PW_AUS="$AUS/_arbeit/pw-$1" \
    flock "$SPERRE" npx playwright test -c tools/galerie/vergleich/pw.config.ts acht --workers=1 --trace off) || echo "Spalte $1: Befunde (rot) siehe oben"
}

ATHLET=001,002,007,013,056; TEAM=098,102,104,098-130,104-130,104-320
kurz() { git -C "$WURZEL" rev-parse --short=9 "$1^{commit}"; }
if [ -z "${OHNE_C:-}" ]; then
  baue "$C_ATHLET"; aufnehmen C $ATHLET
  baue "$C_TEAM"; aufnehmen C $TEAM
fi
ARGS=(--ref "$REF" --c "$AUS/_arbeit/C" --c-stand "$(kurz "$C_ATHLET") / $(kurz "$C_TEAM")" --aus "$AUS")
if [ -n "$D" ]; then baue "$D"; aufnehmen D $ATHLET,$TEAM; ARGS+=(--d "$AUS/_arbeit/D" --d-stand "$NAME"); fi
python3 -I "$WURZEL/tools/galerie/vergleich/vergleich.py" "${ARGS[@]}"
