#!/bin/bash
# Reihenfolge, Rückbau und Zwischenstand der vier Dateien auf dem laufenden Stapel. Gibt Messwerte aus, urteilt nicht.
#   migrationen.sh <arbeitsordner des Stapels>     Verändert den Stapel; danach neu aufbauen.
set -u; M=$1/mig; P="docker exec -i ssz_db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -Atq"
A=$M/20261223200000_stale_client_a.sql; L=$M/20261223210000_delete_person.sql; B=$M/20261223220000_stale_client_b.sql; C=$M/20261223230000_purged_person.sql
zahl() { $P -c "select (select count(*) from pg_proc where pronamespace='public'::regnamespace)||' Funktionen, '||(select count(*) from pg_trigger where not tgisinternal)||' Auslöser, '||(select count(*) from pg_class where relnamespace='public'::regnamespace and relkind='r')||' Tabellen, '||(select count(*) from pg_policies where schemaname='public')||' Regeln'"; }
# Die auskommentierten Anweisungen unter «RÜCKBAU».
zurueck() { awk '/^-- RÜCKBAU/{f=1;next} f' "$1" | sed 's/^--//' | $P -1 2>&1; }
ein() { $P -1 < "$1" 2>&1 | grep -v NOTICE; }
rein() { for f in "$@"; do ein "$f"; done; }
person() { $P -c "insert into auth.users (id, aud, role, email) values ('$1','authenticated','authenticated','$1@example.invalid') on conflict do nothing"; }
# als <kennung> <anweisung>: angemeldet, Pfad und Kopf der alten App.
als() { $P <<S 2>&1 | grep -vE '^(\{|/athlete_series)' 
begin; set local role authenticated; select set_config('request.jwt.claims','{"sub":"$1","role":"authenticated"}',true), set_config('request.path','/athlete_series',true), set_config('request.headers','{"x-client-info":"alt"}',true);
$2; commit;
S
}
U1=11111111-1111-4111-8111-111111111111; U2=22222222-2222-4222-8222-222222222222
echo "Ausgang: $(zahl)"
echo "— zweimal erneut —"; rein $A $L $B $C; rein $A $L $B $C; zahl
echo "— Rückbau in umgekehrter Folge —"; for f in $C $B $L $A; do zurueck $f; done; zahl
echo "— falsche Reihenfolge beim Einspielen —"; for f in $C $B $L; do echo "$(basename $f): $(ein $f | grep -m1 ERROR)"; done
echo "— Zwischenstand: nur A und Löschen, Widerruf, danach erst B —"
rein $A $L; person $U1
$P -c "insert into public.sensitive_consents (user_id, version, age_confirmed) values ('$U1','2026-10-13',true); insert into public.athlete_documents (owner_id, athlete_id, schema_version, document, device_id) values ('$U1','p',56,'{}','n'); insert into public.athlete_series (owner_id, athlete_id, kind, entry_id, day, payload, schema_version) values ('$U1','p','decision','e','2026-01-05','{\"decision\":\"neu\"}',56)"
als $U1 "update public.athlete_series set payload='{\"decision\":\"alt\",\"trigger\":\"sleep_below_baseline\"}' where owner_id='$U1' and entry_id='e'"
als $U1 "update public.sensitive_consents set withdrawn_at=now() where user_id='$U1'"
rein $B $C
echo "Aufgehoben nach Widerruf und Stufe B: $($P -c "select payload from public.athlete_series_held where owner_id='$U1'")"
echo "— nur A zurückgebaut, übrige stehen —"; zurueck $A
person $U2; $P -c "insert into public.sensitive_consents (user_id, version, age_confirmed) values ('$U2','2026-10-13',true); insert into public.athlete_documents (owner_id, athlete_id, schema_version, document, device_id) values ('$U2','p',56,'{}','n')"
echo "Widerruf: $(als $U2 "update public.sensitive_consents set withdrawn_at=now() where user_id='$U2'" | grep -m1 -E 'ERROR' || echo geht)"
echo "delete_person: $(als $U2 "select public.delete_person('$U2','p',(select revision from public.athlete_documents where owner_id='$U2'),99,null,'x')" | grep -m1 -E 'ERROR' || echo geht)"
rein $A
echo "— nur B zurückgebaut, C steht —"; zurueck $B
echo "Neues Dokument: $(als $U2 "insert into public.athlete_documents (owner_id, athlete_id, schema_version, document) values ('$U2','q',42,'{}')" | grep -m1 -E 'ERROR' || echo geht)"
echo "Trainingszeile: $(als $U2 "insert into public.athlete_series (owner_id, athlete_id, kind, entry_id, day, payload) values ('$U2','p','workout','w','2026-01-05','{}')" | grep -m1 -E 'ERROR' || echo geht)"
