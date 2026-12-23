-- =============================================================================
-- Ein Widerruf bleibt stehen, bis jemand ihn bewusst durch eine neue Zusage ablöst (SRV-1, Koordination 23.12.2026)
--
-- DER FEHLER: `sensitive_consents` und `ai_consents` führen je Konto eine Zeile. Schreibt ein Gerät seine ohne Netz
-- gegebene Zusage bedingungslos dorthin (Upsert), ist der Widerruf eines anderen Geräts weg (Prüffälle W1, W2).
--
-- WAS DER SERVER JETZT ABWEIST (403, hint `consent_withdrawn`), wenn ein Widerruf steht:
--   1. Jede Zusage per Upsert, egal welche Zeit sie trägt. Wer so schreibt, hat den Stand nicht gelesen; an der Uhr
--      allein ist das nicht zu erkennen (Gerät mit vorgehender Uhr).
--   2. Jede Änderung, deren Zusage nicht nach dem Widerruf gegeben ist, auch das Leeren von `withdrawn_at` allein.
--      Verglichen wird mit der früheren von Gerätezeit und Serverzeit des Widerrufs: Eine vorgehende Uhr beim Widerruf
--      soll eine spätere, ehrliche Zusage nicht aussperren.
-- FREI BLEIBT: anlegen, eine geltende Zusage erneuern, widerrufen, und die neue Zusage gegen den gelesenen Stand
-- (`consentGrant.ts` auf cloud/b-laufmarke-p0: Ändern mit Bedingung).
--
-- GRENZEN: Ein Ändern OHNE Bedingung von einem Gerät mit vorgehender Uhr erkennt der Server nicht; keine Fassung der
-- App schreibt so. Geht die Uhr NACH, kann eine ehrliche neue Zusage abgewiesen werden: dann bleibt es beim Widerruf.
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
     or new.granted_at is null or new.granted_at <= least(old.withdrawn_at, old.updated_at) then
    raise sqlstate 'PT403' using message = 'Der Widerruf gilt weiter', detail = tg_table_name, hint = 'consent_withdrawn';
  end if;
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
