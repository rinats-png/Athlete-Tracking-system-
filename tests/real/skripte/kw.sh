cd /home/user/Athlete-Tracking-system-; . /root/kydon-stack/env.sh; D=/root/kydon-stack; L=$D/lauf.sh; unset REAL_ALT_BAUM REAL_FASSUNGEN
for i in $(seq 40); do pgrep -x dockerd >/dev/null || break; sleep 1; done
rm -f /var/run/docker.pid; HTTP_PROXY=$HTTPS_PROXY SSL_CERT_FILE=/root/.ccr/ca-bundle.crt dockerd > $D/dockerd.log 2>&1 & DK=$!
sleep 8; docker start $(docker ps -aq --filter status=exited) >/dev/null; sleep 20
echo "Zeitauftraege nach aussen: $(docker exec supabase_db_kydon-stack psql -U postgres -At -c "select count(*) from cron.job where command like '%http_post%'")"
export REAL_EDGE=1
node tests/real/vermittler.mjs & bash $D/vorschau.sh /home/user/rueckf $D/dist-rueckf 4803 &
node tests/real/weiche.mjs 4816 http://127.0.0.1:4803 http://127.0.0.1:4815 &
stelle(){ pkill -f "vite preview --outDir $D/dist-.*--port 4815"; sleep 2; export BAUM=/home/user/$1; bash $D/vorschau.sh $BAUM $D/dist-$1 4815 & sleep 7; [ "$(curl -s http://127.0.0.1:4815/ | md5sum)" = "$(md5sum < $D/dist-$1/index.html)" ] && echo "Bau $1 stimmt"; }
A="env REAL_FASSUNGEN=1 REAL_ALT_BAUM=/home/user/alt42"
stelle kw
cd /home/user/Athlete-Tracking-system-; cp tests/real/*.{ts,mjs,sql} /home/user/kw/tests/real/
G="F3|F4" N=kw2-rueck; env REAL_RUECKFALL=1 REAL_RUECKFALL_BAUM=/home/user/rueckf $L $N 4816 1 1 rueckfall -g "F3|F4"
pkill -f "vite preview --outDir $D/dist-rueckf"; sleep 2; bash $D/vorschau.sh /home/user/alt42 $D/dist-alt42 4803 & sleep 6
env REAL_RUECKFALL=1 REAL_RUECKFALL_BAUM=/home/user/alt42 $L kw2-alt 4816 3 1 rueckfall -g "F4"
echo "http-Auftraege: $(docker exec supabase_db_kydon-stack psql -U postgres -At -c "select count(*) from cron.job where command like '%http_post%'")"
echo FERTIG-E
kill $(jobs -p | grep -v "^$DK$"); pkill -f "vite preview --outDir $D"; docker stop $(docker ps -q) >/dev/null; kill $DK; wait
