-- ENTWURF, nicht eingespielt. Bewusst NICHT unter supabase/migrations.
-- Athleteneinladung, Serverteil (Betreiberentscheid 22.12.2026, Abschnitt 4;
-- docs/sprint/VORSCHLAG-ATHLETENEINLADUNG.md, Kriterien A16).
--
-- Einmal-Link, 14 Tage, nicht unter 16, nichts standardmässig geteilt,
-- jederzeit trennbar. KYDON verschickt nichts.
--
-- Eine eingeladene Verknüpfung ist «eng» (`limited`): der Trainer sieht nur
-- den Namen. Alles Weitere gibt der Athlet einzeln frei. Vorhandene
-- Verknüpfungen (`limited = false`) bleiben, wie sie sind.
--
-- Neue Tabellen statt `athlete_invitations`: die alte verlangt eine
-- E-Mail-Adresse und eine Zeile in `athletes`; die Personen des Trainers
-- liegen aber im Bestand (`athlete_documents`).

-- --- Tabellen: kein direkter Zugriff, nur über die Funktionen --------------

create table public.coach_invites (
  id               uuid primary key default gen_random_uuid(),
  coach_id         uuid not null references auth.users (id) on delete cascade,
  -- Kennung der Person im Bestand des Trainers (athlete_documents.athlete_id).
  local_athlete_id text not null check (char_length(local_athlete_id) between 1 and 200),
  -- Nur der Prüfwert. Das Geheimnis steht nirgends.
  token_hash       text not null unique,
  expires_at       timestamptz not null default (now() + interval '14 days'),
  accepted_at      timestamptz,
  accepted_by      uuid references auth.users (id) on delete cascade,
  revoked_at       timestamptz,
  created_at       timestamptz not null default now()
);
-- Je Person höchstens eine offene Einladung.
create unique index coach_invites_one_open on public.coach_invites (coach_id, local_athlete_id)
  where accepted_at is null and revoked_at is null;
create index coach_invites_accepted_by_idx on public.coach_invites (accepted_by);

-- Bremse gegen viele Versuche. Gezählt wird je Konto.
create table public.coach_invite_attempts (
  id      bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind    text not null check (kind in ('create', 'miss')),
  at      timestamptz not null default now()
);
create index coach_invite_attempts_idx on public.coach_invite_attempts (user_id, kind, at);

alter table public.coach_invites enable row level security;
alter table public.coach_invite_attempts enable row level security;
revoke all on public.coach_invites, public.coach_invite_attempts from anon, authenticated;

-- Der alte Weg darf die neuen Regeln nicht umgehen (Vorbehalt in A16):
-- kein direktes Schreiben mehr in `athlete_invitations`.
drop policy if exists "invitations_insert_own" on public.athlete_invitations;
drop policy if exists "invitations_update_own" on public.athlete_invitations;
revoke insert, update on public.athlete_invitations from anon, authenticated;

-- --- Die enge Verknüpfung ------------------------------------------------------

alter table public.coach_athlete_links
  add column limited          boolean not null default false,
  add column share_birth_date boolean not null default false,
  add column share_contact    boolean not null default false,
  add column share_notes      boolean not null default false,
  add column share_avatar     boolean not null default false,
  add column share_records    boolean not null default false,
  add column share_checkins   boolean not null default false,
  add column notify           boolean not null default false;

-- Diese Spalten ändert niemand direkt, nur die Funktionen (sie laufen als
-- Eigentümer). Mit der Trennung enden alle Freigaben.
create or replace function public.coach_links_guard_share()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' and (new.limited or new.share_birth_date or new.share_contact or new.share_notes
        or new.share_avatar or new.share_records or new.share_checkins or new.notify) then
      raise exception 'Freigaben nur über Funktionen' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and row(new.limited, new.share_birth_date, new.share_contact, new.share_notes,
        new.share_avatar, new.share_records, new.share_checkins, new.notify)
      is distinct from row(old.limited, old.share_birth_date, old.share_contact, old.share_notes,
        old.share_avatar, old.share_records, old.share_checkins, old.notify) then
      raise exception 'Freigaben nur über Funktionen' using errcode = '42501';
    end if;
  end if;
  if new.status is distinct from 'active' then
    new.share_birth_date := false; new.share_contact := false; new.share_notes := false;
    new.share_avatar := false; new.share_records := false; new.share_checkins := false; new.notify := false;
  end if;
  return new;
end;
$$;
revoke execute on function public.coach_links_guard_share() from public, anon, authenticated;
create trigger coach_links_guard_share
  before insert or update on public.coach_athlete_links
  for each row execute function public.coach_links_guard_share();

-- Voller Zugriff nur noch über Verknüpfungen, die nicht eng sind.
create or replace function public.can_view_athlete(p_athlete_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (select 1 from public.athletes a where a.id = p_athlete_id and a.user_id = auth.uid())
      or exists (select 1 from public.coach_athlete_links l
                 where l.athlete_id = p_athlete_id and l.coach_id = auth.uid() and l.status = 'active' and not l.limited);
$$;

create or replace function public.can_edit_athlete(p_athlete_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (select 1 from public.athletes a where a.id = p_athlete_id and a.user_id = auth.uid())
      or exists (select 1 from public.coach_athlete_links l
                 where l.athlete_id = p_athlete_id and l.coach_id = auth.uid() and l.status = 'active' and l.can_edit and not l.limited);
$$;

-- Die alten Tabellen (Biometrie, Messungen, Berichte): voll oder einzeln freigegeben.
create or replace function public.can_view_records(p_athlete_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp
as $$
  select public.can_view_athlete(p_athlete_id)
      or exists (select 1 from public.coach_athlete_links l
                 where l.athlete_id = p_athlete_id and l.coach_id = auth.uid() and l.status = 'active' and l.share_records);
$$;
revoke execute on function public.can_view_records(uuid) from public, anon;
grant execute on function public.can_view_records(uuid) to authenticated;

create or replace function public.can_view_result(p_result_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp
as $$ select public.can_view_records((select athlete_id from public.test_results where id = p_result_id)); $$;

alter policy "biometrics_select" on public.biometric_entries using (public.can_view_records(athlete_id));
alter policy "assessments_select" on public.assessments using (public.can_view_records(athlete_id));
alter policy "results_select" on public.test_results using (public.can_view_records(athlete_id));
alter policy "reports_select" on public.reports using (public.can_view_records(athlete_id) or coach_id = (select auth.uid()));
alter policy "reports_read_permitted" on storage.objects
  using (bucket_id = 'reports' and public.can_view_records(public.safe_uuid(split_part(name, '/', 1))));

-- Ausdrückliche Gesundheitsfreigaben müssen auch den eingeladenen Trainer
-- erreichen. Die bisherige Regel liest dafür `athletes`, was er nicht mehr darf.
create or replace function public.coach_has_active_link(p_owner uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (select 1 from public.coach_athlete_links l join public.athletes a on a.id = l.athlete_id
                 where l.coach_id = auth.uid() and a.user_id = p_owner and l.status = 'active' and l.revoked_at is null);
$$;
revoke execute on function public.coach_has_active_link(uuid) from public, anon;
grant execute on function public.coach_has_active_link(uuid) to authenticated;

alter policy health_shares_select_coach on public.health_shares
  using ((select auth.uid()) = coach_id and public.coach_has_active_link(owner_id));

create or replace function public.can_view_user_avatar(p_user_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp
as $$
  select p_user_id is not null and (
    p_user_id = auth.uid()
    or p_user_id in (select public.my_coach_ids())
    or exists (select 1 from public.athletes a where a.user_id = p_user_id and public.can_view_athlete(a.id))
    or exists (select 1 from public.athletes a join public.coach_athlete_links l on l.athlete_id = a.id
               where a.user_id = p_user_id and l.coach_id = auth.uid() and l.status = 'active' and l.share_avatar)
  );
$$;

create or replace function public.coach_shared_checkins(p_since date)
returns table (athlete_id uuid, display_name text, day date, energy smallint, soreness smallint, stress smallint)
language sql stable security definer set search_path = public, pg_temp
as $$
  select a.id,
         nullif(trim(coalesce(a.first_name, '') || ' ' || coalesce(a.last_name, '')), ''),
         c.day, c.energy, c.soreness, c.stress
  from public.coach_athlete_links l
  join public.athletes a on a.id = l.athlete_id
  join public.shared_checkins c on c.owner_id = a.user_id
  where l.coach_id = (select auth.uid())
    and l.status = 'active'
    and (not l.limited or l.share_checkins)
    and a.user_id is not null
    and a.archived_at is null
    and c.day >= greatest(p_since, (current_date - 60))
  order by a.id, c.day;
$$;

-- Ob ein eingeladener Athlet Mitteilungen empfängt, ist mehr als der Name.
create or replace function public.push_my_athletes()
returns table (athlete_id uuid, display_name text, has_push boolean)
language sql stable security definer set search_path = public, pg_temp
as $$
  select a.id,
         nullif(trim(coalesce(a.first_name, '') || ' ' || coalesce(a.last_name, '')), ''),
         not l.limited and exists (select 1 from public.push_subscriptions s where s.user_id = a.user_id)
  from public.coach_athlete_links l
  join public.athletes a on a.id = l.athlete_id
  where l.coach_id = (select auth.uid())
    and l.status = 'active'
    and a.user_id is not null
    and a.archived_at is null
  order by 2 nulls last;
$$;

-- Hinweise an den Trainer: je Verknüpfung, bei engen voreingestellt aus.
create or replace function public.push_activity_document()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  n_new integer;
  n_old integer;
begin
  n_new := case when jsonb_typeof(new.document -> 'results') = 'array' then jsonb_array_length(new.document -> 'results') else 0 end;
  n_old := case when jsonb_typeof(old.document -> 'results') = 'array' then jsonb_array_length(old.document -> 'results') else 0 end;
  if n_new > n_old and n_new - n_old <= 20 then
    insert into public.push_events (kind, athlete_user, coach_id)
    select 'result', new.owner_id, l.coach_id
    from public.athletes a
    join public.coach_athlete_links l on l.athlete_id = a.id
    where a.user_id = new.owner_id
      and a.archived_at is null
      and l.status = 'active'
      and (not l.limited or l.notify)
      and l.coach_id <> new.owner_id
      and coalesce((select p.notify_coach from public.push_prefs p where p.user_id = new.owner_id), true);
  end if;
  return null;
end;
$$;

create or replace function public.push_activity_series()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if new.kind in ('diary', 'workout') and new.deleted_at is null and new.day >= current_date - 2 then
    insert into public.push_events (kind, athlete_user, coach_id)
    select 'entry', new.owner_id, l.coach_id
    from public.athletes a
    join public.coach_athlete_links l on l.athlete_id = a.id
    where a.user_id = new.owner_id
      and a.archived_at is null
      and l.status = 'active'
      and (not l.limited or l.notify)
      and l.coach_id <> new.owner_id
      and coalesce((select p.notify_coach from public.push_prefs p where p.user_id = new.owner_id), true);
  end if;
  return null;
end;
$$;

-- --- Hilfen (nur intern) ---------------------------------------------------

-- Volle Jahre nach der Uhr des Servers. Unbekannt oder unmöglich: nicht erfüllt.
create or replace function public.coach_invite_old_enough(p_birth date)
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select p_birth is not null
    and p_birth >= date '1900-01-01'
    and extract(year from age((now() at time zone 'utc')::date, p_birth)) >= 16;
$$;

-- Geburtsdatum der Person im Bestand des Trainers; kaputte Angaben gelten als unbekannt.
create or replace function public.coach_invite_known_birth(p_coach uuid, p_athlete text)
returns date
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v text;
begin
  select d.document -> 'profile' ->> 'birthDate' into v
  from public.athlete_documents d
  where d.owner_id = p_coach and d.athlete_id = p_athlete and d.deleted_at is null;
  if v is null or v !~ '^\d{4}-\d{2}-\d{2}$' then return null; end if;
  return v::date;
exception when others then
  return null;
end;
$$;

create or replace function public.coach_invite_hash(p_token text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$ select encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') $$;

revoke execute on function public.coach_invite_old_enough(date) from public, anon, authenticated;
revoke execute on function public.coach_invite_known_birth(uuid, text) from public, anon, authenticated;
revoke execute on function public.coach_invite_hash(text) from public, anon, authenticated;

-- --- Trainer -----------------------------------------------------------------

-- Absagen kommen als {ok:false, reason}, nicht als Ausnahme: eine Ausnahme
-- würde auch den gezählten Versuch zurückrollen.
create or replace function public.coach_invite_create(p_athlete_local_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_token text;
  v_expires timestamptz;
begin
  if v_uid is null then raise exception 'nicht angemeldet' using errcode = '28000'; end if;
  if not public.is_coach() then return jsonb_build_object('ok', false, 'reason', 'not_coach'); end if;
  if not exists (select 1 from public.athlete_documents d
                 where d.owner_id = v_uid and d.athlete_id = p_athlete_local_id and d.deleted_at is null) then
    return jsonb_build_object('ok', false, 'reason', 'unknown_athlete');
  end if;
  if not public.coach_invite_old_enough(public.coach_invite_known_birth(v_uid, p_athlete_local_id)) then
    return jsonb_build_object('ok', false, 'reason', 'age');
  end if;
  if (select count(*) from public.coach_invite_attempts
      where user_id = v_uid and kind = 'create' and at > now() - interval '24 hours') >= 30 then
    return jsonb_build_object('ok', false, 'reason', 'rate_limited');
  end if;
  insert into public.coach_invite_attempts (user_id, kind) values (v_uid, 'create');

  -- Ein neuer Link macht den früheren für dieselbe Person ungültig.
  update public.coach_invites set revoked_at = now()
  where coach_id = v_uid and local_athlete_id = p_athlete_local_id and accepted_at is null and revoked_at is null;

  -- Zwei zufällige UUIDs ohne Striche (wie bei der Teameinladung).
  v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.coach_invites (coach_id, local_athlete_id, token_hash)
  values (v_uid, p_athlete_local_id, public.coach_invite_hash(v_token))
  returning expires_at into v_expires;

  perform public.log_security_event('athlete_invite_created', v_uid, null, '{}'::jsonb);
  return jsonb_build_object('ok', true, 'token', v_token, 'expires_at', v_expires);
end;
$$;

-- `athlete_id` (nur solange die Verknüpfung steht) braucht die Planzuweisung.
create or replace function public.coach_invites_list()
returns table (id uuid, local_athlete_id text, created_at timestamptz, expires_at timestamptz, accepted_at timestamptz, athlete_id uuid)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select i.id, i.local_athlete_id, i.created_at, i.expires_at, i.accepted_at, l.athlete_id
  from public.coach_invites i
  left join public.athletes a on a.user_id = i.accepted_by
  left join public.coach_athlete_links l on l.coach_id = i.coach_id and l.athlete_id = a.id and l.status = 'active'
  where i.coach_id = (select auth.uid()) and i.revoked_at is null
  order by i.created_at desc;
$$;

create or replace function public.coach_invite_revoke(p_invite_id uuid)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update public.coach_invites set revoked_at = now()
  where id = p_invite_id and coach_id = (select auth.uid()) and accepted_at is null and revoked_at is null;
$$;

-- --- Athlet ------------------------------------------------------------------

-- Vor der Zusage: wer lädt ein. Ungültig, abgelaufen und verbraucht klingen
-- gleich. Was geteilt wird, ist fest (nur die Verknüpfung) und steht in der Oberfläche.
create or replace function public.coach_invite_preview(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_invite public.coach_invites%rowtype;
begin
  if v_uid is null then raise exception 'nicht angemeldet' using errcode = '28000'; end if;
  if (select count(*) from public.coach_invite_attempts
      where user_id = v_uid and kind = 'miss' and at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('ok', false, 'reason', 'rate_limited');
  end if;
  select * into v_invite from public.coach_invites
  where token_hash = public.coach_invite_hash(p_token)
    and accepted_at is null and revoked_at is null and expires_at > now();
  if v_invite.id is null then
    insert into public.coach_invite_attempts (user_id, kind) values (v_uid, 'miss');
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  return jsonb_build_object('ok', true,
    'coach_name', (select p.display_name from public.profiles p where p.id = v_invite.coach_id),
    'expires_at', v_invite.expires_at);
end;
$$;

-- Die Zusage. Es entsteht nur die enge Verknüpfung, ohne Schreibrecht.
create or replace function public.coach_invite_accept(p_token text, p_birth_date date)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_invite public.coach_invites%rowtype;
  v_athlete uuid;
  v_link public.coach_athlete_links%rowtype;
  v_link_id uuid;
begin
  if v_uid is null then raise exception 'nicht angemeldet' using errcode = '28000'; end if;
  if (select count(*) from public.coach_invite_attempts
      where user_id = v_uid and kind = 'miss' and at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('ok', false, 'reason', 'rate_limited');
  end if;

  -- `for update`: bei zwei gleichzeitigen Zusagen wartet die zweite und findet nichts mehr.
  select * into v_invite from public.coach_invites
  where token_hash = public.coach_invite_hash(p_token)
    and accepted_at is null and revoked_at is null and expires_at > now()
  for update;
  if v_invite.id is null then
    insert into public.coach_invite_attempts (user_id, kind) values (v_uid, 'miss');
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  if v_invite.coach_id = v_uid then return jsonb_build_object('ok', false, 'reason', 'own'); end if;

  -- Ohne abgeglichenen Bestand des Trainers lässt sich sein Geburtsdatum nicht
  -- prüfen: keine Annahme. Der Link bleibt gültig.
  if not exists (select 1 from public.athlete_documents d
                 where d.owner_id = v_invite.coach_id and d.athlete_id = v_invite.local_athlete_id and d.deleted_at is null) then
    return jsonb_build_object('ok', false, 'reason', 'not_synced');
  end if;

  -- Beide Angaben müssen 16 erfüllen: die eigene und die im Bestand des Trainers.
  if not public.coach_invite_old_enough(p_birth_date)
     or not public.coach_invite_old_enough(public.coach_invite_known_birth(v_invite.coach_id, v_invite.local_athlete_id)) then
    return jsonb_build_object('ok', false, 'reason', 'age');
  end if;

  select id into v_athlete from public.athletes where user_id = v_uid;
  if v_athlete is null then return jsonb_build_object('ok', false, 'reason', 'no_athlete'); end if;

  select * into v_link from public.coach_athlete_links where coach_id = v_invite.coach_id and athlete_id = v_athlete for update;
  if v_link.status = 'active' then return jsonb_build_object('ok', false, 'reason', 'already_linked'); end if;

  if v_link.id is null then
    insert into public.coach_athlete_links (coach_id, athlete_id, status, can_edit, limited, invited_at, accepted_at)
    values (v_invite.coach_id, v_athlete, 'active', false, true, v_invite.created_at, now())
    returning id into v_link_id;
  else
    update public.coach_athlete_links
    set status = 'active', can_edit = false, limited = true, invited_at = v_invite.created_at, accepted_at = now(), revoked_at = null,
        share_birth_date = false, share_contact = false, share_notes = false, share_avatar = false,
        share_records = false, share_checkins = false, notify = false
    where id = v_link.id;
    v_link_id := v_link.id;
  end if;

  -- Frühere Gesundheitsfreigaben an diesen Trainer leben nicht wieder auf.
  delete from public.health_shares where owner_id = v_uid and coach_id = v_invite.coach_id;

  update public.coach_invites set accepted_at = now(), accepted_by = v_uid where id = v_invite.id;

  perform public.log_security_event('athlete_invite_accepted', v_invite.coach_id, v_athlete, '{}'::jsonb);
  return jsonb_build_object('ok', true, 'link_id', v_link_id);
end;
$$;

-- --- Freigaben: nur der Athlet, einzeln, jederzeit zurück ---------------------

create or replace function public.coach_link_set_share(p_link_id uuid, p_what text, p_on boolean)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
begin
  if v_uid is null then raise exception 'nicht angemeldet' using errcode = '28000'; end if;
  if p_on is null or p_what is null
     or p_what not in ('birth_date', 'contact', 'notes', 'avatar', 'records', 'checkins', 'notify') then
    return false;
  end if;
  update public.coach_athlete_links l set
    share_birth_date = case when p_what = 'birth_date' then p_on else l.share_birth_date end,
    share_contact    = case when p_what = 'contact'    then p_on else l.share_contact end,
    share_notes      = case when p_what = 'notes'      then p_on else l.share_notes end,
    share_avatar     = case when p_what = 'avatar'     then p_on else l.share_avatar end,
    share_records    = case when p_what = 'records'    then p_on else l.share_records end,
    share_checkins   = case when p_what = 'checkins'   then p_on else l.share_checkins end,
    notify           = case when p_what = 'notify'     then p_on else l.notify end
  from public.athletes a
  where l.id = p_link_id and l.status = 'active' and l.limited and a.id = l.athlete_id and a.user_id = v_uid
  returning l.id into v_id;
  return v_id is not null;
end;
$$;

-- Was der Trainer von eingeladenen Athleten sieht: der Name, sonst nur Freigegebenes.
create or replace function public.coach_linked_athletes()
returns table (link_id uuid, athlete_id uuid, display_name text, birth_date date, contact_email text, notes text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select l.id, a.id,
         coalesce(nullif(trim(coalesce(a.first_name, '') || ' ' || coalesce(a.last_name, '')), ''), nullif(p.display_name, '')),
         case when l.share_birth_date then a.birth_date end,
         case when l.share_contact then a.contact_email end,
         case when l.share_notes then a.notes end
  from public.coach_athlete_links l
  join public.athletes a on a.id = l.athlete_id
  left join public.profiles p on p.id = a.user_id
  where l.coach_id = (select auth.uid()) and l.status = 'active' and l.limited and a.archived_at is null
  order by 3 nulls last;
$$;

-- --- Beide Seiten: trennen ----------------------------------------------------

create or replace function public.coach_link_revoke(p_link_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_link public.coach_athlete_links%rowtype;
begin
  if v_uid is null then raise exception 'nicht angemeldet' using errcode = '28000'; end if;
  select l.* into v_link from public.coach_athlete_links l
  where l.id = p_link_id
    and (l.coach_id = v_uid or exists (select 1 from public.athletes a where a.id = l.athlete_id and a.user_id = v_uid));
  if v_link.id is null then return false; end if;
  update public.coach_athlete_links set status = 'revoked', revoked_at = now(), can_edit = false where id = v_link.id;
  return true;
end;
$$;

-- --- Rechte -------------------------------------------------------------------

revoke execute on function
  public.coach_invite_create(text), public.coach_invites_list(), public.coach_invite_revoke(uuid),
  public.coach_invite_preview(text), public.coach_invite_accept(text, date), public.coach_link_revoke(uuid),
  public.coach_link_set_share(uuid, text, boolean), public.coach_linked_athletes()
from public, anon;
grant execute on function
  public.coach_invite_create(text), public.coach_invites_list(), public.coach_invite_revoke(uuid),
  public.coach_invite_preview(text), public.coach_invite_accept(text, date), public.coach_link_revoke(uuid),
  public.coach_link_set_share(uuid, text, boolean), public.coach_linked_athletes()
to authenticated;

-- --- Aufbewahrung ---------------------------------------------------------------

create or replace function public.coach_invites_purge()
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  delete from public.coach_invites where accepted_at is null and coalesce(revoked_at, expires_at) < now() - interval '30 days';
  delete from public.coach_invite_attempts where at < now() - interval '2 days';
$$;
revoke execute on function public.coach_invites_purge() from public, anon, authenticated;
select cron.schedule('coach-invites-purge-daily', '41 3 * * *', $$select public.coach_invites_purge()$$);
