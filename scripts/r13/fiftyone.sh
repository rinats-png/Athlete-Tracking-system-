#!/usr/bin/env bash
# R13: FiftyOne-Prototyp lokal starten (npm run motion:fiftyone -- [probe|mydeadlift] [--app]).
#   probe        selbst erzeugte synthetische Probe (Standard)
#   mydeadlift   MyDeadlift-Entwicklungsgruppe (Testgruppe bleibt gesperrt) mit KYDON-Ergebnissen aus R13-P
#   --app        App danach auf 127.0.0.1:5151 offen lassen
# Ort: lokal (Lenovo oder gehostete Umgebung). Keine Uploads, Telemetrie aus. Siehe docs/r13/fiftyone.md.
set -euo pipefail
HIER="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA="$HIER/../../tools/motion-validation/infra"
: "${KYDON_DATEN:=$( [ -d /home/user/kydon-daten ] && echo /home/user/kydon-daten || echo "$HOME/kydon-daten")}"
export KYDON_DATEN FIFTYONE_DO_NOT_TRACK=true
PY="$KYDON_DATEN/_venv-fiftyone/bin/python"
[ -x "$PY" ] || { echo "FiftyOne-Umgebung fehlt: bash scripts/r13/setup-wsl2.sh" >&2; exit 1; }
QUELLE="${1:-probe}"; shift || true
APP=(); [ "${1:-}" = "--app" ] && APP=(--app)
mkdir -p "$KYDON_DATEN/_fiftyone/manifeste"
case "$QUELLE" in
  probe) exec nice -n 10 "$PY" -I -W ignore "$INFRA/fiftyone_prototyp.py" --probe-erzeugen "$KYDON_DATEN/_proben/fiftyone" --name kydon-r13-prototyp --persistent "${APP[@]}" ;;
  mydeadlift)
    M="$KYDON_DATEN/_fiftyone/manifeste/mydeadlift-entwicklung.json"
    "$PY" -I "$INFRA/fiftyone_mydeadlift.py" --out "$M"
    exec nice -n 10 "$PY" -I -W ignore "$INFRA/fiftyone_prototyp.py" --manifest "$M" --name kydon-mydeadlift-entwicklung --persistent "${APP[@]}" ;;
  *) echo "Unbekannte Quelle: $QUELLE (probe|mydeadlift)" >&2; exit 2 ;;
esac
