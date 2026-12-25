-- =============================================================================
-- Serverschutz vor alten App-Fassungen, STUFE A (Betreiberentscheidung 3 vom 24.12.2026)
--
-- ENTWURF. Nicht eingespielt. Grundlage: docs/sync/ARCHITEKTURPRUEFUNG.md, «Schutz vor alten Apps».
--
-- WARUM: Nach «mein Stand gilt» ersetzt die ausgelieferte App (Schema 42) das ganze Dokument, mit Widerrufenem und
-- ohne neue Felder. Stufe A braucht dafür keine Erkennung der App.
--
--   A1  Ein Schreiben mit KLEINERER `schema_version` als der gespeicherten ändert nichts.
--   A2  Ein Schreiben, das unter einen stehenden Grabstein (`deleted_at`) Inhalt legt, ändert nichts.
--       Zurückholen heisst `deleted_at = null` in derselben Anweisung und bleibt frei.
--
--   A3  Eine Trainings-, Entscheidungs- oder Mahlzeitenzeile, die eine neuere App geschrieben hat (`schema_version` > 0),
--       wird auf dem DIREKTEN Tabellenweg nicht mehr überschrieben. Nur die ausgelieferte App schreibt dort; alle
--       neueren gehen über `push_series`. Löschen und Wiederaufleben bleiben wie bisher, das Tagebuch führt
--       `series_day_lists` zusammen.
--       Was dabei nicht geschrieben wird, steht unverändert in `athlete_series_held`, bis jemand entscheidet: Sonst
--       verschwände die Eingabe des alten Geräts, sobald die neue App dieselbe Zeile noch einmal ändert.
--
--   AUFBEWAHRUNG von `athlete_series_held`: bis zur Entscheidung. Von selbst verschwindet ein Eintrag, wenn die Zeile
--       denselben Inhalt bekommt, wenn die Zeile endgültig entfernt wird (90 Tage nach dem Löschen), wenn die Person
--       gelöscht wird und mit dem Konto. Keine Frist für Unentschiedenes: Sie wäre ein stiller Verlust.
--       Nach «Behalten» bleibt in `athlete_series_settled` nur ein Prüfwert, damit dieselbe Sendung nicht erneut fragt;
--       er fällt mit dem Löschen der Zeile.
--   WIDERRUF: räumt gesundheitsnahe Angaben auch hier, unabhängig von Stufe B.
--
--   SPERRFOLGE, für ALLE Wege, die Dokumente, Zeitreihen, Aufgehobenes oder die Einwilligung schreiben:
--       1. Zähler des Bestands (`sync_revisions`)   2. Einwilligung oder Dokument   3. einzelne Zeilen.
--       Direkte Anweisungen nehmen den Zähler im Auslöser `a0_lock_pool`, bevor sie eine Zeile sperren; `push_series` und
--       `delete_person` nehmen ihn als Erstes selbst. Das Räumen nach 90 Tagen ebenso. Ausgenommen ist nur das Löschen eines Kontos.
--
-- ÜBERSPRINGEN, NICHT ABWEISEN: `return null`. Ein Fehler liesse das ganze Paket scheitern. Die alte App liest «keine
-- Zeile» als Konflikt, meldet ihn und behält ihren Stand.
--
-- Nur UPDATE (A1 bis A3): Ein Einfügen, das auf eine vorhandene Zeile trifft, läuft als Ändern hier durch (Einfügen mit
-- Ersetzen) oder scheitert wie bisher am Schlüssel.
--
-- PREIS: Hat eine neuere App das Dokument einmal geschrieben, kommen Änderungen alter Geräte an diesem Dokument bis zur
-- Aktualisierung nicht mehr an. Messen geht weiter, die Daten bleiben auf dem Gerät.
--
-- Ohne angemeldeten Nutzer (Migrationen, Wartung) gilt nichts. Zwei neue Tabellen mit RLS, sonst keine Änderung an
-- Rechten oder Zeilenregeln. Zweimal ausführbar.
-- =============================================================================

do $$
begin
  if to_regprocedure('public.push_series(uuid, jsonb)') is null then
    raise exception 'Zuerst 20261222100000_sync_revisions einspielen';
  end if;
end;
$$;

create or replace function public.stale_document_guard()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then return new; end if;
  if new.schema_version < old.schema_version then return null; end if;
  if old.deleted_at is not null and new.deleted_at is not distinct from old.deleted_at and new.document <> '{}'::jsonb then
    return null;
  end if;
  return new;
end;
$$;
revoke execute on function public.stale_document_guard() from public, anon, authenticated;

-- «a_stale_client»: Auslöser laufen nach dem Alphabet, dieser MUSS vor `athlete_documents_revision` kommen (sonst stiege
-- der Zähler ohne Änderung) und läuft nach dem Löschschutz `a_refuse_deleted`.
drop trigger if exists a_stale_client on public.athlete_documents;
create trigger a_stale_client before update on public.athlete_documents
  for each row execute function public.stale_document_guard();

-- A3 --------------------------------------------------------------------------
create table if not exists public.athlete_series_held (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users (id) on delete cascade,
  athlete_id text not null,
  kind       text not null,
  entry_id   text not null,
  day        date not null,
  payload    jsonb not null,
  device_id  text not null default '',
  held_at    timestamptz not null default clock_timestamp(),
  constraint athlete_series_held_is_object check (jsonb_typeof(payload) = 'object'),
  constraint athlete_series_held_size check (pg_column_size(payload) <= 256 * 1024),
  -- Die Zeile, gegen die sie steht. Leer, wenn es keine gibt (Stufe C); dann räumen nur Person und Konto.
  series_entry_id text,
  foreign key (owner_id, athlete_id, kind, series_entry_id)
    references public.athlete_series (owner_id, athlete_id, kind, entry_id) on delete cascade
);
comment on table public.athlete_series_held is
  'Eingaben alter Apps, die der Server nicht ungefragt übernimmt, bis jemand entscheidet. Geschrieben nur von Auslösern an athlete_series.';
-- Dieselbe Eingabe nur einmal; jede andere bleibt für sich stehen.
create unique index if not exists athlete_series_held_once
  on public.athlete_series_held (owner_id, athlete_id, kind, entry_id, day, md5(payload::text));

alter table public.athlete_series_held enable row level security;
revoke all on table public.athlete_series_held from anon, authenticated;
grant select, delete on table public.athlete_series_held to authenticated;
drop policy if exists series_held_select_pool on public.athlete_series_held;
create policy series_held_select_pool on public.athlete_series_held
  for select to authenticated using (public.can_use_pool(owner_id));
-- Löschen heisst: entschieden. Wer die Zeile im Team ändern darf, darf auch entscheiden.
drop policy if exists series_held_delete_pool on public.athlete_series_held;
create policy series_held_delete_pool on public.athlete_series_held
  for delete to authenticated using (public.can_use_pool(owner_id));

-- Schon entschieden: Die alte App schickt dieselbe Eingabe bei jedem Abgleich wieder, bis am Server etwas Jüngeres steht.
-- Der Prüfwert umfasst den Zeitstempel: Wer dasselbe neu eingibt, wird wieder gefragt. RLS ohne Regel, kein Zugriff für Nutzer.
create table if not exists public.athlete_series_settled (
  owner_id   uuid not null references auth.users (id) on delete cascade,
  athlete_id text not null,
  kind       text not null,
  entry_id   text not null,
  print      text not null,
  series_entry_id text,  -- wie in athlete_series_held
  primary key (owner_id, athlete_id, kind, entry_id, print),
  foreign key (owner_id, athlete_id, kind, series_entry_id)
    references public.athlete_series (owner_id, athlete_id, kind, entry_id) on delete cascade
);
comment on table public.athlete_series_settled is
  'Prüfwerte entschiedener Eingaben aus athlete_series_held, kein Inhalt. Nur Auslöser.';
alter table public.athlete_series_settled enable row level security;
revoke all on table public.athlete_series_settled from anon, authenticated;

-- Nur das Entscheiden eines Nutzers zählt, nicht das Räumen mit Zeile, Person oder Konto.
create or replace function public.remember_settled()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or current_setting('request.path', true) is distinct from '/athlete_series_held' then return null; end if;
  insert into public.athlete_series_settled (owner_id, athlete_id, kind, entry_id, print, series_entry_id)
  select old.owner_id, old.athlete_id, old.kind, old.entry_id, md5(old.day::text || old.payload::text), old.series_entry_id
   where not exists (select 1 from public.athlete_series s where s.owner_id = old.owner_id and s.athlete_id = old.athlete_id
                        and s.kind = old.kind and s.entry_id = old.entry_id and s.deleted_at is not null)
  on conflict do nothing;
  return null;
end;
$$;
revoke execute on function public.remember_settled() from public, anon, authenticated;
drop trigger if exists remember_settled on public.athlete_series_held;
create trigger remember_settled after delete on public.athlete_series_held
  for each row execute function public.remember_settled();

-- Eine Entscheidung ohne NEUE gesundheitsnahe Angaben: Anlass und Metrik bleiben, wie sie in `p_old` stehen.
create or replace function public.decision_without_new(p_new jsonb, p_old jsonb)
returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare
  v_out jsonb := p_new;
  v_triggers constant text[] := array['sleep_below_baseline', 'energy_below_baseline', 'stress_above_baseline'];
begin
  if v_out ->> 'trigger' = any (v_triggers) and v_out -> 'trigger' is distinct from p_old -> 'trigger' then
    v_out := jsonb_set(v_out, '{trigger}', coalesce(p_old -> 'trigger', '"other"'));
  end if;
  if v_out -> 'metric' ->> 'kind' = 'diary'
     and v_out -> 'metric' ->> 'key' = any (array['sleepHours', 'sleepQuality', 'energy', 'stress', 'soreness'])
     and v_out -> 'metric' is distinct from p_old -> 'metric' then
    v_out := jsonb_set(v_out, '{metric}', coalesce(p_old -> 'metric', 'null'));
  end if;
  return v_out;
end;
$$;
revoke execute on function public.decision_without_new(jsonb, jsonb) from public, anon, authenticated;

-- Dasselbe für jede Art. Im Tagebuch fallen die Angaben ganz; für vorhandene Tage gilt weiter `series_day_lists`.
create or replace function public.entry_without_new(p_kind text, p_new jsonb, p_old jsonb)
returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare v_out jsonb := p_new; v_key text;
begin
  if p_kind = 'decision' then return public.decision_without_new(p_new, p_old); end if;
  if p_kind <> 'diary' then return p_new; end if;
  foreach v_key in array array['sleepHours', 'sleepQuality', 'energy', 'stress', 'soreness'] loop
    if v_out ? v_key then v_out := jsonb_set(v_out, array[v_key], 'null'); end if;
  end loop;
  if jsonb_typeof(v_out -> 'sessions') = 'array' then
    v_out := jsonb_set(v_out, '{sessions}', coalesce((
      select jsonb_agg(case when jsonb_typeof(e.v) = 'object' then e.v - 'giScore' - 'energyFeel' else e.v end order by e.i)
        from jsonb_array_elements(v_out -> 'sessions') with ordinality e(v, i)), '[]'::jsonb));
  end if;
  return v_out;
end;
$$;
revoke execute on function public.entry_without_new(text, jsonb, jsonb) from public, anon, authenticated;

-- Gleicher Inhalt: ohne den Zeitstempel, und «leer» zählt wie «fehlt».
create or replace function public.same_entry(a jsonb, b jsonb)
returns boolean language sql immutable set search_path = ''
as $$ select jsonb_strip_nulls(a - 'updatedAt') = jsonb_strip_nulls(b - 'updatedAt') $$;
revoke execute on function public.same_entry(jsonb, jsonb) from public, anon, authenticated;

-- Sperrfolge, Schritt 1, je ANWEISUNG und damit vor jeder Zeilensperre. Der eigene Bestand und der des Teams, immer in
-- derselben Reihenfolge: Welchen die Anweisung trifft, steht hier noch nicht fest. Funktionen (`/rpc/…`) sperren selbst.
create or replace function public.lock_my_pools()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null and coalesce(current_setting('request.path', true), '') !~ '^/rpc/' then
    perform 1 from public.sync_revisions s where s.owner_id in (auth.uid(), public.my_pool_owner()) order by s.owner_id for update;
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
do $$
declare t text;
begin
  foreach t in array array['athlete_documents', 'athlete_series', 'athlete_series_held', 'sensitive_consents'] loop
    execute format('drop trigger if exists a0_lock_pool on public.%I', t);
    execute format('create trigger a0_lock_pool before insert or update or delete on public.%I for each statement execute function public.lock_my_pools()', t);
  end loop;
end;
$$;

-- Eine Eingabe der alten App aufheben. Nichts zu tun, wenn sie dem Gespeicherten gleicht, schon aufgehoben oder entschieden ist.
-- Nach der Sperre gefragt: Ein Widerruf kann eben erst fertig geworden sein. Diesen Weg nimmt nur die alte App.
create or replace function public.hold_entry(p_owner uuid, p_athlete_id text, p_kind text, p_entry_id text, p_day date, p_payload jsonb, p_device text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_live public.athlete_series%rowtype; v_payload jsonb := p_payload;
begin
  perform public.lock_sync_revision(p_owner);  -- prüft can_use_pool
  select * into v_live from public.athlete_series s where s.owner_id = p_owner and s.athlete_id = p_athlete_id
     and s.kind = p_kind and s.entry_id = p_entry_id and s.deleted_at is null;
  if exists (select 1 from public.sensitive_consents c where c.user_id = auth.uid() and c.withdrawn_at is not null) then
    v_payload := public.entry_without_new(p_kind, v_payload, coalesce(v_live.payload, '{}'::jsonb));
  end if;
  if v_live.day = p_day and public.same_entry(v_payload, v_live.payload) then return; end if;
  if exists (select 1 from public.athlete_series_settled s where s.owner_id = p_owner and s.athlete_id = p_athlete_id
                and s.kind = p_kind and s.entry_id = p_entry_id and s.print = md5(p_day::text || v_payload::text)) then
    return;
  end if;
  insert into public.athlete_series_held (owner_id, athlete_id, kind, entry_id, day, payload, device_id, series_entry_id)
  values (p_owner, p_athlete_id, p_kind, p_entry_id, p_day, v_payload, coalesce(p_device, ''), v_live.entry_id)
  on conflict do nothing;
end;
$$;
revoke execute on function public.hold_entry(uuid, text, text, text, date, jsonb, text) from public, anon, authenticated;

-- `schema_version` setzt nur `push_series`; die alte App lässt die Spalte aus, sie bleibt darum stehen.
-- `request.path` setzt PostgREST; ohne ihn (Wartung, Auslöser) gilt nichts.
-- Erhöhte Rechte, weil niemand selbst in `athlete_series_held` schreiben darf. Bis hierher kommt nur, wer die Zeile
-- ändern darf; abgelegt wird unter dem Schlüssel der gespeicherten Zeile.
create or replace function public.stale_series_guard()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or current_setting('request.path', true) is distinct from '/athlete_series' then return new; end if;
  -- Belebt die alte App eine gelöschte Zeile wieder, ist es ihre: Ihre nächste Änderung muss durchgehen.
  if old.deleted_at is not null and new.deleted_at is null then
    new.schema_version := 0;
    return new;
  end if;
  if new.kind = 'diary' or old.schema_version = 0 or old.deleted_at is not null or new.deleted_at is not null
     or (new.payload = old.payload and new.day = old.day) then
    return new;
  end if;
  -- Nichts aufzuheben: derselbe Zeitstempel und nur Felder weniger, die die alte App nicht kennt.
  if new.day = old.day and new.payload -> 'updatedAt' = old.payload -> 'updatedAt' and old.payload || new.payload = old.payload then
    return null;
  end if;
  perform public.hold_entry(old.owner_id, old.athlete_id, old.kind, old.entry_id, new.day, new.payload, new.device_id);
  return null;
end;
$$;
revoke execute on function public.stale_series_guard() from public, anon, authenticated;

-- «a_stale_row»: NACH `a_stale_health` (verglichen wird die bereinigte Zeile), VOR `athlete_series_revision`.
drop trigger if exists a_stale_row on public.athlete_series;
create trigger a_stale_row before update on public.athlete_series
  for each row execute function public.stale_series_guard();

-- Hat die Zeile inzwischen denselben Inhalt, ist nichts mehr zu entscheiden.
create or replace function public.settle_held_series()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.athlete_series_held h
   where h.owner_id = new.owner_id and h.athlete_id = new.athlete_id and h.kind = new.kind and h.entry_id = new.entry_id
     and h.day = new.day and public.same_entry(h.payload, new.payload);
  return null;
end;
$$;
revoke execute on function public.settle_held_series() from public, anon, authenticated;
drop trigger if exists z_settle_held on public.athlete_series;
create trigger z_settle_held after insert or update on public.athlete_series
  for each row when (new.deleted_at is null) execute function public.settle_held_series();

-- Mit dem Löschen der Zeile fallen ihre Prüfwerte; Aufgehobenes erst mit dem endgültigen Entfernen (Fremdschlüssel).
create or replace function public.drop_settled()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.athlete_series_settled s
   where s.owner_id = old.owner_id and s.athlete_id = old.athlete_id and s.kind = old.kind and s.entry_id = old.entry_id;
  return null;
end;
$$;
revoke execute on function public.drop_settled() from public, anon, authenticated;
drop trigger if exists z_drop_settled on public.athlete_series;
create trigger z_drop_settled after update on public.athlete_series
  for each row when (old.deleted_at is null and new.deleted_at is not null) execute function public.drop_settled();

-- Der eigene Bestand dessen, der widerruft, und nur beim Widerruf selbst: Spätere Änderungen am Nachweis (etwa
-- `cleared_withdrawal`) rühren nicht an, was ein Trainer mit eigener Einwilligung danach eingibt.
create or replace function public.withdrawal_cleans_held()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare h record; v_clean jsonb;
begin
  if tg_op = 'UPDATE' then
    if old.withdrawn_at is not null then return null; end if;
  end if;
  -- `a0_lock_pool` hat auf laufende Eingaben gewartet; die Schleife sieht sie.
  for h in select x.*, (select s.payload from public.athlete_series s where s.owner_id = x.owner_id and s.athlete_id = x.athlete_id
                           and s.kind = x.kind and s.entry_id = x.entry_id and s.deleted_at is null) as live
             from public.athlete_series_held x where x.owner_id = new.user_id loop
    v_clean := public.entry_without_new(h.kind, h.payload, coalesce(h.live, '{}'::jsonb));
    continue when v_clean = h.payload;
    -- Werden zwei Eingaben dadurch gleich, bleibt eine.
    begin
      update public.athlete_series_held x set payload = v_clean where x.id = h.id;
    exception when unique_violation then
      delete from public.athlete_series_held x where x.id = h.id;
    end;
  end loop;
  return null;
end;
$$;
revoke execute on function public.withdrawal_cleans_held() from public, anon, authenticated;
drop trigger if exists z_clean_held on public.sensitive_consents;
create trigger z_clean_held after insert or update on public.sensitive_consents for each row
  when (new.withdrawn_at is not null) execute function public.withdrawal_cleans_held();

-- Mit der Person geht auch, was zu ihr aufgehoben ist. `delete_person` (…210000) löscht nicht, solange etwas offen ist.
create or replace function public.drop_held_of_person()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.athlete_series_held h where h.owner_id = old.owner_id and h.athlete_id = old.athlete_id;
  delete from public.athlete_series_settled s where s.owner_id = old.owner_id and s.athlete_id = old.athlete_id;
  return null;
end;
$$;
revoke execute on function public.drop_held_of_person() from public, anon, authenticated;
drop trigger if exists z_drop_held on public.athlete_documents;
create trigger z_drop_held after update on public.athlete_documents
  for each row when (old.deleted_at is null and new.deleted_at is not null) execute function public.drop_held_of_person();
drop trigger if exists z_drop_removed on public.athlete_documents;
create trigger z_drop_removed after delete on public.athlete_documents
  for each row execute function public.drop_held_of_person();

-- ACHTUNG beim Rückbau: Mit der Tabelle verschwinden offene Eingaben alter Geräte; vorher prüfen, ob sie leer ist.
-- RÜCKBAU. Folge: …230000, …220000, …210000, …200000; die erste Anweisung erzwingt sie. In EINER Transaktion ausführen.
--   do $$ begin if to_regprocedure('public.stale_decision_clean()') is not null or to_regprocedure('public.delete_person(uuid, text, bigint, bigint, jsonb, text)') is not null then raise exception 'Zuerst 20261223220000 und 20261223210000 zurückbauen'; end if; end $$;
--   drop trigger z_clean_held on public.sensitive_consents;  drop function public.withdrawal_cleans_held();
--   drop trigger z_drop_settled on public.athlete_series;
--   drop trigger z_drop_removed on public.athlete_documents; drop function public.drop_settled();
--   drop trigger a0_lock_pool on public.athlete_documents;   drop trigger a0_lock_pool on public.athlete_series;
--   drop trigger a0_lock_pool on public.athlete_series_held; drop trigger a0_lock_pool on public.sensitive_consents;
--   drop function public.lock_my_pools();
--   drop trigger z_settle_held on public.athlete_series;     drop function public.settle_held_series();
--   drop trigger z_drop_held on public.athlete_documents;    drop function public.drop_held_of_person();
--   drop trigger a_stale_row on public.athlete_series;       drop function public.stale_series_guard();
--   drop table public.athlete_series_held, public.athlete_series_settled;
--   drop function public.same_entry(jsonb, jsonb), public.entry_without_new(text, jsonb, jsonb), public.decision_without_new(jsonb, jsonb),
--                 public.remember_settled(), public.hold_entry(uuid, text, text, text, date, jsonb, text);
--   drop trigger a_stale_client on public.athlete_documents;  drop function public.stale_document_guard();
