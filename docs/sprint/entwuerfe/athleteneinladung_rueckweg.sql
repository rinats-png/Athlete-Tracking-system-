-- Rückweg zum Entwurf `athleteneinladung.sql`. Zuerst werden eingeladene
-- (enge) Verknüpfungen getrennt: ohne die neuen Regeln gäben sie dem Trainer
-- sonst vollen Zugriff. Vorhandene Verknüpfungen bleiben unverändert.
-- Die Funktionen unten sind der Stand von `cloud/integration` 3bb37487.
update public.coach_athlete_links set status = 'revoked', revoked_at = now(), can_edit = false where limited;

alter policy "biometrics_select" on public.biometric_entries using (public.can_view_athlete(athlete_id));
alter policy "assessments_select" on public.assessments using (public.can_view_athlete(athlete_id));
alter policy "results_select" on public.test_results using (public.can_view_athlete(athlete_id));
alter policy "reports_select" on public.reports using (public.can_view_athlete(athlete_id) or coach_id = (select auth.uid()));
alter policy "reports_read_permitted" on storage.objects
  using (bucket_id = 'reports' and public.can_view_athlete(public.safe_uuid(split_part(name, '/', 1))));

CREATE OR REPLACE FUNCTION public.can_view_athlete(p_athlete_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1 from public.athletes a
    where a.id = p_athlete_id and a.user_id = auth.uid()
  ) or exists (
    select 1 from public.coach_athlete_links l
    where l.athlete_id = p_athlete_id
      and l.coach_id = auth.uid()
      and l.status = 'active'
  );
$function$
;

CREATE OR REPLACE FUNCTION public.can_edit_athlete(p_athlete_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1 from public.athletes a
    where a.id = p_athlete_id and a.user_id = auth.uid()
  ) or exists (
    select 1 from public.coach_athlete_links l
    where l.athlete_id = p_athlete_id
      and l.coach_id = auth.uid()
      and l.status = 'active'
      and l.can_edit
  );
$function$
;

CREATE OR REPLACE FUNCTION public.can_view_result(p_result_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select public.can_view_athlete((select athlete_id from public.test_results where id = p_result_id));
$function$
;

CREATE OR REPLACE FUNCTION public.can_view_user_avatar(p_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select p_user_id is not null and (
    p_user_id = auth.uid()
    -- Er ist einer meiner Trainer.
    or p_user_id in (select public.my_coach_ids())
    -- Oder er ist ein Athlet, den ich betreue.
    or exists (
      select 1 from public.athletes a
      where a.user_id = p_user_id and public.can_view_athlete(a.id)
    )
  );
$function$
;

CREATE OR REPLACE FUNCTION public.coach_shared_checkins(p_since date)
 RETURNS TABLE(athlete_id uuid, display_name text, day date, energy smallint, soreness smallint, stress smallint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select a.id,
         nullif(trim(coalesce(a.first_name, '') || ' ' || coalesce(a.last_name, '')), ''),
         c.day, c.energy, c.soreness, c.stress
  from public.coach_athlete_links l
  join public.athletes a on a.id = l.athlete_id
  join public.shared_checkins c on c.owner_id = a.user_id
  where l.coach_id = (select auth.uid())
    and l.status = 'active'
    and a.user_id is not null
    and a.archived_at is null
    and c.day >= greatest(p_since, (current_date - 60))
  order by a.id, c.day;
$function$
;

CREATE OR REPLACE FUNCTION public.push_my_athletes()
 RETURNS TABLE(athlete_id uuid, display_name text, has_push boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select a.id,
         nullif(trim(coalesce(a.first_name, '') || ' ' || coalesce(a.last_name, '')), ''),
         exists (select 1 from public.push_subscriptions s where s.user_id = a.user_id)
  from public.coach_athlete_links l
  join public.athletes a on a.id = l.athlete_id
  where l.coach_id = (select auth.uid())
    and l.status = 'active'
    and a.user_id is not null
    and a.archived_at is null
  order by 2 nulls last;
$function$
;

CREATE OR REPLACE FUNCTION public.push_activity_document()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  n_new integer;
  n_old integer;
begin
  n_new := case when jsonb_typeof(new.document -> 'results') = 'array' then jsonb_array_length(new.document -> 'results') else 0 end;
  n_old := case when jsonb_typeof(old.document -> 'results') = 'array' then jsonb_array_length(old.document -> 'results') else 0 end;
  if n_new > n_old and n_new - n_old <= 20 then
    insert into public.push_events (kind, athlete_user, coach_id)
    select 'result', new.owner_id, l.coach_id
    from public.athletes a
    join public.coach_athlete_links l on l.athlete_id = a.id
    where a.user_id = new.owner_id
      and a.archived_at is null
      and l.status = 'active'
      and l.coach_id <> new.owner_id
      and coalesce((select p.notify_coach from public.push_prefs p where p.user_id = new.owner_id), true);
  end if;
  return null;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.push_activity_series()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.kind in ('diary', 'workout') and new.deleted_at is null and new.day >= current_date - 2 then
    insert into public.push_events (kind, athlete_user, coach_id)
    select 'entry', new.owner_id, l.coach_id
    from public.athletes a
    join public.coach_athlete_links l on l.athlete_id = a.id
    where a.user_id = new.owner_id
      and a.archived_at is null
      and l.status = 'active'
      and l.coach_id <> new.owner_id
      and coalesce((select p.notify_coach from public.push_prefs p where p.user_id = new.owner_id), true);
  end if;
  return null;
end;
$function$
;

alter policy health_shares_select_coach on public.health_shares
  using (
    (select auth.uid()) = coach_id
    and exists (
      select 1
      from public.coach_athlete_links l
      join public.athletes a on a.id = l.athlete_id
      where l.coach_id = health_shares.coach_id
        and a.user_id = health_shares.owner_id
        and l.status = 'active'
        and l.revoked_at is null
    )
  );
drop function if exists public.coach_has_active_link(uuid);
drop function if exists public.can_view_records(uuid);
drop trigger if exists coach_links_guard_share on public.coach_athlete_links;
drop function if exists public.coach_links_guard_share();
drop function if exists public.coach_link_set_share(uuid, text, boolean);
drop function if exists public.coach_linked_athletes();
alter table public.coach_athlete_links
  drop column limited, drop column share_birth_date, drop column share_contact, drop column share_notes,
  drop column share_avatar, drop column share_records, drop column share_checkins, drop column notify;

select cron.unschedule(jobid) from cron.job where jobname = 'coach-invites-purge-daily';
drop function if exists public.coach_invites_purge();
drop function if exists public.coach_link_revoke(uuid);
drop function if exists public.coach_invite_accept(text, date);
drop function if exists public.coach_invite_preview(text);
drop function if exists public.coach_invite_revoke(uuid);
drop function if exists public.coach_invites_list();
drop function if exists public.coach_invite_create(text);
drop function if exists public.coach_invite_hash(text);
drop function if exists public.coach_invite_known_birth(uuid, text);
drop function if exists public.coach_invite_old_enough(date);
drop table if exists public.coach_invite_attempts;
drop table if exists public.coach_invites;

-- Stand der Migration 20260907120000 wiederherstellen.
grant insert, update on public.athlete_invitations to authenticated;
create policy "invitations_insert_own" on public.athlete_invitations
  for insert to authenticated
  with check (coach_id = (select auth.uid()) and public.can_edit_athlete(athlete_id));
create policy "invitations_update_own" on public.athlete_invitations
  for update to authenticated
  using (coach_id = (select auth.uid()))
  with check (coach_id = (select auth.uid()) and public.can_edit_athlete(athlete_id));
