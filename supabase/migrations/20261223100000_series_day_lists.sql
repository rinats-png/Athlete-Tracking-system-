-- =============================================================================
-- Tagebuch: je Feld, was gilt und was abgeloest ist (die Tagesregel)
-- =============================================================================
--
-- WOZU: Einen Tag gibt es genau einmal, aber mehrere Geraete legen ihn an und
-- aendern ihn, bevor sie voneinander wissen. Die App fuehrt deshalb in der
-- Nutzlast je Feld Listen (`payload.felder`, src/domain/syncDay.ts): die
-- geltenden Eintraege mit eigener Kennung und die Kennungen der abgeloesten.
--
-- WAS HIER GESCHIEHT: Eine ausgelieferte App kennt die Listen nicht und schreibt
-- die ganze Nutzlast ohne sie. Ohne diesen Ausloeser waeren sie damit weg, und
-- was ein anderes Geraet eingetragen oder geleert hat, verschwaende still. Der
-- Ausloeser uebernimmt sie aus der vorigen Fassung DERSELBEN Zeile und stellt,
-- was die alte App schrieb, als neuen Eintrag daneben:
--
--   T3  Seine Kennung ist `~<Bestand, 8 Zeichen>.<Revision>`. Die neue App leitet
--       fuer Zeilen von vor dieser Migration dieselbe ab; ein Nachtrag ueber
--       alle Zeilen ist darum nicht noetig.
--   T4  Er kommt immer dazu, auch bei gleichem Wert. Abgeloest wird nur der
--       letzte Eintrag DESSELBEN Geraets, wenn seither niemand sonst schrieb.
--   T5  «Leer» entsteht nur, wenn die Zeile das Feld vorher hatte.
--
-- Loescht eine alte App den Tag (`deleted_at`, Nutzlast unveraendert), sind
-- seine Felder geleert; die Zeile bleibt. Sonst kaeme der Tag mit dem naechsten
-- Geraet zurueck. Die neue App loescht mit leerer Nutzlast, ebenso der Grabstein
-- einer Person: beides bleibt unberuehrt.
--
-- WIDERRUF: Hat, wer schreibt, die Einwilligung in gesundheitsnahe Angaben
-- widerrufen, kommen sie aus einer alten App nicht ins Konto zurueck.
--
--   Fremder Bestand (Team)  Was dort steht, bleibt: Dafuer hat ein anderer
--                           eingewilligt.
--   Eigener Bestand         Raeumen heisst Entfernen. Es bleibt nur, was die App
--                           unveraendert mit zurueckgibt; das tut sie mit dem,
--                           was jemand nach dem Raeumen mit Einwilligung eintrug.
--                           Was sie weglaesst, geht im Klartext UND in den Listen.
--
-- Eine alte App sieht nur den Klartext. Steht etwas nur noch in den Listen,
-- schreibt sie die Zeile nicht. Darum raeumt der zweite Ausloeser diese Reste, sobald
-- die App das Raeumen als erledigt vermerkt (`cleared_withdrawal`).
--
-- KEINE neue Tabelle, keine Aenderung an Rechten oder Zeilenregeln.
--
-- EINSPIELEN: vor der App-Fassung, die Listen schreibt. Danach ist es gefahrlos
-- wiederholbar. Solange nur alte Apps schreiben, traegt jede ihrer Zeilen zwei
-- Schluessel mehr, die sie beim Lesen uebergehen.
-- =============================================================================

-- Ein Tag in seinen Feldern, nur was nicht leer ist: wie `dayFields` in syncDay.ts.
create or replace function public.diary_day_fields(p jsonb)
returns table (key text, v jsonb)
language sql
immutable
set search_path = ''
as $$
  with f as (
    select e.key, e.value as v
      from jsonb_each(case when jsonb_typeof(p) = 'object' then p else '{}'::jsonb end) e
     where e.key not in ('id', 'day', 'createdAt', 'updatedAt', 'sessions', 'felder', 'alt')
    union all
    select x.key, x.v
      from jsonb_array_elements(case when jsonb_typeof(p -> 'sessions') = 'array' then p -> 'sessions' else '[]'::jsonb end) s
     cross join lateral (values
       ('s:' || (s.value ->> 'id'), case when jsonb_typeof(s.value) = 'object' then s.value - 'giScore' - 'energyFeel' end),
       ('g:' || (s.value ->> 'id'), s.value -> 'giScore'),
       ('f:' || (s.value ->> 'id'), s.value -> 'energyFeel')) x (key, v)
     where s.value ->> 'id' is not null
  )
  select f.key, f.v from f
   where f.v is not null and f.v not in ('null'::jsonb, '""'::jsonb, '[]'::jsonb, '{}'::jsonb);
$$;

revoke execute on function public.diary_day_fields(jsonb) from public, anon, authenticated;

create or replace function public.series_day_lists()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sensitive constant text[] := array['sleepHours', 'sleepQuality', 'energy', 'stress', 'soreness'];
  v_has_old boolean := false;
  v_before jsonb := '{}'::jsonb;
  v_lists jsonb := '{}'::jsonb;
  v_out jsonb := '{}'::jsonb;
  v_written jsonb;
  v_said jsonb;
  v_prefix text := '~' || left(new.owner_id::text, 8) || '.';
  v_id text;
  v_last text;
  v_withdrawn boolean := false;
  v_own boolean := (select auth.uid()) is not distinct from new.owner_id;
  v_shown jsonb := '{}'::jsonb;
  v_key text;
  v_field jsonb;
  v_value jsonb;
  v_live jsonb;
  v_over jsonb;
begin
  -- Schreibt ein anderer Ausloeser (`series_clear_lists`, der Grabstein einer Person), ist das keine Aussage einer App.
  if new.kind <> 'diary' or new.payload = '{}'::jsonb or pg_trigger_depth() > 1 then
    return new;
  end if;
  -- `alt` zaehlt mit: Beim `upsert` der alten App laeuft dieser Ausloeser zweimal, erst fuers Einfuegen, dann fuers
  -- Aendern, und bekommt beim zweiten Mal sein eigenes Ergebnis. Es fuer Listen der neuen App zu halten, wuerfe die alten weg.
  if new.payload ? 'felder' and not new.payload ? 'alt' and new.deleted_at is null then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    v_has_old := old.deleted_at is null;
  end if;
  if new.deleted_at is not null and not v_has_old then
    new.payload := '{}'::jsonb;
    return new;
  end if;

  if new.deleted_at is not null then
    v_written := jsonb_strip_nulls(jsonb_build_object('id', new.payload -> 'id', 'day', new.payload -> 'day', 'createdAt', new.payload -> 'createdAt', 'updatedAt', new.payload -> 'updatedAt'))
      || '{"sessions": []}'::jsonb;
    new.deleted_at := null;
  else
    v_written := new.payload;
  end if;

  v_id := v_prefix || new.revision;
  if v_has_old then
    v_before := old.payload;
    if jsonb_typeof(v_before -> 'felder') = 'object' then
      v_lists := v_before -> 'felder';
    else
      select coalesce(jsonb_object_agg(d.key, jsonb_build_object('live', jsonb_build_array(jsonb_build_object('id', v_prefix || old.revision, 'v', d.v)), 'over', '[]'::jsonb)), '{}'::jsonb)
        into v_lists from public.diary_day_fields(v_before) d;
    end if;
    -- Zuletzt schrieb dasselbe Geraet mit derselben alten App, und seither niemand: Sein letzter Eintrag ist ersetzt.
    if old.device_id = new.device_id and (not v_before ? 'felder' or v_before -> 'alt' = 'true'::jsonb) then
      v_last := v_prefix || old.revision;
    end if;
  end if;

  select exists (select 1 from public.sensitive_consents c where c.user_id = (select auth.uid()) and c.withdrawn_at is not null) into v_withdrawn;

  select coalesce(jsonb_object_agg(d.key, d.v), '{}'::jsonb) into v_said from public.diary_day_fields(v_written) d;
  select coalesce(jsonb_object_agg(d.key, d.v), '{}'::jsonb) into v_shown from public.diary_day_fields(v_before) d;

  for v_key in select jsonb_object_keys(v_lists || v_said) loop
    v_field := v_lists -> v_key;
    if v_withdrawn and (v_key = any (v_sensitive) or left(v_key, 2) in ('g:', 'f:')) then
      -- Ein Vergleich mit einem fehlenden Feld ist NULL, also «nein»: Im eigenen Bestand faellt, was nicht zurueckkommt.
      if v_field is not null and (not v_own or v_said -> v_key = v_shown -> v_key) then
        v_out := v_out || jsonb_build_object(v_key, v_field);
      end if;
      continue;
    end if;
    v_live := coalesce(v_field -> 'live', '[]'::jsonb);
    v_over := coalesce(v_field -> 'over', '[]'::jsonb);
    v_value := coalesce(v_said -> v_key, 'null'::jsonb);
    if v_value = 'null'::jsonb and v_live = '[]'::jsonb then
      if v_over <> '[]'::jsonb then
        v_out := v_out || jsonb_build_object(v_key, v_field);
      end if;
      continue;
    end if;
    if v_last is not null and v_live @> jsonb_build_array(jsonb_build_object('id', v_last)) then
      select coalesce(jsonb_agg(e.value order by e.ordinality), '[]'::jsonb) into v_live
        from jsonb_array_elements(v_live) with ordinality e where e.value ->> 'id' <> v_last;
      v_over := v_over || to_jsonb(v_last);
    end if;
    v_live := v_live || jsonb_build_array(jsonb_build_object('id', v_id, 'v', v_value));
    v_out := v_out || jsonb_build_object(v_key, jsonb_build_object('live', v_live, 'over', v_over));
  end loop;

  if v_withdrawn then
    foreach v_key in array v_sensitive loop
      if v_written ? v_key or v_before ? v_key then
        v_written := v_written || jsonb_build_object(v_key, case when v_out ? v_key then coalesce(v_before -> v_key, 'null'::jsonb) else 'null'::jsonb end);
      end if;
    end loop;
    if jsonb_typeof(v_written -> 'sessions') = 'array' then
      select jsonb_set(v_written, '{sessions}', coalesce(jsonb_agg(
               case when jsonb_typeof(s.value) <> 'object' then s.value
                    else (s.value - 'giScore' - 'energyFeel') || coalesce((
                      select jsonb_object_agg(o.key, o.value) from jsonb_array_elements(case when jsonb_typeof(v_before -> 'sessions') = 'array' then v_before -> 'sessions' else '[]'::jsonb end) b
                       cross join lateral jsonb_each(b.value) o
                       where b.value ->> 'id' = s.value ->> 'id' and ((o.key = 'giScore' and v_out ? ('g:' || (b.value ->> 'id'))) or (o.key = 'energyFeel' and v_out ? ('f:' || (b.value ->> 'id'))))), '{}'::jsonb)
               end order by s.ordinality), '[]'::jsonb))
        into v_written from jsonb_array_elements(v_written -> 'sessions') with ordinality s;
    end if;
  end if;

  new.payload := v_written || jsonb_build_object('felder', v_out, 'alt', true);
  return new;
end;
$$;

revoke execute on function public.series_day_lists() from public, anon, authenticated;

-- Ausloeser laufen nach dem Alphabet: NACH `athlete_series_revision`, die die
-- Revision vergibt, aus der die Kennung entsteht, und vor `athlete_series_touch`.
drop trigger if exists athlete_series_tagesregel on public.athlete_series;
create trigger athlete_series_tagesregel before insert or update on public.athlete_series
  for each row execute function public.series_day_lists();

-- --- Reste nach dem Raeumen ---------------------------------------------------
--
-- Die App vermerkt am Nachweis, fuer welchen Widerruf der eigene Bestand geraeumt
-- ist. Was dann im Klartext nicht mehr steht, in den Listen aber schon (ein
-- Streitfall, oder ein Wert, den eine alte App nie sah), findet sie nicht. Im
-- Klartext Stehendes hat jemand nach dem Raeumen mit Einwilligung eingetragen.
create or replace function public.series_clear_lists()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.withdrawn_at is null or new.cleared_withdrawal is distinct from new.withdrawn_at then
    return new;
  end if;
  with rest as (
    select s.owner_id, s.athlete_id, s.kind, s.entry_id, jsonb_object_agg(f.key, f.value) filter (where not r.gone) as felder
      from public.athlete_series s
     cross join lateral jsonb_each(case when jsonb_typeof(s.payload -> 'felder') = 'object' then s.payload -> 'felder' else '{}'::jsonb end) f
     cross join lateral (select (f.key in ('sleepHours', 'sleepQuality', 'energy', 'stress', 'soreness') or left(f.key, 2) in ('g:', 'f:'))
                            and not exists (select 1 from public.diary_day_fields(s.payload) d where d.key = f.key) as gone) r
     where s.owner_id = new.user_id and s.kind = 'diary' and s.deleted_at is null
     group by s.owner_id, s.athlete_id, s.kind, s.entry_id
    having bool_or(r.gone)
  )
  update public.athlete_series s
     set payload = jsonb_set(s.payload, '{felder}', coalesce(rest.felder, '{}'::jsonb))
    from rest
   where s.owner_id = rest.owner_id and s.athlete_id = rest.athlete_id and s.kind = rest.kind and s.entry_id = rest.entry_id;
  return new;
end;
$$;

revoke execute on function public.series_clear_lists() from public, anon, authenticated;

drop trigger if exists sensitive_consents_tagesregel on public.sensitive_consents;
create trigger sensitive_consents_tagesregel after insert or update of cleared_withdrawal on public.sensitive_consents
  for each row execute function public.series_clear_lists();
