-- =============================================================================
-- Serverseitige Revisionen für den Abgleich (22.12.2026)
--
-- DAS PROBLEM: Bis heute entschied bei den Zeitreihen die Uhr des Geräts, wer
-- «jünger» ist. Eine Uhr, die vorgeht, gewann jeden Streit, und der Abgleich
-- überschrieb still, was auf dem anderen Gerät stand. Der Lesestand hing an
-- `updated_at`; der trägt den BEGINN der Transaktion — eine Zeile, die später
-- sichtbar wird, konnte vor dem Lesestand liegen und wurde nie geholt.
--
-- WIE ES JETZT GEHT: Jeder Bestand hat EINEN Zähler (`sync_revisions`). Jeder
-- Schreibvorgang an einem Dokument oder einer Zeitreihen-Zeile bekommt im
-- Trigger die nächste Nummer. Die Zählerzeile bleibt bis zum Ende der
-- Transaktion gesperrt: die Reihenfolge der Nummern ist die Reihenfolge, in
-- der die Änderungen sichtbar werden. Geräte lesen «alles über Nummer N» und
-- schreiben nur gegen die Nummer, die sie kennen.
--
-- ALTE APP-FASSUNGEN schreiben weiter wie bisher; ihre Zeilen bekommen
-- ebenfalls Nummern. Diese Migration gehört VOR die App-Auslieferung.
--
-- Mehrfach ausführbar.
-- =============================================================================

create table if not exists public.sync_revisions (
  owner_id       uuid primary key references auth.users (id) on delete cascade,
  revision       bigint not null default 0,
  -- Höchste Nummer, deren Zeile endgültig entfernt wurde (Aufbewahrungsfrist
  -- der Grabsteine). Ein Gerät, das nur bis davor gelesen hat, liest alles neu.
  purged_through bigint not null default 0
);

comment on table public.sync_revisions is
  'Ein Revisionszähler je Bestand. Geschrieben nur von den Triggern an athlete_documents und athlete_series.';

alter table public.sync_revisions enable row level security;

drop policy if exists sync_revisions_select_pool on public.sync_revisions;
create policy sync_revisions_select_pool on public.sync_revisions
  for select to authenticated using (public.can_use_pool(owner_id));

revoke all on table public.sync_revisions from anon;
revoke insert, update, delete, truncate on table public.sync_revisions from authenticated;
grant select on table public.sync_revisions to authenticated;

alter table public.athlete_documents add column if not exists revision bigint not null default 0;
alter table public.athlete_series    add column if not exists revision bigint not null default 0;
-- Mit welcher Bestandsfassung der Eintrag geschrieben wurde. 0 = von einer
-- App vor dieser Migration. Eine ältere App rührt neuere Einträge nicht an.
alter table public.athlete_series    add column if not exists schema_version integer not null default 0;

-- --- Bestehende Zeilen nummerieren, ohne `updated_at` zu berühren ---------------

alter table public.athlete_documents disable trigger user;
alter table public.athlete_series    disable trigger user;

with numbered as (
  select owner_id, athlete_id,
         row_number() over (partition by owner_id order by updated_at, athlete_id)
           + coalesce((select s.revision from public.sync_revisions s where s.owner_id = d.owner_id), 0) as n
  from public.athlete_documents d
  where revision = 0
)
update public.athlete_documents d set revision = numbered.n
from numbered
where d.owner_id = numbered.owner_id and d.athlete_id = numbered.athlete_id;

with top as (
  select owner_id, max(revision) as m from public.athlete_documents group by owner_id
), numbered as (
  select r.owner_id, r.athlete_id, r.kind, r.entry_id,
         row_number() over (partition by r.owner_id order by r.updated_at, r.athlete_id, r.kind, r.entry_id)
           + greatest(
               coalesce((select t.m from top t where t.owner_id = r.owner_id), 0),
               coalesce((select s.revision from public.sync_revisions s where s.owner_id = r.owner_id), 0)
             ) as n
  from public.athlete_series r
  where r.revision = 0
)
update public.athlete_series r set revision = numbered.n
from numbered
where r.owner_id = numbered.owner_id and r.athlete_id = numbered.athlete_id
  and r.kind = numbered.kind and r.entry_id = numbered.entry_id;

insert into public.sync_revisions (owner_id, revision)
select owner_id, max(revision) from (
  select owner_id, revision from public.athlete_documents
  union all
  select owner_id, revision from public.athlete_series
) a
group by owner_id
on conflict (owner_id) do update set revision = greatest(public.sync_revisions.revision, excluded.revision);

alter table public.athlete_documents enable trigger user;
alter table public.athlete_series    enable trigger user;

create index if not exists athlete_series_owner_revision_idx on public.athlete_series (owner_id, revision);

-- --- Nummer vergeben --------------------------------------------------------------
--
-- Der Name beginnt mit `…_revision`: Trigger laufen alphabetisch, dieser also
-- VOR `…_tombstone`. Ein mitgeschickter Wert zählt nicht.

create or replace function public.assign_sync_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.sync_revisions as s (owner_id, revision)
  values (new.owner_id, 1)
  on conflict (owner_id) do update set revision = s.revision + 1
  returning s.revision into new.revision;
  return new;
end;
$$;

revoke execute on function public.assign_sync_revision() from public, anon, authenticated;

drop trigger if exists athlete_documents_revision on public.athlete_documents;
create trigger athlete_documents_revision before insert or update on public.athlete_documents
  for each row execute function public.assign_sync_revision();

drop trigger if exists athlete_series_revision on public.athlete_series;
create trigger athlete_series_revision before insert or update on public.athlete_series
  for each row execute function public.assign_sync_revision();

-- --- Endgültig Entferntes merken ---------------------------------------------------

create or replace function public.note_sync_purge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.sync_revisions s
     set purged_through = greatest(s.purged_through, old.revision)
   where s.owner_id = old.owner_id;
  return null;
end;
$$;

revoke execute on function public.note_sync_purge() from public, anon, authenticated;

drop trigger if exists athlete_documents_purged on public.athlete_documents;
create trigger athlete_documents_purged after delete on public.athlete_documents
  for each row execute function public.note_sync_purge();

drop trigger if exists athlete_series_purged on public.athlete_series;
create trigger athlete_series_purged after delete on public.athlete_series
  for each row execute function public.note_sync_purge();

-- --- Zeitreihen schreiben: je Zeile Vergleich-und-Setze ----------------------------
--
-- Die Sperre zuerst, dann die Zeilen: zwei Geräte, die dieselben Zeilen in
-- verschiedener Reihenfolge schreiben, warten aufeinander statt sich zu
-- verklemmen. Sperren darf nur, wer im Bestand arbeiten darf.

create or replace function public.lock_sync_revision(p_owner uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.can_use_pool(p_owner) is not true then
    raise exception 'kein Zugriff auf diesen Bestand' using errcode = '42501';
  end if;
  insert into public.sync_revisions (owner_id) values (p_owner) on conflict (owner_id) do nothing;
  perform 1 from public.sync_revisions s where s.owner_id = p_owner for update;
end;
$$;

revoke execute on function public.lock_sync_revision(uuid) from public, anon;
grant execute on function public.lock_sync_revision(uuid) to authenticated;

-- Eingang je Zeile: athlete_id, kind, entry_id, day, payload, deleted,
--   expected (Nummer, die das Gerät kennt; null = kennt keine), device_id,
--   schema_version.
-- Ausgang je Zeile, in derselben Reihenfolge: status und revision.
--   ok        geschrieben
--   same      steht schon genau so da (Wiederholung nach verlorener Antwort)
--   conflict  dort steht etwas, das dieses Gerät nicht kennt; nicht geschrieben
--   gone      die Zeile oder der ganze Athlet ist dort gelöscht; nicht geschrieben
create or replace function public.push_series(p_owner uuid, p_rows jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row jsonb;
  v_cur public.athlete_series%rowtype;
  v_found boolean;
  v_deleted boolean;
  v_expected bigint;
  v_payload jsonb;
  v_revision bigint;
  v_status text;
  v_out jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) > 500 then
    raise exception 'höchstens 500 Zeilen je Aufruf' using errcode = '22023';
  end if;
  perform public.lock_sync_revision(p_owner);

  for v_row in select value from jsonb_array_elements(p_rows) loop
    v_deleted := coalesce((v_row ->> 'deleted')::boolean, false);
    v_expected := (v_row ->> 'expected')::bigint;
    v_payload := case when v_deleted then '{}'::jsonb else v_row -> 'payload' end;
    v_revision := null;

    select * into v_cur from public.athlete_series s
     where s.owner_id = p_owner and s.athlete_id = v_row ->> 'athlete_id'
       and s.kind = v_row ->> 'kind' and s.entry_id = v_row ->> 'entry_id'
     for update;
    v_found := found;

    if v_found and v_deleted and v_cur.deleted_at is not null then
      v_status := 'same';
      v_revision := v_cur.revision;
    elsif v_found and not v_deleted and v_cur.deleted_at is null and v_cur.payload = v_payload then
      v_status := 'same';
      v_revision := v_cur.revision;
    elsif not v_deleted and exists (
      select 1 from public.athlete_documents d
       where d.owner_id = p_owner and d.athlete_id = v_row ->> 'athlete_id' and d.deleted_at is not null
    ) then
      v_status := 'gone';
    elsif not v_found then
      if v_deleted then
        v_status := 'same';
      elsif v_expected is not null then
        v_status := 'gone';
      else
        insert into public.athlete_series (owner_id, athlete_id, kind, entry_id, day, payload, device_id, schema_version)
        values (p_owner, v_row ->> 'athlete_id', v_row ->> 'kind', v_row ->> 'entry_id', (v_row ->> 'day')::date,
                v_payload, coalesce(v_row ->> 'device_id', ''), coalesce((v_row ->> 'schema_version')::integer, 0))
        returning revision into v_revision;
        v_status := 'ok';
      end if;
    elsif v_expected is distinct from v_cur.revision then
      v_status := 'conflict';
      v_revision := v_cur.revision;
    else
      update public.athlete_series s
         set day = case when v_deleted then s.day else (v_row ->> 'day')::date end,
             payload = v_payload,
             device_id = coalesce(v_row ->> 'device_id', ''),
             schema_version = coalesce((v_row ->> 'schema_version')::integer, 0),
             deleted_at = case when v_deleted then now() else null end
       where s.owner_id = p_owner and s.athlete_id = v_cur.athlete_id
         and s.kind = v_cur.kind and s.entry_id = v_cur.entry_id
      returning revision into v_revision;
      v_status := 'ok';
    end if;

    v_out := v_out || jsonb_build_object('status', v_status, 'revision', v_revision);
  end loop;
  return v_out;
end;
$$;

revoke execute on function public.push_series(uuid, jsonb) from public, anon;
grant execute on function public.push_series(uuid, jsonb) to authenticated;
