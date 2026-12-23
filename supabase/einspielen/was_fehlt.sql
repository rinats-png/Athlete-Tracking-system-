-- =============================================================================
-- KYDON: Welche Migrationen fehlen in dieser Datenbank? (nur lesend)
--
-- Im SQL-Editor von Supabase ausführen. Eine einzige Abfrage, sie ändert nichts.
-- Sie liest den Aufbau der Datenbank und zählt Zeilen; Inhalte liest sie nicht.
--
--   «vorhanden»    schon eingespielt
--   «FEHLT»        fehlt; die Sammeldatei offene_migrationen.sql spielt sie ein
--   «UNVOLLSTÄNDIG» nur ein Teil ist da; die Sammeldatei ergänzt den Rest
--
-- Zeile 0 und 1 sind Vorbedingungen und stehen NICHT in der Sammeldatei. Steht
-- dort etwas anderes als «vorhanden», nicht einspielen, sondern nachfragen.
-- =============================================================================
with spalte as (
  select table_name || '.' || column_name as n from information_schema.columns where table_schema = 'public'
), ausloeser as (
  select c.relname || '.' || t.tgname as n, t.tgtype
    from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace s on s.oid = c.relnamespace
   where s.nspname = 'public' and not t.tgisinternal
), funktion as (
  select p.proname as n, p.prosrc from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public'
), tabelle as (
  select c.oid, c.relname as n from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relkind in ('r', 'p')
), merkmal (nr, migration, wirkung, da) as (
  values
  (0, '20261011100000_document_tombstones', 'Vorbedingung', exists (select 1 from spalte where n = 'athlete_documents.deleted_at')),
  (1, '20261013110000_revoke_truncate_delete', 'Vorbedingung: Rechte zum Leeren und Löschen entzogen',
     not exists (select 1 from tabelle where has_table_privilege('authenticated', oid, 'truncate') or has_table_privilege('anon', oid, 'truncate') or has_table_privilege('anon', oid, 'delete'))),
  (1, '20261013110000_revoke_truncate_delete', 'Vorbedingung: Rechte zum Leeren und Löschen entzogen',
     not exists (select 1 from tabelle where n in ('entitlements', 'profiles', 'security_events', 'sensitive_consents', 'teams', 'team_members') and has_table_privilege('authenticated', oid, 'delete'))),
  (2, '20261222100000_sync_revisions', 'Nummern für den Abgleich, zwingend vor der neuen App', exists (select 1 from spalte where n = 'athlete_documents.revision')),
  (2, '20261222100000_sync_revisions', 'Nummern für den Abgleich, zwingend vor der neuen App', exists (select 1 from spalte where n = 'athlete_series.revision')),
  (2, '20261222100000_sync_revisions', 'Nummern für den Abgleich, zwingend vor der neuen App', exists (select 1 from ausloeser where n = 'athlete_series.athlete_series_revision')),
  (2, '20261222100000_sync_revisions', 'Nummern für den Abgleich, zwingend vor der neuen App', exists (select 1 from funktion where n = 'push_series')),
  (3, '20261222110000_new_user_identity', 'Neue Konten bekommen Profil und Athletensatz', exists (select 1 from funktion where n = 'handle_new_user' and prosrc like '%public.profiles%' and prosrc like '%public.athletes%')),
  (4, '20261222120000_account_both', 'Rolle «Beides»', exists (select 1 from spalte where n = 'accounts.self_testing')),
  (4, '20261222120000_account_both', 'Rolle «Beides»', exists (select 1 from funktion where n = 'handle_new_user' and prosrc like '%self_testing%')),
  (5, '20261222130000_consent_cleared', 'Merkt, für welchen Widerruf geräumt ist', exists (select 1 from spalte where n = 'sensitive_consents.cleared_withdrawal')),
  -- 4 im Merkmal des Auslösers: läuft auch beim Anlegen.
  (6, '20261222140000_health_entries_touch_insert', 'Zeitpunkt auch beim Anlegen vom Server', exists (select 1 from ausloeser where n = 'health_entries.health_entries_touch' and (tgtype & 4) <> 0)),
  (7, '20261222150000_health_person_tombstone', 'Gelöschte Person: Gesundheitszeilen vermerkt', exists (select 1 from ausloeser where n = 'athlete_documents.athlete_documents_health_tombstone'))
), stand as (
  select nr, migration, wirkung, case when bool_and(da) then 'vorhanden' when bool_or(da) then 'UNVOLLSTÄNDIG' else 'FEHLT' end as stand
    from merkmal group by nr, migration, wirkung
), menge as (
  -- Zählt nur, was es gibt; so läuft die Abfrage auf jedem Stand.
  select n, (xpath('//c/text()', query_to_xml(format('select count(*) as c from public.%I', n), false, true, '')))[1]::text::bigint as zeilen
    from tabelle where n in ('athlete_documents', 'athlete_series', 'health_entries')
)
select nr, migration, stand, wirkung from stand
union all
select 8, 'Zeilen in ' || n, zeilen::text,
       case when n = 'athlete_series' and zeilen > 200000 then 'viel: vor dem Einspielen eine ruhige Stunde wählen' else 'unkritisch' end
  from menge
order by 1, 2;
