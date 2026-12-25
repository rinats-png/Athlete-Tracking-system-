-- =============================================================================
-- Person im falschen Konto: kontrollierter Betreiberprozess (Betreiberentscheidungen vom 24.12.2026, 13:00 Nr. 2 und 19:00 Nr. 4)
--
-- NICHT EINGESPIELT. Zweimal ausführbar. Braucht 20261223240000 (person_uid) und 20261224140000, …150000.
--
-- NIEMAND ÜBERNIMMT SELBST. Beide Konten stimmen zu, und danach entscheidet der Betreiber. Kein Aufruf eines Nutzers bewegt Daten.
--
-- ABLAUF:
--   1. `offer_person`          Der INHABER des Bestands, in dem die Person steht, erzeugt einen Einmalcode (24 Stunden).
--   2. `preview_person_move`   Wer den Code hat, sieht Name und Umfang.
--   3. `request_person_move`   Das richtige Konto beantragt. Der Code ist verbraucht, es ändert sich NICHTS. Der Antrag gilt 14 Tage.
--   4. `review_person_move`    Der BETREIBER (nur Dienstzugang) sieht, um welche Konten es geht und was im Weg steht.
--   5. `decide_person_move`    Er genehmigt oder lehnt ab. Genehmigen verlangt die drei bestätigten Prüfungen (Identität beider Seiten, Berechtigung an der
--                              Person), ein Kürzel und ein Aktenzeichen. Erst dann ziehen Dokument und Trainingszeilen um, in EINER Transaktion.
--   Bis dahin kann jede Seite zurückziehen: `cancel_person_offer`, `withdraw_person_request`. Der Rückweg ist derselbe Prozess.
--   Ohne die Zustimmung beider Konten gibt es keinen Weg, auch nicht für den Betreiber.
--
-- KENNUNG: `person_uid` bleibt dieselbe, für immer; fehlt sie (Bestand von früher), wird sie beim Anbieten vergeben. `athlete_id` ist nur der
-- Platz im Bestand. Jede erste Person heisst dort `athlete-1`; ist der Platz besetzt, nennt die App einen neuen.
--
-- NIE ZUSAMMENFÜHREN: Steht im Ziel eine lebende Person mit derselben Kennung oder demselben Platz, wird nichts bewegt.
-- IM ZWEIFEL HALT: Bei jeder anderen Antwort als «ok» ist nichts geändert. Geprüft wird beim Antrag UND beim Entscheiden.
-- GESUNDHEITSANGABEN ziehen NICHT mit: Sie sind mit der Phrase des bisherigen Kontos verschlüsselt, und die Einwilligung gilt nur dort.
-- Solange dort lebende Zeilen stehen, hält der Umzug an; wer sie aufgeben will, sagt es beim Anbieten ausdrücklich.
--
-- PROTOKOLL: `person_moves`, für beide Seiten lesbar, ohne Code und ohne Inhalt. Kürzel und Aktenzeichen sieht nur der Betreiber; Namen,
-- E-Mail-Adressen und Ausweisdaten gehören NICHT hinein. Fällt mit einem der beiden Konten. Frist: offen bis zur rechtlichen Prüfung.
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
  requested_at timestamptz,
  accepted_at  timestamptz,  -- genehmigt und umgezogen
  rejected_at  timestamptz,
  cancelled_at timestamptz,
  operator_ref text,
  case_ref     text,
  checks       jsonb,        -- welche Prüfungen bestätigt sind, nur ja oder nein
  constraint person_moves_requested check ((requested_at is null) = (to_owner is null) and (requested_at is null) = (to_athlete is null)),
  constraint person_moves_one_end check (num_nonnulls(accepted_at, rejected_at, cancelled_at) <= 1),
  constraint person_moves_decided check ((accepted_at is null and rejected_at is null) or (requested_at is not null and operator_ref is not null and case_ref is not null)),
  constraint person_moves_refs check (coalesce(operator_ref, 'x') ~ '^[A-Za-z0-9_.-]{1,40}$' and coalesce(case_ref, 'x') ~ '^[A-Za-z0-9_./-]{1,80}$')
);
comment on table public.person_moves is
  'Protokoll: Person von einem Konto ins andere, angeboten, beantragt, vom Betreiber entschieden oder zurückgezogen. Kein Inhalt. Geschrieben nur von Funktionen.';
create unique index if not exists person_moves_one_open on public.person_moves (from_owner, from_athlete) where accepted_at is null and rejected_at is null and cancelled_at is null;
create index if not exists person_moves_to_idx on public.person_moves (to_owner);

alter table public.person_moves enable row level security;
revoke all on table public.person_moves from public, anon, authenticated;
grant select (id, person_uid, from_owner, from_athlete, to_owner, to_athlete, drop_health, offered_at, expires_at, requested_at, accepted_at, rejected_at, cancelled_at)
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
   where m.from_owner = v_uid and m.from_athlete = p_athlete_id and m.accepted_at is null and m.rejected_at is null and m.cancelled_at is null;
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
   where m.from_owner = auth.uid() and m.from_athlete = p_athlete_id and m.accepted_at is null and m.rejected_at is null and m.cancelled_at is null;
  return jsonb_build_object('status', case when found then 'ok' else 'same' end);
end;
$$;

-- Der Code ist zufällig (122 Bit) und nur als Prüfwert gespeichert. Falsch, abgelaufen und verbraucht antworten gleich.
create or replace function public.open_offer(p_code text)
returns public.person_moves
language sql stable security definer set search_path = ''
as $$
  select m from public.person_moves m
   where m.code_hash = encode(sha256(convert_to(p_code, 'UTF8')), 'hex') and m.requested_at is null and m.cancelled_at is null and m.expires_at > clock_timestamp();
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
           'sensitive', public.person_has_sensitive(d.owner_id, d.athlete_id),  -- dann braucht das Zielkonto eine gültige Zusage
           'series', (select count(*) from public.athlete_series s where s.owner_id = d.owner_id and s.athlete_id = d.athlete_id and s.deleted_at is null))
    into v_out from public.athlete_documents d
   where d.owner_id = v_move.from_owner and d.athlete_id = v_move.from_athlete and d.person_uid = v_move.person_uid and d.deleted_at is null;
  return coalesce(v_out, jsonb_build_object('status', 'gone'));
end;
$$;

-- Beide Konten, dann beide Zähler, immer in derselben Folge.
create or replace function public.lock_person_move(p_from uuid, p_to uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare v_id uuid;
begin
  for v_id in select u.id from unnest(array[p_from, p_to]) u(id) order by 1 loop perform public.refuse_if_deleted(v_id); end loop;
  insert into public.sync_revisions (owner_id) values (p_to) on conflict (owner_id) do nothing;
  perform 1 from public.sync_revisions s where s.owner_id in (p_from, p_to) order by s.owner_id for update;
end;
$$;

-- Was spricht dagegen? null = nichts. Nur hinter `lock_person_move`.
create or replace function public.person_move_blocked(p_move public.person_moves, p_to uuid, p_place text)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare v_there public.athlete_documents%rowtype;
begin
  -- Wer im Bestand eines anderen Teams arbeitet, sähe die Person dort nicht.
  if exists (select 1 from public.team_members m join public.teams t on t.id = m.team_id where m.user_id = p_to and m.role = 'coach' and t.owner_id <> p_to) then
    return jsonb_build_object('status', 'team');
  end if;
  perform 1 from public.athlete_documents d where d.owner_id = p_move.from_owner and d.athlete_id = p_move.from_athlete
     and d.person_uid = p_move.person_uid and d.deleted_at is null for update;
  if not found then return jsonb_build_object('status', 'gone'); end if;
  if exists (select 1 from public.athlete_series_held h where h.owner_id = p_move.from_owner and h.athlete_id = p_move.from_athlete) then
    return jsonb_build_object('status', 'conflict', 'why', 'held');
  end if;
  if not p_move.drop_health and exists (select 1 from public.health_entries h where h.owner_id = p_move.from_owner and h.athlete_id = p_move.from_athlete and h.deleted_at is null) then
    return jsonb_build_object('status', 'conflict', 'why', 'health');
  end if;
  if exists (select 1 from public.athlete_documents d where d.owner_id = p_to and d.person_uid = p_move.person_uid and d.deleted_at is null) then
    return jsonb_build_object('status', 'conflict', 'why', 'person');  -- dieselbe Person steht schon da: ein Mensch entscheidet, welche gilt
  end if;
  select * into v_there from public.athlete_documents d where d.owner_id = p_to and d.athlete_id = p_place for update;
  -- Frei ist nur, wo nie jemand war, oder der Vermerk DIESER Person (Rückweg). Auch Zeilen ohne Dokument gehören jemandem.
  if (found and (v_there.deleted_at is null or v_there.person_uid is distinct from p_move.person_uid))
     or exists (select 1 from public.athlete_series s where s.owner_id = p_to and s.athlete_id = p_place and s.deleted_at is null)
     or exists (select 1 from public.athlete_series_held h where h.owner_id = p_to and h.athlete_id = p_place)
     or exists (select 1 from public.health_entries h where h.owner_id = p_to and h.athlete_id = p_place and h.deleted_at is null) then
    return jsonb_build_object('status', 'conflict', 'why', 'place');
  end if;
  -- Gesundheitsnahe Angaben kommen nur in ein Konto mit gültiger Zusage. Fehlt sie oder ist sie widerrufen, wird nichts gekürzt, es wird gefragt.
  if public.person_has_sensitive(p_move.from_owner, p_move.from_athlete) and not public.sensitive_allowed(p_to) then
    return jsonb_build_object('status', 'conflict', 'why', 'consent');
  end if;
  return null;
end;
$$;
revoke execute on function public.lock_person_move(uuid, uuid), public.person_move_blocked(public.person_moves, uuid, text) from public, anon, authenticated;

-- p_athlete_id: der Platz im eigenen Bestand; null = derselbe wie bisher. Es zieht nichts um.
create or replace function public.request_person_move(p_code text, p_athlete_id text default null)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_move public.person_moves; v_place text; v_no jsonb; v_until timestamptz := clock_timestamp() + interval '14 days';
begin
  if v_uid is null then raise exception 'nicht angemeldet' using errcode = '42501'; end if;
  v_move := public.open_offer(p_code);
  if v_move.id is null then return jsonb_build_object('status', 'code'); end if;
  if v_move.from_owner = v_uid then return jsonb_build_object('status', 'same'); end if;
  v_place := coalesce(p_athlete_id, v_move.from_athlete);
  if char_length(v_place) not between 1 and 80 then raise exception 'Platz ungültig' using errcode = '22023'; end if;
  perform public.lock_person_move(v_move.from_owner, v_uid);
  -- Nach dem Warten noch einmal: Der Code kann inzwischen verbraucht oder zurückgezogen sein.
  v_move := public.open_offer(p_code);
  if v_move.id is null then return jsonb_build_object('status', 'code'); end if;
  perform 1 from public.person_moves m where m.id = v_move.id for update;
  v_no := public.person_move_blocked(v_move, v_uid, v_place);
  if v_no is not null then return v_no; end if;
  update public.person_moves m set to_owner = v_uid, to_athlete = v_place, requested_at = clock_timestamp(), expires_at = v_until, code_hash = null where m.id = v_move.id;
  perform public.log_security_event('person_move_requested', v_move.from_owner, null, jsonb_build_object('move', v_move.id));
  return jsonb_build_object('status', 'requested', 'move', v_move.id, 'person_uid', v_move.person_uid, 'expires_at', v_until);
end;
$$;

create or replace function public.withdraw_person_request(p_move uuid)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
begin
  update public.person_moves m set cancelled_at = clock_timestamp()
   where m.id = p_move and m.to_owner = auth.uid() and m.accepted_at is null and m.rejected_at is null and m.cancelled_at is null;
  return jsonb_build_object('status', case when found then 'ok' else 'same' end);
end;
$$;

-- BETREIBER, nur Dienstzugang ---------------------------------------------------------------------------------------------------------
create or replace function public.review_person_move(p_move uuid)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare v_move public.person_moves;
begin
  select * into v_move from public.person_moves m where m.id = p_move;
  if v_move.id is null or v_move.requested_at is null then return jsonb_build_object('status', 'gone'); end if;
  if num_nonnulls(v_move.accepted_at, v_move.rejected_at, v_move.cancelled_at) > 0 then return jsonb_build_object('status', 'closed'); end if;
  if v_move.expires_at <= clock_timestamp() then return jsonb_build_object('status', 'expired'); end if;
  perform public.lock_person_move(v_move.from_owner, v_move.to_owner);
  return jsonb_build_object('status', 'ok', 'from_owner', v_move.from_owner, 'to_owner', v_move.to_owner, 'person_uid', v_move.person_uid, 'requested_at', v_move.requested_at, 'expires_at', v_move.expires_at,
    'name', (select d.document -> 'name' from public.athlete_documents d where d.owner_id = v_move.from_owner and d.athlete_id = v_move.from_athlete and d.person_uid = v_move.person_uid and d.deleted_at is null),
    'sensitive', public.person_has_sensitive(v_move.from_owner, v_move.from_athlete), 'blocked', public.person_move_blocked(v_move, v_move.to_owner, v_move.to_athlete));
end;
$$;

-- p_checks: { "identity_from": true, "identity_to": true, "entitled": true }. p_operator und p_case: Kürzel und Aktenzeichen, keine Namen.
create or replace function public.decide_person_move(p_move uuid, p_approve boolean, p_operator text, p_case text, p_checks jsonb default '{}'::jsonb)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_move public.person_moves; v_doc public.athlete_documents%rowtype; v_rows integer; v_no jsonb; v_checks jsonb;
  v_claims text := current_setting('request.jwt.claims', true); v_sub text := current_setting('request.jwt.claim.sub', true);
begin
  if p_approve is null or p_operator is null or p_case is null then raise exception 'Entscheidung, Kürzel und Aktenzeichen angeben' using errcode = '22004'; end if;
  select * into v_move from public.person_moves m where m.id = p_move;
  if v_move.id is null or v_move.requested_at is null then return jsonb_build_object('status', 'gone'); end if;
  perform public.lock_person_move(v_move.from_owner, v_move.to_owner);
  select * into v_move from public.person_moves m where m.id = p_move for update;
  if num_nonnulls(v_move.accepted_at, v_move.rejected_at, v_move.cancelled_at) > 0 then return jsonb_build_object('status', 'closed'); end if;
  if v_move.expires_at <= clock_timestamp() then return jsonb_build_object('status', 'expired'); end if;
  select jsonb_object_agg(c, coalesce(p_checks -> c = 'true'::jsonb, false)) into v_checks from unnest(array['identity_from', 'identity_to', 'entitled']) c;

  if not p_approve then
    update public.person_moves m set rejected_at = clock_timestamp(), operator_ref = p_operator, case_ref = p_case, checks = v_checks where m.id = p_move;
    perform public.log_security_event('person_move_rejected', v_move.from_owner, null, jsonb_build_object('move', p_move));
    return jsonb_build_object('status', 'rejected', 'move', p_move);
  end if;
  if v_checks <> '{"identity_from": true, "identity_to": true, "entitled": true}'::jsonb then return jsonb_build_object('status', 'unchecked', 'checks', v_checks); end if;
  v_no := public.person_move_blocked(v_move, v_move.to_owner, v_move.to_athlete);
  if v_no is not null then return v_no; end if;
  select * into v_doc from public.athlete_documents d where d.owner_id = v_move.from_owner and d.athlete_id = v_move.from_athlete;

  -- Die Auslöser an den Tabellen urteilen über EINEN angemeldeten Nutzer; hier handelt keiner. Zähler, Vermerk und Leeren gelten weiter.
  perform set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true);
  delete from public.athlete_series s where s.owner_id = v_move.to_owner and s.athlete_id = v_move.to_athlete;  -- nur noch Vermerke dieser Person
  delete from public.athlete_documents d where d.owner_id = v_move.to_owner and d.athlete_id = v_move.to_athlete;
  insert into public.athlete_documents (owner_id, athlete_id, schema_version, document, device_id, person_uid)
  values (v_move.to_owner, v_move.to_athlete, v_doc.schema_version, case when v_doc.document ? 'id' then jsonb_set(v_doc.document, '{id}', to_jsonb(v_move.to_athlete)) else v_doc.document end, '', v_doc.person_uid);
  insert into public.athlete_series (owner_id, athlete_id, kind, entry_id, day, payload, device_id, schema_version)
  select v_move.to_owner, v_move.to_athlete, s.kind, s.entry_id, s.day, s.payload, '', s.schema_version
    from public.athlete_series s where s.owner_id = v_move.from_owner and s.athlete_id = v_move.from_athlete and s.deleted_at is null order by s.kind, s.entry_id;
  get diagnostics v_rows = row_count;
  update public.athlete_documents d set deleted_at = clock_timestamp(), device_id = '' where d.owner_id = v_move.from_owner and d.athlete_id = v_move.from_athlete;
  if v_move.drop_health then
    delete from public.health_erased e where e.owner_id = v_move.from_owner and e.athlete_id = v_move.from_athlete;
    delete from public.health_entries h where h.owner_id = v_move.from_owner and h.athlete_id = v_move.from_athlete;
    delete from public.health_shares s where s.owner_id = v_move.from_owner and s.athlete_id = v_move.from_athlete;
  end if;
  perform set_config('request.jwt.claims', coalesce(v_claims, ''), true), set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);

  update public.person_moves m set accepted_at = clock_timestamp(), operator_ref = p_operator, case_ref = p_case, checks = v_checks where m.id = p_move;
  perform public.log_security_event('person_moved', v_move.from_owner, null, jsonb_build_object('move', p_move));
  return jsonb_build_object('status', 'ok', 'athlete_id', v_move.to_athlete, 'person_uid', v_doc.person_uid, 'series', v_rows, 'move', p_move);
end;
$$;

revoke execute on function public.offer_person(text, boolean), public.cancel_person_offer(text), public.preview_person_move(text), public.request_person_move(text, text), public.withdraw_person_request(uuid),
  public.review_person_move(uuid), public.decide_person_move(uuid, boolean, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.offer_person(text, boolean), public.cancel_person_offer(text), public.preview_person_move(text), public.request_person_move(text, text), public.withdraw_person_request(uuid) to authenticated;
grant execute on function public.review_person_move(uuid), public.decide_person_move(uuid, boolean, text, text, jsonb) to service_role;

-- RÜCKBAU, vor …150000. Verschobene Personen bleiben, wo sie sind; das Protokoll geht verloren.
--   drop function public.decide_person_move(uuid, boolean, text, text, jsonb), public.review_person_move(uuid), public.withdraw_person_request(uuid), public.request_person_move(text, text),
--     public.person_move_blocked(public.person_moves, uuid, text), public.lock_person_move(uuid, uuid), public.preview_person_move(text), public.cancel_person_offer(text), public.offer_person(text, boolean),
--     public.open_offer(text), public.person_has_sensitive(uuid, text), public.sensitive_allowed(uuid);
--   drop table public.person_moves;
