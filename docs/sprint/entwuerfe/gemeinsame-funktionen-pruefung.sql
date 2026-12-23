-- Prüfung zu gemeinsame-funktionen.sql. Nur örtlich, INNERHALB einer Transaktion, die danach zurückgenommen wird.
-- Prüft, was es gibt: ohne Einladung und ohne Rolle gilt das Verhalten von heute. Erwartet: keine Zeile mit «FEHLT».
create temp table befund (was text, soll text, ist text);
do $$
declare
  sportler uuid := gen_random_uuid(); trainer uuid := gen_random_uuid(); eng uuid := gen_random_uuid();
  aid uuid; einl boolean := to_regclass('public.coach_invites') is not null; rolle boolean := to_regclass('public.personal_documents') is not null;
  own text := 'own-' || gen_random_uuid(); n integer; m integer; t record; rest text := '';
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (sportler, sportler || '@pruef.test', 'authenticated', 'authenticated', '{"role":"athlete"}'),
    (trainer, trainer || '@pruef.test', 'authenticated', 'authenticated', '{"role":"coach"}'),
    (eng, eng || '@pruef.test', 'authenticated', 'authenticated', '{"role":"coach"}');
  insert into public.athletes (user_id, first_name) values (sportler, 'A') on conflict (user_id) do nothing;
  select id into aid from public.athletes where user_id = sportler;
  insert into public.coach_athlete_links (coach_id, athlete_id, status) values (trainer, aid, 'active'), (eng, aid, 'active');
  if einl then execute 'update public.coach_athlete_links set limited = true where coach_id = $1' using eng; end if;
  delete from public.push_events;

  -- Hinweise: der volle Trainer immer, der enge nur mit seinem Haken.
  insert into public.athlete_documents (owner_id, athlete_id, schema_version, document) values (sportler, 'athlete-1', 52, '{"results":[]}');
  update public.athlete_documents set document = '{"results":[{}]}' where owner_id = sportler;
  insert into public.athlete_series (owner_id, athlete_id, kind, entry_id, day, payload) values (sportler, 'athlete-1', 'diary', 'd1', current_date, '{}');
  select count(*) filter (where coach_id = trainer), count(*) filter (where coach_id = eng) into n, m from public.push_events;
  insert into befund values ('Messung und Tagebuch: voller Trainer', '2', n), ('Messung und Tagebuch: enger Trainer ohne Haken', case when einl then '0' else '2' end, m);
  if einl then
    execute 'update public.coach_athlete_links set notify = true where coach_id = $1' using eng;
    delete from public.push_events;
    insert into public.athlete_series (owner_id, athlete_id, kind, entry_id, day, payload) values (sportler, 'athlete-1', 'diary', 'd2', current_date, '{}');
    insert into befund select 'enger Trainer mit Haken', '1', count(*) from public.push_events where coach_id = eng;
    update public.athletes set archived_at = now() where id = aid;
    delete from public.push_events;
    insert into public.athlete_series (owner_id, athlete_id, kind, entry_id, day, payload) values (sportler, 'athlete-1', 'diary', 'd3', current_date, '{}');
    insert into befund select 'archiviert: niemand', '0', count(*) from public.push_events;
    update public.athletes set archived_at = null where id = aid;
  end if;
  if rolle then
    execute 'insert into public.personal_documents (owner_id, athlete_id, schema_version, document) values ($1, $2, 52, ''{"results":[]}'')' using sportler, own;
    delete from public.push_events;
    insert into public.athlete_series (owner_id, athlete_id, kind, entry_id, day, payload) values (sportler, 'athlete-1', 'diary', 'd4', current_date, '{}');
    update public.athlete_documents set document = '{"results":[{},{}]}' where owner_id = sportler;
    insert into befund select 'eigenes Profil getrennt: Bestand gibt keinen Hinweis', '0', count(*) from public.push_events;
    execute 'update public.personal_documents set document = ''{"results":[{}]}'' where owner_id = $1' using sportler;
    execute 'insert into public.personal_series (owner_id, athlete_id, kind, entry_id, day, payload) values ($1, $2, ''diary'', ''p1'', current_date, ''{}'')' using sportler, own;
    insert into befund select 'eigenes Profil: Messung und Tagebuch', '2', count(*) from public.push_events where coach_id = trainer;
    -- Aufbewahrung: der Vermerk eines übernommenen Profils bleibt, ein anderer geht.
    execute 'insert into public.moved_profiles (owner_id, athlete_id, created_at, moved_to) values ($1, ''alt'', ''x'', $2)' using trainer, own;
    execute 'insert into public.sensitive_consent_scopes (user_id, scope, version, withdrawn_at) values ($1, ''own'', ''1'', now()), ($1, ''managed'', ''1'', null)' using sportler;
  end if;
  -- Zeilen, die von Anfang an Vermerke sind: der Auslöser für `deleted_at` gilt nur beim Ändern.
  insert into public.athlete_documents (owner_id, athlete_id, schema_version, document, deleted_at) values
    (trainer, 'alt2', 52, '{}', now() - interval '91 days'), (trainer, 'jung', 52, '{}', now() - interval '89 days');
  if rolle then
    alter table public.athlete_documents disable trigger user;
    insert into public.athlete_documents (owner_id, athlete_id, schema_version, document, deleted_at) values (trainer, 'alt', 52, '{}', now() - interval '91 days');
    alter table public.athlete_documents enable trigger user;
  end if;
  perform public.purge_expired();
  insert into befund select 'Aufbewahrung: übrig', case when rolle then 'alt,jung' else 'jung' end, string_agg(athlete_id, ',' order by athlete_id) from public.athlete_documents where owner_id = trainer;

  -- Kontolöschung: in keiner Tabelle des Schemas steht das Konto noch, ausser wo es so sein soll.
  if einl then
    execute 'insert into public.coach_invites (coach_id, local_athlete_id, token_hash, accepted_by, accepted_at) values ($1, ''p1'', $3, $2, now()), ($1, ''p2'', $4, null, null)' using trainer, sportler, gen_random_uuid()::text, gen_random_uuid()::text;
    execute 'insert into public.coach_invite_attempts (user_id, kind) values ($1, ''miss'')' using sportler;
  end if;
  insert into public.shared_checkins (owner_id, day, energy) values (sportler, current_date, 3);
  perform public.delete_account_data(sportler);
  for t in select c.conrelid::regclass tab, a.attname col from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
            where c.contype = 'f' and c.confrelid = 'auth.users'::regclass and c.connamespace = 'public'::regnamespace loop
    execute format('select count(*) from %s where %I = $1', t.tab, t.col) into n using sportler;
    if n > 0 then rest := rest || t.tab || '.' || t.col || '=' || n || ' '; end if;
  end loop;
  insert into befund values ('nach der Kontolöschung noch da', '(nur Bekanntes)', rest);
  if einl then
    insert into befund select 'fremde Einladung bleibt', '1', count(*) from public.coach_invites where coach_id = trainer;
  end if;
  if rolle then
    insert into befund select 'Widerruf bleibt, Zusage geht', 'own', coalesce(string_agg(scope, ','), '') from public.sensitive_consent_scopes where user_id = sportler;
  end if;

  if to_regprocedure('public.begin_account_deletion(uuid)') is not null then
    perform public.begin_account_deletion(trainer);
    for t in select * from (values
      ('personal_documents', format('insert into public.personal_documents (owner_id, athlete_id, schema_version, document) values (%L, %L, 52, ''{}'')', trainer, 'own-' || gen_random_uuid())),
      ('coach_invites', format('insert into public.coach_invites (coach_id, local_athlete_id, token_hash) values (%L, ''p9'', %L)', trainer, gen_random_uuid()))) v(tab, befehl) loop
      if to_regclass('public.' || t.tab) is null then continue; end if;
      begin
        execute t.befehl;
        insert into befund values ('gelöschtes Konto schreibt nicht: ' || t.tab, 'abgewiesen', 'geschrieben');
      exception when insufficient_privilege then
        insert into befund values ('gelöschtes Konto schreibt nicht: ' || t.tab, 'abgewiesen', 'abgewiesen');
      end;
    end loop;
  end if;
end;
$$;
select case when soll = ist or soll like '(%' then 'ok   ' else 'FEHLT' end || ' ' || was || ': ' || coalesce(ist, 'nichts') || case when soll = ist or soll like '(%' then '' else ' (soll ' || soll || ')' end from befund;
