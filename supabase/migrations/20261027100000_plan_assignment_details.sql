-- =============================================================================
-- Zugewiesene Pläne: Verschiebungen und Sätze an den Trainer melden
-- (Schema 47 im Client, docs/trainingsbibliothek.md Bereich 17)
--
-- WAS DAS IST: Bisher meldete eine Zuweisung nur «erledigt» je Einheit und Tag
-- (plus Dauer/RPE und Puls nach eigener Freigabe). Neu, mit einer vierten
-- Freigabe des Athleten «Verschiebungen und Sätze an den Trainer melden»:
--   * je erledigter Einheit der geplante Tag (wenn an einem anderen Tag
--     trainiert wurde) und die erfassten Sätze (Name, Wiederholungen,
--     Gewicht, Zeit, Strecke, RPE/RIR);
--   * die verschobenen Termine des Blocks: Einheit, geplanter Tag, neuer Tag,
--     Uhrzeit (neue Tabelle plan_assignment_moves).
--
-- WER WAS SIEHT (wie die bestehenden Zuweisungsregeln):
--  * Schreiben nur der Athlet, nur über Funktionen (security definer), nur bei
--    angenommener Zuweisung mit «erledigt» UND «Verschiebungen und Sätze».
--  * Lesen: der Athlet seine eigenen Zeilen (RLS); der zuständige Trainer nur
--    über coach_plan_moves() / coach_plan_progress() bei aktiver Verknüpfung,
--    maskiert nach dem AKTUELLEN Stand der Freigaben.
--  * Keine Schreibrichtlinie auf den Tabellen.
--
-- VORGABE: Die Freigabe steht für NEUE Zuweisungen auf «an» (Entscheidung des
-- Auftraggebers, 27.10.2026; die App zeigt den Hinweis beim Annehmen und am
-- Plan). Bestehende Zuweisungen bekommen «aus»: wer früher nur «erledigt»
-- freigegeben hat, hat dieser Erweiterung nicht zugestimmt.
--
-- WIDERRUF: «aus» löscht sofort die gemeldeten Verschiebungen und nullt
-- geplanten Tag und Sätze in den Ergebnissen; künftige Meldungen verwirft der
-- Server. «erledigt» aus löscht wie bisher alles, jetzt auch die Verschiebungen.
--
-- Einspielen: nach 20261005100000_plan_assignments.sql. Nicht live angewendet.
-- =============================================================================

-- --- Freigabe ---------------------------------------------------------------
alter table public.plan_assignments add column if not exists share_details boolean not null default false;
alter table public.plan_assignments alter column share_details set default true;

-- --- Ergebnisse: geplanter Tag und Sätze --------------------------------------
alter table public.plan_assignment_results add column if not exists planned_day date;
alter table public.plan_assignment_results add column if not exists sets jsonb;
alter table public.plan_assignment_results drop constraint if exists plan_results_sets_shape;
alter table public.plan_assignment_results add constraint plan_results_sets_shape check (
  sets is null or (jsonb_typeof(sets) = 'array' and jsonb_array_length(sets) <= 160 and octet_length(sets::text) <= 40000)
);

-- --- Verschiebungen -----------------------------------------------------------
create table if not exists public.plan_assignment_moves (
  assignment_id uuid not null references public.plan_assignments (id) on delete cascade,
  session_key   text not null,
  from_day      date not null,
  to_day        date not null,
  -- Uhrzeit «HH:MM» in Ortszeit des Athleten; leer = ganztägig bzw. Standard.
  time          text,
  updated_at    timestamptz not null default now(),
  primary key (assignment_id, session_key, from_day),
  constraint plan_moves_key_len check (char_length(session_key) between 1 and 80),
  constraint plan_moves_time check (time is null or time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
);

comment on table public.plan_assignment_moves is
  'Verschobene Termine einer Zuweisung (von, nach, Uhrzeit), so weit der Athlet «Verschiebungen und Sätze» freigegeben hat. Schreiben nur über report_plan_moves().';

alter table public.plan_assignment_moves enable row level security;

drop policy if exists plan_moves_select_athlete on public.plan_assignment_moves;
create policy plan_moves_select_athlete on public.plan_assignment_moves
  for select to authenticated
  using (
    exists (
      select 1 from public.plan_assignments p
      join public.athletes a on a.id = p.athlete_id
      where p.id = plan_assignment_moves.assignment_id and a.user_id = (select auth.uid())
    )
  );

-- Schreiben nur über die Funktionen unten (security definer).
revoke all on table public.plan_assignment_moves from anon;
revoke insert, update, delete, truncate on table public.plan_assignment_moves from authenticated;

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
     set share_details = coalesce(p_on, false)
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
revoke all on function public.set_plan_assignment_details(uuid, boolean) from public, anon;
grant execute on function public.set_plan_assignment_details(uuid, boolean) to authenticated;

-- --- Athlet: Freigaben ändern (wie bisher), «erledigt» aus löscht auch die Verschiebungen
create or replace function public.set_plan_assignment_share(p_id uuid, p_done boolean, p_results boolean, p_hr boolean)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_rows integer;
  v_done boolean := coalesce(p_done, false);
  v_res boolean := coalesce(p_done, false) and coalesce(p_results, false);
  v_hr boolean := coalesce(p_done, false) and coalesce(p_hr, false);
begin
  -- Minderjährige: keine Pulsfreigabe.
  if v_hr and exists (select 1 from public.plan_assignments q where q.id = p_id and public.athlete_is_minor(q.athlete_id)) then v_hr := false; end if;
  update public.plan_assignments p
     set share_done = v_done, share_results = v_res, share_hr = v_hr
   where p.id = p_id and p.status = 'accepted'
     and exists (select 1 from public.athletes a where a.id = p.athlete_id and a.user_id = (select auth.uid()));
  get diagnostics v_rows = row_count;
  if v_rows = 0 then return false; end if;
  if not v_done then
    delete from public.plan_assignment_results where assignment_id = p_id;
    delete from public.plan_assignment_moves where assignment_id = p_id;
  else
    update public.plan_assignment_results
       set duration_min = case when v_res then duration_min end,
           rpe = case when v_res then rpe end,
           avg_hr = case when v_hr then avg_hr end,
           max_hr = case when v_hr then max_hr end
     where assignment_id = p_id;
  end if;
  return true;
end;
$$;
revoke all on function public.set_plan_assignment_share(uuid, boolean, boolean, boolean) from public, anon;
grant execute on function public.set_plan_assignment_share(uuid, boolean, boolean, boolean) to authenticated;

-- --- Trainer: zurückziehen (wie bisher, nimmt die Verschiebungen mit) ----------
create or replace function public.withdraw_plan_assignment(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_rows integer;
begin
  update public.plan_assignments
     set status = 'withdrawn', responded_at = now(), share_done = false, share_results = false, share_hr = false, share_details = false
   where id = p_id and coach_id = (select auth.uid()) and status in ('offered', 'accepted');
  get diagnostics v_rows = row_count;
  if v_rows = 0 then return false; end if;
  delete from public.plan_assignment_results where assignment_id = p_id;
  delete from public.plan_assignment_moves where assignment_id = p_id;
  return true;
end;
$$;
revoke all on function public.withdraw_plan_assignment(uuid) from public, anon;
grant execute on function public.withdraw_plan_assignment(uuid) to authenticated;

-- --- Athlet: erledigte Einheit melden, jetzt mit geplantem Tag und Sätzen -----
-- Der alte Aufruf (sieben Werte) bleibt gültig: die neuen Werte haben Vorgaben.
-- Ohne Freigabe «Verschiebungen und Sätze» bleiben geplanter Tag und Sätze leer.
drop function if exists public.report_plan_completion(uuid, text, date, integer, integer, integer, integer);
create or replace function public.report_plan_completion(p_id uuid, p_key text, p_day date, p_duration integer, p_rpe integer, p_avg integer, p_max integer, p_planned date default null, p_sets jsonb default null)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_p public.plan_assignments%rowtype;
  v_sets jsonb := null;
begin
  select p.* into v_p from public.plan_assignments p
   where p.id = p_id and p.status = 'accepted' and p.share_done
     and exists (select 1 from public.athletes a where a.id = p.athlete_id and a.user_id = (select auth.uid()));
  if not found then return false; end if;
  if v_p.share_details and p_sets is not null and jsonb_typeof(p_sets) = 'array'
     and jsonb_array_length(p_sets) <= 160 and octet_length(p_sets::text) <= 40000 then
    v_sets := p_sets;
  end if;
  insert into public.plan_assignment_results (assignment_id, session_key, day, duration_min, rpe, avg_hr, max_hr, planned_day, sets, updated_at)
  values (
    p_id, left(p_key, 80), p_day,
    case when v_p.share_results then p_duration end,
    case when v_p.share_results then p_rpe end,
    case when v_p.share_hr then p_avg end,
    case when v_p.share_hr then p_max end,
    case when v_p.share_details then p_planned end,
    v_sets,
    now()
  )
  on conflict (assignment_id, session_key, day) do update
    set duration_min = excluded.duration_min, rpe = excluded.rpe, avg_hr = excluded.avg_hr, max_hr = excluded.max_hr,
        planned_day = excluded.planned_day, sets = excluded.sets, updated_at = now();
  return true;
end;
$$;
revoke all on function public.report_plan_completion(uuid, text, date, integer, integer, integer, integer, date, jsonb) from public, anon;
grant execute on function public.report_plan_completion(uuid, text, date, integer, integer, integer, integer, date, jsonb) to authenticated;

-- --- Athlet: Verschiebungen melden (ersetzt die vorige Liste) -----------------
-- Höchstens 400 Einträge; Unbrauchbares (Datum, Uhrzeit, Kennung) wird verworfen.
create or replace function public.report_plan_moves(p_id uuid, p_moves jsonb)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.plan_assignments p
     where p.id = p_id and p.status = 'accepted' and p.share_done and p.share_details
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
revoke all on function public.report_plan_moves(uuid, jsonb) from public, anon;
grant execute on function public.report_plan_moves(uuid, jsonb) to authenticated;

-- --- Trainer: Fortschritt lesen, jetzt mit geplantem Tag und Sätzen -----------
-- Rückgabe ändert sich: alte Funktion fällt, neue mit denselben Prüfungen.
drop function if exists public.coach_plan_progress(uuid);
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
         case when p.share_details then r.planned_day end,
         case when p.share_details then r.sets end
  from public.plan_assignments p
  join public.plan_assignment_results r on r.assignment_id = p.id
  where p.id = p_id
    and p.coach_id = (select auth.uid())
    and p.status = 'accepted'
    and p.share_done
    and exists (select 1 from public.coach_athlete_links l where l.coach_id = p.coach_id and l.athlete_id = p.athlete_id and l.status = 'active')
  order by r.day, r.session_key;
$$;
revoke all on function public.coach_plan_progress(uuid) from public, anon;
grant execute on function public.coach_plan_progress(uuid) to authenticated;

-- --- Trainer: Verschiebungen lesen --------------------------------------------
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
    and exists (select 1 from public.coach_athlete_links l where l.coach_id = p.coach_id and l.athlete_id = p.athlete_id and l.status = 'active')
  order by m.to_day, m.session_key;
$$;
revoke all on function public.coach_plan_moves(uuid) from public, anon;
grant execute on function public.coach_plan_moves(uuid) to authenticated;

-- --- Aufbewahrung: wie die Ergebnisse 180 Tage ---------------------------------
create or replace function public.plan_assignments_purge()
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  delete from public.plan_assignment_results where day < current_date - 180;
  delete from public.plan_assignment_moves where greatest(from_day, to_day) < current_date - 180;
  delete from public.plan_assignments where status in ('declined', 'withdrawn') and responded_at < now() - interval '30 days';
$$;
revoke all on function public.plan_assignments_purge() from public, anon, authenticated;
