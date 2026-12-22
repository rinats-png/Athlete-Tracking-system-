/**
 * Sammeldatei der offenen Migrationen für den SQL-Editor von Supabase.
 *
 * Fügt die unten genannten Migrationen in der RICHTIGEN Reihenfolge zu einer
 * Datei zusammen: supabase/einspielen/offene_migrationen.sql. Die Einzeldateien
 * bleiben die Quelle der Wahrheit; ein Prüffall stellt sicher, dass die
 * Sammeldatei sie unverändert enthält (npm run sql:bundle erzeugt sie neu).
 *
 * Alle Migrationen sind so geschrieben, dass ein zweites Ausführen nichts
 * kaputt macht («if not exists», «drop … if exists», cron.schedule mit
 * festem Namen). Welche schon laufen, muss trotzdem niemand prüfen.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

export const OPEN_MIGRATIONS = [
  // Live-Audit 13.10.2026: alle älteren Migrationen sind live, auch
  // sensitive_consents (am 13.10. eingespielt und geprüft).
  '20261013110000_revoke_truncate_delete.sql',
  // Revisionen für den Abgleich: MUSS vor der App-Fassung laufen, die sie nutzt.
  '20261222100000_sync_revisions.sql',
  '20261222110000_new_user_identity.sql',
  '20261222120000_account_both.sql',
  // Geräumt je Widerruf statt je Gerät: vor der App-Fassung, die es liest.
  '20261222130000_consent_cleared.sql',
  '20261222140000_personal_profile.sql',
]

export function buildBundle(read = (f) => readFileSync(`supabase/migrations/${f}`, 'utf8')) {
  const head = `-- =============================================================================
-- KYDON: offene Migrationen in einer Datei (für den SQL-Editor in Supabase)
--
-- Reihenfolge ist wichtig und hier schon richtig. Erzeugt mit
-- scripts/buildSqlBundle.mjs aus den Einzeldateien in supabase/migrations/.
-- Nicht von Hand ändern: die Einzeldateien sind die Quelle.
--
-- Enthalten:
${OPEN_MIGRATIONS.map((f) => `--   ${f}`).join('\n')}
--
-- EINMAL ausführen. Alles läuft in EINER Transaktion: schlägt ein Schritt
-- fehl, wird nichts übernommen — dann die Fehlermeldung weitergeben, nicht
-- erneut starten. Voraussetzung: pg_cron, pg_net und der Vault-Eintrag
-- push_cron_secret sind eingerichtet (siehe docs/push.md).
-- =============================================================================

begin;
`
  const parts = OPEN_MIGRATIONS.map((f) => `\n-- ########## ${f} ##########\n\n${read(f).replace(/\s+$/, '')}\n`)
  return head + parts.join('') + '\ncommit;\n'
}

if (process.argv[1] && process.argv[1].endsWith('buildSqlBundle.mjs')) {
  mkdirSync('supabase/einspielen', { recursive: true })
  writeFileSync('supabase/einspielen/offene_migrationen.sql', buildBundle())
  console.log('✓ supabase/einspielen/offene_migrationen.sql geschrieben')
}
