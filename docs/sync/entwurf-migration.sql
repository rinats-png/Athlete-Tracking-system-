-- ENTWURF zu docs/sync/KORREKTURVORSCHLAG.md, Teil B. Nicht eingespielt, keine Migration.
-- Setzt die sechs vom 22.12. voraus und bricht sonst mit einer Meldung ab. Danach dürfen diese Datei und die sechs
-- (in ihrer Nummernfolge) beliebig oft wieder laufen. Die sechs bleiben unverändert.
--
-- B1  delete_person: Löschen einer Person samt Prüfung ihrer Trainings- und Gesundheitszeilen
-- B2  späte Gesundheits- und Trainingszeilen leben nach der Löschung einer Person nicht wieder auf
-- B3  Löschschutz: nach der Kontolöschung schreibt kein Gerät mehr zurück
--
-- SPERREN, immer in dieser Folge: Dokument · Kontosperre (geteilt) · Zähler · Gesundheitszeilen.

do $$
begin
  if to_regclass('public.sync_revisions') is null or to_regprocedure('public.health_person_tombstone()') is null
     or not exists (select 1 from information_schema.columns
                     where table_schema = 'public' and table_name = 'accounts' and column_name = 'self_testing') then
    raise exception 'Zuerst die sechs Migrationen 20261222100000 bis 20261222150000 einspielen';
  end if;
end;
$$;

-- B1 --------------------------------------------------------------------------
-- p_seen:   Lesestand, auf dem die Löschung beruht.
-- p_health: die dem Gerät bekannten lebenden Gesundheitszeilen, [{"id": …, "at": updated_at}];
--           null = dieses Gerät hat sie nie abgeglichen. Dann verhindert jede lebende Zeile die Löschung.
create or replace function public.delete_person(
  p_owner uuid, p_athlete_id text, p_expected bigint, p_seen bigint, p_health jsonb, p_device text
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  v_doc public.athlete_documents%rowtype;
  v_found boolean;
  v_revision bigint;
begin
  if p_expected is null or p_seen is null then
    raise exception 'Revision und Lesestand sind Pflicht' using errcode = '22004';
  end if;
  select * into v_doc from public.athlete_documents d
   where d.owner_id = p_owner and d.athlete_id = p_athlete_id for update;
  v_found := found;
  perform public.lock_sync_revision(p_owner);  -- prüft can_use_pool
  if not v_found then return jsonb_build_object('status', 'gone'); end if;
  if v_doc.deleted_at is not null then
    return jsonb_build_object('status', 'same', 'revision', v_doc.revision);
  end if;
  if v_doc.revision <> p_expected then
    return jsonb_build_object('status', 'conflict', 'why', 'document', 'revision', v_doc.revision);
  end if;
  -- Ohne Ausnahme für das eigene Gerät: eine Gerätekennung belegt nicht, dass es die Zeile kennt.
  if exists (select 1 from public.athlete_series s where s.owner_id = p_owner and s.athlete_id = p_athlete_id
              and s.deleted_at is null and s.revision > p_seen) then
    return jsonb_build_object('status', 'conflict', 'why', 'series', 'revision', v_doc.revision);
  end if;
  -- Erst sperren, dann in einer eigenen Anweisung vergleichen: so zählt der Stand nach dem Warten.
  perform 1 from public.health_entries h where h.owner_id = p_owner and h.athlete_id = p_athlete_id
    order by h.entry_id for update;
  if exists (select 1 from public.health_entries h where h.owner_id = p_owner and h.athlete_id = p_athlete_id
              and h.deleted_at is null and not exists (
                select 1 from jsonb_to_recordset(coalesce(p_health, '[]'::jsonb)) as k(id text, at timestamptz)
                 where k.id = h.entry_id and k.at = h.updated_at)) then
    return jsonb_build_object('status', 'conflict', 'why', 'health', 'revision', v_doc.revision);
  end if;
  update public.athlete_documents d set deleted_at = clock_timestamp(), device_id = p_device
   where d.owner_id = p_owner and d.athlete_id = p_athlete_id
  returning d.revision into v_revision;
  return jsonb_build_object('status', 'ok', 'revision', v_revision);
end;
$$;
revoke execute on function public.delete_person(uuid, text, bigint, bigint, jsonb, text) from public, anon;
grant execute on function public.delete_person(uuid, text, bigint, bigint, jsonb, text) to authenticated;

-- B2 --------------------------------------------------------------------------
-- Nicht ablehnen, sondern als gelöscht ablegen: Eine Ablehnung träfe das ganze Paket, also auch
-- andere Personen, und die alte App käme damit nicht weiter. Löschvermerke bleiben, wie sie sind.
-- Beim Einfügen (auch upsert) wird das Dokument VOR der Zeile gesperrt, wie in B1; beim blossen
-- Ändern hält der Aufrufer die Zeile schon, darum dort nur lesen.
create or replace function public.health_after_person()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
declare v_gone timestamptz;
begin
  if new.deleted_at is not null then return new; end if;
  if tg_op = 'INSERT' then
    select d.deleted_at into v_gone from public.athlete_documents d
     where d.owner_id = new.owner_id and d.athlete_id = new.athlete_id for share;
  else
    select d.deleted_at into v_gone from public.athlete_documents d
     where d.owner_id = new.owner_id and d.athlete_id = new.athlete_id;
  end if;
  new.deleted_at := v_gone;
  return new;
end;
$$;
revoke execute on function public.health_after_person() from public, anon, authenticated;
drop trigger if exists health_entries_after_person on public.health_entries;
create trigger health_entries_after_person before insert or update on public.health_entries
  for each row execute function public.health_after_person();

-- Dasselbe für Zeitreihen, die die alte App direkt schreibt. `push_series` antwortet dort schon «gone».
-- «z_» im Namen: Dieser Auslöser läuft NACH dem Zähler. Wer eine Person löscht, hält den Zähler bis zum
-- Ende; danach ist die Löschung hier sichtbar. Eine Sperre auf das Dokument stiesse mit push_series zusammen.
create or replace function public.series_after_person()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
declare v_gone timestamptz;
begin
  if new.deleted_at is not null then return new; end if;
  select d.deleted_at into v_gone from public.athlete_documents d
   where d.owner_id = new.owner_id and d.athlete_id = new.athlete_id;
  if v_gone is not null then
    new.deleted_at := v_gone;
    new.payload := '{}'::jsonb;
  end if;
  return new;
end;
$$;
revoke execute on function public.series_after_person() from public, anon, authenticated;
drop trigger if exists z_after_person on public.athlete_series;
create trigger z_after_person before insert or update on public.athlete_series
  for each row execute function public.series_after_person();

-- B3 --------------------------------------------------------------------------
create table if not exists public.account_deletions (
  user_id         uuid primary key references auth.users (id) on delete cascade,
  started_at      timestamptz not null default now(),
  -- Seit wann der Serverstand dieses Kontos leer ist. Bleibt nach «Konto weiter nutzen» stehen: Ein Gerät, das die
  -- Löschung verpasst hat, hielte das leere Konto sonst für «dort gelöscht» und leerte sich selbst.
  data_deleted_at timestamptz,
  -- «Konto weiter nutzen»: ab hier schreibt das Konto wieder. null = gesperrt.
  resumed_at      timestamptz
);
comment on table public.account_deletions is
  'Begonnene Kontolöschungen. Gesperrt, solange resumed_at leer ist. Zugriff nur über Funktionen.';
alter table public.account_deletions enable row level security;  -- ohne Regel: niemand liest oder schreibt direkt
revoke all on table public.account_deletions from public, anon, authenticated;

-- Konten, die schon vor dieser Migration halb gelöscht waren (Vermerk am Anmeldekonto). Beim zweiten Lauf ohne Wirkung.
insert into public.account_deletions (user_id, data_deleted_at)
select u.id, now() from auth.users u where u.raw_app_meta_data ->> 'data_deleted' = 'true'
on conflict (user_id) do nothing;

-- ZWEI SCHRITTE, zwei Transaktionen: `begin_account_deletion` setzt nur den Vermerk und wartet dabei,
-- bis laufende Schreiber fertig sind. Danach löscht `delete_account_data` (unverändert), und niemand
-- schreibt mehr. In EINER Transaktion verklemmt es sich: Ein UPDATE hält seine Zeile schon, bevor der
-- Auslöser auf die Sperre wartet, und genau diese Zeile will die Löschung entfernen (gemessen).
create or replace function public.refuse_if_deleted(p_owner uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock_shared(hashtextextended('kydon-loeschung:' || p_owner::text, 0));
  if exists (select 1 from public.account_deletions a where a.user_id = p_owner and a.resumed_at is null) then
    raise exception 'Dieses Konto wird gelöscht' using errcode = '42501';
  end if;
end;
$$;
revoke execute on function public.refuse_if_deleted(uuid) from public, anon, authenticated;

create or replace function public.refuse_deleted_account()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.refuse_if_deleted((to_jsonb(new) ->> tg_argv[0])::uuid);
  return new;
end;
$$;
revoke execute on function public.refuse_deleted_account() from public, anon, authenticated;

-- `push_series` und `delete_person` sperren den Zähler vor den Zeilen, die Kontolöschung umgekehrt. Darum muss die
-- Kontosperre VOR dem Zähler kommen. `lock_sync_revision` fügt dort immer zuerst ein, und vor dem Einfügen ist noch
-- nichts gesperrt. Als Auslöser an der Tabelle übersteht das auch einen erneuten Lauf von 20261222100000.
-- Ohne angemeldeten Nutzer (Migrationen) gilt er nicht: Sonst bräche deren Nachtrag an einem gesperrten Konto ab.
drop trigger if exists a_refuse_deleted on public.sync_revisions;
create trigger a_refuse_deleted before insert on public.sync_revisions for each row
  when (auth.uid() is not null) execute function public.refuse_deleted_account('owner_id');

-- «a_» im Namen: Auslöser laufen in der Reihenfolge ihrer Namen, dieser muss vor dem Zähler kommen.
drop trigger if exists a_refuse_deleted on public.athlete_documents;
create trigger a_refuse_deleted before insert or update on public.athlete_documents for each row execute function public.refuse_deleted_account('owner_id');
drop trigger if exists a_refuse_deleted on public.athlete_series;
create trigger a_refuse_deleted before insert or update on public.athlete_series for each row execute function public.refuse_deleted_account('owner_id');
drop trigger if exists a_refuse_deleted on public.health_entries;
create trigger a_refuse_deleted before insert or update on public.health_entries for each row execute function public.refuse_deleted_account('owner_id');
drop trigger if exists a_refuse_deleted on public.shared_checkins;
create trigger a_refuse_deleted before insert or update on public.shared_checkins for each row execute function public.refuse_deleted_account('owner_id');
drop trigger if exists a_refuse_deleted on public.plan_assignments;
create trigger a_refuse_deleted before insert on public.plan_assignments for each row execute function public.refuse_deleted_account('coach_id');
-- Ändern: gesperrt nur für den Trainer selbst. Der Athlet muss seine Freigaben auch dann zurücknehmen können, wenn das
-- Konto des Trainers gerade gelöscht wird. Neue Zeilen entstehen dadurch nicht.
drop trigger if exists a_refuse_deleted_update on public.plan_assignments;
create trigger a_refuse_deleted_update before update on public.plan_assignments for each row
  when (auth.uid() is null or auth.uid() = new.coach_id) execute function public.refuse_deleted_account('coach_id');
drop trigger if exists a_refuse_deleted on public.calendar_feeds;
create trigger a_refuse_deleted before insert or update on public.calendar_feeds for each row execute function public.refuse_deleted_account('user_id');

-- Ruft nur die Edge Function `delete-account`, vor `delete_account_data`, als eigene Anfrage.
create or replace function public.begin_account_deletion(p_user_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_user_id is null then raise exception 'kein Konto angegeben' using errcode = '22004'; end if;
  perform pg_advisory_xact_lock(hashtextextended('kydon-loeschung:' || p_user_id::text, 0));
  insert into public.account_deletions as a (user_id) values (p_user_id)
  on conflict (user_id) do update set started_at = now(), resumed_at = null where a.resumed_at is not null;
end;
$$;
revoke execute on function public.begin_account_deletion(uuid) from public, anon, authenticated;
grant execute on function public.begin_account_deletion(uuid) to service_role;

-- Nach «Konto weiter nutzen» darf keine alte Zusage und keine alte Freigabe wieder gelten. Läuft beim Löschen und noch
-- einmal beim Weiternutzen: Was ein offenes Fenster während der Sperre schrieb, zählt auch nicht. Geltende Einwilligungen
-- fallen, ein Widerruf bleibt: Andere Geräte räumen erst, wenn sie ihn sehen.
create or replace function public.clear_old_grants(p_user_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.sensitive_consents c where c.user_id = p_user_id and c.withdrawn_at is null;
  delete from public.ai_consents c where c.user_id = p_user_id and c.withdrawn_at is null;
  -- Offene Einladungen ins eigene Team: Wer sie später annimmt, sähe den neuen Bestand.
  delete from public.team_invites i using public.teams t
   where t.id = i.team_id and t.owner_id = p_user_id and i.accepted_at is null;
  -- Kalender-Abo: enthält Angaben aus dem Bestand und ist über seine Adresse ohne Anmeldung lesbar.
  delete from public.calendar_feeds f where f.user_id = p_user_id;
  delete from public.health_connections h where h.user_id = p_user_id;
  -- Termine für Erinnerungen, aus dem Bestand gerechnet. Die Anmeldung der Geräte bleibt.
  delete from public.push_due d where d.user_id = p_user_id;
  delete from public.push_agenda d where d.user_id = p_user_id;
  delete from public.push_training d where d.user_id = p_user_id;
end;
$$;
revoke execute on function public.clear_old_grants(uuid) from public, anon, authenticated;

-- In derselben Transaktion wie das Löschen, ohne `delete_account_data` anzufassen: Mit der Konto- oder Profilzeile sind
-- die Daten weg. Kam «Konto weiter nutzen» dazwischen, gilt die Löschung, und es wird noch einmal gefragt.
create or replace function public.note_data_deleted()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.account_deletions a set data_deleted_at = clock_timestamp(), resumed_at = null where a.user_id = old.id;
  if found then perform public.clear_old_grants(old.id); end if;  -- nur bei einer begonnenen Löschung
  return null;
end;
$$;
revoke execute on function public.note_data_deleted() from public, anon, authenticated;
drop trigger if exists accounts_data_deleted on public.accounts;
create trigger accounts_data_deleted after delete on public.accounts for each row execute function public.note_data_deleted();
drop trigger if exists profiles_data_deleted on public.profiles;
create trigger profiles_data_deleted after delete on public.profiles for each row execute function public.note_data_deleted();

-- Die Zeilen eines Kontos, aus den Angaben der Registrierung. EIN Ort für Registrierung und «Konto weiter nutzen».
-- Inhalt wie `handle_new_user` in 20261222120000; läuft jene Datei erneut, gilt wieder ihre gleichlautende Fassung.
create or replace function public.ensure_account_rows(p_user_id uuid, p_meta jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_name  text := left(coalesce(p_meta ->> 'display_name', ''), 120);
  v_coach boolean := coalesce(p_meta ->> 'role', '') = 'coach';
begin
  insert into public.accounts (id, display_name, role, plan_id, self_testing)
  values (p_user_id, v_name, case when v_coach then 'coach' else 'athlete' end, nullif(p_meta ->> 'plan_id', ''),
          v_coach and coalesce(p_meta ->> 'self_testing', '') = 'true')
  on conflict (id) do nothing;
  insert into public.profiles (id, display_name, is_coach) values (p_user_id, v_name, v_coach) on conflict (id) do nothing;
  insert into public.athletes (user_id, created_by, first_name) values (p_user_id, p_user_id, v_name) on conflict (user_id) do nothing;
end;
$$;
revoke execute on function public.ensure_account_rows(uuid, jsonb) from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.ensure_account_rows(new.id, new.raw_user_meta_data);
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Für die App. `my_account_deletion`: gesperrt? `my_data_deleted_at`: seit wann ist der Serverstand leer (auch noch nach
-- «Konto weiter nutzen»)? Gibt es diese Funktionen, zählt `app_metadata.data_deleted` nicht mehr.
create or replace function public.my_account_deletion() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.account_deletions a where a.user_id = (select auth.uid()) and a.resumed_at is null) $$;
create or replace function public.my_data_deleted_at() returns timestamptz
language sql stable security definer set search_path = ''
as $$ select a.data_deleted_at from public.account_deletions a where a.user_id = (select auth.uid()) $$;

-- Nur auf ausdrückliche Handlung. Stellt keine Einwilligung und keine Daten wieder her.
create or replace function public.resume_account() returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare v_id uuid := auth.uid(); v_deleted timestamptz;
begin
  -- Zuerst die Vermerkzeile: Läuft das Löschen gerade, wartet dieser Aufruf sein Ende ab.
  update public.account_deletions a set resumed_at = now() where a.user_id = v_id and a.resumed_at is null
    returning a.data_deleted_at into v_deleted;
  if not found then return; end if;
  if v_deleted is not null then perform public.clear_old_grants(v_id); end if;  -- sonst sind die Daten noch da
  perform public.ensure_account_rows(u.id, u.raw_user_meta_data) from auth.users u where u.id = v_id;
end;
$$;
revoke execute on function public.my_account_deletion(), public.my_data_deleted_at(), public.resume_account() from public, anon;
grant execute on function public.my_account_deletion(), public.my_data_deleted_at(), public.resume_account() to authenticated;

-- RÜCKWEG (Nutzdaten nicht betroffen; vorher eine App ausliefern, die delete_person nicht mehr ruft):
--   drop trigger a_refuse_deleted on public.athlete_documents;   -- ebenso athlete_series, health_entries,
--                                                                -- shared_checkins, plan_assignments, sync_revisions, calendar_feeds
--   drop trigger a_refuse_deleted_update on public.plan_assignments;
--   drop trigger accounts_data_deleted on public.accounts;  drop trigger profiles_data_deleted on public.profiles;
--   20261222120000 noch einmal ausführen (setzt handle_new_user zurück), dann:
--   drop function public.ensure_account_rows(uuid, jsonb), public.note_data_deleted(), public.clear_old_grants(uuid),
--                 public.my_data_deleted_at();
--   drop function public.begin_account_deletion(uuid), public.my_account_deletion(), public.resume_account(),
--                 public.refuse_deleted_account(), public.refuse_if_deleted(uuid);
--   drop table public.account_deletions;
--   drop trigger health_entries_after_person on public.health_entries;
--   drop function public.health_after_person();
--   drop trigger z_after_person on public.athlete_series;
--   drop function public.series_after_person();
--   drop function public.delete_person(uuid, text, bigint, bigint, jsonb, text);
