#!/bin/bash
# Zweiter Stapel für die Gegenprüfung: eigene Datenbank mit den Migrationen von main, eigener Anmeldedienst, PostgREST, Edge Runtime. Netz ohne Ausgang.
set -u; cd /root/kydon-stack/gp; S=/root/kydon-stack/gp; R=/home/user/Athlete-Tracking-system-
docker rm -f $(docker ps -aq --filter name=gp_) >/dev/null 2>&1; docker network rm gp >/dev/null 2>&1; docker network create --internal gp >/dev/null
docker run -d --name gp_db --network gp --network-alias supabase_db_kydon-stack -e POSTGRES_PASSWORD=postgres -e JWT_SECRET=lokal-lokal-lokal-lokal-lokal-lokal ghcr.io/supabase/postgres:17.12.0.009 >/dev/null; sleep 22
X="docker exec -i gp_db psql -U supabase_admin -d postgres -q"; P="docker exec -i gp_db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q"
$X -c "drop schema auth cascade; drop schema storage cascade" >/dev/null 2>&1; $X < $S/auth.sql 2>&1 | grep ERROR | sort | uniq -c
$X -c 'create extension if not exists "uuid-ossp" schema extensions; create extension if not exists pgcrypto schema extensions; create extension if not exists supabase_vault' >/dev/null 2>&1
for r in postgres authenticator supabase_auth_admin; do $X -c "alter user $r with password 'postgres'"; done
rm -rf mig; mkdir mig; git -C $R archive df2e758e supabase/migrations | tar -x --strip-components=2 -C mig
bash ein.sh main
for d in auth rest; do docker inspect supabase_${d}_kydon-stack --format '{{range .Config.Env}}{{println .}}{{end}}' > $d.env; done; chmod 600 *.env
docker run -d --name gp_auth --network gp --env-file auth.env public.ecr.aws/supabase/gotrue:v2.199.0 >/dev/null
docker run -d --name gp_rest --network gp --env-file rest.env public.ecr.aws/supabase/postgrest:v16.8 >/dev/null
docker exec -i gp_db psql -U supabase_admin -d postgres -qc 'truncate auth.schema_migrations'; docker exec supabase_db_kydon-stack pg_dump -U supabase_admin --data-only -t auth.schema_migrations postgres | docker exec -i gp_db psql -U supabase_admin -d postgres -q >/dev/null; docker restart gp_auth >/dev/null
