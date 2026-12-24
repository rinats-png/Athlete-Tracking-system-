-- =============================================================================
-- Trainerfreigabe: nichts vorausgewählt, Nachweis, unklarer Bestand (TRF-1,
-- Betreiberentscheidung 23.12.2026, 19:00, A.3)
--
-- VIER FREIGABEN, jede nur durch eigene Handlung: «erledigt», «Dauer und RPE»,
-- «Puls», «Verschiebungen und Sätze». Die Vorgabe «an» aus 20261027100000 entfällt.
--
-- UNKLARER BESTAND: `share_details = true` ohne `share_details_confirmed_at`
-- stammt aus der Vorauswahl oder lässt sich nicht davon unterscheiden. Solange
-- das so ist, sieht der Trainer davon nichts und neue Sätze/Verschiebungen
-- werden nicht angenommen. Gelöscht wird dabei nichts: die App fragt nach,
-- erst die Antwort gibt frei oder widerruft (Widerruf löscht wie bisher).
--
-- NACHWEIS (Art. 7 Abs. 1 DSGVO): plan_share_events, nur anfügen. Jede Änderung
-- schreibt der Auslöser; `set_plan_shares` hält zusätzlich die Fassung des
-- Erklärtexts fest, den die Person gesehen hat, und welche Freigaben sie dabei
-- berührt hat (`answered`); nur für diese gilt der Eintrag als Antwort. Die Zeilen leben so lange wie
-- die Zuweisung (Kontolöschung nimmt sie mit). Ob der Nachweis länger aufbewahrt
-- werden muss, ist eine offene Rechtsfrage.
--
-- Einspielen: nach 20261027100000_plan_assignment_details.sql. Nicht live angewendet.
-- =============================================================================

alter table public.plan_assignments add column if not exists share_details_confirmed_at timestamptz;
alter table public.plan_assignments alter column share_details set default false;
-- Noch nicht angenommene Angebote haben nichts freigegeben.
update public.plan_assignments set share_details = false where status <> 'accepted' and share_details;

-- --- Nachweis ------------------------------------------------------------------
create table if not exists public.plan_share_events (
  id                bigint generated always as identity primary key,
  assignment_id     uuid not null references public.plan_assignments (id) on delete cascade,
  at                timestamptz not null default now(),
  actor             uuid default auth.uid(),
  share_done        boolean not null,
  share_results     boolean not null,
  share_hr          boolean not null,
  share_details     boolean not null,
  details_confirmed boolean not null,
  -- Wozu die Person sich hier geäussert hat (done, results, hr, details); die übrigen Spalten sind nur der Stand.
  -- Leer, wenn die Änderung es nicht mitgibt.
  answered          text[],
  -- Fassung des Erklärtexts; leer, wenn die Änderung sie nicht mitgibt (ältere App, Trainer zieht zurück).
  text_version      text,
  constraint plan_share_events_text_len check (text_version is null or char_length(text_version) <= 40)
);
create index if not exists plan_share_events_assignment_idx on public.plan_share_events (assignment_id, id);

alter table public.plan_share_events enable row level security;

drop policy if exists plan_share_events_select_athlete on public.plan_share_events;
create policy plan_share_events_select_athlete on public.plan_share_events
  for select to authenticated
  using (
    exists (
      select 1 from public.plan_assignments p
      join public.athletes a on a.id = p.athlete_id
      where p.id = plan_share_events.assignment_id and a.user_id = (select auth.uid())
    )
  );

revoke all on table public.plan_share_events from anon;
revoke insert, update, delete, truncate on table public.plan_share_events from authenticated;

-- --- Regeln an der Zeile ---------------------------------------------------------
-- «erledigt» aus nimmt «Sätze» mit (es lebt später nicht still wieder auf);
-- eine ausgeschaltete Freigabe hat keine Bestätigung.
create or replace function public.plan_share_rules()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if not new.share_done and new.status = 'accepted' then new.share_details := false; end if;
  if not new.share_details then new.share_details_confirmed_at := null; end if;
  return new;
end;
$$;
revoke all on function public.plan_share_rules() from public, anon, authenticated;
drop trigger if exists plan_share_rules on public.plan_assignments;
create trigger plan_share_rules before update on public.plan_assignments
  for each row execute function public.plan_share_rules();

create or replace function public.plan_share_log()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.plan_share_events (assignment_id, share_done, share_results, share_hr, share_details, details_confirmed)
  values (new.id, new.share_done, new.share_results, new.share_hr, new.share_details, new.share_details_confirmed_at is not null);
  return null;
end;
$$;
revoke all on function public.plan_share_log() from public, anon, authenticated;
drop trigger if exists plan_share_log on public.plan_assignments;
create trigger plan_share_log after update on public.plan_assignments
  for each row when (
    (old.share_done, old.share_results, old.share_hr, old.share_details, old.share_details_confirmed_at is null)
    is distinct from
    (new.share_done, new.share_results, new.share_hr, new.share_details, new.share_details_confirmed_at is null)
  ) execute function public.plan_share_log();

-- --- Athlet: annehmen oder ablehnen; «Sätze» ist dabei immer aus -------------------
create or replace function public.respond_plan_assignment(p_id uuid, p_accept boolean, p_share_done boolean, p_share_results boolean, p_share_hr boolean)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_rows integer;
begin
  update public.plan_assignments p
     set status = case when p_accept then 'accepted' else 'declined' end,
         responded_at = now(),
         share_details = false,
         share_details_confirmed_at = null,
         share_done = p_accept and coalesce(p_share_done, false),
         share_results = p_accept and coalesce(p_share_done, false) and coalesce(p_share_results, false),
         share_hr = p_accept and coalesce(p_share_done, false) and coalesce(p_share_hr, false) and not public.athlete_is_minor(p.athlete_id)
   where p.id = p_id and p.status = 'offered'
     and exists (select 1 from public.athletes a where a.id = p.athlete_id and a.user_id = (select auth.uid()));
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

-- --- Athlet: Freigabe «Verschiebungen und Sätze» ------------------------------
create or replace function public.set_plan_assignment_details(p_id uuid, p_on boolean)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_rows integer;
begin
  update public.plan_assignments p
     set share_details = coalesce(p_on, false),
         -- Jeder Aufruf ist eine eigene Handlung der Person: damit ist die Freigabe geklärt.
         share_details_confirmed_at = case when coalesce(p_on, false) then now() end
   where p.id = p_id and p.status = 'accepted'
     and exists (select 1 from public.athletes a where a.id = p.athlete_id and a.user_id = (select auth.uid()));
  get diagnostics v_rows = row_count;
  if v_rows = 0 then return false; end if;
  if not coalesce(p_on, false) then
    delete from public.plan_assignment_moves where assignment_id = p_id;
    update public.plan_assignment_results set planned_day = null, sets = null where assignment_id = p_id;
  end if;
  return true;
end;
$$;

-- --- Athlet: Freigaben ändern, mit der Fassung des Erklärtexts ----------------------
-- Leer (null) = dazu nichts gesagt, der Stand auf dem Server bleibt. So schaltet ein
-- älterer Bildschirm nichts wieder ein, was anderswo widerrufen wurde (TRF-a).
-- «erledigt» aus nimmt alles mit. Einschalten ohne «erledigt» wirkt nicht: false.
create or replace function public.set_plan_shares(p_id uuid, p_done boolean, p_results boolean, p_hr boolean, p_details boolean, p_text text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_p public.plan_assignments%rowtype;
  v_done boolean;
begin
  if num_nonnulls(p_done, p_results, p_hr, p_details) = 0 then return false; end if;
  -- Prüft Konto und Zustand; bei Fremden endet es hier. Die Sperre reiht gleichzeitige Änderungen.
  select p.* into v_p from public.plan_assignments p
   where p.id = p_id and p.status = 'accepted'
     and exists (select 1 from public.athletes a where a.id = p.athlete_id and a.user_id = (select auth.uid()))
   for update;
  if not found then return false; end if;
  v_done := coalesce(p_done, v_p.share_done);
  if p_done is null and not v_done and (coalesce(p_results, false) or coalesce(p_hr, false) or coalesce(p_details, false)) then return false; end if;
  if num_nonnulls(p_done, p_results, p_hr) > 0
     and not public.set_plan_assignment_share(p_id, v_done, coalesce(p_results, v_p.share_results), coalesce(p_hr, v_p.share_hr)) then
    return false;
  end if;
  if p_details is not null then
    perform public.set_plan_assignment_details(p_id, v_done and p_details);
  end if;
  insert into public.plan_share_events (assignment_id, share_done, share_results, share_hr, share_details, details_confirmed, answered, text_version)
  select p.id, p.share_done, p.share_results, p.share_hr, p.share_details, p.share_details_confirmed_at is not null,
         array_remove(array[
           case when p_done is not null then 'done' end,
           case when p_results is not null then 'results' end,
           case when p_hr is not null then 'hr' end,
           case when p_details is not null then 'details' end
         ], null),
         left(p_text, 40)
    from public.plan_assignments p where p.id = p_id;
  return true;
end;
$$;
revoke all on function public.set_plan_shares(uuid, boolean, boolean, boolean, boolean, text) from public, anon;
grant execute on function public.set_plan_shares(uuid, boolean, boolean, boolean, boolean, text) to authenticated;

-- --- Melden und Lesen: «Sätze» nur bestätigt ---------------------------------------
create or replace function public.report_plan_completion(p_id uuid, p_key text, p_day date, p_duration integer, p_rpe integer, p_avg integer, p_max integer, p_planned date default null, p_sets jsonb default null)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_p public.plan_assignments%rowtype;
  v_sets jsonb := null;
  v_frei boolean;
begin
  select p.* into v_p from public.plan_assignments p
   where p.id = p_id and p.status = 'accepted' and p.share_done
     and exists (select 1 from public.athletes a where a.id = p.athlete_id and a.user_id = (select auth.uid()));
  if not found then return false; end if;
  v_frei := v_p.share_details and v_p.share_details_confirmed_at is not null;
  if v_frei and p_sets is not null and jsonb_typeof(p_sets) = 'array'
     and jsonb_array_length(p_sets) <= 160 and octet_length(p_sets::text) <= 40000 then
    v_sets := p_sets;
  end if;
  insert into public.plan_assignment_results as r (assignment_id, session_key, day, duration_min, rpe, avg_hr, max_hr, planned_day, sets, updated_at)
  values (
    p_id, left(p_key, 80), p_day,
    case when v_p.share_results then p_duration end,
    case when v_p.share_results then p_rpe end,
    case when v_p.share_hr then p_avg end,
    case when v_p.share_hr then p_max end,
    case when v_frei then p_planned end,
    v_sets,
    now()
  )
  on conflict (assignment_id, session_key, day) do update
    set duration_min = excluded.duration_min, rpe = excluded.rpe, avg_hr = excluded.avg_hr, max_hr = excluded.max_hr,
        -- Ohne bestätigte Freigabe bleibt Gemeldetes unberührt: weder neu noch still gelöscht.
        planned_day = case when v_frei then excluded.planned_day else r.planned_day end,
        sets = case when v_frei then excluded.sets else r.sets end,
        updated_at = now();
  return true;
end;
$$;

create or replace function public.report_plan_moves(p_id uuid, p_moves jsonb)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.plan_assignments p
     where p.id = p_id and p.status = 'accepted' and p.share_done and p.share_details and p.share_details_confirmed_at is not null
       and exists (select 1 from public.athletes a where a.id = p.athlete_id and a.user_id = (select auth.uid()))
  ) then
    return false;
  end if;
  if p_moves is null or jsonb_typeof(p_moves) <> 'array' or jsonb_array_length(p_moves) > 400 or octet_length(p_moves::text) > 60000 then
    raise exception 'Verschiebungen ungültig' using errcode = '22023';
  end if;
  delete from public.plan_assignment_moves where assignment_id = p_id;
  insert into public.plan_assignment_moves (assignment_id, session_key, from_day, to_day, time, updated_at)
  select distinct on (left(m ->> 'key', 80), (m ->> 'from')::date)
         p_id, left(m ->> 'key', 80), (m ->> 'from')::date, (m ->> 'to')::date,
         case when (m ->> 'time') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then m ->> 'time' end,
         now()
    from jsonb_array_elements(p_moves) as m
   where char_length(coalesce(m ->> 'key', '')) between 1 and 80
     and coalesce(m ->> 'from', '') ~ '^\d{4}-\d{2}-\d{2}$'
     and coalesce(m ->> 'to', '') ~ '^\d{4}-\d{2}-\d{2}$';
  return true;
end;
$$;

create or replace function public.coach_plan_progress(p_id uuid)
returns table (session_key text, day date, duration_min smallint, rpe smallint, avg_hr smallint, max_hr smallint, planned_day date, sets jsonb)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select r.session_key, r.day,
         case when p.share_results then r.duration_min end,
         case when p.share_results then r.rpe end,
         case when p.share_hr then r.avg_hr end,
         case when p.share_hr then r.max_hr end,
         case when p.share_details and p.share_details_confirmed_at is not null then r.planned_day end,
         case when p.share_details and p.share_details_confirmed_at is not null then r.sets end
  from public.plan_assignments p
  join public.plan_assignment_results r on r.assignment_id = p.id
  where p.id = p_id
    and p.coach_id = (select auth.uid())
    and p.status = 'accepted'
    and p.share_done
    and exists (select 1 from public.coach_athlete_links l where l.coach_id = p.coach_id and l.athlete_id = p.athlete_id and l.status = 'active')
  order by r.day, r.session_key;
$$;

create or replace function public.coach_plan_moves(p_id uuid)
returns table (session_key text, from_day date, to_day date, "time" text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select m.session_key, m.from_day, m.to_day, m.time
  from public.plan_assignments p
  join public.plan_assignment_moves m on m.assignment_id = p.id
  where p.id = p_id
    and p.coach_id = (select auth.uid())
    and p.status = 'accepted'
    and p.share_done
    and p.share_details
    and p.share_details_confirmed_at is not null
    and exists (select 1 from public.coach_athlete_links l where l.coach_id = p.coach_id and l.athlete_id = p.athlete_id and l.status = 'active')
  order by m.to_day, m.session_key;
$$;
