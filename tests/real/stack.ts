import { test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'

/**
 * Zugang zum lokalen Teststack. Adressen und Schlüssel kommen aus der Umgebung,
 * nie aus dem Repository; alles ausser 127.0.0.1 wird abgelehnt.
 *
 *   REAL_APP_URL   http://127.0.0.1:<Port>   Vorschau des Baus gegen den lokalen Stack
 *   REAL_API_URL   https://127.0.0.1:<Port>  TLS-Vermittler vor der lokalen API
 *   REAL_ANON_KEY  lokaler Standardschlüssel (öffentlicher Teil)
 *   REAL_DB_URL    postgresql://…@127.0.0.1  nur zum Nachsehen und zum Säen
 *   NODE_EXTRA_CA_CERTS  Zertifikat des Vermittlers (selbst ausgestellt, nur lokal)
 *   REAL_OUT       Verzeichnis für die gespeicherten Stände (ausserhalb des Repos)
 */
const env = (name: string): string => {
  const value = process.env[name]
  if (!value) throw new Error(`${name} fehlt (siehe Kopf von tests/real/stack.ts)`)
  return value
}
const lokal = (name: string): string => {
  const value = env(name)
  if (new URL(value).hostname !== '127.0.0.1') throw new Error(`${name}: nur 127.0.0.1 ist erlaubt`)
  return value.replace(/\/$/, '')
}

export const APP = lokal('REAL_APP_URL')
export const API = lokal('REAL_API_URL')
const DB = lokal('REAL_DB_URL')
const KEY = env('REAL_ANON_KEY')
const OUT = env('REAL_OUT')

export type Zeile = Record<string, unknown>

/** Eine Abfrage an der Datenbank vorbei am Zeilenschutz: was dort WIRKLICH steht. */
export function sql<T = Zeile>(query: string): T[] {
  const out = execFileSync('psql', [DB, '-qAtX', '-v', 'ON_ERROR_STOP=1', '-c', `select coalesce(json_agg(zeile_), '[]') from (${query}) zeile_`], { encoding: 'utf8', maxBuffer: 64e6 })
  return JSON.parse(out) as T[]
}
/** Säen: nur, was im Betrieb der Server schreibt (Freischaltungen). */
export function ausfuehren(statement: string): void {
  execFileSync('psql', [DB, '-qAtX', '-v', 'ON_ERROR_STOP=1', '-c', statement], { encoding: 'utf8' })
}

export interface Konto { id: string; email: string; passwort: string; token: string }

export interface Antwort { status: number; body: unknown }

export async function anfrage(token: string | null, method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Antwort> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { apikey: KEY, ...(token ? { authorization: `Bearer ${token}` } : {}), 'content-type': 'application/json', prefer: 'return=representation', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  let parsed: unknown = text
  try { parsed = text ? JSON.parse(text) : null } catch { /* kein JSON */ }
  return { status: res.status, body: parsed }
}

let nummer = 0
/** Ein synthetisches Konto über den echten Anmeldedienst. */
export async function konto(name: string, role: 'athlete' | 'coach' = 'athlete'): Promise<Konto> {
  const email = `${name}.${Date.now().toString(36)}${process.env.TEST_PARALLEL_INDEX ?? 0}x${nummer++}@pruef.test`
  const passwort = `Pruef-${Math.random().toString(36).slice(2)}-1`
  const res = await anfrage(null, 'POST', '/auth/v1/signup', { email, password: passwort, data: { display_name: name, role, plan_id: '' } })
  const body = res.body as { access_token?: string; user?: { id: string } }
  if (!body.access_token || !body.user) throw new Error(`Konto ${name}: ${res.status} ${JSON.stringify(res.body)}`)
  return { id: body.user.id, email, passwort, token: body.access_token }
}

export const rpc = (token: string | null, name: string, args: Zeile = {}) => anfrage(token, 'POST', `/rest/v1/rpc/${name}`, args)

// --- Was im Bestand eines Kontos steht -------------------------------------------

export interface DbDokument { athlete_id: string; revision: number; deleted_at: string | null; document: Zeile & { results?: Zeile[]; trainingBlocks?: Zeile[]; deletions?: Zeile[]; biometrics?: Zeile[]; profile?: Zeile } }
export interface DbReihe { athlete_id: string; kind: string; entry_id: string; revision: number; deleted_at: string | null; day: string; payload: Zeile }

export const dokumente = (owner: string) => sql<DbDokument>(`select athlete_id, revision, deleted_at, document from public.athlete_documents where owner_id = '${owner}' order by athlete_id`)
export const reihen = (owner: string) => sql<DbReihe>(`select athlete_id, kind, entry_id, revision, deleted_at, day, payload from public.athlete_series where owner_id = '${owner}' order by athlete_id, kind, entry_id`)
export const zaehler = (owner: string) => sql<{ revision: number }>(`select revision from public.sync_revisions where owner_id = '${owner}'`)[0]?.revision ?? 0

/** Kurzfassung für das Protokoll: Werte statt ganzer Dokumente. */
export function dbKurz(owner: string) {
  return {
    dokumente: dokumente(owner).map((d) => ({
      athlet: d.athlete_id,
      revision: d.revision,
      geloescht: d.deleted_at != null,
      messungen: (d.document.results ?? []).map((r) => `${String(r.id).slice(0, 8)}=${r.score}`),
      plaene: (d.document.trainingBlocks ?? []).map((b) => `${b.name}:${b.status}`),
      koerper: { ruhepuls: d.document.profile?.restingHr ?? null, werte: (d.document.biometrics ?? []).map((m) => `${m.measuredOn} ${m.bodyWeightKg ?? '-'}kg ${m.bodyFatPercent ?? '-'}%`) },
      loeschmarken: (d.document.deletions ?? []).map((m) => `${m.area}/${String(m.id).slice(0, 8)} n${m.n}${m.gone ? '' : ' zurück'}`),
    })),
    reihen: reihen(owner).map((r) => ({ athlet: r.athlete_id, art: r.kind, tag: r.day, revision: r.revision, geloescht: r.deleted_at != null, gewicht: r.payload.weightKg ?? null, schlaf: r.payload.sleepHours ?? null, stress: r.payload.stress ?? null, notiz: r.payload.note || null })),
    zaehler: zaehler(owner),
  }
}

/** Den Stand eines Szenarios ablegen, damit der Bericht ihn belegen kann. */
export function festhalten(nr: string, stand: unknown): void {
  mkdirSync(`${OUT}/stand`, { recursive: true })
  // Jeder Durchgang für sich, sonst bliebe bei mehreren nur der letzte Endzustand.
  const n = test.info().repeatEachIndex
  writeFileSync(`${OUT}/stand/${nr}${n ? `.${n + 1}` : ''}.json`, JSON.stringify(stand, null, 1))
}
