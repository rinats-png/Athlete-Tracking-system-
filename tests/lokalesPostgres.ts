import { execFileSync } from 'node:child_process'
import { chmodSync, chownSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * Ein eigenes Postgres für einen Prüffall: leerer Ordner, nur über eine Datei erreichbar (kein Netz), danach entfernt.
 * Darauf eine kleine Nachbildung von `auth` und die echten Migrationen, die der Fall nennt. Nie eine bestehende Datenbank.
 */
const ROOT = '/usr/lib/postgresql'
const bin = existsSync(ROOT) ? readdirSync(ROOT).map((v) => join(ROOT, v, 'bin')).filter((p) => existsSync(join(p, 'initdb'))).at(-1) : undefined
export const hatPostgres = bin !== undefined

export interface Postgres { sql: (text: string) => string; ende: () => void }

export function startePostgres(migrationen: string[]): Postgres {
  const ordner = mkdtempSync(join(tmpdir(), 'kydon-pg-'))
  // Postgres läuft nicht als root.
  let als: { uid?: number; gid?: number } = {}
  if (process.getuid?.() === 0) {
    const id = (flag: string) => Number(execFileSync('id', [flag, 'postgres']).toString())
    als = { uid: id('-u'), gid: id('-g') }
    chownSync(ordner, als.uid!, als.gid!)
  }
  chmodSync(ordner, 0o700)
  const data = join(ordner, 'data')
  const env = { PATH: process.env.PATH, LC_ALL: 'C.UTF-8' }
  const run = (cmd: string, args: string[], input?: string) => execFileSync(join(bin!, cmd), args, { ...als, env, cwd: ordner, input, maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'pipe'] }).toString()
  run('initdb', ['-D', data, '-U', 'postgres', '-E', 'UTF8', '--no-sync', '-A', 'trust'])
  writeFileSync(join(data, 'postgresql.auto.conf'), `listen_addresses = ''\nunix_socket_directories = '${ordner}'\nfsync = off\n`)
  execFileSync(join(bin!, 'pg_ctl'), ['-D', data, '-w', '-l', join(ordner, 'log'), 'start'], { ...als, env, cwd: ordner, stdio: 'ignore' })
  const sql = (text: string) => run('psql', ['-h', ordner, '-U', 'postgres', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-f', '-'], text)
  const ende = () => {
    try {
      execFileSync(join(bin!, 'pg_ctl'), ['-D', data, '-m', 'immediate', 'stop'], { ...als, env, cwd: ordner, stdio: 'ignore' })
    } finally {
      rmSync(ordner, { recursive: true, force: true })
    }
  }
  try {
    sql(`
      create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
      create schema auth; create schema cron;
      create table cron.job (jobid bigint, jobname text);
      create function cron.schedule(a text, b text, c text) returns bigint language sql as $$ select 1::bigint $$;
      create function cron.unschedule(a bigint) returns boolean language sql as $$ select true $$;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create function public.can_use_pool(p_owner uuid) returns boolean language sql stable as $$ select p_owner = auth.uid() $$;
      grant usage on schema auth, public to anon, authenticated;
      alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
      create function public.touch_updated_at() returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
      create table public.athlete_documents (owner_id uuid not null references auth.users(id) on delete cascade, athlete_id text not null, schema_version int not null, document jsonb not null, device_id text not null default '', updated_at timestamptz not null default now(), primary key (owner_id, athlete_id));
      alter table public.athlete_documents enable row level security;
      create policy documents_own on public.athlete_documents to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
    `)
    for (const name of migrationen) sql(readFileSync(join('supabase/migrations', name), 'utf8'))
  } catch (error) {
    ende()
    throw error
  }
  return { sql, ende }
}
