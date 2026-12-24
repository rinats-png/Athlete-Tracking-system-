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
-- Ohne angemeldeten Nutzer (Migrationen, Wartung) gilt nichts. Keine neue Tabelle, keine Änderung an Rechten oder
-- Zeilenregeln. Zweimal ausführbar.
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
-- `schema_version` setzt nur `push_series`; die alte App lässt die Spalte aus, sie bleibt darum stehen.
-- `request.path` setzt PostgREST; ohne ihn (Wartung, Auslöser) gilt nichts.
create or replace function public.stale_series_guard()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if auth.uid() is null or current_setting('request.path', true) is distinct from '/athlete_series' then return new; end if;
  if new.kind <> 'diary' and old.schema_version > 0 and old.deleted_at is null and new.deleted_at is null
     and (new.payload is distinct from old.payload or new.day is distinct from old.day) then
    return null;
  end if;
  return new;
end;
$$;
revoke execute on function public.stale_series_guard() from public, anon, authenticated;

-- «a_stale_row»: NACH `a_stale_health` (verglichen wird die bereinigte Zeile), VOR `athlete_series_revision`.
drop trigger if exists a_stale_row on public.athlete_series;
create trigger a_stale_row before update on public.athlete_series
  for each row execute function public.stale_series_guard();

-- RÜCKBAU, ohne Datenverlust:
--   drop trigger a_stale_row on public.athlete_series;       drop function public.stale_series_guard();
--   drop trigger a_stale_client on public.athlete_documents;  drop function public.stale_document_guard();
