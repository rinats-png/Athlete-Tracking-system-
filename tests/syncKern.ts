import path from 'node:path'
import { build, type Plugin } from 'vite'
import type { Route } from '@playwright/test'
import type { HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { SENSITIVE_CONSENT_VERSION } from '../src/lib/sensitiveConsent'
import { stubSession } from './helpers'
import { FakeServer, TRAINER, USER, blankStore } from './syncServer'

/**
 * Der Abgleich ohne Browser: mehrere Geräte in einem Prozess, jedes mit eigenem
 * Gerätespeicher, gegen den Server aus `syncServer.ts`.
 *
 * WOZU: Abstürze an jeder Stelle, voller Speicher, hundert Zufallsläufe — das
 * braucht viele Durchgänge und genaue Reihenfolgen, für die eine Seite zu
 * langsam und zu ungenau ist. Gebündelt wird der Quelltext der App, wie er
 * liegt; ersetzt ist allein IndexedDB (`lib/store/backup`) durch eine Ablage im
 * Speicher.
 */

export type Kern = typeof import('./syncKernEingang')

const ROOT = path.resolve(import.meta.dirname, '..')
const ABLAGE = '\0ablage'

/** IndexedDB gibt es hier nicht: die Sicherungen liegen am Fenster des Geräts. */
const ohneIndexedDb: Plugin = {
  name: 'ablage-im-speicher',
  enforce: 'pre',
  resolveId: (id) => (/(^|\/)backup$/.test(id) ? ABLAGE : null),
  load: (id) =>
    id !== ABLAGE
      ? null
      : `export const writeSnapshot = async (k, d) => { if (window.__voll) return false; window.__ablage.set(k, structuredClone(d)); return true }
         export const readSnapshot = async (k) => window.__ablage.get(k) ?? null
         export const dropSnapshot = async (k) => { window.__ablage.delete(k) }
         export const dropBackup = async () => true
         export const backupNow = async () => true
         export const scheduleBackup = () => {}
         export const clearBackupNewer = () => {}
         export const isBackupNewer = async () => false
         export const onBackupNewer = () => () => {}
         export const getHealthKey = async () => window.__schluessel ?? null
         export const putHealthKey = async () => true
         export const recoverFromBackup = async () => null
         export const PARKED = 'parked:'
         export const clearingOpen = () => false
         export const dropPendingBackup = () => {}
         // Eine Transaktion: erst am Ende gilt, was darin geschrieben wurde.
         export const withSnapshots = (mode, work, failed) => new Promise((resolve) => {
           if (window.__voll && mode === 'readwrite') return resolve(failed)
           const all = window.__ablage, draft = new Map(all)
           let open = 0, result = failed
           const end = () => {
             if (mode === 'readwrite') { all.clear(); for (const [k, v] of draft) all.set(k, v) }
             resolve(result)
           }
           const answer = (value) => {
             const request = { result: value }
             open++
             queueMicrotask(() => { request.onsuccess?.(); if (--open === 0) end() })
             return request
           }
           work({
             get: (k) => answer(structuredClone(draft.get(k))),
             getKey: (k) => answer(draft.has(k) ? k : undefined),
             getAllKeys: () => answer([...draft.keys()]),
             put: (v, k) => { draft.set(k, structuredClone(v)); return answer(k) },
             delete: (k) => { draft.delete(k); return answer(undefined) },
           }, (value) => { result = value })
           if (open === 0) end()
         })`,
}

type Fabrik = (fenster: unknown, speicher: Storage, sitzung: Storage, navigator: unknown, fetch: unknown, document: undefined) => Kern
let fabrik: Promise<Fabrik> | null = null

/** Einmal je Prüfprozess bündeln. */
function kern(): Promise<Fabrik> {
  return (fabrik ??= (async () => {
    const out = await build({
      root: ROOT,
      configFile: false,
      envFile: false,
      logLevel: 'error',
      publicDir: false,
      resolve: { alias: { '@': path.join(ROOT, 'src') } },
      define: {
        'import.meta.env.VITE_SUPABASE_URL': '"https://kydon-pruefung-platzhalter.supabase.co"',
        'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"platzhalter"',
        'process.env.NODE_ENV': '"production"',
      },
      plugins: [ohneIndexedDb],
      build: { write: false, minify: false, target: 'es2022', lib: { entry: path.join(ROOT, 'tests/syncKernEingang.ts'), formats: ['iife'], name: 'KERN' }, rollupOptions: { output: { inlineDynamicImports: true } } },
    })
    const first = (Array.isArray(out) ? out[0] : out) as { output: { type: string; code?: string }[] }
    const code = first.output.find((o) => o.type === 'chunk')!.code!
    return new Function('window', 'localStorage', 'sessionStorage', 'navigator', 'fetch', 'document', `${code}\n;return KERN`) as Fabrik
  })())
}

/** Ein Gerätespeicher mit Grenze, wie im Browser. */
export class Speicher implements Storage {
  private readonly m = new Map<string, string>()
  max = Infinity
  get length() {
    return this.m.size
  }
  getItem(k: string) {
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    let n = k.length + String(v).length
    for (const [key, value] of this.m) if (key !== k) n += key.length + value.length
    if (n > this.max) throw Object.assign(new Error('voll'), { name: 'QuotaExceededError' })
    this.m.set(k, String(v))
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
  clear() {
    this.m.clear()
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null
  }
  /** Belegte Zeichen. */
  get used() {
    return [...this.m].reduce((n, [k, v]) => n + k.length + v.length, 0)
  }
}

/** Was mit der n-ten Anfrage eines Geräts geschieht. `stop*`: die Seite wird geschlossen, davor oder danach. */
export type Fehler = 'offline' | 'lost' | 'stop' | 'stopAfter' | number

export class KernServer extends FakeServer {
  constructor() {
    super()
    this.pools = { [USER]: USER, [TRAINER]: TRAINER }
  }

  async request(user: string, input: string | { url: string }, init: RequestInit = {}): Promise<Response> {
    const url = typeof input === 'string' ? input : input.url
    const headers = Object.fromEntries(new Headers(init.headers ?? {}))
    let answer: { status?: number; body?: string } | null = null
    const route = {
      request: () => ({ url: () => url, method: () => (init.method ?? 'GET').toUpperCase(), headers: () => headers, postDataJSON: () => JSON.parse(String(init.body)) }),
      fulfill: (r: { status?: number; body?: string }) => void (answer = r),
      abort: () => {},
    }
    await this.handle(route as unknown as Route, user)
    const r = answer as { status?: number; body?: string } | null
    if (!r) throw new TypeError('fetch failed')
    return new Response(r.status === 204 ? null : (r.body ?? null), { status: r.status, headers: { 'content-type': 'application/json' } })
  }

  /** Einwilligen oder widerrufen, wie es das Konto an irgendeinem Gerät täte. */
  consentOf(user: string, granted: boolean) {
    const known = this.consent.find((c) => c.user_id === user)
    const row = known ?? { user_id: user, version: SENSITIVE_CONSENT_VERSION, kind: 'self', granted_at: this.now(), age_confirmed: true, cleared_withdrawal: null }
    row.withdrawn_at = granted ? null : this.now()
    if (!known) this.consent.push(row)
  }
}

export class Geraet {
  /** Fehler auf Bestellung: bekommt die laufende Nummer der Anfrage. */
  plan: ((n: number, method: string, url: string) => Fehler | undefined) | null = null
  n = 0
  private cache: [string | null, StoredData | null] = [null, null]

  private constructor(
    readonly server: KernServer,
    readonly user: string,
    readonly speicher: Speicher,
    readonly ablage: Map<string, unknown>,
    readonly fenster: EventTarget & { __ablage: Map<string, unknown>; __voll?: boolean; __schluessel?: HealthKeys },
    readonly k: Kern,
  ) {}

  static async neu(server: KernServer, store: StoredData | null = null, user = USER, von?: Geraet): Promise<Geraet> {
    const speicher = von?.speicher ?? new Speicher()
    const ablage = von?.ablage ?? new Map<string, unknown>()
    const fenster = Object.assign(new EventTarget(), { __ablage: ablage, __schluessel: von?.user === user ? von.fenster.__schluessel : undefined, localStorage: speicher, location: { pathname: '/', origin: 'http://x', href: 'http://x/', hash: '' } })
    const ref: { d?: Geraet } = {}
    const fetch = async (input: string | { url: string }, init?: RequestInit) => {
      const d = ref.d!
      const url = typeof input === 'string' ? input : input.url
      const what = d.plan?.(d.n++, init?.method ?? 'GET', url)
      if (what === 'offline') throw new TypeError('fetch failed')
      if (what === 'stop') return new Promise(() => {})
      if (typeof what === 'number') return new Response('{"message":"x"}', { status: what, headers: { 'content-type': 'application/json' } })
      const answer = await server.request(user, input, init)
      if (what === 'lost') throw new TypeError('fetch failed')
      if (what === 'stopAfter') return new Promise(() => {})
      return answer
    }
    speicher.setItem('kydon.auth', JSON.stringify(stubSession(undefined, user)))
    const k = (await kern())(fenster, speicher, new Speicher(), { onLine: true, language: 'de' }, fetch, undefined)
    if (!von) speicher.setItem('kydon.data.v1', JSON.stringify(store ?? k.emptyData()))
    return (ref.d = new Geraet(server, user, speicher, ablage, fenster, k))
  }

  /** Seite neu geladen: derselbe Gerätespeicher, neuer Lauf. */
  neuGeladen(): Promise<Geraet> {
    return Geraet.neu(this.server, null, this.user, this)
  }

  get data(): StoredData {
    const raw = this.speicher.getItem('kydon.data.v1')
    if (this.cache[0] !== raw) this.cache = [raw, this.k.parseStoredData(JSON.parse(raw!)).data]
    return this.cache[1]!
  }

  private readonly target = {
    read: () => this.data,
    write: (next: StoredData) => this.put(next),
    switchPool: () => void this.put(this.k.emptyData()),
  }

  private put(next: StoredData): boolean {
    try {
      const raw = JSON.stringify(next)
      this.speicher.setItem('kydon.data.v1', raw)
      this.cache = [raw, next]
      return true
    } catch {
      return false
    }
  }

  /** Eine Handlung in der App: Löschmarken und Gedächtnis entstehen wie dort (`commitStore`). */
  act(fn: (d: StoredData) => StoredData) {
    const before = this.data
    this.put(this.k.keepMemory(before, this.k.markDeletions(before, fn(structuredClone(before)))))
  }

  edit(id: string, patch: (a: StoredAthlete) => Partial<StoredAthlete>) {
    this.act((d) => ({ ...d, athletes: d.athletes.map((a) => (a.id === id ? { ...a, ...patch(a) } : a)) }))
  }

  /** «Aus einer Sicherung zurückholen», ein ganzer Athlet: wie `restoreBackup`. */
  bringBack(athlete: StoredAthlete) {
    this.k.unmarkAthleteDeleted(athlete.id)
    this.act((d) => ({ ...d, athletes: [...d.athletes, { ...structuredClone(athlete), health: this.k.fromFile(athlete.health) }] }))
  }

  removeAthlete(id: string) {
    this.k.markAthleteDeleted(id)
    this.act((d) => {
      const athletes = d.athletes.filter((a) => a.id !== id)
      return { ...d, athletes, activeAthleteId: athletes.some((a) => a.id === d.activeAthleteId) ? d.activeAthleteId : athletes[0].id }
    })
  }

  sync() {
    return this.k.syncOnce(this.target)
  }

  /** Ein Konto meldet sich an diesem Gerät an, und sein Platz rückt nach, wie beim Start der App (`store/place.ts`). */
  async anmelden(user: string): Promise<Geraet> {
    const d = await Geraet.neu(this.server, null, user, this)
    if (!(await d.k.settlePlace())) throw new Error('Der Platz liess sich nicht einräumen')
    if (this.speicher.getItem('kydon.data.v1') == null) d.put(d.k.emptyData())
    d.k.openTabFor(user)
    return d
  }

  /** Der verschlüsselte Abgleich der Gesundheitsschicht, wie ihn das Gesundheitsprofil auslöst. */
  syncHealth(key: HealthKeys) {
    // Wer abgleicht, hat die Phrase eingegeben: der Schlüssel liegt danach auf dem Gerät.
    this.fenster.__schluessel = key
    return this.k.syncHealthOnce(() => this.data, key, (id, incoming) => {
      let changed = 0
      this.act((d) => ({ ...d, athletes: d.athletes.map((a) => {
        if (a.id !== id) return a
        const r = this.k.mergeHealth(a, incoming)
        changed += r.changed
        return r.athlete
      }) }))
      return changed
    })
  }

  decide(c: Parameters<Kern['resolveConflict']>[1], choice: Parameters<Kern['resolveConflict']>[2]) {
    return this.k.resolveConflict(this.target, c, choice)
  }

  get conflicts() {
    return this.k.readSyncBase()?.conflicts ?? []
  }

  athlete(id: string) {
    return this.data.athletes.find((a) => a.id === id)
  }
}

export const person = (id: string, name: string, extra: Partial<StoredAthlete> = {}): StoredAthlete => ({ ...blankStore().athletes[0], id, name, isSelf: id === 'athlete-1', createdAt: '2026-12-01T10:00:00.000Z', ...extra })
export const storeOf = (...athletes: StoredAthlete[]): StoredData => ({ ...blankStore(), athletes, activeAthleteId: athletes[0].id })
