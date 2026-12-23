# nach dem Schlusslauf: Prüffall wiederholen, Datenbank sichern, Migration B mit TRF-1 messen, Datenbank zurückholen
D=/root/kydon-stack; while pgrep -f "$D/schl.sh" >/dev/null || pgrep -x dockerd >/dev/null; do sleep 5; done
bash $D/schl2.sh
kopie(){ rm -f /var/run/docker.pid; dockerd > $D/dockerd.log 2>&1 & K=$!; sleep 8
 IMG=$(docker inspect supabase_db_kydon-stack --format '{{.Config.Image}}'); docker volume create $2 >/dev/null
 docker run --rm --network none --user 0 --entrypoint sh -v $1:/a:ro -v $2:/b $IMG -c 'find /b -mindepth 1 -delete; cp -a /a/. /b/ && du -sh /b'; kill $K; wait $K; }
V=supabase_db_kydon-stack
kopie $V kydon_sicherung
TRF_MIGRATION=$D/ein/trf.sql OHNEPUSH=1 N=b-990 bash $D/j.sh
kopie kydon_sicherung $V
echo FERTIG-DANACH
