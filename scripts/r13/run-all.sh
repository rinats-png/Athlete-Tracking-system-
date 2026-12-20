#!/usr/bin/env bash
# R13: Gesamtlauf mit einem Befehl (Lenovo/WSL2 oder Linux).
#
#   bash scripts/r13/run-all.sh [--dry-run] [--daten DIR] [--setup] [--dashboard] [-- <Optionen für motion:all>]
#
#   --setup       vorher setup-wsl2.sh ausführen (idempotent)
#   --dashboard   danach das interne Dashboard lokal starten (127.0.0.1:5180)
#   Optionen nach `--` gehen an tools/motion-validation/infra/all.mjs, z. B. -- --ab import --weiter
#
# Liest $KYDON_DATEN/_umgebung.env (von setup-wsl2.sh), setzt Arbeiterzahl aus der Kernzahl,
# prüft den Platz und ruft `npm run motion:all` auf. Fehlende Schritte überspringt motion:all mit Meldung.

set -euo pipefail
HIER="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HIER/../.." && pwd)"
SETUP=0; DASHBOARD=0; WEITER=()
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run|--trocken) export KYDON_DRY_RUN=1 ;;
    --daten) export KYDON_DATEN="$2"; shift ;;
    --setup) SETUP=1 ;;
    --dashboard) DASHBOARD=1 ;;
    --) shift; WEITER=("$@"); break ;;
    -h|--hilfe|--help) sed -n '2,12p' "$0"; exit 0 ;;
    *) echo "Unbekannte Option: $1" >&2; exit 2 ;;
  esac
  shift
done
# shellcheck source=lib-umgebung.sh
source "$HIER/lib-umgebung.sh"

if [ "$SETUP" = "1" ]; then
  setup_args=(--daten "$KYDON_DATEN")
  [ "$KYDON_DRY_RUN" = "1" ] && setup_args+=(--dry-run)
  bash "$HIER/setup-wsl2.sh" "${setup_args[@]}"
fi
if [ -f "$KYDON_DATEN/_umgebung.env" ]; then
  set -a; # shellcheck disable=SC1091
  . "$KYDON_DATEN/_umgebung.env"; set +a
fi
kydon_umgebung_zeigen
export KYDON_ARBEITER="${KYDON_ARBEITER:-$(kydon_arbeiter)}"
export FIFTYONE_DO_NOT_TRACK=true
export PATH="$KYDON_DATEN/_venv/bin:$PATH"
kydon_platz_pruefen "$KYDON_DATEN" "${KYDON_MIN_GB:-20}" || { [ "$KYDON_DRY_RUN" = "1" ] || exit 1; }

cd "$REPO"
status=0
if [ "$KYDON_DRY_RUN" = "1" ]; then
  node tools/motion-validation/infra/all.mjs --trocken "${WEITER[@]}" || status=$?
else
  npm run --silent motion:all -- "${WEITER[@]}" || status=$?
fi

if [ "$DASHBOARD" = "1" ]; then
  kydon_lauf node tools/motion-validation/dashboard/serve.mjs
fi
exit $status
