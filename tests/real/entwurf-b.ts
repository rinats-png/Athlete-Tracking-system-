import { execFileSync } from 'node:child_process'
import { sql } from './stack'

/**
 * Den Entwurf B der Architekturprüfung (Löschen einer Person, Löschschutz für Konten) am lokalen Stapel ein- und
 * ausbauen. ENTWURF_B ist der Pfad der Datei, EINSPIEL_DIR das Verzeichnis mit `offene_migrationen.sql`.
 */
export const ENTWURF_B = process.env.ENTWURF_B
const psql = (...args: string[]) => void execFileSync('psql', [process.env.REAL_DB_URL!, '-qAtX', '-v', 'ON_ERROR_STOP=1', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
export const hatB = () => sql(`select 1 from pg_proc where proname = 'begin_account_deletion'`).length > 0
export const neuLesen = () => {
  psql('-c', `notify pgrst, 'reload schema'`)
  execFileSync('sleep', ['4'])
}
export function bEin() {
  psql('-f', ENTWURF_B!)
  neuLesen()
}
export const sechsNochmal = () => psql('-f', `${process.env.EINSPIEL_DIR}/offene_migrationen.sql`)
/** Der Rückweg, wie er am Ende des Entwurfs steht. */
export function bWeg() {
  if (!hatB()) return
  psql('-c', [
    ...['athlete_documents', 'athlete_series', 'health_entries', 'shared_checkins', 'plan_assignments', 'sync_revisions', 'calendar_feeds'].map((t) => `drop trigger a_refuse_deleted on public.${t};`),
    'drop trigger a_refuse_deleted_update on public.plan_assignments;',
    'drop trigger accounts_data_deleted on public.accounts; drop trigger profiles_data_deleted on public.profiles;',
  ].join(' '))
  sechsNochmal()
  psql('-c', `
    drop function public.ensure_account_rows(uuid, jsonb), public.note_data_deleted(), public.clear_old_grants(uuid), public.my_data_deleted_at();
    drop function public.begin_account_deletion(uuid), public.my_account_deletion(), public.resume_account(), public.refuse_deleted_account(), public.refuse_if_deleted(uuid);
    drop table public.account_deletions;
    drop trigger health_entries_after_person on public.health_entries; drop function public.health_after_person();
    drop trigger z_after_person on public.athlete_series; drop function public.series_after_person();
    drop function public.delete_person(uuid, text, bigint, bigint, jsonb, text)`)
  neuLesen()
}
/** Migration der Trainerfreigabe (TRF-1) über den Bestand. Ohne Rückweg: danach die gesicherte Datenbank zurückholen. */
export const TRF = process.env.TRF_MIGRATION
export function trfEin() {
  psql('-1', '-f', TRF!)
  neuLesen()
}
