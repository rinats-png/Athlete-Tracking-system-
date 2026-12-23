#!/bin/bash
# stapel.sh <ordner> – lokaler Supabase-Stapel mit allen Migrationen dieses Stands, danach <ordner>/zugang.env.
# Braucht einen laufenden Container-Daemon und SUPABASE=<Pfad zur Supabase-CLI> (3.7.0, in einem eigenen Ordner installiert).
#
# WARUM NICHT EINFACH `supabase start`: Fünf Migrationen legen Aufgaben im Zeitplan an, die die PRODUKTIVE Adresse aufrufen,
# zwei davon alle zehn Minuten. Hier wird sie in einer Kopie ersetzt, BEVOR die Datenbank sie sieht. Ein laufender Stapel
# wird zuerst samt Daten entfernt.
set -euo pipefail
cd "$(dirname "$0")/../.."
ZIEL=$(realpath -m "$1")/projekt; CLI=${SUPABASE:?Pfad zur Supabase-CLI fehlt}
mkdir -p "$ZIEL/supabase"
[ -e "$ZIEL/supabase/config.jsonc" ] || (cd "$ZIEL" && "$CLI" init --yes >/dev/null)
rm -rf "$ZIEL/supabase/migrations"; cp -r supabase/migrations "$ZIEL/supabase/migrations"
sed -i -E 's#https://[a-z]{20}\.supabase\.co#http://127.0.0.1:9#g' "$ZIEL"/supabase/migrations/*.sql
if grep -rnE 'https://[a-z0-9-]+\.supabase\.co' "$ZIEL/supabase/migrations"; then echo "ABBRUCH: fremde Serveradresse in den Migrationen"; exit 1; fi
cd "$ZIEL"
"$CLI" stop --no-backup >/dev/null 2>&1 || true
"$CLI" start -x studio,imgproxy,vector,logflare,edge-runtime,realtime,postgres-meta,mailpit,storage-api,supavisor > ../start.log 2>&1 || { tail -20 ../start.log; exit 1; }
FREMD=$(docker exec -i supabase_db_projekt psql -U supabase_admin -d postgres -qAtXc "select count(*) from cron.job where command ~ 'https://'")
[ "$FREMD" = 0 ] || { "$CLI" stop --no-backup; echo "ABBRUCH: Aufgabe mit fremder Adresse im Zeitplan"; exit 1; }
grep -oE '"(API_URL|ANON_KEY)":"[^"]*"' ../start.log | sort -u | tr -d '"' | sed 's/:/=/' > ../zugang.env
echo "Stapel läuft, Zugang in $(realpath ../zugang.env)"
