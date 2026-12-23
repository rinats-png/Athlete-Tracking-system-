cd /home/user/Athlete-Tracking-system-; . /root/kydon-stack/env.sh; D=/root/kydon-stack; L=$D/lauf.sh; unset REAL_ALT_BAUM REAL_FASSUNGEN
rm -f /var/run/docker.pid; HTTP_PROXY=$HTTPS_PROXY SSL_CERT_FILE=/root/.ccr/ca-bundle.crt dockerd > $D/dockerd.log 2>&1 & DK=$!
sleep 8; docker start $(docker ps -aq --filter status=exited) >/dev/null; sleep 20
echo "Zeitauftraege nach aussen: $(docker exec supabase_db_kydon-stack psql -U postgres -At -c "select count(*) from cron.job where command like '%http_post%'")"
export REAL_EDGE=1; node tests/real/vermittler.mjs & bash $D/vorschau.sh /home/user/alt42 $D/dist-alt42 4803 &
node tests/real/weiche.mjs 4816 http://127.0.0.1:4803 http://127.0.0.1:4815 &
bash $D/vorschau.sh /home/user/kf37 $D/dist-kf37 4815 & sleep 8
K=$(docker inspect supabase_storage_kydon-stack --format '{{range .Config.Env}}{{println .}}{{end}}' | sed -n 's/^SERVICE_KEY=//p')
[ -n "$OHNEPUSH" ] || BAUM=/home/user/push REAL_SERVICE_KEY=$K $L push-menge 4815 1 1 push-menge
grep "Meldungen in" $D/laeufe/push-menge/lauf.log
cp tests/real/*.{ts,mjs,sql} /home/user/kf37/tests/real/
export BAUM=/home/user/kf37 EINSPIEL_DIR=/home/user/einspielen/supabase/einspielen ENTWURF_B=$D/ein/entwurf-b.sql REAL_EDGE_B=1
cp $D/edge-m/delete-account.eszip $D/edge-m/delete-account.sicher; cp $D/edge-b/delete-account.eszip $D/edge-m/delete-account.eszip; docker restart supabase_edge_runtime_kydon-stack >/dev/null; sleep 5
IMG=ghcr.io/supabase/edge-runtime:v1.69.12; KAL=kydon_kalender; T=$(mktemp)
docker inspect supabase_edge_runtime_kydon-stack --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^SUPABASE_' > $T
[ -f $D/edge-m/calendar-feed.eszip ] || docker run --rm --network host -e HTTPS_PROXY -e HTTP_PROXY=$HTTPS_PROXY -e DENO_CERT=/w/ca.crt -e SSL_CERT_FILE=/w/ca.crt -e DENO_TLS_CA_STORE=system -v $D/edge-m:/w $IMG bundle --entrypoint /w/fn/calendar-feed/index.ts --output /w/calendar-feed.eszip 2>&1 | grep -i error
docker run -d --name $KAL --network kydonnetz --env-file $T -v $D/edge-m:/w:ro $IMG start --main-service /w/calendar-feed.eszip -p 8081 >/dev/null; rm $T; sleep 5
export REAL_KALENDER=http://$(docker inspect $KAL --format '{{(index .NetworkSettings.Networks "kydonnetz").IPAddress}}'):8081
echo "Kalender: $(curl -s --noproxy '*' -o /dev/null -w '%{http_code}' "$REAL_KALENDER/calendar-feed?t=x")"
env REAL_FASSUNGEN=1 REAL_ALT_BAUM=/home/user/alt42 $L ${N:-b-neu} 4816 1 1 loeschschutz ${G:+-g "$G"}
cp tests/real/*.ts /home/user/kf37/tests/real/; [ -z "$DANACH" ] || $L danach 4815 1 1 seiten -g "L7 "
docker logs $KAL 2>&1 | grep calendar-feed: | tail -5; docker rm -f $KAL >/dev/null
mv $D/edge-m/delete-account.sicher $D/edge-m/delete-account.eszip; docker restart supabase_edge_runtime_kydon-stack >/dev/null
echo "http-Auftraege: $(docker exec supabase_db_kydon-stack psql -U postgres -At -c "select count(*) from cron.job where command like '%http_post%'") B da: $(docker exec supabase_db_kydon-stack psql -U postgres -At -c "select count(*) from pg_proc where proname='begin_account_deletion'")"
kill $(jobs -p | grep -v "^$DK$"); pkill -f "vite preview --outDir $D"; docker stop $(docker ps -q) >/dev/null; kill $DK; wait
