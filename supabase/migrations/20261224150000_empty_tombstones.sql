-- =============================================================================
-- Löschvermerke ohne Inhalt, ihre Frist an EINER Stelle, und der Räumlauf dazu (Betreiberentscheidung 4 vom 24.12.2026, 13:00)
--
-- NICHT EINGESPIELT. Zweimal ausführbar. Braucht 20261223200000 bis …220000, 20261224130000 und …140000.
--
-- INHALT: Ein Vermerk trägt Kennung, Zeitpunkt und Revision, sonst nichts. Bisher behielten einzeln gelöschte Trainings- und
-- Tagebuchzeilen alter Apps ihren vollen Inhalt bis zu 90 Tage. Ab jetzt fällt er beim Löschen, und was schon dort steht, wird geleert.
-- Gesundheitszeilen: 20261224130000.
-- AUSNAHME: Was ein Trainer im Team gelöscht hat (`for_owner`, 20261224125000), behält den Inhalt bis zur selben Frist, damit der Inhaber es
-- zurückholen kann (Entscheidung 6). Beim Widerruf gesundheitsnaher Angaben durch den Inhaber fallen sie auch dort sofort.
-- Vermerke von VOR 20261224125000 sagen nicht, wer gelöscht hat; sie werden geleert.
--
-- FRIST: 90 Tage, UNVERÄNDERT. Wie lange endgültig, entscheidet der Betreiber nach der rechtlichen Prüfung; dann ändert sich nur
-- `tombstone_days`. Achtung: Stufe C (…230000) nennt die Grenze 89 Tage selbst, als Uhrentoleranz dazu.
-- =============================================================================

do $$
begin
  if to_regclass('public.athlete_kept') is null then raise exception 'Zuerst 20261224125000_person_stays einspielen'; end if;
  if to_regprocedure('public.account_lock_key(uuid)') is null or to_regprocedure('public.without_new_sensitive(jsonb, jsonb)') is null then
    raise exception 'Zuerst 20261223200000 bis 20261224140000 einspielen';
  end if;
end;
$$;

create or replace function public.tombstone_days()
returns integer language sql immutable set search_path = ''
as $$ select 90 $$;
revoke execute on function public.tombstone_days() from public, anon, authenticated;

-- «zz_»: nach allen anderen, auch nach `z_after_person`.
create or replace function public.empty_series_tombstone()
returns trigger
language plpgsql set search_path = ''
as $$ begin new.payload := '{}'::jsonb; return new; end; $$;
revoke execute on function public.empty_series_tombstone() from public, anon, authenticated;
drop trigger if exists zz_empty_tombstone on public.athlete_series;
create trigger zz_empty_tombstone before insert or update on public.athlete_series
  for each row when (new.deleted_at is not null and not new.for_owner) execute function public.empty_series_tombstone();

-- WIDERRUF und Aufgehobenes: Hat der Inhaber widerrufen, steht darin nichts Gesundheitsnahes, weder jetzt noch später.
create or replace function public.has_withdrawn(p_user uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.sensitive_consents c where c.user_id = p_user and c.withdrawn_at is not null) $$;
create or replace function public.kept_without_sensitive(p_kind text, p_lost jsonb)
returns jsonb language sql immutable set search_path = ''
as $$ select jsonb_strip_nulls(case p_kind when '' then public.without_new_sensitive(p_lost, '{}'::jsonb) else public.entry_without_new(p_kind, p_lost, '{}'::jsonb) - '{felder,alt}'::text[] end) $$;
revoke execute on function public.has_withdrawn(uuid), public.kept_without_sensitive(text, jsonb) from public, anon, authenticated;

create or replace function public.kept_after_withdrawal()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.has_withdrawn(new.owner_id) then return new; end if;
  if tg_table_name = 'athlete_series' then
    new.payload := public.kept_without_sensitive(new.kind, new.payload);
  else
    new.lost := public.kept_without_sensitive(new.kind, new.lost);
    if new.lost = '{}'::jsonb then return null; end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.kept_after_withdrawal() from public, anon, authenticated;
drop trigger if exists zz_kept_withdrawn on public.athlete_series;
create trigger zz_kept_withdrawn before insert or update on public.athlete_series
  for each row when (new.deleted_at is not null and new.for_owner and new.kind in ('diary', 'decision')) execute function public.kept_after_withdrawal();
drop trigger if exists zz_kept_withdrawn on public.athlete_kept;
create trigger zz_kept_withdrawn before insert on public.athlete_kept for each row execute function public.kept_after_withdrawal();

create or replace function public.withdrawal_cleans_kept()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare k record;
begin
  if tg_op = 'UPDATE' then
    if old.withdrawn_at is not null then return null; end if;
  end if;
  -- Der Auslöser darüber räumt; hier wird er nur für jede Zeile angestossen.
  update public.athlete_series s set payload = s.payload where s.owner_id = new.user_id and s.for_owner and s.kind in ('diary', 'decision');
  for k in select a.* from public.athlete_kept a where a.owner_id = new.user_id order by a.id for update loop
    continue when public.kept_without_sensitive(k.kind, k.lost) = jsonb_strip_nulls(k.lost);
    delete from public.athlete_kept a where a.id = k.id;
    insert into public.athlete_kept (owner_id, athlete_id, kind, entry_id, lost, kept_at) values (k.owner_id, k.athlete_id, k.kind, k.entry_id, k.lost, k.kept_at) on conflict do nothing;
  end loop;
  return null;
end;
$$;
revoke execute on function public.withdrawal_cleans_kept() from public, anon, authenticated;
drop trigger if exists z_clean_kept on public.sensitive_consents;
create trigger z_clean_kept after insert or update on public.sensitive_consents for each row
  when (new.withdrawn_at is not null) execute function public.withdrawal_cleans_kept();

-- Bestand leeren, ohne Zähler und Zeitstempel zu bewegen: Sonst holte jedes Gerät alle Vermerke noch einmal.
alter table public.athlete_series disable trigger user;
update public.athlete_series set payload = '{}'::jsonb where deleted_at is not null and not for_owner and payload <> '{}'::jsonb;
alter table public.athlete_series enable trigger user;

-- Sperrt selbst, zuerst alle betroffenen Zähler in fester Folge. `lock_my_pools` lässt das ab hier (Prüfung auf `tombstone_days`):
-- Dort wartete auch eine Kontolöschung auf jeden fremden Bestand mit alten Vermerken.
create or replace function public.purge_expired()
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_events integer; v_invites integer; v_links integer; v_orphans integer;
  v_tombstones integer; v_health integer; v_shares integer; v_analytics integer;
  v_documents integer;
  v_before timestamptz := now() - make_interval(days => public.tombstone_days());
begin
  perform 1 from public.sync_revisions s where s.owner_id in (
    select r.owner_id from public.athlete_series r where r.deleted_at < v_before
    union select d.owner_id from public.athlete_documents d where d.deleted_at < v_before) order by s.owner_id for update;

  delete from public.security_events where occurred_at < now() - interval '365 days';
  get diagnostics v_events = row_count;

  delete from public.athlete_invitations
  where accepted_at is null and expires_at < now() - interval '30 days';
  get diagnostics v_invites = row_count;

  delete from public.athlete_series
  where deleted_at is not null and deleted_at < v_before;
  get diagnostics v_tombstones = row_count;

  delete from public.athlete_documents
  where deleted_at is not null and deleted_at < v_before;
  get diagnostics v_documents = row_count;

  delete from public.health_entries
  where deleted_at is not null and deleted_at < v_before;
  get diagnostics v_health = row_count;

  -- Der Nachweis über gelöschte Gesundheitszeilen lebt so lange wie die Vermerke, die er zählt.
  delete from public.health_deletions where at < v_before;
  delete from public.health_erased where deleted_at < v_before;

  delete from public.health_shares s
  where not exists (
    select 1 from public.coach_athlete_links l
    join public.athletes a on a.id = l.athlete_id
    where l.coach_id = s.coach_id and a.user_id = s.owner_id
      and l.status = 'active' and l.revoked_at is null
  );
  get diagnostics v_shares = row_count;

  -- Nutzungsereignisse: 90 Tage, wie in der Datenschutzerklärung zugesagt.
  delete from public.analytics_events where created_at < now() - interval '90 days';
  get diagnostics v_analytics = row_count;

  delete from public.coach_athlete_links
  where status = 'revoked' and revoked_at is not null and revoked_at < now() - interval '90 days';
  get diagnostics v_links = row_count;

  perform public.purge_kept();
  v_orphans := public.purge_orphaned_athletes();

  return jsonb_build_object(
    'security_events', v_events, 'athlete_invitations', v_invites,
    'coach_athlete_links', v_links, 'orphaned_athletes', v_orphans,
    'series_tombstones', v_tombstones, 'document_tombstones', v_documents,
    'health_tombstones', v_health, 'health_shares', v_shares,
    'analytics_events', v_analytics
  );
end;
$function$;
revoke execute on function public.purge_expired() from public, anon, authenticated;

-- NACHWEIS zum Widerruf der gesundheitsnahen Angaben (`sensitive_consents`), für das Konto selbst: Was steht im EIGENEN Bestand noch?
-- Der Server leert lebende Dokumente nicht selbst: Das nächste Gerät läse das als Löschung durch den Menschen. Es räumt die App und
-- vermerkt es (`cleared_withdrawal`); hier steht, ob es stimmt. Gezählt werden Personen und Zeilen, kein Inhalt.
create or replace function public.my_sensitive_state()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'withdrawn_at', c.withdrawn_at,
    'cleared', c.withdrawn_at is not null and c.cleared_withdrawal is not distinct from c.withdrawn_at,
    'documents', (select count(*) from public.athlete_documents d where d.owner_id = auth.uid() and d.deleted_at is null
                     and public.without_new_sensitive(d.document, '{}'::jsonb) <> d.document),
    'series', (select count(*) from public.athlete_series s where s.owner_id = auth.uid() and s.deleted_at is null and s.kind in ('diary', 'decision')
                     and jsonb_strip_nulls(public.entry_without_new(s.kind, s.payload, '{}'::jsonb)) <> jsonb_strip_nulls(s.payload)),
    'held', (select count(*) from public.athlete_series_held h where h.owner_id = auth.uid()
                     and jsonb_strip_nulls(public.entry_without_new(h.kind, h.payload, '{}'::jsonb)) <> jsonb_strip_nulls(h.payload)),
    'kept', (select count(*) from public.athlete_kept a where a.owner_id = auth.uid() and public.kept_without_sensitive(a.kind, a.lost) <> jsonb_strip_nulls(a.lost))
          + (select count(*) from public.athlete_series s where s.owner_id = auth.uid() and s.for_owner and s.kind in ('diary', 'decision')
                and public.kept_without_sensitive(s.kind, s.payload) <> jsonb_strip_nulls(s.payload - '{felder,alt}'::text[])))
    from (select auth.uid() as id) me left join public.sensitive_consents c on c.user_id = me.id;
$$;
revoke execute on function public.my_sensitive_state() from public, anon;
grant execute on function public.my_sensitive_state() to authenticated;

-- RÜCKBAU, vor …140000. Danach `purge_expired` aus 20261011100000 erneut ausführen. Geleerte Vermerke bleiben leer.
--   drop trigger zz_empty_tombstone on public.athlete_series;  drop function public.empty_series_tombstone();
--   drop trigger zz_kept_withdrawn on public.athlete_series;  drop trigger zz_kept_withdrawn on public.athlete_kept;  drop trigger z_clean_kept on public.sensitive_consents;
--   drop function public.kept_after_withdrawal(), public.withdrawal_cleans_kept(), public.kept_without_sensitive(text, jsonb), public.has_withdrawn(uuid);
--   drop function public.my_sensitive_state(), public.tombstone_days();
