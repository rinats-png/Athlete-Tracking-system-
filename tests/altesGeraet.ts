import { execFileSync } from 'node:child_process'
import { mkdtempSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect } from '@playwright/test'
import { build } from 'vite'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { AUSGELIEFERT, vorhanden } from './altKern'
import { stubSession } from './helpers'
import { Geraet, KernServer, Speicher } from './syncKern'
import { USER } from './syncServer'

/** Ein Gerät mit der ausgelieferten Fassung im Prüfprozess: ihr eigener Quelltext aus der Versionsgeschichte. */

interface Alt {
  syncOnce: (store: unknown, onPull: (a: StoredAthlete[]) => void, onSeries: (rows: unknown[]) => number) => Promise<{ ok: boolean; conflicts: string[] }>
  resolveWithLocal: (id: string) => Promise<boolean>
  mergeSeries: (a: StoredAthlete, rows: unknown[]) => { athlete: StoredAthlete; changed: number }
  emptyData: () => { athletes: StoredAthlete[]; activeAthleteId: string }
  parseStoredData: (raw: unknown) => { data: { athletes: StoredAthlete[]; activeAthleteId: string } | null }
}
const ROOT = path.resolve(import.meta.dirname, '..')
let code = ''
/** Einmal je Datei, in `beforeAll`. */
export async function baueAlteApp(): Promise<void> {
  if (code || !vorhanden(AUSGELIEFERT)) return
  const dir = mkdtempSync(path.join(tmpdir(), 'alt-lesen-'))
  execFileSync('tar', ['-x', '-C', dir], { input: execFileSync('git', ['archive', AUSGELIEFERT, 'src'], { cwd: ROOT, maxBuffer: 1 << 30 }) })
  symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'))
  writeFileSync(path.join(dir, 'eingang.ts'), `export { syncOnce, resolveWithLocal } from './src/lib/supabase/sync'
export { mergeSeries } from './src/lib/supabase/series'
export { emptyData, parseStoredData } from './src/lib/store/schema'`)
  const out = await build({
    root: dir, configFile: false, envFile: false, logLevel: 'error', publicDir: false,
    resolve: { alias: { '@': path.join(dir, 'src') } },
    define: { 'import.meta.env.VITE_SUPABASE_URL': '"https://kydon-pruefung-platzhalter.supabase.co"', 'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"platzhalter"', 'process.env.NODE_ENV': '"production"' },
    build: { write: false, minify: false, target: 'es2022', lib: { entry: path.join(dir, 'eingang.ts'), formats: ['iife'], name: 'KERN' }, rollupOptions: { output: { inlineDynamicImports: true } } },
  })
  const first = (Array.isArray(out) ? out[0] : out) as { output: { type: string; code?: string }[] }
  code = first.output.find((o) => o.type === 'chunk')!.code!.replaceAll('globalThis.localStorage', 'localStorage')
}

/** Ein Gerät mit der ausgelieferten Fassung. `vor` läuft vor jeder Anfrage: So geschieht dazwischen etwas anderswo. */
export class AltesGeraet {
  vor: ((method: string, url: string) => Promise<void> | void) | null = null
  readonly speicher = new Speicher()
  readonly k: Alt
  data: { athletes: StoredAthlete[]; activeAthleteId: string }
  constructor(private readonly server: KernServer) {
    this.speicher.setItem('kydon.auth', JSON.stringify(stubSession(undefined, USER)))
    this.speicher.setItem('kydon.device', `alt-${Math.random()}`)
    const fenster = Object.assign(new EventTarget(), { localStorage: this.speicher, location: { pathname: '/', origin: 'http://x', href: 'http://x/', hash: '' } })
    const fetch = async (input: string | { url: string }, init?: RequestInit) => {
      await this.vor?.((init?.method ?? 'GET').toUpperCase(), typeof input === 'string' ? input : input.url)
      return server.request(USER, input, init)
    }
    this.k = new Function('window', 'localStorage', 'sessionStorage', 'navigator', 'fetch', 'document', `${code}\n;return KERN`)(fenster, this.speicher, new Speicher(), { onLine: true, language: 'de' }, fetch, { visibilityState: 'visible', addEventListener: () => {} }) as Alt
    this.data = this.k.emptyData()
  }
  get ich() {
    return this.data.athletes.find((a) => a.id === 'athlete-1')!
  }
  get personen() {
    return this.data.athletes.map((a) => a.id)
  }
  edit(fn: (a: StoredAthlete) => Partial<StoredAthlete>, id = 'athlete-1') {
    this.put(this.data.athletes.map((a) => (a.id === id ? { ...a, ...fn(a) } : a)))
  }
  private put(athletes: StoredAthlete[]) {
    const read = this.k.parseStoredData(JSON.parse(JSON.stringify({ ...this.data, athletes }))).data
    if (!read) throw new Error('Bestand der älteren Fassung nicht lesbar')
    this.data = read
  }
  /** Wie `mergeAthletes` und `mergeSeriesRows` dort. */
  sync() {
    return this.k.syncOnce(
      this.data,
      (incoming) => {
        const leer = (a: StoredAthlete) => a.results.length === 0 && a.workouts.length === 0 && a.name === ''
        this.put([...this.data.athletes.filter((a) => !leer(a)), ...incoming])
        if (!this.data.athletes.some((a) => a.id === this.data.activeAthleteId)) this.data.activeAthleteId = this.data.athletes[0].id
      },
      (rows) => {
        let n = 0
        this.put(this.data.athletes.map((a) => { const r = this.k.mergeSeries(a, rows); n += r.changed; return r.athlete }))
        return n
      },
    )
  }
  /** Der Knopf «Diesen Bestand hochladen»; danach gleicht jene App ab. */
  async meinerGilt() {
    expect(await this.k.resolveWithLocal('athlete-1')).toBe(true)
    return this.sync()
  }
  /** Dasselbe Gerät mit der neuen Fassung. */
  async aktualisiert(): Promise<Geraet> {
    this.speicher.setItem('kydon.data.v1', JSON.stringify(this.data))
    const g = await Geraet.neu(this.server, null, USER, { user: USER, speicher: this.speicher, ablage: new Map(), fenster: {} } as unknown as Geraet)
    g.k.openTabFor(USER)
    g.k.claimStore(USER)
    return g
  }
}
