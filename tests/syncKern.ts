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
const SCHLUESSEL = '\0schluessel'

/** IndexedDB gibt es hier nicht: die Sicherungen liegen am Fenster des Geräts. */
const ohneIndexedDb: Plugin = {
  name: 'ablage-im-speicher',
  enforce: 'pre',
  resolveId: (id) => (/(^|\/)backup$/.test(id) ? ABLAGE : /(^|\/)healthKeyStore$/.test(id) ? SCHLUESSEL : null),
  load: (id) =>
    id === SCHLUESSEL
      ? `export const getHealthKey = async () => window.__schluessel ?? null
         export const putHealthKey = async () => true`
      : id !== ABLAGE
      ? null
      : `export const writeSnapshot = async (k, d) => { if (window.__seite?.zu) return new Promise(() => {}); if (window.__voll) return false; window.__ablage.set(k, structuredClone(d)); return true }
         export const readSnapshot = async (k) => window.__ablage.get(k) ?? null
         export const dropSnapshot = async (k) => { window.__ablage.delete(k) }
         export const dropBackup = async () => true
         export const backupNow = async () => true
         export const scheduleBackup = () => {}
         export const clearBackupNewer = () => {}
         export const isBackupNewer = async () => false
         export const onBackupNewer = () => () => {}
         export const recoverFromBackup = async () => null
         export const PARKED = 'parked:'
         export const isSlot = (key) => key === 'current'
         export const KEY = 'current'
         export const OWN = 'current:hier'
         export const isRecord = (value) => value != null && typeof value === 'object' && 'data' in value
         export const readSlots = (store, take) => { const r = store.get('current'); r.onsuccess = () => take(r.result === undefined ? [] : [['current', r.result]]) }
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

type Fabrik = (fenster: unknown, speicher: Storage, sitzung: Storage, navigator: unknown, fetch: unknown, document: undefined, setTimeout: unknown, setInterval: unknown) => Kern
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
    return new Function('window', 'localStorage', 'sessionStorage', 'navigator', 'fetch', 'document', 'setTimeout', 'setInterval', `${code}\n;return KERN`) as Fabrik
  })())
}

/** Ein Gerätespeicher mit Grenze, wie im Browser. */
export class Speicher implements Storage {
  private readonly m = new Map<string, string>()
  max = Infinity
  /** Nur dieser Schlüssel passt nicht mehr hinein. */
  gesperrt: string | null = null
  get length() {
    return this.m.size
  }
  getItem(k: string) {
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    let n = k.length + String(v).length
    for (const [key, value] of this.m) if (key !== k) n += key.length + value.length
    if (n > this.max || k === this.gesperrt) throw Object.assign(new Error('voll'), { name: 'QuotaExceededError' })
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

/**
 * Eine geöffnete Seite. `schritte`: nach so vielen Schreibvorgängen im
 * Gerätespeicher wird sie geschlossen. Danach schreibt und fragt sie nichts mehr,
 * auch wenn ihr Lauf im Prüfprozess noch weiterginge.
 */
export interface Seite { zu: boolean; schritte: number; beiZu: (() => void) | null }

/** Der Gerätespeicher, wie ihn EINE Seite sieht. */
function sicht(speicher: Speicher, seite: Seite): Storage {
  const schreiben = (was: 'setItem' | 'removeItem') => (k: string, v: string) => {
    if (seite.zu) return
    speicher[was](k, v)
    if (--seite.schritte > 0) return
    seite.zu = true
    seite.beiZu?.()
  }
  return new Proxy(speicher, {
    get(target, key) {
      if (key === 'setItem' || key === 'removeItem') return schreiben(key)
      const value = Reflect.get(target, key, target) as unknown
      return typeof value === 'function' ? (value as () => unknown).bind(target) : value
    },
  })
}

/**
 * Was mit der n-ten Anfrage eines Geräts geschieht. `stop*`: die Seite wird geschlossen, davor oder danach.
 * `stumm`: keine Antwort und kein Fehler; `stummNach`: angekommen, aber die Antwort kommt nie; `stockt`: sie bricht
 * mitten im Text ab, ohne zu enden. Alle drei hängen, bis die App selbst abbricht.
 */
export type Fehler = 'offline' | 'lost' | 'stop' | 'stopAfter' | 'stumm' | 'stummNach' | 'stockt' | number

/** Fristen ab einer halben Minute vergehen hier tausendmal so schnell. */
const eilig = (fn: () => void, ms = 0, ...rest: unknown[]) => setTimeout(fn, ms >= 30_000 ? ms / 1000 : ms, ...rest)
/**
 * Die Anmeldung frischt ihren Schlüssel alle 30 s auf, solange die Seite offen ist. Hier hielte dieser Takt jedes Gerät,
 * das je abgeglichen hat, bis zum Ende des Prüfprozesses im Speicher, je rund 5 MB: nach gut tausend Geräten war er voll.
 */
const keinTakt = () => 0
/**
 * So viele Anfragen stellt kein Lauf, der ein Ende findet. Fest: vier Durchgänge und das Nachlesen nach einem Widerruf.
 * Je Person, hier oder im Konto: höchstens ihr Dokument und ihre Zeilen, in jedem der vier Durchgänge. Gemessen ist ein
 * Durchgang: 250 Personen 506 Anfragen, 1050 Personen 2106.
 */
const HOECHSTENS = (personen: number) => 400 + 4 * 2 * personen
/** Hängt, bis jemand abbricht, wie `fetch` ohne Antwort. */
const haengt = (signal?: AbortSignal | null) =>
  new Promise<never>((_, reject) => signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true }))
/** Ein Anfang des Textes kommt, der Rest nie. */
async function stockt(answer: Response, signal?: AbortSignal | null): Promise<Response> {
  const text = await answer.text()
  const body = new ReadableStream({
    start(c) {
      c.enqueue(new TextEncoder().encode(text.slice(0, 1)))
      signal?.addEventListener('abort', () => c.error(new DOMException('aborted', 'AbortError')), { once: true })
    },
  })
  return new Response(body, { status: answer.status, headers: answer.headers })
}

export class KernServer extends FakeServer {
  /** Die Datenbank kennt `my_data_deleted_at` noch nicht. */
  ohneB = false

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
  /** Die Anfragen des laufenden Abgleichs, und die meisten, die einer je brauchte. */
  anfragen: string[] = []
  hoechstens = HOECHSTENS(0)
  static meiste = 0
  /** Wartet vor jeder Anfrage: so geschieht dazwischen etwas auf einem anderen Gerät. */
  vor: ((method: string, url: string) => Promise<void> | void) | null = null
  private cache: [string | null, StoredData | null] = [null, null]

  private constructor(
    readonly server: KernServer,
    readonly user: string,
    readonly speicher: Speicher,
    readonly ablage: Map<string, unknown>,
    readonly fenster: EventTarget & { __ablage: Map<string, unknown>; __voll?: boolean; __schluessel?: HealthKeys },
    readonly k: Kern,
    readonly seite: Seite,
    private readonly eigen: Storage,
  ) {}

  static async neu(server: KernServer, store: StoredData | null = null, user = USER, von?: Geraet): Promise<Geraet> {
    const speicher = von?.speicher ?? new Speicher()
    const ablage = von?.ablage ?? new Map<string, unknown>()
    const seite: Seite = { zu: false, schritte: Infinity, beiZu: null }
    const eigen = sicht(speicher, seite)
    const fenster = Object.assign(new EventTarget(), { __ablage: ablage, __seite: seite, __schluessel: von?.user === user ? von.fenster.__schluessel : undefined, localStorage: eigen, location: { pathname: '/', origin: 'http://x', href: 'http://x/', hash: '' } })
    const ref: { d?: Geraet } = {}
    const fetch = async (input: string | { url: string }, init?: RequestInit) => {
      const d = ref.d!
      const url = typeof input === 'string' ? input : input.url
      // Die Frage «wurde gelöscht?» (Migration B) wird beantwortet, aber nicht mitgezählt: Störungen und die
      // Startwerte in `sync-zufall` hängen an der Nummer der Anfrage. Die Löschfälle prüft `loeschen-zeitpunkt`.
      if (url.includes('/rpc/my_data_deleted_at')) return server.ohneB ? new Response('{"code":"PGRST202","message":"x"}', { status: 404, headers: { 'content-type': 'application/json' } }) : new Response(JSON.stringify(server.deletedAt ?? null), { status: 200, headers: { 'content-type': 'application/json' } })
      // Ebenso die Frage nach Aufgehobenem (Serverschutz, Stufe A), solange nichts da ist.
      if (url.includes('/athlete_series_held') && server.held.length === 0) return server.request(user, input, init)
      d.anfragen.push(`${init?.method ?? 'GET'} ${url.replace(/^https?:\/\/[^/]+/, '').slice(0, 160)}`)
      if (d.anfragen.length > d.hoechstens) throw new TypeError('fetch failed')
      if (d.vor && !seite.zu) await d.vor(init?.method ?? 'GET', url)
      const what = d.plan?.(d.n++, init?.method ?? 'GET', url)
      if (what === 'offline') throw new TypeError('fetch failed')
      if (what === 'stop' || seite.zu) return new Promise(() => {})
      if (what === 'stumm') return haengt(init?.signal)
      if (typeof what === 'number') return new Response('{"message":"x"}', { status: what, headers: { 'content-type': 'application/json' } })
      const answer = await server.request(user, input, init)
      if (what === 'lost') throw new TypeError('fetch failed')
      if (what === 'stummNach') return haengt(init?.signal)
      if (what === 'stockt') return stockt(answer, init?.signal)
      if (what === 'stopAfter' || seite.zu) return new Promise(() => {})
      return answer
    }
    speicher.setItem('kydon.auth', JSON.stringify(stubSession(undefined, user)))
    const k = (await kern())(fenster, eigen, new Speicher(), { onLine: true, language: 'de' }, fetch, undefined, eilig, keinTakt)
    // Wie beim Start der App, vor der ersten Eingabe.
    if (von) k.settleSyncBase(speicher.getItem('kydon.data.v1'))
    if (!von) speicher.setItem('kydon.data.v1', JSON.stringify(store ?? k.emptyData()))
    return (ref.d = new Geraet(server, user, speicher, ablage, fenster, k, seite, eigen))
  }

  /** Das Gerät lag so lange aus. Der Abgleich liest den Abstand an seinem letzten fertigen Lauf ab. */
  lagAus(tage: number) {
    const stand = JSON.parse(this.speicher.getItem('kydon.sync.v1')!)
    this.speicher.setItem('kydon.sync.v1', JSON.stringify({ ...stand, lastSyncedAt: new Date(Date.now() - tage * 86_400_000).toISOString() }))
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
      const raw = this.k.storedText(next)
      this.eigen.setItem('kydon.data.v1', raw)
      this.cache = [raw, next]
      return true
    } catch {
      return false
    }
  }

  /** Eine Handlung in der App: Löschmarken, Listen des Tagebuchs und Gedächtnis entstehen wie dort (`commitStore`). */
  act(fn: (d: StoredData) => StoredData) {
    const before = this.data
    this.put(this.k.keepMemory(before, this.k.trackDays(before, this.k.markDeletions(before, fn(structuredClone(before))), this.k.newId)))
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

  /** Ein Lauf. Findet er kein Ende, hört der Fall hier auf und nennt die letzten Anfragen, statt den Speicher zu füllen. */
  async sync() {
    this.anfragen = []
    this.hoechstens = HOECHSTENS(new Set([...(this.speicher.getItem('kydon.data.v1') ? this.data.athletes : []).map((a) => a.id), ...this.server.documents.map((d) => d.athlete_id)]).size)
    const report = await this.k.syncOnce(this.target)
    if (this.anfragen.length > this.hoechstens) throw new Error(`Der Abgleich kreist: über ${this.hoechstens} Anfragen in einem Lauf. Zuletzt:\n${this.anfragen.slice(-20).join('\n')}`)
    Geraet.meiste = Math.max(Geraet.meiste, this.anfragen.length)
    return report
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

  /** Die Antwort auf «Welcher Eintrag im Team bist du?». */
  binIch(athleteId: string | null) {
    return this.k.chooseSelf(this.target, athleteId)
  }

  get conflicts() {
    return this.k.readSyncBase()?.conflicts ?? []
  }

  athlete(id: string) {
    return this.data.athletes.find((a) => a.id === id)
  }
}

/** Wie in der App hat jede Person ihren eigenen Anlagezeitpunkt, hier fest aus Kennung und Name: An ihm erkennt der Abgleich sie wieder. */
const angelegt = (wer: string) => new Date(Date.parse('2026-12-01T10:00:00.000Z') + [...wer].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 59_999, 7)).toISOString()
export const person = (id: string, name: string, extra: Partial<StoredAthlete> = {}): StoredAthlete => ({ ...blankStore().athletes[0], id, name, isSelf: id === 'athlete-1', createdAt: angelegt(`${id}/${name}`), ...extra })
export const storeOf = (...athletes: StoredAthlete[]): StoredData => ({ ...blankStore(), athletes, activeAthleteId: athletes[0].id })
