import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { build, type Plugin } from 'vite'
import type { HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { stubSession } from './helpers'
import { Geraet, Speicher, type KernServer } from './syncKern'
import { USER } from './syncServer'

/**
 * Ein Gerät mit einer ÄLTEREN FASSUNG DER APP, gegen denselben nachgestellten
 * Server wie `syncKern.ts`: ihr eigener Quelltext aus der Versionsgeschichte,
 * nicht nachgeahmt. Nur die Gesundheitsschicht. Kein Prüffall.
 */

/** Der Stand, von dem dieser Umbau abzweigte (Bestand Version 42). */
export const AUSGELIEFERT = 'fcb5f5c8d1d10be606a51fbf25f8fc7e9154d06f'
const ROOT = path.resolve(import.meta.dirname, '..')

export function vorhanden(commit: string): boolean {
  try {
    execFileSync('git', ['cat-file', '-e', `${commit}^{commit}`], { cwd: ROOT, stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

type Health = StoredAthlete['health']
interface AltKern {
  syncHealthOnce: (store: unknown, key: HealthKeys, onMerge: (id: string, incoming: unknown[]) => number) => Promise<{ ok: boolean }>
  mergeHealth: (a: StoredAthlete, incoming: unknown[]) => { athlete: StoredAthlete; changed: number }
  grantConsent: (h: Health, c: string, at: string) => Health
  withdrawConsent: (h: Health, c: string, at: string) => Health
  hasConsent: (h: Health, c: string) => boolean
  shareCategory: (athleteId: string, c: string, h: Health, coachId: string) => Promise<{ ok: boolean }>
  parseStoredData: (raw: unknown) => { data: { athletes: StoredAthlete[] } | null }
  emptyData: () => { athletes: StoredAthlete[]; activeAthleteId: string }
}

const ohneIndexedDb: Plugin = {
  name: 'ohne-indexeddb',
  enforce: 'pre',
  resolveId: (id) => (/(^|\/)backup$/.test(id) ? '\0leer' : null),
  load: (id) => (id === '\0leer' ? 'export const getHealthKey = async () => null; export const putHealthKey = async () => true; export const clearHealthKeys = async () => true' : null),
}

const bundles = new Map<string, Promise<string>>()
const bundle = (commit: string) => {
  if (!bundles.has(commit)) bundles.set(commit, (async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'alt-'))
    execFileSync('tar', ['-x', '-C', dir], { input: execFileSync('git', ['archive', commit, 'src'], { cwd: ROOT, maxBuffer: 1 << 30 }) })
    mkdirSync(dir, { recursive: true })
    if (!existsSync(path.join(dir, 'node_modules'))) symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'))
    writeFileSync(path.join(dir, 'eingang.ts'), `export { syncHealthOnce } from './src/lib/supabase/healthSync'
export { mergeHealth } from './src/lib/health/sync'
export { grantConsent, withdrawConsent, hasConsent } from './src/domain/health'
export { shareCategory } from './src/lib/supabase/healthShare'
export { emptyData, parseStoredData } from './src/lib/store/schema'`)
    const out = await build({
      root: dir, configFile: false, envFile: false, logLevel: 'error', publicDir: false,
      resolve: { alias: { '@': path.join(dir, 'src') } },
      define: { 'import.meta.env.VITE_SUPABASE_URL': '"https://kydon-pruefung-platzhalter.supabase.co"', 'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"platzhalter"', 'process.env.NODE_ENV': '"production"' },
      plugins: [ohneIndexedDb],
      build: { write: false, minify: false, target: 'es2022', lib: { entry: path.join(dir, 'eingang.ts'), formats: ['iife'], name: 'KERN' }, rollupOptions: { output: { inlineDynamicImports: true } } },
    })
    const first = (Array.isArray(out) ? out[0] : out) as { output: { type: string; code?: string }[] }
    // Die Bibliothek nimmt den Gerätespeicher vom globalen Objekt; hier hat jedes Gerät seinen eigenen.
    return first.output.find((o) => o.type === 'chunk')!.code!.replaceAll('globalThis.localStorage', 'localStorage')
  })())
  return bundles.get(commit)!
}

export class AltGeraet {
  private constructor(readonly k: AltKern, private data: { athletes: StoredAthlete[]; activeAthleteId: string }, readonly id: string, private readonly server: KernServer, readonly speicher: Speicher) {}

  static async neu(server: KernServer, id = 'athlete-1', commit = AUSGELIEFERT): Promise<AltGeraet> {
    const speicher = new Speicher()
    speicher.setItem('kydon.auth', JSON.stringify(stubSession(undefined, USER)))
    speicher.setItem('kydon.device', `alt-${Math.random()}`)
    const fenster = Object.assign(new EventTarget(), { localStorage: speicher, location: { pathname: '/', origin: 'http://x', href: 'http://x/', hash: '' } })
    const fetch = (input: string | { url: string }, init?: RequestInit) => server.request(USER, input, init)
    const k = new Function('window', 'localStorage', 'sessionStorage', 'navigator', 'fetch', 'document', `${await bundle(commit)}\n;return KERN`)(fenster, speicher, new Speicher(), { onLine: true, language: 'de' }, fetch, { visibilityState: 'visible', addEventListener: () => {} }) as AltKern
    const data = k.emptyData()
    data.athletes[0].id = id
    return new AltGeraet(k, { ...data, activeAthleteId: id }, id, server, speicher)
  }

  /** Dieses Gerät bekommt die neue Fassung: derselbe Gerätespeicher, der Bestand noch in der alten Form. */
  async aktualisiert(): Promise<Geraet> {
    this.speicher.setItem('kydon.data.v1', JSON.stringify(this.data))
    const g = await Geraet.neu(this.server, null, USER, { user: USER, speicher: this.speicher, ablage: new Map(), fenster: {} } as unknown as Geraet)
    g.k.openTabFor(USER)
    g.k.claimStore(USER)
    return g
  }

  /** Der Gerätespeicher, wie ihn die neue Fassung im Browser vorfindet. */
  get ablage(): { store: unknown; extra: Record<string, string> } {
    const keys = ['kydon.device', 'kydon.health.sync.v1']
    return { store: structuredClone(this.data), extra: Object.fromEntries(keys.flatMap((k) => (this.speicher.getItem(k) == null ? [] : [[k, this.speicher.getItem(k)!]]))) }
  }

  get athlete(): StoredAthlete {
    return this.data.athletes[0]
  }
  changeAthlete(fn: (a: StoredAthlete) => StoredAthlete) {
    this.put(fn(this.data.athletes[0]))
  }
  get health(): Health {
    return this.data.athletes[0].health
  }
  /** Wie `updateHealth` dort. Danach steht der Bestand so da, wie er nach dem Neuladen gelesen würde. */
  change(fn: (h: Health) => Health, at = new Date().toISOString()) {
    this.put({ ...this.data.athletes[0], health: { ...fn(this.health), updatedAt: at } })
  }
  private put(a: StoredAthlete) {
    const read = this.k.parseStoredData(JSON.parse(JSON.stringify({ ...this.data, athletes: [a] }))).data
    if (!read) throw new Error('Bestand der älteren Fassung nicht lesbar')
    this.data = read as typeof this.data
  }
  sync(key: HealthKeys) {
    return this.k.syncHealthOnce(this.data, key, (id, incoming) => {
      if (id !== this.id) return 0
      const { athlete, changed } = this.k.mergeHealth(this.data.athletes[0], incoming)
      if (changed) this.put(athlete)
      return changed
    })
  }
}
