-- =============================================================================
-- Person im falschen Konto: Korrekturweg zwischen zwei Konten (Betreiberentscheidung 2 vom 24.12.2026, 13:00)
--
-- NICHT EINGESPIELT. Zweimal ausführbar. Braucht 20261223240000 (person_uid) und 20261224140000, …150000.
--
-- WARUM: Eine versehentlich falsche Zuordnung muss korrigierbar sein, ohne dass jemand eine fremde Person bekommt oder verliert.
--
-- ABLAUF, beide Seiten stimmen zu:
--   1. `offer_person`   Der INHABER des Bestands, in dem die Person steht, erzeugt einen Einmalcode (24 Stunden). Es ändert sich nichts.
--   2. `preview_person_move`  Wer den Code hat, sieht Name und Umfang, bevor er annimmt.
--   3. `accept_person`  Das richtige Konto nimmt an: Dokument und Trainingszeilen ziehen in den eigenen Bestand um, in EINER Transaktion.
--      Beim bisherigen Konto bleibt ein Löschvermerk ohne Inhalt; seine Geräte entfernen die Person beim nächsten Abgleich.
--   Umkehrbar: Das neue Konto bietet sie auf demselben Weg zurück an.
--
-- KENNUNG: `person_uid` bleibt dieselbe, für immer; fehlt sie (Bestand von früher), wird sie beim Anbieten vergeben. `athlete_id` ist nur der
-- Platz im Bestand. Jede erste Person heisst dort `athlete-1`; ist der Platz besetzt, nennt die App einen neuen.
--
-- NIE ZUSAMMENFÜHREN: Steht im Ziel eine lebende Person mit derselben Kennung oder demselben Platz, wird nichts bewegt.
-- IM ZWEIFEL HALT: Bei jeder anderen Antwort als «ok» ist nichts geändert.
-- GESUNDHEITSANGABEN ziehen NICHT mit: Sie sind mit der Phrase des bisherigen Kontos verschlüsselt, und die Einwilligung gilt nur dort.
-- Solange dort lebende Zeilen stehen, hält das Annehmen an; wer sie aufgeben will, sagt es beim Anbieten ausdrücklich.
--
-- PROTOKOLL: `person_moves`, für beide Seiten lesbar, ohne Code und ohne Inhalt. Fällt mit einem der beiden Konten.
-- =============================================================================

do $$
begin
  if not exists (select 1 from pg_catalog.pg_attribute a where a.attrelid = 'public.athlete_documents'::regclass and a.attname = 'person_uid' and not a.attisdropped)
     or to_regprocedure('public.tombstone_days()') is null then
    raise exception 'Zuerst 20261223240000_person_uid und 20261224150000_empty_tombstones einspielen';
  end if;
end;
$$;

create table if not exists public.person_moves (
  id           uuid primary key default gen_random_uuid(),
  person_uid   text not null,
  from_owner   uuid not null references auth.users (id) on delete cascade,
  from_athlete text not null,
  to_owner     uuid references auth.users (id) on delete cascade,
  to_athlete   text,
  drop_health  boolean not null default false,
  code_hash    text unique,  -- nur solange das Angebot offen ist
  offered_at   timestamptz not null default clock_timestamp(),
  expires_at   timestamptz not null default clock_timestamp() + interval '24 hours',
  accepted_at  timestamptz,
  cancelled_at timestamptz,
  constraint person_moves_done check ((accepted_at is null) = (to_owner is null) and (accepted_at is null) = (to_athlete is null))
);
comment on table public.person_moves is
  'Protokoll: Person von einem Konto ins andere, angeboten, angenommen oder zurückgezogen. Kein Inhalt. Geschrieben nur von Funktionen.';
create unique index if not exists person_moves_one_open on public.person_moves (from_owner, from_athlete) where accepted_at is null and cancelled_at is null;
create index if not exists person_moves_to_idx on public.person_moves (to_owner);

alter table public.person_moves enable row level security;
revoke all on table public.person_moves from public, anon, authenticated;
grant select (id, person_uid, from_owner, from_athlete, to_owner, to_athlete, drop_health, offered_at, expires_at, accepted_at, cancelled_at)
  on table public.person_moves to authenticated;
drop policy if exists person_moves_select_party on public.person_moves;
create policy person_moves_select_party on public.person_moves
  for select to authenticated using ((select auth.uid()) in (from_owner, to_owner));

create or replace function public.offer_person(p_athlete_id text, p_drop_health boolean default false)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_doc public.athlete_documents%rowtype; v_code text := gen_random_uuid()::text; v_until timestamptz;
begin
  if v_uid is null then raise exception 'nicht angemeldet' using errcode = '42501'; end if;
  perform public.lock_sync_revision(v_uid);  -- immer der EIGENE Bestand: Teammitglieder können hier nichts anbieten
  select * into v_doc from public.athlete_documents d where d.owner_id = v_uid and d.athlete_id = p_athlete_id and d.deleted_at is null for update;
  if not found then return jsonb_build_object('status', 'gone'); end if;
  if v_doc.person_uid is null then
    update public.athlete_documents d set person_uid = gen_random_uuid()::text where d.owner_id = v_uid and d.athlete_id = p_athlete_id returning * into v_doc;
  end if;
  update public.person_moves m set cancelled_at = clock_timestamp(), code_hash = null
   where m.from_owner = v_uid and m.from_athlete = p_athlete_id and m.accepted_at is null and m.cancelled_at is null;
  insert into public.person_moves (person_uid, from_owner, from_athlete, drop_health, code_hash)
  values (v_doc.person_uid, v_uid, p_athlete_id, coalesce(p_drop_health, false), encode(sha256(convert_to(v_code, 'UTF8')), 'hex')) returning expires_at into v_until;
  return jsonb_build_object('status', 'ok', 'code', v_code, 'expires_at', v_until, 'person_uid', v_doc.person_uid);
end;
$$;

create or replace function public.cancel_person_offer(p_athlete_id text)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
begin
  update public.person_moves m set cancelled_at = clock_timestamp(), code_hash = null
   where m.from_owner = auth.uid() and m.from_athlete = p_athlete_id and m.accepted_at is null and m.cancelled_at is null;
  return jsonb_build_object('status', case when found then 'ok' else 'same' end);
end;
$$;

-- Der Code ist zufällig (122 Bit) und nur als Prüfwert gespeichert. Falsch, abgelaufen und verbraucht antworten gleich.
create or replace function public.open_offer(p_code text)
returns public.person_moves
language sql stable security definer set search_path = ''
as $$
  select m from public.person_moves m
   where m.code_hash = encode(sha256(convert_to(p_code, 'UTF8')), 'hex') and m.accepted_at is null and m.cancelled_at is null and m.expires_at > clock_timestamp();
$$;
revoke execute on function public.open_offer(text) from public, anon, authenticated;

-- Stehen gesundheitsnahe Angaben in Dokument oder Reihen dieser Person?
create or replace function public.person_has_sensitive(p_owner uuid, p_athlete_id text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.athlete_documents d where d.owner_id = p_owner and d.athlete_id = p_athlete_id and d.deleted_at is null
                    and public.without_new_sensitive(d.document, '{}'::jsonb) <> d.document)
      or exists (select 1 from public.athlete_series s where s.owner_id = p_owner and s.athlete_id = p_athlete_id and s.deleted_at is null
                    and s.kind in ('diary', 'decision') and jsonb_strip_nulls(public.entry_without_new(s.kind, s.payload, '{}'::jsonb)) <> jsonb_strip_nulls(s.payload));
$$;
revoke execute on function public.person_has_sensitive(uuid, text) from public, anon, authenticated;

-- Hat dieses Konto zugesagt und nicht widerrufen? Gesperrt bis zum Ende der Transaktion: Ein Widerruf wartet. Mit 20261224110000 zählt
-- nur eine dort genannte Fassung, ob die Regel eingeschaltet ist oder nicht.
create or replace function public.sensitive_allowed(p_user uuid)
returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare v_version text; v_ok boolean;
begin
  select c.version into v_version from public.sensitive_consents c where c.user_id = p_user and c.withdrawn_at is null and c.age_confirmed for share;
  if not found then return false; end if;
  if to_regclass('public.consent_rules') is null then return true; end if;
  execute 'select exists (select 1 from public.consent_rules r where r.area = ''sensitive'' and $1 = any (r.versions))' into v_ok using v_version;
  return v_ok;
end;
$$;
revoke execute on function public.sensitive_allowed(uuid) from public, anon, authenticated;

create or replace function public.preview_person_move(p_code text)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_move public.person_moves := public.open_offer(p_code); v_out jsonb;
begin
  if v_move.id is null then return jsonb_build_object('status', 'code'); end if;
  select jsonb_build_object('status', 'ok', 'name', d.document -> 'name', 'person_uid', d.person_uid, 'athlete_id', d.athlete_id, 'expires_at', v_move.expires_at,
           'sensitive', public.person_has_sensitive(d.owner_id, d.athlete_id),  -- dann verlangt das Annehmen eine gültige Zusage
           'series', (select count(*) from public.athlete_series s where s.owner_id = d.owner_id and s.athlete_id = d.athlete_id and s.deleted_at is null))
    into v_out from public.athlete_documents d
   where d.owner_id = v_move.from_owner and d.athlete_id = v_move.from_athlete and d.person_uid = v_move.person_uid and d.deleted_at is null;
  return coalesce(v_out, jsonb_build_object('status', 'gone'));
end;
$$;

-- p_athlete_id: der Platz im eigenen Bestand; null = derselbe wie bisher.
create or replace function public.accept_person(p_code text, p_athlete_id text default null)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid(); v_move public.person_moves; v_doc public.athlete_documents%rowtype; v_there public.athlete_documents%rowtype;
  v_place text; v_id uuid; v_rows integer; v_claims text := current_setting('request.jwt.claims', true); v_sub text := current_setting('request.jwt.claim.sub', true);
begin
  if v_uid is null then raise exception 'nicht angemeldet' using errcode = '42501'; end if;
  v_move := public.open_offer(p_code);
  if v_move.id is null then return jsonb_build_object('status', 'code'); end if;
  if v_move.from_owner = v_uid then return jsonb_build_object('status', 'same'); end if;
  -- Wer im Bestand eines anderen Teams arbeitet, sähe die Person dort nicht.
  if public.my_pool_owner() is distinct from v_uid then return jsonb_build_object('status', 'team'); end if;

  -- Beide Konten, dann beide Zähler, immer in derselben Folge.
  for v_id in select u.id from unnest(array[v_move.from_owner, v_uid]) u(id) order by 1 loop perform public.refuse_if_deleted(v_id); end loop;
  insert into public.sync_revisions (owner_id) values (v_uid) on conflict (owner_id) do nothing;
  perform 1 from public.sync_revisions s where s.owner_id in (v_move.from_owner, v_uid) order by s.owner_id for update;
  -- Nach dem Warten noch einmal: Der Code kann inzwischen verbraucht oder zurückgezogen sein.
  v_move := public.open_offer(p_code);
  if v_move.id is null then return jsonb_build_object('status', 'code'); end if;
  perform 1 from public.person_moves m where m.id = v_move.id for update;

  select * into v_doc from public.athlete_documents d where d.owner_id = v_move.from_owner and d.athlete_id = v_move.from_athlete
     and d.person_uid = v_move.person_uid and d.deleted_at is null for update;
  if not found then return jsonb_build_object('status', 'gone'); end if;
  if exists (select 1 from public.athlete_series_held h where h.owner_id = v_move.from_owner and h.athlete_id = v_move.from_athlete) then
    return jsonb_build_object('status', 'conflict', 'why', 'held');
  end if;
  if not v_move.drop_health and exists (select 1 from public.health_entries h where h.owner_id = v_move.from_owner and h.athlete_id = v_move.from_athlete and h.deleted_at is null) then
    return jsonb_build_object('status', 'conflict', 'why', 'health');
  end if;

  v_place := coalesce(p_athlete_id, v_move.from_athlete);
  if char_length(v_place) not between 1 and 80 then raise exception 'Platz ungültig' using errcode = '22023'; end if;
  if exists (select 1 from public.athlete_documents d where d.owner_id = v_uid and d.person_uid = v_move.person_uid and d.deleted_at is null) then
    return jsonb_build_object('status', 'conflict', 'why', 'person');  -- dieselbe Person steht schon da: ein Mensch entscheidet, welche gilt
  end if;
  select * into v_there from public.athlete_documents d where d.owner_id = v_uid and d.athlete_id = v_place for update;
  -- Frei ist nur, wo nie jemand war, oder der Vermerk DIESER Person (Rückweg). Auch Zeilen ohne Dokument gehören jemandem.
  if (found and (v_there.deleted_at is null or v_there.person_uid is distinct from v_move.person_uid))
     or exists (select 1 from public.athlete_series s where s.owner_id = v_uid and s.athlete_id = v_place and s.deleted_at is null)
     or exists (select 1 from public.athlete_series_held h where h.owner_id = v_uid and h.athlete_id = v_place)
     or exists (select 1 from public.health_entries h where h.owner_id = v_uid and h.athlete_id = v_place and h.deleted_at is null) then
    return jsonb_build_object('status', 'conflict', 'why', 'place');
  end if;
  -- Gesundheitsnahe Angaben kommen nur in ein Konto mit gültiger Zusage. Fehlt sie oder ist sie widerrufen, wird nichts gekürzt, es wird gefragt.
  if public.person_has_sensitive(v_move.from_owner, v_move.from_athlete) and not public.sensitive_allowed(v_uid) then
    return jsonb_build_object('status', 'conflict', 'why', 'consent');
  end if;

  -- Ab hier sind alle Rechte geprüft. Die Auslöser an den Tabellen urteilen über EINEN angemeldeten Nutzer und EINEN Bestand;
  -- hier sind es zwei. Darum laufen sie wie bei der Wartung, ohne Nutzer. Zähler, Vermerk und Leeren gelten weiter.
  perform set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true);
  delete from public.athlete_series s where s.owner_id = v_uid and s.athlete_id = v_place;  -- nur noch Vermerke dieser Person
  delete from public.athlete_documents d where d.owner_id = v_uid and d.athlete_id = v_place;
  insert into public.athlete_documents (owner_id, athlete_id, schema_version, document, device_id, person_uid)
  values (v_uid, v_place, v_doc.schema_version, case when v_doc.document ? 'id' then jsonb_set(v_doc.document, '{id}', to_jsonb(v_place)) else v_doc.document end, '', v_doc.person_uid);
  insert into public.athlete_series (owner_id, athlete_id, kind, entry_id, day, payload, device_id, schema_version)
  select v_uid, v_place, s.kind, s.entry_id, s.day, s.payload, '', s.schema_version
    from public.athlete_series s where s.owner_id = v_move.from_owner and s.athlete_id = v_move.from_athlete and s.deleted_at is null order by s.kind, s.entry_id;
  get diagnostics v_rows = row_count;
  update public.athlete_documents d set deleted_at = clock_timestamp(), device_id = '' where d.owner_id = v_move.from_owner and d.athlete_id = v_move.from_athlete;
  if v_move.drop_health then
    delete from public.health_erased e where e.owner_id = v_move.from_owner and e.athlete_id = v_move.from_athlete;
    delete from public.health_entries h where h.owner_id = v_move.from_owner and h.athlete_id = v_move.from_athlete;
    delete from public.health_shares s where s.owner_id = v_move.from_owner and s.athlete_id = v_move.from_athlete;
  end if;
  perform set_config('request.jwt.claims', coalesce(v_claims, ''), true), set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);

  update public.person_moves m set to_owner = v_uid, to_athlete = v_place, accepted_at = clock_timestamp(), code_hash = null where m.id = v_move.id;
  perform public.log_security_event('person_moved', v_move.from_owner, null, jsonb_build_object('move', v_move.id));
  return jsonb_build_object('status', 'ok', 'athlete_id', v_place, 'person_uid', v_doc.person_uid, 'series', v_rows, 'move', v_move.id);
end;
$$;

revoke execute on function public.offer_person(text, boolean), public.cancel_person_offer(text), public.preview_person_move(text), public.accept_person(text, text) from public, anon;
grant execute on function public.offer_person(text, boolean), public.cancel_person_offer(text), public.preview_person_move(text), public.accept_person(text, text) to authenticated;

-- RÜCKBAU, vor …150000. Verschobene Personen bleiben, wo sie sind; das Protokoll geht verloren.
--   drop function public.accept_person(text, text), public.preview_person_move(text), public.cancel_person_offer(text), public.offer_person(text, boolean), public.open_offer(text),
--     public.person_has_sensitive(uuid, text), public.sensitive_allowed(uuid);
--   drop table public.person_moves;
