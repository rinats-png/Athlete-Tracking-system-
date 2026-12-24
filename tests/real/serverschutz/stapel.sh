#!/bin/bash
# Kleiner Stapel für den Serverschutz: Datenbank, Anmeldedienst, PostgREST in einem Docker-Netz OHNE Ausgang.
#   stapel.sh <arbeitsordner>     Darin mig/ mit allen Migrationen in Nummernfolge (liegt ausserhalb des Repos).
# Ist SSZ_JWT gesetzt, gilt dieser Schlüssel weiter (Bauten der Apps bleiben brauchbar).
# Schreibt <arbeitsordner>/stapel.env, erst wenn beide Dienste antworten. Löscht nur die eigenen Container (ssz_*). Aufbau wie tests/real/srv1/stapel.sh.
set -eu; D=$1
docker rm -f ssz_db ssz_auth ssz_rest >/dev/null 2>&1 || true; docker network inspect ssz >/dev/null 2>&1 || docker network create --internal ssz >/dev/null
rm -f "$D/stapel.env"; JS=${SSZ_JWT:-$(openssl rand -hex 24)}
docker run -d --name ssz_db --network ssz -e POSTGRES_PASSWORD=postgres -e JWT_SECRET=$JS ghcr.io/supabase/postgres:17.12.0.009 >/dev/null
X="docker exec -i ssz_db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -q"; P="docker exec -i ssz_db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q"
for i in $(seq 90); do docker exec ssz_db pg_isready -U postgres -h 127.0.0.1 >/dev/null 2>&1 && break; sleep 1; done; sleep 3
$X -c "alter user authenticator password 'postgres'" -c "alter user supabase_auth_admin password 'postgres'"
docker run -d --name ssz_auth --network ssz -e GOTRUE_API_HOST=0.0.0.0 -e GOTRUE_API_PORT=9999 -e API_EXTERNAL_URL=http://127.0.0.1 -e GOTRUE_SITE_URL=http://127.0.0.1 \
  -e GOTRUE_DB_DRIVER=postgres -e GOTRUE_DB_DATABASE_URL=postgres://supabase_auth_admin:postgres@ssz_db:5432/postgres -e GOTRUE_JWT_SECRET=$JS -e GOTRUE_JWT_AUD=authenticated \
  -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_JWT_EXP=36000 -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=true \
  public.ecr.aws/supabase/gotrue:v2.199.0 >/dev/null
for i in $(seq 60); do [ "$(docker exec ssz_db psql -U postgres -Atc "select count(*) from auth.schema_migrations" 2>/dev/null || echo 0)" -ge 80 ] && break; sleep 1; done; sleep 1
# Die Dateiablage gehört nicht zu dieser Prüfung; die Migrationen brauchen nur ihre Tabellen.
$X <<'S'
create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
create or replace function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name,'/') $$;
alter table storage.buckets owner to postgres; alter table storage.objects owner to postgres; grant all on schema storage to postgres;
S
for f in "$D"/mig/*.sql; do $P -1 < "$f" >/dev/null 2>"$D/mig.err" || { echo "FEHLER $(basename $f)"; cat "$D/mig.err"; exit 1; }; done
# Zeitpläne tragen die Adresse der Produktion: sofort abschalten (das Netz hat ohnehin keinen Ausgang).
$P -Atc "select cron.unschedule(jobid) from cron.job where command like '%http%'" >/dev/null
echo "Zeitpläne nach aussen: $($P -Atc "select count(*) from cron.job where command like '%http%'")"
docker run -d --name ssz_rest --network ssz -e PGRST_DB_URI=postgres://authenticator:postgres@ssz_db:5432/postgres -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET=$JS ghcr.io/supabase/postgrest:v16.8 >/dev/null
ip() { docker inspect $1 --format '{{(index .NetworkSettings.Networks "ssz").IPAddress}}'; }
# «docker run» kehrt zurück, bevor der Dienst horcht: Ein sofort gestarteter Lauf scheiterte in den ersten Fällen mit «fetch failed».
bereit() { for i in $(seq 300); do [ "$(curl -s -o /dev/null -m 2 --noproxy '*' -w '%{http_code}' "$1")" = 200 ] && return 0; sleep 0.2; done; echo "FEHLER: $1 antwortet nicht"; exit 1; }
bereit "http://$(ip ssz_auth):9999/health"; bereit "http://$(ip ssz_rest):3000/"
umask 077; printf 'SSZ_REST=http://%s:3000\nSSZ_AUTH=http://%s:9999\nSSZ_JWT=%s\n' "$(ip ssz_rest)" "$(ip ssz_auth)" "$JS" > "$D/stapel.env"
