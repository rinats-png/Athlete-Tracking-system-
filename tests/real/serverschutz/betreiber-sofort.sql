-- NUR FÜR DEN LOKALEN STAPEL, nie einspielen. Die übernommenen Fremdprüfungen kennen `accept_person` von früher (Annehmen zieht sofort um).
-- Damit sie unverändert weiterlaufen, stellt diese Datei den Namen nach: Antrag und Genehmigung des Betreibers in einem.
create or replace function public.accept_person(p_code text, p_athlete_id text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v jsonb := public.request_person_move(p_code, p_athlete_id);
begin
  if v ->> 'status' <> 'requested' then return v; end if;
  return public.decide_person_move((v ->> 'move')::uuid, true, 'pruefstand', 'pruefstand', '{"identity_from": true, "identity_to": true, "entitled": true}');
end $$;
revoke execute on function public.accept_person(text, text) from public, anon;
grant execute on function public.accept_person(text, text) to authenticated;
