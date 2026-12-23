# functions.sh auf <origin> | ab : fünf Functions, Stand davor und danach, in einem Netz ohne Ausgang
F="delete-account create-checkout billing-portal change-plan phrase"; IMG=ghcr.io/supabase/edge-runtime:v1.69.12; B=/root/kydon-stack/fnv
if [ "$1" = ab ]; then
  pkill -f fnv/tcp.mjs; docker rm -f $(docker ps -aq --filter name=kydon_fn_) >/dev/null; docker network disconnect kydon_innen supabase_kong_kydon-stack; docker network rm kydon_innen; exit
fi
docker network create --internal kydon_innen >/dev/null && docker network connect kydon_innen supabase_kong_kydon-stack
T=$(mktemp); docker inspect supabase_edge_runtime_kydon-stack --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^SUPABASE_' > $T
printf '%s\n' "APP_ORIGIN=$2" STRIPE_SECRET_KEY=platzhalter ANTHROPIC_API_KEY=platzhalter ANTHROPIC_BASE_URL=http://127.0.0.1:9 ANTHROPIC_MODEL=platzhalter >> $T
P=54400; J=""
for f in $F; do for s in alt neu; do
  D=$([ $s = alt ] && echo ${ALT:-/root/kydon-stack/edge} || echo ${NEU:-/root/kydon-stack/edge-m})
  [ -f $D/$f.eszip ] || docker run --rm --network host -e HTTPS_PROXY -e HTTP_PROXY=$HTTPS_PROXY -e DENO_CERT=/w/ca.crt -e SSL_CERT_FILE=/w/ca.crt -e DENO_TLS_CA_STORE=system -v $D:/w $IMG bundle --entrypoint /w/fn/$f/index.ts --output /w/$f.eszip 2>&1 | grep -i error
  N=kydon_fn_${s}_$f; docker run -d --name $N --network kydon_innen --env-file $T -v $D:/w:ro $IMG start --main-service /w/$f.eszip -p 8081 >/dev/null
  IP=$(docker inspect $N --format '{{(index .NetworkSettings.Networks "kydon_innen").IPAddress}}'); P=$((P+1))
  nohup node $B/tcp.mjs $P $IP 8081 >/dev/null 2>&1 &
  J="$J\"$s $f\":\"http://127.0.0.1:$P\","
done; done; rm $T; echo "{${J%,}}" > $B/adressen.json; cat $B/adressen.json
