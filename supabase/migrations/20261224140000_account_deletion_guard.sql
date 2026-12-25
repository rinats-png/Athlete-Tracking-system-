-- =============================================================================
-- Kontolöschung: Löschschutz, «Konto weiter nutzen», und kein Abbruch mehr durch gleichzeitiges Schreiben
--
-- NICHT EINGESPIELT. Teil B3 aus docs/sync/entwurf-migration.sql (cloud/s-architektur), mit einer anderen Sperre.
--
-- WARUM: `delete_account_data` scheiterte neben laufenden Schreibern fast immer mit einer Verklemmung (40P01).
--
-- SPERRE «Konto»: Jede schreibende ANWEISUNG eines angemeldeten Nutzers nimmt sie geteilt, vor jeder Zeilensperre, für das eigene
-- Konto und das des Teams. `delete_account_data` nimmt sie allein, als Erstes. Es wartet also auf laufende Schreiber und
-- hält noch nichts, was sie brauchen; wer danach kommt, wird abgewiesen (42501). Beides geht darum in EINER Transaktion.
-- Volle Folge: Konto · Zähler · Dokument · Gesundheitsschicht · Zeilen.
--
-- Eine neue Tabelle, mit RLS und ohne Zugriff. Zweimal ausführbar.
-- =============================================================================

do $$
begin
  if to_regprocedure('public.lock_my_pools()') is null then raise exception 'Zuerst 20261223200000_stale_client_a einspielen'; end if;
  if to_regprocedure('public.my_health_state()') is null then raise exception 'Zuerst 20261224130000_health_delete_withdraw einspielen'; end if;
end;
$$;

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

-- Der Schlüssel der Sperre, an EINER Stelle.
create or replace function public.account_lock_key(p_owner uuid)
returns bigint language sql immutable set search_path = ''
as $$ select hashtextextended('kydon-loeschung:' || p_owner::text, 0) $$;
revoke execute on function public.account_lock_key(uuid) from public, anon, authenticated;

create or replace function public.lock_my_account()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  if auth.uid() is null then return null; end if;
  for v_id in select distinct u.id from unnest(array[auth.uid(), public.my_pool_owner()]) u(id) where u.id is not null order by 1 loop
    perform pg_advisory_xact_lock_shared(public.account_lock_key(v_id));
  end loop;
  return null;
end;
$$;
revoke execute on function public.lock_my_account() from public, anon, authenticated;
-- «a0_account» läuft vor «a0_health_lock» und «a0_lock_pool». An `sync_revisions` greift er für alle Funktionen (`lock_sync_revision`).
do $$
declare t text;
begin
  foreach t in array array['sync_revisions', 'athlete_documents', 'athlete_series', 'athlete_series_held', 'health_entries', 'health_shares', 'sensitive_consents',
                           'ai_consents', 'shared_checkins', 'plan_assignments', 'calendar_feeds', 'push_due', 'push_agenda', 'push_training'] loop
    execute format('drop trigger if exists a0_account on public.%I', t);
    execute format('create trigger a0_account before insert or update or delete on public.%I for each statement execute function public.lock_my_account()', t);
  end loop;
end;
$$;

create or replace function public.refuse_if_deleted(p_owner uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock_shared(public.account_lock_key(p_owner));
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
declare v_owner uuid := (to_jsonb(new) ->> tg_argv[0])::uuid;
begin
  -- Fremden dieselbe Antwort wie bei jedem anderen Konto: Dass eines gerade gelöscht wird, geht sie nichts an.
  if auth.uid() is not null and auth.uid() <> v_owner and public.my_pool_owner() is distinct from v_owner then
    if exists (select 1 from public.account_deletions a where a.user_id = v_owner and a.resumed_at is null) then
      raise exception 'new row violates row-level security policy for table "%"', tg_table_name using errcode = '42501';
    end if;
    return new;
  end if;
  perform public.refuse_if_deleted(v_owner);
  return new;
end;
$$;
revoke execute on function public.refuse_deleted_account() from public, anon, authenticated;

-- Auch für Funktionen, die über den Zähler gehen: abweisen, bevor sie eine Zeile sperren.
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
drop trigger if exists a_refuse_deleted on public.health_shares;
create trigger a_refuse_deleted before insert or update on public.health_shares for each row execute function public.refuse_deleted_account('owner_id');
-- Eine Zusage aus der Zeit der Sperre gälte nach dem Weiternutzen; ein Widerruf bleibt möglich.
drop trigger if exists a_refuse_deleted on public.ai_consents;
create trigger a_refuse_deleted before insert or update on public.ai_consents for each row
  when (new.withdrawn_at is null) execute function public.refuse_deleted_account('user_id');
drop trigger if exists a_refuse_deleted on public.push_due;
create trigger a_refuse_deleted before insert or update on public.push_due for each row execute function public.refuse_deleted_account('user_id');
drop trigger if exists a_refuse_deleted on public.push_agenda;
create trigger a_refuse_deleted before insert or update on public.push_agenda for each row execute function public.refuse_deleted_account('user_id');
drop trigger if exists a_refuse_deleted on public.push_training;
create trigger a_refuse_deleted before insert or update on public.push_training for each row execute function public.refuse_deleted_account('user_id');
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

-- Nur der Dienst. `delete_account_data` ruft sie selbst; ein eigener Aufruf davor schadet nicht.
create or replace function public.begin_account_deletion(p_user_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_user_id is null then raise exception 'kein Konto angegeben' using errcode = '22004'; end if;
  perform pg_advisory_xact_lock(public.account_lock_key(p_user_id));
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

-- In derselben Transaktion wie das Löschen, als Auslöser: Mit der Konto- oder Profilzeile sind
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

-- Fassung aus 20261005100000 mit der Sperre davor. Die Löschung selbst ist unverändert.
-- Eigene Fristen: Über die Schnittstelle gälten sonst 8 Sekunden, dieselben wie für die Schreiber, auf die sie wartet. PostgREST
-- übernimmt `statement_timeout` aus der Funktion, bevor sie beginnt. Vier Anläufe passen in die Laufzeit der Edge Function.
create or replace function public.delete_account_data(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
set statement_timeout = '30s'
set lock_timeout = '30s'
as $function$
declare
  v_own integer := 0; v_managed integer := 0; v_docs integer := 0; v_series integer := 0;
  v_health integer := 0; v_shares integer := 0; v_analytics integer := 0; v_checkins integer := 0;
  v_plans integer := 0;
begin
  if p_user_id is null then
    raise exception 'kein Konto angegeben' using errcode = '22004';
  end if;

  -- Alleinige Kontosperre: laufende Schreiber sind danach fertig, neue werden abgewiesen. Dann der Zähler, dann die Zeilen.
  perform public.begin_account_deletion(p_user_id);
  perform 1 from public.sync_revisions s where s.owner_id = p_user_id for update;

  delete from public.plan_assignments where coach_id = p_user_id;
  get diagnostics v_plans = row_count;

  delete from public.athletes a
  where a.user_id is null
    and exists (select 1 from public.coach_athlete_links l where l.athlete_id = a.id and l.coach_id = p_user_id);
  get diagnostics v_managed = row_count;

  delete from public.athletes where user_id = p_user_id;
  get diagnostics v_own = row_count;

  delete from public.athlete_series where owner_id = p_user_id;
  get diagnostics v_series = row_count;

  delete from public.shared_checkins where owner_id = p_user_id;
  get diagnostics v_checkins = row_count;

  delete from public.health_erased where owner_id = p_user_id;
  delete from public.health_entries where owner_id = p_user_id;
  get diagnostics v_health = row_count;

  delete from public.health_shares where owner_id = p_user_id or coach_id = p_user_id;
  get diagnostics v_shares = row_count;

  delete from public.analytics_events
  where user_id = p_user_id
     or session_id in (select distinct session_id from public.analytics_events where user_id = p_user_id and session_id is not null);
  get diagnostics v_analytics = row_count;

  if to_regclass('public.athlete_kept') is not null then delete from public.athlete_kept where owner_id = p_user_id; end if;  -- 20261224125000
  delete from public.athlete_documents where owner_id = p_user_id;
  get diagnostics v_docs = row_count;

  delete from public.accounts where id = p_user_id;
  delete from public.profiles where id = p_user_id;

  return jsonb_build_object(
    'own_athletes', v_own, 'managed_athletes', v_managed, 'documents', v_docs,
    'series', v_series, 'health_entries', v_health, 'health_shares', v_shares,
    'analytics_events', v_analytics, 'shared_checkins', v_checkins, 'plan_assignments', v_plans
  );
end;
$function$;
revoke execute on function public.delete_account_data(uuid) from public, anon, authenticated;
grant execute on function public.delete_account_data(uuid) to service_role;

-- RÜCKBAU, vor …130000. Begonnene Löschungen verlieren ihren Schutz. Danach `delete_account_data` aus 20261005100000 und
-- `handle_new_user` aus 20261222120000 erneut ausführen.
--   do $$ declare r record; begin for r in select tgname, tgrelid::regclass as t from pg_catalog.pg_trigger where tgname in ('a0_account', 'a_refuse_deleted', 'a_refuse_deleted_update', 'accounts_data_deleted', 'profiles_data_deleted') loop execute format('drop trigger %I on %s', r.tgname, r.t); end loop; end $$;
--   drop function public.my_account_deletion(), public.my_data_deleted_at(), public.resume_account(), public.note_data_deleted(), public.clear_old_grants(uuid),
--     public.refuse_deleted_account(), public.refuse_if_deleted(uuid), public.lock_my_account(), public.begin_account_deletion(uuid), public.account_lock_key(uuid);
--   -- erst NACH dem erneuten Ausführen von handle_new_user: drop function public.ensure_account_rows(uuid, jsonb);
--   drop table public.account_deletions;
