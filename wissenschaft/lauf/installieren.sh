#!/bin/sh
# Installiert die Benutzer-Timer. Aufruf: ./installieren.sh [--entfernen]
set -eu
LAUF=$(cd "$(dirname "$0")" && pwd)
ZIEL=${XDG_CONFIG_HOME:-${HOME:?}/.config}/systemd/user
NAMEN="kydon-forschung kydon-forschung-nachholen"
if [ "${1:-}" = "--entfernen" ]; then
  for n in $NAMEN; do
    systemctl --user disable --now "$n.timer" 2>/dev/null || true
    rm -f -- "${ZIEL:?}/${n:?}.timer" "${ZIEL:?}/${n:?}.service"
  done
  systemctl --user daemon-reload
  echo "Timer entfernt. Daten unter $LAUF/daten bleiben."
  exit 0
fi
case "$LAUF" in *[[:space:]\|\&]*) echo "Pfad mit Leer- oder Sonderzeichen wird nicht unterstützt: $LAUF" >&2; exit 1;; esac
PYTHON="$LAUF/../venv/bin/python"
if [ ! -x "$PYTHON" ]; then
  python3 -m venv "$LAUF/../venv"
  "$PYTHON" -m pip install --only-binary=:all: -r "$LAUF/requirements.txt"
fi
"$PYTHON" -c 'import pydantic, tomllib'
PYTHON=$(cd "$(dirname "$PYTHON")" && pwd)/python
NODE=${KYDON_NODE:-$(command -v node || true)}
mkdir -p "$ZIEL"
for n in $NAMEN; do
  for art in service timer; do
    sed -e "s|@LAUF@|$LAUF|g" -e "s|@PYTHON@|$PYTHON|g" -e "s|@NODE@|$NODE|g" "$LAUF/systemd/$n.$art" > "$ZIEL/$n.$art"
  done
done
systemctl --user daemon-reload
for n in $NAMEN; do systemctl --user enable --now "$n.timer"; done
[ "$(loginctl show-user "$(id -un)" -p Linger --value)" = yes ] || echo "Hinweis: 'loginctl enable-linger' fehlt; Timer laufen sonst nur bei offener Sitzung."
systemctl --user list-timers 'kydon-*' --all --no-pager
