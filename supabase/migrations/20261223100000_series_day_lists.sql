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
-- widerrufen, kommen sie aus einer alten App nicht ins Konto zurueck. Was andere
-- mit Einwilligung eintrugen, bleibt.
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
  v_key text;
  v_field jsonb;
  v_value jsonb;
  v_live jsonb;
  v_over jsonb;
begin
  if new.kind <> 'diary' or new.payload = '{}'::jsonb then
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

  for v_key in select jsonb_object_keys(v_lists || v_said) loop
    v_field := v_lists -> v_key;
    if v_withdrawn and (v_key = any (v_sensitive) or left(v_key, 2) in ('g:', 'f:')) then
      if v_field is not null then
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
        v_written := v_written || jsonb_build_object(v_key, coalesce(v_before -> v_key, 'null'::jsonb));
      end if;
    end loop;
    if jsonb_typeof(v_written -> 'sessions') = 'array' then
      select jsonb_set(v_written, '{sessions}', coalesce(jsonb_agg(
               case when jsonb_typeof(s.value) <> 'object' then s.value
                    else (s.value - 'giScore' - 'energyFeel') || coalesce((
                      select jsonb_object_agg(o.key, o.value) from jsonb_array_elements(case when jsonb_typeof(v_before -> 'sessions') = 'array' then v_before -> 'sessions' else '[]'::jsonb end) b
                       cross join lateral jsonb_each(b.value) o
                       where b.value ->> 'id' = s.value ->> 'id' and o.key in ('giScore', 'energyFeel')), '{}'::jsonb)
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
