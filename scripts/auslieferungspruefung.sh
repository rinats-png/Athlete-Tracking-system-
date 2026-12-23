#!/bin/bash
# Prüfung unter Auslieferungsbedingungen (R12.19h) — ein Befehl.
#
#   scripts/auslieferungspruefung.sh [pruef|betrieb|ohne-plan|alle] [Playwright-Argumente …]
#
# Baut die gewählte Konfiguration in ein eigenes Verzeichnis und prüft sie mit
# playwright.auslieferung.config.ts: der Bau wird von scripts/auslieferungsServer.mjs
# mit den Kopfzeilen aus _headers und den Regeln aus _redirects ausgeliefert (wie Netlify),
# nicht von vite preview.
#
#   pruef      wie scripts/pruefbau.sh: .env.example + VITE_TRAINING_PLAN=preview
#   betrieb    genau die Variablen aus netlify.toml [build.environment], sonst keine VITE_*
#              (so baut Netlify; Variablen aus der Netlify-Oberfläche sind hier nicht bekannt)
#   ohne-plan  wie betrieb, aber VITE_TRAINING_PLAN=off (Rücknahme der Testphase)
#   alle       alle drei nacheinander (Vorgabe)
#
# Umgebung: KYDON_AUSLIEFERUNG_BASIS (Bauverzeichnisse, Vorgabe /tmp/kydon-auslieferung),
# KYDON_AUSLIEFERUNG_PORT (Vorgabe 4340). Kein Netz nötig; fremde Herkünfte sind im
# Prüfbrowser gesperrt.
set -euo pipefail
cd "$(dirname "$0")/.."
WAHL="${1:-alle}"
[ $# -gt 0 ] && shift
BASIS="${KYDON_AUSLIEFERUNG_BASIS:-/tmp/kydon-auslieferung}"
mkdir -p "$BASIS"

# Alle VITE_* aus der aufrufenden Shell entfernen: der Bau soll nur sehen, was wir setzen.
leeren() { for v in $(env | grep -oE '^VITE_[A-Z_]+' || true); do unset "$v"; done; }

# [build.environment] aus netlify.toml exportieren.
netlify_env() {
  local in=0
  while IFS= read -r zeile; do
    if [[ "$zeile" =~ ^\[ ]]; then [[ "$zeile" == "[build.environment]" ]] && in=1 || in=0; continue; fi
    [[ $in -eq 1 && "$zeile" =~ ^[[:space:]]*(VITE_[A-Z_]+)[[:space:]]*=[[:space:]]*\"([^\"]*)\" ]] && export "${BASH_REMATCH[1]}=${BASH_REMATCH[2]}"
  done < netlify.toml
}

schalter_ablegen() {
  env | grep -E '^VITE_(TRAINING_PLAN|BILLING|PLAN_ASSIGN|PLAN_ADVICE|RACE_WEATHER|CHECKIN_SHARE|AI_PHRASE)=' | sort > "${1%/}.env" || true
  # Ungesetzte Schalter ausdrücklich leer ablegen: sonst nähme die Prüfkonfiguration
  # womöglich einen Wert aus der Shell an.
  for k in TRAINING_PLAN BILLING PLAN_ASSIGN PLAN_ADVICE RACE_WEATHER CHECKIN_SHARE AI_PHRASE; do
    grep -q "^VITE_$k=" "${1%/}.env" || echo "VITE_$k=" >> "${1%/}.env"
  done
}

bauen() {
  local art="$1" out="$BASIS/$1"
  case "$art" in
    pruef) scripts/pruefbau.sh "$out" ;;
    betrieb|ohne-plan)
      (
        leeren
        netlify_env
        [ "$art" = ohne-plan ] && export VITE_TRAINING_PLAN=off
        echo "Bau $art → $out: $(env | grep -E '^VITE_' | grep -v KEY | sort | tr '\n' ' ')"
        npx vite build --outDir "$out" --emptyOutDir > "$BASIS/$art.bau.log" 2>&1 || { tail -30 "$BASIS/$art.bau.log"; exit 1; }
        schalter_ablegen "$out"
      )
      ;;
    *) echo "unbekannte Konfiguration: $art" >&2; exit 2 ;;
  esac
}

pruefen() {
  local art="$1"; shift
  # Kein stiller Bau ohne Erkennung (fehlt node_modules/@mediapipe, kopiert vite.config.ts nichts).
  node -e 'import("./scripts/auslieferungsServer.mjs").then(m=>{const f=m.pruefeErkennung(process.argv[1]);if(f.length){console.error("Bau ohne Erkennung: "+f.join(", "));process.exit(1)}})' "$BASIS/$art" || return 1
  echo "── Prüfung unter Auslieferungsbedingungen: $art ──"
  # Leere Schalter (z. B. VITE_BILLING=) als «nicht gesetzt» an Playwright geben.
  ( leeren; KYDON_DIST="$BASIS/$art" npx playwright test -c playwright.auslieferung.config.ts --workers=1 "$@" )
}

case "$WAHL" in
  alle) ARTEN=(pruef betrieb ohne-plan) ;;
  pruef|betrieb|ohne-plan) ARTEN=("$WAHL") ;;
  *) echo "Aufruf: $0 [pruef|betrieb|ohne-plan|alle] [Playwright-Argumente …]" >&2; exit 2 ;;
esac

fehler=0
for art in "${ARTEN[@]}"; do
  bauen "$art"
  pruefen "$art" "$@" || fehler=1
done
exit $fehler
