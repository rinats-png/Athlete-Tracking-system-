-- =============================================================================
-- RÜCKWEG zu den sechs Migrationen vom 22.12.2026, jüngste zuerst
--
-- NUR IM NOTFALL, wenn eine Migration selbst stört. Stört die neue App, wird sie
-- berichtigt und neu ausgeliefert; die Datenbank bleibt. Die ALTE App nach der
-- neuen NICHT wieder ausliefern: sie hält den neuen Bestand für leer, und wer neu
-- einrichtet, verliert, was noch nicht abgeglichen war.
-- Anleitung und was verloren geht: docs/sprint/MIGRATIONEN-EINSPIELEN.md.
--
-- Von oben nach unten, nur so weit wie nötig: ein Block setzt voraus, dass die
-- Blöcke darüber zurückgenommen sind (auskommentierte ausgenommen). Jeder Block ist
-- eine eigene Transaktion und bricht nach 3 Sekunden Warten von selbst ab.
-- =============================================================================

-- ########## zurück von 20261222150000 (gelöschte Person) ##########
begin; set local lock_timeout='3s'; set local statement_timeout='60s';
drop trigger if exists athlete_documents_health_tombstone on public.athlete_documents;
drop function if exists public.health_person_tombstone();
commit;

-- ########## zurück von 20261222140000 (Zeitpunkt beim Anlegen) ##########
begin; set local lock_timeout='3s'; set local statement_timeout='60s';
drop trigger if exists health_entries_touch on public.health_entries;
create trigger health_entries_touch before update on public.health_entries
  for each row execute function public.touch_updated_at();
commit;

-- ########## zurück von 20261222130000 (Widerruf geräumt) ##########
-- ABSICHTLICH AUSKOMMENTIERT: verwirft, für welchen Widerruf schon geräumt ist. Die Spalte stört niemanden.
-- begin; set local lock_timeout='3s'; set local statement_timeout='60s';
-- alter table public.sensitive_consents drop column if exists cleared_withdrawal;
-- commit;

-- ########## zurück von 20261222120000 (Rolle «Beides») ##########
-- Funktionen wie vorher. Die Spalte `self_testing` bleibt: sie zu entfernen
-- verwirft die Wahl «Beides» jedes Kontos, und stehen lassen stört niemanden.
begin; set local lock_timeout='3s'; set local statement_timeout='60s';
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name  text := left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 120);
  v_coach boolean := coalesce(new.raw_user_meta_data ->> 'role', '') = 'coach';
begin
  insert into public.accounts (id, display_name, role, plan_id)
  values (new.id, v_name, case when v_coach then 'coach' else 'athlete' end, nullif(new.raw_user_meta_data ->> 'plan_id', ''))
  on conflict (id) do nothing;

  insert into public.profiles (id, display_name, is_coach)
  values (new.id, v_name, v_coach)
  on conflict (id) do nothing;

  insert into public.athletes (user_id, created_by, first_name)
  values (new.id, new.id, v_name)
  on conflict (user_id) do nothing;

  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create or replace function public.pool_measured_count(p_owner uuid, p_since timestamptz)
returns integer
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select count(*)::int
  from public.athlete_documents d
  where d.owner_id = p_owner
    and exists (
      select 1
      from jsonb_array_elements(
        case when jsonb_typeof(d.document -> 'results') = 'array' then d.document -> 'results' else '[]'::jsonb end
      ) r
      where public.safe_timestamptz(r ->> 'performedAt') >= p_since
        and public.safe_timestamptz(r ->> 'performedAt') <= now()
    );
$$;
revoke execute on function public.pool_measured_count(uuid, timestamptz) from public, anon, authenticated;
commit;
-- begin; set local lock_timeout='3s';
-- alter table public.accounts drop constraint if exists accounts_self_testing_coach;
-- alter table public.accounts drop column if exists self_testing;
-- commit;

-- ########## zurück von 20261222110000 (Profil und Athletensatz) ##########
-- Neue Konten bekommen danach wieder kein Profil. Schon nachgetragene Zeilen
-- bleiben: an ihnen können inzwischen Verknüpfungen hängen.
begin; set local lock_timeout='3s'; set local statement_timeout='60s';
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.accounts (id, display_name, role, plan_id)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', ''),
    case when new.raw_user_meta_data ->> 'role' = 'coach' then 'coach' else 'athlete' end,
    nullif(new.raw_user_meta_data ->> 'plan_id', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
commit;

-- ########## zurück von 20261222100000 (Nummern für den Abgleich) ##########
-- NUR, wenn die neue App nicht mehr ausgeliefert ist: ohne diese Nummern gleicht
-- sie nicht ab. Der Zähler `sync_revisions` BLEIBT und gilt als geräumt bis zu
-- seinem Stand. Beim nächsten Einspielen gehen die Nummern darüber weiter, und
-- jedes Gerät liest einmal alles neu. Finge die Zählung von vorn an, hielte ein
-- Gerät fremde Änderungen für schon gelesen.
begin; set local lock_timeout='3s'; set local statement_timeout='60s';
update public.sync_revisions set purged_through = greatest(purged_through, revision);
drop trigger if exists athlete_documents_revision on public.athlete_documents;
drop trigger if exists athlete_series_revision on public.athlete_series;
drop trigger if exists athlete_documents_purged on public.athlete_documents;
drop trigger if exists athlete_series_purged on public.athlete_series;
drop function if exists public.push_series(uuid, jsonb);
drop function if exists public.lock_sync_revision(uuid);
drop function if exists public.assign_sync_revision();
drop function if exists public.note_sync_purge();
drop index if exists public.athlete_series_owner_revision_idx;
alter table public.athlete_documents drop column if exists revision;
alter table public.athlete_series drop column if exists revision;
alter table public.athlete_series drop column if exists schema_version;
commit;
notify pgrst, 'reload schema';
