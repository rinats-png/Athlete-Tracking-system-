#!/usr/bin/env bash
# Einmalige Einrichtung für die Pixel-Prüfung (Weg A, R12.19d) in WSL2 mit Ubuntu 24.04.
#
#   scripts/pixel/install-wsl.sh            # einrichten
#   scripts/pixel/install-wsl.sh --dry-run  # nur anzeigen
#
# Was es tut:
#   - Grundwerkzeuge aus Ubuntu (curl, git, ca-certificates) per apt, falls sie fehlen.
#   - Node.js 22 (LTS) über nvm, falls kein Node ≥ 20 da ist. Ubuntu 24.04 bringt
#     nur Node 18 mit; der Bau braucht mindestens 20.
#   - Abhängigkeiten des Projekts: npm ci (nach package-lock.json, also reproduzierbar).
#
# Was es NICHT tut: adb in WSL installieren. Empfohlen ist adb unter Windows
# (start-pixel-test.ps1 richtet es ein); usbipd/adb in WSL ist der Ausweichweg,
# siehe docs/r12/pixel-test-anleitung.md §7.
#
# Kostenlos, keine fremden Dienste außer den Paketquellen (Ubuntu, nvm über GitHub,
# nodejs.org, npm-Registry).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
NVM_VERSION="v0.40.1"
NODE_VERSION="22"
DRY=0
[[ "${1:-}" == "--dry-run" ]] && DRY=1
run() { if (( DRY )); then printf '  (Trockenlauf) %s\n' "$*"; else "$@"; fi; }

echo "▸ Grundwerkzeuge"
missing=()
for c in curl git; do command -v "$c" >/dev/null 2>&1 || missing+=("$c"); done
if (( ${#missing[@]} )); then
  run sudo apt-get update
  run sudo apt-get install -y ca-certificates "${missing[@]}"
else
  echo "  ✔ curl, git vorhanden"
fi

echo "▸ Node.js"
have_node() { command -v node >/dev/null 2>&1 && (( $(node -p 'process.versions.node.split(".")[0]') >= 20 )); }
if have_node; then
  echo "  ✔ Node.js $(node --version)"
else
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [[ ! -s "$NVM_DIR/nvm.sh" ]]; then
    echo "  nvm $NVM_VERSION installieren (github.com/nvm-sh/nvm)"
    if (( DRY )); then
      echo "  (Trockenlauf) curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/$NVM_VERSION/install.sh | bash"
    else
      curl -fsSL "https://raw.githubusercontent.com/nvm-sh/nvm/$NVM_VERSION/install.sh" | bash
    fi
  fi
  if (( ! DRY )); then
    # shellcheck disable=SC1091
    . "$NVM_DIR/nvm.sh"
    nvm install "$NODE_VERSION"
    nvm alias default "$NODE_VERSION"
    echo "  ✔ Node.js $(node --version) — neues Terminal öffnen oder: source ~/.nvm/nvm.sh"
  else
    echo "  (Trockenlauf) nvm install $NODE_VERSION"
  fi
fi

echo "▸ Abhängigkeiten des Projekts"
cd "$ROOT"
run npm ci

echo
echo "Fertig. Start: scripts/pixel/start-pixel-test.sh"
echo "Projekt am besten im Linux-Dateisystem (~/…), nicht unter /mnt/c — das ist deutlich schneller."
