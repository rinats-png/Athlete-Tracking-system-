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
--   20261222140000_health_entries_touch_insert.sql
--   20261222150000_health_person_tombstone.sql
--
-- VORHER und NACHHER: was_fehlt.sql (nur lesend) zeigt, welche davon fehlen.
--
-- EINMAL ausführen. Alles läuft in EINER Transaktion: schlägt ein Schritt
-- fehl, wird nichts übernommen — dann die Fehlermeldung weitergeben, nicht
-- erneut starten. Voraussetzung: pg_cron, pg_net und der Vault-Eintrag
-- push_cron_secret sind eingerichtet (siehe docs/push.md).
--
-- Meldet der Editor «canceling statement due to lock timeout», war gerade ein
-- anderer Vorgang an einer Tabelle. Es ist nichts geändert: kurz warten und
-- noch einmal ausführen.
-- =============================================================================

begin;
set local lock_timeout = '3s';
set local statement_timeout = '15min';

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

-- ########## 20261222140000_health_entries_touch_insert.sql ##########

-- =============================================================================
-- Gesundheitsschicht: `updated_at` setzt auch beim Anlegen der Server
--
-- Bisher setzte der Auslöser den Zeitpunkt nur bei UPDATE. Beim Anlegen galt
-- der Vorgabewert `now()`, solange ihn niemand mitschickt; ein Gerät konnte
-- also einen eigenen eintragen. Betroffen wären nur die eigenen Zeilen des
-- Kontos: die Zeilen-Richtlinien lassen keine anderen zu.
--
-- Die App schickt das Feld nicht mit und setzt diese Migration nicht voraus.
--
-- ZUGRIFF: unverändert, keine Richtlinie wird angefasst.
-- =============================================================================

drop trigger if exists health_entries_touch on public.health_entries;
create trigger health_entries_touch before insert or update on public.health_entries
  for each row execute function public.touch_updated_at();

-- ########## 20261222150000_health_person_tombstone.sql ##########

-- =============================================================================
-- Gelöschte Person: der Grabstein ihres Dokuments nimmt die Gesundheitszeilen mit
--
-- WARUM: `athlete_document_tombstone` (20261011100000) leert beim Löschen eines
-- Athleten das Dokument und die Zeitreihen. Seine verschlüsselten Zeilen in
-- `health_entries` blieben stehen, ohne Frist.
--
-- WAS: sobald ein Dokument zum Grabstein wird, vermerkt der Server die lebenden
-- Zeilen dieses Athleten als gelöscht, alle mit dem Zeitpunkt des Grabsteins.
-- Damit läuft ihre Frist: `purge_expired()` entfernt sie nach 90 Tagen, auch wenn
-- sich kein Gerät mehr meldet.
--
-- VERMERKT, NICHT ENTFERNT: eine dieser Zeilen hält fest, welche Einwilligungen
-- widerrufen waren. Welche, kann der Server nicht wissen; ihr Inhalt ist
-- verschlüsselt. Entfernte er alle, brächte eine alte Sicherung Widerrufenes
-- zurück. Das Chiffrat der übrigen räumt das nächste Gerät mit Phrase
-- (`src/lib/supabase/healthPerson.ts`); kommt die Person vorher zurück, leben die
-- Zeilen wieder auf.
--
-- ZWEITE SICHERUNG: die App vermerkt und räumt diese Zeilen selbst und setzt
-- diese Migration nicht voraus. Sie zählt, wenn das Gerät direkt nach dem Löschen
-- ausfällt.
--
-- ZUGRIFF: unverändert, keine Richtlinie wird angefasst. Die Funktion läuft mit
-- den Rechten dessen, der löscht (security invoker): `health_update_own` lässt
-- nur die eigenen Zeilen zu. Löscht jemand anders im Team, bleiben die Zeilen
-- des Inhabers, bis dessen App sie räumt.
--
-- Zweimal ausführbar.
-- =============================================================================

create or replace function public.health_person_tombstone()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  update public.health_entries
     set deleted_at = new.deleted_at
   where owner_id = new.owner_id
     and athlete_id = new.athlete_id
     and deleted_at is null;
  return null;
end;
$$;

revoke execute on function public.health_person_tombstone() from public, anon, authenticated;

drop trigger if exists athlete_documents_health_tombstone on public.athlete_documents;
create trigger athlete_documents_health_tombstone
  after update of deleted_at on public.athlete_documents
  for each row
  when (old.deleted_at is null and new.deleted_at is not null)
  execute function public.health_person_tombstone();

commit;
