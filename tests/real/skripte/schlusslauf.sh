cd /home/user/Athlete-Tracking-system-; . /root/kydon-stack/env.sh; D=/root/kydon-stack; L=$D/lauf.sh; unset REAL_ALT_BAUM REAL_FASSUNGEN
for i in $(seq 40); do pgrep -x dockerd >/dev/null || break; sleep 1; done
rm -f /var/run/docker.pid; HTTP_PROXY=$HTTPS_PROXY SSL_CERT_FILE=/root/.ccr/ca-bundle.crt dockerd > $D/dockerd.log 2>&1 & DK=$!
sleep 8; docker start $(docker ps -aq --filter status=exited) >/dev/null; sleep 20
echo "Zeitauftraege nach aussen: $(docker exec supabase_db_kydon-stack psql -U postgres -At -c "select count(*) from cron.job where command like '%http_post%'")"
export REAL_EDGE=1
node tests/real/vermittler.mjs & bash $D/vorschau.sh /home/user/alt42 $D/dist-alt42 4803 &
node tests/real/weiche.mjs 4816 http://127.0.0.1:4803 http://127.0.0.1:4815 &
stelle(){ pkill -f "vite preview --outDir $D/dist-.*--port 4815"; sleep 2; export BAUM=/home/user/$1; bash $D/vorschau.sh $BAUM $D/dist-$1 4815 & sleep 7; [ "$(curl -s http://127.0.0.1:4815/ | md5sum)" = "$(md5sum < $D/dist-$1/index.html)" ] && echo "Bau $1 stimmt"; }
A="env REAL_FASSUNGEN=1 REAL_ALT_BAUM=/home/user/alt42"
cd /home/user/Athlete-Tracking-system-; for n in kf37 k4af5; do cp tests/real/*.{ts,mjs,sql} /home/user/$n/tests/real/; done
docker ps --format '{{.Names}} {{.Status}}' | grep -E "probe|edge"; echo "Probe: $(curl -s --noproxy '*' -o /dev/null -w '%{http_code}' http://127.0.0.1:3901/)"
stelle schl; bash $D/vorschau.sh /home/user/p0-c $D/dist-gesamt6 4798 & node tests/real/weiche.mjs 4817 http://127.0.0.1:4798 http://127.0.0.1:4815 & sleep 5
$L sl-wr 4815 3 2 widerruf-rueckfrage
echo TEIL-1
$L sl-ges 4815 1 4 gesundheit.real.ts gesundheit-angriffe gesundheit-widerruf gesundheit-person zusage freigabe-entzug freigabe-hinweis fenster fremdes-konto zuordnung konto-loeschen abschrift
$L sl-abgl 4815 1 4 abgleich.real.ts gleichzeitig drei-geraete tag-abbruch leeren.real /rueckfrage einwilligung dauerfehler
$L sl-reg 4815 1 4 bruch-widerruf bruch-abmelden regression-konto regression-bestand regression-grenzen rls aufbewahrung
$L sl-seiten 4815 1 2 seiten
echo TEIL-2
$A $L sl-a 4816 1 3 alte-app /rueckfrage einwilligung
$A REAL_ABWEISUNG=http://127.0.0.1:3901 $L sl-v 4816 1 3 abweisung
REAL_FASSUNGEN=1 $L sl-51 4817 1 3 gesundheit-angriffe gesundheit-person freigabe-entzug abschrift -g "alte App-Fassung daneben"
echo "http-Auftraege: $(docker exec supabase_db_kydon-stack psql -U postgres -At -c "select count(*) from cron.job where command like '%http_post%'")"
$L sl-wr2 4815 8 3 widerruf-rueckfrage -g Gewicht
echo FERTIG-SCHLUSS
kill $(jobs -p | grep -v "^$DK$"); pkill -f "vite preview --outDir $D"; docker stop $(docker ps -q) >/dev/null; kill $DK; wait
