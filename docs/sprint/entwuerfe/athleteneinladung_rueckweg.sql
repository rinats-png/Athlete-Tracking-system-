-- Rückweg zum Entwurf `athleteneinladung.sql`. Entstandene Verknüpfungen
-- (`coach_athlete_links`) bleiben stehen; sie lassen sich weiter trennen.
select cron.unschedule('coach-invites-purge-daily');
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
