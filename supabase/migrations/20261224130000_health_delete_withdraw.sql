-- =============================================================================
-- Löschen und Widerrufen der verschlüsselten Gesundheitsschicht, am Server wirksam und nachweisbar
-- (Betreiberentscheidung 3 vom 24.12.2026, 13:00)
--
-- NICHT EINGESPIELT. Läuft auf dem Datenstand der ausgelieferten App (bis 20261005110000) UND auf jedem späteren, mit und
-- ohne 20261224100000 bis …120000. Zweimal ausführbar. Aufrufe für beide Apps: docs/sprint/SERVERSCHUTZ.md.
--
-- WARUM: In der ausgelieferten App erreicht weder das Löschen noch der Widerruf eines Eintrags den Server. Sicher ist nur eine
-- ausdrückliche Ansage je Eintrag; «fehlt auf dem Gerät» ist keine.
--
--   LÖSCHEN  `delete_health_entries`: diese Einträge. Der Inhalt fällt sofort. Es bleibt ein Vermerk, damit andere Geräte den
--            Eintrag auch entfernen: Zeitpunkt und, wenn die App sie mitgibt, die VERSCHLÜSSELTE Kennung des Eintrags (höchstens
--            512 Byte). Alte Geräte beleben ihn nicht wieder. Weiter erfassen darf man.
--   WIDERRUF `withdraw_health`: für eine Person oder das ganze Konto. Alle lebenden Zeilen und Freigaben fallen ganz, ohne neuen Vermerk.
--            Von früher ausdrücklich Gelöschtem bleibt bis zu seiner Frist nur die Kennung (`health_erased`): Sonst brächte ein altes
--            Gerät es nach einer neuen Erlaubnis zurück. Ab dann nimmt der Server nichts mehr an, von keinem Gerät, bis `allow_health` ausdrücklich wieder erlaubt.
--            Der Widerruf EINER Kategorie: `delete_health_entries` mit p_reason 'withdrawn' und p_share; welche Kategorie das war,
--            erfährt der Server nur, wenn dafür eine Freigabe an Trainer bestand (sie steht dort heute schon im Klartext).
--
--   VERMERK  trägt keinen Inhalt, auf welchem Weg er auch entsteht (`zz_tombstone`). Ausnahmen: die verschlüsselte Kennung aus
--            `delete_health_entries`, und die EINE Zeile mit den Einwilligungen, die `delete_person` nennt. Ein Vermerk nimmt nichts
--            Neues auf, und seine Frist beginnt nicht neu.
--
-- NACHWEIS: `health_deletions` (was, wann, wie viele Zeilen; ohne Kategorie und Kennung des Eintrags; 90 Tage, wie die Vermerke)
-- und `health_withdrawals` (Widerruf und erneute Erlaubnis; bleibt, solange es das Konto gibt). Beides liest nur das Konto selbst;
-- schreiben können es nur die Funktionen, die Zeiten setzt der Server.
--
-- SPERREN: Konto (…140000) · Dokument · Gesundheitsschicht des Kontos · Zeilen.
-- =============================================================================

alter table public.health_entries add column if not exists erased boolean not null default false;
comment on column public.health_entries.erased is 'Ausdrücklich gelöscht (delete_health_entries): Eine App ohne Fassungskopf belebt die Zeile nicht wieder.';

create table if not exists public.health_deletions (
  id         bigint generated always as identity primary key,
  owner_id   uuid not null references auth.users (id) on delete cascade,
  athlete_id text not null,  -- '' = ganzes Konto
  reason     text not null,
  entries    integer not null,
  shares     integer not null,
  at         timestamptz not null default clock_timestamp(),
  constraint health_deletions_reason check (reason in ('deleted', 'withdrawn'))
);
comment on table public.health_deletions is
  'Nachweis: wann wie viele verschlüsselte Zeilen und Freigaben gelöscht wurden und ob durch Löschen oder Widerruf. Kein Inhalt, keine Kategorie. 90 Tage.';
create index if not exists health_deletions_owner_idx on public.health_deletions (owner_id, at);

create table if not exists public.health_withdrawals (
  owner_id     uuid not null references auth.users (id) on delete cascade,
  athlete_id   text not null,  -- '' = ganzes Konto
  withdrawn_at timestamptz not null,
  lifted_at    timestamptz,
  primary key (owner_id, athlete_id),
  constraint health_withdrawals_athlete_len check (char_length(athlete_id) <= 80)
);
comment on table public.health_withdrawals is
  'Nachweis: Widerruf der verschlüsselten Zweitschrift je Person oder fürs ganze Konto, und wann sie wieder erlaubt wurde.';

alter table public.health_deletions   enable row level security;
alter table public.health_withdrawals enable row level security;
revoke all on table public.health_deletions, public.health_withdrawals from public, anon, authenticated;
grant select on table public.health_deletions, public.health_withdrawals to authenticated;
drop policy if exists health_deletions_select_own on public.health_deletions;
create policy health_deletions_select_own on public.health_deletions
  for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists health_withdrawals_select_own on public.health_withdrawals;
create policy health_withdrawals_select_own on public.health_withdrawals
  for select to authenticated using ((select auth.uid()) = owner_id);

-- Seit wann gilt ein Widerruf? null = keiner. Eine Erlaubnis für die Person geht einem älteren Widerruf des Kontos vor,
-- ebenso eine jüngere Einwilligung nach 20261224110000 (die Tabelle gibt es erst dort, darum ausgeschrieben).
create or replace function public.health_withdrawn_at(p_owner uuid, p_athlete_id text)
returns timestamptz
language plpgsql stable security definer set search_path = ''
as $$
declare v_at timestamptz; v_all timestamptz; v_lifted timestamptz; v_granted timestamptz;
begin
  select w.withdrawn_at into v_all from public.health_withdrawals w where w.owner_id = p_owner and w.athlete_id = '' and w.lifted_at is null;
  select case when w.lifted_at is null then w.withdrawn_at end, w.lifted_at into v_at, v_lifted
    from public.health_withdrawals w where w.owner_id = p_owner and w.athlete_id = p_athlete_id and p_athlete_id <> '';
  if v_all > v_lifted or v_lifted is null then v_at := greatest(v_at, v_all); end if;
  if v_at is not null and to_regclass('public.health_layer_consents') is not null then
    execute 'select max(c.granted_at) from public.health_layer_consents c where c.owner_id = $1 and c.athlete_id = $2 and c.ended_at is null'
      into v_granted using p_owner, p_athlete_id;
    if v_granted > v_at then return null; end if;
  end if;
  return v_at;
end;
$$;
revoke execute on function public.health_withdrawn_at(uuid, text) from public, anon, authenticated;

-- Schreiber teilen sich die Sperre, Löschen und Widerruf haben sie allein: Was eben noch unterwegs ist, wird abgewartet und mitgelöscht;
-- was danach kommt, sieht den Widerruf. Je ANWEISUNG, also vor der ersten Zeilensperre.
create or replace function public.lock_health_shared()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null then perform pg_advisory_xact_lock_shared(hashtextextended('kydon-gesundheit:' || auth.uid()::text, 0)); end if;
  return null;
end;
$$;
revoke execute on function public.lock_health_shared() from public, anon, authenticated;

create or replace function public.lock_health_alone(p_athlete_id text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'nicht angemeldet' using errcode = '42501'; end if;
  if char_length(p_athlete_id) > 80 then raise exception 'Personenkennung zu lang' using errcode = '22023'; end if;
  if to_regprocedure('public.refuse_if_deleted(uuid)') is not null then execute 'select public.refuse_if_deleted($1)' using v_uid; end if;
  perform 1 from public.athlete_documents d where d.owner_id = v_uid and (p_athlete_id = '' or d.athlete_id = p_athlete_id) order by d.athlete_id for share;
  perform pg_advisory_xact_lock(hashtextextended('kydon-gesundheit:' || v_uid::text, 0));
  delete from public.health_deletions l where l.owner_id = v_uid and l.at < now() - interval '90 days';
  delete from public.health_erased e where e.owner_id = v_uid and e.deleted_at < now() - interval '90 days';
  return v_uid;
end;
$$;
revoke execute on function public.lock_health_alone(text) from public, anon, authenticated;

-- Alte Apps: überspringen. Eine Ablehnung hielte ihren Abgleich aller folgenden Personen an, und auf dem Gerät geht nichts verloren.
-- Neue Apps (mit Fassungskopf): 403 mit Hinweis; sie fragen. Fremde sortiert die Zeilenregel aus, darum zuerst der Zugriff.
create or replace function public.health_withdrawn_guard()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is distinct from new.owner_id then return new; end if;
  if tg_op = 'UPDATE' and to_jsonb(new) - 'payload' ->> 'deleted_at' is not null then return new; end if;
  if public.health_withdrawn_at(new.owner_id, new.athlete_id) is null then return new; end if;
  if coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-client-info', '') ~ '^kydon-schema/[0-9]{1,3}$' then
    raise sqlstate 'PT403' using message = 'Der Widerruf gilt weiter', detail = 'health', hint = 'consent_withdrawn';
  end if;
  return null;
end;
$$;
revoke execute on function public.health_withdrawn_guard() from public, anon, authenticated;

-- Ausdrücklich Gelöschtes: Eine App ohne Fassungskopf überschreibt es nicht. Eine neue App weiss, was sie tut.
create or replace function public.health_erased_guard()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or auth.uid() is distinct from old.owner_id or new.deleted_at is not null then return new; end if;
  if coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-client-info', '') !~ '^kydon-schema/[0-9]{1,3}$' then return null; end if;
  new.erased := false;
  return new;
end;
$$;
revoke execute on function public.health_erased_guard() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['health_entries', 'health_shares'] loop
    execute format('drop trigger if exists a0_health_lock on public.%I', t);
    execute format('create trigger a0_health_lock before insert or update or delete on public.%I for each statement execute function public.lock_health_shared()', t);
    execute format('drop trigger if exists a_withdrawn on public.%I', t);
    execute format('create trigger a_withdrawn before insert or update on public.%I for each row execute function public.health_withdrawn_guard()', t);
  end loop;
end;
$$;
drop trigger if exists a_erased on public.health_entries;
create trigger a_erased before update on public.health_entries
  for each row when (old.erased) execute function public.health_erased_guard();

-- VERMERKE --------------------------------------------------------------------
-- Rechte des Aufrufers, mit Absicht: So ist zu sehen, ob eine der geprüften Funktionen schreibt oder jemand direkt.
create or replace function public.health_tombstone()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.deleted_at is null then new.erased := false; return new; end if;
  -- delete_health_entries, allow_health; `erased_again` läuft als Auslöser im Schreiben des Nutzers und nennt darum die Zeile.
  if new.erased and (current_user not in ('authenticated', 'anon') or coalesce(current_setting('kydon.erased', true), '') = new.entry_id) then return new; end if;
  if tg_op = 'UPDATE' then
    if old.deleted_at is not null then
      new.payload := old.payload; new.erased := old.erased;
      if auth.uid() is not null then new.deleted_at := old.deleted_at; end if;
      return new;
    end if;
  end if;
  new.erased := false;
  if auth.uid() is not null then new.deleted_at := least(new.deleted_at, clock_timestamp()); end if;  -- eine vorgehende Uhr verlängert keine Frist
  -- Gesetzt nur von `delete_person` (20261223210000), nur für diese eine Zeile und diese eine Anweisung.
  if coalesce(current_setting('kydon.keep_health', true), '') <> new.entry_id or octet_length(new.payload) > 4096 then new.payload := 'v1.'; end if;
  return new;
end;
$$;
revoke execute on function public.health_tombstone() from public, anon, authenticated;

-- Beim ersten Mal auch, was schon dort liegt; ohne Zeitstempel, sonst holte jedes Gerät alle Vermerke noch einmal.
do $$
begin
  if not exists (select 1 from pg_catalog.pg_trigger t where t.tgrelid = 'public.health_entries'::regclass and t.tgname = 'zz_tombstone') then
    alter table public.health_entries disable trigger user;
    update public.health_entries set payload = 'v1.' where deleted_at is not null and payload <> 'v1.';
    alter table public.health_entries enable trigger user;
  end if;
end;
$$;
drop trigger if exists zz_tombstone on public.health_entries;
create trigger zz_tombstone before insert or update on public.health_entries for each row execute function public.health_tombstone();

-- WAS EINEN WIDERRUF ÜBERLEBT: In `health_entries` bleibt nach dem Widerruf keine Zeile, auch kein Vermerk. Über ausdrücklich Gelöschtes
-- wandern Kennung und Zeitpunkt hierher, auch wenn der Widerruf aus 20261224110000 löscht. Mit der neuen Erlaubnis kommen sie als Vermerk zurück.
-- Der direkte Weg der Apps (neue Phrase: alles weg, danach heissen alle Einträge anders) und die Wartung lassen nichts zurück.
create table if not exists public.health_erased (
  owner_id   uuid not null references auth.users (id) on delete cascade,
  athlete_id text not null,
  entry_id   text not null,
  payload    text not null,  -- wie im Vermerk: 'v1.' oder die verschlüsselte Kennung
  deleted_at timestamptz not null,
  primary key (owner_id, athlete_id, entry_id),
  constraint health_erased_size check (octet_length(payload) <= 512)
);
comment on table public.health_erased is 'Während eines Widerrufs: Kennungen ausdrücklich gelöschter Einträge, damit sie danach nicht wieder aufleben. Kein Inhalt. Frist wie die Vermerke.';
alter table public.health_erased enable row level security;  -- ohne Regel: niemand liest oder schreibt direkt
revoke all on table public.health_erased from public, anon, authenticated;

create or replace function public.keep_erased()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if auth.uid() is not null and current_user not in ('authenticated', 'anon') and coalesce(current_setting('kydon.reopen', true), '') <> 'on' then
    insert into public.health_erased (owner_id, athlete_id, entry_id, payload, deleted_at) values (old.owner_id, old.athlete_id, old.entry_id, old.payload, old.deleted_at)
    on conflict (owner_id, athlete_id, entry_id) do update set payload = excluded.payload, deleted_at = excluded.deleted_at;
  end if;
  return old;
end;
$$;
revoke execute on function public.keep_erased() from public, anon, authenticated;
drop trigger if exists a_keep_erased on public.health_entries;
create trigger a_keep_erased before delete on public.health_entries
  for each row when (old.erased and old.deleted_at is not null) execute function public.keep_erased();

-- Wird auf anderem Weg wieder erlaubt (`grant_health_consent`), entsteht der Vermerk beim ersten Versuch, den Eintrag hochzuladen.
-- «a_x»: nach `a_withdrawn`, das während des Widerrufs schon vorher überspringt oder abweist.
create or replace function public.erased_again()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_was public.health_erased%rowtype;
begin
  if auth.uid() is distinct from new.owner_id then return new; end if;
  delete from public.health_erased e where e.owner_id = new.owner_id and e.athlete_id = new.athlete_id and e.entry_id = new.entry_id returning * into v_was;
  if not found then return new; end if;
  perform set_config('kydon.erased', new.entry_id, true);  -- für `health_tombstone`
  new.payload := v_was.payload; new.deleted_at := v_was.deleted_at; new.device_id := ''; new.erased := true;
  return new;
end;
$$;
revoke execute on function public.erased_again() from public, anon, authenticated;
drop trigger if exists a_x_erased on public.health_entries;
create trigger a_x_erased before insert on public.health_entries
  for each row when (new.deleted_at is null) execute function public.erased_again();

-- LÖSCHEN ---------------------------------------------------------------------
-- p_entries: [{"id": entry_id, "payload": Chiffrat der blossen Kennung, freiwillig}], höchstens 500.
create or replace function public.delete_health_entries(p_athlete_id text, p_entries jsonb, p_reason text default 'deleted', p_share text default null)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare v_uid uuid; v_wanted integer; v_found integer; v_rows integer; v_shares integer := 0; v_at timestamptz;
begin
  if jsonb_typeof(p_entries) is distinct from 'array' or jsonb_array_length(p_entries) > 500 then
    raise exception 'höchstens 500 Einträge je Aufruf' using errcode = '22023';
  end if;
  if p_reason is null or p_reason not in ('deleted', 'withdrawn') or coalesce(p_athlete_id, '') = '' then
    raise exception 'Grund oder Person fehlt' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_to_recordset(p_entries) as e(id text, payload text)
              where e.id is null or e.payload not like 'v1.%' or octet_length(e.payload) > 512) then
    raise exception 'Ein Vermerk trägt nur die verschlüsselte Kennung (höchstens 512 Byte)' using errcode = '22023';
  end if;
  v_uid := public.lock_health_alone(p_athlete_id);
  select count(distinct e.id) into v_wanted from jsonb_to_recordset(p_entries) as e(id text);
  select count(*) into v_found from public.health_entries h where h.owner_id = v_uid and h.athlete_id = p_athlete_id
     and h.entry_id in (select e.id from jsonb_to_recordset(p_entries) as e(id text));
  -- Auch schon Vermerktes wird geleert: Ältere Vermerke trugen den ganzen Inhalt weiter. Die Frist beginnt dabei nicht neu.
  update public.health_entries h set deleted_at = coalesce(h.deleted_at, clock_timestamp()), payload = e.payload, erased = true, device_id = ''
    from (select distinct on (x.id) x.id, coalesce(x.payload, 'v1.') as payload from jsonb_to_recordset(p_entries) as x(id text, payload text) order by x.id, x.payload) e
   where h.owner_id = v_uid and h.athlete_id = p_athlete_id and h.entry_id = e.id and (not h.erased or h.deleted_at is null);
  get diagnostics v_rows = row_count;
  if p_share is not null then
    delete from public.health_shares s where s.owner_id = v_uid and s.athlete_id = p_athlete_id and s.category = p_share;
    get diagnostics v_shares = row_count;
  end if;
  insert into public.health_deletions (owner_id, athlete_id, reason, entries, shares) values (v_uid, p_athlete_id, p_reason, v_rows, v_shares) returning at into v_at;
  -- `missing`: hier nie angekommen oder schon entfernt; am Server gibt es davon nichts.
  return jsonb_build_object('status', 'ok', 'at', v_at, 'deleted', v_rows, 'already', v_found - v_rows, 'missing', v_wanted - v_found, 'shares', v_shares);
end;
$$;

-- Denselben Eintrag neu erfassen (manche heissen nach dem Tag): Der Vermerk fällt, das nächste Schreiben legt die Zeile neu an.
create or replace function public.reopen_health_entries(p_athlete_id text, p_ids text[])
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare v_uid uuid := public.lock_health_alone(p_athlete_id); v_rows integer;
begin
  perform set_config('kydon.reopen', 'on', true);
  delete from public.health_entries h where h.owner_id = v_uid and h.athlete_id = p_athlete_id and h.entry_id = any (p_ids) and h.erased and h.deleted_at is not null;
  get diagnostics v_rows = row_count;
  perform set_config('kydon.reopen', '', true);
  delete from public.health_erased e where e.owner_id = v_uid and e.athlete_id = p_athlete_id and e.entry_id = any (p_ids);
  return jsonb_build_object('status', 'ok', 'reopened', v_rows);
end;
$$;

-- WIDERRUF --------------------------------------------------------------------
create or replace function public.withdraw_health(p_athlete_id text default null)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare v_who text := coalesce(p_athlete_id, ''); v_uid uuid := public.lock_health_alone(coalesce(p_athlete_id, '')); v_at timestamptz; v_rows integer; v_shares integer; v_id text;
begin
  delete from public.health_entries h where h.owner_id = v_uid and (v_who = '' or h.athlete_id = v_who);
  get diagnostics v_rows = row_count;
  delete from public.health_shares s where s.owner_id = v_uid and (v_who = '' or s.athlete_id = v_who);
  get diagnostics v_shares = row_count;
  -- Mit 20261224110000 endet dort auch die geltende Einwilligung.
  if to_regprocedure('public.withdraw_health_consent(text)') is not null then
    for v_id in execute 'select distinct c.athlete_id from public.health_layer_consents c where c.owner_id = $1 and c.ended_at is null and ($2 = '''' or c.athlete_id = $2) order by 1' using v_uid, v_who loop
      execute 'select public.withdraw_health_consent($1)' using v_id;
    end loop;
  end if;
  v_at := clock_timestamp();
  insert into public.health_withdrawals as w (owner_id, athlete_id, withdrawn_at) values (v_uid, v_who, v_at)
  on conflict (owner_id, athlete_id) do update set withdrawn_at = excluded.withdrawn_at, lifted_at = null;
  insert into public.health_deletions (owner_id, athlete_id, reason, entries, shares) values (v_uid, v_who, 'withdrawn', v_rows, v_shares);
  return jsonb_build_object('status', 'ok', 'withdrawn_at', v_at, 'entries', v_rows, 'shares', v_shares,
    'remaining', (select count(*) from public.health_entries h where h.owner_id = v_uid and (v_who = '' or h.athlete_id = v_who) and h.deleted_at is null));
end;
$$;

-- Nur nach einer neuen, ausdrücklichen Einwilligung. p_seen: der Widerruf, den dieses Gerät kennt; ein unbekannter jüngerer gilt.
create or replace function public.allow_health(p_athlete_id text, p_seen timestamptz)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare v_who text := coalesce(p_athlete_id, ''); v_uid uuid := public.lock_health_alone(coalesce(p_athlete_id, '')); v_at timestamptz := public.health_withdrawn_at(auth.uid(), coalesce(p_athlete_id, ''));
begin
  if v_at is null then return jsonb_build_object('status', 'same'); end if;
  if date_trunc('milliseconds', v_at) is distinct from date_trunc('milliseconds', p_seen) then
    return jsonb_build_object('status', 'withdrawn', 'withdrawn_at', v_at);
  end if;
  insert into public.health_withdrawals as w (owner_id, athlete_id, withdrawn_at, lifted_at) values (v_uid, v_who, v_at, clock_timestamp())
  on conflict (owner_id, athlete_id) do update set lifted_at = excluded.lifted_at;
  with back as (delete from public.health_erased e where e.owner_id = v_uid and public.health_withdrawn_at(v_uid, e.athlete_id) is null returning *)
  insert into public.health_entries (owner_id, athlete_id, entry_id, payload, device_id, deleted_at, erased)
  select b.owner_id, b.athlete_id, b.entry_id, b.payload, '', b.deleted_at, true from back b on conflict (owner_id, athlete_id, entry_id) do nothing;
  return jsonb_build_object('status', 'ok');
end;
$$;

-- NACHWEIS für das Konto selbst: was jetzt wirklich dort liegt, geltende Widerrufe, Verlauf.
create or replace function public.my_health_state()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'markers', (select count(*) from public.health_erased e where e.owner_id = auth.uid()),  -- nur während eines Widerrufs
    'persons', coalesce((select jsonb_agg(to_jsonb(p) order by p.athlete_id) from (
      select x.athlete_id, count(*) filter (where x.live) as live, count(*) filter (where x.live is false) as deleted, count(*) filter (where x.live is null) as shares
        from (select h.athlete_id, h.deleted_at is null as live from public.health_entries h where h.owner_id = auth.uid()
              union all select s.athlete_id, null from public.health_shares s where s.owner_id = auth.uid()) x group by x.athlete_id) p), '[]'::jsonb),
    'withdrawals', coalesce((select jsonb_agg(jsonb_build_object('athlete_id', w.athlete_id, 'withdrawn_at', w.withdrawn_at, 'lifted_at', w.lifted_at) order by w.athlete_id)
                               from public.health_withdrawals w where w.owner_id = auth.uid()), '[]'::jsonb),
    'deletions', coalesce((select jsonb_agg(jsonb_build_object('athlete_id', l.athlete_id, 'reason', l.reason, 'entries', l.entries, 'shares', l.shares, 'at', l.at) order by l.id desc)
                             from (select * from public.health_deletions d where d.owner_id = auth.uid() order by d.id desc limit 100) l), '[]'::jsonb));
$$;

revoke execute on function public.delete_health_entries(text, jsonb, text, text), public.reopen_health_entries(text, text[]),
  public.withdraw_health(text), public.allow_health(text, timestamptz), public.my_health_state() from public, anon;
grant execute on function public.delete_health_entries(text, jsonb, text, text), public.reopen_health_entries(text, text[]),
  public.withdraw_health(text), public.allow_health(text, timestamptz), public.my_health_state() to authenticated;

-- NUR NACH dem Rückbau von …160000, …150000 und …140000: Sonst meldet dieser hier nichts, und `purge_expired` scheitert danach.
-- ACHTUNG beim Rückbau: Geltende Widerrufe verlieren ihre Wirkung am Server. Vorher `health_withdrawals` sichern.
-- RÜCKBAU
--   do $$ begin if to_regclass('public.account_deletions') is not null then raise exception 'Zuerst 20261224160000 bis …140000 zurückbauen'; end if; end $$;
--   drop trigger a0_health_lock on public.health_entries;  drop trigger a0_health_lock on public.health_shares;
--   drop trigger a_withdrawn on public.health_entries;     drop trigger a_withdrawn on public.health_shares;
--   drop trigger a_erased on public.health_entries;        drop trigger zz_tombstone on public.health_entries;  drop trigger a_keep_erased on public.health_entries;
--   drop trigger a_x_erased on public.health_entries;
--   drop function public.delete_health_entries(text, jsonb, text, text), public.reopen_health_entries(text, text[]), public.withdraw_health(text),
--     public.allow_health(text, timestamptz), public.my_health_state(), public.health_withdrawn_guard(), public.health_erased_guard(),
--     public.health_tombstone(), public.keep_erased(), public.erased_again(), public.lock_health_shared(), public.lock_health_alone(text), public.health_withdrawn_at(uuid, text);
--   drop table public.health_deletions, public.health_withdrawals, public.health_erased;
--   alter table public.health_entries drop column erased;
