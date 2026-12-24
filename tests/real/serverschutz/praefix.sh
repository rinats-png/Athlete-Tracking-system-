#!/bin/bash
# Eine Prüfung gegen einen Stapel mit eigenem Präfix: praefix.sh <befehl …>, mit SSZ_PREFIX aus der stapel.env.
# Die übernommenen Fremdprüfungen nennen `ssz_db` und `ssz_rest` fest und bleiben unverändert; hier wird nur der Name im Aufruf von docker ersetzt.
set -eu; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; D=$(command -v docker)
printf '#!/bin/bash\na=(); for x in "$@"; do case "$x" in ssz_db|ssz_auth|ssz_rest) x="%s_${x#ssz_}";; esac; a+=("$x"); done; exec %s "${a[@]}"\n' "${SSZ_PREFIX:-ssz}" "$D" > "$T/docker"
chmod +x "$T/docker"; PATH="$T:$PATH" "$@"
