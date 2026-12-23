-- =============================================================================
-- Gesundheitsdaten nur mit gültiger Einwilligung (SRV-1, Betreiberentscheidung A.6 vom 23.12.2026)
--
-- ZWEI EINWILLIGUNGEN, die nicht füreinander gelten:
--   `sensitive`  Schlaf, Stress, Puls, Körperfett, Beschwerden in Dokument und Tagebuch. Nachweis: `sensitive_consents`.
--                Diese Felder stehen lesbar in der Datenbank; der Server prüft sie Feld für Feld.
--   `health`     Labor, Symptome, Zyklus, Körperbild, Medikation, Fotos. Der Text zu `sensitive_consents` nimmt sie
--                ausdrücklich aus. Welche Kategorie zugesagt ist, steht nur im Chiffrat und soll dort bleiben.
--                Der Server bekommt darum einen eigenen Nachweis OHNE Kategorie: «für diese Person darf eine
--                verschlüsselte Zweitschrift im Konto liegen».
--
-- WAS DER SERVER BEI `health` NICHT PRÜFEN KANN: ob ein Eintrag zu einer widerrufenen Kategorie gehört, solange für
-- eine andere noch eine Zusage gilt. Das hält weiter nur die App ein.
--
-- WAS DIESE DATEI TUT: nichts Sichtbares. Beide Regeln sind AUS. Sie greifen erst, wenn sie eingeschaltet sind UND
-- die Fassungsgrenze (20261224100000) alle Geräte fernhält, die sie nicht kennen: Eine alte App, der nur das Schreiben
-- verweigert wird, verliert Widerrufe (V3). Sinkt die Grenze, ruht die Regel von selbst.
--
-- IMMER FREI: Lesen, Löschen, als gelöscht vermerken, Widerruf.
-- Setzt 20261224100000 voraus. Zweimal ausführbar.
-- =============================================================================

create table if not exists public.consent_rules (
  area         text primary key,
  -- Textfassungen, deren Zusage gilt.
  versions     text[] not null default '{}',
  -- Ab welcher Schemanummer die App die Abweisung versteht. Leer: noch keine, dann lässt sich nichts einschalten.
  needs_schema integer,
  enforced     boolean not null default false,
  constraint consent_rules_area check (area in ('sensitive', 'health')),
  constraint consent_rules_complete check (not enforced or (needs_schema > 0 and needs_schema is not null and cardinality(versions) > 0))
);
comment on table public.consent_rules is 'Ob der Server gesundheitsbezogene Angaben ohne gültige Einwilligung abweist, je Einwilligung.';
insert into public.consent_rules (area, versions, needs_schema) values ('sensitive', '{2026-10-13}', 53), ('health', '{}', null)
on conflict (area) do nothing;
alter table public.consent_rules enable row level security;  -- ohne Regel: niemand liest oder schreibt direkt
revoke all on table public.consent_rules from public, anon, authenticated;

create table if not exists public.health_layer_consents (
  id         bigint generated always as identity primary key,
  owner_id   uuid not null references auth.users (id) on delete cascade,
  athlete_id text not null,
  -- Leer: widerrufen, bevor es einen Nachweis gab.
  version    text,
  granted_at timestamptz,
  ended_at   timestamptz,
  -- 'withdrawn' = Widerruf, 'replaced' = durch die Zusage zu einer neuen Textfassung abgelöst, 'person_deleted' = Person gelöscht.
  ended_by   text,
  constraint health_layer_consents_athlete_len check (char_length(athlete_id) between 1 and 80),
  constraint health_layer_consents_version_len check (version is null or char_length(version) between 1 and 20),
  constraint health_layer_consents_open check (ended_at is not null or (version is not null and granted_at is not null)),
  constraint health_layer_consents_ended check ((ended_at is null) = (ended_by is null) and (ended_by is null or ended_by in ('withdrawn', 'replaced', 'person_deleted')))
);
comment on table public.health_layer_consents is
  'Nachweis (Art. 7 Abs. 1 DSGVO): für diese Person darf eine verschlüsselte Zweitschrift der Gesundheitsschicht im Konto liegen. Ohne Kategorie. Zeiten setzt der Server; Verlauf bleibt stehen.';
create unique index if not exists health_layer_consents_one_open on public.health_layer_consents (owner_id, athlete_id) where ended_at is null;
create index if not exists health_layer_consents_person_idx on public.health_layer_consents (owner_id, athlete_id, ended_at desc);

alter table public.health_layer_consents enable row level security;
drop policy if exists health_layer_consents_select_own on public.health_layer_consents;
create policy health_layer_consents_select_own on public.health_layer_consents
  for select to authenticated using ((select auth.uid()) = owner_id);
revoke all on table public.health_layer_consents from public, anon, authenticated;
grant select on table public.health_layer_consents to authenticated;  -- schreiben nur über die beiden Funktionen unten

-- SPERRREIHENFOLGE, überall dieselbe, sonst verklemmen sich Löschen, Widerruf und Schreiben:
--   1. Dokument der Person (Löschen: ganz; Zusage, Widerruf und neuer Eintrag: geteilt)   2. Zusage   3. Einträge, Freigaben
-- `delete_person` sperrt die Einträge, bevor sein Auslöser die Zusage beendet. Darum halten Schreiber die Zusage nur mit
-- KEY SHARE: Das Beenden wartet nicht auf sie. Der Widerruf nimmt FOR UPDATE und wartet.

-- --- Zusagen und widerrufen -------------------------------------------------------------
--
-- `p_seen_withdrawal`: das letzte Ende (`ended_at` eines Widerrufs oder einer Löschung), das das Gerät kennt, sonst leer.
-- So hebt eine Zusage, die ohne Netz gegeben wurde, nichts auf, von dem das Gerät nichts weiss.
-- Antwort `status`: ok · same · withdrawn (unbekanntes Ende, `withdrawn_at` steht dabei) · deleted (Person gelöscht) · version · age
create or replace function public.grant_health_consent(
  p_athlete_id text, p_version text, p_age_confirmed boolean, p_seen_withdrawal timestamptz default null
) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_open public.health_layer_consents%rowtype;
  v_last timestamptz;
begin
  if v_uid is null then raise exception 'nicht angemeldet' using errcode = '42501'; end if;
  if p_age_confirmed is not true then return jsonb_build_object('status', 'age'); end if;
  if not exists (select 1 from public.consent_rules r where r.area = 'health' and p_version = any (r.versions)) then
    return jsonb_build_object('status', 'version');
  end if;
  perform 1 from public.athlete_documents d where d.owner_id = v_uid and d.athlete_id = p_athlete_id for share;
  perform pg_advisory_xact_lock(hashtextextended('kydon-zusage:' || v_uid::text || ':' || p_athlete_id, 0));
  if exists (select 1 from public.athlete_documents d where d.owner_id = v_uid and d.athlete_id = p_athlete_id and d.deleted_at is not null) then
    return jsonb_build_object('status', 'deleted');
  end if;
  select max(c.ended_at) into v_last from public.health_layer_consents c
   where c.owner_id = v_uid and c.athlete_id = p_athlete_id and c.ended_by in ('withdrawn', 'person_deleted');
  -- Auf Millisekunden: genauer hält JavaScript keine Zeit.
  if date_trunc('milliseconds', v_last) is distinct from date_trunc('milliseconds', p_seen_withdrawal) then
    return jsonb_build_object('status', 'withdrawn', 'withdrawn_at', v_last);
  end if;
  select * into v_open from public.health_layer_consents c
   where c.owner_id = v_uid and c.athlete_id = p_athlete_id and c.ended_at is null for update;
  if found then
    if v_open.version = p_version then return jsonb_build_object('status', 'same', 'granted_at', v_open.granted_at); end if;
    update public.health_layer_consents c set ended_at = clock_timestamp(), ended_by = 'replaced' where c.id = v_open.id;
  end if;
  insert into public.health_layer_consents (owner_id, athlete_id, version, granted_at)
  values (v_uid, p_athlete_id, p_version, clock_timestamp()) returning * into v_open;
  return jsonb_build_object('status', 'ok', 'granted_at', v_open.granted_at);
end;
$$;
revoke execute on function public.grant_health_consent(text, text, boolean, timestamptz) from public, anon;
grant execute on function public.grant_health_consent(text, text, boolean, timestamptz) to authenticated;

-- Der Widerruf gilt sofort und nimmt die Zweitschrift dieser Person samt Freigaben mit. ENTFERNT, nicht vermerkt: Ein
-- Vermerk lebte nach einer neuen Zusage wieder auf. Er geht immer, auch ohne Nachweis, zweimal, bei ausgeschalteter
-- Regel und während einer Kontolöschung. Zuerst die Zusage, dann die Zeilen: Wer gerade schreibt, wird abgewartet.
create or replace function public.withdraw_health_consent(p_athlete_id text)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_at     timestamptz;
  v_rows   integer;
  v_shares integer;
begin
  if v_uid is null then raise exception 'nicht angemeldet' using errcode = '42501'; end if;
  perform 1 from public.athlete_documents d where d.owner_id = v_uid and d.athlete_id = p_athlete_id for share;
  perform pg_advisory_xact_lock(hashtextextended('kydon-zusage:' || v_uid::text || ':' || p_athlete_id, 0));
  perform 1 from public.health_layer_consents c where c.owner_id = v_uid and c.athlete_id = p_athlete_id and c.ended_at is null for update;
  update public.health_layer_consents c set ended_at = clock_timestamp(), ended_by = 'withdrawn'
   where c.owner_id = v_uid and c.athlete_id = p_athlete_id and c.ended_at is null returning c.ended_at into v_at;
  delete from public.health_entries h where h.owner_id = v_uid and h.athlete_id = p_athlete_id;
  get diagnostics v_rows = row_count;
  delete from public.health_shares s where s.owner_id = v_uid and s.athlete_id = p_athlete_id;
  get diagnostics v_shares = row_count;
  -- Auch ohne offenen Nachweis jedes Mal vermerken: Eine Zusage, die nur den früheren Widerruf kennt, darf diesen nicht aufheben.
  if v_at is null then
    insert into public.health_layer_consents (owner_id, athlete_id, ended_at, ended_by)
    values (v_uid, p_athlete_id, clock_timestamp(), 'withdrawn') returning ended_at into v_at;
  end if;
  return jsonb_build_object('status', 'ok', 'withdrawn_at', v_at, 'entries', v_rows, 'shares', v_shares);
end;
$$;
revoke execute on function public.withdraw_health_consent(text) from public, anon;
grant execute on function public.withdraw_health_consent(text) to authenticated;

-- Ist eine Person gelöscht, gilt ihre Zusage nicht weiter, gleich auf welchem Weg und wer im Team löscht. Kommt sie zurück,
-- wird neu gefragt. Den Verlauf hält die Zeile fest: Eine Löschung ist kein Widerruf.
create or replace function public.end_person_health_consent()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op <> 'DELETE' and new.deleted_at is null then return null; end if;
  update public.health_layer_consents c set ended_at = clock_timestamp(), ended_by = 'person_deleted'
   where c.owner_id = old.owner_id and c.athlete_id = old.athlete_id and c.ended_at is null;
  return null;
end;
$$;
revoke execute on function public.end_person_health_consent() from public, anon, authenticated;
drop trigger if exists athlete_documents_end_health_consent on public.athlete_documents;
create trigger athlete_documents_end_health_consent after update of deleted_at or delete on public.athlete_documents
  for each row when (old.deleted_at is null) execute function public.end_person_health_consent();

-- Sind die Daten eines Kontos gelöscht, gilt keine Zusage weiter. Widerrufe bleiben bis zum Ende des Anmeldekontos.
create or replace function public.end_health_consents()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.health_layer_consents c where c.owner_id = old.id and (c.ended_at is null or c.ended_by = 'person_deleted');
  return null;
end;
$$;
revoke execute on function public.end_health_consents() from public, anon, authenticated;
drop trigger if exists accounts_end_health_consents on public.accounts;
create trigger accounts_end_health_consents after delete on public.accounts for each row execute function public.end_health_consents();

-- --- Gilt die Regel gerade? ----------------------------------------------------------------
create or replace function public.consent_enforced(p_area text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.consent_rules r
      join public.app_gates g on g.area = case r.area when 'health' then 'health' else 'documents' end
     where r.area = p_area and r.enforced and g.min_schema >= r.needs_schema);
$$;
revoke execute on function public.consent_enforced(text) from public, anon, authenticated;
grant execute on function public.consent_enforced(text) to service_role;

create or replace function public.set_consent_rule(p_area text, p_enforced boolean, p_versions text[] default null, p_needs_schema integer default null)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.consent_rules r
     set enforced = p_enforced, versions = coalesce(p_versions, r.versions), needs_schema = coalesce(p_needs_schema, r.needs_schema)
   where r.area = p_area;
  if not found then raise exception 'unbekannter Bereich: %', p_area using errcode = '22023'; end if;
  if p_enforced and not (public.consent_enforced(p_area) and public.app_gate_connected()) then
    raise exception 'Zuerst die Fassungsgrenze: Geräte, die diese Regel nicht kennen, verlören sonst Widerrufe' using errcode = '55000';
  end if;
end;
$$;
revoke execute on function public.set_consent_rule(text, boolean, text[], integer) from public, anon, authenticated;
grant execute on function public.set_consent_rule(text, boolean, text[], integer) to service_role;

-- --- Gesundheitsschicht: Zusage je Person ------------------------------------------------------
--
-- Die Zusage sperren, BEVOR die Anweisung eine Zeile sperrt. Sonst hielte ein Schreiber die Zeile und wartete auf die
-- Zusage, während der Widerruf die Zusage hält und auf die Zeile wartet.
create or replace function public.lock_health_consents()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null then
    perform 1 from public.health_layer_consents c where c.owner_id = auth.uid() and c.ended_at is null order by c.id for key share;
  end if;
  return null;
end;
$$;
revoke execute on function public.lock_health_consents() from public, anon, authenticated;

create or replace function public.require_health_consent()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_new jsonb := to_jsonb(new) - 'payload';
  v_old jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) - 'payload' end;
  v_gone boolean := v_new ->> 'deleted_at' is not null;  -- health_shares hat die Spalte nicht: immer lebend
begin
  -- Ohne angemeldeten Nutzer schreibt der Server selbst (Migrationen, Wartung).
  if auth.uid() is null or not public.consent_enforced('health') then return new; end if;
  -- Ein Löschvermerk darf eine kurze Nutzlast tragen: die App hält darin fest, was widerrufen ist.
  if v_gone and octet_length(new.payload) <= 4096 then return new; end if;
  if tg_op = 'UPDATE' then
    -- Kein neuer Inhalt und nichts wieder zum Leben erweckt.
    if new.payload = old.payload and new.owner_id = old.owner_id and new.athlete_id = old.athlete_id
       and (v_gone or v_old ->> 'deleted_at' is null) then return new; end if;
  end if;
  -- Neu angelegt wird nur, solange niemand die Person gerade löscht. Danach zählt der Stand nach dem Warten.
  if tg_op = 'INSERT' then
    perform 1 from public.athlete_documents d where d.owner_id = new.owner_id and d.athlete_id = new.athlete_id for share;
  elsif v_old ->> 'deleted_at' is not null or new.athlete_id <> old.athlete_id then
    -- Wiederbeleben und Umhängen halten den Eintrag schon; auf das Dokument zu warten hiesse Verklemmung. Also nochmals versuchen lassen.
    begin
      perform 1 from public.athlete_documents d where d.owner_id = new.owner_id and d.athlete_id = new.athlete_id for share nowait;
    exception when lock_not_available then
      raise sqlstate 'PT409' using message = 'Person wird gerade geändert', detail = 'health', hint = 'retry';
    end;
  end if;
  perform 1 from public.health_layer_consents c join public.consent_rules r on r.area = 'health' and c.version = any (r.versions)
   where c.owner_id = new.owner_id and c.athlete_id = new.athlete_id and c.ended_at is null for key share of c;
  if not found then
    raise sqlstate 'PT403' using message = 'Einwilligung fehlt', detail = 'health', hint = 'consent_required';
  end if;
  return new;
end;
$$;
revoke execute on function public.require_health_consent() from public, anon, authenticated;

-- «b_» im Namen: nach dem Löschschutz («a_»), vor den übrigen.
drop trigger if exists b_consent_lock on public.health_entries;
create trigger b_consent_lock before insert or update on public.health_entries for each statement execute function public.lock_health_consents();
drop trigger if exists b_consent on public.health_entries;
create trigger b_consent before insert or update on public.health_entries for each row execute function public.require_health_consent();
drop trigger if exists b_consent_lock on public.health_shares;
create trigger b_consent_lock before insert or update on public.health_shares for each statement execute function public.lock_health_consents();
drop trigger if exists b_consent on public.health_shares;
create trigger b_consent before insert or update on public.health_shares for each row execute function public.require_health_consent();

-- --- Gesundheitsnahe Angaben in Dokument und Tagebuch -----------------------------------------------
--
-- Dieselbe Liste wie in src/domain/sensitiveData.ts. Ändert sie sich dort, ändert sie sich hier; der Prüffall
-- (tests/real/srv1/) vergleicht beide. Freitexte prüft keiner von beiden.
create or replace function public.sensitive_in_diary(p jsonb)
returns setof text
language sql immutable set search_path = ''
as $$
  select f.key || '=' || (p ->> f.key) from unnest(array['sleepHours', 'sleepQuality', 'energy', 'stress', 'soreness']) as f(key)
   where p ->> f.key is not null
  union all
  select 's:' || coalesce(s ->> 'id', '') || '/' || f.key || '=' || (s ->> f.key)
    from jsonb_path_query(p, '$.sessions[*]') s, unnest(array['giScore', 'energyFeel']) as f(key)
   where s ->> f.key is not null;
$$;

create or replace function public.sensitive_in_document(p jsonb)
returns setof text
language sql immutable set search_path = ''
as $$
  select 'profile/restingHr=' || (p -> 'profile' ->> 'restingHr') where p -> 'profile' ->> 'restingHr' is not null
  union all
  select 'body:' || coalesce(b ->> 'measuredOn', '') || '/' || f.key || '=' || (b ->> f.key)
    from jsonb_path_query(p, '$.biometrics[*]') b, unnest(array['bodyFatPercent', 'restingHr']) as f(key)
   where b ->> f.key is not null
  union all
  select 'readiness:' || coalesce(a ->> 'id', '') || '=' || (a ->> 'readiness')
    from jsonb_path_query(p, '$.assessments[*]') a where a ->> 'readiness' is not null
  union all
  select 'obs:' || coalesce(o ->> 'id', '') || '/' || (o ->> 'key') || '=' || coalesce(o ->> 'value', '')
    from jsonb_path_query(p, '$.observations[*]') o
   where o ->> 'key' = any (array['ck_u_l', 'doms', 'hrv_rmssd_ms', 'resting_hr_bpm', 'sleep_h', 'fat_mass_percent', 'lean_mass_kg',
                                  'dxa_fat_mass_percent', 'bia_fat_mass_percent', 'rmr_kcal_day'])
  union all
  select 'diary:' || coalesce(d ->> 'day', '') || '/' || v from jsonb_path_query(p, '$.diary[*]') d, public.sensitive_in_diary(d) v
  union all
  select 'unit:' || coalesce(b ->> 'id', '') || '|' || coalesce(c ->> 'sessionId', '') || '|' || coalesce(c ->> 'planDay', c ->> 'day', '') || '/' || f.key || '=' || (c ->> f.key)
    from jsonb_path_query(p, '$.trainingBlocks[*]') b, jsonb_path_query(b, '$.completions[*]') c, unnest(array['avgHr', 'maxHr', 'pain']) as f(key)
   where c ->> f.key is not null and (f.key <> 'pain' or c ->> 'pain' = 'true');
$$;
revoke execute on function public.sensitive_in_diary(jsonb), public.sensitive_in_document(jsonb) from public, anon, authenticated;

-- Gefragt wird, wer SCHREIBT, nicht wem der Bestand gehört: So entscheidet es die App im Team auch. Was unverändert schon
-- dort steht, darf mit zurück; nur Neues braucht die Zusage. Abgewiesen wird die Anfrage, nichts still weggelassen: Sonst
-- hielte das Gerät etwas für gesichert, das nirgends steht.
create or replace function public.require_sensitive_consent()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_new text[]; v_old text[];
begin
  if auth.uid() is null or not public.consent_enforced('sensitive') then return new; end if;
  if tg_table_name = 'athlete_documents' then
    v_new := array(select public.sensitive_in_document(new.document));
    if cardinality(v_new) = 0 then return new; end if;
    v_old := array(select public.sensitive_in_document(d.document) from public.athlete_documents d
                    where d.owner_id = new.owner_id and d.athlete_id = new.athlete_id
                      and (d.deleted_at is null or new.deleted_at is not null));
  else
    if new.kind <> 'diary' then return new; end if;
    v_new := array(select public.sensitive_in_diary(new.payload));
    if cardinality(v_new) = 0 then return new; end if;
    v_old := array(select public.sensitive_in_diary(s.payload) from public.athlete_series s
                    where s.owner_id = new.owner_id and s.athlete_id = new.athlete_id and s.kind = new.kind and s.entry_id = new.entry_id
                      and (s.deleted_at is null or new.deleted_at is not null));
  end if;
  -- Unverändertes darf mit zurück, auch in einem Löschvermerk. Wer Gelöschtes wiederbelebt, braucht die Zusage für alles.
  if not exists (select unnest(v_new) except select unnest(v_old)) then return new; end if;
  perform 1 from public.sensitive_consents c join public.consent_rules r on r.area = 'sensitive' and c.version = any (r.versions)
   where c.user_id = auth.uid() and c.withdrawn_at is null and c.age_confirmed for share of c;
  if not found then
    raise sqlstate 'PT403' using message = 'Einwilligung fehlt', detail = 'sensitive', hint = 'consent_required';
  end if;
  return new;
end;
$$;
revoke execute on function public.require_sensitive_consent() from public, anon, authenticated;
drop trigger if exists b_consent on public.athlete_documents;
create trigger b_consent before insert or update on public.athlete_documents for each row execute function public.require_sensitive_consent();
drop trigger if exists b_consent on public.athlete_series;
create trigger b_consent before insert or update on public.athlete_series for each row execute function public.require_sensitive_consent();

-- EINSCHALTEN (eigener Schritt, erst wenn `set_app_gate` durch ist):
--   select public.set_consent_rule('sensitive', true);
--   select public.set_consent_rule('health', true, '{<Textfassung>}', <Schemanummer der App, die den Nachweis schreibt>);
-- RÜCKNAHME, sofort und ohne Datenverlust: select public.set_consent_rule('sensitive', false); ebenso 'health'.
-- RÜCKBAU:
--   drop trigger b_consent on public.athlete_documents;  drop trigger b_consent on public.athlete_series;
--   drop trigger b_consent on public.health_entries;     drop trigger b_consent_lock on public.health_entries;
--   drop trigger b_consent on public.health_shares;      drop trigger b_consent_lock on public.health_shares;
--   drop trigger accounts_end_health_consents on public.accounts;
--   drop trigger athlete_documents_end_health_consent on public.athlete_documents;  drop function public.end_person_health_consent();
--   drop function public.require_sensitive_consent(), public.require_health_consent(), public.lock_health_consents(), public.end_health_consents(),
--                 public.sensitive_in_document(jsonb), public.sensitive_in_diary(jsonb), public.set_consent_rule(text, boolean, text[], integer),
--                 public.consent_enforced(text), public.withdraw_health_consent(text), public.grant_health_consent(text, text, boolean, timestamptz);
--   drop table public.consent_rules;   -- health_layer_consents stehen lassen: Nachweis
