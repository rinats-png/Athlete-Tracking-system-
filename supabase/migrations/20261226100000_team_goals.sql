-- =============================================================================
-- Teamziele (Ergänzungspaket K13, Betreiberentscheid 26.12.)
--
-- WAS DAS IST: ein freiwilliges Wochenziel in abgeschlossenen Einheiten, das
-- ein Trainer seinen verbundenen Athleten anbietet. Gespeichert wird nur eine
-- Anzahl je Woche. Keine Gesundheitsdaten, keine Orte, keine Werte, keine
-- Rangliste.
--
-- STANDARD IST PRIVAT: Teilnehmen und Sichtbarsein sind zwei getrennte
-- Entscheidungen. Ohne «sichtbar» gibt es keine Zeile mit Einheiten auf dem
-- Server — die Regel unten verweigert sie, und das Ausschalten löscht sie.
-- Austreten löscht Mitgliedschaft und Beiträge, und es geht immer, auch nach
-- der Trennung vom Trainer. Die Trennung beendet die Sichtbarkeit; wer sich neu
-- verbindet, muss sie neu einschalten.
--
-- LÖSCHFRIST: Wochenwerte gibt es nur für die laufende Woche. Ältere werden
-- täglich gelöscht (`purge_team_goal_weeks`) und nie gezeigt.
--
-- WER WAS SIEHT: jeder nur seine eigenen Zeilen (RLS). Die Gruppe liest
-- ausschliesslich über `team_goal_board()`: nur Sichtbare, nur mit aktiver
-- Verbindung zum Trainer, nach Namen geordnet.
--
-- NICHT PRODUKTIV: nur gegen eine lokale Datenbank erprobt; in der App hinter
-- dem Bau-Schalter VITE_TEAM_GOALS=on. Vor dem Einschalten: Datenschutztext.
--
-- RÜCKBAU: drop function public.team_goal_board(uuid, date), public.linked_to_coach(uuid),
--   public.forget_team_goals(), public.drop_hidden_team_units(), public.hide_unlinked_team_members(),
--   public.is_team_member(uuid), public.team_week_current(date), public.purge_team_goal_weeks() cascade;
--   select cron.unschedule(jobid) from cron.job where jobname = 'purge-team-goal-weeks-daily';
--   drop table public.team_goal_weeks, public.team_goal_members, public.team_goals;
-- =============================================================================

create table if not exists public.team_goals (
  id           uuid primary key default gen_random_uuid(),
  coach_id     uuid not null references auth.users (id) on delete cascade,
  name         text not null,
  target_units smallint not null,
  created_at   timestamptz not null default now(),
  constraint team_goals_name check (char_length(btrim(name)) between 1 and 60),
  constraint team_goals_target check (target_units between 1 and 14)
);

create table if not exists public.team_goal_members (
  goal_id      uuid not null references public.team_goals (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  visible      boolean not null default false,
  display_name text not null default '',
  joined_at    timestamptz not null default now(),
  primary key (goal_id, user_id),
  constraint team_goal_members_name check (char_length(display_name) <= 40)
);

create table if not exists public.team_goal_weeks (
  goal_id    uuid not null,
  user_id    uuid not null,
  week_start date not null,
  units      smallint not null,
  primary key (goal_id, user_id, week_start),
  foreign key (goal_id, user_id) references public.team_goal_members (goal_id, user_id) on delete cascade,
  constraint team_goal_weeks_units check (units between 0 and 50),
  constraint team_goal_weeks_monday check (extract(isodow from week_start) = 1)
);

-- Bin ich mit diesem Trainer aktiv verbunden?
create or replace function public.linked_to_coach(p_coach uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.coach_athlete_links l
    join public.athletes a on a.id = l.athlete_id
    where l.coach_id = p_coach and l.status = 'active' and a.user_id = (select auth.uid())
  );
$$;
revoke execute on function public.linked_to_coach(uuid) from public, anon;
grant execute on function public.linked_to_coach(uuid) to authenticated;

-- Bin ich (noch) Mitglied dieses Ziels? Als Funktion, sonst verwiesen die Regeln der beiden Tabellen im Kreis.
create or replace function public.is_team_member(p_goal uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (select 1 from public.team_goal_members m where m.goal_id = p_goal and m.user_id = (select auth.uid()));
$$;
revoke execute on function public.is_team_member(uuid) from public, anon;
grant execute on function public.is_team_member(uuid) to authenticated;

-- Ist das die Woche, die jetzt irgendwo auf der Erde läuft? Die App rechnet den Montag nach Ortszeit (UTC-12 bis UTC+14).
create or replace function public.team_week_current(p_week date)
returns boolean
language sql stable set search_path = public, pg_temp
as $$
  select p_week between date_trunc('week', now() at time zone 'Etc/GMT+12')::date and date_trunc('week', now() at time zone 'Etc/GMT-14')::date;
$$;
revoke execute on function public.team_week_current(date) from public, anon;
grant execute on function public.team_week_current(date) to authenticated;

alter table public.team_goals enable row level security;
alter table public.team_goal_members enable row level security;
alter table public.team_goal_weeks enable row level security;

drop policy if exists team_goals_select on public.team_goals;
create policy team_goals_select on public.team_goals
  for select to authenticated using ((select auth.uid()) = coach_id or public.linked_to_coach(coach_id) or public.is_team_member(id));
drop policy if exists team_goals_insert on public.team_goals;
create policy team_goals_insert on public.team_goals
  for insert to authenticated with check ((select auth.uid()) = coach_id);
drop policy if exists team_goals_delete on public.team_goals;
create policy team_goals_delete on public.team_goals
  for delete to authenticated using ((select auth.uid()) = coach_id);

drop policy if exists team_goal_members_select_own on public.team_goal_members;
create policy team_goal_members_select_own on public.team_goal_members
  for select to authenticated using ((select auth.uid()) = user_id);
-- Beitreten kann nur, wer mit dem Trainer des Ziels verbunden ist — und nur für sich.
drop policy if exists team_goal_members_insert_own on public.team_goal_members;
create policy team_goal_members_insert_own on public.team_goal_members
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.team_goals g where g.id = goal_id and public.linked_to_coach(g.coach_id))
  );
drop policy if exists team_goal_members_update_own on public.team_goal_members;
create policy team_goal_members_update_own on public.team_goal_members
  for update to authenticated using ((select auth.uid()) = user_id) with check (
    (select auth.uid()) = user_id
    -- Sichtbar wird nur, wer gerade verbunden ist.
    and (not visible or exists (select 1 from public.team_goals g where g.id = goal_id and public.linked_to_coach(g.coach_id)))
  );
drop policy if exists team_goal_members_delete_own on public.team_goal_members;
create policy team_goal_members_delete_own on public.team_goal_members
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists team_goal_weeks_select_own on public.team_goal_weeks;
create policy team_goal_weeks_select_own on public.team_goal_weeks
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists team_goal_weeks_insert_visible on public.team_goal_weeks;
create policy team_goal_weeks_insert_visible on public.team_goal_weeks
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and public.team_week_current(week_start)
    and exists (select 1 from public.team_goal_members m where m.goal_id = team_goal_weeks.goal_id and m.user_id = team_goal_weeks.user_id and m.visible)
  );
drop policy if exists team_goal_weeks_update_visible on public.team_goal_weeks;
create policy team_goal_weeks_update_visible on public.team_goal_weeks
  for update to authenticated using ((select auth.uid()) = user_id) with check (
    (select auth.uid()) = user_id
    and public.team_week_current(week_start)
    and exists (select 1 from public.team_goal_members m where m.goal_id = team_goal_weeks.goal_id and m.user_id = team_goal_weeks.user_id and m.visible)
  );
drop policy if exists team_goal_weeks_delete_own on public.team_goal_weeks;
create policy team_goal_weeks_delete_own on public.team_goal_weeks
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on table public.team_goals, public.team_goal_members, public.team_goal_weeks from anon, authenticated;
grant select, insert, delete on table public.team_goals to authenticated;
grant select, insert, delete on table public.team_goal_members, public.team_goal_weeks to authenticated;
-- Ändern darf man nur, was man selbst entscheidet: nie Ziel oder Person.
grant update (visible, display_name) on table public.team_goal_members to authenticated;
grant update on table public.team_goal_weeks to authenticated;

-- Sichtbarkeit aus: die Beiträge sind weg, nicht nur ausgeblendet.
create or replace function public.drop_hidden_team_units()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if not new.visible then
    delete from public.team_goal_weeks w where w.goal_id = new.goal_id and w.user_id = new.user_id;
  end if;
  return new;
end;
$$;
revoke execute on function public.drop_hidden_team_units() from public, anon, authenticated;
drop trigger if exists drop_hidden_team_units on public.team_goal_members;
create trigger drop_hidden_team_units after update of visible on public.team_goal_members
  for each row execute function public.drop_hidden_team_units();

-- Trennung vom Trainer: die Sichtbarkeit endet (und mit ihr die Wochenwerte), die Mitgliedschaft bleibt zum Austreten.
create or replace function public.hide_unlinked_team_members()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  update public.team_goal_members m set visible = false
  from public.team_goals g
  where g.id = m.goal_id and g.coach_id = old.coach_id and m.visible
    and not exists (
      select 1 from public.coach_athlete_links l join public.athletes a on a.id = l.athlete_id
      where l.coach_id = g.coach_id and l.status = 'active' and a.user_id = m.user_id
    );
  return null;
end;
$$;
revoke execute on function public.hide_unlinked_team_members() from public, anon, authenticated;
drop trigger if exists hide_unlinked_team_members on public.coach_athlete_links;
create trigger hide_unlinked_team_members after update or delete on public.coach_athlete_links
  for each row execute function public.hide_unlinked_team_members();

-- Die sichtbare Gruppe einer Woche: Name und Anzahl, nach Namen. Private zählen
-- nirgends mit — sonst verriete die Summe, was sie nicht zeigen wollen.
create or replace function public.team_goal_board(p_goal uuid, p_week date)
returns table (display_name text, units smallint)
language sql stable security definer set search_path = public, pg_temp
as $$
  -- Ohne Meldung bleibt die Anzahl leer: «nichts gemeldet» ist nicht «0 Einheiten».
  select m.display_name, w.units
  from public.team_goals g
  join public.team_goal_members m on m.goal_id = g.id and m.visible
  left join public.team_goal_weeks w on w.goal_id = m.goal_id and w.user_id = m.user_id and w.week_start = p_week
  where g.id = p_goal
    and public.team_week_current(p_week)
    and exists (
      select 1 from public.coach_athlete_links l join public.athletes a on a.id = l.athlete_id
      where l.coach_id = g.coach_id and l.status = 'active' and a.user_id = m.user_id
    )
    and (
      g.coach_id = (select auth.uid())
      or (public.linked_to_coach(g.coach_id)
          and exists (select 1 from public.team_goal_members me where me.goal_id = g.id and me.user_id = (select auth.uid())))
    )
  order by lower(m.display_name), m.user_id;
$$;
revoke execute on function public.team_goal_board(uuid, date) from public, anon;
grant execute on function public.team_goal_board(uuid, date) to authenticated;

create or replace function public.purge_team_goal_weeks()
returns void language sql security definer set search_path = public, pg_temp
as $$
  delete from public.team_goal_weeks where week_start < date_trunc('week', now() at time zone 'Etc/GMT+12')::date;
$$;
revoke execute on function public.purge_team_goal_weeks() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'purge-team-goal-weeks-daily';
select cron.schedule('purge-team-goal-weeks-daily', '23 3 * * *', $$select public.purge_team_goal_weeks()$$);

-- Kontolöschung (20261224140000): dieselben Sperren wie die anderen Tabellen,
-- und mit dem Beginn der Löschung sind Ziele, Teilnahmen und Beiträge weg.
drop trigger if exists a0_account on public.team_goals;
create trigger a0_account before insert or update or delete on public.team_goals for each statement execute function public.lock_my_account();
drop trigger if exists a0_account on public.team_goal_members;
create trigger a0_account before insert or update or delete on public.team_goal_members for each statement execute function public.lock_my_account();
drop trigger if exists a0_account on public.team_goal_weeks;
create trigger a0_account before insert or update or delete on public.team_goal_weeks for each statement execute function public.lock_my_account();
drop trigger if exists a_refuse_deleted on public.team_goals;
create trigger a_refuse_deleted before insert or update on public.team_goals for each row execute function public.refuse_deleted_account('coach_id');
drop trigger if exists a_refuse_deleted on public.team_goal_members;
create trigger a_refuse_deleted before insert or update on public.team_goal_members for each row execute function public.refuse_deleted_account('user_id');
drop trigger if exists a_refuse_deleted on public.team_goal_weeks;
create trigger a_refuse_deleted before insert or update on public.team_goal_weeks for each row execute function public.refuse_deleted_account('user_id');

create or replace function public.forget_team_goals()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if new.resumed_at is null then
    delete from public.team_goals g where g.coach_id = new.user_id;
    delete from public.team_goal_members m where m.user_id = new.user_id;
  end if;
  return new;
end;
$$;
revoke execute on function public.forget_team_goals() from public, anon, authenticated;
drop trigger if exists forget_team_goals on public.account_deletions;
create trigger forget_team_goals after insert or update on public.account_deletions
  for each row execute function public.forget_team_goals();
