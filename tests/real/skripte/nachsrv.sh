# nach SRV-1: Datenbank zurückholen, B8 mit TRF-1 wiederholen, Datenbank wieder zurückholen
D=/root/kydon-stack; until grep -q FERTIG-SRV1 $D/srv1.out; do sleep 10; done; while pgrep -x dockerd >/dev/null; do sleep 3; done
eval "$(sed -n '/^kopie()/,/kill \$K; wait \$K; }$/p' $D/danach.sh)"
V=supabase_db_kydon-stack
kopie kydon_sicherung $V
TRF_MIGRATION=$D/ein/trf.sql OHNEPUSH=1 N=b-trf G="B8" bash $D/j.sh
kopie kydon_sicherung $V
echo FERTIG-NACHSRV
