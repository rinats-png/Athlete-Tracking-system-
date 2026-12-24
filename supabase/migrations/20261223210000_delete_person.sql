-- =============================================================================
-- Migration B, SQL-Seite ohne Löschschutz: Person löschen, und späte Zeilen beleben sie nicht wieder
--
-- ENTWURF. Nicht eingespielt. B1 und B2 aus docs/sync/entwurf-migration.sql (cloud/s-architektur), B1 um die Prüfung im Team ergänzt.
--
--   B1  delete_person: Löschen einer Person samt Prüfung ihrer Trainings- und Gesundheitszeilen.
--       Den Aufruf in der App baut ein anderes Paket.
--   B2  health_after_person, series_after_person: späte Zeilen zu einer gelöschten Person werden Grabstein.
--       Eine alte App schreibt beide Tabellen ohne Bedingung und belebte Gelöschtes sonst wieder.
--   B4  Endgültig löschen darf im Team nur der Inhaber (Betreiberentscheidung 6 vom 24.12.2026, 13:00), auf jedem Weg.
--       Was jemand am EIGENEN Konto tut (löschen, widerrufen, Konto löschen), berührt das nicht.
--
-- NICHT HIER: B3 (Löschschutz nach der Kontolöschung). Er gehört zum Aufruf in `delete-account` und zu einem
-- Bildschirm in der App, beides nicht Teil dieses Auftrags.
--
-- SPERREN, immer in dieser Folge: Zähler · Dokument · Gesundheitszeilen (siehe …200000).
-- Keine neue Tabelle, keine Änderung an Tabellenrechten oder Zeilenregeln. Zweimal ausführbar.
-- =============================================================================

do $$
begin
  if to_regprocedure('public.lock_sync_revision(uuid)') is null then
    raise exception 'Zuerst 20261222100000_sync_revisions einspielen';
  end if;
  if to_regclass('public.athlete_series_held') is null then
    raise exception 'Zuerst 20261223200000_stale_client_a einspielen';
  end if;
end;
$$;

-- B1 --------------------------------------------------------------------------
-- Gibt es eine lebende Gesundheitszeile, die der Aufrufer nicht kennt? Nur ja oder nein, kein Inhalt.
-- Erhöhte Rechte, weil `health_select_own` sie im Team verbirgt; der Zugriff auf den Bestand wird zuerst geprüft.
create or replace function public.person_health_unseen(p_owner uuid, p_athlete_id text, p_health jsonb)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if public.can_use_pool(p_owner) is not true then
    raise exception 'kein Zugriff auf diesen Bestand' using errcode = '42501';
  end if;
  -- Erst sperren, dann in einer eigenen Anweisung vergleichen: so zählt der Stand nach dem Warten.
  perform 1 from public.health_entries h where h.owner_id = p_owner and h.athlete_id = p_athlete_id
    order by h.entry_id for update;
  return exists (select 1 from public.health_entries h where h.owner_id = p_owner and h.athlete_id = p_athlete_id
              and h.deleted_at is null and not exists (
                select 1 from jsonb_to_recordset(coalesce(p_health, '[]'::jsonb)) as k(id text, at timestamptz)
                 where k.id = h.entry_id and k.at = h.updated_at));
end;
$$;
revoke execute on function public.person_health_unseen(uuid, text, jsonb) from public, anon;
grant execute on function public.person_health_unseen(uuid, text, jsonb) to authenticated;

-- p_seen:   Lesestand, auf dem die Löschung beruht.
-- p_health: die dem Gerät bekannten lebenden Gesundheitszeilen, [{"id": …, "at": updated_at, "keep": true?}];
--           "keep" trägt nur die EINE Zeile mit den Einwilligungen; ihr Inhalt bleibt (höchstens 4096 Byte). Der Inhalt aller anderen
--           fällt sofort. Ohne "keep" oder mit mehreren fällt auch dieser: Der Server kann die Zeile nicht erkennen (verschlüsselt).
--           null = dieses Gerät hat sie nie abgeglichen. Dann verhindert jede lebende Zeile die Löschung.
create or replace function public.delete_person(
  p_owner uuid, p_athlete_id text, p_expected bigint, p_seen bigint, p_health jsonb, p_device text
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  v_doc public.athlete_documents%rowtype;
  v_found boolean;
  v_revision bigint;
begin
  if p_expected is null or p_seen is null then
    raise exception 'Revision und Lesestand sind Pflicht' using errcode = '22004';
  end if;
  perform public.lock_sync_revision(p_owner);  -- prüft can_use_pool; der Zähler immer zuerst
  if auth.uid() is distinct from p_owner then return jsonb_build_object('status', 'owner_only'); end if;
  select * into v_doc from public.athlete_documents d
   where d.owner_id = p_owner and d.athlete_id = p_athlete_id for update;
  v_found := found;
  if not v_found then return jsonb_build_object('status', 'gone'); end if;
  if v_doc.deleted_at is not null then
    return jsonb_build_object('status', 'same', 'revision', v_doc.revision);
  end if;
  if v_doc.revision <> p_expected then
    return jsonb_build_object('status', 'conflict', 'why', 'document', 'revision', v_doc.revision);
  end if;
  -- Ohne Ausnahme für das eigene Gerät: eine Gerätekennung belegt nicht, dass es die Zeile kennt.
  if exists (select 1 from public.athlete_series s where s.owner_id = p_owner and s.athlete_id = p_athlete_id
              and s.deleted_at is null and s.revision > p_seen) then
    return jsonb_build_object('status', 'conflict', 'why', 'series', 'revision', v_doc.revision);
  end if;
  -- Eine unentschiedene Eingabe eines alten Geräts hat der Löschende womöglich nie gesehen.
  if exists (select 1 from public.athlete_series_held h where h.owner_id = p_owner and h.athlete_id = p_athlete_id) then
    return jsonb_build_object('status', 'conflict', 'why', 'held', 'revision', v_doc.revision);
  end if;
  -- Die Gesundheitszeilen sieht nur der Inhaber; wer im Team löscht, sähe keine. Darum eine Hilfsfunktion.
  if public.person_health_unseen(p_owner, p_athlete_id, p_health) then
    return jsonb_build_object('status', 'conflict', 'why', 'health', 'revision', v_doc.revision);
  end if;
  -- Mit dem Dokument werden die Gesundheitszeilen zu Vermerken und dabei leer (`health_tombstone`, 20261224130000), ausser der genannten.
  perform set_config('kydon.keep_health', coalesce((select min(k.id) from jsonb_to_recordset(coalesce(p_health, '[]'::jsonb)) as k(id text, keep boolean)
                                                     where k.keep having count(*) = 1), ''), true);
  update public.athlete_documents d set deleted_at = clock_timestamp(), device_id = p_device
   where d.owner_id = p_owner and d.athlete_id = p_athlete_id
  returning d.revision into v_revision;
  perform set_config('kydon.keep_health', '', true);
  return jsonb_build_object('status', 'ok', 'revision', v_revision);
end;
$$;
revoke execute on function public.delete_person(uuid, text, bigint, bigint, jsonb, text) from public, anon;
grant execute on function public.delete_person(uuid, text, bigint, bigint, jsonb, text) to authenticated;

-- B4 --------------------------------------------------------------------------
-- Der direkte Weg: Der Vermerk leert den Inhalt sofort, für das ganze Team. Ein leeres Dokument wäre dasselbe.
-- Bis hierher kommt nur, wer im Bestand arbeiten darf; Fremde sortiert die Zeilenregel vorher aus.
create or replace function public.only_owner_deletes_person()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if auth.uid() is not null and auth.uid() <> old.owner_id and old.deleted_at is null
     and (new.deleted_at is not null or (new.document = '{}'::jsonb and old.document <> '{}'::jsonb)) then
    raise sqlstate 'PT403' using message = 'Endgültig löschen kann nur der Inhaber des Teams', hint = 'owner_only';
  end if;
  return new;
end;
$$;
revoke execute on function public.only_owner_deletes_person() from public, anon, authenticated;
drop trigger if exists a_owner_only on public.athlete_documents;
create trigger a_owner_only before update on public.athlete_documents
  for each row execute function public.only_owner_deletes_person();

-- B2 --------------------------------------------------------------------------
-- Nicht ablehnen, sondern als gelöscht ablegen: Eine Ablehnung träfe das ganze Paket, also auch
-- andere Personen, und die alte App käme damit nicht weiter. Löschvermerke bleiben, wie sie sind.
-- Beim Einfügen (auch upsert) wird das Dokument VOR der Zeile gesperrt, wie in B1; beim blossen
-- Ändern hält der Aufrufer die Zeile schon, darum dort nur lesen.
create or replace function public.health_after_person()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
declare v_gone timestamptz;
begin
  if new.deleted_at is not null then return new; end if;
  if tg_op = 'INSERT' then
    select d.deleted_at into v_gone from public.athlete_documents d
     where d.owner_id = new.owner_id and d.athlete_id = new.athlete_id for share;
  else
    select d.deleted_at into v_gone from public.athlete_documents d
     where d.owner_id = new.owner_id and d.athlete_id = new.athlete_id;
  end if;
  if v_gone is not null then
    -- Ohne Inhalt. Steht schon ein Vermerk da, bleibt er, wie er ist: Er kann die Widerrufe tragen. Beim Einfügen mit Ersetzen
    -- läuft zuerst dieser Zweig; ohne das Überspringen käme der leere Inhalt über den Vermerk.
    if tg_op = 'INSERT' then
      if exists (select 1 from public.health_entries h where h.owner_id = new.owner_id and h.athlete_id = new.athlete_id
                    and h.entry_id = new.entry_id and h.deleted_at is not null) then
        return null;
      end if;
    elsif old.deleted_at is not null then
      return null;
    end if;
    new.payload := 'v1.';
  end if;
  new.deleted_at := v_gone;
  return new;
end;
$$;
revoke execute on function public.health_after_person() from public, anon, authenticated;
drop trigger if exists health_entries_after_person on public.health_entries;
create trigger health_entries_after_person before insert or update on public.health_entries
  for each row execute function public.health_after_person();

-- Dasselbe für Zeitreihen, die die alte App direkt schreibt. `push_series` antwortet dort schon «gone».
-- «z_» im Namen: Dieser Auslöser läuft NACH dem Zähler. Wer eine Person löscht, hält den Zähler bis zum
-- Ende; danach ist die Löschung hier sichtbar. Eine Sperre auf das Dokument stiesse mit push_series zusammen.
create or replace function public.series_after_person()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
declare v_gone timestamptz;
begin
  if new.deleted_at is not null then return new; end if;
  select d.deleted_at into v_gone from public.athlete_documents d
   where d.owner_id = new.owner_id and d.athlete_id = new.athlete_id;
  if v_gone is not null then
    new.deleted_at := v_gone;
    new.payload := '{}'::jsonb;
  end if;
  return new;
end;
$$;
revoke execute on function public.series_after_person() from public, anon, authenticated;
drop trigger if exists z_after_person on public.athlete_series;
create trigger z_after_person before insert or update on public.athlete_series
  for each row execute function public.series_after_person();

-- RÜCKBAU. Folge: …230000, …220000, …210000, …200000 (vorher eine App ausliefern, die delete_person nicht mehr ruft):
--   drop trigger health_entries_after_person on public.health_entries;  drop function public.health_after_person();
--   drop trigger z_after_person on public.athlete_series;              drop function public.series_after_person();
--   drop function public.delete_person(uuid, text, bigint, bigint, jsonb, text);
--   drop function public.person_health_unseen(uuid, text, jsonb);
--   drop trigger a_owner_only on public.athlete_documents;             drop function public.only_owner_deletes_person();
