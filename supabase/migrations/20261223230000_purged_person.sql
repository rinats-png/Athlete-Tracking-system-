-- =============================================================================
-- Serverschutz, STUFE C: Eine geräumte Person entsteht durch alte Apps nicht unbemerkt neu
--
-- ENTWURF. Nicht eingespielt. Ersetzt den früheren Entwurf mit einem Merker je gelöschter Person: Der behielt Kennungen
-- über die 90 Tage hinaus und traf auch neue Personen mit derselben Kennung.
--
-- WARUM: `purge_expired` entfernt den Grabstein einer Person nach 90 Tagen. Danach hält eine alte App sie für nie
-- hochgeladen und legt sie samt Training neu an.
--
-- WIE, OHNE ETWAS NEUES ZU SPEICHERN: Wer geräumt ist, wurde vor mehr als 90 Tagen angelegt; das Datum schickt die App
-- im Dokument mit (`createdAt`). Und im Bestand wurde schon einmal etwas geräumt (`sync_revisions.purged_through`).
--
--   C1  Beides trifft zu, der Schreiber ist alt und die Person hat hier kein Dokument: Das Einfügen des Dokuments wird
--       ABGEWIESEN. Die alte App meldet dann «Abweichender Stand» für diese Person und gleicht die übrigen weiter ab.
--       (Überspringen hiesse hier: Sie meldet Erfolg, gespeichert ist nichts.)
--   C2  Zeilen zu einer Person ohne Dokument, in einem solchen Bestand: Trainingszeilen werden übersprungen, die Person ist
--       durch C1 gemeldet. Gesundheitszeilen werden ABGEWIESEN: Die alte App schickt sie auch zu Personen, deren Dokument
--       sie nie sendet, und meldete sonst Erfolg. Ihr Gesundheitsabgleich bleibt stehen, bis das Dokument da ist.
--   C3  Trägt eine NEUE Person die Kennung einer geräumten, gehören Trainingszeilen, die älter sind als sie, nicht zu ihr und
--       werden übersprungen. Verglichen wird das Anlagedatum der Zeile mit dem der Person.
--
-- FREMDE erfahren nichts: Auslöser laufen vor der Zeilenregel. Wer im Bestand nicht schreiben darf, wird darum hier zuerst
-- aussortiert und bekommt dieselbe Antwort wie ohne diese Datei (403).
--
-- Eine neue Person mit wiederverwendeter Kennung (`athlete-1`) ist jünger und geht durch.
--
-- PREIS: Auch eine alte, noch nie hochgeladene Person (etwa aus einer Sicherung) weist der Server einer alten App ab,
-- wenn im Bestand schon etwas geräumt wurde. Sichtbar, und nach der Aktualisierung geht es.
--
-- NICHT HIER: Nach der Aktualisierung muss die neue App fragen, siehe docs/sprint/SERVERSCHUTZ.md. Der Server kann ihr
-- Zurückholen nicht von einem Versehen unterscheiden.
--
-- Braucht Stufe B (`writer_is_stale`), also erst nach der App, die den Kopf schickt. Keine neue Tabelle, keine Änderung
-- an Rechten oder Zeilenregeln. Zweimal ausführbar.
-- =============================================================================

do $$
begin
  if to_regprocedure('public.writer_is_stale()') is null then
    raise exception 'Zuerst 20261223220000_stale_client_b einspielen';
  end if;
end;
$$;

-- Alter Schreiber, Bestand mit Geräumtem, kein Dokument zu dieser Person?
create or replace function public.stale_without_document(p_owner uuid, p_athlete_id text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.can_use_pool(p_owner) is true
     and public.writer_is_stale()
     and exists (select 1 from public.sync_revisions s where s.owner_id = p_owner and s.purged_through > 0)
     and not exists (select 1 from public.athlete_documents d where d.owner_id = p_owner and d.athlete_id = p_athlete_id);
$$;
revoke execute on function public.stale_without_document(uuid, text) from public, anon, authenticated;

-- C1 --------------------------------------------------------------------------
-- 89 statt 90 Tage: ein Tag Spielraum für die Uhr des Geräts. Fehlt das Datum, gilt die Person als alt.
-- `PT409` lässt PostgREST mit 409 antworten.
create or replace function public.stale_person_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(new.document ->> 'createdAt', '') < to_char((now() - interval '89 days') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS')
     and public.stale_without_document(new.owner_id, new.athlete_id) then
    raise exception 'Diese Person könnte gelöscht worden sein; zuerst die App aktualisieren' using errcode = 'PT409';
  end if;
  return new;
end;
$$;
revoke execute on function public.stale_person_insert() from public, anon, authenticated;
drop trigger if exists a_stale_person on public.athlete_documents;
create trigger a_stale_person before insert on public.athlete_documents
  for each row execute function public.stale_person_insert();

-- C2, C3 ----------------------------------------------------------------------
-- Nur der direkte Weg: `push_series` meldete sonst «ok» für etwas, das nicht gespeichert ist.
create or replace function public.stale_series_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_born text; v_made text := coalesce(new.payload ->> 'createdAt', new.payload ->> 'updatedAt');
begin
  if current_setting('request.path', true) is distinct from '/athlete_series' or public.can_use_pool(new.owner_id) is not true
     or not public.writer_is_stale()
     or not exists (select 1 from public.sync_revisions s where s.owner_id = new.owner_id and s.purged_through > 0) then
    return new;
  end if;
  select coalesce(d.document ->> 'createdAt', '') into v_born from public.athlete_documents d
   where d.owner_id = new.owner_id and d.athlete_id = new.athlete_id;
  if not found then return null; end if;
  -- Was schon dort steht, gehört zu dieser Person. Eine Zeile ohne Datum gilt bei einer jungen Person als fremd.
  if coalesce(v_made < v_born, v_born > to_char((now() - interval '89 days') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS'))
     and not exists (select 1 from public.athlete_series s where s.owner_id = new.owner_id and s.athlete_id = new.athlete_id
                        and s.kind = new.kind and s.entry_id = new.entry_id) then
    return null;
  end if;
  return new;
end;
$$;
revoke execute on function public.stale_series_insert() from public, anon, authenticated;
drop trigger if exists a_stale_person on public.athlete_series;
create trigger a_stale_person before insert on public.athlete_series
  for each row execute function public.stale_series_insert();

-- Diese Zeilen schreibt nur der Inhaber, auch im Team; alle anderen bekommen ihre Antwort von der Zeilenregel.
create or replace function public.stale_health_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() = new.owner_id and public.stale_without_document(new.owner_id, new.athlete_id) then
    raise exception 'Zu dieser Person gibt es hier kein Dokument; zuerst die App aktualisieren' using errcode = 'PT409';
  end if;
  return new;
end;
$$;
revoke execute on function public.stale_health_insert() from public, anon, authenticated;
do $$
declare t text;
begin
  foreach t in array array['health_entries', 'health_shares'] loop
    execute format('drop trigger if exists a_stale_person on public.%I', t);
    execute format('create trigger a_stale_person before insert on public.%I for each row execute function public.stale_health_insert()', t);
  end loop;
end;
$$;

-- RÜCKBAU, ohne Datenverlust. Folge: …230000, …220000, …210000, …200000; diese Datei zuerst.
--   drop trigger a_stale_person on public.athlete_documents;  drop trigger a_stale_person on public.athlete_series;
--   drop trigger a_stale_person on public.health_entries;     drop trigger a_stale_person on public.health_shares;
--   drop function public.stale_person_insert(), public.stale_series_insert(), public.stale_health_insert(), public.stale_without_document(uuid, text);
