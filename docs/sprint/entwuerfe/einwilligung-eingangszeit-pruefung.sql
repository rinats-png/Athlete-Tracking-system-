-- Prüfung zu einwilligung-eingangszeit.sql, nur am lokalen Stapel: psql -v ON_ERROR_STOP=1 -f …
-- Läuft als angemeldete Person über die echten Rechte und rollt am Ende alles zurück.
begin;
insert into auth.users (id, email) values ('00000000-0000-4000-8000-00000000c0de', 'eingang@pruef.test');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000c0de","role":"authenticated"}', true);
-- Zusage mit falscher Uhr, und das Gerät versucht, die Eingangszeit selbst zu setzen.
insert into public.sensitive_consents (user_id, version, granted_at, age_confirmed, granted_received_at) values ('00000000-0000-4000-8000-00000000c0de', '1', now() + interval '2 hours', true, '2001-01-01');
do $$ declare r record; begin
  select * into r from public.sensitive_consents where user_id = '00000000-0000-4000-8000-00000000c0de';
  if r.granted_received_at <> now() or r.withdrawn_received_at is not null or r.granted_at <= now() then raise exception 'Zusage: %', r; end if;
end $$;
-- Eine Änderung ohne Zusage oder Widerruf lässt beide Zeiten stehen, auch eine gefälschte.
update public.sensitive_consents set kind = 'coach', granted_received_at = '2001-01-01', withdrawn_received_at = '2001-01-01';
do $$ declare r record; begin
  select * into r from public.sensitive_consents where user_id = '00000000-0000-4000-8000-00000000c0de';
  if r.granted_received_at <> now() or r.withdrawn_received_at is not null then raise exception 'Änderung: %', r; end if;
end $$;
update public.sensitive_consents set withdrawn_at = '2020-01-01';
do $$ declare r record; begin
  select * into r from public.sensitive_consents where user_id = '00000000-0000-4000-8000-00000000c0de';
  if r.withdrawn_received_at <> now() or r.withdrawn_at <> '2020-01-01' then raise exception 'Widerruf: %', r; end if;
end $$;
-- Neue Zusage: der letzte Widerruf bleibt belegt.
update public.sensitive_consents set withdrawn_at = null, granted_at = now();
do $$ declare r record; begin
  select * into r from public.sensitive_consents where user_id = '00000000-0000-4000-8000-00000000c0de';
  if r.granted_received_at <> now() or r.withdrawn_received_at is null then raise exception 'Neue Zusage: %', r; end if;
end $$;
rollback;
select 'Eingangszeit: alles wie erwartet' as ergebnis;
