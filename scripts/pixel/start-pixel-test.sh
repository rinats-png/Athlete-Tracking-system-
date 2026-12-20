#!/usr/bin/env bash
# Pixel-Prüfung über Weg A (R12.19d): EIN Startbefehl in WSL2 (Ubuntu 24.04).
#
#   scripts/pixel/start-pixel-test.sh            # bauen, Server starten, Windows-Seite aufrufen
#   scripts/pixel/start-pixel-test.sh --help
#
# Ablauf:
#   1. Umgebung prüfen (WSL2?, Node, Abhängigkeiten, Port frei).
#   2. Produktionsbau mit scripts/pruefbau.sh (Prüfschalter wie in den Prüffällen).
#   3. Lokalen Server auf festem Port starten:
#      - auslieferungsnaher Prüfserver (R12.19h), sobald im Projekt vorhanden —
#        er liefert die Header aus public/_headers (CSP, Permissions-Policy …);
#      - sonst `vite preview` (ABWEICHUNG: ohne die Header aus public/_headers,
#        das Skript sagt es beim Start deutlich).
#   4. Header-Probe (zeigt, welche Sicherheitsheader tatsächlich ankommen).
#   5. Portweiterleitung zum Telefon:
#      - unter WSL2: startet scripts/pixel/start-pixel-test.ps1 auf der
#        Windows-Seite (adb unter Windows: adb reverse, chrome://inspect);
#      - unter Linux mit eigenem adb (z. B. usbipd in WSL): adb reverse direkt.
#   6. Server läuft im Vordergrund; Strg+C beendet ihn und hebt die Weiterleitung auf.
#
# Keine externe Bereitstellung, kein Tunnel: das Telefon erreicht den Server nur
# über das USB-Kabel (adb reverse) unter http://localhost:<Port> — ein sicherer
# Kontext, Kamera und Service Worker gehen dort.
#
# Anleitung: docs/r12/pixel-test-anleitung.md
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PORT="${KYDON_PIXEL_PORT:-4173}"
HOST="${KYDON_PIXEL_HOST:-127.0.0.1}"
OUT="${KYDON_PIXEL_DIST:-${HOME:-/tmp}/.cache/kydon-pixel/dist}"
BUILD=1
WINDOWS=1
DRY=0
OPEN_PATH="/profil/pruefmodus"

usage() {
  cat <<EOF
Pixel-Prüfung über Weg A — ein Startbefehl (WSL2 oder Linux).

  scripts/pixel/start-pixel-test.sh [Optionen]

Optionen:
  --port N        fester Port (Vorgabe ${PORT}; Umgebung KYDON_PIXEL_PORT)
  --host ADR      Bindeadresse des Servers (Vorgabe ${HOST}; KYDON_PIXEL_HOST).
                  Nur falls Windows den Server unter localhost nicht erreicht
                  (WSL2 im NAT-Modus ohne localhostForwarding): --host 0.0.0.0
  --dist DIR      Bauverzeichnis (Vorgabe ${OUT}; KYDON_PIXEL_DIST)
  --no-build      vorhandenen Bau in DIR verwenden
  --no-windows    Windows-Seite nicht aufrufen (Anweisungen werden ausgegeben)
  --dry-run       nur prüfen und anzeigen, was geschähe; nichts bauen, nichts starten
  -h, --help      diese Hilfe
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --port) PORT="${2:?Port fehlt}"; shift 2 ;;
    --host) HOST="${2:?Adresse fehlt}"; shift 2 ;;
    --dist) OUT="${2:?Verzeichnis fehlt}"; shift 2 ;;
    --no-build) BUILD=0; shift ;;
    --no-windows) WINDOWS=0; shift ;;
    --dry-run) DRY=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unbekannte Option: $1" >&2; usage >&2; exit 2 ;;
  esac
done

[[ "$PORT" =~ ^[0-9]+$ ]] && (( PORT >= 1024 && PORT <= 65535 )) || { echo "✘ Port muss zwischen 1024 und 65535 liegen: $PORT" >&2; exit 2; }

say()  { printf '\n\033[1m▸ %s\033[0m\n' "$*"; }
ok()   { printf '  ✔ %s\n' "$*"; }
warn() { printf '  ⚠ %s\n' "$*"; }
fail() { printf '  ✘ %s\n' "$*" >&2; exit 1; }
run()  { if (( DRY )); then printf '  (Trockenlauf) %s\n' "$*"; else "$@"; fi; }

cd "$ROOT"

# ---------------------------------------------------------------------------
say "1/6 Umgebung"
IS_WSL=0
if grep -qiE 'microsoft|wsl' /proc/version 2>/dev/null; then IS_WSL=1; fi
if (( IS_WSL )); then
  ok "WSL erkannt ($(. /etc/os-release 2>/dev/null; echo "${PRETTY_NAME:-Linux}"))"
  MODE=""
  if command -v wslinfo >/dev/null 2>&1; then MODE="$(wslinfo --networking-mode 2>/dev/null || true)"; fi
  case "$MODE" in
    mirrored) ok "WSL-Netzwerk: mirrored — Windows erreicht den Server unter localhost" ;;
    nat) ok "WSL-Netzwerk: NAT — Windows erreicht den Server über localhostForwarding (Standard: an)" ;;
    "") warn "WSL-Netzwerkmodus unbekannt (wslinfo fehlt oder zu alt). Die Windows-Seite prüft die Erreichbarkeit." ;;
    *) warn "WSL-Netzwerkmodus: $MODE — die Windows-Seite prüft die Erreichbarkeit." ;;
  esac
else
  ok "kein WSL — Linux direkt (adb muss hier laufen)"
fi

command -v node >/dev/null 2>&1 || fail "Node.js fehlt. Installieren: scripts/pixel/install-wsl.sh"
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
(( NODE_MAJOR >= 20 )) || fail "Node.js $NODE_MAJOR ist zu alt (mindestens 20). Installieren: scripts/pixel/install-wsl.sh"
ok "Node.js $(node --version)"
# Auflösung wie Node selbst (auch ein node_modules weiter oben zählt, z. B. in Worktrees).
if ! node -e 'require.resolve("vite/package.json")' >/dev/null 2>&1; then
  warn "Abhängigkeiten fehlen — npm ci"
  run npm ci
else
  ok "Abhängigkeiten vorhanden"
fi

port_busy() {
  node -e '
    const s = require("net").createServer();
    s.once("error", () => process.exit(0));
    s.once("listening", () => s.close(() => process.exit(1)));
    s.listen(Number(process.argv[1]), process.argv[2]);
  ' "$PORT" "$HOST"
}
if port_busy; then
  fail "Port $PORT ist belegt (läuft der Server schon?). Anderen Port: --port 4174 — dann aber auch auf der Windows-Seite denselben Port."
fi
ok "Port $PORT frei (Bindeadresse $HOST)"

# ---------------------------------------------------------------------------
say "2/6 Produktionsbau"
if (( BUILD )); then
  run scripts/pruefbau.sh "$OUT"
  (( DRY )) || ok "Bau in $OUT"
else
  [[ -f "$OUT/index.html" ]] || (( DRY )) || fail "Kein Bau in $OUT (ohne --no-build bauen)"
  ok "vorhandener Bau: $OUT"
fi
# Die Erkennung braucht die MediaPipe-Laufzeit im Bau. vite.config.ts kopiert sie aus
# node_modules/@mediapipe/tasks-vision/wasm — fehlt dort node_modules (z. B. in einem
# Git-Worktree, dessen Pakete weiter oben liegen), fehlt sie still und die Kamera
# meldet «Die Erkennung läuft auf diesem Gerät nicht».
if (( ! DRY )); then
  for f in mediapipe/vision_wasm_internal.wasm mediapipe/vision_wasm_internal.js models/pose_landmarker_lite.task models/pose_landmarker_full.task; do
    [[ -s "$OUT/$f" ]] || fail "Im Bau fehlt $f — Kamerazählung ginge nicht. node_modules im Projektordner? (npm ci, dann neu bauen)"
  done
  ok "MediaPipe-Laufzeit und Modelle lite/full im Bau"
fi

# ---------------------------------------------------------------------------
say "3/6 Server"
# Auslieferungsnaher Prüfserver (R12.19h): erster vorhandener Kandidat oder KYDON_PIXEL_SERVER.
# Erwartete Aufrufform: node <Skript> --dist <DIR> --port <PORT> --host <ADR>
SERVER_SCRIPT="${KYDON_PIXEL_SERVER:-}"
if [[ -z "$SERVER_SCRIPT" ]]; then
  for cand in scripts/auslieferungsServer.mjs scripts/pruefserver.mjs scripts/r12/pruefserver.mjs scripts/auslieferung/pruefserver.mjs scripts/serveDist.mjs; do
    if [[ -f "$cand" ]]; then SERVER_SCRIPT="$cand"; break; fi
  done
fi
if [[ -n "$SERVER_SCRIPT" ]]; then
  [[ -f "$SERVER_SCRIPT" ]] || fail "Prüfserver nicht gefunden: $SERVER_SCRIPT"
  SERVER=(node "$SERVER_SCRIPT" --dist "$OUT" --port "$PORT" --host "$HOST")
  SERVER_KIND="pruefserver"
  ok "auslieferungsnaher Prüfserver: $SERVER_SCRIPT (Header aus public/_headers)"
else
  # vite direkt (nicht über npx): ein einziger Prozess, den Strg+C sicher beendet.
  VITE_JS="$(dirname "$(node -p 'require.resolve("vite/package.json")')")/bin/vite.js"
  SERVER=(node "$VITE_JS" preview --outDir "$OUT" --port "$PORT" --host "$HOST" --strictPort)
  SERVER_KIND="vite-preview"
  warn "ABWEICHUNG: kein auslieferungsnaher Prüfserver (R12.19h) im Projekt — es läuft «vite preview»."
  warn "  vite preview liefert die Header aus public/_headers NICHT aus (keine CSP, keine Permissions-Policy)."
  warn "  Was hier geht, kann unter den echten Auslieferungsbedingungen trotzdem scheitern (Befund R12.19h)."
fi

if (( DRY )); then
  printf '  (Trockenlauf) %s\n' "${SERVER[*]}"
else
  "${SERVER[@]}" &
  SERVER_PID=$!
fi

WIN_PS1=""
cleanup() {
  local code=$?
  if [[ -n "${SERVER_PID:-}" ]] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
  if [[ "${REVERSE_DONE:-}" == "windows" && -n "$WIN_PS1" ]]; then
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$WIN_PS1" -Port "$PORT" -Remove >/dev/null 2>&1 || true
  elif [[ "${REVERSE_DONE:-}" == "linux" ]]; then
    adb reverse --remove "tcp:$PORT" >/dev/null 2>&1 || true
  fi
  exit "$code"
}
trap cleanup EXIT INT TERM

URL="http://127.0.0.1:$PORT"
if (( ! DRY )); then
  for _ in $(seq 1 60); do
    if curl -fs -o /dev/null "$URL/"; then break; fi
    kill -0 "$SERVER_PID" 2>/dev/null || fail "Server ist beendet — Ausgabe oben prüfen."
    sleep 0.5
  done
  curl -fsS -o /dev/null "$URL/" || fail "Server antwortet nicht unter $URL"
  ok "Server antwortet: $URL ($SERVER_KIND)"
fi

# ---------------------------------------------------------------------------
say "4/6 Header-Probe"
if (( DRY )); then
  echo "  (Trockenlauf) curl -sI $URL/"
else
  HEADERS="$(curl -fsSI "$URL/" | tr -d '\r')"
  for h in Content-Security-Policy Permissions-Policy Cross-Origin-Opener-Policy X-Content-Type-Options; do
    if grep -qi "^$h:" <<<"$HEADERS"; then ok "$h vorhanden"; else warn "$h fehlt"; fi
  done
  if [[ "$SERVER_KIND" == "vite-preview" ]]; then
    warn "Fehlende Header oben sind die dokumentierte Abweichung von «vite preview»."
  fi
  # Prüfbau mit den Modelldateien? (Kamera braucht /models/pose_landmarker_*.task)
  for f in models/pose_landmarker_lite.task mediapipe/vision_wasm_internal.wasm; do
    if curl -fsSI "$URL/$f" >/dev/null; then ok "/$f erreichbar"; else warn "/$f nicht erreichbar"; fi
  done
fi

# ---------------------------------------------------------------------------
say "5/6 Portweiterleitung zum Telefon (adb reverse tcp:$PORT tcp:$PORT)"
if (( IS_WSL )) && (( WINDOWS )) && command -v powershell.exe >/dev/null 2>&1 && command -v wslpath >/dev/null 2>&1; then
  WIN_PS1="$(wslpath -w "$ROOT/scripts/pixel/start-pixel-test.ps1")"
  if (( DRY )); then
    echo "  (Trockenlauf) powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"$WIN_PS1\" -Port $PORT -OpenPath $OPEN_PATH"
  else
    if powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$WIN_PS1" -Port "$PORT" -OpenPath "$OPEN_PATH"; then
      REVERSE_DONE=windows
      ok "Windows-Seite fertig"
    else
      warn "Windows-Seite meldet einen Fehler (Ausgabe oben). Der Server läuft weiter;"
      warn "nach der Behebung in Windows erneut: scripts\\pixel\\start-pixel-test.cmd -Port $PORT"
    fi
  fi
elif (( ! IS_WSL )) && command -v adb >/dev/null 2>&1; then
  run adb start-server
  if (( DRY )); then
    echo "  (Trockenlauf) adb reverse tcp:$PORT tcp:$PORT"
  else
    DEVICES="$(adb devices | awk 'NR>1 && $2=="device"{print $1}')"
    if [[ -z "$DEVICES" ]]; then
      warn "Kein Telefon bereit (adb devices). USB-Debugging an? Rückfrage am Telefon bestätigt?"
    elif [[ "$(wc -l <<<"$DEVICES")" -gt 1 ]]; then
      warn "Mehrere Geräte — bitte ANDROID_SERIAL setzen und neu starten."
    else
      adb reverse "tcp:$PORT" "tcp:$PORT" && REVERSE_DONE=linux && ok "adb reverse eingerichtet ($(adb shell getprop ro.product.model | tr -d '\r'))"
      adb shell am start -a android.intent.action.VIEW -d "http://localhost:$PORT$OPEN_PATH" com.android.chrome >/dev/null 2>&1 || true
    fi
  fi
elif (( ! IS_WSL )); then
  warn "adb nicht gefunden (Ubuntu: sudo apt install adb). Ohne adb keine Weiterleitung zum Telefon."
else
  warn "Windows-Seite nicht aufgerufen. In Windows (PowerShell oder Doppelklick) ausführen:"
  echo "      scripts\\pixel\\start-pixel-test.cmd -Port $PORT"
  echo "    (im Explorer unter \\\\wsl.localhost\\<Distribution>$(pwd | sed 's|/|\\|g')\\scripts\\pixel)"
fi

# ---------------------------------------------------------------------------
say "6/6 Am Telefon"
cat <<EOF
  1. Chrome am Pixel öffnen: http://localhost:$PORT$OPEN_PATH
     (localhost ist ein sicherer Kontext — Kamera und Service Worker gehen.)
  2. Anmelden (Testkonto), Prüfmodus → «Geführter Testablauf», Schritt für Schritt.
  3. Am Rechner zuschauen: Chrome → chrome://inspect/#devices → «inspect».
  4. Am Ende im Ablauf «Ablauf als JSON» und «Ablauf als CSV» exportieren,
     dann in Windows: scripts\\pixel\\start-pixel-test.cmd -Pull  (holt sie per adb pull)
  Anleitung: docs/r12/pixel-test-anleitung.md

  Das Kabel muss stecken bleiben. Beenden: Strg+C (hebt die Weiterleitung auf).
EOF

if (( DRY )); then
  echo
  echo "Trockenlauf beendet — nichts gebaut, nichts gestartet."
  trap - EXIT INT TERM
  exit 0
fi
wait "$SERVER_PID"
