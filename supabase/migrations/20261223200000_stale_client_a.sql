-- =============================================================================
-- Serverschutz vor alten App-Fassungen, STUFE A (Betreiberentscheidung 3 vom 24.12.2026)
--
-- ENTWURF. Nicht eingespielt. Grundlage: docs/sync/ARCHITEKTURPRUEFUNG.md, «Schutz vor alten Apps».
--
-- WARUM: Nach «mein Stand gilt» ersetzt die ausgelieferte App (Schema 42) das ganze Dokument, mit Widerrufenem und
-- ohne neue Felder. Stufe A braucht dafür keine Erkennung der App.
--
--   A1  Ein Schreiben mit KLEINERER `schema_version` als der gespeicherten ändert nichts.
--   A2  Ein Schreiben, das unter einen stehenden Grabstein (`deleted_at`) Inhalt legt, ändert nichts.
--       Zurückholen heisst `deleted_at = null` in derselben Anweisung und bleibt frei.
--
--   A3  Eine Trainings-, Entscheidungs- oder Mahlzeitenzeile, die eine neuere App geschrieben hat (`schema_version` > 0),
--       wird auf dem DIREKTEN Tabellenweg nicht mehr überschrieben. Nur die ausgelieferte App schreibt dort; alle
--       neueren gehen über `push_series`. Löschen und Wiederaufleben bleiben wie bisher, das Tagebuch führt
--       `series_day_lists` zusammen.
--       Was dabei nicht geschrieben wird, steht unverändert in `athlete_series_held`, bis jemand entscheidet: Sonst
--       verschwände die Eingabe des alten Geräts, sobald die neue App dieselbe Zeile noch einmal ändert.
--
--   AUFBEWAHRUNG von `athlete_series_held`: bis zur Entscheidung. Von selbst verschwindet ein Eintrag, wenn die Zeile
--       denselben Inhalt bekommt, wenn die Zeile endgültig entfernt wird (90 Tage nach dem Löschen), wenn die Person
--       gelöscht wird und mit dem Konto. Keine Frist für Unentschiedenes: Sie wäre ein stiller Verlust.
--
-- ÜBERSPRINGEN, NICHT ABWEISEN: `return null`. Ein Fehler liesse das ganze Paket scheitern. Die alte App liest «keine
-- Zeile» als Konflikt, meldet ihn und behält ihren Stand.
--
-- Nur UPDATE (A1 bis A3): Ein Einfügen, das auf eine vorhandene Zeile trifft, läuft als Ändern hier durch (Einfügen mit
-- Ersetzen) oder scheitert wie bisher am Schlüssel.
--
-- PREIS: Hat eine neuere App das Dokument einmal geschrieben, kommen Änderungen alter Geräte an diesem Dokument bis zur
-- Aktualisierung nicht mehr an. Messen geht weiter, die Daten bleiben auf dem Gerät.
--
-- Ohne angemeldeten Nutzer (Migrationen, Wartung) gilt nichts. Eine neue Tabelle mit RLS, sonst keine Änderung an
-- Rechten oder Zeilenregeln. Zweimal ausführbar.
-- =============================================================================

do $$
begin
  if to_regprocedure('public.push_series(uuid, jsonb)') is null then
    raise exception 'Zuerst 20261222100000_sync_revisions einspielen';
  end if;
end;
$$;

create or replace function public.stale_document_guard()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then return new; end if;
  if new.schema_version < old.schema_version then return null; end if;
  if old.deleted_at is not null and new.deleted_at is not distinct from old.deleted_at and new.document <> '{}'::jsonb then
    return null;
  end if;
  return new;
end;
$$;
revoke execute on function public.stale_document_guard() from public, anon, authenticated;

-- «a_stale_client»: Auslöser laufen nach dem Alphabet, dieser MUSS vor `athlete_documents_revision` kommen (sonst stiege
-- der Zähler ohne Änderung) und läuft nach dem Löschschutz `a_refuse_deleted`.
drop trigger if exists a_stale_client on public.athlete_documents;
create trigger a_stale_client before update on public.athlete_documents
  for each row execute function public.stale_document_guard();

-- A3 --------------------------------------------------------------------------
create table if not exists public.athlete_series_held (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users (id) on delete cascade,
  athlete_id text not null,
  kind       text not null,
  entry_id   text not null,
  day        date not null,
  payload    jsonb not null,
  device_id  text not null default '',
  held_at    timestamptz not null default clock_timestamp(),
  constraint athlete_series_held_is_object check (jsonb_typeof(payload) = 'object'),
  constraint athlete_series_held_size check (pg_column_size(payload) <= 256 * 1024),
  foreign key (owner_id, athlete_id, kind, entry_id)
    references public.athlete_series (owner_id, athlete_id, kind, entry_id) on delete cascade
);
comment on table public.athlete_series_held is
  'Eingaben alter Apps, die eine neuere Zeile nicht ersetzen durften, bis jemand entscheidet. Geschrieben nur vom Auslöser an athlete_series.';
-- Dieselbe Eingabe nur einmal; jede andere bleibt für sich stehen.
create unique index if not exists athlete_series_held_once
  on public.athlete_series_held (owner_id, athlete_id, kind, entry_id, day, md5(payload::text));

alter table public.athlete_series_held enable row level security;
revoke all on table public.athlete_series_held from anon, authenticated;
grant select, delete on table public.athlete_series_held to authenticated;
drop policy if exists series_held_select_pool on public.athlete_series_held;
create policy series_held_select_pool on public.athlete_series_held
  for select to authenticated using (public.can_use_pool(owner_id));
-- Löschen heisst: entschieden. Wer die Zeile im Team ändern darf, darf auch entscheiden.
drop policy if exists series_held_delete_pool on public.athlete_series_held;
create policy series_held_delete_pool on public.athlete_series_held
  for delete to authenticated using (public.can_use_pool(owner_id));

-- Gleicher Inhalt: ohne den Zeitstempel, und «leer» zählt wie «fehlt».
create or replace function public.same_entry(a jsonb, b jsonb)
returns boolean language sql immutable set search_path = ''
as $$ select jsonb_strip_nulls(a - 'updatedAt') = jsonb_strip_nulls(b - 'updatedAt') $$;
revoke execute on function public.same_entry(jsonb, jsonb) from public, anon, authenticated;

-- `schema_version` setzt nur `push_series`; die alte App lässt die Spalte aus, sie bleibt darum stehen.
-- `request.path` setzt PostgREST; ohne ihn (Wartung, Auslöser) gilt nichts.
-- Erhöhte Rechte, weil niemand selbst in `athlete_series_held` schreiben darf. Bis hierher kommt nur, wer die Zeile
-- ändern darf; abgelegt wird unter dem Schlüssel der gespeicherten Zeile.
create or replace function public.stale_series_guard()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or current_setting('request.path', true) is distinct from '/athlete_series' then return new; end if;
  -- Belebt die alte App eine gelöschte Zeile wieder, ist es ihre: Ihre nächste Änderung muss durchgehen.
  if old.deleted_at is not null and new.deleted_at is null then
    new.schema_version := 0;
    return new;
  end if;
  if new.kind = 'diary' or old.schema_version = 0 or old.deleted_at is not null or new.deleted_at is not null
     or (new.payload = old.payload and new.day = old.day) then
    return new;
  end if;
  -- Nichts aufzuheben: gleicher Inhalt, oder derselbe Zeitstempel und nur Felder weniger, die die alte App nicht kennt.
  if new.day = old.day and (public.same_entry(new.payload, old.payload)
     or (new.payload -> 'updatedAt' = old.payload -> 'updatedAt' and old.payload || new.payload = old.payload)) then
    return null;
  end if;
  insert into public.athlete_series_held (owner_id, athlete_id, kind, entry_id, day, payload, device_id)
  values (old.owner_id, old.athlete_id, old.kind, old.entry_id, new.day, new.payload, coalesce(new.device_id, ''))
  on conflict do nothing;
  return null;
end;
$$;
revoke execute on function public.stale_series_guard() from public, anon, authenticated;

-- «a_stale_row»: NACH `a_stale_health` (verglichen wird die bereinigte Zeile), VOR `athlete_series_revision`.
drop trigger if exists a_stale_row on public.athlete_series;
create trigger a_stale_row before update on public.athlete_series
  for each row execute function public.stale_series_guard();

-- Hat die Zeile inzwischen denselben Inhalt, ist nichts mehr zu entscheiden.
create or replace function public.settle_held_series()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.athlete_series_held h
   where h.owner_id = new.owner_id and h.athlete_id = new.athlete_id and h.kind = new.kind and h.entry_id = new.entry_id
     and h.day = new.day and public.same_entry(h.payload, new.payload);
  return null;
end;
$$;
revoke execute on function public.settle_held_series() from public, anon, authenticated;
drop trigger if exists z_settle_held on public.athlete_series;
create trigger z_settle_held after update on public.athlete_series
  for each row when (new.deleted_at is null) execute function public.settle_held_series();

-- Mit der Person geht auch, was zu ihr aufgehoben ist. `delete_person` (…210000) löscht nicht, solange etwas offen ist.
create or replace function public.drop_held_of_person()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.athlete_series_held h where h.owner_id = new.owner_id and h.athlete_id = new.athlete_id;
  return null;
end;
$$;
revoke execute on function public.drop_held_of_person() from public, anon, authenticated;
drop trigger if exists z_drop_held on public.athlete_documents;
create trigger z_drop_held after update on public.athlete_documents
  for each row when (old.deleted_at is null and new.deleted_at is not null) execute function public.drop_held_of_person();

-- RÜCKBAU. ACHTUNG: Mit der Tabelle verschwinden offene Eingaben alter Geräte; vorher prüfen, ob sie leer ist.
--   drop trigger z_settle_held on public.athlete_series;     drop function public.settle_held_series();
--   drop trigger z_drop_held on public.athlete_documents;    drop function public.drop_held_of_person();
--   drop trigger a_stale_row on public.athlete_series;       drop function public.stale_series_guard();
--   drop table public.athlete_series_held;                   drop function public.same_entry(jsonb, jsonb);
--   drop trigger a_stale_client on public.athlete_documents;  drop function public.stale_document_guard();
