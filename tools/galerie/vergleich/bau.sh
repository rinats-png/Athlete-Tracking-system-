#!/bin/bash
# bau.sh <arbeitsbaum> <kurzname> : Typen und Prüfbau nach /tmp/dist-<kurzname>
set -e; cd "$1"
while IFS='=' read -r k v; do [[ "$k" =~ ^[A-Z_]+$ ]] && export "$k=$v"; done < .env.example
export VITE_TRAINING_PLAN=preview VITE_PLAN_ADVICE=preview
npx tsc -b
npx vite build --outDir /tmp/dist-$2 --emptyOutDir 2>&1 | grep -E "rror|built in"
env | grep '^VITE_' > /tmp/dist-$2.env
