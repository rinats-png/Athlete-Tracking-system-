-- VORSCHLAG, keine Migration und nirgends eingespielt: Ein Widerruf lässt sich nicht mehr durch einen
-- ERSETZT durch supabase/migrations/20261224120000_consent_keep_withdrawal.sql (SRV-1).
-- bedingungslosen Schreibzugriff (Upsert) aufheben. Der Upsert setzt auch `user_id`; genau dieses Recht fällt weg.
-- Einzelnes Ändern gegen den gelesenen Stand (PATCH mit Bedingung) bleibt erlaubt, das Anlegen auch.
begin;
revoke update on public.sensitive_consents from authenticated;
grant update (version, kind, granted_at, withdrawn_at, age_confirmed, cleared_withdrawal) on public.sensitive_consents to authenticated;
commit;
