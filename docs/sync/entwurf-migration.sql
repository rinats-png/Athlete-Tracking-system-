-- ENTWURF zu docs/sync/KORREKTURVORSCHLAG.md, Teil B. Nicht eingespielt, keine Migration.
-- Setzt 20261222100000 und 20261222150000 voraus. Zweimal ausführbar.
-- IMMER ZULETZT: Läuft 20261222100000 danach noch einmal, legt es lock_sync_revision ohne die Schutzzeile neu an.
-- Dann diese Datei noch einmal ausführen (EINSPIELREIHENFOLGE.md).
--
-- B1  delete_person: Löschen einer Person samt Prüfung ihrer Trainings- und Gesundheitszeilen
-- B2  späte Gesundheits- und Trainingszeilen leben nach der Löschung einer Person nicht wieder auf
-- B3  Löschschutz: nach der Kontolöschung schreibt kein Gerät mehr zurück
--
-- SPERREN, immer in dieser Folge: Dokument · Kontosperre (geteilt) · Zähler · Gesundheitszeilen.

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
  user_id    uuid primary key references auth.users (id) on delete cascade,
  started_at timestamptz not null default now()
);
comment on table public.account_deletions is
  'Konten, deren Daten gelöscht sind, deren Anmeldung aber noch besteht. Zugriff nur über Funktionen.';
alter table public.account_deletions enable row level security;  -- ohne Regel: niemand liest oder schreibt direkt
revoke all on table public.account_deletions from public, anon, authenticated;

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
  if exists (select 1 from public.account_deletions a where a.user_id = p_owner) then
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

-- Wie in 20261222100000, dazu die eine Zeile mit refuse_if_deleted: push_series und delete_person
-- sperren den Zähler vor den Zeilen, die Kontolöschung umgekehrt.
create or replace function public.lock_sync_revision(p_owner uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.can_use_pool(p_owner) is not true then
    raise exception 'kein Zugriff auf diesen Bestand' using errcode = '42501';
  end if;
  perform public.refuse_if_deleted(p_owner);
  insert into public.sync_revisions (owner_id) values (p_owner) on conflict (owner_id) do nothing;
  perform 1 from public.sync_revisions s where s.owner_id = p_owner for update;
end;
$$;
revoke execute on function public.lock_sync_revision(uuid) from public, anon;
grant execute on function public.lock_sync_revision(uuid) to authenticated;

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
create trigger a_refuse_deleted before insert or update on public.plan_assignments for each row execute function public.refuse_deleted_account('coach_id');

-- Ruft nur die Edge Function `delete-account`, vor `delete_account_data`, als eigene Anfrage.
create or replace function public.begin_account_deletion(p_user_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_user_id is null then raise exception 'kein Konto angegeben' using errcode = '22004'; end if;
  perform pg_advisory_xact_lock(hashtextextended('kydon-loeschung:' || p_user_id::text, 0));
  insert into public.account_deletions (user_id) values (p_user_id) on conflict (user_id) do nothing;
end;
$$;
revoke execute on function public.begin_account_deletion(uuid) from public, anon, authenticated;
grant execute on function public.begin_account_deletion(uuid) to service_role;

create or replace function public.my_account_deletion() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.account_deletions a where a.user_id = (select auth.uid())) $$;
create or replace function public.resume_account() returns void
language sql volatile security definer set search_path = ''
as $$ delete from public.account_deletions a where a.user_id = (select auth.uid()) $$;
revoke execute on function public.my_account_deletion(), public.resume_account() from public, anon;
grant execute on function public.my_account_deletion(), public.resume_account() to authenticated;

-- RÜCKWEG (Nutzdaten nicht betroffen; vorher eine App ausliefern, die delete_person nicht mehr ruft):
--   drop trigger a_refuse_deleted on public.athlete_documents;   -- ebenso athlete_series, health_entries,
--                                                                -- shared_checkins, plan_assignments
--   lock_sync_revision wieder wie in 20261222100000 anlegen;
--   drop function public.begin_account_deletion(uuid), public.my_account_deletion(), public.resume_account(),
--                 public.refuse_deleted_account(), public.refuse_if_deleted(uuid);
--   drop table public.account_deletions;
--   drop trigger health_entries_after_person on public.health_entries;
--   drop function public.health_after_person();
--   drop trigger z_after_person on public.athlete_series;
--   drop function public.series_after_person();
--   drop function public.delete_person(uuid, text, bigint, bigint, jsonb, text);
