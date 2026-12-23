-- =============================================================================
-- RÜCKWEG zu 20261222150000, 20261222140000 und 20261222130000
--
-- Nur im Fehlerfall und nur den Block, der gebraucht wird. Anleitung und was
-- dabei verloren geht: docs/sprint/MIGRATIONEN-EINSPIELEN.md. Jeder Block ist
-- eine eigene Transaktion und bricht nach 3 Sekunden Warten von selbst ab.
-- =============================================================================

-- ########## zurück von 20261222150000 (gelöschte Person) ##########
begin; set local lock_timeout='3s'; set local statement_timeout='60s';
drop trigger if exists athlete_documents_health_tombstone on public.athlete_documents;
drop function if exists public.health_person_tombstone();
commit;
notify pgrst, 'reload schema';

-- ########## zurück von 20261222140000 (Zeitpunkt beim Anlegen) ##########
begin; set local lock_timeout='3s'; set local statement_timeout='60s';
drop trigger if exists health_entries_touch on public.health_entries;
create trigger health_entries_touch before update on public.health_entries
  for each row execute function public.touch_updated_at();
commit;

-- ########## zurück von 20261222130000 (Widerruf geräumt) ##########
-- ABSICHTLICH AUSKOMMENTIERT: verwirft, für welchen Widerruf schon geräumt ist. Die Spalte stört niemanden.
-- begin; set local lock_timeout='3s'; set local statement_timeout='60s';
-- alter table public.sensitive_consents drop column if exists cleared_withdrawal;
-- commit;
-- notify pgrst, 'reload schema';
