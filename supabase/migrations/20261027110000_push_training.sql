-- =============================================================================
-- Erinnerung am Trainingstag per Push (Schema 47 im Client,
-- docs/kalender-erinnerung.md, docs/push.md)
--
-- WAS DAS IST: Der Athlet schaltet am Plan eine Erinnerung ein (Vorlauf vor
-- der Uhrzeit des Termins, bei Terminen ohne Uhrzeit eine Tageszeit). Ist Push
-- auf dem Gerät an, meldet die App die nächsten Erinnerungszeitpunkte (höchstens
-- 20, 14 Tage voraus). Die Edge Function `push` (Aktion `training`, alle zehn
-- Minuten aus pg_cron) schickt zu jedem fälligen Zeitpunkt eine Nachricht mit
-- dem Thema «Termine» (`agenda`) und löscht ihn.
--
-- WAS DER SERVER ERFÄHRT: nur Zeitpunkte. Keine Einheit, kein Plan, kein Name,
-- kein Inhalt. Die Nachricht ist arm («Training heute — öffne KYDON»).
--
-- WER WAS DARF: jede Person liest und schreibt nur ihre eigenen Zeilen (RLS);
-- anon nichts. Konto weg → Zeilen weg (Fremdschlüssel, on delete cascade).
--
-- Einspielen: danach die Funktion `push` neu ausliefern. Nicht live angewendet.
-- =============================================================================

create table if not exists public.push_training (
  user_id uuid not null references auth.users (id) on delete cascade,
  due_at  timestamptz not null,
  primary key (user_id, due_at)
);

comment on table public.push_training is
  'Zeitpunkte der nächsten Trainingserinnerungen je Konto (ohne Inhalt). Eigene Zeilen, versendet von der Edge Function push (Aktion training).';

alter table public.push_training enable row level security;

drop policy if exists push_training_own_all on public.push_training;
create policy push_training_own_all on public.push_training
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and due_at < now() + interval '15 days');

revoke all on table public.push_training from anon;
revoke truncate on table public.push_training from authenticated;

-- Höchstens 20 Zeilen je Konto: mehr meldet die App nie.
create or replace function public.push_training_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if (select count(*) from public.push_training where user_id = new.user_id) >= 20 then
    raise exception 'zu viele Erinnerungen' using errcode = '54000';
  end if;
  return new;
end;
$$;
revoke all on function public.push_training_limit() from public, anon, authenticated;

drop trigger if exists push_training_limit on public.push_training;
create trigger push_training_limit before insert on public.push_training
  for each row execute function public.push_training_limit();

-- Zeitplan: alle zehn Minuten (Versatz 3), Cron-Geheimnis zur Laufzeit aus dem Vault.
select cron.schedule('push-training', '3-59/10 * * * *', $$select net.http_post(url:='https://bsbionvnsvqghaqijmpl.supabase.co/functions/v1/push', body:='{"action":"training"}'::jsonb, headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='push_cron_secret')))$$);
