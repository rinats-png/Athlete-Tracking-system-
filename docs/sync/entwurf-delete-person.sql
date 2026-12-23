-- =============================================================================
-- ENTWURF, NICHT EINGESPIELT. Liegt absichtlich ausserhalb von supabase/migrations.
-- Begründung und Rückweg: docs/sync/KORREKTURVORSCHLAG.md, Schritt 4.
--
-- Eine Person löschen, ohne einen Eintrag mitzunehmen, den das Gerät nie sah.
-- Dieselbe Sperre wie `push_series`: Ein Eintrag kommt entweder vorher an und
-- wird bemerkt, oder nachher und bekommt `gone`.
--
-- p_expected  Revision des Dokuments, wie gesehen
-- p_seen      Lesestand, auf dem die Löschung beruht. Lebt eine Zeile mit
--             höherer Nummer, wird nicht gelöscht. Das gilt auch für Zeilen mit
--             der eigenen Gerätekennung: sie beweist nicht, dass DIESER
--             Speicherstand die Zeile kennt.
--
-- Rechte: security invoker, es gelten die bestehenden RLS-Regeln. Keine Tabelle,
-- keine Spalte, keine Daten. Mehrfach ausführbar.
-- =============================================================================

create or replace function public.delete_person(p_owner uuid, p_athlete_id text, p_expected bigint, p_seen bigint, p_device text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_doc public.athlete_documents%rowtype;
  v_revision bigint;
begin
  if p_expected is null or p_seen is null then
    raise exception 'Löschen nur gegen einen gelesenen Stand' using errcode = '22023';
  end if;
  -- Prüft can_use_pool und sperrt den Zähler des Bestands.
  perform public.lock_sync_revision(p_owner);

  select * into v_doc from public.athlete_documents d
   where d.owner_id = p_owner and d.athlete_id = p_athlete_id for update;
  if not found then
    return jsonb_build_object('status', 'gone', 'revision', null);
  end if;
  if v_doc.deleted_at is not null then
    return jsonb_build_object('status', 'same', 'revision', v_doc.revision);
  end if;
  if v_doc.revision <> p_expected or exists (
    select 1 from public.athlete_series s
     where s.owner_id = p_owner and s.athlete_id = p_athlete_id and s.deleted_at is null and s.revision > p_seen
  ) then
    return jsonb_build_object('status', 'conflict', 'revision', v_doc.revision);
  end if;

  update public.athlete_documents d set deleted_at = now(), device_id = coalesce(p_device, '')
   where d.owner_id = p_owner and d.athlete_id = p_athlete_id
  returning d.revision into v_revision;
  return jsonb_build_object('status', 'ok', 'revision', v_revision);
end;
$$;

revoke execute on function public.delete_person(uuid, text, bigint, bigint, text) from public, anon;
grant execute on function public.delete_person(uuid, text, bigint, bigint, text) to authenticated;

-- Rückweg (erst, wenn keine ausgelieferte App die Funktion mehr ruft):
-- drop function if exists public.delete_person(uuid, text, bigint, bigint, text);
