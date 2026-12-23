# fn.sh : Edge Runtime je Function; neu=514f25d9 (Bündel unverändert), alt=main, ohne=neu ohne Stripe-Schlüssel
cd /root/kydon-stack/gp; docker rm -f $(docker ps -aq --filter name=gp_fn) >/dev/null 2>&1
E=/root/kydon-stack; IMG=ghcr.io/supabase/edge-runtime:v1.69.12; GW=172.19.0.1; T=$(mktemp)
docker inspect supabase_edge_runtime_kydon-stack --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -E '^SUPABASE_' > $T
echo APP_ORIGIN=http://127.0.0.1:4823 >> $T; cat $E/edge/ca.crt ca.pem > alle.pem
J="\"auth\":\"$(docker inspect gp_auth --format '{{.NetworkSettings.Networks.gp.IPAddress}}'):9999\",\"rest\":\"$(docker inspect gp_rest --format '{{.NetworkSettings.Networks.gp.IPAddress}}'):3000\""
geh(){ # stand function ordner schluessel
 S=""; [ $4 = ja ] && S="-e STRIPE_SECRET_KEY=sk_test_nachgestellt -e STRIPE_WEBHOOK_SECRET=whsec_nachgestellt -e STRIPE_PRICE_ATHLETE_PLUS_YEARLY=price_x -e STRIPE_PRICE_ATHLETE_PRO_YEARLY=price_y"
 N=gp_fn_$1_$2; docker run -d --name $N --network gp --add-host supabase_kong_kydon-stack:$GW --add-host api.stripe.com:$GW --env-file $T $S -e DENO_CERT=/gp/alle.pem -e SSL_CERT_FILE=/gp/alle.pem -e DENO_TLS_CA_STORE=system -v $PWD:/gp:ro -v $E/$3:/w:ro $IMG start --main-service /w/$2.eszip -p 8081 >/dev/null
 J="$J,\"fn $1 $2\":\"$(docker inspect $N --format '{{.NetworkSettings.Networks.gp.IPAddress}}'):8081\""; }
[ -f $E/edge-e/stripe-webhook.eszip ] || docker run --rm --network host -e HTTPS_PROXY -e HTTP_PROXY=$HTTPS_PROXY -e DENO_CERT=/w/ca.crt -e SSL_CERT_FILE=/w/ca.crt -e DENO_TLS_CA_STORE=system -v $E/edge-e:/w $IMG bundle --entrypoint /w/fn/stripe-webhook/index.ts --output /w/stripe-webhook.eszip 2>&1 | grep -i error
for f in delete-account create-checkout billing-portal change-plan stripe-webhook; do geh neu $f edge-e ja; done
geh ohne delete-account edge-e nein; geh alt delete-account edge-main nein
rm $T; echo "{$J}" > ziele.json; cat ziele.json
