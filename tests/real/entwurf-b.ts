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
/** Der Rückweg, wie er im Kopf des Entwurfs steht. */
export function bWeg() {
  if (!hatB()) return
  psql('-c', `
    drop trigger a_refuse_deleted on public.athlete_documents; drop trigger a_refuse_deleted on public.athlete_series;
    drop trigger a_refuse_deleted on public.health_entries; drop trigger a_refuse_deleted on public.shared_checkins;
    drop trigger a_refuse_deleted on public.plan_assignments`)
  psql('-f', `${process.env.EINSPIEL_DIR}/offene_migrationen.sql`)
  psql('-c', `
    drop function public.begin_account_deletion(uuid), public.my_account_deletion(), public.resume_account(), public.refuse_deleted_account(), public.refuse_if_deleted(uuid);
    drop table public.account_deletions;
    drop trigger health_entries_after_person on public.health_entries; drop function public.health_after_person();
    drop trigger z_after_person on public.athlete_series; drop function public.series_after_person();
    drop function public.delete_person(uuid, text, bigint, bigint, jsonb, text)`)
  neuLesen()
}
