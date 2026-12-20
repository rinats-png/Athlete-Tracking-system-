#!/usr/bin/env bash
# Pixel-Messung (R13.22-P): EIN Startbefehl für den automatisierten Ablauf, Weg A (USB, lokal).
#
#   scripts/pixel/pixel-messung.sh              # Gerät, voller Ablauf
#   scripts/pixel/pixel-messung.sh --pruefen    # nur Vorprüfung
#   scripts/pixel/pixel-messung.sh --simulation # Trockenlauf ohne Gerät
#   scripts/pixel/pixel-messung.sh --help
#
# Baut den Prüfbau (scripts/pruefbau.sh), liefert ihn lokal aus, richtet `adb reverse` ein, steuert Chrome
# am Telefon über Chrome Remote Debugging und schreibt JSON, CSV und Bericht nach
# /home/user/kydon-daten/_ergebnisse/pixel/<Datum>_<Zeit>/ (mit --ausgabe änderbar).
# Kein Tunnel, keine öffentliche Bereitstellung. Anleitung: docs/r13/pixel-pruefung.md
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
command -v node >/dev/null 2>&1 || { echo "✘ Node.js fehlt. Installieren: scripts/pixel/install-wsl.sh" >&2; exit 1; }
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
(( NODE_MAJOR >= 20 )) || { echo "✘ Node.js $NODE_MAJOR ist zu alt (mindestens 20)." >&2; exit 1; }
node -e 'require.resolve("@playwright/test")' >/dev/null 2>&1 || { echo "✘ Abhängigkeiten fehlen: npm ci" >&2; exit 1; }
exec node scripts/pixel/messung.mjs "$@"
