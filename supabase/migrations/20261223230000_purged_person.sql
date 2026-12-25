-- =============================================================================
-- Serverschutz, STUFE C: Eine geräumte Person entsteht durch alte Apps nicht unbemerkt neu
--
-- ENTWURF. Nicht eingespielt. Ersetzt den früheren Entwurf mit einem Merker je gelöschter Person.
--
-- WARUM: `purge_expired` entfernt den Grabstein einer Person nach 90 Tagen. Danach hält eine alte App sie für nie
-- hochgeladen und legt sie samt Training neu an.
--
-- REGEL: Nichts fällt still weg. Was sicher ist, wird geschrieben; was unsicher ist, wird gemeldet oder aufgehoben. Aus einem
-- Datum folgt hier nie ein Verwerfen, höchstens eine Frage zu viel.
--
-- WAS DER SERVER DAFÜR WEISS, zwei Ja-Nein-Werte je Bestand, keine Kennung und kein Zeitpunkt:
--   person_purged    Hier wurde schon einmal eine Person geräumt.
--   default_purged   Darunter eine mit der Kennung `athlete-1`. So heisst jeder frische Bestand; nur diese Kennung kann
--                    zwei Menschen gehören, alle anderen sind zufällig.
--
--   C1  Neues Dokument einer alten App, person_purged, Person vor mehr als 89 Tagen angelegt (oder ohne Datum): ABGEWIESEN.
--       Die alte App meldet «Abweichender Stand» für diese Person und gleicht die übrigen weiter ab. Überspringen hiesse
--       hier: Sie meldet Erfolg, gespeichert ist nichts.
--   C2  Trainingszeilen zu einer Person ohne Dokument, person_purged: übersprungen. Die alte App schickt Zeilen nur, nachdem sie
--       das Dokument versucht hat; fehlt es, hat sie die Person im selben Lauf als Konflikt gemeldet.
--   C3  `athlete-1` lebt, default_purged, und die Zeile ist neu: Ist sie jünger als die Person, wird sie geschrieben. Sonst kann sie zur
--       geräumten Person gehören: AUFGEHOBEN in `athlete_series_held`, bis jemand entscheidet.
--
-- GESUNDHEITSZEILEN: keine Regel. Sie sind verschlüsselt und ohne Datum; verschlucken wäre still, abweisen hielte den Abgleich aller
-- folgenden Personen an. Folge: Zeilen einer geräumten Person können wieder ankommen, siehe docs/sprint/SERVERSCHUTZ.md.
--
-- FREMDE erfahren nichts: Auslöser laufen vor der Zeilenregel. Wer im Bestand nicht schreiben darf, wird darum hier zuerst
-- aussortiert und bekommt dieselbe Antwort wie ohne diese Datei (403).
--
-- PREIS: Auch eine alte, noch nie hochgeladene Person (etwa aus einer Sicherung) weist C1 einer alten App ab. Sichtbar, und nach
-- der Aktualisierung geht es.
--
-- NICHT HIER: Nach der Aktualisierung muss die neue App fragen, siehe docs/sprint/SERVERSCHUTZ.md.
--
-- Braucht Stufe B (`writer_is_stale`), also erst nach der App, die den Kopf schickt. Keine neue Tabelle, keine Änderung
-- an Rechten oder Zeilenregeln. Zweimal ausführbar.
-- =============================================================================

do $$
begin
  if to_regprocedure('public.writer_is_stale()') is null then
    raise exception 'Zuerst 20261223220000_stale_client_b einspielen';
  end if;
  -- Beim ersten Einspielen: Was früher geräumt wurde, ist unbekannt. Dann lieber einmal zu viel fragen.
  if not exists (select 1 from pg_catalog.pg_attribute a where a.attrelid = 'public.sync_revisions'::regclass and a.attname = 'person_purged' and not a.attisdropped) then
    alter table public.sync_revisions add column person_purged boolean not null default false, add column default_purged boolean not null default false;
    update public.sync_revisions set person_purged = true, default_purged = true where purged_through > 0;
  end if;
end;
$$;

create or replace function public.note_person_purged()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.sync_revisions s set person_purged = true, default_purged = s.default_purged or old.athlete_id = 'athlete-1'
   where s.owner_id = old.owner_id;
  return null;
end;
$$;
revoke execute on function public.note_person_purged() from public, anon, authenticated;
drop trigger if exists athlete_documents_person_purged on public.athlete_documents;
create trigger athlete_documents_person_purged after delete on public.athlete_documents
  for each row when (old.deleted_at is not null) execute function public.note_person_purged();

-- C1 --------------------------------------------------------------------------
-- 89 statt 90 Tage: ein Tag Spielraum für die Uhr des Geräts. `PT409` lässt PostgREST mit 409 antworten.
create or replace function public.stale_person_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if public.can_use_pool(new.owner_id) is true and public.writer_is_stale()
     and coalesce(new.document ->> 'createdAt', '') < to_char((now() - interval '89 days') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS')
     and exists (select 1 from public.sync_revisions s where s.owner_id = new.owner_id and s.person_purged)
     and not exists (select 1 from public.athlete_documents d where d.owner_id = new.owner_id and d.athlete_id = new.athlete_id) then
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
declare v_born text; v_default boolean;
begin
  if current_setting('request.path', true) is distinct from '/athlete_series' or new.deleted_at is not null
     or public.can_use_pool(new.owner_id) is not true or not public.writer_is_stale() then
    return new;
  end if;
  select s.default_purged into v_default from public.sync_revisions s where s.owner_id = new.owner_id and s.person_purged;
  if not found then return new; end if;
  select nullif(d.document ->> 'createdAt', '') into v_born from public.athlete_documents d
   where d.owner_id = new.owner_id and d.athlete_id = new.athlete_id;
  if not found then return null; end if;
  if not v_default or new.athlete_id <> 'athlete-1' or coalesce(new.payload ->> 'createdAt' >= v_born, false)
     -- Was schon dort steht, gehört zu dieser Person; eine gelöschte Person behandelt `series_after_person`.
     or exists (select 1 from public.athlete_series s where s.owner_id = new.owner_id and s.athlete_id = new.athlete_id
                   and s.kind = new.kind and s.entry_id = new.entry_id)
     or exists (select 1 from public.athlete_documents d where d.owner_id = new.owner_id and d.athlete_id = new.athlete_id and d.deleted_at is not null) then
    return new;
  end if;
  perform public.hold_entry(new.owner_id, new.athlete_id, new.kind, new.entry_id, new.day, new.payload, new.device_id);
  return null;
end;
$$;
revoke execute on function public.stale_series_insert() from public, anon, authenticated;
drop trigger if exists a_stale_person on public.athlete_series;
create trigger a_stale_person before insert on public.athlete_series
  for each row execute function public.stale_series_insert();

-- RÜCKBAU, ohne Datenverlust. Folge: …230000, …220000, …210000, …200000; diese Datei zuerst.
--   drop trigger a_stale_person on public.athlete_documents;  drop trigger a_stale_person on public.athlete_series;
--   drop trigger athlete_documents_person_purged on public.athlete_documents;
--   drop function public.stale_person_insert(), public.stale_series_insert(), public.note_person_purged();
--   alter table public.sync_revisions drop column person_purged, drop column default_purged;
