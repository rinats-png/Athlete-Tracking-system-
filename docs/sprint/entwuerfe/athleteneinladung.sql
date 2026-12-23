-- ENTWURF, nicht eingespielt. Bewusst NICHT unter supabase/migrations.
-- Athleteneinladung, Serverteil (Betreiberentscheid 22.12.2026, Abschnitt 4;
-- docs/sprint/VORSCHLAG-ATHLETENEINLADUNG.md, Kriterien A16).
--
-- Einmal-Link, 14 Tage, nicht unter 16, nichts standardmässig geteilt,
-- jederzeit trennbar. KYDON verschickt nichts.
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

-- Die Zusage. Es entsteht nur die Verknüpfung, ohne Schreibrecht.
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
  v_first_coach boolean;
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

  -- Beide Angaben müssen 16 erfüllen: die eigene und die im Bestand des Trainers.
  if not public.coach_invite_old_enough(p_birth_date)
     or not public.coach_invite_old_enough(public.coach_invite_known_birth(v_invite.coach_id, v_invite.local_athlete_id)) then
    return jsonb_build_object('ok', false, 'reason', 'age');
  end if;

  select id into v_athlete from public.athletes where user_id = v_uid;
  if v_athlete is null then return jsonb_build_object('ok', false, 'reason', 'no_athlete'); end if;

  select * into v_link from public.coach_athlete_links where coach_id = v_invite.coach_id and athlete_id = v_athlete for update;
  if v_link.status = 'active' then return jsonb_build_object('ok', false, 'reason', 'already_linked'); end if;

  v_first_coach := not exists (select 1 from public.coach_athlete_links where athlete_id = v_athlete and status = 'active');

  if v_link.id is null then
    insert into public.coach_athlete_links (coach_id, athlete_id, status, can_edit, invited_at, accepted_at)
    values (v_invite.coach_id, v_athlete, 'active', false, v_invite.created_at, now())
    returning id into v_link_id;
  else
    update public.coach_athlete_links
    set status = 'active', can_edit = false, invited_at = v_invite.created_at, accepted_at = now(), revoked_at = null
    where id = v_link.id;
    v_link_id := v_link.id;
  end if;

  update public.coach_invites set accepted_at = now(), accepted_by = v_uid where id = v_invite.id;

  -- Nichts standardmässig teilen: auch die Hinweise «neue Messung / neuer Eintrag»
  -- an den Trainer bleiben aus, bis die Person sie selbst einschaltet.
  if v_first_coach then
    insert into public.push_prefs (user_id, notify_coach) values (v_uid, false)
    on conflict (user_id) do update set notify_coach = false;
  end if;

  perform public.log_security_event('athlete_invite_accepted', v_invite.coach_id, v_athlete, '{}'::jsonb);
  return jsonb_build_object('ok', true, 'link_id', v_link_id);
end;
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
  public.coach_invite_preview(text), public.coach_invite_accept(text, date), public.coach_link_revoke(uuid)
from public, anon;
grant execute on function
  public.coach_invite_create(text), public.coach_invites_list(), public.coach_invite_revoke(uuid),
  public.coach_invite_preview(text), public.coach_invite_accept(text, date), public.coach_link_revoke(uuid)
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
