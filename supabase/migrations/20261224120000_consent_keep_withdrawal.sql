-- =============================================================================
-- Ein Widerruf bleibt stehen, bis jemand ihn bewusst durch eine neue Zusage ablöst (SRV-1, Koordination 23.12.2026)
--
-- DER FEHLER: `sensitive_consents` und `ai_consents` führen je Konto eine Zeile. Schreibt ein Gerät seine ohne Netz
-- gegebene Zusage bedingungslos dorthin (Upsert), ist der Widerruf eines anderen Geräts weg (Prüffälle W1, W2).
--
-- WAS DER SERVER JETZT ABWEIST (403, hint `consent_withdrawn`), wenn ein Widerruf steht:
--   1. Jede Zusage per Upsert, egal welche Zeit sie trägt. Wer so schreibt, hat den Stand nicht gelesen; an der Uhr
--      allein ist das nicht zu erkennen (Gerät mit vorgehender Uhr).
--   2. Das Leeren von `withdrawn_at` ohne neue Zusage, auch mit der Zeit der alten.
-- FREI BLEIBT: anlegen, eine geltende Zusage erneuern, widerrufen, und die neue Zusage gegen den gelesenen Stand
-- (`consentGrant.ts` auf cloud/b-laufmarke-p0: Ändern mit Bedingung).
--
-- NACHGEHENDE UHR: Trägt diese neue Zusage eine Zeit VOR dem Widerruf, gilt sie trotzdem, mit der Zeit des Servers.
-- Abweisen wäre falsch: Die App hat den Widerruf gelesen, schickte immer dieselbe Zeit und käme nie durch.
--
-- GRENZE: Ob eine Änderung eine Bedingung trug, sieht der Server nicht. Ein bedingungsloses Ändern mit neuer Zeit hebt
-- einen Widerruf also auf; keine Fassung der App schreibt so, und keine künftige darf es.
--
-- Wirkt sofort. Die ausgelieferte App kennt beide Tabellen nicht. Zweimal ausführbar, unabhängig von den beiden
-- Migrationen davor.
-- =============================================================================

-- Beim Upsert läuft erst der Auslöser fürs Einfügen, dann der fürs Ändern derselben Zeile.
create or replace function public.mark_consent_upsert()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  perform set_config('kydon.consent_upsert', tg_table_name || ':' || new.user_id::text, true);
  return new;
end;
$$;
revoke execute on function public.mark_consent_upsert() from public, anon, authenticated;

create or replace function public.keep_withdrawal()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if current_setting('kydon.consent_upsert', true) is not distinct from tg_table_name || ':' || old.user_id::text
     or new.granted_at is not distinct from old.granted_at then
    raise sqlstate 'PT403' using message = 'Der Widerruf gilt weiter', detail = tg_table_name, hint = 'consent_withdrawn';
  end if;
  -- `updated_at` steht auf Serverzeit: Ein Widerruf mit vorgehender Uhr macht eine ehrliche Zeit nicht ungültig.
  if new.granted_at <= least(old.withdrawn_at, old.updated_at) then new.granted_at := now(); end if;
  return new;
end;
$$;
revoke execute on function public.keep_withdrawal() from public, anon, authenticated;

drop trigger if exists b_mark_upsert on public.sensitive_consents;
create trigger b_mark_upsert before insert on public.sensitive_consents for each row
  when (auth.uid() is not null) execute function public.mark_consent_upsert();
drop trigger if exists b_keep_withdrawal on public.sensitive_consents;
create trigger b_keep_withdrawal before update on public.sensitive_consents for each row
  when (auth.uid() is not null and old.withdrawn_at is not null and new.withdrawn_at is null) execute function public.keep_withdrawal();
drop trigger if exists b_mark_upsert on public.ai_consents;
create trigger b_mark_upsert before insert on public.ai_consents for each row
  when (auth.uid() is not null) execute function public.mark_consent_upsert();
drop trigger if exists b_keep_withdrawal on public.ai_consents;
create trigger b_keep_withdrawal before update on public.ai_consents for each row
  when (auth.uid() is not null and old.withdrawn_at is not null and new.withdrawn_at is null) execute function public.keep_withdrawal();

-- RÜCKBAU, ohne Datenverlust:
--   drop trigger b_keep_withdrawal on public.sensitive_consents;  drop trigger b_mark_upsert on public.sensitive_consents;
--   drop trigger b_keep_withdrawal on public.ai_consents;         drop trigger b_mark_upsert on public.ai_consents;
--   drop function public.keep_withdrawal(), public.mark_consent_upsert();
