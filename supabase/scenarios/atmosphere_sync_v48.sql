-- Erweitert ausschließlich das synthetische Szenario teams_scenario.sql.
\set ON_ERROR_STOP 1

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
set role authenticated;
insert into public.athlete_series(owner_id, athlete_id, kind, entry_id, payload)
values ('00000000-0000-0000-0000-00000000000a','a1','diary','example-diary','{"synthetic":true}');
insert into public.athlete_documents(owner_id, athlete_id, schema_version, document)
values ('00000000-0000-0000-0000-00000000000a','future-doc',49,'{"synthetic":true}');
do $$
begin
  update public.athlete_documents
  set schema_version = 48, document = '{}'::jsonb
  where athlete_id = 'future-doc' and schema_version <= 48;
  if found then raise exception 'Neueres Dokument wurde überschrieben'; end if;
end $$;
reset role;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
set role authenticated;
do $$
begin
  if (select count(*) from public.athlete_series where entry_id = 'example-diary') <> 1 then
    raise exception 'Teammitglied sieht die Zeitreihe nicht';
  end if;
end $$;
reset role;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000c', false);
set role authenticated;
do $$
begin
  if exists (select from public.athlete_series where entry_id = 'example-diary') then
    raise exception 'Fremder Pool kann die Zeitreihe lesen';
  end if;
  update public.athlete_series set payload='{}' where entry_id = 'example-diary';
  if found then raise exception 'Fremder Pool kann die Zeitreihe ändern'; end if;
end $$;
reset role;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a', false);
set role authenticated;
select public.remove_team_member('00000000-0000-0000-0000-00000000000b');
reset role;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b', false);
set role authenticated;
do $$
begin
  if exists (select from public.athlete_series where entry_id = 'example-diary') then
    raise exception 'Ehemaliges Mitglied sieht die Zeitreihe nach dem Widerruf';
  end if;
end $$;
reset role;
select 'Team-Lesen, fremder Pool, Widerruf und Versionsgrenze geprüft' as result;
