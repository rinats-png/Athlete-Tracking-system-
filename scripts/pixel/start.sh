#!/usr/bin/env bash
# KYDON Pixel-Prüfung: gemeinsamer Startbefehl (R13.22-P, Weg A über USB) für den Lenovo ThinkPad P15 Gen 2
# unter WSL2 (Ubuntu 24.04) mit dem Google Pixel 10 Pro XL. Schritt für Schritt: docs/r13/pixel-lenovo-anleitung.md
#
#   scripts/pixel/start.sh <befehl> [optionen]      scripts/pixel/start.sh hilfe   zeigt alles
#
# Befehle: einrichten · usb · vorschau · kamera · modelle · leistung · export · zusammenfassung · alles
#
# Bleibt auf diesem Rechner und am Kabel: keine externe Bereitstellung, keine Cloud-Übertragung, keine
# Modellgewichte werden geladen. Installiert nur nach ausdrücklicher Bestätigung; sudo wird nie still benutzt.
# Mit --trocken (oder KYDON_TROCKEN=1) zeigt jeder Befehl nur, was er täte, und ruft nichts auf.
#
# Exit-Codes: 0 ok · 1 Fehler im Lauf · 2 falscher Aufruf · 3 Gerät/Vorprüfung · 4 Einrichtung fehlt
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

# Datenordner: wie scripts/pixel/lib/messung.mjs. Auf dem Lenovo ist der Benutzer meist nicht «user»,
# darum ohne /home/user der eigene Ordner des Benutzers.
if [[ -z "${KYDON_DATEN:-}" ]]; then
  if [[ -d /home/user ]]; then KYDON_DATEN=/home/user/kydon-daten; else KYDON_DATEN="$HOME/kydon-daten"; fi
  export KYDON_DATEN
fi
DATEN="$KYDON_DATEN"
EXPORT_ORDNER="${KYDON_EXPORT:-$DATEN/_export/pixel}"
DIST="${KYDON_DIST_ORT:-$HOME/.cache/kydon-pixel/dist}"
ADB_KANDIDATEN=(adb adb.exe "/mnt/c/platform-tools/adb.exe" "/mnt/c/Program Files/platform-tools/adb.exe" "/mnt/c/Android/platform-tools/adb.exe")

TROCKEN="${KYDON_TROCKEN:-0}"
JA=0
PORT=4173
SERIEN=""
DAUER=""
ORDNER=""
ANZEIGE=""
MIT_OFFLINE=0
VOLL=0
AUFHEBEN=0
NUR_BAU=0
ADB=""
GERAET=""

# ---------------------------------------------------------------------------
# Ausgabe und Abbruch

say()      { printf '\n▸ %s\n' "$*"; }
ok() { # im Trockenlauf nie als erledigt melden
  if (( TROCKEN )); then printf '  (Trockenlauf, nicht ausgeführt) %s\n' "$*"; else printf '  ✔ %s\n' "$*"; fi
}
warn()     { printf '  ⚠ %s\n' "$*"; }
hinweis()  { printf '      → %s\n' "$*"; }
fehler() { # fehler <code> <text> [hilfe]
  local code="$1" text="$2" hilfe="${3:-}"
  printf '  ✘ %s\n' "$text" >&2
  if [[ -n "$hilfe" ]]; then printf '      → %s\n' "$hilfe" >&2; fi
  exit "$code"
}
trocken() { printf '  (Trockenlauf) %s\n' "$*"; }
# lauf <befehl …>: führt aus, im Trockenlauf nur anzeigen
lauf() {
  if (( TROCKEN )); then trocken "$*"; return 0; fi
  "$@"
}

# KYDON_WSL=1 bzw. 0 überschreibt die Erkennung (für Prüfungen und ungewöhnliche Umgebungen)
ist_wsl() {
  if [[ -n "${KYDON_WSL:-}" ]]; then [[ "$KYDON_WSL" == 1 ]]; return; fi
  grep -qi microsoft /proc/version 2>/dev/null
}

# ---------------------------------------------------------------------------
# Node.js und Projekt-Pakete

node_pruefen() {
  if (( TROCKEN )); then trocken "Node.js ≥ 20 prüfen"; return 0; fi
  if ! command -v node >/dev/null 2>&1; then
    fehler 4 "Node.js fehlt" "scripts/pixel/install-wsl.sh richtet Node.js 22 ein; danach den Befehl erneut starten"
  fi
  local major
  major="$(node -p 'process.versions.node.split(".")[0]')"
  if (( major < 20 )); then
    fehler 4 "Node.js $major ist zu alt (mindestens 20)" "scripts/pixel/install-wsl.sh richtet Node.js 22 ein"
  fi
  ok "Node.js $(node --version)"
}

# abhaengigkeiten_pruefen [install]: ohne «install» nur prüfen; mit «install» npm ci (kein sudo)
abhaengigkeiten_pruefen() {
  if (( TROCKEN )); then trocken "Projekt-Pakete prüfen; fehlen sie: npm ci"; return 0; fi
  if (cd "$ROOT" && node -e 'require.resolve("@playwright/test")') >/dev/null 2>&1; then
    ok "Projekt-Pakete vorhanden"
    return 0
  fi
  if [[ "${1:-}" == install ]]; then
    warn "Projekt-Pakete fehlen – npm ci (lädt die in package-lock.json festgelegten Pakete)"
    (cd "$ROOT" && npm ci) || fehler 4 "npm ci fehlgeschlagen" "Netzverbindung zur Paketquelle prüfen, dann den Befehl erneut starten"
    ok "Projekt-Pakete installiert"
    return 0
  fi
  fehler 4 "Projekt-Pakete fehlen (node_modules)" "scripts/pixel/start.sh einrichten"
}

# ---------------------------------------------------------------------------
# adb

# adb_suchen: setzt ADB. Gibt 1 zurück, wenn keines gefunden wird. Bevorzugt das adb, das ein Gerät sieht.
adb_suchen() {
  ADB=""
  if [[ -n "${KYDON_ADB:-}" ]]; then
    if [[ -x "$KYDON_ADB" ]] || command -v "$KYDON_ADB" >/dev/null 2>&1; then
      ADB="$KYDON_ADB"
      return 0
    fi
    fehler 4 "KYDON_ADB=$KYDON_ADB ist nicht ausführbar" "Pfad prüfen oder KYDON_ADB entfernen"
  fi
  local k treffer="" ohneGeraet=""
  for k in "${ADB_KANDIDATEN[@]}"; do
    if [[ -x "$k" ]] || command -v "$k" >/dev/null 2>&1; then
      if timeout 15 "$k" version 2>/dev/null | grep -q 'Android Debug Bridge'; then
        if [[ -n "$(adb_geraete_liste "$k")" ]]; then treffer="$k"; break; fi
        [[ -z "$ohneGeraet" ]] && ohneGeraet="$k"
      fi
    fi
  done
  ADB="${treffer:-$ohneGeraet}"
  [[ -n "$ADB" ]]
}

adb_finden() { adb_suchen || fehler 4 "adb nicht gefunden" "scripts/pixel/start.sh einrichten (adb über apt, nach Bestätigung). Unter WSL2 geht auch adb.exe aus den Android Platform-Tools für Windows."; }

# adb_geraete_liste <adb>: Zeilen «seriennummer zustand»
adb_geraete_liste() {
  timeout 20 "$1" devices 2>/dev/null | awk 'NR>1 && NF>=2 {print $1, $2}' || true
}

usb_hinweise() {
  if ist_wsl; then
    hinweis "Datenkabel (USB-C) direkt am Lenovo; Telefon entsperrt; «USB-Debugging» in den Entwickleroptionen an."
    hinweis "Empfohlen: adb.exe unter Windows (Android Platform-Tools). Dann sieht Windows das Telefon direkt, ohne usbipd."
    hinweis "Ohne Windows-adb, mit usbipd-win (Windows-PowerShell als Administrator): usbipd list · usbipd bind --busid <ID> (einmalig) · usbipd attach --wsl --busid <ID>"
    hinweis "Danach in WSL erneut: scripts/pixel/start.sh usb"
  else
    hinweis "Datenkabel, Telefon entsperrt, USB-Debugging an. Unter Linux: Benutzer muss adb-Zugriff auf USB haben (udev-Regel)."
  fi
}

# usb_pruefen: setzt GERAET; bricht mit 3 ab, wenn kein bereites Gerät da ist
usb_pruefen() {
  say "USB-Verbindung"
  if (( TROCKEN )); then
    trocken "adb devices: kein Gerät → Hinweise (usbipd-win unter WSL2); bei genau einem bereiten Gerät: Modell prüfen"
    return 0
  fi
  adb_finden
  ok "adb: $ADB$(ist_wsl && [[ "$ADB" == *.exe ]] && printf ' (Windows-Programm, empfohlen unter WSL2)' || true)"
  local liste bereit unauth offline
  liste="$(adb_geraete_liste "$ADB")"
  if [[ -z "$liste" ]]; then
    usb_hinweise
    fehler 3 "Kein Gerät sichtbar" "Hinweise oben; Anleitung Schritt 3"
  fi
  unauth="$(awk '$2=="unauthorized"' <<<"$liste")"
  if [[ -n "$unauth" ]]; then
    fehler 3 "Gerät nicht autorisiert" "Am Telefon «USB-Debugging zulassen?» → «Immer von diesem Computer zulassen» → Zulassen"
  fi
  offline="$(awk '$2=="offline"' <<<"$liste")"
  if [[ -n "$offline" ]]; then
    fehler 3 "Gerät offline" "Kabel neu stecken; notfalls «$ADB kill-server»"
  fi
  bereit="$(awk '$2=="device"{print $1}' <<<"$liste")"
  if [[ -z "$bereit" ]]; then
    fehler 3 "Kein bereites Gerät (Zustand ist nicht «device»)" "adb devices zeigt den Zustand; Anleitung Schritt 3"
  fi
  local anzahl
  anzahl="$(printf '%s\n' "$bereit" | wc -l)"
  if [[ -n "$SERIEN" ]]; then
    grep -qx "$SERIEN" <<<"$bereit" || fehler 3 "Gerät «$SERIEN» nicht bereit oder nicht angeschlossen" "Kennungen aus «$ADB devices» übernehmen"
    GERAET="$SERIEN"
  elif (( anzahl > 1 )); then
    fehler 3 "Mehrere Geräte angeschlossen" "Mit --seriennummer <Kennung> eines wählen (Kennungen: $ADB devices)"
  else
    GERAET="$bereit"
  fi
  local modell
  modell="$("$ADB" -s "$GERAET" shell getprop ro.product.model 2>/dev/null | tr -d '\r' || true)"
  ok "Gerät bereit: ${modell:-unbekannt} (Seriennummer wird nicht angezeigt und nicht gespeichert)"
  if ! grep -qiE 'pixel[ _]*10[ _]*pro[ _]*xl' <<<"$modell"; then
    warn "Das Gerät ist nicht ein Pixel 10 Pro XL: Der Ablauf läuft, die Entwicklungsziele bleiben «nicht gemessen»."
  fi
}

# ---------------------------------------------------------------------------
# Befehle

einrichten() {
  say "Einrichtung"
  if ist_wsl; then ok "WSL2 erkannt"; else warn "Kein WSL: gedacht für WSL2 (Ubuntu 24.04) und Linux."; fi
  if ist_wsl; then
    hinweis "WSL2-Netzwerk «mirrored» (sonst erreicht WSL den Chrome-Port nicht): in %UserProfile%\\.wslconfig"
    hinweis "  [wsl2] networkingMode=mirrored    danach in Windows: wsl --shutdown  (Anleitung Schritt 2)"
  fi
  node_pruefen
  abhaengigkeiten_pruefen install

  say "adb (Android Debug Bridge)"
  local fehlt=0
  if (( TROCKEN )); then
    trocken "adb suchen; fehlt es: apt-get install android-tools-adb (nur nach Bestätigung)"
  elif adb_suchen; then
    ok "adb: $ADB"
  else
    warn "adb nicht gefunden"
    if ist_wsl; then hinweis "Ohne apt: Android Platform-Tools für Windows, dann adb.exe (kein sudo nötig)."; fi
    adb_installieren || fehlt=1
  fi

  say "Chromium für die Simulation (optional)"
  if (( TROCKEN )); then
    trocken "Playwright-Chromium prüfen; keine Herunterladung"
  elif (cd "$ROOT" && node -e 'const {chromium}=require("@playwright/test"); const p=chromium.executablePath(); process.exit(p && require("fs").existsSync(p) ? 0 : 1)') 2>/dev/null; then
    ok "Chromium vorhanden (nur für --simulation nötig)"
  else
    warn "Kein Playwright-Chromium gefunden: nur die Simulation braucht es. Das Gerät braucht keinen Browser auf dem Rechner."
  fi

  say "Fertig"
  if (( fehlt )); then fehler 4 "adb fehlt noch" "Installieren (siehe oben) und «scripts/pixel/start.sh einrichten» erneut"; fi
  ok "Einrichtung vollständig"
  hinweis "Nächster Schritt: scripts/pixel/start.sh usb (Telefon per Kabel angeschlossen und entsperrt)"
}

# adb_installieren: nur mit ausdrücklicher Bestätigung (Eingabe «j» oder --ja). Gibt 1 zurück, wenn nicht installiert.
adb_installieren() {
  local paket=android-tools-adb antwort=""
  if ! command -v apt-get >/dev/null 2>&1; then
    hinweis "Kein apt: Android Platform-Tools von Hand installieren und KYDON_ADB=<Pfad zu adb> setzen."
    return 1
  fi
  if (( JA )); then
    antwort=j
  elif [[ -t 0 ]]; then
    read -r -p "  ? adb jetzt per apt installieren (Paket $paket, braucht sudo)? [j/N] " antwort || true
  else
    hinweis "Nicht interaktiv: nichts installiert. Von Hand: sudo apt-get install -y $paket   oder mit --ja bestätigen."
    return 1
  fi
  case "$antwort" in
    j|J|ja|JA|y|Y|yes) ;;
    *) hinweis "Nicht installiert. Von Hand: sudo apt-get install -y $paket"; return 1 ;;
  esac
  sudo apt-get install -y "$paket" || fehler 4 "apt-get install $paket fehlgeschlagen" "Fehlermeldung oben prüfen"
  adb_suchen || fehler 4 "adb nach der Installation nicht gefunden" "Terminal neu öffnen oder KYDON_ADB setzen"
  ok "adb installiert: $ADB"
}

vorschau() {
  say "Vorschau-Bau (derselbe Bau wie bei der Messung: scripts/pruefbau.sh)"
  node_pruefen
  abhaengigkeiten_pruefen
  lauf "$ROOT/scripts/pruefbau.sh" "$DIST"
  if (( ! TROCKEN )) && [[ ! -f "$DIST/index.html" ]]; then
    fehler 1 "Bau in $DIST nicht vorhanden" "Bau-Ausgabe oben prüfen"
  fi
  if (( NUR_BAU )); then
    ok "Bau fertig: $DIST"
    return 0
  fi
  say "Vorschau-Server für den Kamera-Prüfmodus"
  if (( TROCKEN )); then
    trocken "Server auf 127.0.0.1:$PORT ausliefern (scripts/auslieferungsServer.mjs), Strg+C beendet"
    return 0
  fi
  if (exec 3<>"/dev/tcp/127.0.0.1/$PORT") 2>/dev/null; then
    fehler 1 "Port $PORT ist schon belegt" "Anderen Server beenden oder --port <N> nehmen (dann bei kamera ebenso angeben)"
  fi
  ok "http://127.0.0.1:$PORT — nur auf diesem Rechner; Strg+C beendet den Server"
  exec node "$ROOT/scripts/auslieferungsServer.mjs" --dist "$DIST" --port "$PORT" --host 127.0.0.1
}

server_erreichbar() { (exec 3<>"/dev/tcp/127.0.0.1/$PORT") 2>/dev/null; }

kamera() {
  if (( TROCKEN )); then
    trocken "adb reverse tcp:$PORT tcp:$PORT; Chrome am Telefon: http://localhost:$PORT/"
    return 0
  fi
  usb_pruefen
  if (( AUFHEBEN )); then
    lauf "$ADB" -s "$GERAET" reverse --remove "tcp:$PORT"
    ok "adb reverse für Port $PORT aufgehoben"
    return 0
  fi
  say "Kamera-Prüfmodus"
  if ! server_erreichbar; then
    fehler 1 "Vorschau-Server läuft nicht auf 127.0.0.1:$PORT" "In einem zweiten WSL-Terminal: scripts/pixel/start.sh vorschau"
  fi
  "$ADB" -s "$GERAET" reverse "tcp:$PORT" "tcp:$PORT" >/dev/null || fehler 1 "adb reverse fehlgeschlagen" "Vorprüfung wiederholen: scripts/pixel/start.sh usb"
  ok "adb reverse tcp:$PORT → Vorschau-Server (nur über das Kabel)"
  "$ADB" -s "$GERAET" shell input keyevent KEYCODE_WAKEUP >/dev/null 2>&1 || true
  if "$ADB" -s "$GERAET" shell am start -a android.intent.action.VIEW -d "http://localhost:$PORT/" com.android.chrome >/dev/null 2>&1; then
    ok "Chrome auf dem Telefon geöffnet: http://localhost:$PORT/"
  else
    warn "Chrome ließ sich nicht öffnen – auf dem Telefon von Hand http://localhost:$PORT/ aufrufen"
  fi
  hinweis "In der App: Profil → Gerätecheck (Prüfmodus). Beim ersten Mal «Kamera zulassen?» → «Bei Nutzung der App zulassen»."
  hinweis "Aufheben, wenn fertig: scripts/pixel/start.sh kamera --aufheben"
}

modelle() {
  say "Modellvergleich"
  node_pruefen
  abhaengigkeiten_pruefen
  if (( VOLL )); then
    warn "Voller Lauf: lange Rechenzeit. Die Posenläufe laufen über die gemeinsame Rechensperre des Projekts."
    lauf npm run motion:modelle
    return 0
  fi
  ok "Offline-Prüfung des Modellvergleichs (ohne Daten, ohne Rechenlast)"
  lauf npm run motion:modelle:pruefen
  ok "Plan des nächsten Laufs, ohne Ausführung"
  lauf npm run motion:modelle -- --trocken
  hinweis "Den echten Vollauf startet erst «scripts/pixel/start.sh modelle --voll»."
}

letzter_lauf() {
  local basis="$DATEN/_ergebnisse/pixel"
  [[ -d "$basis" ]] || return 1
  find "$basis" -mindepth 2 -maxdepth 2 -name pixel-messung.json -printf '%h\n' 2>/dev/null | sort | tail -n 1
}

# ergebnisordner: --ordner oder der neueste Lauf
ergebnisordner() {
  local quelle="${ORDNER:-}"
  if [[ -z "$quelle" ]]; then quelle="$(letzter_lauf || true)"; fi
  if [[ -z "$quelle" ]]; then
    if (( TROCKEN )); then quelle="$DATEN/_ergebnisse/pixel/<neuester Lauf>"; else fehler 3 "Kein Messergebnis gefunden in $DATEN/_ergebnisse/pixel" "Erst messen: scripts/pixel/start.sh leistung   (oder --ordner <Ordner>)"; fi
  elif (( ! TROCKEN )) && [[ ! -f "$quelle/pixel-messung.json" ]]; then
    fehler 3 "Im Ordner fehlt pixel-messung.json: $quelle" "--ordner auf einen Lauf-Ordner setzen"
  fi
  printf '%s\n' "$quelle"
}

leistung() {
  usb_pruefen
  node_pruefen
  abhaengigkeiten_pruefen
  say "Leistungsbenchmark (Weg A, USB): Leistungstest und Dauerlauf"
  hinweis "Telefon fest hinstellen, niemand im Bild. Der Ablauf sagt, wann etwas zu tun ist."
  local abschnitte=leistungstest,dauerlauf
  if (( MIT_OFFLINE )); then abschnitte+=,offline; fi
  local args=(--abschnitte "$abschnitte" --port "$PORT")
  if [[ -n "$DAUER" ]]; then args+=(--dauer "$DAUER"); fi
  if [[ -n "$SERIEN" ]]; then args+=(--seriennummer "$SERIEN"); fi
  if [[ -n "$ANZEIGE" ]]; then args+=(--anzeige "$ANZEIGE"); fi
  lauf "$ROOT/scripts/pixel/pixel-messung.sh" "${args[@]}"
}

export_ergebnis() {
  say "Ergebnisexport"
  local quelle
  quelle="$(ergebnisordner)"
  local ziel="$EXPORT_ORDNER/$(basename "$quelle")"
  case "$ziel" in
    "$ROOT"|"$ROOT"/*) fehler 2 "Export ins Repository ist nicht erlaubt (Messdaten gehören nicht ins Repository)" "KYDON_EXPORT auf einen Ordner außerhalb setzen" ;;
  esac
  if (( TROCKEN )); then
    trocken "Dateien aus $quelle nach $ziel kopieren, SHA256SUMS anlegen"
    return 0
  fi
  if [[ "$quelle" == *_simulation* ]]; then warn "Das ist eine Simulation (kein Gerät)."; fi
  mkdir -p "$ziel"
  cp -a "$quelle"/. "$ziel"/
  (cd "$ziel" && sha256sum -- * > SHA256SUMS)
  ok "Export: $ziel"
  ls -1 "$ziel" | sed 's/^/      /'
  hinweis "Den ganzen Ordner zurückgeben (Anleitung Schritt 7). Nicht ins Repository legen."
}

zusammenfassung() {
  say "Automatische Zusammenfassung"
  node_pruefen
  local quelle
  quelle="$(ergebnisordner)"
  if (( TROCKEN )); then
    trocken "node scripts/pixel/lib/zusammenfassung.mjs $quelle  → zusammenfassung.md"
    return 0
  fi
  node "$ROOT/scripts/pixel/lib/zusammenfassung.mjs" "$quelle"
  ok "Zusammenfassung: $quelle/zusammenfassung.md"
}

alles() {
  einrichten
  NUR_BAU=1 vorschau
  modelle
  usb_pruefen
  leistung || fehler 1 "Leistungsbenchmark fehlgeschlagen – Ausgabe oben und lauf.log im Ergebnisordner prüfen" "Einzelne Abschnitte wiederholen: scripts/pixel/pixel-messung.sh --abschnitte <name>"
  export_ergebnis
  zusammenfassung
  say "Nicht Teil von «alles»"
  hinweis "Kamera-Prüfmodus (interaktiv): zweites Terminal «scripts/pixel/start.sh vorschau», dann «scripts/pixel/start.sh kamera»."
}

hilfe_text() {
  cat <<'HILFE'
KYDON Pixel-Prüfung · Lenovo ThinkPad P15 Gen 2 (WSL2 Ubuntu 24.04) · Google Pixel 10 Pro XL per USB (Weg A)

Aufruf:   scripts/pixel/start.sh <befehl> [optionen]

Befehle, in dieser Reihenfolge für die erste Einrichtung:
  einrichten       Node.js prüfen, Projekt-Pakete (npm ci), adb. adb wird nur nach Bestätigung per apt installiert.
  usb              USB-Verbindung prüfen (adb devices), bei Fehlern Hinweise (usbipd-win unter WSL2).
  vorschau         Prüfbau bauen (scripts/pruefbau.sh) und Vorschau-Server auf 127.0.0.1 starten (Strg+C beendet).
                   Mit --nur-bau nur bauen.
  kamera           Kamera-Prüfmodus: adb reverse auf den Vorschau-Server, Chrome am Telefon öffnen.
                   Mit --aufheben das adb reverse wieder lösen.
  modelle          Modellvergleich: Offline-Prüfung und Plan des nächsten Laufs. Mit --voll den echten Lauf
                   (lange Rechenzeit, über die Rechensperre des Projekts).
  leistung         Leistungsbenchmark am Gerät: Leistungstest und Dauerlauf (scripts/pixel/pixel-messung.sh).
                   Optionen: --dauer MIN (Vorgabe 6, für das Speicherziel mindestens 5), --seriennummer KENNUNG,
                   --mit-offline (Netz aus), --anzeige browser|pwa.
  export           Neuesten Lauf (oder --ordner) nach $KYDON_EXPORT bzw. <Daten>/_export/pixel kopieren, mit SHA256SUMS.
  zusammenfassung  zusammenfassung.md im Ergebnisordner schreiben (Ziele, Abschnitte, offene Punkte).
  alles            einrichten → Vorschau-Bau → modelle (Offline) → usb → leistung → export → zusammenfassung.
                   Der Kamera-Prüfmodus gehört nicht dazu (interaktiv).
  hilfe            diese Hilfe

Optionen:
  --trocken        nichts ausführen, nur zeigen (auch über KYDON_TROCKEN=1)
  --ja             die Installation von adb ausdrücklich bestätigen (sonst fragt einrichten nach)
  --seriennummer K  Gerät wählen, wenn mehrere angeschlossen sind
  --port N         Port des Vorschau-Servers (Vorgabe 4173)
  --dauer MIN      Dauerlauf in Minuten (bei leistung)
  --ordner PFAD    Ergebnisordner für export und zusammenfassung
  --voll           bei modelle: echter Modellvergleich
  --aufheben       bei kamera: adb reverse lösen
  --nur-bau        bei vorschau: nur bauen
  --mit-offline    bei leistung: zusätzlich Netz aus (Flugmodus; der Betreiber schaltet ihn ein und wieder aus)
  --anzeige A      bei leistung: browser (Vorgabe) oder pwa (installierte App; Betreiber installiert und öffnet sie)

Umgebung:
  KYDON_DATEN      Datenordner (Vorgabe /home/user/kydon-daten, sonst ~/kydon-daten)
  KYDON_ADB        Pfad zu adb, falls nicht gefunden
  KYDON_EXPORT     Exportordner (Vorgabe <Daten>/_export/pixel)
  KYDON_DIST_ORT   Ablage des Prüfbaus (Vorgabe ~/.cache/kydon-pixel/dist)

Exit-Codes: 0 ok · 1 Fehler im Lauf · 2 falscher Aufruf · 3 Gerät/Vorprüfung · 4 Einrichtung fehlt

Anleitung: docs/r13/pixel-lenovo-anleitung.md
HILFE
}

# ---------------------------------------------------------------------------
# Aufruf

BEFEHL="${1:-hilfe}"
if (( $# > 0 )); then shift; fi
while (( $# > 0 )); do
  case "$1" in
    --trocken) TROCKEN=1 ;;
    --ja) JA=1 ;;
    --voll) VOLL=1 ;;
    --mit-offline) MIT_OFFLINE=1 ;;
    --aufheben) AUFHEBEN=1 ;;
    --nur-bau) NUR_BAU=1 ;;
    --seriennummer|--port|--dauer|--ordner|--anzeige)
      if (( $# < 2 )); then fehler 2 "$1 braucht einen Wert" "scripts/pixel/start.sh hilfe"; fi
      case "$1" in
        --seriennummer) SERIEN="$2" ;;
        --port) PORT="$2" ;;
        --dauer) DAUER="$2" ;;
        --ordner) ORDNER="$2" ;;
        --anzeige)
          [[ "$2" == browser || "$2" == pwa ]] || fehler 2 "--anzeige muss browser oder pwa sein" "scripts/pixel/start.sh hilfe"
          ANZEIGE="$2" ;;
      esac
      shift
      ;;
    -h|--help) BEFEHL=hilfe ;;
    *) fehler 2 "Unbekannte Option: $1" "scripts/pixel/start.sh hilfe" ;;
  esac
  shift
done

if ! [[ "$PORT" =~ ^[0-9]+$ ]] || (( PORT < 1024 || PORT > 65535 )); then
  fehler 2 "--port muss zwischen 1024 und 65535 liegen" "scripts/pixel/start.sh hilfe"
fi

case "$BEFEHL" in
  einrichten) einrichten ;;
  usb) usb_pruefen; ok "USB-Verbindung in Ordnung" ;;
  vorschau) vorschau ;;
  kamera) kamera ;;
  modelle) modelle ;;
  leistung) leistung ;;
  export) export_ergebnis ;;
  zusammenfassung) zusammenfassung ;;
  alles) alles ;;
  hilfe|-h|--help) hilfe_text ;;
  *) fehler 2 "Unbekannter Befehl: $BEFEHL" "scripts/pixel/start.sh hilfe" ;;
esac
