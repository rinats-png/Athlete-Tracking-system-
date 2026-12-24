-- =============================================================================
-- Eine Person bleibt, wo sie ist, und endgültig löscht nur der Inhaber
-- (Betreiberentscheidungen 2 und 6 vom 24.12.2026, 13:00)
--
-- NICHT EINGESPIELT. EIGENSTÄNDIG: läuft auf dem Datenstand der ausgelieferten App (bis 20261005110000) und auf jedem späteren.
-- Zweimal ausführbar. Eine neue Tabelle mit RLS, eine neue Spalte, keine bestehende Zeilenregel geändert.
--
-- WARUM: Die Zeilenregeln seit 20260925110000 prüfen nur, ob jemand im alten UND im neuen Bestand arbeiten darf. Ein Trainer im Team
-- darf beides: Mit einem Aufruf zog er Person und Trainingszeilen in sein eigenes Konto, benannte die Kennung um oder leerte das Dokument.
--
--   1  UMHÄNGEN: `owner_id` und die Kennungen (`athlete_id`, bei Reihen auch `kind` und `entry_id`) ändert kein angemeldeter Nutzer, auch
--      nicht der Inhaber. Die Apps tun es nie; ihr Einfügen mit Ersetzen setzt dieselben Werte. Umziehen geht nur über `accept_person`.
--   2  AUSLEEREN durch einen Trainer wird abgewiesen, wenn es keine App so schreibt: Die Kennung im Dokument fehlt oder ist eine andere, das
--      Feld für den Namen fehlt ganz, oder es bleiben nur Kennung, Name und Anlagedatum. Ein leerer NAME ist erlaubt: Das Namensfeld speichert jeden Tastendruck, und die
--      ausgelieferte App bricht beim ersten Fehler den ganzen Abgleich ab.
--   3  LÖSCHZEITPUNKT: `deleted_at` einer Trainingszeile setzt der Server. Ein mitgeschickter Zeitpunkt zählt nur als «gelöscht»,
--      ein zweites Löschen verschiebt nichts. Sonst fiele Rückdatiertes beim nächsten Räumen ganz weg.
--   4  WAS EIN TRAINER LÖSCHT, holt der INHABER zurück, 90 Tage lang, dieselbe Frist wie bisher für Vermerke:
--      · eine ganze Trainingszeile: Der Inhalt bleibt in ihrem Vermerk (`for_owner`), wie schon heute auf `main`.
--      · Teile eines Dokuments oder einer lebenden Zeile, auch mit einem Platzhalter geleert: nur das Verlorene, in `athlete_kept`.
--        Lesen und löschen kann dort nur der Inhaber.
--      `restore_trainer_deleted` stellt wieder her und überschreibt nichts, was inzwischen dort steht. `finalize_trainer_deleted` löscht sofort.
--
-- INHALTSLEER SOFORT bleibt, was der Inhaber löscht: Mit der Zeile, dem Eintrag im Dokument, der Person und dem Konto fällt auch, was dazu hier
-- liegt. Den Widerruf gesundheitsnaher Angaben und Vermerke des Inhabers ohne Inhalt ergänzt 20261224150000.
--
-- GRENZE: Ein Wert, den ein Trainer durch einen ANDEREN ersetzt, ist geändert, nicht gelöscht; der alte bleibt nicht stehen.
-- =============================================================================

alter table public.athlete_series add column if not exists for_owner boolean not null default false;
comment on column public.athlete_series.for_owner is
  'Von einem Trainer gelöscht: Der Vermerk trägt den Inhalt noch, bis der Inhaber entscheidet oder die Frist endet. Setzt nur der Auslöser.';

create table if not exists public.athlete_kept (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users (id) on delete cascade,
  athlete_id text not null,
  kind       text not null default '',  -- '' = Dokument, sonst wie in athlete_series
  entry_id   text not null default '',
  lost       jsonb not null,
  kept_at    timestamptz not null default clock_timestamp()
);
comment on table public.athlete_kept is
  'Teile, die ein Trainer aus Dokument oder Zeile entfernt hat, 90 Tage für den Inhaber. Geschrieben nur von Auslösern.';
create unique index if not exists athlete_kept_once on public.athlete_kept (owner_id, athlete_id, kind, entry_id, md5(lost::text));
create index if not exists athlete_kept_at_idx on public.athlete_kept (kept_at);
alter table public.athlete_kept enable row level security;
revoke all on table public.athlete_kept from public, anon, authenticated;
grant select, delete on table public.athlete_kept to authenticated;
drop policy if exists kept_select_owner on public.athlete_kept;
create policy kept_select_owner on public.athlete_kept
  for select to authenticated using ((select auth.uid()) = owner_id and kept_at > now() - interval '90 days');
drop policy if exists kept_delete_owner on public.athlete_kept;
create policy kept_delete_owner on public.athlete_kept
  for delete to authenticated using ((select auth.uid()) = owner_id);

-- Was fehlt, was kommt zurück -------------------------------------------------------------------------------------------------
create or replace function public.is_blank(p jsonb)
returns boolean language sql immutable set search_path = ''
as $$ select p is null or p in ('null'::jsonb, '[]'::jsonb, '{}'::jsonb) or (jsonb_typeof(p) = 'string' and btrim(p #>> '{}') = '') $$;

-- Eine Liste, deren Einträge alle eine Kennung haben.
create or replace function public.has_ids(p jsonb)
returns boolean language sql immutable set search_path = ''
as $$ select jsonb_typeof(p) = 'array' and not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) e where e ->> 'id' is null) $$;

create or replace function public.filled(p jsonb)
returns integer language sql immutable set search_path = ''
as $$ select count(*)::integer from jsonb_array_elements(p) e where not public.is_blank(e) $$;

-- Was stand in p_old und fehlt in p_new? In derselben Form, sonst null. Ein anderer Wert ist kein Verlust.
create or replace function public.lost_parts(p_old jsonb, p_new jsonb)
returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare v_out jsonb; v_key text; v_part jsonb; v_e jsonb; v_by_id jsonb;
begin
  if p_old = p_new or public.is_blank(p_old) then return null; end if;
  if public.is_blank(p_new) then return p_old; end if;
  if jsonb_typeof(p_old) = 'object' then
    if jsonb_typeof(p_new) <> 'object' then return p_old; end if;
    v_out := '{}'::jsonb;
    for v_key in select jsonb_object_keys(p_old) loop
      v_part := public.lost_parts(p_old -> v_key, p_new -> v_key);
      if v_part is not null then v_out := v_out || jsonb_build_object(v_key, v_part); end if;
    end loop;
    return nullif(v_out, '{}'::jsonb);
  elsif jsonb_typeof(p_old) = 'array' then
    if jsonb_typeof(p_new) <> 'array' then return p_old; end if;
    if not public.has_ids(p_old) then
      return case when public.filled(p_new) < public.filled(p_old) then p_old end;
    end if;
    select coalesce(jsonb_object_agg(e ->> 'id', e), '{}'::jsonb) into v_by_id from jsonb_array_elements(p_new) e where e ->> 'id' is not null;
    v_out := '[]'::jsonb;
    for v_e in select value from jsonb_array_elements(p_old) loop
      if not v_by_id ? (v_e ->> 'id') then
        v_out := v_out || jsonb_build_array(v_e);
      else
        v_part := public.lost_parts(v_e, v_by_id -> (v_e ->> 'id'));
        if v_part is not null then v_out := v_out || jsonb_build_array(v_part || jsonb_build_object('id', v_e -> 'id')); end if;
      end if;
    end loop;
    return nullif(v_out, '[]'::jsonb);
  end if;
  return null;
end;
$$;

-- Verlorenes zurücklegen. Was inzwischen dort steht, bleibt.
create or replace function public.put_back(p_now jsonb, p_lost jsonb)
returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare v_out jsonb := p_now; v_key text; v_e jsonb; v_at integer;
begin
  if p_lost is null then return p_now; end if;
  if public.is_blank(p_now) then return p_lost; end if;
  if jsonb_typeof(p_lost) in ('object', 'array') and jsonb_typeof(p_now) <> jsonb_typeof(p_lost) then return p_lost; end if;
  if jsonb_typeof(p_lost) = 'object' then
    for v_key in select jsonb_object_keys(p_lost) loop
      v_out := v_out || jsonb_build_object(v_key, public.put_back(p_now -> v_key, p_lost -> v_key));
    end loop;
  elsif jsonb_typeof(p_lost) = 'array' then
    if not public.has_ids(p_lost) then
      return case when public.filled(p_now) < public.filled(p_lost) then p_lost else p_now end;
    end if;
    for v_e in select value from jsonb_array_elements(p_lost) loop
      select (o.i - 1)::integer into v_at from jsonb_array_elements(v_out) with ordinality o(v, i) where o.v ->> 'id' = v_e ->> 'id' limit 1;
      if found then v_out := jsonb_set(v_out, array[v_at::text], public.put_back(v_out -> v_at, v_e));
      else v_out := v_out || jsonb_build_array(v_e); end if;
    end loop;
  end if;
  return v_out;
end;
$$;

-- Der INHABER hat p_old zu p_new gemacht: Was er dabei löscht, fällt auch aus dem Aufgehobenen.
create or replace function public.without_deleted(p_kept jsonb, p_old jsonb, p_new jsonb)
returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare v_out jsonb := p_kept; v_key text; v_e jsonb; v_o jsonb; v_n jsonb;
begin
  if jsonb_typeof(p_kept) = 'object' then
    for v_key in select jsonb_object_keys(p_kept) loop
      if not public.is_blank(p_old -> v_key) then
        if public.is_blank(p_new -> v_key) then v_out := v_out - v_key;
        else
          v_e := public.without_deleted(p_kept -> v_key, p_old -> v_key, p_new -> v_key);
          v_out := case when public.is_blank(v_e) then v_out - v_key else jsonb_set(v_out, array[v_key], v_e) end;
        end if;
      end if;
    end loop;
  elsif public.has_ids(p_kept) and jsonb_typeof(p_old) = 'array' and jsonb_typeof(p_new) = 'array' then
    v_out := '[]'::jsonb;
    for v_e in select value from jsonb_array_elements(p_kept) loop
      select e into v_o from jsonb_array_elements(p_old) e where e ->> 'id' = v_e ->> 'id' limit 1;
      if found then
        select e into v_n from jsonb_array_elements(p_new) e where e ->> 'id' = v_e ->> 'id' limit 1;
        if not found then continue; end if;
        v_e := public.without_deleted(v_e, v_o, v_n);
        if v_e - 'id' = '{}'::jsonb then continue; end if;
      end if;
      v_out := v_out || jsonb_build_array(v_e);
    end loop;
  end if;
  return v_out;
end;
$$;
revoke execute on function public.is_blank(jsonb), public.has_ids(jsonb), public.filled(jsonb), public.lost_parts(jsonb, jsonb), public.put_back(jsonb, jsonb),
  public.without_deleted(jsonb, jsonb, jsonb) from public, anon, authenticated;

-- 1, 2 --------------------------------------------------------------------------------------------------------------------------
create or replace function public.person_stays()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if auth.uid() is null then return new; end if;  -- Wartung und die geprüften Funktionen
  if new.owner_id is distinct from old.owner_id or new.athlete_id is distinct from old.athlete_id then
    raise sqlstate 'PT403' using message = 'Eine Person lässt sich so nicht umhängen', hint = 'person_stays';
  end if;
  if tg_table_name = 'athlete_series' then
    if new.kind is distinct from old.kind or new.entry_id is distinct from old.entry_id then
      raise sqlstate 'PT403' using message = 'Ein Eintrag lässt sich so nicht umhängen', hint = 'person_stays';
    end if;
  elsif auth.uid() <> old.owner_id and new.document is distinct from old.document
     and (  (old.document ->> 'id' is not null and new.document -> 'id' is distinct from old.document -> 'id')
         or (old.document ? 'name' and not new.document ? 'name')
         or (old.document - '{id,name,createdAt}'::text[] <> '{}'::jsonb and new.document - '{id,name,createdAt}'::text[] = '{}'::jsonb)
         or (old.document <> '{}'::jsonb and new.document = '{}'::jsonb)) then
    raise sqlstate 'PT403' using message = 'Endgültig löschen kann nur der Inhaber des Teams', hint = 'owner_only';
  end if;
  return new;
end;
$$;
revoke execute on function public.person_stays() from public, anon, authenticated;

-- «a_»: vor dem Zähler und vor allem, was ein Schreiben still überspringt.
drop trigger if exists a_person_stays on public.athlete_documents;
create trigger a_person_stays before update on public.athlete_documents for each row execute function public.person_stays();
drop trigger if exists a_person_stays on public.athlete_series;
create trigger a_person_stays before update on public.athlete_series for each row execute function public.person_stays();

-- 3, 4: ganze Zeilen --------------------------------------------------------------------------------------------------------------
create or replace function public.series_tombstone()
returns trigger
language plpgsql set search_path = ''
as $$
declare v_kept boolean := false;
begin
  if auth.uid() is null then
    new.for_owner := new.for_owner and new.deleted_at is not null and new.payload <> '{}'::jsonb;
    return new;
  end if;
  if new.deleted_at is null or tg_op = 'INSERT' then
    if new.deleted_at is not null then new.deleted_at := now(); end if;
    new.for_owner := false;
    return new;
  end if;
  if old.deleted_at is null then
    new.deleted_at := now();
    v_kept := auth.uid() <> old.owner_id;
  else
    new.deleted_at := old.deleted_at;
    v_kept := old.for_owner;
  end if;
  -- `push_series` schickt beim Löschen einen leeren Inhalt mit. Vom Inhaber heisst er: endgültig.
  if auth.uid() <> old.owner_id or new.payload <> '{}'::jsonb then
    new.payload := old.payload;
    new.day := old.day;
  end if;
  new.for_owner := v_kept and new.payload <> '{}'::jsonb;
  return new;
end;
$$;
revoke execute on function public.series_tombstone() from public, anon, authenticated;
-- Der Name zählt: NACH `athlete_series_tagesregel` (die einen gelöschten Tag wieder leben lassen kann), VOR `z_after_person`.
drop trigger if exists athlete_series_tombstone on public.athlete_series;
create trigger athlete_series_tombstone before insert or update on public.athlete_series for each row execute function public.series_tombstone();

-- 4: Teile ------------------------------------------------------------------------------------------------------------------------
-- NACH dem Schreiben: verglichen wird, was wirklich gespeichert ist. Erhöhte Rechte, weil niemand selbst in `athlete_kept` schreibt.
create or replace function public.keep_for_owner()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_series boolean := tg_table_name = 'athlete_series';
  v_kind text := ''; v_entry text := ''; v_old jsonb; v_new jsonb; v_lost jsonb; v_gone boolean := false; k record;
begin
  if v_series then
    v_kind := old.kind; v_entry := old.entry_id;
    v_old := old.payload - '{felder,alt}'::text[]; v_new := new.payload - '{felder,alt}'::text[];  -- Buchführung von `series_day_lists`
    v_gone := new.deleted_at is not null and not new.for_owner;
  else
    v_old := old.document; v_new := new.document;
    v_gone := v_new = '{}'::jsonb;
  end if;
  if v_gone then
    delete from public.athlete_kept a where a.owner_id = old.owner_id and a.athlete_id = old.athlete_id
       and (not v_series or (a.kind = v_kind and a.entry_id = v_entry));
    return null;
  end if;
  if auth.uid() is null then return null; end if;

  if auth.uid() = old.owner_id then
    for k in select a.id, a.lost from public.athlete_kept a where a.owner_id = old.owner_id and a.athlete_id = old.athlete_id
               and a.kind = v_kind and a.entry_id = v_entry order by a.id for update loop
      v_lost := public.without_deleted(k.lost, v_old, v_new);
      continue when v_lost = k.lost;
      delete from public.athlete_kept a where a.id = k.id;
      if v_lost <> '{}'::jsonb then
        insert into public.athlete_kept (owner_id, athlete_id, kind, entry_id, lost, kept_at)
        select old.owner_id, old.athlete_id, v_kind, v_entry, v_lost, k.kept_at on conflict do nothing;
      end if;
    end loop;
    return null;
  end if;

  if v_series then
    -- Was der Inhaber gelöscht hatte, wird durch ein altes Gerät eines Trainers nicht wieder zu Aufgehobenem.
    if new.deleted_at is not null or (old.deleted_at is not null and not old.for_owner) then return null; end if;
  end if;
  v_lost := public.lost_parts(v_old, v_new);
  if v_lost is not null then
    insert into public.athlete_kept as a (owner_id, athlete_id, kind, entry_id, lost) values (old.owner_id, old.athlete_id, v_kind, v_entry, v_lost)
    on conflict (owner_id, athlete_id, kind, entry_id, md5(lost::text)) do update set kept_at = excluded.kept_at;
  end if;
  return null;
end;
$$;
revoke execute on function public.keep_for_owner() from public, anon, authenticated;
drop trigger if exists z_keep_for_owner on public.athlete_documents;
create trigger z_keep_for_owner after update on public.athlete_documents
  for each row when (old.document is distinct from new.document) execute function public.keep_for_owner();
drop trigger if exists z_keep_for_owner on public.athlete_series;
create trigger z_keep_for_owner after update on public.athlete_series
  for each row when (old.payload is distinct from new.payload or old.deleted_at is distinct from new.deleted_at) execute function public.keep_for_owner();

create or replace function public.drop_kept()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_table_name = 'athlete_series' then
    delete from public.athlete_kept a where a.owner_id = old.owner_id and a.athlete_id = old.athlete_id and a.kind = old.kind and a.entry_id = old.entry_id;
  else
    delete from public.athlete_kept a where a.owner_id = old.owner_id and a.athlete_id = old.athlete_id;
  end if;
  return null;
end;
$$;
revoke execute on function public.drop_kept() from public, anon, authenticated;
drop trigger if exists z_drop_kept on public.athlete_documents;
create trigger z_drop_kept after delete on public.athlete_documents for each row execute function public.drop_kept();
drop trigger if exists z_drop_kept on public.athlete_series;
create trigger z_drop_kept after delete on public.athlete_series for each row execute function public.drop_kept();

-- Der Inhaber entscheidet ------------------------------------------------------------------------------------------------------
-- p_rows: [{ kind, entry_id }] ganzer Zeilen, p_parts: `athlete_kept.id`. Beide null = alles zu dieser Person. Immer der EIGENE Bestand:
-- Für einen Trainer gibt es hier nichts. Sperrfolge: Zähler · Dokument · Zeilen · Aufgehobenes.
create or replace function public.restore_trainer_deleted(p_athlete_id text, p_rows jsonb default null, p_parts uuid[] default null)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid(); v_all boolean := p_rows is null and p_parts is null; v_doc jsonb; v_live jsonb; r record; v_rows integer := 0; v_parts integer := 0;
  v_since constant timestamptz := now() - interval '90 days';
begin
  if v_uid is null then raise exception 'nicht angemeldet' using errcode = '42501'; end if;
  if to_regprocedure('public.lock_sync_revision(uuid)') is not null then perform public.lock_sync_revision(v_uid); end if;
  select d.document into v_doc from public.athlete_documents d where d.owner_id = v_uid and d.athlete_id = p_athlete_id for update;
  if not found or v_doc = '{}'::jsonb then return jsonb_build_object('status', 'gone'); end if;

  for r in select s.kind, s.entry_id from public.athlete_series s
            where s.owner_id = v_uid and s.athlete_id = p_athlete_id and s.for_owner and s.deleted_at > v_since
              and (v_all or exists (select 1 from jsonb_array_elements(p_rows) e where e ->> 'kind' = s.kind and e ->> 'entry_id' = s.entry_id))
            order by s.kind, s.entry_id for update loop
    -- Ohne Gerät: Jedes, auch das des Inhabers, holt die Zeile beim nächsten Abgleich.
    update public.athlete_series s set deleted_at = null, device_id = '' where s.owner_id = v_uid and s.athlete_id = p_athlete_id and s.kind = r.kind and s.entry_id = r.entry_id;
    v_rows := v_rows + 1;
  end loop;

  -- Das Jüngste zuerst: Bei demselben Feld gilt, was zuletzt dort stand.
  for r in select a.* from public.athlete_kept a where a.owner_id = v_uid and a.athlete_id = p_athlete_id and a.kept_at > v_since
              and (v_all or a.id = any (p_parts)) order by a.kept_at desc, a.id for update loop
    if r.kind = '' then
      v_live := public.put_back(v_doc, r.lost);
      if v_live <> v_doc then
        update public.athlete_documents d set document = v_live, device_id = '' where d.owner_id = v_uid and d.athlete_id = p_athlete_id;
        v_doc := v_live;
      end if;
    else
      select s.payload into v_live from public.athlete_series s where s.owner_id = v_uid and s.athlete_id = p_athlete_id and s.kind = r.kind
         and s.entry_id = r.entry_id and s.deleted_at is null for update;
      continue when not found;  -- die Zeile selbst ist noch gelöscht
      -- Ohne die Buchführung der Tagesregel: Sie nimmt die Werte dann als neue Angabe auf.
      if public.put_back(v_live, r.lost) <> v_live then
        update public.athlete_series s set payload = public.put_back(v_live, r.lost) - '{felder,alt}'::text[], device_id = ''
         where s.owner_id = v_uid and s.athlete_id = p_athlete_id and s.kind = r.kind and s.entry_id = r.entry_id;
      end if;
    end if;
    delete from public.athlete_kept a where a.id = r.id;
    v_parts := v_parts + 1;
  end loop;
  return jsonb_build_object('status', 'ok', 'rows', v_rows, 'parts', v_parts);
end;
$$;

create or replace function public.finalize_trainer_deleted(p_athlete_id text, p_rows jsonb default null, p_parts uuid[] default null)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_all boolean := p_rows is null and p_parts is null; v_rows integer; v_parts integer;
begin
  if v_uid is null then raise exception 'nicht angemeldet' using errcode = '42501'; end if;
  if to_regprocedure('public.lock_sync_revision(uuid)') is not null then perform public.lock_sync_revision(v_uid); end if;
  update public.athlete_series s set payload = '{}'::jsonb where s.owner_id = v_uid and s.athlete_id = p_athlete_id and s.for_owner
     and (v_all or exists (select 1 from jsonb_array_elements(p_rows) e where e ->> 'kind' = s.kind and e ->> 'entry_id' = s.entry_id));
  get diagnostics v_rows = row_count;
  delete from public.athlete_kept a where a.owner_id = v_uid and a.athlete_id = p_athlete_id and (v_all or a.id = any (p_parts));
  get diagnostics v_parts = row_count;
  return jsonb_build_object('status', 'ok', 'rows', v_rows, 'parts', v_parts);
end;
$$;
revoke execute on function public.restore_trainer_deleted(text, jsonb, uuid[]), public.finalize_trainer_deleted(text, jsonb, uuid[]) from public, anon;
grant execute on function public.restore_trainer_deleted(text, jsonb, uuid[]), public.finalize_trainer_deleted(text, jsonb, uuid[]) to authenticated;

-- FRIST: 90 Tage wie die Vermerke. Eigener Lauf, weil `purge_expired` auf jedem Datenstand anders aussieht; ganze Zeilen räumt es selbst.
-- Was gerade jemand zurückholt, wartet bis morgen.
create or replace function public.purge_kept()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare v_n integer;
begin
  delete from public.athlete_kept a where a.id in (select b.id from public.athlete_kept b where b.kept_at < now() - interval '90 days' for update skip locked);
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke execute on function public.purge_kept() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'purge-kept-daily';
select cron.schedule('purge-kept-daily', '41 3 * * *', $$select public.purge_kept()$$);

-- RÜCKBAU. Was nur in `athlete_kept` steht, geht verloren; Inhalt in Vermerken bleibt bis zu ihrer Frist, wie vorher auf `main`.
--   select cron.unschedule(jobid) from cron.job where jobname = 'purge-kept-daily';
--   drop trigger a_person_stays on public.athlete_documents;  drop trigger a_person_stays on public.athlete_series;
--   drop trigger athlete_series_tombstone on public.athlete_series;
--   drop trigger z_keep_for_owner on public.athlete_documents;  drop trigger z_keep_for_owner on public.athlete_series;
--   drop trigger z_drop_kept on public.athlete_documents;  drop trigger z_drop_kept on public.athlete_series;
--   drop function public.restore_trainer_deleted(text, jsonb, uuid[]), public.finalize_trainer_deleted(text, jsonb, uuid[]), public.purge_kept(), public.drop_kept(), public.keep_for_owner(),
--     public.series_tombstone(), public.person_stays(), public.without_deleted(jsonb, jsonb, jsonb), public.put_back(jsonb, jsonb), public.lost_parts(jsonb, jsonb),
--     public.filled(jsonb), public.has_ids(jsonb), public.is_blank(jsonb);
--   drop table public.athlete_kept;  alter table public.athlete_series drop column for_owner;
