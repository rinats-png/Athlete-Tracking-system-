# ein.sh main|live|neu : fehlende Migrationen bis zu dieser Stufe
cd /root/kydon-stack/gp; P="docker exec -i gp_db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q"
case $1 in main) G=20261005110000;; live) G=20261028100000;; neu) G=99999999999999;; esac
touch da.txt; [ $1 = main ] && : > da.txt
for f in mig/*.sql; do n=$(basename $f .sql); [ ${n%%_*} -gt $G ] && break; grep -q $n da.txt && continue
 $P -1 < $f > /tmp/gp.out 2>&1 && echo $n >> da.txt || { echo "FEHLER $n $(grep -m1 ERROR /tmp/gp.out)"; exit 1; }; done
docker exec gp_db psql -U postgres -qc "select cron.unschedule(jobid) from cron.job where command like '%http_post%'" >/dev/null
docker exec gp_db psql -U postgres -qc "notify pgrst,'reload schema'"; echo "$1: $(wc -l < da.txt) Migrationen, letzte $(tail -1 da.txt)"
