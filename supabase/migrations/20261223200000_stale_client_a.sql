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
-- ÜBERSPRINGEN, NICHT ABWEISEN: `return null`. Ein Fehler liesse das ganze Paket scheitern. Die alte App liest «keine
-- Zeile» als Konflikt, meldet ihn und behält ihren Stand.
--
-- Nur UPDATE: Ein Einfügen, das auf eine vorhandene Zeile trifft, läuft als Ändern hier durch (Einfügen mit
-- Ersetzen) oder scheitert wie bisher am Schlüssel.
--
-- PREIS: Hat eine neuere App das Dokument einmal geschrieben, kommen Änderungen alter Geräte an diesem Dokument bis zur
-- Aktualisierung nicht mehr an. Messen geht weiter, die Daten bleiben auf dem Gerät.
--
-- Ohne angemeldeten Nutzer (Migrationen, Wartung) gilt nichts. Keine neue Tabelle, keine Änderung an Rechten oder
-- Zeilenregeln. Zweimal ausführbar.
-- =============================================================================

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

-- RÜCKBAU, ohne Datenverlust:
--   drop trigger a_stale_client on public.athlete_documents;  drop function public.stale_document_guard();
