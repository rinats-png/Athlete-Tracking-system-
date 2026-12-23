-- ENTWURF (SRV-1), Ergänzung zu Migration B (docs/sync/entwurf-migration.sql auf cloud/s-architektur). Nicht eingespielt,
-- bewusst nicht unter supabase/migrations: B ist selbst noch ein Entwurf. Einmal nach B laufen lassen; zweimal ausführbar.
--
-- DIE LÜCKE: Während der Löschsperre nahm der Server noch Zusagen, Freigaben und Erinnerungstermine an (201). Nach
-- «Konto weiter nutzen» galten sie.
-- WAS FREI BLEIBT: Widerruf und jedes Löschen. Auch der Server selbst ist ausgenommen (Function `push` vermerkt Gesendetes).
begin;
do $$
begin
  if to_regprocedure('public.refuse_deleted_account()') is null then raise exception 'Zuerst Migration B einspielen'; end if;
end;
$$;

-- Zusagen: nur eine geltende Zeile wird abgewiesen, ein Widerruf nie.
drop trigger if exists a_refuse_deleted on public.ai_consents;
create trigger a_refuse_deleted before insert or update on public.ai_consents for each row
  when (auth.uid() is not null and new.withdrawn_at is null) execute function public.refuse_deleted_account('user_id');
drop trigger if exists a_refuse_deleted on public.sensitive_consents;
create trigger a_refuse_deleted before insert or update on public.sensitive_consents for each row
  when (auth.uid() is not null and new.withdrawn_at is null) execute function public.refuse_deleted_account('user_id');

-- Erinnerungstermine.
drop trigger if exists a_refuse_deleted on public.push_due;
create trigger a_refuse_deleted before insert or update on public.push_due for each row
  when (auth.uid() is not null) execute function public.refuse_deleted_account('user_id');
drop trigger if exists a_refuse_deleted on public.push_agenda;
create trigger a_refuse_deleted before insert or update on public.push_agenda for each row
  when (auth.uid() is not null) execute function public.refuse_deleted_account('user_id');
drop trigger if exists a_refuse_deleted on public.push_training;
create trigger a_refuse_deleted before insert or update on public.push_training for each row
  when (auth.uid() is not null) execute function public.refuse_deleted_account('user_id');

-- Gesundheitsangaben ausserhalb von `health_entries`: Abschriften für Trainer und verbundene Quellen.
drop trigger if exists a_refuse_deleted on public.health_shares;
create trigger a_refuse_deleted before insert or update on public.health_shares for each row
  when (auth.uid() is not null) execute function public.refuse_deleted_account('owner_id');
drop trigger if exists a_refuse_deleted on public.health_connections;
create trigger a_refuse_deleted before insert or update on public.health_connections for each row
  when (auth.uid() is not null and new.revoked_at is null) execute function public.refuse_deleted_account('user_id');

-- Nachweis für die Gesundheitsschicht, sobald es ihn gibt (20261224110000).
do $$
begin
  if to_regclass('public.health_layer_consents') is not null then
    drop trigger if exists a_refuse_deleted on public.health_layer_consents;
    create trigger a_refuse_deleted before insert or update on public.health_layer_consents for each row
      when (auth.uid() is not null and new.ended_at is null) execute function public.refuse_deleted_account('owner_id');
  end if;
end;
$$;
commit;

-- RÜCKWEG: drop trigger a_refuse_deleted on public.ai_consents;   -- ebenso sensitive_consents, push_due, push_agenda,
--                                                                 -- push_training, health_shares, health_connections, health_layer_consents
