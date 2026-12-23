V=supabase_db_kydon-stack; until grep -q FERTIG-NACHSRV /root/kydon-stack/nachsrv.out; do sleep 10; done; while pgrep -x dockerd >/dev/null; do sleep 3; done
# Fremdprüfung SRV-1: gesicherte Datenbank, dann B, Ergänzung, beide Migrationen (zweimal), Prüfung vor jeder Anfrage ein
cd /home/user/Athlete-Tracking-system-; . /root/kydon-stack/env.sh; D=/root/kydon-stack; L=$D/lauf.sh; unset REAL_ALT_BAUM REAL_FASSUNGEN; M=/home/user/srv/supabase/migrations
rm -f /var/run/docker.pid; dockerd > $D/dockerd.log 2>&1 & DK=$!
sleep 8; docker start $(docker ps -aq --filter status=exited) >/dev/null; sleep 20
P="docker exec -i supabase_db_kydon-stack psql -U postgres -At -q -v ON_ERROR_STOP=1"
echo "Zeitauftraege nach aussen: $($P -c "select count(*) from cron.job where command like '%http_post%'") B vorher: $($P -c "select count(*) from pg_proc where proname='begin_account_deletion'")"
for f in $D/ein/entwurf-b.sql $D/ein/erg.sql $M/20261224100000_app_gate.sql $M/20261224110000_health_consent.sql $M/20261224120000_consent_keep_withdrawal.sql $M/20261224100000_app_gate.sql $M/20261224110000_health_consent.sql $M/20261224120000_consent_keep_withdrawal.sql $D/ein/erg.sql; do $P < $f 2>&1 | grep ERROR && echo "FEHLER $f"; done
SU="docker exec -i supabase_db_kydon-stack psql -U supabase_admin -d postgres -At -q"
$SU -c "alter role authenticator set pgrst.db_pre_request='public.check_app_version'"; $P -c "notify pgrst,'reload config'; notify pgrst,'reload schema'"; sleep 5
node tests/real/vermittler.mjs & bash $D/vorschau.sh /home/user/alt42 $D/dist-alt42 4803 & bash $D/vorschau.sh /home/user/schl $D/dist-schl 4815 &
node tests/real/weiche.mjs 4816 http://127.0.0.1:4803 http://127.0.0.1:4815 & sleep 8
cp tests/real/*.ts /home/user/schl/tests/real/; export BAUM=/home/user/schl
# W5 mit eingeschalteter Grenze 53 und Regel: die alte App spricht mit der echten Prüfung
$P -c "insert into public.app_releases (schema_version, released_at) values (53, now()-interval '20 days'),(54, now()-interval '20 days') on conflict do nothing"
env REAL_GRENZE=1 REAL_FASSUNGEN=1 REAL_ALT_BAUM=/home/user/alt42 $L srv3-w5 4816 3 1 einwilligung -g "W5"
echo FERTIG-SRV3
kill $(jobs -p | grep -v "^$DK$"); pkill -f "vite preview --outDir $D"; docker stop $(docker ps -q) >/dev/null; kill $DK; wait

eval "$(sed -n '/^kopie()/,/kill \$K; wait \$K; }$/p' $D/danach.sh)"; kopie kydon_sicherung $V; echo ZURUECK
