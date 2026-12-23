-- Nur am lokalen Stapel: psql -v ON_ERROR_STOP=1 -f … NACH team-uebertragung.sql.
-- Läuft in einer Transaktion und nimmt am Ende alles zurück.
begin;
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'alt@pruef.test'),
  ('a0000000-0000-4000-8000-000000000002', 'neu@pruef.test'),
  ('a0000000-0000-4000-8000-000000000003', 'fremd@pruef.test');
insert into public.teams (id, owner_id) values ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001');
insert into public.team_members (team_id, user_id, role) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'owner'),
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 'coach');
insert into public.athlete_documents (owner_id, athlete_id, schema_version, document)
  values ('a0000000-0000-4000-8000-000000000001', 'p1', 1, '{"name":"Pia"}'),
         ('a0000000-0000-4000-8000-000000000001', 'athlete-1', 1, '{"isSelf":true}');
insert into public.athlete_series (owner_id, athlete_id, kind, entry_id, day, payload)
  values ('a0000000-0000-4000-8000-000000000001', 'p1', 'diary', 'e1', current_date, '{"v":1}');
insert into public.health_entries (owner_id, athlete_id, entry_id, payload)
  values ('a0000000-0000-4000-8000-000000000001', 'p1', 'h1', 'v1.a.b');
insert into public.team_invites (team_id, token_hash) values ('b0000000-0000-4000-8000-000000000001', 'offen');

create function pg_temp.als(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', 'a0000000-0000-4000-8000-00000000000' || n, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.scheitert(q text, grund text) returns text language plpgsql as $$
begin
  execute q;
  raise exception 'haette scheitern muessen: %', q;
exception when others then
  if sqlerrm not like '%' || grund || '%' then raise; end if;
  return 'ok: ' || grund;
end;
$$;

set local role authenticated;
select pg_temp.als(3);
select pg_temp.scheitert($$select public.offer_team_transfer('a0000000-0000-4000-8000-000000000002')$$, 'not_team_owner');
select pg_temp.scheitert($$insert into public.team_transfer_offers values ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003')$$, 'permission denied');
select pg_temp.als(1);
select pg_temp.scheitert($$select public.offer_team_transfer('a0000000-0000-4000-8000-000000000003')$$, 'not_a_member');
select public.offer_team_transfer('a0000000-0000-4000-8000-000000000002');
select pg_temp.als(3);
select 'Fremde sehen Angebote: ' || count(*) from public.team_transfer_offers;
select pg_temp.scheitert('select public.accept_team_transfer()', 'no_offer');
select pg_temp.als(2);
select pg_temp.scheitert('select public.accept_team_transfer()', 'plan_without_team');
reset role;
insert into public.entitlements (user_id, product, status) values ('a0000000-0000-4000-8000-000000000002', 'coach_team', 'active');
set local role authenticated;
select pg_temp.als(2);
select public.accept_team_transfer();
reset role;
select 'Inhaber neu: ' || (owner_id = 'a0000000-0000-4000-8000-000000000002') from public.teams where id = 'b0000000-0000-4000-8000-000000000001';
select 'beim neuen: ' || string_agg(athlete_id, ',') from public.athlete_documents where owner_id = 'a0000000-0000-4000-8000-000000000002';
select 'Zeilen beim neuen: ' || count(*) from public.athlete_series where owner_id = 'a0000000-0000-4000-8000-000000000002' and deleted_at is null;
select 'beim alten: ' || athlete_id || ' geloescht=' || (deleted_at is not null) || ' inhalt=' || document::text
  from public.athlete_documents where owner_id = 'a0000000-0000-4000-8000-000000000001' order by athlete_id;
select 'Gesundheit beim alten: ' || count(*) from public.health_entries where owner_id = 'a0000000-0000-4000-8000-000000000001';
select 'offene Einladungen: ' || count(*) from public.team_invites where accepted_at is null;
select 'Rollen: ' || string_agg(role, ',' order by user_id) from public.team_members where team_id = 'b0000000-0000-4000-8000-000000000001';
rollback;
