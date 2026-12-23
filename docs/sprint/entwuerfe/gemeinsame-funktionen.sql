-- ENTWURF, nicht eingespielt, bewusst nicht unter supabase/migrations.
--
-- WOZU: Einladung (`athleteneinladung.sql`) und Rolle (`20261223100000_personal_profile.sql`) schreiben dieselben vier
-- Funktionen neu, jede ohne die Bedingungen der anderen. Wer zuletzt läuft, hebt die frühere still auf.
-- Hier steht je EINE Fassung mit beiden Bedingungen. Sie fragt zur Laufzeit, welche Tabellen es gibt, und gilt deshalb
-- vor, zwischen und nach den beiden.
--
-- WIE EINBAUEN: Diese Datei zuerst, unter eigener Nummer. In Einladung und Rolle die vier Funktionen dann ERSATZLOS
-- streichen, ebenso im Rückweg der Einladung. Solange sie dort noch stehen, muss diese Datei nach JEDER der beiden
-- noch einmal laufen. Mehrfach ausführbar. Die Auslöser am Ende brauchen in jedem Fall einen Lauf nach den Tabellen.
--
-- NICHT enthalten: Aufbewahrung Stufe 1 (Rechtsprüfung offen). Ihr Platz ist unten in `purge_expired` bezeichnet.
begin;
set local lock_timeout = '3s';

-- --- Wer einen Hinweis bekommt ------------------------------------------------------------
-- EIN Ort für die Bedingung, bisher stand sie viermal da. Über to_jsonb gelesen, weil `limited` und `notify` erst mit
-- der Einladung kommen: Fehlen sie, ist jede Verknüpfung voll, wie heute.
create or replace function public.activity_recipients(p_owner uuid)
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select l.coach_id
    from public.athletes a
    join public.coach_athlete_links l on l.athlete_id = a.id
   where a.user_id = p_owner and a.archived_at is null and l.status = 'active' and l.coach_id <> p_owner
     and (not coalesce((to_jsonb(l) ->> 'limited')::boolean, false) or coalesce((to_jsonb(l) ->> 'notify')::boolean, false))
     and coalesce((select p.notify_coach from public.push_prefs p where p.user_id = p_owner), true)
$$;
revoke execute on function public.activity_recipients(uuid) from public, anon, authenticated;

-- Im Teambestand eines Kontos mit abgetrenntem eigenem Profil liegen nur betreute Personen: deren Einträge sind keine
-- Aktivität des Inhabers. Verschachtelt, weil PL/pgSQL eine Anweisung erst plant, wenn sie erreicht wird.
create or replace function public.only_managed_in_pool(p_owner uuid)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
begin
  if to_regclass('public.personal_documents') is null then return false; end if;
  return exists (select 1 from public.personal_documents p where p.owner_id = p_owner);
end;
$$;
revoke execute on function public.only_managed_in_pool(uuid) from public, anon, authenticated;

create or replace function public.push_activity_document()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  n_new integer := case when jsonb_typeof(new.document -> 'results') = 'array' then jsonb_array_length(new.document -> 'results') else 0 end;
  n_old integer := case when jsonb_typeof(old.document -> 'results') = 'array' then jsonb_array_length(old.document -> 'results') else 0 end;
begin
  if n_new <= n_old or n_new - n_old > 20 then return null; end if;
  if tg_table_name = 'athlete_documents' and public.only_managed_in_pool(new.owner_id) then return null; end if;
  insert into public.push_events (kind, athlete_user, coach_id)
  select 'result', new.owner_id, r from public.activity_recipients(new.owner_id) r;
  return null;
end;
$$;
revoke all on function public.push_activity_document() from public, anon, authenticated;

create or replace function public.push_activity_series()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.kind not in ('diary', 'workout') or new.deleted_at is not null or new.day < current_date - 2 then return null; end if;
  if tg_table_name = 'athlete_series' and public.only_managed_in_pool(new.owner_id) then return null; end if;
  insert into public.push_events (kind, athlete_user, coach_id)
  select 'entry', new.owner_id, r from public.activity_recipients(new.owner_id) r;
  return null;
end;
$$;
revoke all on function public.push_activity_series() from public, anon, authenticated;

-- --- Aufbewahrung ---------------------------------------------------------------------------
-- Wie 20261011100000_document_tombstones.sql, dazu der persönliche Bestand. Einladungen räumt ihr eigener Zeitplan.
create or replace function public.purge_expired()
returns jsonb
language plpgsql security definer set search_path = 'public', 'pg_temp'
as $$
declare
  v_events integer; v_invites integer; v_links integer; v_orphans integer; v_tombstones integer;
  v_health integer; v_shares integer; v_analytics integer; v_documents integer;
begin
  delete from public.security_events where occurred_at < now() - interval '365 days';
  get diagnostics v_events = row_count;

  delete from public.athlete_invitations where accepted_at is null and expires_at < now() - interval '30 days';
  get diagnostics v_invites = row_count;

  delete from public.athlete_series where deleted_at is not null and deleted_at < now() - interval '90 days';
  get diagnostics v_tombstones = row_count;

  if to_regclass('public.moved_profiles') is null then
    delete from public.athlete_documents where deleted_at is not null and deleted_at < now() - interval '90 days';
    get diagnostics v_documents = row_count;
  else
    -- Löschvermerke übernommener Profile bleiben an beiden Orten: ohne sie legte ein altes Gerät das Profil neu an.
    delete from public.athlete_documents d
     where d.deleted_at is not null and d.deleted_at < now() - interval '90 days'
       and not exists (select 1 from public.moved_profiles m where m.owner_id = d.owner_id and m.athlete_id = d.athlete_id);
    get diagnostics v_documents = row_count;
    delete from public.personal_series where deleted_at is not null and deleted_at < now() - interval '90 days';
    delete from public.personal_documents d
     where d.deleted_at is not null and d.deleted_at < now() - interval '90 days'
       and not exists (select 1 from public.moved_profiles m where m.owner_id = d.owner_id and m.moved_to = d.athlete_id);
  end if;

  -- Hierher gehört Stufe 1 aus docs/sprint/AUFBEWAHRUNG-90-TAGE.md, sobald sie freigegeben ist. ACHTUNG: Sie muss VOR
  -- dem Räumen der Dokumente stehen, sonst findet sie die gelöschte Person nicht mehr; dann nach oben ziehen.
  delete from public.health_entries where deleted_at is not null and deleted_at < now() - interval '90 days';
  get diagnostics v_health = row_count;

  delete from public.health_shares s
   where not exists (
     select 1 from public.coach_athlete_links l join public.athletes a on a.id = l.athlete_id
      where l.coach_id = s.coach_id and a.user_id = s.owner_id and l.status = 'active' and l.revoked_at is null);
  get diagnostics v_shares = row_count;

  -- Nutzungsereignisse: 90 Tage, wie in der Datenschutzerklärung zugesagt.
  delete from public.analytics_events where created_at < now() - interval '90 days';
  get diagnostics v_analytics = row_count;

  delete from public.coach_athlete_links where status = 'revoked' and revoked_at is not null and revoked_at < now() - interval '90 days';
  get diagnostics v_links = row_count;

  v_orphans := public.purge_orphaned_athletes();

  return jsonb_build_object(
    'security_events', v_events, 'athlete_invitations', v_invites, 'coach_athlete_links', v_links,
    'orphaned_athletes', v_orphans, 'series_tombstones', v_tombstones, 'document_tombstones', v_documents,
    'health_tombstones', v_health, 'health_shares', v_shares, 'analytics_events', v_analytics);
end;
$$;
revoke execute on function public.purge_expired() from public, anon, authenticated;

-- --- Kontolöschung ----------------------------------------------------------------------------
-- Wie 20261005100000_plan_assignments.sql, dazu persönlicher Bestand und Einladungen. Die Reihenfolge bleibt.
create or replace function public.delete_account_data(p_user_id uuid)
returns jsonb
language plpgsql security definer set search_path = 'public', 'pg_temp'
as $$
declare
  v_own integer := 0; v_managed integer := 0; v_docs integer := 0; v_series integer := 0; v_health integer := 0;
  v_shares integer := 0; v_analytics integer := 0; v_checkins integer := 0; v_plans integer := 0;
  v_personal integer := 0; v_invites integer := 0;
begin
  if p_user_id is null then
    raise exception 'kein Konto angegeben' using errcode = '22004';
  end if;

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

  delete from public.health_entries where owner_id = p_user_id;
  get diagnostics v_health = row_count;

  delete from public.health_shares where owner_id = p_user_id or coach_id = p_user_id;
  get diagnostics v_shares = row_count;

  delete from public.analytics_events
   where user_id = p_user_id
      or session_id in (select distinct session_id from public.analytics_events where user_id = p_user_id and session_id is not null);
  get diagnostics v_analytics = row_count;

  delete from public.athlete_documents where owner_id = p_user_id;
  get diagnostics v_docs = row_count;

  if to_regclass('public.personal_documents') is not null then
    delete from public.personal_series where owner_id = p_user_id;
    delete from public.personal_documents where owner_id = p_user_id;
    get diagnostics v_personal = row_count;
    delete from public.personal_sync_revisions where owner_id = p_user_id;
    delete from public.moved_profiles where owner_id = p_user_id;
    -- Ein Widerruf bleibt wie in `sensitive_consents`: andere Geräte räumen erst, wenn sie ihn sehen. Er geht mit dem Konto.
    delete from public.sensitive_consent_scopes where user_id = p_user_id and withdrawn_at is null;
  end if;

  if to_regclass('public.coach_invites') is not null then
    -- Auch die angenommenen, auf beiden Seiten: Sie tragen die Kennung einer Person aus dem Bestand des Trainers.
    delete from public.coach_invites where coach_id = p_user_id or accepted_by = p_user_id;
    get diagnostics v_invites = row_count;
    delete from public.coach_invite_attempts where user_id = p_user_id;
  end if;

  delete from public.accounts where id = p_user_id;
  delete from public.profiles where id = p_user_id;

  return jsonb_build_object(
    'own_athletes', v_own, 'managed_athletes', v_managed, 'documents', v_docs, 'series', v_series,
    'health_entries', v_health, 'health_shares', v_shares, 'analytics_events', v_analytics,
    'shared_checkins', v_checkins, 'plan_assignments', v_plans, 'personal_documents', v_personal, 'coach_invites', v_invites);
end;
$$;
revoke execute on function public.delete_account_data(uuid) from public, anon, authenticated;

-- --- Löschschutz aus B für die neuen Tabellen -------------------------------------------------------
-- Ohne ihn schreibt ein zweites Gerät nach der Kontolöschung sein eigenes Profil zurück. Nur, wo beides da ist.
do $$
declare r record;
begin
  if to_regprocedure('public.refuse_deleted_account()') is null then return; end if;
  for r in select * from (values ('personal_documents', 'owner_id'), ('personal_series', 'owner_id'), ('coach_invites', 'coach_id')) t(tab, col) loop
    if to_regclass('public.' || r.tab) is null then continue; end if;
    execute format('drop trigger if exists a_refuse_deleted on public.%I', r.tab);
    execute format('create trigger a_refuse_deleted before insert or update on public.%I for each row execute function public.refuse_deleted_account(%L)', r.tab, r.col);
  end loop;
  -- Wie bei `sync_revisions` in B: `push_personal_series` sperrt den Zähler zuerst, davor muss die Kontosperre kommen.
  if to_regclass('public.personal_sync_revisions') is not null then
    drop trigger if exists a_refuse_deleted on public.personal_sync_revisions;
    create trigger a_refuse_deleted before insert on public.personal_sync_revisions for each row
      when (auth.uid() is not null) execute function public.refuse_deleted_account('owner_id');
  end if;
end;
$$;

commit;

-- RÜCKWEG: die vier Funktionen aus 20260930100000, 20261011100000 und 20261005100000 wieder ausführen, dann
--   drop function public.activity_recipients(uuid), public.only_managed_in_pool(uuid);
--   die Auslöser a_refuse_deleted an den vier Tabellen entfernen.
