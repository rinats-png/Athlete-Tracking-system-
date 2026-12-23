G=/root/kydon-stack/gp; EIN=/home/user/einspielen/supabase
rm -f /var/run/docker.pid; HTTP_PROXY=$HTTPS_PROXY SSL_CERT_FILE=/root/.ccr/ca-bundle.crt dockerd > /root/kydon-stack/ein/dockerd.log 2>&1 & D=$!
for i in $(seq 40); do docker info >/dev/null 2>&1 && break; sleep 1; done
sed '/^bash ein.sh main/q' $G/auf.sh > $G/nurdb.sh; bash $G/nurdb.sh 2>&1 | tail -1
P="docker exec -i gp_db psql -U postgres -d postgres -v ON_ERROR_STOP=1"
frage(){ echo "--- was fehlt: $1"; $P -At -F' | ' < $EIN/einspielen/was_fehlt.sql 2>&1 | cut -c1-120; }
frage main; (cd $G; bash ein.sh live); frage live
$P -q <<'S'
insert into auth.users (id, email, aud, role) select gen_random_uuid(), 'm'||g||'@pruef.test', 'authenticated','authenticated' from generate_series(1,1000) g;
insert into public.athlete_documents (owner_id, athlete_id, schema_version, document) select id,'athlete-1',42,'{"id":"athlete-1"}' from auth.users;
S
fuell(){ $P -q -c "alter table public.athlete_series disable trigger user; insert into public.athlete_series (owner_id,athlete_id,kind,entry_id,day,payload) select u.id,'athlete-1','diary','e'||g, current_date - g, jsonb_build_object('sleepHours',7,'note',repeat('x',120)) from (select id, row_number() over () n from auth.users) u, generate_series($1,$2) g where u.n<=$3; alter table public.athlete_series enable trigger user; analyze public.athlete_series"; }
zeit(){ T0=$(date +%s%N); (echo "begin;"; cat $EIN/migrations/20261222100000_sync_revisions.sql; echo "rollback;") | $P -q >/dev/null 2>&1; echo "$1 Zeilen: $(( ($(date +%s%N)-T0)/1000000 )) ms"; }
fuell 1 1 1000; zeit 1000; fuell 2 10 1000; zeit 10000; fuell 11 100 1000; zeit 100000; fuell 101 300 1000; zeit 300000
$P -Atc "select 'Summe vorher', count(*), md5(string_agg(updated_at::text,',' order by owner_id,entry_id)) from public.athlete_series"
echo "=== in Teilen, 300000 Zeilen, daneben schreibt ein altes Gerät"
awk '/^-- --- Bestehende Zeilen nummerieren/{w=1} /^create index if not exists athlete_series_owner_revision_idx/{w=0; next} !w' $EIN/migrations/20261222100000_sync_revisions.sql > schritt1.sql
U=$($P -Atc "select id from auth.users where email='m500@pruef.test'"); touch lauf.an
( n=0; max=0; while [ -f lauf.an ]; do n=$((n+1)); a=$(date +%s%N); $P -q -c "insert into public.athlete_series (owner_id,athlete_id,kind,entry_id,day,payload) values ('$U','athlete-1','diary','neu$n',current_date,'{}') on conflict (owner_id,athlete_id,kind,entry_id) do update set payload='{}'; update public.athlete_series set payload='{\"a\":1}' where owner_id='$U' and entry_id='e5'" 2>>schreib.err || echo F >> schreib.err; z=$(( ($(date +%s%N)-a)/1000000 )); [ $z -gt $max ] && max=$z; done; echo "Schreibvorgänge $n, längster $max ms, Fehler $(grep -c . schreib.err)" > schreib.txt ) & S=$!
: > schreib.err; sleep 1
T0=$(date +%s%N); (echo "begin; set local lock_timeout='3s';"; cat schritt1.sql; echo "commit;") | $P -q 2>&1 | grep ERROR; echo "Schritt 1: $(( ($(date +%s%N)-T0)/1000000 )) ms"
T0=$(date +%s%N); $P -q < teile.sql 2>&1 | grep -v NOTICE; echo "Schritt 2 in 1000 Teilen: $(( ($(date +%s%N)-T0)/1000000 )) ms"
T0=$(date +%s%N); $P -q -c "create index concurrently if not exists athlete_series_owner_revision_idx on public.athlete_series (owner_id, revision)"; echo "Index: $(( ($(date +%s%N)-T0)/1000000 )) ms"
rm lauf.an; wait $S; cat schreib.txt; head -3 schreib.err
$P -At <<'S'
select 'ohne Nummer', count(*) from public.athlete_series where revision=0;
select 'doppelte Nummern', count(*) from (select owner_id,revision from (select owner_id,revision from public.athlete_series union all select owner_id,revision from public.athlete_documents) x group by 1,2 having count(*)>1) y;
select 'Zähler falsch', count(*) from public.sync_revisions s where revision < (select max(revision) from public.athlete_series a where a.owner_id=s.owner_id);
select 'updated_at geändert', count(*) from public.athlete_series where updated_at > (select min(updated_at) from public.athlete_series where entry_id like 'neu%') and entry_id not like 'neu%' and entry_id<>'e5';
S
echo "=== danach die Sammeldatei, zweimal"
for i in 1 2; do T0=$(date +%s%N); $P -q < $EIN/einspielen/offene_migrationen.sql 2>&1 | grep -E "ERROR"; echo "Sammeldatei $i: $(( ($(date +%s%N)-T0)/1000000 )) ms"; done; frage danach
$P -q -c "drop trigger athlete_series_revision on public.athlete_series"; frage "ein Auslöser fehlt" | grep UNVOLL
docker rm -f gp_db >/dev/null; docker network rm gp >/dev/null; kill $D; wait $D 2>/dev/null; echo Ende
