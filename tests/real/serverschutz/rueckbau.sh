#!/bin/bash
# Die fünf Dateien 20261224125000 bis …160000: zweimal erneut ausführen, zurückbauen, wieder einspielen. Gibt Messwerte aus; Fehler stehen da.
#   rueckbau.sh <arbeitsordner des Stapels>     Verändert den Stapel; danach neu aufbauen.
set -u; M=$1/mig; P="docker exec -i ${SSZ_PREFIX:-ssz}_db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -Atq"
N="$M/20261224125000_person_stays.sql $M/20261224130000_health_delete_withdraw.sql $M/20261224140000_account_deletion_guard.sql $M/20261224150000_empty_tombstones.sql $M/20261224160000_person_move.sql"
zahl() { $P -c "select (select count(*) from pg_proc where pronamespace='public'::regnamespace)||' Funktionen, '||(select count(*) from pg_trigger where not tgisinternal)||' Auslöser, '||(select count(*) from pg_class where relnamespace='public'::regnamespace and relkind='r')||' Tabellen, '||(select count(*) from pg_policies where schemaname='public')||' Regeln, '||(select md5(string_agg(prosrc, '' order by proname, oidvectortypes(proargtypes))) from pg_proc where pronamespace='public'::regnamespace)||' Fingerabdruck'"; }
ein() { $P -1 < "$1" 2>&1 | grep -E 'ERROR' | sed "s|^|$(basename "$1"): |"; }
zurueck() { awk '/^-- RÜCKBAU/{f=1;next} f' "$1" | grep '^--   ' | sed 's/^--//' | $P -1 2>&1 | grep -E 'ERROR' | sed "s|^|Rückbau $(basename "$1"): |"; }
echo "Ausgang: $(zahl)"; for i in 1 2; do for f in $N; do ein $f; done; done; echo "Zweimal erneut: $(zahl)"
for f in $(printf '%s\n' $N | tac); do zurueck $f; done;
awk '/create or replace function public.delete_account_data/{f=1} f{print} /^\$function\$;/{f=0}' $M/20261005100000_plan_assignments.sql | $P; awk '/create or replace function public.purge_expired/{f=1} f{print} /^\$function\$;/{f=0}' $M/20261011100000_document_tombstones.sql | $P; ein $M/20261222120000_account_both.sql
$P -c "drop function public.ensure_account_rows(uuid, jsonb)"
echo "Zurückgebaut: $(zahl)"; echo "Übrig: $($P -c "select string_agg(proname, ', ') from pg_proc where pronamespace='public'::regnamespace and prosrc||proname ~ 'refuse_if_deleted|account_deletion|account_lock|ensure_account_rows|health_withdrawals|begin_account_deletion|person_moves|person_stays|health_erased|keep_erased|sensitive_allowed|person_has|athlete_kept|trainer_deleted|lost_parts|put_back|for_owner|person_move|person_request|entry_key|keepable|without_private'")"
for f in $N; do ein $f; done; echo "Wieder eingespielt: $(zahl)"
