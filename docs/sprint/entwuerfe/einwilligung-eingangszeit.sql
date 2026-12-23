-- ENTWURF für die gebündelte Migrationsliste. Nicht eingespielt, bewusst nicht unter supabase/migrations.
--
-- WOZU: `granted_at` und `withdrawn_at` schreibt das Gerät. Geht seine Uhr falsch, steht im Nachweis der
-- Einwilligung (Art. 7 Abs. 1 DSGVO) eine falsche Zeit; gemessen: eine Zusage zwei Stunden in der Zukunft.
-- Hier kommt daneben, wann der SERVER sie bekam. Die App liest diese Spalten nicht, am Verhalten ändert sich nichts.
--
-- Bestehende Zeilen bekommen KEINE Zeit: niemand weiss sie, und eine nachgetragene wäre ein falscher Nachweis.
-- Es steht je die letzte Zusage und der letzte Widerruf da, kein Verlauf. Zweimal ausführbar.
begin;
set local lock_timeout = '3s';

alter table public.sensitive_consents
  add column if not exists granted_received_at timestamptz,
  add column if not exists withdrawn_received_at timestamptz;
comment on column public.sensitive_consents.granted_received_at is 'Wann der Server die letzte Zusage bekam. Setzt nur der Auslöser; granted_at ist die Uhr des Geräts.';
comment on column public.sensitive_consents.withdrawn_received_at is 'Wann der Server den letzten Widerruf bekam. Bleibt nach einer neuen Zusage stehen; withdrawn_at ist die Uhr des Geräts.';

create or replace function public.stamp_consent_receipt()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Was der Aufrufer in diese Spalten schreibt, gilt nie.
  if tg_op = 'INSERT' then
    new.granted_received_at := now();
    new.withdrawn_received_at := case when new.withdrawn_at is not null then now() end;
    return new;
  end if;
  new.granted_received_at := old.granted_received_at;
  new.withdrawn_received_at := old.withdrawn_received_at;
  if new.withdrawn_at is null and (old.withdrawn_at is not null or new.granted_at is distinct from old.granted_at or new.version is distinct from old.version) then
    new.granted_received_at := now();
  end if;
  if new.withdrawn_at is not null and new.withdrawn_at is distinct from old.withdrawn_at then
    new.withdrawn_received_at := now();
  end if;
  return new;
end;
$$;
revoke execute on function public.stamp_consent_receipt() from public, anon, authenticated;

drop trigger if exists sensitive_consents_receipt on public.sensitive_consents;
create trigger sensitive_consents_receipt before insert or update on public.sensitive_consents
  for each row execute function public.stamp_consent_receipt();
commit;

-- RÜCKWEG: drop trigger sensitive_consents_receipt on public.sensitive_consents;
--          drop function public.stamp_consent_receipt();
--          die beiden Spalten stehen lassen (Nachweis) oder mit `alter table … drop column` entfernen.
