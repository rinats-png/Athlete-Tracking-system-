-- =============================================================================
-- Neue Konten bekommen wieder ihre Zeilen in `profiles` und `athletes` (22.12.2026)
--
-- DAS PROBLEM (gefunden am lokalen Supabase): `20260906_baseline_core.sql` hat
-- `handle_new_user` durch eine Fassung ersetzt, die nur noch `accounts` füllt.
-- `profiles` und `athletes` (20260829120100_identity.sql) blieben für jedes
-- danach angelegte Konto leer. An ihnen hängen Trainer-Verknüpfung
-- (`coach_athlete_links`), Planzuweisung, geteilte Check-ins und
-- Gesundheitsfreigabe: ohne Zeile sind sie für das Konto nicht erreichbar.
--
-- WAS DIESE MIGRATION TUT: die Registrierung legt alle drei Zeilen an, und
-- bestehende Konten bekommen, was ihnen fehlt. Vorhandene Zeilen bleiben, wie
-- sie sind. Zugriffsregeln ändern sich nicht. Eine Verknüpfung entsteht dadurch
-- NICHT: sie bleibt eine Anfrage, die der Athlet annimmt.
--
-- Der Name kommt aus der Registrierung. Aus der E-Mail wird nichts abgeleitet:
-- eine Verknüpfung zeigte sie sonst dem Trainer.
--
-- Mehrfach ausführbar.
-- =============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name  text := left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 120);
  v_coach boolean := coalesce(new.raw_user_meta_data ->> 'role', '') = 'coach';
begin
  insert into public.accounts (id, display_name, role, plan_id)
  values (new.id, v_name, case when v_coach then 'coach' else 'athlete' end, nullif(new.raw_user_meta_data ->> 'plan_id', ''))
  on conflict (id) do nothing;

  insert into public.profiles (id, display_name, is_coach)
  values (new.id, v_name, v_coach)
  on conflict (id) do nothing;

  insert into public.athletes (user_id, created_by, first_name)
  values (new.id, new.id, v_name)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- --- Bestehende Konten nachtragen ----------------------------------------------

insert into public.profiles (id, display_name, is_coach)
select u.id, coalesce(a.display_name, ''), coalesce(a.role = 'coach', false)
from auth.users u
left join public.accounts a on a.id = u.id
on conflict (id) do nothing;

insert into public.athletes (user_id, created_by, first_name)
select u.id, u.id, coalesce(a.display_name, '')
from auth.users u
left join public.accounts a on a.id = u.id
on conflict (user_id) do nothing;
