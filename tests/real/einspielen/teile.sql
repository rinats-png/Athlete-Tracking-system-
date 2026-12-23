do $$
declare o uuid; v bigint;
begin
  for o in select id from auth.users loop
    set local session_replication_role = replica;
    perform 1 from public.athlete_series r where r.owner_id = o and r.revision = 0 for update;
    insert into public.sync_revisions (owner_id) values (o) on conflict do nothing;
    select revision into v from public.sync_revisions where owner_id = o for update;
    with n as (select athlete_id, row_number() over (order by updated_at, athlete_id) + v as n from public.athlete_documents where owner_id = o and revision = 0)
    update public.athlete_documents d set revision = n.n from n where d.owner_id = o and d.athlete_id = n.athlete_id;
    select greatest(v, coalesce(max(revision), 0)) into v from public.athlete_documents where owner_id = o;
    with n as (select athlete_id, kind, entry_id, row_number() over (order by updated_at, athlete_id, kind, entry_id) + v as n from public.athlete_series where owner_id = o and revision = 0)
    update public.athlete_series r set revision = n.n from n where r.owner_id = o and r.athlete_id = n.athlete_id and r.kind = n.kind and r.entry_id = n.entry_id;
    update public.sync_revisions s set revision = greatest(v, (select coalesce(max(revision), 0) from public.athlete_series where owner_id = o)) where owner_id = o;
    commit;
  end loop;
end $$;
