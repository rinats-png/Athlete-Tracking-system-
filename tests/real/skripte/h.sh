cd /home/user/Athlete-Tracking-system-; . /root/kydon-stack/env.sh; D=/root/kydon-stack; L=$D/lauf.sh; unset REAL_ALT_BAUM REAL_FASSUNGEN
rm -f /var/run/docker.pid; HTTP_PROXY=$HTTPS_PROXY SSL_CERT_FILE=/root/.ccr/ca-bundle.crt dockerd > $D/dockerd.log 2>&1 & DK=$!
sleep 8; docker start $(docker ps -aq --filter status=exited) >/dev/null; sleep 20
echo "Zeitauftraege nach aussen: $(docker exec supabase_db_kydon-stack psql -U postgres -At -c "select count(*) from cron.job where command like '%http_post%'")"
export REAL_EDGE=1; node tests/real/vermittler.mjs &
[ -f $D/dist-seiten/index.html ] && [ -z "$NEU" ] || bash $D/bauen.sh /home/user/seiten $D/dist-seiten
export BAUM=/home/user/seiten; bash $D/vorschau.sh $BAUM $D/dist-seiten 4815 & sleep 8
cp tests/real/*.{ts,mjs,sql} $BAUM/tests/real/ 2>/dev/null
$L $1 4815 ${WDH:-1} 2 seiten -g "$2"
(cd $BAUM && git checkout -q tests/real && git clean -fdq tests/real)
kill $(jobs -p | grep -v "^$DK$"); pkill -f "vite preview --outDir $D"; docker stop $(docker ps -q) >/dev/null; kill $DK; wait
