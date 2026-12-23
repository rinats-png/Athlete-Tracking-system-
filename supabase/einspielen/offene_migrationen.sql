-- =============================================================================
-- KYDON: offene Migrationen in einer Datei (für den SQL-Editor in Supabase)
--
-- Reihenfolge ist wichtig und hier schon richtig. Erzeugt mit
-- scripts/buildSqlBundle.mjs aus den Einzeldateien in supabase/migrations/.
-- Nicht von Hand ändern: die Einzeldateien sind die Quelle.
--
-- Enthalten:
--   20261013110000_revoke_truncate_delete.sql
--   20261222100000_sync_revisions.sql
--   20261222110000_new_user_identity.sql
--   20261222120000_account_both.sql
--   20261222130000_consent_cleared.sql
--   20261223100000_personal_profile.sql
--
-- EINMAL ausführen. Alles läuft in EINER Transaktion: schlägt ein Schritt
-- fehl, wird nichts übernommen — dann die Fehlermeldung weitergeben, nicht
-- erneut starten. Voraussetzung: pg_cron, pg_net und der Vault-Eintrag
-- push_cron_secret sind eingerichtet (siehe docs/push.md).
-- =============================================================================

begin;

-- ########## 20261013110000_revoke_truncate_delete.sql ##########

-- =============================================================================
-- Unnötige Tabellenrechte entziehen: TRUNCATE überall, DELETE ohne Löschregel
--
-- WARUM: Supabase gibt `anon` und `authenticated` auf jeder neuen Tabelle im
-- Schema public standardmässig ALLE Rechte. Die Zeilenregeln (RLS) halten
-- Lesen, Schreiben und Löschen trotzdem dicht — TRUNCATE aber umgeht RLS
-- vollständig. Über die App-Schnittstelle (PostgREST) ist TRUNCATE nicht
-- erreichbar; ein Recht, das niemand braucht, gehört trotzdem nicht vergeben
-- (Live-Audit 13.10.2026, alle 37 Tabellen betroffen).
--
-- WAS GENAU:
--   1. TRUNCATE: entzogen für anon und authenticated, auf allen Tabellen.
--   2. DELETE für anon: entzogen, auf allen Tabellen. Jede Löschregel im
--      Projekt gilt nur für `authenticated` (geprüft am 13.10.2026).
--   3. DELETE für authenticated: entzogen auf den Tabellen OHNE Löschregel.
--      Dort hat RLS jedes Löschen ohnehin auf null Zeilen gesetzt; jetzt
--      sagt die Datenbank es ausdrücklich. Die App löscht in keiner dieser
--      Tabellen (Suche im Code); die Funktionen, die dort löschen
--      (leave_team, purge_expired, delete_account_data …), laufen als
--      Eigentümer (security definer) und behalten ihr Recht. service_role
--      (Edge Functions) ist nicht betroffen.
--   4. Standardrechte für künftige Tabellen: kein TRUNCATE für anon und
--      authenticated, kein DELETE für anon. Wer eine Tabelle mit Löschregel
--      anlegt, braucht nichts zu tun — DELETE für authenticated bleibt Vorgabe.
--
-- Mehrfach ausführbar: REVOKE auf ein nicht vergebenes Recht ist kein Fehler.
-- =============================================================================

do $$
declare
  t record;
begin
  for t in
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p')
  loop
    execute format('revoke truncate on table public.%I from anon, authenticated', t.relname);
    execute format('revoke delete on table public.%I from anon', t.relname);
  end loop;
end
$$;

-- Tabellen ohne Löschregel: angemeldete Nutzer löschen hier nichts.
revoke delete on table
  public.ai_consents,
  public.coach_usage,
  public.entitlements,
  public.performance_norms,
  public.plan_assignment_results,
  public.plan_assignments,
  public.profiles,
  public.security_events,
  public.sensitive_consents,
  public.team_invites,
  public.team_members,
  public.teams
from authenticated;

-- Künftige Tabellen (angelegt von postgres, wie alle Migrationen hier).
alter default privileges for role postgres in schema public revoke truncate on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke delete on tables from anon;

-- ########## 20261222100000_sync_revisions.sql ##########

-- =============================================================================
-- Serverseitige Revisionen für den Abgleich (22.12.2026)
--
-- DAS PROBLEM: Bis heute entschied bei den Zeitreihen die Uhr des Geräts, wer
-- «jünger» ist. Eine Uhr, die vorgeht, gewann jeden Streit, und der Abgleich
-- überschrieb still, was auf dem anderen Gerät stand. Der Lesestand hing an
-- `updated_at`; der trägt den BEGINN der Transaktion — eine Zeile, die später
-- sichtbar wird, konnte vor dem Lesestand liegen und wurde nie geholt.
--
-- WIE ES JETZT GEHT: Jeder Bestand hat EINEN Zähler (`sync_revisions`). Jeder
-- Schreibvorgang an einem Dokument oder einer Zeitreihen-Zeile bekommt im
-- Trigger die nächste Nummer. Die Zählerzeile bleibt bis zum Ende der
-- Transaktion gesperrt: die Reihenfolge der Nummern ist die Reihenfolge, in
-- der die Änderungen sichtbar werden. Geräte lesen «alles über Nummer N» und
-- schreiben nur gegen die Nummer, die sie kennen.
--
-- ALTE APP-FASSUNGEN schreiben weiter wie bisher; ihre Zeilen bekommen
-- ebenfalls Nummern. Diese Migration gehört VOR die App-Auslieferung.
--
-- Mehrfach ausführbar.
-- =============================================================================

create table if not exists public.sync_revisions (
  owner_id       uuid primary key references auth.users (id) on delete cascade,
  revision       bigint not null default 0,
  -- Höchste Nummer, deren Zeile endgültig entfernt wurde (Aufbewahrungsfrist
  -- der Grabsteine). Ein Gerät, das nur bis davor gelesen hat, liest alles neu.
  purged_through bigint not null default 0
);

comment on table public.sync_revisions is
  'Ein Revisionszähler je Bestand. Geschrieben nur von den Triggern an athlete_documents und athlete_series.';

alter table public.sync_revisions enable row level security;

drop policy if exists sync_revisions_select_pool on public.sync_revisions;
create policy sync_revisions_select_pool on public.sync_revisions
  for select to authenticated using (public.can_use_pool(owner_id));

revoke all on table public.sync_revisions from anon;
revoke insert, update, delete, truncate on table public.sync_revisions from authenticated;
grant select on table public.sync_revisions to authenticated;

alter table public.athlete_documents add column if not exists revision bigint not null default 0;
alter table public.athlete_series    add column if not exists revision bigint not null default 0;
-- Mit welcher Bestandsfassung der Eintrag geschrieben wurde. 0 = von einer
-- App vor dieser Migration. Eine ältere App rührt neuere Einträge nicht an.
alter table public.athlete_series    add column if not exists schema_version integer not null default 0;

-- --- Bestehende Zeilen nummerieren, ohne `updated_at` zu berühren ---------------

alter table public.athlete_documents disable trigger user;
alter table public.athlete_series    disable trigger user;

with numbered as (
  select owner_id, athlete_id,
         row_number() over (partition by owner_id order by updated_at, athlete_id)
           + coalesce((select s.revision from public.sync_revisions s where s.owner_id = d.owner_id), 0) as n
  from public.athlete_documents d
  where revision = 0
)
update public.athlete_documents d set revision = numbered.n
from numbered
where d.owner_id = numbered.owner_id and d.athlete_id = numbered.athlete_id;

with top as (
  select owner_id, max(revision) as m from public.athlete_documents group by owner_id
), numbered as (
  select r.owner_id, r.athlete_id, r.kind, r.entry_id,
         row_number() over (partition by r.owner_id order by r.updated_at, r.athlete_id, r.kind, r.entry_id)
           + greatest(
               coalesce((select t.m from top t where t.owner_id = r.owner_id), 0),
               coalesce((select s.revision from public.sync_revisions s where s.owner_id = r.owner_id), 0)
             ) as n
  from public.athlete_series r
  where r.revision = 0
)
update public.athlete_series r set revision = numbered.n
from numbered
where r.owner_id = numbered.owner_id and r.athlete_id = numbered.athlete_id
  and r.kind = numbered.kind and r.entry_id = numbered.entry_id;

insert into public.sync_revisions (owner_id, revision)
select owner_id, max(revision) from (
  select owner_id, revision from public.athlete_documents
  union all
  select owner_id, revision from public.athlete_series
) a
group by owner_id
on conflict (owner_id) do update set revision = greatest(public.sync_revisions.revision, excluded.revision);

alter table public.athlete_documents enable trigger user;
alter table public.athlete_series    enable trigger user;

create index if not exists athlete_series_owner_revision_idx on public.athlete_series (owner_id, revision);

-- --- Nummer vergeben --------------------------------------------------------------
--
-- Der Name beginnt mit `…_revision`: Trigger laufen alphabetisch, dieser also
-- VOR `…_tombstone`. Ein mitgeschickter Wert zählt nicht.

create or replace function public.assign_sync_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.sync_revisions as s (owner_id, revision)
  values (new.owner_id, 1)
  on conflict (owner_id) do update set revision = s.revision + 1
  returning s.revision into new.revision;
  return new;
end;
$$;

revoke execute on function public.assign_sync_revision() from public, anon, authenticated;

drop trigger if exists athlete_documents_revision on public.athlete_documents;
create trigger athlete_documents_revision before insert or update on public.athlete_documents
  for each row execute function public.assign_sync_revision();

drop trigger if exists athlete_series_revision on public.athlete_series;
create trigger athlete_series_revision before insert or update on public.athlete_series
  for each row execute function public.assign_sync_revision();

-- --- Endgültig Entferntes merken ---------------------------------------------------

create or replace function public.note_sync_purge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.sync_revisions s
     set purged_through = greatest(s.purged_through, old.revision)
   where s.owner_id = old.owner_id;
  return null;
end;
$$;

revoke execute on function public.note_sync_purge() from public, anon, authenticated;

drop trigger if exists athlete_documents_purged on public.athlete_documents;
create trigger athlete_documents_purged after delete on public.athlete_documents
  for each row execute function public.note_sync_purge();

drop trigger if exists athlete_series_purged on public.athlete_series;
create trigger athlete_series_purged after delete on public.athlete_series
  for each row execute function public.note_sync_purge();

-- --- Zeitreihen schreiben: je Zeile Vergleich-und-Setze ----------------------------
--
-- Die Sperre zuerst, dann die Zeilen: zwei Geräte, die dieselben Zeilen in
-- verschiedener Reihenfolge schreiben, warten aufeinander statt sich zu
-- verklemmen. Sperren darf nur, wer im Bestand arbeiten darf.

create or replace function public.lock_sync_revision(p_owner uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.can_use_pool(p_owner) is not true then
    raise exception 'kein Zugriff auf diesen Bestand' using errcode = '42501';
  end if;
  insert into public.sync_revisions (owner_id) values (p_owner) on conflict (owner_id) do nothing;
  perform 1 from public.sync_revisions s where s.owner_id = p_owner for update;
end;
$$;

revoke execute on function public.lock_sync_revision(uuid) from public, anon;
grant execute on function public.lock_sync_revision(uuid) to authenticated;

-- Eingang je Zeile: athlete_id, kind, entry_id, day, payload, deleted,
--   expected (Nummer, die das Gerät kennt; null = kennt keine), device_id,
--   schema_version.
-- Ausgang je Zeile, in derselben Reihenfolge: status und revision.
--   ok        geschrieben
--   same      steht schon genau so da (Wiederholung nach verlorener Antwort)
--   conflict  dort steht etwas, das dieses Gerät nicht kennt; nicht geschrieben
--   gone      die Zeile oder der ganze Athlet ist dort gelöscht; nicht geschrieben
create or replace function public.push_series(p_owner uuid, p_rows jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row jsonb;
  v_cur public.athlete_series%rowtype;
  v_found boolean;
  v_deleted boolean;
  v_expected bigint;
  v_payload jsonb;
  v_revision bigint;
  v_status text;
  v_out jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) > 500 then
    raise exception 'höchstens 500 Zeilen je Aufruf' using errcode = '22023';
  end if;
  perform public.lock_sync_revision(p_owner);

  for v_row in select value from jsonb_array_elements(p_rows) loop
    v_deleted := coalesce((v_row ->> 'deleted')::boolean, false);
    v_expected := (v_row ->> 'expected')::bigint;
    v_payload := case when v_deleted then '{}'::jsonb else v_row -> 'payload' end;
    v_revision := null;

    select * into v_cur from public.athlete_series s
     where s.owner_id = p_owner and s.athlete_id = v_row ->> 'athlete_id'
       and s.kind = v_row ->> 'kind' and s.entry_id = v_row ->> 'entry_id'
     for update;
    v_found := found;

    if v_found and v_deleted and v_cur.deleted_at is not null then
      v_status := 'same';
      v_revision := v_cur.revision;
    elsif v_found and not v_deleted and v_cur.deleted_at is null and v_cur.payload = v_payload then
      v_status := 'same';
      v_revision := v_cur.revision;
    elsif not v_deleted and exists (
      select 1 from public.athlete_documents d
       where d.owner_id = p_owner and d.athlete_id = v_row ->> 'athlete_id' and d.deleted_at is not null
    ) then
      v_status := 'gone';
    elsif not v_found then
      if v_deleted then
        v_status := 'same';
      elsif v_expected is not null then
        v_status := 'gone';
      else
        insert into public.athlete_series (owner_id, athlete_id, kind, entry_id, day, payload, device_id, schema_version)
        values (p_owner, v_row ->> 'athlete_id', v_row ->> 'kind', v_row ->> 'entry_id', (v_row ->> 'day')::date,
                v_payload, coalesce(v_row ->> 'device_id', ''), coalesce((v_row ->> 'schema_version')::integer, 0))
        returning revision into v_revision;
        v_status := 'ok';
      end if;
    elsif v_expected is distinct from v_cur.revision then
      v_status := 'conflict';
      v_revision := v_cur.revision;
    else
      update public.athlete_series s
         set day = case when v_deleted then s.day else (v_row ->> 'day')::date end,
             payload = v_payload,
             device_id = coalesce(v_row ->> 'device_id', ''),
             schema_version = coalesce((v_row ->> 'schema_version')::integer, 0),
             deleted_at = case when v_deleted then now() else null end
       where s.owner_id = p_owner and s.athlete_id = v_cur.athlete_id
         and s.kind = v_cur.kind and s.entry_id = v_cur.entry_id
      returning revision into v_revision;
      v_status := 'ok';
    end if;

    v_out := v_out || jsonb_build_object('status', v_status, 'revision', v_revision);
  end loop;
  return v_out;
end;
$$;

revoke execute on function public.push_series(uuid, jsonb) from public, anon;
grant execute on function public.push_series(uuid, jsonb) to authenticated;

-- ########## 20261222110000_new_user_identity.sql ##########

-- =============================================================================
-- Neue Konten bekommen wieder ihre Zeilen in `profiles` und `athletes` (22.12.2026)
--
-- DAS PROBLEM (gefunden am lokalen Supabase): `20260906_baseline_core.sql` hat
-- `handle_new_user` durch eine Fassung ersetzt, die nur noch `accounts` füllt.
-- `profiles` und `athletes` (20260829120100_identity.sql) blieben für jedes
-- danach angelegte Konto leer. An ihnen hängen Trainer-Verknüpfung
-- (`coach_athlete_links`), Planzuweisung, geteilte Check-ins und
-- Gesundheitsfreigabe: ohne Zeile sind sie für das Konto nicht erreichbar.
--
-- WAS DIESE MIGRATION TUT: die Registrierung legt alle drei Zeilen an, und
-- bestehende Konten bekommen, was ihnen fehlt. Vorhandene Zeilen bleiben, wie
-- sie sind. Zugriffsregeln ändern sich nicht. Eine Verknüpfung entsteht dadurch
-- NICHT: sie bleibt eine Anfrage, die der Athlet annimmt.
--
-- Der Name kommt aus der Registrierung. Aus der E-Mail wird nichts abgeleitet:
-- eine Verknüpfung zeigte sie sonst dem Trainer.
--
-- Mehrfach ausführbar.
-- =============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name  text := left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 120);
  v_coach boolean := coalesce(new.raw_user_meta_data ->> 'role', '') = 'coach';
begin
  insert into public.accounts (id, display_name, role, plan_id)
  values (new.id, v_name, case when v_coach then 'coach' else 'athlete' end, nullif(new.raw_user_meta_data ->> 'plan_id', ''))
  on conflict (id) do nothing;

  insert into public.profiles (id, display_name, is_coach)
  values (new.id, v_name, v_coach)
  on conflict (id) do nothing;

  insert into public.athletes (user_id, created_by, first_name)
  values (new.id, new.id, v_name)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- --- Bestehende Konten nachtragen ----------------------------------------------

insert into public.profiles (id, display_name, is_coach)
select u.id, coalesce(a.display_name, ''), coalesce(a.role = 'coach', false)
from auth.users u
left join public.accounts a on a.id = u.id
on conflict (id) do nothing;

insert into public.athletes (user_id, created_by, first_name)
select u.id, u.id, coalesce(a.display_name, '')
from auth.users u
left join public.accounts a on a.id = u.id
on conflict (user_id) do nothing;

-- ########## 20261222120000_account_both.sql ##########

-- =============================================================================
-- Rolle «Beides»: ein Konto, Athleten- und Trainerbereich (22.12.2026)
--
-- «Beides» ist ein Trainerkonto, dessen Inhaber sich auch selbst testet.
-- `role` bleibt 'coach' — Stufen, Team und AV-Vertrag hängen daran —, dazu
-- kommt `self_testing`. Ein weiteres Gerät liest beides beim Anmelden.
--
-- WAS SICH NICHT ÄNDERT: Es entsteht keine Verknüpfung, keine Freigabe und
-- keine neue Zugriffsregel. Die Kontozeile liest und schreibt nur ihr Inhaber.
-- Wer im Team den Bestand des Inhabers sieht, bleibt wie zuvor geregelt
-- (20260925110000_teams.sql); das eigene Profil liegt in diesem Bestand, und
-- die App sagt das vor jeder Einladung (docs/sprint/OFFEN-ROLLE.md).
--
-- WAS DAZUKOMMT: Das eigene Profil eines solchen Kontos zählt in der
-- Trainerstufe nicht als betreuter Athlet.
--
-- Die App läuft auch ohne diese Migration: sie liest und schreibt dann nur
-- `role` und holt das Speichern später nach.
--
-- Mehrfach ausführbar.
-- =============================================================================

-- Beim ersten Einspielen: wer sich inzwischen mit «Beides» registriert hat,
-- trägt das in den Anmelde-Metadaten. Nur einmal — sonst setzte ein zweiter
-- Lauf eine seither abgewählte Rolle wieder.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'accounts' and column_name = 'self_testing'
  ) then
    alter table public.accounts add column self_testing boolean not null default false;
    update public.accounts a
       set self_testing = true
      from auth.users u
     where u.id = a.id and a.role = 'coach' and u.raw_user_meta_data ->> 'self_testing' = 'true';
  end if;
end;
$$;

alter table public.accounts drop constraint if exists accounts_self_testing_coach;
alter table public.accounts add constraint accounts_self_testing_coach
  check (not self_testing or role = 'coach');

comment on column public.accounts.self_testing is
  'Trainerkonto, das auch sich selbst testet («Beides»). Gibt nichts frei.';

-- --- Zugriff: nur die eigene Kontozeile ---------------------------------------

alter table public.accounts enable row level security;

drop policy if exists accounts_select_own on public.accounts;
create policy accounts_select_own on public.accounts
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists accounts_insert_own on public.accounts;
create policy accounts_insert_own on public.accounts
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists accounts_update_own on public.accounts;
create policy accounts_update_own on public.accounts
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- --- Registrierung ------------------------------------------------------------
-- Wie 20261222110000_new_user_identity.sql, dazu `self_testing`.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name  text := left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 120);
  v_coach boolean := coalesce(new.raw_user_meta_data ->> 'role', '') = 'coach';
  v_self  boolean := coalesce(new.raw_user_meta_data ->> 'self_testing', '') = 'true';
begin
  insert into public.accounts (id, display_name, role, plan_id, self_testing)
  values (new.id, v_name, case when v_coach then 'coach' else 'athlete' end, nullif(new.raw_user_meta_data ->> 'plan_id', ''), v_coach and v_self)
  on conflict (id) do nothing;

  insert into public.profiles (id, display_name, is_coach)
  values (new.id, v_name, v_coach)
  on conflict (id) do nothing;

  insert into public.athletes (user_id, created_by, first_name)
  values (new.id, new.id, v_name)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- --- Stufenzählung ------------------------------------------------------------
-- Wie in 20260925110000_teams.sql; bei «Beides» ohne das eigene Profil
-- (dieselbe Regel wie isOwnProfile() in src/domain/athleteName.ts).

create or replace function public.pool_measured_count(p_owner uuid, p_since timestamptz)
returns integer
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select count(*)::int
  from public.athlete_documents d
  where d.owner_id = p_owner
    and not (
      exists (select 1 from public.accounts a where a.id = p_owner and a.self_testing)
      and coalesce(d.document ->> 'isSelf', case when d.athlete_id = 'athlete-1' then 'true' else 'false' end) = 'true'
      and btrim(coalesce(d.document ->> 'name', '')) = ''
    )
    and exists (
      select 1
      from jsonb_array_elements(
        case when jsonb_typeof(d.document -> 'results') = 'array' then d.document -> 'results' else '[]'::jsonb end
      ) r
      where public.safe_timestamptz(r ->> 'performedAt') >= p_since
        and public.safe_timestamptz(r ->> 'performedAt') <= now()
    );
$$;

revoke execute on function public.pool_measured_count(uuid, timestamptz) from public, anon, authenticated;

-- ########## 20261222130000_consent_cleared.sql ##########

-- =============================================================================
-- Widerruf: für welchen ist der eigene Bestand geräumt?
--
-- WARUM: Nach einem Widerruf räumt die App die gesundheitsnahen Angaben aus dem
-- eigenen Bestand (docs/datenschutz-art9-abgleich.md). Bisher merkte sich jedes
-- GERÄT, ob es geräumt hat. Ein zweites Gerät desselben Kontos räumte deshalb
-- später noch einmal — und löschte dabei, was ein Trainer mit eigener gültiger
-- Einwilligung inzwischen eingetragen hatte. Geräumt wird je WIDERRUF, nicht je
-- Gerät; merken kann sich das nur der Server.
--
-- WAS: eine Spalte am bestehenden Nachweis. Sie trägt den Wert von
-- `withdrawn_at`, für den das Räumen abgeschlossen ist. Eine neue Einwilligung
-- und ein neuer Widerruf haben einen neuen Zeitpunkt; dann wird wieder geräumt.
--
-- RECHTE: unverändert. Zeilenregeln und Tabellenrechte aus
-- 20261013100000_sensitive_consents.sql gelten für die ganze Zeile: jeder liest
-- und ändert nur die eigene.
--
-- Reihenfolge: VOR die App-Auslieferung. Ohne die Spalte arbeitet die App wie
-- bisher (geräumt je Gerät) und meldet keinen Fehler.
-- =============================================================================

alter table public.sensitive_consents
  add column if not exists cleared_withdrawal timestamptz;

comment on column public.sensitive_consents.cleared_withdrawal is
  'Der Widerruf (Wert von withdrawn_at), für den die App den eigenen Bestand von gesundheitsnahen Angaben geräumt hat.';

-- ########## 20261223100000_personal_profile.sql ##########

-- =============================================================================
-- Eigenes Profil getrennt vom Teambestand (22.12.2026)
--
-- Entwurf und Begründung: docs/sprint/ROLLE-BEIDES-ENTWURF.md.
--
-- `athlete_documents` und `athlete_series` eines Trainers sind der Teambestand:
-- can_use_pool() öffnet sie allen Mitgliedern. Das eigene Profil des Trainers
-- zieht hier in EIGENE Tabellen, auf die nur das Konto selbst zugreift. Keine
-- Regel und keine Funktion für persönliche Daten ruft can_use_pool() auf.
--
-- WAS SICH NICHT ÄNDERT: Diese Migration verschiebt nichts. Ein Profil zieht nur
-- um, wenn sein Inhaber claim_own_profile() auslöst. Freischaltungen, Preise und
-- die Regeln am Teambestand bleiben.
--
-- Mehrfach ausführbar.
-- =============================================================================

-- --- Tabellen -------------------------------------------------------------------

create table if not exists public.personal_documents (
  owner_id       uuid not null references auth.users (id) on delete cascade,
  athlete_id     text not null,
  schema_version integer not null,
  document       jsonb not null,
  device_id      text not null default '',
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz,
  revision       bigint not null default 0,
  primary key (owner_id, athlete_id),
  constraint personal_documents_id check (athlete_id ~ '^own-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  constraint personal_documents_is_object check (jsonb_typeof(document) = 'object'),
  constraint personal_documents_size check (pg_column_size(document) <= 8 * 1024 * 1024),
  constraint personal_documents_version_range check (schema_version between 1 and 999)
);
comment on table public.personal_documents is
  'Das eigene Profil eines Kontos, ausserhalb des Teambestands. Nur das Konto selbst liest und schreibt.';

-- Ein Konto, ein eigenes Profil: betreute Personen gehören in den Teambestand,
-- wo die Trainerstufe sie zählt.
create unique index if not exists personal_documents_one_live on public.personal_documents (owner_id) where deleted_at is null;

create table if not exists public.personal_series (
  owner_id       uuid not null references auth.users (id) on delete cascade,
  athlete_id     text not null,
  kind           text not null,
  entry_id       text not null,
  day            date not null,
  payload        jsonb not null,
  device_id      text not null default '',
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz,
  revision       bigint not null default 0,
  schema_version integer not null default 0,
  primary key (owner_id, athlete_id, kind, entry_id),
  constraint personal_series_id check (athlete_id ~ '^own-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and char_length(entry_id) between 1 and 80),
  constraint personal_series_kind check (kind in ('diary', 'workout', 'decision', 'meal')),
  constraint personal_series_is_object check (jsonb_typeof(payload) = 'object'),
  constraint personal_series_size check (pg_column_size(payload) <= 256 * 1024)
);
comment on table public.personal_series is
  'Tagebuch, Training, Entscheidungen und Mahlzeiten des eigenen Profils. Schreiben nur über push_personal_series().';
create index if not exists personal_series_owner_revision_idx on public.personal_series (owner_id, revision);

create table if not exists public.personal_sync_revisions (
  owner_id       uuid primary key references auth.users (id) on delete cascade,
  revision       bigint not null default 0,
  purged_through bigint not null default 0
);
comment on table public.personal_sync_revisions is
  'Revisionszähler des eigenen Profils. Getrennt vom Teambestand, damit Mitglieder dort keine Aktivität ablesen.';

create table if not exists public.moved_profiles (
  owner_id   uuid not null references auth.users (id) on delete cascade,
  athlete_id text not null,
  -- «Angelegt am» des Profils: `athlete-1` heisst in jedem Bestand gleich, erst
  -- beides zusammen meint eine bestimmte Person.
  created_at text not null,
  moved_to   text not null,
  moved_at   timestamptz not null default now(),
  primary key (owner_id, athlete_id, created_at)
);
comment on table public.moved_profiles is
  'Welches Profil aus dem Teambestand zum eigenen wurde. Geschrieben nur von claim_own_profile().';

create table if not exists public.sensitive_consent_scopes (
  user_id       uuid not null references auth.users (id) on delete cascade,
  scope         text not null,
  version       text not null,
  granted_at    timestamptz not null default now(),
  withdrawn_at  timestamptz,
  age_confirmed boolean not null default false,
  updated_at    timestamptz not null default now(),
  primary key (user_id, scope),
  constraint sensitive_consent_scopes_scope check (scope in ('own', 'managed')),
  constraint sensitive_consent_scopes_version_len check (char_length(version) between 1 and 20)
);
comment on table public.sensitive_consent_scopes is
  'Einwilligung in den Abgleich gesundheitsnaher Angaben, getrennt nach eigenen (own) und betreuten (managed) Daten. Geschrieben nur von set_sensitive_consent().';

-- --- Zugriff: nur das eigene Konto ------------------------------------------------

alter table public.personal_documents       enable row level security;
alter table public.personal_series          enable row level security;
alter table public.personal_sync_revisions  enable row level security;
alter table public.moved_profiles           enable row level security;
alter table public.sensitive_consent_scopes enable row level security;

revoke all on table public.personal_documents, public.personal_series, public.personal_sync_revisions,
  public.moved_profiles, public.sensitive_consent_scopes from anon, authenticated;
grant select, insert, update on table public.personal_documents to authenticated;
grant select on table public.personal_series, public.personal_sync_revisions,
  public.moved_profiles, public.sensitive_consent_scopes to authenticated;

drop policy if exists personal_documents_select_own on public.personal_documents;
create policy personal_documents_select_own on public.personal_documents
  for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists personal_documents_insert_own on public.personal_documents;
create policy personal_documents_insert_own on public.personal_documents
  for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists personal_documents_update_own on public.personal_documents;
create policy personal_documents_update_own on public.personal_documents
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists personal_series_select_own on public.personal_series;
create policy personal_series_select_own on public.personal_series
  for select to authenticated using ((select auth.uid()) = owner_id);

drop policy if exists personal_sync_revisions_select_own on public.personal_sync_revisions;
create policy personal_sync_revisions_select_own on public.personal_sync_revisions
  for select to authenticated using ((select auth.uid()) = owner_id);

drop policy if exists moved_profiles_select_own on public.moved_profiles;
create policy moved_profiles_select_own on public.moved_profiles
  for select to authenticated using ((select auth.uid()) = owner_id);

drop policy if exists sensitive_consent_scopes_select_own on public.sensitive_consent_scopes;
create policy sensitive_consent_scopes_select_own on public.sensitive_consent_scopes
  for select to authenticated using ((select auth.uid()) = user_id);

-- --- Der Teambestand nimmt kein eigenes Profil ------------------------------------

alter table public.athlete_documents drop constraint if exists athlete_documents_not_personal;
alter table public.athlete_documents add constraint athlete_documents_not_personal check (athlete_id not like 'own-%');
alter table public.athlete_series drop constraint if exists athlete_series_not_personal;
alter table public.athlete_series add constraint athlete_series_not_personal check (athlete_id not like 'own-%');

-- Ein übernommenes Profil lebt dort nicht wieder auf, auch nicht durch früher
-- ausgelieferte Fassungen: die schreiben Dokumente ohne `deleted_at` und
-- Zeitreihen unmittelbar in die Tabelle. `return null` schreibt nichts; ein
-- Fehler hielte dort den ganzen Abgleich an.
create or replace function public.keep_moved_profile_out()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_moved boolean;
begin
  if new.deleted_at is not null then
    -- Ein Grabstein trägt nie Inhalt, egal welche Spalten geschrieben wurden.
    new.document := '{}'::jsonb;
    return new;
  end if;
  if tg_op = 'INSERT' and coalesce(auth.role(), '') in ('anon', 'authenticated') and public.can_use_pool(new.owner_id) is not true then
    -- Den Rest weist die Zugriffsregel ab, ohne die Übernahme zu verraten.
    return new;
  end if;
  if tg_op = 'UPDATE' and old.deleted_at is null then
    -- Dort lebt inzwischen eine andere Person: das alte Profil ersetzt sie nicht.
    v_moved := (new.document ->> 'createdAt') is distinct from (old.document ->> 'createdAt') and exists (
      select 1 from public.moved_profiles m
       where m.owner_id = new.owner_id and m.athlete_id = new.athlete_id and m.created_at = new.document ->> 'createdAt'
    );
    return case when v_moved then null else new end;
  end if;
  v_moved := exists (
    select 1 from public.moved_profiles m
     where m.owner_id = new.owner_id and m.athlete_id = new.athlete_id
       and m.created_at = coalesce(new.document ->> 'createdAt', m.created_at)
  );
  -- Steht der Grabstein noch, meldet bei INSERT der Schlüssel selbst den Zusammenstoss.
  if not v_moved or (tg_op = 'INSERT' and exists (
    select 1 from public.athlete_documents d where d.owner_id = new.owner_id and d.athlete_id = new.athlete_id
  )) then
    return new;
  end if;
  return null;
end;
$$;
revoke execute on function public.keep_moved_profile_out() from public, anon, authenticated;

-- Dasselbe für die Zeitreihen. Lebt unter der Kennung ein Dokument, gehören sie
-- dessen Person; Geräte schreiben das Dokument immer zuerst.
create or replace function public.keep_moved_series_out()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.moved_profiles m where m.owner_id = new.owner_id and m.athlete_id = new.athlete_id) then
    return new;
  end if;
  if new.deleted_at is not null then
    new.payload := '{}'::jsonb;
    return new;
  end if;
  if exists (
    select 1 from public.athlete_documents d
     where d.owner_id = new.owner_id and d.athlete_id = new.athlete_id and d.deleted_at is null
  ) or (coalesce(auth.role(), '') in ('anon', 'authenticated') and public.can_use_pool(new.owner_id) is not true) then
    return new;
  end if;
  return null;
end;
$$;
revoke execute on function public.keep_moved_series_out() from public, anon, authenticated;

-- Am Dokument vor allen anderen Triggern: ein abgewiesener Schreibvorgang
-- verbraucht keine Revision. An den Zeitreihen dagegen NACH der Revision: deren
-- Zähler wartet auf eine laufende Übernahme, und erst danach steht fest, ob es
-- das Profil hier noch gibt.
drop trigger if exists athlete_documents_a_moved on public.athlete_documents;
create trigger athlete_documents_a_moved before insert or update on public.athlete_documents
  for each row execute function public.keep_moved_profile_out();
drop trigger if exists athlete_series_a_moved on public.athlete_series;
drop trigger if exists athlete_series_s_moved on public.athlete_series;
create trigger athlete_series_s_moved before insert or update on public.athlete_series
  for each row execute function public.keep_moved_series_out();

-- --- Revisionen, Grabsteine, Zeitstempel ---------------------------------------------

create or replace function public.assign_personal_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.personal_sync_revisions as s (owner_id, revision)
  values (new.owner_id, 1)
  on conflict (owner_id) do update set revision = s.revision + 1
  returning s.revision into new.revision;
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function public.assign_personal_revision() from public, anon, authenticated;

create or replace function public.note_personal_purge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.personal_sync_revisions s
     set purged_through = greatest(s.purged_through, old.revision)
   where s.owner_id = old.owner_id;
  return null;
end;
$$;
revoke execute on function public.note_personal_purge() from public, anon, authenticated;

create or replace function public.personal_document_tombstone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted_at is not null then
    new.document := '{}'::jsonb;
    if old.deleted_at is null then
      update public.personal_series
         set deleted_at = coalesce(deleted_at, new.deleted_at), payload = '{}'::jsonb
       where owner_id = new.owner_id and athlete_id = new.athlete_id and deleted_at is null;
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.personal_document_tombstone() from public, anon, authenticated;

drop trigger if exists personal_documents_revision on public.personal_documents;
create trigger personal_documents_revision before insert or update on public.personal_documents
  for each row execute function public.assign_personal_revision();
drop trigger if exists personal_series_revision on public.personal_series;
create trigger personal_series_revision before insert or update on public.personal_series
  for each row execute function public.assign_personal_revision();
drop trigger if exists personal_documents_purged on public.personal_documents;
create trigger personal_documents_purged after delete on public.personal_documents
  for each row execute function public.note_personal_purge();
drop trigger if exists personal_series_purged on public.personal_series;
create trigger personal_series_purged after delete on public.personal_series
  for each row execute function public.note_personal_purge();
drop trigger if exists personal_documents_tombstone on public.personal_documents;
create trigger personal_documents_tombstone before update on public.personal_documents
  for each row execute function public.personal_document_tombstone();

-- --- Schreiben der Zeitreihen ------------------------------------------------------
-- Wie push_series() (20261222100000_sync_revisions.sql), aber ohne Inhaber als
-- Angabe: es ist immer das angemeldete Konto.

create or replace function public.lock_personal_revision()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'nicht angemeldet' using errcode = '42501';
  end if;
  insert into public.personal_sync_revisions (owner_id) values (auth.uid()) on conflict (owner_id) do nothing;
  perform 1 from public.personal_sync_revisions s where s.owner_id = auth.uid() for update;
end;
$$;
revoke execute on function public.lock_personal_revision() from public, anon, authenticated;

create or replace function public.push_personal_series(p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_row jsonb;
  v_cur public.personal_series%rowtype;
  v_found boolean;
  v_deleted boolean;
  v_expected bigint;
  v_payload jsonb;
  v_revision bigint;
  v_status text;
  v_out jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) > 500 then
    raise exception 'höchstens 500 Zeilen je Aufruf' using errcode = '22023';
  end if;
  perform public.lock_personal_revision();

  for v_row in select value from jsonb_array_elements(p_rows) loop
    v_deleted := coalesce((v_row ->> 'deleted')::boolean, false);
    v_expected := (v_row ->> 'expected')::bigint;
    v_payload := case when v_deleted then '{}'::jsonb else v_row -> 'payload' end;
    v_revision := null;

    select * into v_cur from public.personal_series s
     where s.owner_id = v_owner and s.athlete_id = v_row ->> 'athlete_id'
       and s.kind = v_row ->> 'kind' and s.entry_id = v_row ->> 'entry_id'
     for update;
    v_found := found;

    if v_found and v_deleted and v_cur.deleted_at is not null then
      v_status := 'same';
      v_revision := v_cur.revision;
    elsif v_found and not v_deleted and v_cur.deleted_at is null and v_cur.payload = v_payload then
      v_status := 'same';
      v_revision := v_cur.revision;
    elsif not v_deleted and exists (
      select 1 from public.personal_documents d
       where d.owner_id = v_owner and d.athlete_id = v_row ->> 'athlete_id' and d.deleted_at is not null
    ) then
      v_status := 'gone';
    elsif not v_found then
      if v_deleted then
        v_status := 'same';
      elsif v_expected is not null then
        v_status := 'gone';
      else
        insert into public.personal_series (owner_id, athlete_id, kind, entry_id, day, payload, device_id, schema_version)
        values (v_owner, v_row ->> 'athlete_id', v_row ->> 'kind', v_row ->> 'entry_id', (v_row ->> 'day')::date,
                v_payload, coalesce(v_row ->> 'device_id', ''), coalesce((v_row ->> 'schema_version')::integer, 0))
        returning revision into v_revision;
        v_status := 'ok';
      end if;
    elsif v_expected is distinct from v_cur.revision then
      v_status := 'conflict';
      v_revision := v_cur.revision;
    else
      update public.personal_series s
         set day = case when v_deleted then s.day else (v_row ->> 'day')::date end,
             payload = v_payload,
             device_id = coalesce(v_row ->> 'device_id', ''),
             schema_version = coalesce((v_row ->> 'schema_version')::integer, 0),
             deleted_at = case when v_deleted then now() else null end
       where s.owner_id = v_owner and s.athlete_id = v_cur.athlete_id
         and s.kind = v_cur.kind and s.entry_id = v_cur.entry_id
      returning revision into v_revision;
      v_status := 'ok';
    end if;

    v_out := v_out || jsonb_build_object('status', v_status, 'revision', v_revision);
  end loop;
  return v_out;
end;
$$;
revoke execute on function public.push_personal_series(jsonb) from public, anon;
grant execute on function public.push_personal_series(jsonb) to authenticated;

-- --- Einwilligungen je Bereich --------------------------------------------------------

-- Nachweise nur nach ihrer Art: aus der Erklärung eines Trainers entsteht keine
-- Einwilligung für seine eigenen Angaben.
insert into public.sensitive_consent_scopes (user_id, scope, version, granted_at, withdrawn_at, age_confirmed)
select user_id, case kind when 'coach' then 'managed' else 'own' end, version, granted_at, withdrawn_at, age_confirmed
from public.sensitive_consents
on conflict (user_id, scope) do nothing;

-- Ausgelieferte Fassungen schreiben weiter die alte Zeile. Sie kennen keine
-- Bereiche: ihr Widerruf meint alles, ihre Einwilligung nur ihre Art.
create or replace function public.mirror_sensitive_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(current_setting('kydon.consent_scoped', true), '') = '1' then
    return null;
  end if;
  if new.withdrawn_at is not null then
    if tg_op = 'INSERT' or old.withdrawn_at is null then
      update public.sensitive_consent_scopes
         set withdrawn_at = new.withdrawn_at, updated_at = now()
       where user_id = new.user_id and withdrawn_at is null;
    end if;
  elsif tg_op = 'INSERT' or old.withdrawn_at is not null or old.version <> new.version or old.kind <> new.kind then
    insert into public.sensitive_consent_scopes (user_id, scope, version, granted_at, withdrawn_at, age_confirmed)
    values (new.user_id, case new.kind when 'coach' then 'managed' else 'own' end, new.version, new.granted_at, null, new.age_confirmed)
    on conflict (user_id, scope) do update
      set version = excluded.version, granted_at = excluded.granted_at, withdrawn_at = null,
          age_confirmed = excluded.age_confirmed, updated_at = now()
      -- Eine ältere Fassung fragt nach ihrem alten Text: ein geltendes Ja bleibt, wie es ist.
      where sensitive_consent_scopes.withdrawn_at is not null;
  end if;
  return null;
end;
$$;
revoke execute on function public.mirror_sensitive_consent() from public, anon, authenticated;
drop trigger if exists sensitive_consents_mirror on public.sensitive_consents;
create trigger sensitive_consents_mirror after insert or update on public.sensitive_consents
  for each row execute function public.mirror_sensitive_consent();

create or replace function public.set_sensitive_consent(p_scope text, p_granted boolean, p_version text, p_age_confirmed boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_kind text;
begin
  if v_user is null then
    raise exception 'nicht angemeldet' using errcode = '42501';
  end if;
  if p_scope is null or p_scope not in ('own', 'managed') or p_granted is null then
    raise exception 'unbekannter Bereich' using errcode = '22023';
  end if;
  if p_granted then
    if p_age_confirmed is not true then
      raise exception 'Altersbestätigung fehlt' using errcode = '22023';
    end if;
    insert into public.sensitive_consent_scopes (user_id, scope, version, age_confirmed)
    values (v_user, p_scope, p_version, true)
    on conflict (user_id, scope) do update
      set version = excluded.version, granted_at = now(), withdrawn_at = null, age_confirmed = true, updated_at = now();
    -- Ältere Geräte lesen nur die alte Zeile, und die gilt dort für den ganzen
    -- Bestand. Das Ja eines Trainers zu eigenen Angaben gibt sie deshalb nicht frei.
    v_kind := case when p_scope = 'managed' then 'coach'
                   when not exists (select 1 from public.accounts a where a.id = v_user and a.role = 'coach') then 'self' end;
    if v_kind is not null then
      perform set_config('kydon.consent_scoped', '1', true);
      insert into public.sensitive_consents (user_id, version, kind, age_confirmed)
      values (v_user, p_version, v_kind, true)
      on conflict (user_id) do update
        set version = excluded.version, kind = excluded.kind, granted_at = now(), withdrawn_at = null, age_confirmed = true;
      perform set_config('kydon.consent_scoped', '', true);
    end if;
    return;
  end if;
  update public.sensitive_consent_scopes set withdrawn_at = now(), updated_at = now()
   where user_id = v_user and scope = p_scope and withdrawn_at is null;
  -- Auf einen Widerruf in der alten Zeile hin räumen ältere Geräte den GANZEN
  -- Teambestand. Er steht dort also nur, wenn er die Betreuten betrifft oder
  -- keine Einwilligung mehr gilt.
  if p_scope = 'managed' or not exists (
    select 1 from public.sensitive_consent_scopes c where c.user_id = v_user and c.withdrawn_at is null
  ) then
    perform set_config('kydon.consent_scoped', '1', true);
    update public.sensitive_consents set withdrawn_at = now() where user_id = v_user and withdrawn_at is null;
    perform set_config('kydon.consent_scoped', '', true);
  end if;
end;
$$;
revoke execute on function public.set_sensitive_consent(text, boolean, text, boolean) from public, anon;
grant execute on function public.set_sensitive_consent(text, boolean, text, boolean) to authenticated;

-- --- Übernahme --------------------------------------------------------------------------

-- Alte Kennung → neue bei den strikt persönlichen Gesundheitstabellen. Was unter
-- der neuen schon steht, auch ein Grabstein, gilt: der Zeitstempel einer
-- nachgereichten Zeile sagt nur, wann sie hochgeladen wurde, nicht wie alt sie ist.
create or replace function public.move_health_rows(p_owner uuid, p_from text, p_to text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.health_entries a set athlete_id = p_to
   where a.owner_id = p_owner and a.athlete_id = p_from and not exists (
     select 1 from public.health_entries b where b.owner_id = p_owner and b.athlete_id = p_to and b.entry_id = a.entry_id);
  -- Eine Freigabe ist nur eine Abschrift. Bliebe sie unter beiden Kennungen,
  -- liesse ein Widerruf die andere lesbar.
  update public.health_shares a set athlete_id = p_to
   where a.owner_id = p_owner and a.athlete_id = p_from and not exists (
     select 1 from public.health_shares b
      where b.owner_id = p_owner and b.athlete_id = p_to and b.coach_id = a.coach_id and b.category = a.category);
  delete from public.health_shares where owner_id = p_owner and athlete_id = p_from;
$$;
revoke execute on function public.move_health_rows(uuid, text, text) from public, anon, authenticated;

/*
 * Das eigene Profil aus dem Teambestand des angemeldeten Kontos übernehmen.
 *
 * p_revision ist die Revision des Dokuments, wie das Gerät es kennt. Ohne
 * Einwilligung für eigene Angaben gibt es keine Übernahme: der alte Ort wird dabei
 * geleert, und ein Gerät ohne Einwilligung hat die Angaben nicht unbedingt lokal.
 *
 * Rückgabe: die geltende neue Kennung. Ein zweiter Aufruf für dasselbe Profil
 * (Kennung UND createdAt) gibt die früher vergebene zurück.
 */
create or replace function public.claim_own_profile(
  p_from text, p_created_at text, p_to text, p_revision bigint
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_doc public.athlete_documents%rowtype;
  v_to text;
  v_now timestamptz := now();
begin
  if v_owner is null then
    raise exception 'nicht angemeldet' using errcode = '42501';
  end if;
  if coalesce(p_from, '') = '' or coalesce(p_created_at, '') = ''
     or coalesce(p_to, '') !~ '^own-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception 'ungültige Angaben' using errcode = '22023';
  end if;
  -- Erst die Zeile, dann die Zähler: so sperrt auch jedes UPDATE des Dokuments.
  perform 1 from public.athlete_documents d where d.owner_id = v_owner and d.athlete_id = p_from for update;
  perform public.lock_sync_revision(v_owner);
  perform public.lock_personal_revision();

  select * into v_doc from public.athlete_documents d where d.owner_id = v_owner and d.athlete_id = p_from for update;

  select m.moved_to into v_to from public.moved_profiles m
   where m.owner_id = v_owner and m.athlete_id = p_from and m.created_at = p_created_at;
  if found then
    -- Ein altes Gerät kann unter der alten Kennung noch Gesundheitszeilen
    -- nachgereicht haben. Trägt sie inzwischen jemand anders, bleiben sie dort.
    if v_doc.deleted_at is not null or v_doc.owner_id is null then
      perform public.move_health_rows(v_owner, p_from, v_to);
    end if;
    return v_to;
  end if;

  if v_doc.owner_id is null or v_doc.deleted_at is not null then
    raise exception 'dieses Profil gibt es nicht mehr' using errcode = 'P0002';
  end if;
  if v_doc.revision is distinct from p_revision or (v_doc.document ->> 'createdAt') is distinct from p_created_at then
    raise exception 'der Stand hat sich geändert' using errcode = '40001';
  end if;
  if exists (select 1 from public.personal_documents d where d.owner_id = v_owner and d.deleted_at is null) then
    raise exception 'es gibt schon ein eigenes Profil' using errcode = '23505';
  end if;

  if not exists (
    select 1 from public.sensitive_consent_scopes c
     where c.user_id = v_owner and c.scope = 'own' and c.withdrawn_at is null and c.age_confirmed
  ) then
    raise exception 'Einwilligung für eigene Angaben fehlt' using errcode = '42501';
  end if;
  -- Kein «neue Aktivität» an den verbundenen Trainer: hier ziehen alte Einträge um.
  perform set_config('kydon.claiming', '1', true);
  insert into public.personal_documents (owner_id, athlete_id, schema_version, document, device_id)
  values (v_owner, p_to, v_doc.schema_version,
          v_doc.document || case when v_doc.document ? 'id' then jsonb_build_object('id', p_to) else '{}'::jsonb end,
          v_doc.device_id);
  -- Samt Grabsteinen, deren Frist hier neu beginnt: sonst lüde ein zweites Gerät
  -- Gelöschtes als neu hoch.
  insert into public.personal_series (owner_id, athlete_id, kind, entry_id, day, payload, device_id, deleted_at, schema_version)
  select v_owner, p_to, s.kind, s.entry_id, s.day, case when s.deleted_at is null then s.payload else '{}'::jsonb end,
         s.device_id, case when s.deleted_at is not null then v_now end, s.schema_version
    from public.athlete_series s
   where s.owner_id = v_owner and s.athlete_id = p_from
   order by s.revision;
  perform set_config('kydon.claiming', '', true);

  perform public.move_health_rows(v_owner, p_from, p_to);
  insert into public.moved_profiles (owner_id, athlete_id, created_at, moved_to) values (v_owner, p_from, p_created_at, p_to);
  -- Der Trigger am Teambestand leert Dokument und Zeitreihen.
  update public.athlete_documents set deleted_at = v_now where owner_id = v_owner and athlete_id = p_from;
  return p_to;
end;
$$;
revoke execute on function public.claim_own_profile(text, text, text, bigint) from public, anon;
grant execute on function public.claim_own_profile(text, text, text, bigint) to authenticated;

-- Geräte im Team erkennen daran, dass eine Löschung eine Übernahme war, und
-- bieten kein «Meine behalten» an. Ohne die neue Kennung.
create or replace function public.moved_in_pool(p_owner uuid)
returns table (athlete_id text, created_at text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.athlete_id, m.created_at from public.moved_profiles m
   where m.owner_id = p_owner and public.can_use_pool(p_owner);
$$;
revoke execute on function public.moved_in_pool(uuid) from public, anon;
grant execute on function public.moved_in_pool(uuid) to authenticated;

-- --- Meldungen an den eigenen Trainer ------------------------------------------------------
-- Wie 20260930100000_push_topics_activity.sql, dazu der persönliche Bestand.

create or replace function public.push_activity_document()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  n_new integer;
  n_old integer;
begin
  -- Im Teambestand eines Kontos mit abgetrenntem eigenem Profil liegen nur
  -- betreute Personen: deren Einträge sind keine Aktivität des Inhabers.
  if tg_table_name in ('athlete_documents', 'athlete_series') and exists (
    select 1 from public.personal_documents p where p.owner_id = new.owner_id
  ) then
    return null;
  end if;
  n_new := case when jsonb_typeof(new.document -> 'results') = 'array' then jsonb_array_length(new.document -> 'results') else 0 end;
  n_old := case when jsonb_typeof(old.document -> 'results') = 'array' then jsonb_array_length(old.document -> 'results') else 0 end;
  if n_new > n_old and n_new - n_old <= 20 then
    insert into public.push_events (kind, athlete_user, coach_id)
    select 'result', new.owner_id, l.coach_id
    from public.athletes a
    join public.coach_athlete_links l on l.athlete_id = a.id
    where a.user_id = new.owner_id
      and a.archived_at is null
      and l.status = 'active'
      and l.coach_id <> new.owner_id
      and coalesce((select p.notify_coach from public.push_prefs p where p.user_id = new.owner_id), true);
  end if;
  return null;
end;
$$;
revoke all on function public.push_activity_document() from public, anon, authenticated;

create or replace function public.push_activity_series()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- Im Teambestand eines Kontos mit abgetrenntem eigenem Profil liegen nur
  -- betreute Personen: deren Einträge sind keine Aktivität des Inhabers.
  if tg_table_name in ('athlete_documents', 'athlete_series') and exists (
    select 1 from public.personal_documents p where p.owner_id = new.owner_id
  ) then
    return null;
  end if;
  if new.kind in ('diary', 'workout') and new.deleted_at is null and new.day >= current_date - 2 then
    insert into public.push_events (kind, athlete_user, coach_id)
    select 'entry', new.owner_id, l.coach_id
    from public.athletes a
    join public.coach_athlete_links l on l.athlete_id = a.id
    where a.user_id = new.owner_id
      and a.archived_at is null
      and l.status = 'active'
      and l.coach_id <> new.owner_id
      and coalesce((select p.notify_coach from public.push_prefs p where p.user_id = new.owner_id), true);
  end if;
  return null;
end;
$$;
revoke all on function public.push_activity_series() from public, anon, authenticated;

drop trigger if exists personal_documents_push_activity on public.personal_documents;
create trigger personal_documents_push_activity after update on public.personal_documents
  for each row execute function public.push_activity_document();
drop trigger if exists personal_series_push_activity on public.personal_series;
create trigger personal_series_push_activity after insert on public.personal_series
  for each row when (coalesce(current_setting('kydon.claiming', true), '') <> '1')
  execute function public.push_activity_series();

-- --- Aufbewahrung ------------------------------------------------------------------------------
-- Wie 20261011100000_document_tombstones.sql, dazu der persönliche Bestand.

create or replace function public.purge_expired()
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_events integer; v_invites integer; v_links integer; v_orphans integer;
  v_tombstones integer; v_health integer; v_shares integer; v_analytics integer;
  v_documents integer;
begin
  delete from public.security_events where occurred_at < now() - interval '365 days';
  get diagnostics v_events = row_count;

  delete from public.athlete_invitations
  where accepted_at is null and expires_at < now() - interval '30 days';
  get diagnostics v_invites = row_count;

  delete from public.athlete_series
  where deleted_at is not null and deleted_at < now() - interval '90 days';
  get diagnostics v_tombstones = row_count;

  -- Grabsteine übernommener Profile bleiben an beiden Orten: ohne sie legte ein
  -- altes Gerät das Profil neu an.
  delete from public.athlete_documents d
  where d.deleted_at is not null and d.deleted_at < now() - interval '90 days'
    and not exists (select 1 from public.moved_profiles m where m.owner_id = d.owner_id and m.athlete_id = d.athlete_id);
  get diagnostics v_documents = row_count;

  delete from public.personal_series
  where deleted_at is not null and deleted_at < now() - interval '90 days';
  delete from public.personal_documents d
  where d.deleted_at is not null and d.deleted_at < now() - interval '90 days'
    and not exists (select 1 from public.moved_profiles m where m.owner_id = d.owner_id and m.moved_to = d.athlete_id);

  delete from public.health_entries
  where deleted_at is not null and deleted_at < now() - interval '90 days';
  get diagnostics v_health = row_count;

  delete from public.health_shares s
  where not exists (
    select 1 from public.coach_athlete_links l
    join public.athletes a on a.id = l.athlete_id
    where l.coach_id = s.coach_id and a.user_id = s.owner_id
      and l.status = 'active' and l.revoked_at is null
  );
  get diagnostics v_shares = row_count;

  -- Nutzungsereignisse: 90 Tage, wie in der Datenschutzerklärung zugesagt.
  delete from public.analytics_events where created_at < now() - interval '90 days';
  get diagnostics v_analytics = row_count;

  delete from public.coach_athlete_links
  where status = 'revoked' and revoked_at is not null and revoked_at < now() - interval '90 days';
  get diagnostics v_links = row_count;

  v_orphans := public.purge_orphaned_athletes();

  return jsonb_build_object(
    'security_events', v_events, 'athlete_invitations', v_invites,
    'coach_athlete_links', v_links, 'orphaned_athletes', v_orphans,
    'series_tombstones', v_tombstones, 'document_tombstones', v_documents,
    'health_tombstones', v_health, 'health_shares', v_shares,
    'analytics_events', v_analytics
  );
end;
$function$;
revoke execute on function public.purge_expired() from public, anon, authenticated;

-- --- Kontolöschung --------------------------------------------------------------------------------
-- Wie 20261005100000_plan_assignments.sql, dazu der persönliche Bestand.

create or replace function public.delete_account_data(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_own integer := 0; v_managed integer := 0; v_docs integer := 0; v_series integer := 0;
  v_health integer := 0; v_shares integer := 0; v_analytics integer := 0; v_checkins integer := 0;
  v_plans integer := 0; v_personal integer := 0;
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

  delete from public.personal_series where owner_id = p_user_id;
  delete from public.personal_documents where owner_id = p_user_id;
  get diagnostics v_personal = row_count;
  delete from public.personal_sync_revisions where owner_id = p_user_id;
  delete from public.moved_profiles where owner_id = p_user_id;
  delete from public.sensitive_consent_scopes where user_id = p_user_id;

  delete from public.accounts where id = p_user_id;
  delete from public.profiles where id = p_user_id;

  return jsonb_build_object(
    'own_athletes', v_own, 'managed_athletes', v_managed, 'documents', v_docs,
    'series', v_series, 'health_entries', v_health, 'health_shares', v_shares,
    'analytics_events', v_analytics, 'shared_checkins', v_checkins, 'plan_assignments', v_plans, 'personal_documents', v_personal
  );
end;
$function$;
revoke execute on function public.delete_account_data(uuid) from public, anon, authenticated;

commit;
