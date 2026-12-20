#!/usr/bin/env bash
# R13: vorhandene Werkzeuge und Versionen zeigen (npm run motion:werkzeuge). Ändert nichts.
HIER="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
: "${KYDON_DATEN:=$( [ -d /home/user/kydon-daten ] && echo /home/user/kydon-daten || echo "$HOME/kydon-daten")}"
# shellcheck source=lib-umgebung.sh
source "$HIER/lib-umgebung.sh"
kydon_umgebung_zeigen
v() { printf '  %-18s %s\n' "$1" "$2"; }
v aria2c   "$(aria2c --version 2>/dev/null | head -1 || echo fehlt)"
v ffmpeg   "$(ffmpeg -version 2>/dev/null | head -1 | cut -d' ' -f3 || echo fehlt)"
v node     "$(node --version 2>/dev/null || echo fehlt)"
v uv       "$(uv --version 2>/dev/null || echo fehlt)"
py() { [ -x "$1/bin/python" ] && "$1/bin/python" -I -c "$2" 2>/dev/null || echo fehlt; }
v werkzeuge-venv "$(py "$KYDON_DATEN/_venv" 'import cv2,numpy,scipy,pandas,scrapy,dvc; print("opencv",cv2.__version__,"numpy",numpy.__version__,"scrapy",scrapy.__version__,"dvc",dvc.__version__)')"
v fiftyone "$(py "$KYDON_DATEN/_venv-fiftyone" 'import importlib.metadata as m; print(m.version("fiftyone"))')"
v crawl4ai "$(py "$KYDON_DATEN/_venv-crawl" 'import importlib.metadata as m; print(m.version("crawl4ai"))')"
v playwright-cli "$("$KYDON_DATEN/_werkzeuge/node/node_modules/.bin/playwright-cli" --version 2>/dev/null || echo fehlt)"
