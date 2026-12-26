-- =============================================================================
-- Alte App-Fassungen zählen und kontrolliert abweisen (SRV-1, Betreiberentscheidung A.4 vom 23.12.2026)
--
-- WAS DIESE DATEI TUT: nichts Sichtbares. Alle Grenzen stehen auf 0, und die Prüfung vor jeder Anfrage ist hier
-- NICHT eingeschaltet; das ist ein eigener Schritt (docs/sprint/EINSCHALTPLAN-ALTE-APPS.md).
--
-- WORAN DER SERVER EINE ALTE FASSUNG ERKENNT: am Fehlen von «X-Client-Info: kydon-schema/<Nummer>».
-- Der Kopf ist fälschbar. Er schützt Daten vor einer alten App, nicht vor Angreifern.
--
-- WAS ABGEWIESEN WIRD: Lesen UND Schreiben der Abgleichtabellen (426). Nur das Schreiben zu sperren ist nicht
-- zulässig: Die alte App liest dann weiter und holt sich zurück, was auf ihr widerrufen wurde (V3).
-- WAS IMMER FREI BLEIBT: Anmeldung, Freigaben beenden, Einwilligungen, Kontolöschung und Löschen: DELETE, `delete_person`
-- und der Löschvermerk per PATCH. Ob ein PATCH nur löscht, steht im Inhalt; den sieht erst der Auslöser `a0_delete_only`.
-- NICHT FREI: der Beitritt zu einem Team. Die ausgelieferte App (Schema 48) räumt dabei das Gerät und verlässt sich darauf,
-- dass alles im Konto liegt; gesperrt konnte sie es nicht hinaufbringen. Der Austritt bleibt frei.
-- NICHT FREI: `push_series`, auch für Löschvermerke. Bei einem Konflikt käme der Inhalt zurück, und Lesen ist gesperrt.
--
-- ZÄHLUNG JE SITZUNG, NICHT JE GERÄT: Die Kennung der Sitzung steht in jeder Anmeldung; eine Gerätekennung bekommt
-- der Server nicht und soll er nicht bekommen. Gespeichert: Nutzer, Sitzung, Nummer der Fassung, Tag. Ein täglicher
-- Lauf löscht nach 60 Tagen. Für Trainer in einem Team dazu, in welchem Bestand die Sitzung arbeitet (`app_session_pools`),
-- solange die Anmeldung besteht: Ohne diese Auskunft leerte sich ein abgewiesenes altes Gerät.
--
-- ZUGRIFF: alle Tabellen hier mit Zeilenschutz und ohne Regel; niemand liest oder schreibt sie direkt.
-- Zweimal ausführbar.
-- =============================================================================

create table if not exists public.app_gates (
  area       text primary key,
  -- Ab welcher Schemanummer ein Gerät hier noch lesen und schreiben darf. 0 = niemand wird abgewiesen.
  min_schema integer not null default 0,
  changed_at timestamptz not null default now(),
  constraint app_gates_area check (area in ('documents', 'health')),
  constraint app_gates_range check (min_schema between 0 and 999)
);
comment on table public.app_gates is
  'Kleinste zugelassene Schemanummer je Bereich: documents (Dokumente und Zeitreihen), health (verschlüsselte Gesundheitsschicht).';
insert into public.app_gates (area) values ('documents'), ('health') on conflict (area) do nothing;

create table if not exists public.app_gate_log (
  id         bigint generated always as identity primary key,
  changed_at timestamptz not null default now(),
  area       text not null,
  min_schema integer not null,
  -- Anteil alter Geräte beim Setzen, und bei einer früheren Sperre der Beleg für die Gefahr.
  old_share  numeric,
  danger     text
);
comment on table public.app_gate_log is 'Wann welche Grenze gesetzt wurde und womit begründet.';

create table if not exists public.app_releases (
  schema_version integer primary key,
  released_at    timestamptz not null default now()
);
comment on table public.app_releases is 'Seit wann eine App-Fassung für alle erreichbar ist. Daran hängt die Übergangsfrist von 14 Tagen.';

create table if not exists public.app_sessions (
  session_id     uuid primary key,
  user_id        uuid not null references auth.users (id) on delete cascade,
  schema_version integer not null,
  last_seen      date not null default current_date
);
comment on table public.app_sessions is
  'Mit welcher App-Fassung eine Sitzung zuletzt geschrieben hat. Nur zum Zählen alter Geräte, höchstens 60 Tage.';
create index if not exists app_sessions_user_idx on public.app_sessions (user_id);

-- In welchem Bestand eine Sitzung zuletzt abgeglichen hat. Fehlt die Zeile, ist es der eigene: Nur wer in einem Team ist oder
-- war, steht hier. `held`: Die Antwort weicht vom wirklichen Bestand ab und gilt auch nach der Rücknahme der Grenze weiter.
-- `owner_id` ohne Verweis auf das Konto, mit Absicht: Löscht der Inhaber sein Konto, darf das Gerät des Trainers sich nicht leeren.
create table if not exists public.app_session_pools (
  session_id uuid primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  owner_id   uuid not null,
  held       boolean not null default false
);
comment on table public.app_session_pools is
  'Bestand, in dem eine Sitzung zuletzt abgeglichen hat (nur Trainer in Teams). Wird gelöscht, wenn die Anmeldung endet.';
create index if not exists app_session_pools_user_idx on public.app_session_pools (user_id);

-- Wer am Tag des Einspielens in einem Team arbeitete. Gilt nur für ältere Sitzungen, bis sie sich zum ersten Mal melden.
do $$
begin
  if to_regclass('public.app_gate_pools') is null then
    create table public.app_gate_pools (
      user_id  uuid primary key references auth.users (id) on delete cascade,
      owner_id uuid not null,
      noted_at timestamptz not null default now()
    );
    comment on table public.app_gate_pools is 'Teambestand je Trainer beim Einspielen. Nur für Sitzungen, die älter sind und sich noch nicht gemeldet haben.';
    insert into public.app_gate_pools (user_id, owner_id)
    select m.user_id, t.owner_id
      from public.team_members m join public.teams t on t.id = m.team_id
     where m.role = 'coach' and m.user_id <> t.owner_id and public.coach_seats(public.coach_product_of(t.owner_id)) >= 2
    on conflict (user_id) do nothing;
  end if;
end;
$$;

alter table public.app_session_pools enable row level security;
alter table public.app_gate_pools enable row level security;
alter table public.app_gates    enable row level security;
alter table public.app_gate_log enable row level security;
alter table public.app_releases enable row level security;
alter table public.app_sessions enable row level security;
revoke all on table public.app_session_pools, public.app_gate_pools, public.app_gates, public.app_gate_log, public.app_releases, public.app_sessions from public, anon, authenticated;

-- --- Die Prüfung vor jeder Anfrage ------------------------------------------------
--
-- EIN FEHLER HIER TRÄFE JEDE ANFRAGE. Darum steht alles ausser der Abweisung selbst in einem Block, der jeden Fehler
-- schluckt und die Anfrage durchlässt. Service-Schlüssel und Unangemeldete kommen gar nicht so weit.
create or replace function public.check_app_version()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claims  jsonb;
  v_schema  integer;
  v_session uuid;
  v_area    text;
  v_min     integer := 0;
begin
  begin
    v_claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
    if v_claims ->> 'role' is distinct from 'authenticated' then return; end if;
    v_schema := substring(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-client-info'
                          from '^kydon-schema/([0-9]{1,3})$')::integer;

    -- Zählen geht nur, wo die Anfrage schreiben darf; Lesen läuft ohne Schreibrecht. Einmal je Sitzung und Tag.
    if v_schema is not null and current_setting('transaction_read_only') = 'off' then
      v_session := (v_claims ->> 'session_id')::uuid;
      if v_session is not null and not exists (
        select 1 from public.app_sessions s
         where s.session_id = v_session and s.schema_version = v_schema and s.last_seen = current_date
      ) then
        insert into public.app_sessions as s (session_id, user_id, schema_version)
        values (v_session, (v_claims ->> 'sub')::uuid, v_schema)
        on conflict (session_id) do update set schema_version = excluded.schema_version, last_seen = excluded.last_seen;
      end if;
    end if;

    -- `push_series` schreibt dieselben Tabellen über eine Funktion. `delete_person` fehlt mit Absicht: Löschen bleibt frei.
    v_area := case
      when current_setting('request.path', true) ~ '^/(athlete_documents|athlete_series|rpc/push_series)/?$' then 'documents'
      when current_setting('request.path', true) ~ '^/rpc/accept_team_invite/?$' then 'documents'
      when current_setting('request.path', true) ~ '^/health_entries/?$' then 'health'
      -- Abschriften für Trainer: nur das Schreiben. Die Liste der eigenen Freigaben muss lesbar bleiben, sonst findet
      -- die alte App nicht, was sie beenden soll. Zurückgelesen wird daraus nichts, V3 greift hier nicht.
      -- Geteilte Check-ins ebenso: Ein altes Gerät mit eingeschaltetem Teilen stellte nach einer Rücknahme alle Tage wieder ein.
      when current_setting('request.path', true) ~ '^/(health_shares|shared_checkins)/?$' and current_setting('request.method', true) not in ('GET', 'HEAD') then 'health'
    end;
    if v_area is null or current_setting('request.method', true) = 'DELETE' then return; end if;
    select g.min_schema into v_min from public.app_gates g where g.area = v_area;
  exception when others then
    raise warning 'check_app_version: %', sqlerrm;
    return;
  end;
  if coalesce(v_schema, 0) < coalesce(v_min, 0) then
    if current_setting('request.method', true) = 'PATCH' and current_setting('request.path', true) !~ '^/(health_shares|shared_checkins)' then
      perform set_config('kydon.delete_only', 'on', true);  -- gilt für diese Anfrage; `a0_delete_only` entscheidet je Zeile
      return;
    end if;
    raise sqlstate 'PT426' using message = 'App-Fassung zu alt', hint = 'app_update_required';
  end if;
end;
$$;
revoke execute on function public.check_app_version() from public;
grant execute on function public.check_app_version() to anon, authenticated, service_role;

-- Über der Grenze darf ein PATCH nur als gelöscht vermerken: mit unverändertem oder leerem Inhalt, in der Gesundheitsschicht
-- auch mit der kurzen Nutzlast, in der die App Widerrufe festhält.
create or replace function public.refuse_unless_deletion()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
declare
  v_free text[] := array['deleted_at', 'device_id', 'updated_at', 'revision', 'schema_version', 'document', 'payload'];
  v_old jsonb := to_jsonb(old);
  v_new jsonb := to_jsonb(new);
  v_content jsonb := coalesce(v_new -> 'document', v_new -> 'payload');
begin
  if new.deleted_at is not null and v_new - v_free = v_old - v_free
     and (v_content = coalesce(v_old -> 'document', v_old -> 'payload') or v_content = '{}'::jsonb
          or (tg_table_name = 'health_entries' and octet_length(v_new ->> 'payload') <= 4096)) then
    return new;
  end if;
  raise sqlstate 'PT426' using message = 'App-Fassung zu alt', hint = 'app_update_required';
end;
$$;
revoke execute on function public.refuse_unless_deletion() from public, anon, authenticated;
do $$
declare t text;
begin
  foreach t in array array['athlete_documents', 'athlete_series', 'health_entries'] loop
    execute format('drop trigger if exists a0_delete_only on public.%I', t);
    execute format('create trigger a0_delete_only before update on public.%I for each row
                      when (current_setting(''kydon.delete_only'', true) = ''on'') execute function public.refuse_unless_deletion()', t);
  end loop;
end;
$$;

-- Damit sich auch ein Gerät meldet, das nur liest. Tut nichts; gezählt wird davor.
create or replace function public.note_app_version()
returns void
language plpgsql volatile security invoker set search_path = ''
as $$ begin end; $$;
revoke execute on function public.note_app_version() from public, anon;
grant execute on function public.note_app_version() to authenticated;

-- --- Ein abgewiesenes Gerät darf sich nicht selbst leeren --------------------------------
--
-- Die ausgelieferte App fragt bei JEDEM Abgleich zuerst `my_pool_owner`. Ist der Bestand ein anderer als beim letzten GELUNGENEN
-- Abgleich, räumt sie das Gerät, ehe sie liest. Abgewiesen gelingt keiner mehr: Nach einem Wechsel räumte sie bei jedem Lauf
-- wieder, samt allem, was seither eingetragen wurde (am Stapel gemessen). Darum merkt sich die Datenbank je Sitzung ab dem
-- EINSPIELEN dieser Datei, welche Antwort sie zuletzt gab, und gibt einer App ohne Nummer dieselbe, solange die Grenze steht.
-- Hat sie einmal etwas anderes geantwortet als den wirklichen Bestand (`held`), bleibt sie dabei, auch nach Grenze 0: Sonst
-- räumte das Gerät dann. Es endet, sobald sich die Sitzung mit einer Fassung meldet; die neue App sichert vor dem Räumen.
-- NICHT gedeckt (docs/sprint/EINSCHALTPLAN-ALTE-APPS.md, «Restfälle»): Der Server sieht seine Antwort, nicht das Gelingen danach.
create or replace function public.current_pool_owner()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (
      select t.owner_id
      from public.team_members m
      join public.teams t on t.id = m.team_id
      where m.user_id = (select auth.uid())
        and m.role = 'coach'
        and public.coach_seats(public.coach_product_of(t.owner_id)) >= 2
    ),
    (select auth.uid())
  );
$$;
revoke execute on function public.current_pool_owner() from public, anon, authenticated;

-- VOLATILE, weil sie merkt. Aufrufe innerhalb der Datenbank bekommen immer den wirklichen Bestand.
create or replace function public.my_pool_owner()
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_me      uuid := auth.uid();
  v_real    uuid := public.current_pool_owner();
  v_answer  uuid := v_real;
  v_known   uuid;
  v_held    boolean := false;
  v_found   boolean;
  v_session uuid;
begin
  if v_me is null or coalesce(current_setting('request.path', true), '') !~ '^/rpc/my_pool_owner/?$' then return v_real; end if;
  begin
    v_session := (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'session_id')::uuid;
    if v_session is null then return v_real; end if;
    select p.owner_id, p.held into v_known, v_held from public.app_session_pools p where p.session_id = v_session and p.user_id = v_me;
    v_found := found;
    if not v_found then
      -- Wer sich abmeldet, beginnt ohne Bestand: Eine jüngere Sitzung ohne Vermerk arbeitet im eigenen.
      select g.owner_id into v_known from public.app_gate_pools g join auth.sessions s on s.id = v_session and s.created_at < g.noted_at
       where g.user_id = v_me;
      v_known := coalesce(v_known, v_me);
      v_held := false;
    end if;
    if coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-client-info', '') ~ '^kydon-schema/[0-9]{1,3}$' then
      v_held := false;
    elsif v_held or exists (select 1 from public.app_gates g where g.area = 'documents' and g.min_schema > 0) then
      v_answer := v_known;
      v_held := v_known is distinct from v_real;
    end if;
    if current_setting('transaction_read_only') = 'off' then
      if v_found then
        update public.app_session_pools p set owner_id = v_answer, held = v_held
         where p.session_id = v_session and p.user_id = v_me and (p.owner_id, p.held) is distinct from (v_answer, v_held);
      elsif v_answer <> v_me or v_held or v_known <> v_me then
        insert into public.app_session_pools (session_id, user_id, owner_id, held) values (v_session, v_me, v_answer, v_held)
        on conflict (session_id) do nothing;
      end if;
    end if;
  exception when others then
    raise warning 'my_pool_owner: %', sqlerrm;
  end;
  return v_answer;
end;
$$;
revoke execute on function public.my_pool_owner() from public, anon;
grant execute on function public.my_pool_owner() to authenticated;

-- Wie in 20261223200000, nur mit `current_pool_owner`: Eine VOLATILE Funktion würde hier je Zeile gerufen und nähme den Index weg.
create or replace function public.lock_my_pools()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null and coalesce(current_setting('request.path', true), '') !~ '^/rpc/' then
    perform 1 from public.sync_revisions s where s.owner_id in (auth.uid(), public.current_pool_owner()) order by s.owner_id for update;
  elsif auth.uid() is null and tg_op = 'DELETE' and pg_trigger_depth() = 1 and to_regprocedure('public.tombstone_days()') is null then
    -- `purge_expired`, bis 20261224150000 es selbst tut (danach wartet keine Kontolöschung mehr auf fremde Bestände): gleich alle Bestände beider Tabellen, sonst kämen sie nacheinander in wechselnder Folge.
    perform 1 from public.sync_revisions s where s.owner_id in (
      select r.owner_id from public.athlete_series r where r.deleted_at < now() - interval '90 days'
      union select d.owner_id from public.athlete_documents d where d.deleted_at < now() - interval '90 days') order by s.owner_id for update;
  end if;
  return null;
end;
$$;
revoke execute on function public.lock_my_pools() from public, anon, authenticated;

-- --- Aufräumen, täglich und für alle -----------------------------------------------------
--
-- Die Zählung nach 60 Tagen. Der Bestand je Sitzung geht mit der Anmeldung, nicht nach einer Frist: Ein Gerät, das nach
-- Monaten wiederkommt, räumte sonst doch.
create or replace function public.purge_app_sessions()
returns void
language sql volatile security definer set search_path = ''
as $$
  delete from public.app_sessions s where s.last_seen < current_date - 60;
  delete from public.app_session_pools p where not exists (select 1 from auth.sessions s where s.id = p.session_id);
  delete from public.app_gate_pools g where not exists (select 1 from auth.sessions s where s.user_id = g.user_id and s.created_at < g.noted_at);
$$;
revoke execute on function public.purge_app_sessions() from public, anon, authenticated;
grant execute on function public.purge_app_sessions() to service_role;
select cron.schedule('app-sessions-purge-daily', '47 3 * * *', $$select public.purge_app_sessions()$$);

-- --- Wie viele Geräte sind noch alt? -------------------------------------------------
--
-- Nenner: Sitzungen, die in den letzten 7 Tagen angemeldet oder erneuert wurden (das tut jede Fassung).
-- Alt ist, wer sich nicht mit einer genügenden Nummer gemeldet hat. Im Zweifel zählt ein Gerät als alt.
create or replace function public.app_version_share(p_schema integer)
returns table (devices bigint, old_devices bigint, old_share numeric)
language sql stable security definer set search_path = ''
as $$
  select count(*), count(*) filter (where a.session_id is null),
         round(count(*) filter (where a.session_id is null)::numeric / nullif(count(*), 0), 4)
    from auth.sessions s
    left join public.app_sessions a on a.session_id = s.id and a.schema_version >= p_schema
   where greatest(s.created_at, s.refreshed_at at time zone 'utc') > now() - interval '7 days'
     and (s.not_after is null or s.not_after > now());
$$;
revoke execute on function public.app_version_share(integer) from public, anon, authenticated;
grant execute on function public.app_version_share(integer) to service_role;

create or replace function public.app_gate_connected()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from pg_catalog.pg_db_role_setting s join pg_catalog.pg_roles r on r.oid = s.setrole
     where r.rolname = 'authenticator' and 'pgrst.db_pre_request=public.check_app_version' = any (s.setconfig));
$$;
revoke execute on function public.app_gate_connected() from public, anon, authenticated;
grant execute on function public.app_gate_connected() to service_role;

-- --- Die Grenze setzen -----------------------------------------------------------------
--
-- Heben nur, wenn 14 Tage um UND unter 2 % der Geräte alt sind. Früher nur mit einem Beleg für die Gefahr
-- (`p_danger`), dass Widerrufenes wiederkommt. Auch dann: Lesen und Schreiben, nie nur Schreiben, und nur der
-- betroffene Bereich. Senken geht immer und sofort.
create or replace function public.set_app_gate(p_area text, p_min_schema integer, p_danger text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_old      integer;
  v_released timestamptz;
  v_share    numeric;
begin
  select g.min_schema into v_old from public.app_gates g where g.area = p_area for update;
  if not found then raise exception 'unbekannter Bereich: %', p_area using errcode = '22023'; end if;
  if p_min_schema is null then raise exception 'Grenze fehlt' using errcode = '22004'; end if;
  if p_min_schema > v_old then
    if not public.app_gate_connected() then
      raise exception 'Die Prüfung vor jeder Anfrage ist nicht eingeschaltet' using errcode = '55000';
    end if;
    select r.released_at into v_released from public.app_releases r where r.schema_version = p_min_schema;
    if v_released is null or v_released > now() then
      raise exception 'Fassung % ist nicht als ausgeliefert vermerkt', p_min_schema using errcode = '55000';
    end if;
    -- Kommt der Kopf beim gehosteten Dienst nicht bis zur Datenbank, wiese die Grenze JEDE App ab. Darum muss sich vorher
    -- mindestens ein Gerät mit dieser Fassung gemeldet haben; das gilt auch für die frühere Sperre.
    if not exists (select 1 from public.app_sessions a where a.schema_version >= p_min_schema) then
      raise exception 'Noch kein Gerät hat sich mit Fassung % gemeldet: Die Grenze wiese auch die neue App ab', p_min_schema using errcode = '55000';
    end if;
    select s.old_share into v_share from public.app_version_share(p_min_schema) s;
    if char_length(btrim(coalesce(p_danger, ''))) < 20 then
      if v_released > now() - interval '14 days' then
        raise exception 'Übergangsfrist läuft noch bis %', v_released + interval '14 days' using errcode = '55000';
      end if;
      if v_share is null or v_share >= 0.02 then
        raise exception 'Anteil alter Geräte: %, Ziel unter 0.02', coalesce(v_share::text, 'unbekannt') using errcode = '55000';
      end if;
    end if;
  end if;
  update public.app_gates g set min_schema = p_min_schema, changed_at = now() where g.area = p_area;
  insert into public.app_gate_log (area, min_schema, old_share, danger) values (p_area, p_min_schema, v_share, nullif(btrim(p_danger), ''));
end;
$$;
revoke execute on function public.set_app_gate(text, integer, text) from public, anon, authenticated;
grant execute on function public.set_app_gate(text, integer, text) to service_role;

-- EINSCHALTEN (eigener Schritt, eigene Freigabe):
--   alter role authenticator set pgrst.db_pre_request = 'public.check_app_version'; notify pgrst, 'reload config';
-- RÜCKNAHME. Alte Geräte, deren Bestand während der Sperre gewechselt hat, bekommen weiter die alte Antwort und löschen nichts:
--   select public.set_app_gate('documents', 0); select public.set_app_gate('health', 0);      -- weist niemanden mehr ab
--   alter role authenticator reset pgrst.db_pre_request; notify pgrst, 'reload config';        -- Prüfung ganz aus
-- RÜCKBAU, erst nach der Rücknahme (und, falls eingespielt, nach dem Rückbau der Einwilligungsregel 20261224110000):
--   drop trigger a0_delete_only on public.athlete_documents;  drop trigger a0_delete_only on public.athlete_series;
--   drop trigger a0_delete_only on public.health_entries;     drop function public.refuse_unless_deletion();
--   drop function public.set_app_gate(text, integer, text), public.app_gate_connected(), public.app_version_share(integer),
--                 public.note_app_version(), public.check_app_version();
--   select cron.unschedule('app-sessions-purge-daily');  drop function public.purge_app_sessions();
--   `lock_my_pools` aus 20261223200000 und `my_pool_owner` aus 20260925110000 wieder anlegen, erst danach:
--   drop function public.current_pool_owner();
--   ACHTUNG, DATENVERLUST: Danach räumt jedes noch alte Gerät, dessen Zeile in `app_session_pools` auf `held` steht, beim
--   nächsten Abgleich seinen Bestand samt Ungesendetem. Vorher zählen: select count(*) from public.app_session_pools where held;
--   drop table public.app_session_pools, public.app_gate_pools, public.app_sessions, public.app_releases, public.app_gate_log, public.app_gates;
