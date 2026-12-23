#!/bin/bash
# Eigener kleiner Stapel für SRV-1: Datenbank, Anmeldedienst, PostgREST in einem Docker-Netz OHNE Ausgang.
#   stapel.sh <arbeitsordner>      Der Ordner liegt ausserhalb des Repos und enthält:
#     mig/     alle Migrationen in Nummernfolge (dieser Zweig und die drei fehlenden der sechs vom 22.12.)
#     B.sql    docs/sync/entwurf-migration.sql von cloud/s-architektur
# Schreibt <arbeitsordner>/srv1.env für srv1.test.mjs. Löscht nur die eigenen Container (srv1_*).
set -eu; D=$1; cd "$(dirname "$0")/../../.."; R=$PWD
docker rm -f srv1_db srv1_auth srv1_rest >/dev/null 2>&1 || true; docker network inspect srv1 >/dev/null 2>&1 || docker network create --internal srv1 >/dev/null
JS=$(openssl rand -hex 24)
docker run -d --name srv1_db --network srv1 -e POSTGRES_PASSWORD=postgres -e JWT_SECRET=$JS ghcr.io/supabase/postgres:17.12.0.009 >/dev/null
X="docker exec -i srv1_db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -q"; P="docker exec -i srv1_db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q"
for i in $(seq 60); do docker exec srv1_db pg_isready -U postgres -h 127.0.0.1 >/dev/null 2>&1 && break; sleep 1; done; sleep 2
$X -c "alter user authenticator password 'postgres'" -c "alter user supabase_auth_admin password 'postgres'"
docker run -d --name srv1_auth --network srv1 -e GOTRUE_API_HOST=0.0.0.0 -e GOTRUE_API_PORT=9999 -e API_EXTERNAL_URL=http://127.0.0.1 -e GOTRUE_SITE_URL=http://127.0.0.1 \
  -e GOTRUE_DB_DRIVER=postgres -e GOTRUE_DB_DATABASE_URL=postgres://supabase_auth_admin:postgres@srv1_db:5432/postgres -e GOTRUE_JWT_SECRET=$JS -e GOTRUE_JWT_AUD=authenticated \
  -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_JWT_EXP=3600 -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=true \
  public.ecr.aws/supabase/gotrue:v2.199.0 >/dev/null
for i in $(seq 40); do [ "$(docker exec srv1_db psql -U postgres -Atc "select count(*) from auth.schema_migrations" 2>/dev/null || echo 0)" -ge 80 ] && break; sleep 1; done; sleep 1
# Die Dateiablage gehört nicht zu dieser Prüfung; die Migrationen brauchen nur ihre Tabellen.
$X <<'S'
create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
create or replace function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name,'/') $$;
alter table storage.buckets owner to postgres; alter table storage.objects owner to postgres; grant all on schema storage to postgres;
S
for f in "$D"/mig/*.sql; do n=$(basename "$f"); [ "${n%%_*}" -ge 20261224100000 ] && continue; $P -1 < "$f" >/dev/null 2>/tmp/srv1.err || { echo "FEHLER $n"; cat /tmp/srv1.err; exit 1; }; done
# Fünf Zeitpläne tragen die Adresse der Produktion: sofort abschalten.
$P -Atc "select cron.unschedule(jobid) from cron.job where command like '%http_post%'" >/dev/null
echo "Zeitpläne nach aussen: $($P -Atc "select count(*) from cron.job where command like '%http%'")"
$P < "$D/B.sql" 2>/dev/null
docker run -d --name srv1_rest --network srv1 -e PGRST_DB_URI=postgres://authenticator:postgres@srv1_db:5432/postgres -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET=$JS ghcr.io/supabase/postgrest:v16.8 >/dev/null
ip() { docker inspect $1 --format '{{(index .NetworkSettings.Networks "srv1").IPAddress}}'; }
umask 077; printf 'SRV1_REST=http://%s:3000\nSRV1_AUTH=http://%s:9999\nSRV1_REPO=%s\nSRV1_JWT=%s\n' "$(ip srv1_rest)" "$(ip srv1_auth)" "$R" "$JS" > "$D/srv1.env"
