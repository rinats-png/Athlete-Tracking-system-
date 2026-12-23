-- ENTWURF, NICHT EINSPIELEN. Liegt absichtlich nicht unter supabase/migrations.
-- Eigentum eines Teams übertragen: der Inhaber bietet an, ein Mitglied nimmt an.
--
-- OFFEN, vor einer Freigabe zu entscheiden (docs/entwuerfe/team-uebertragung.md):
-- eigener Athlet des alten Inhabers, Abgleich der Geräte, Pläne und Verknüpfungen,
-- Einwilligung der Athleten. Gesundheitsdaten und -freigaben wandern NIE mit.

create table if not exists public.team_transfer_offers (
  team_id    uuid primary key references public.teams (id) on delete cascade,
  new_owner  uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '7 days')
);
alter table public.team_transfer_offers enable row level security;
revoke all on table public.team_transfer_offers from anon, authenticated;
grant select on table public.team_transfer_offers to authenticated;
drop policy if exists team_transfer_offers_select on public.team_transfer_offers;
create policy team_transfer_offers_select on public.team_transfer_offers
  for select to authenticated
  using (new_owner = (select auth.uid())
    or exists (select 1 from public.teams t where t.id = team_id and t.owner_id = (select auth.uid())));

create or replace function public.offer_team_transfer(p_user_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_team uuid;
begin
  select id into v_team from public.teams where owner_id = auth.uid() for update;
  if v_team is null then raise exception 'not_team_owner' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.team_members where team_id = v_team and user_id = p_user_id and role = 'coach') then
    raise exception 'not_a_member' using errcode = 'P0001';
  end if;
  insert into public.team_transfer_offers (team_id, new_owner) values (v_team, p_user_id)
  on conflict (team_id) do update set new_owner = excluded.new_owner, expires_at = excluded.expires_at;
end;
$$;

create or replace function public.withdraw_team_transfer()
returns void language sql security definer set search_path = public, pg_temp as $$
  delete from public.team_transfer_offers o using public.teams t
  where t.id = o.team_id and (t.owner_id = auth.uid() or o.new_owner = auth.uid());
$$;

-- Alles in einer Transaktion: entweder wechselt alles oder nichts.
create or replace function public.accept_team_transfer()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_new uuid := auth.uid(); v_team uuid; v_old uuid;
begin
  select o.team_id, t.owner_id into v_team, v_old
  from public.team_transfer_offers o join public.teams t on t.id = o.team_id
  where o.new_owner = v_new and o.expires_at > now()
  for update of o, t;
  if v_team is null then raise exception 'no_offer' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.team_members where team_id = v_team and user_id = v_new) then
    raise exception 'not_a_member' using errcode = 'P0001';
  end if;
  -- Der neue Inhaber braucht selbst eine Stufe mit Team, sonst verlören alle den Zugriff.
  if public.coach_seats(public.coach_product_of(v_new)) < 2 then
    raise exception 'plan_without_team' using errcode = 'P0001';
  end if;
  -- Beide Bestände sperren, in fester Reihenfolge.
  insert into public.sync_revisions (owner_id) values (v_old), (v_new) on conflict (owner_id) do nothing;
  perform 1 from public.sync_revisions where owner_id in (v_old, v_new) order by owner_id for update;
  -- Nichts überschreiben: gleiche Kennungen auf beiden Seiten brechen ab.
  if exists (select 1 from public.athlete_documents a join public.athlete_documents b using (athlete_id)
             where a.owner_id = v_old and b.owner_id = v_new)
     or exists (select 1 from public.athlete_series a join public.athlete_series b using (athlete_id)
             where a.owner_id = v_old and b.owner_id = v_new) then
    raise exception 'athlete_id_conflict' using errcode = 'P0001';
  end if;

  update public.athlete_documents set owner_id = v_new where owner_id = v_old;
  update public.athlete_series set owner_id = v_new where owner_id = v_old;
  update public.teams set owner_id = v_new where id = v_team;
  update public.team_members set role = case when user_id = v_new then 'owner' else 'coach' end
   where team_id = v_team and user_id in (v_old, v_new);
  delete from public.team_transfer_offers where team_id = v_team;
  perform public.log_security_event('team_transferred', v_new, null, jsonb_build_object('team_id', v_team));
end;
$$;

revoke execute on function public.offer_team_transfer(uuid), public.withdraw_team_transfer(), public.accept_team_transfer() from public, anon;
grant execute on function public.offer_team_transfer(uuid), public.withdraw_team_transfer(), public.accept_team_transfer() to authenticated;
