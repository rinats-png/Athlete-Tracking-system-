-- =============================================================================
-- Gelöschte Person bleibt für die alte App gelöscht, auch nach dem Räumen der Grabsteine
--
-- ENTWURF. Nicht eingespielt. BRAUCHT EINE BETREIBERENTSCHEIDUNG: Der Server behält damit je gelöschter Person
-- zwei Kennungen und einen Zeitpunkt über die 90 Tage hinaus, bis zur Löschung des Kontos. Kein Inhalt.
-- Ohne diese Datei gelten die übrigen Entwürfe unverändert.
--
-- WARUM: `purge_expired` entfernt Dokument-Grabsteine nach 90 Tagen. Danach legt eine alte App die Person samt
-- Training und Gesundheitszeilen neu an.
--
--   C1  Wird ein Dokument-Grabstein entfernt, bleibt ein Merker.
--   C2  Mit Merker entfällt das Anlegen eines Dokuments aus Schema 42 oder älter. Eine neuere App darf die Person
--       zurückholen (etwa aus einer Sicherung); der Merker fällt dann.
--   C3  Solange es kein lebendes Dokument gibt, entfallen auch Zeilen zu dieser Person.
--
-- Überspringen, nicht abweisen. Neue Tabelle mit RLS und ohne jede Regel: nur die Auslöser lesen und schreiben.
-- Zweimal ausführbar.
-- =============================================================================

create table if not exists public.deleted_persons (
  owner_id   uuid not null references auth.users (id) on delete cascade,
  athlete_id text not null,
  deleted_at timestamptz not null,
  primary key (owner_id, athlete_id)
);
comment on table public.deleted_persons is
  'Merker geräumter Grabsteine, damit alte Apps Gelöschtes nicht neu anlegen. Nur Auslöser, kein Zugriff für Nutzer.';
alter table public.deleted_persons enable row level security;
revoke all on table public.deleted_persons from anon, authenticated;

-- C1 --------------------------------------------------------------------------
create or replace function public.note_deleted_person()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- Beim Löschen des Kontos ist der Nutzer schon weg: dann entsteht kein Merker.
  insert into public.deleted_persons (owner_id, athlete_id, deleted_at)
  select old.owner_id, old.athlete_id, old.deleted_at
   where exists (select 1 from auth.users u where u.id = old.owner_id)
  on conflict (owner_id, athlete_id) do update set deleted_at = excluded.deleted_at;
  return null;
end;
$$;
revoke execute on function public.note_deleted_person() from public, anon, authenticated;
drop trigger if exists athlete_documents_marker on public.athlete_documents;
create trigger athlete_documents_marker after delete on public.athlete_documents
  for each row when (old.deleted_at is not null) execute function public.note_deleted_person();

-- C2 --------------------------------------------------------------------------
create or replace function public.stale_person_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null
     or not exists (select 1 from public.deleted_persons p where p.owner_id = new.owner_id and p.athlete_id = new.athlete_id) then
    return new;
  end if;
  if new.schema_version <= 42 then return null; end if;
  delete from public.deleted_persons p where p.owner_id = new.owner_id and p.athlete_id = new.athlete_id;
  return new;
end;
$$;
revoke execute on function public.stale_person_insert() from public, anon, authenticated;
drop trigger if exists a_stale_person on public.athlete_documents;
create trigger a_stale_person before insert on public.athlete_documents
  for each row execute function public.stale_person_insert();

-- C3 --------------------------------------------------------------------------
create or replace function public.stale_person_row()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null
     and exists (select 1 from public.deleted_persons p where p.owner_id = new.owner_id and p.athlete_id = new.athlete_id)
     and not exists (select 1 from public.athlete_documents d
                      where d.owner_id = new.owner_id and d.athlete_id = new.athlete_id and d.deleted_at is null) then
    return null;
  end if;
  return new;
end;
$$;
revoke execute on function public.stale_person_row() from public, anon, authenticated;
do $$
declare t text;
begin
  foreach t in array array['athlete_series', 'health_entries', 'health_shares'] loop
    execute format('drop trigger if exists a_stale_person on public.%I', t);
    execute format('create trigger a_stale_person before insert on public.%I for each row execute function public.stale_person_row()', t);
  end loop;
end;
$$;

-- RÜCKBAU:
--   drop trigger athlete_documents_marker on public.athlete_documents;  drop trigger a_stale_person on public.athlete_documents;
--   drop trigger a_stale_person on public.athlete_series;  drop trigger a_stale_person on public.health_entries;
--   drop trigger a_stale_person on public.health_shares;
--   drop function public.note_deleted_person(), public.stale_person_insert(), public.stale_person_row();
--   drop table public.deleted_persons;
