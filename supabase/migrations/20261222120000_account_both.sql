-- =============================================================================
-- Rolle «Beides»: ein Konto, Athleten- und Trainerbereich (22.12.2026)
--
-- «Beides» ist ein Trainerkonto, dessen Inhaber sich auch selbst testet.
-- `role` bleibt 'coach' — Stufen, Team und AV-Vertrag hängen daran —, dazu
-- kommt `self_testing`. Ein weiteres Gerät liest beides beim Anmelden.
--
-- WAS SICH NICHT ÄNDERT: Es entsteht keine Verknüpfung, keine Freigabe und
-- keine neue Zugriffsregel. Die Kontozeile liest und schreibt nur ihr Inhaber.
-- Wer im Team den Bestand des Inhabers sieht, bleibt wie zuvor geregelt
-- (20260925110000_teams.sql); das eigene Profil liegt in diesem Bestand, und
-- die App sagt das vor jeder Einladung (docs/sprint/OFFEN-ROLLE.md).
--
-- WAS DAZUKOMMT: Das eigene Profil eines solchen Kontos zählt in der
-- Trainerstufe nicht als betreuter Athlet.
--
-- Die App läuft auch ohne diese Migration: sie liest und schreibt dann nur
-- `role` und holt das Speichern später nach.
--
-- Mehrfach ausführbar.
-- =============================================================================

-- Beim ersten Einspielen: wer sich inzwischen mit «Beides» registriert hat,
-- trägt das in den Anmelde-Metadaten. Nur einmal — sonst setzte ein zweiter
-- Lauf eine seither abgewählte Rolle wieder.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'accounts' and column_name = 'self_testing'
  ) then
    alter table public.accounts add column self_testing boolean not null default false;
    update public.accounts a
       set self_testing = true
      from auth.users u
     where u.id = a.id and a.role = 'coach' and u.raw_user_meta_data ->> 'self_testing' = 'true';
  end if;
end;
$$;

alter table public.accounts drop constraint if exists accounts_self_testing_coach;
alter table public.accounts add constraint accounts_self_testing_coach
  check (not self_testing or role = 'coach');

comment on column public.accounts.self_testing is
  'Trainerkonto, das auch sich selbst testet («Beides»). Gibt nichts frei.';

-- --- Zugriff: nur die eigene Kontozeile ---------------------------------------

alter table public.accounts enable row level security;

drop policy if exists accounts_select_own on public.accounts;
create policy accounts_select_own on public.accounts
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists accounts_insert_own on public.accounts;
create policy accounts_insert_own on public.accounts
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists accounts_update_own on public.accounts;
create policy accounts_update_own on public.accounts
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- --- Registrierung ------------------------------------------------------------
-- Wie 20261222110000_new_user_identity.sql, dazu `self_testing`.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name  text := left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 120);
  v_coach boolean := coalesce(new.raw_user_meta_data ->> 'role', '') = 'coach';
  v_self  boolean := coalesce(new.raw_user_meta_data ->> 'self_testing', '') = 'true';
begin
  insert into public.accounts (id, display_name, role, plan_id, self_testing)
  values (new.id, v_name, case when v_coach then 'coach' else 'athlete' end, nullif(new.raw_user_meta_data ->> 'plan_id', ''), v_coach and v_self)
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

-- --- Stufenzählung ------------------------------------------------------------
-- Wie in 20260925110000_teams.sql; bei «Beides» ohne das eigene Profil
-- (dieselbe Regel wie isOwnProfile() in src/domain/athleteName.ts).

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
    and not (
      exists (select 1 from public.accounts a where a.id = p_owner and a.self_testing)
      and coalesce(d.document ->> 'isSelf', case when d.athlete_id = 'athlete-1' then 'true' else 'false' end) = 'true'
      and btrim(coalesce(d.document ->> 'name', '')) = ''
    )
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
