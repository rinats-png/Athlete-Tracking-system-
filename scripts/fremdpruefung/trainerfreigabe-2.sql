\set ON_ERROR_STOP 1
begin;
set local lock_timeout='5s';
insert into auth.users(id,email,aud,role,raw_user_meta_data) values
 ('a0000000-0000-4000-8000-000000000001','fp-a@example.test','authenticated','authenticated','{}'),
 ('a0000000-0000-4000-8000-000000000002','fp-t@example.test','authenticated','authenticated','{}'),
 ('a0000000-0000-4000-8000-000000000003','fp-f@example.test','authenticated','authenticated','{}');
update athletes set id='a0000000-0000-4000-8000-00000000000a', birth_date='1990-01-01' where user_id='a0000000-0000-4000-8000-000000000001';
insert into coach_athlete_links(coach_id,athlete_id,status) values ('a0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-00000000000a','active');
insert into plan_assignments(id,coach_id,athlete_id,payload,status,share_done,share_hr) values
 ('b0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-00000000000a','{}','accepted',true,true),
 ('b0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-00000000000a','{}','offered',false,false);
create function pg_temp.als(u text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub','a0000000-0000-4000-8000-00000000000'||u,'role','authenticated')::text, true) $$;
grant execute on function pg_temp.als(text) to authenticated;
\o /dev/null
select pg_temp.als('1'); set local role authenticated;
select report_plan_completion('b0000000-0000-4000-8000-000000000001','s1','2026-12-01',60,7,140,170,'2026-11-30','[{"name":"x"}]');
select report_plan_moves('b0000000-0000-4000-8000-000000000001','[{"key":"s2","from":"2026-12-02","to":"2026-12-03"}]');
reset role;
\o
\i w3/supabase/migrations/20261223190000_plan_share_consent.sql
\echo '-- zweites Einspielen'
\i w3/supabase/migrations/20261223190000_plan_share_consent.sql
\echo '-- Vorgabe, Rechte'
select column_default from information_schema.columns where table_name='plan_assignments' and column_name='share_details';
select r, p, has_table_privilege(r,'plan_share_events',p) from unnest(array['anon','authenticated']) r, unnest(array['select','insert','update','delete','truncate']) p where has_table_privilege(r,'plan_share_events',p);
select p.proname, has_function_privilege('anon',p.oid,'execute') anon, has_function_privilege('authenticated',p.oid,'execute') auth from pg_proc p where proname in ('set_plan_shares','set_plan_assignment_details','respond_plan_assignment','report_plan_completion','report_plan_moves','coach_plan_progress','coach_plan_moves','plan_share_log','plan_share_rules') order by 1;
\echo '-- Trainer, unklar: erwartet leer / 0'
select pg_temp.als('2'); set local role authenticated;
select planned_day, sets, avg_hr from coach_plan_progress('b0000000-0000-4000-8000-000000000001');
select count(*) moves from coach_plan_moves('b0000000-0000-4000-8000-000000000001');
\echo '-- Trainer versucht selbst: Bestaetigen (erwartet f, f, 0 Zeilen)'
select set_plan_shares('b0000000-0000-4000-8000-000000000001',true,true,true,true,'x') a, set_plan_assignment_details('b0000000-0000-4000-8000-000000000001',true) b;
update plan_assignments set share_details_confirmed_at=now();
select id, share_details, share_details_confirmed_at from plan_assignments where share_details; 
reset role;
\echo '-- Athlet: altes Geraet meldet ohne Saetze; Gemeldetes bleibt'
select pg_temp.als('1'); set local role authenticated;
select report_plan_completion('b0000000-0000-4000-8000-000000000001','s1','2026-12-01',60,7,140,170);
select planned_day, sets from plan_assignment_results;
\echo '-- Puls aus; danach nur Saetze aus, vom alten Bildschirm: Puls muss aus bleiben (t|f|f|f)'
select set_plan_shares('b0000000-0000-4000-8000-000000000001',null,null,false,null,'v');
select set_plan_shares('b0000000-0000-4000-8000-000000000001',null,null,null,false,'v');
select share_done,share_results,share_hr,share_details from plan_assignments where id='b0000000-0000-4000-8000-000000000001';
\echo '-- erledigt aus; Puls allein an: f und alles aus; nichts gesagt: f; nur Saetze aus bei erledigt aus: t'
select set_plan_shares('b0000000-0000-4000-8000-000000000001',false,null,null,null,'v');
select set_plan_shares('b0000000-0000-4000-8000-000000000001',null,null,true,null,'v'), set_plan_shares('b0000000-0000-4000-8000-000000000001',null,null,null,true,'v'), set_plan_shares('b0000000-0000-4000-8000-000000000001',null,null,null,null,'v'), set_plan_shares('b0000000-0000-4000-8000-000000000001',null,null,null,false,'v');
select share_done,share_results,share_hr,share_details from plan_assignments where id='b0000000-0000-4000-8000-000000000001';
select set_plan_shares('b0000000-0000-4000-8000-000000000001',true,null,null,null,'v');
select share_done,share_results,share_hr,share_details from plan_assignments where id='b0000000-0000-4000-8000-000000000001';
\echo '-- Annahme, Saetze aus'
select respond_plan_assignment('b0000000-0000-4000-8000-000000000002',true,true,false,false);
select share_done,share_details from plan_assignments where id='b0000000-0000-4000-8000-000000000002';
select assignment_id, actor, share_done d, share_results r, share_hr h, share_details s, details_confirmed c, answered, text_version from plan_share_events order by id;
reset role;
\echo '-- Migration B dazu'
\o /dev/null
\i entwurfB.sql
\o
insert into account_deletions(user_id) values ('a0000000-0000-4000-8000-000000000002') on conflict do nothing;
\echo '-- Trainerkonto wird geloescht: Athlet widerruft alles (erwartet t)'
select pg_temp.als('1'); set local role authenticated;
select set_plan_shares('b0000000-0000-4000-8000-000000000001',false,false,false,false,'v') widerruf;
select share_done,share_results,share_hr,share_details from plan_assignments where id='b0000000-0000-4000-8000-000000000001';
select count(*) from plan_assignment_results;
reset role;
\echo '-- Kontoloeschung nimmt Nachweis mit (erwartet 0)'
\o /dev/null
select delete_account_data('a0000000-0000-4000-8000-000000000001');
\o
select count(*) from plan_share_events;
rollback;
