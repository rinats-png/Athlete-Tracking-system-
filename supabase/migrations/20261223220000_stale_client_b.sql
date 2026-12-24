-- =============================================================================
-- Serverschutz vor alten App-Fassungen, STUFE B (Betreiberentscheidung 3 vom 24.12.2026)
--
-- ENTWURF. Nicht eingespielt. Grundlage: docs/sync/ARCHITEKTURPRUEFUNG.md, «Schutz vor alten Apps».
--
-- WER ALS ALT GILT: wer angemeldet schreibt und nicht den Kopf `X-Client-Info: kydon-schema/<Nummer>` schickt.
--
-- ERST EINSPIELEN, WENN DIE AUSGELIEFERTE APP DEN KOPF SCHICKT (Paket srv-1-app). Sonst gilt auch die neue App als alt,
-- und ihre bewusste neue Zusage nach einem Widerruf fiele still weg (B4).
--
--   B1  Dokument: Hat, wer schreibt, die Einwilligung in gesundheitsnahe Angaben widerrufen, kommen keine neuen dazu.
--       Was unverändert dort steht, bleibt; ein geänderter Wert bleibt der alte.
--   B2  Entscheidungen: Anlass und Metrik nach derselben Regel. Ein Widerruf räumt beides auch aus den aufgehobenen
--       Eingaben alter Geräte (`athlete_series_held`); der Rest der Eingabe bleibt.
--   B3  Gesundheitszeilen und Abschriften: Ist der Nachweis dieser Person widerrufen (`health_layer_consents`, SRV-1),
--       wird die Zeile übersprungen. Der Inhalt ist verschlüsselt, mehr kann der Server nicht prüfen. Ohne SRV-1 gibt es
--       die Tabelle nicht, und B3 tut nichts.
--   B4  Einwilligungen: Ein alter Schreiber hebt keinen Widerruf auf, auch nicht durch blosses Ändern mit neuer Zeit.
--
-- TAGEBUCH: nicht hier, das erledigt `series_day_lists` (20261223100000), darum setzt diese Datei sie voraus.
--
-- BEREINIGEN ODER ÜBERSPRINGEN, NICHT ABWEISEN. Ein Fehler liesse das ganze Paket scheitern.
-- Beim Einfügen mit Ersetzen läuft der Auslöser zweimal (Einfügen, dann Ändern). Verglichen wird darum beide Male mit
-- der GESPEICHERTEN Zeile.
--
-- DER KOPF IST FÄLSCHBAR. Er schützt vor alten Apps, nicht vor Absicht. Freitexte prüft niemand.
-- Keine neue Tabelle, keine Änderung an Rechten oder Zeilenregeln. Zweimal ausführbar.
-- =============================================================================

do $$
begin
  if to_regprocedure('public.series_day_lists()') is null then
    raise exception 'Zuerst 20261223100000_series_day_lists einspielen (Schutz des Tagebuchs)';
  end if;
  if to_regclass('public.athlete_series_held') is null then
    raise exception 'Zuerst 20261223200000_stale_client_a einspielen';
  end if;
end;
$$;

-- Ohne angemeldeten Nutzer (Migrationen, Wartung) ist niemand alt.
create or replace function public.writer_is_stale()
returns boolean
language sql stable set search_path = ''
as $$
  select auth.uid() is not null
     and coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-client-info', '') !~ '^kydon-schema/[0-9]{1,3}$';
$$;
revoke execute on function public.writer_is_stale() from public, anon, authenticated;

-- Listen im Dokument: Fehlt der Liste die Form, gilt sie als leer.
create or replace function public.as_list(p jsonb)
returns jsonb language sql immutable set search_path = ''
as $$ select case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end $$;
revoke execute on function public.as_list(jsonb) from public, anon, authenticated;

-- Die Felder `p_fields` eines Objekts auf den gespeicherten Stand setzen. Gab es dort keinen: `p_empty`.
-- Fehlt das Feld im Neuen, bleibt es weg: Weglassen schreibt nichts zurück.
create or replace function public.keep_fields(p_new jsonb, p_old jsonb, p_fields text[], p_empty jsonb default 'null')
returns jsonb language sql immutable set search_path = ''
as $$
  select case when jsonb_typeof(p_new) <> 'object' then p_new else
    p_new || coalesce((select jsonb_object_agg(f, coalesce(nullif(p_old -> f, 'null'::jsonb), p_empty))
                         from unnest(p_fields) f
                        where p_new ? f and p_new -> f is distinct from p_old -> f and p_new -> f not in ('null'::jsonb, p_empty)), '{}'::jsonb)
  end;
$$;
revoke execute on function public.keep_fields(jsonb, jsonb, text[], jsonb) from public, anon, authenticated;

-- Ein Dokument ohne NEUE gesundheitsnahe Angaben. Dieselbe Liste wie src/domain/sensitiveData.ts.
create or replace function public.without_new_sensitive(p_new jsonb, p_old jsonb)
returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare
  v_out jsonb := p_new;
  v_keys constant text[] := array['ck_u_l', 'doms', 'hrv_rmssd_ms', 'resting_hr_bpm', 'sleep_h', 'fat_mass_percent', 'lean_mass_kg',
                                  'dxa_fat_mass_percent', 'bia_fat_mass_percent', 'rmr_kcal_day'];
  v_rules constant text[] := array['sleep_deviation', 'hrv_deviation', 'rhr_deviation', 'load_plus_recovery', 'gi_issue_pattern'];
begin
  if jsonb_typeof(v_out -> 'profile') = 'object' then
    v_out := jsonb_set(v_out, '{profile}', public.keep_fields(v_out -> 'profile', p_old -> 'profile', array['restingHr']));
  end if;
  if jsonb_typeof(v_out -> 'biometrics') = 'array' then
    v_out := jsonb_set(v_out, '{biometrics}', coalesce((
      select jsonb_agg(public.keep_fields(n.v, o.v, array['bodyFatPercent', 'restingHr']) order by n.i)
        from jsonb_array_elements(v_out -> 'biometrics') with ordinality n(v, i)
        left join lateral (select e as v from jsonb_array_elements(public.as_list(p_old -> 'biometrics')) e
                            where e ->> 'id' = n.v ->> 'id' limit 1) o on true), '[]'::jsonb));
  end if;
  if jsonb_typeof(v_out -> 'assessments') = 'array' then
    v_out := jsonb_set(v_out, '{assessments}', coalesce((
      select jsonb_agg(public.keep_fields(n.v, o.v, array['readiness']) order by n.i)
        from jsonb_array_elements(v_out -> 'assessments') with ordinality n(v, i)
        left join lateral (select e as v from jsonb_array_elements(public.as_list(p_old -> 'assessments')) e
                            where e ->> 'id' = n.v ->> 'id' limit 1) o on true), '[]'::jsonb));
  end if;
  -- Beobachtungen: neu oder geändert fällt weg; steht zur Kennung schon eine dort, bleibt die alte.
  if jsonb_typeof(v_out -> 'observations') = 'array' then
    v_out := jsonb_set(v_out, '{observations}', coalesce((
      select jsonb_agg(case when n.v ->> 'key' = any (v_keys) then o.v else n.v end order by n.i)
        from jsonb_array_elements(v_out -> 'observations') with ordinality n(v, i)
        left join lateral (select e as v from jsonb_array_elements(public.as_list(p_old -> 'observations')) e
                            where e ->> 'id' = n.v ->> 'id' and e ->> 'key' = n.v ->> 'key' limit 1) o on true
       where not coalesce(n.v ->> 'key' = any (v_keys), false) or o.v is not null), '[]'::jsonb));
  end if;
  if jsonb_typeof(v_out -> 'insightState') = 'array' then
    v_out := jsonb_set(v_out, '{insightState}', coalesce((
      select jsonb_agg(case when n.v ->> 'ruleId' = any (v_rules) then o.v else n.v end order by n.i)
        from jsonb_array_elements(v_out -> 'insightState') with ordinality n(v, i)
        left join lateral (select e as v from jsonb_array_elements(public.as_list(p_old -> 'insightState')) e
                            where e ->> 'key' = n.v ->> 'key' and e ->> 'ruleId' = n.v ->> 'ruleId' limit 1) o on true
       where not coalesce(n.v ->> 'ruleId' = any (v_rules), false) or o.v is not null), '[]'::jsonb));
  end if;
  -- Einheiten eines Plans: Puls und Schmerz, erkannt an Block, Einheit und geplantem Tag.
  if jsonb_typeof(v_out -> 'trainingBlocks') = 'array' then
    v_out := jsonb_set(v_out, '{trainingBlocks}', coalesce((
      select jsonb_agg(
               case when jsonb_typeof(b.v -> 'completions') <> 'array' then b.v else
                 jsonb_set(b.v, '{completions}', coalesce((
                   select jsonb_agg(public.keep_fields(public.keep_fields(c.v, o.v, array['avgHr', 'maxHr']), o.v, array['pain'], 'false') order by c.i)
                     from jsonb_array_elements(b.v -> 'completions') with ordinality c(v, i)
                     left join lateral (
                       select e as v from jsonb_array_elements(public.as_list(p_old -> 'trainingBlocks')) ob,
                                          jsonb_array_elements(public.as_list(ob -> 'completions')) e
                        where ob ->> 'id' = b.v ->> 'id' and e ->> 'sessionId' = c.v ->> 'sessionId'
                          and coalesce(e ->> 'planDay', e ->> 'day') = coalesce(c.v ->> 'planDay', c.v ->> 'day') limit 1) o on true), '[]'::jsonb))
               end order by b.i)
        from jsonb_array_elements(v_out -> 'trainingBlocks') with ordinality b(v, i)), '[]'::jsonb));
  end if;
  return v_out;
end;
$$;
revoke execute on function public.without_new_sensitive(jsonb, jsonb) from public, anon, authenticated;

-- Gefragt wird, wer SCHREIBT, wie in `series_day_lists`.
create or replace function public.stale_writer_withdrew()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.writer_is_stale()
     and exists (select 1 from public.sensitive_consents c where c.user_id = auth.uid() and c.withdrawn_at is not null);
$$;
revoke execute on function public.stale_writer_withdrew() from public, anon, authenticated;

-- B1 --------------------------------------------------------------------------
create or replace function public.stale_document_clean()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_old jsonb;
begin
  if not public.stale_writer_withdrew() then return new; end if;
  if tg_op = 'UPDATE' then
    v_old := old.document;
  else
    select d.document into v_old from public.athlete_documents d where d.owner_id = new.owner_id and d.athlete_id = new.athlete_id;
  end if;
  new.document := public.without_new_sensitive(new.document, coalesce(v_old, '{}'::jsonb));
  return new;
end;
$$;
revoke execute on function public.stale_document_clean() from public, anon, authenticated;

-- «a_stale_health»: nach `a_stale_client` (Stufe A), vor dem Zähler.
drop trigger if exists a_stale_health on public.athlete_documents;
create trigger a_stale_health before insert or update on public.athlete_documents
  for each row execute function public.stale_document_clean();

-- B2 --------------------------------------------------------------------------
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

create or replace function public.stale_decision_clean()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_old jsonb;
begin
  if new.kind <> 'decision' or new.payload = '{}'::jsonb or not public.stale_writer_withdrew() then return new; end if;
  if tg_op = 'UPDATE' then
    v_old := old.payload;
  else
    select s.payload into v_old from public.athlete_series s
     where s.owner_id = new.owner_id and s.athlete_id = new.athlete_id and s.kind = new.kind and s.entry_id = new.entry_id;
  end if;
  new.payload := public.decision_without_new(new.payload, coalesce(v_old, '{}'::jsonb));
  return new;
end;
$$;
revoke execute on function public.stale_decision_clean() from public, anon, authenticated;

drop trigger if exists a_stale_health on public.athlete_series;
create trigger a_stale_health before insert or update on public.athlete_series
  for each row execute function public.stale_decision_clean();

-- Der eigene Bestand dessen, der widerruft. Werden zwei Eingaben dadurch gleich, bleibt eine.
create or replace function public.withdrawal_cleans_held()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare h record; v_clean jsonb;
begin
  for h in select x.id, x.payload from public.athlete_series_held x where x.owner_id = new.user_id and x.kind = 'decision' for update loop
    v_clean := public.decision_without_new(h.payload, '{}'::jsonb);
    continue when v_clean = h.payload;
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

-- B3 --------------------------------------------------------------------------
-- Widerrufen heisst: keine offene Zusage, und das letzte Ende ist ein Widerruf. Ohne Nachweis bleibt alles wie bisher.
create or replace function public.stale_health_skip()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_row jsonb := to_jsonb(new) - 'payload'; v_ended boolean;
begin
  if not public.writer_is_stale() or v_row ->> 'deleted_at' is not null
     or to_regclass('public.health_layer_consents') is null then
    return new;
  end if;
  -- Die Tabelle gibt es erst mit SRV-1; die Anweisung wird erst hier geplant.
  select not bool_or(c.ended_at is null) and (array_agg(c.ended_by order by c.ended_at desc nulls last, c.id desc))[1] = 'withdrawn'
    into v_ended
    from public.health_layer_consents c where c.owner_id = new.owner_id and c.athlete_id = new.athlete_id;
  if v_ended then return null; end if;
  return new;
end;
$$;
revoke execute on function public.stale_health_skip() from public, anon, authenticated;

drop trigger if exists a_stale_health on public.health_entries;
create trigger a_stale_health before insert or update on public.health_entries
  for each row execute function public.stale_health_skip();
drop trigger if exists a_stale_health on public.health_shares;
create trigger a_stale_health before insert or update on public.health_shares
  for each row execute function public.stale_health_skip();

-- B4 --------------------------------------------------------------------------
create or replace function public.stale_consent_skip()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if public.writer_is_stale() then return null; end if;
  return new;
end;
$$;
revoke execute on function public.stale_consent_skip() from public, anon, authenticated;

drop trigger if exists a_stale_withdrawal on public.sensitive_consents;
create trigger a_stale_withdrawal before update on public.sensitive_consents for each row
  when (old.withdrawn_at is not null and new.withdrawn_at is null) execute function public.stale_consent_skip();
drop trigger if exists a_stale_withdrawal on public.ai_consents;
create trigger a_stale_withdrawal before update on public.ai_consents for each row
  when (old.withdrawn_at is not null and new.withdrawn_at is null) execute function public.stale_consent_skip();

-- RÜCKBAU, ohne Datenverlust:
--   drop trigger a_stale_health on public.athlete_documents;  drop trigger a_stale_health on public.athlete_series;
--   drop trigger a_stale_health on public.health_entries;     drop trigger a_stale_health on public.health_shares;
--   drop trigger a_stale_withdrawal on public.sensitive_consents;  drop trigger a_stale_withdrawal on public.ai_consents;
--   drop trigger z_clean_held on public.sensitive_consents;
--   drop function public.withdrawal_cleans_held(), public.decision_without_new(jsonb, jsonb);
--   drop function public.stale_document_clean(), public.stale_decision_clean(), public.stale_health_skip(),
--                 public.stale_consent_skip(), public.stale_writer_withdrew(), public.without_new_sensitive(jsonb, jsonb),
--                 public.keep_fields(jsonb, jsonb, text[], jsonb), public.as_list(jsonb), public.writer_is_stale();
