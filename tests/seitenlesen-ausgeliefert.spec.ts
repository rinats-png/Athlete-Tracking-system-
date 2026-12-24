import { execFileSync } from 'node:child_process'
import { mkdtempSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { build } from 'vite'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { AUSGELIEFERT, vorhanden } from './altKern'
import { stubSession } from './helpers'
import { Geraet, KernServer, Speicher, person, storeOf } from './syncKern'
import { USER, workout } from './syncServer'

/**
 * Was die ausgelieferte Fassung beim Lesen auslässt, und was danach mit der neuen App geschieht. Ihr eigener Quelltext
 * aus der Versionsgeschichte, gegen eine NACHBILDUNG des Servers, die höchstens 1000 Zeilen je Antwort gibt: keine Abnahme.
 */
test.skip(!vorhanden(AUSGELIEFERT), 'die ältere Fassung fehlt in dieser Kopie der Versionsgeschichte')
test.beforeEach(() => test.setTimeout(170_000))

interface Alt {
  syncOnce: (store: unknown, onPull: (a: StoredAthlete[]) => void, onSeries: (rows: unknown[]) => number) => Promise<{ ok: boolean; conflicts: string[] }>
  resolveWithLocal: (id: string) => Promise<boolean>
  mergeSeries: (a: StoredAthlete, rows: unknown[]) => { athlete: StoredAthlete; changed: number }
  emptyData: () => { athletes: StoredAthlete[]; activeAthleteId: string }
  parseStoredData: (raw: unknown) => { data: { athletes: StoredAthlete[]; activeAthleteId: string } | null }
}
const ROOT = path.resolve(import.meta.dirname, '..')
let code = ''
test.beforeAll(async () => {
  test.setTimeout(170_000)
  if (!vorhanden(AUSGELIEFERT)) return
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
})

/** Ein Gerät mit der ausgelieferten Fassung. `vor` läuft vor jeder Anfrage: So geschieht dazwischen etwas anderswo. */
class AltesGeraet {
  vor: ((method: string, url: string) => Promise<void> | void) | null = null
  private readonly speicher = new Speicher()
  private readonly k: Alt
  private data: { athletes: StoredAthlete[]; activeAthleteId: string }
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

/** Als hätte eine alte Fassung die Dokumente geschrieben: Neuere fasst sie nicht an. */
const vonAlterFassung = (s: KernServer) => { for (const d of s.documents) d.schema_version = 42 }
const viele = (n: number) => Array.from({ length: n }, (_, i) => workout(`w-${String(i).padStart(4, '0')}`, `Training ${i}`))
const titel = (a: StoredAthlete, id: string) => a.workouts.find((w) => w.id === id)?.title
const imKonto = (s: KernServer, id: string) => s.series.filter((r) => r.entry_id === id && !r.deleted_at).map((r) => (r.payload as { title: string }).title)

for (const n of [600, 1200])
  test(`ausgeliefert, neues Gerät, ${n} Trainings im Konto: es sieht höchstens 1000; mit der neuen App ist alles da`, async () => {
    const server = new KernServer()
    server.consentOf(USER, true)
    const quelle = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', { workouts: viele(n) })))
    expect(await quelle.sync()).toMatchObject({ ok: true })
    vonAlterFassung(server)
    const alt = new AltesGeraet(server)
    // Kein Lauf meldet einen Fehler, und der zweite holt nichts nach.
    for (let i = 0; i < 2; i++) {
      expect(await alt.sync()).toMatchObject({ reason: null })
      expect(alt.ich.workouts).toHaveLength(Math.min(n, 1000))
    }
    const neu = await alt.aktualisiert()
    await neu.sync()
    await neu.sync()
    expect([neu.athlete('athlete-1')!.workouts.length, neu.conflicts.length, server.series.filter((x) => !x.deleted_at).length], 'mit der neuen App ist alles da').toEqual([n, 0, n])
  })

for (const [name, spaeter] of [['unberührt', false], ['danach hier geändert', true]] as const)
  test(`ausgeliefert, dann aktualisiert: eine Änderung, die zwischen Lesen und Merken kam, wird nicht still überschrieben (${name})`, async () => {
    const server = new KernServer()
    server.consentOf(USER, true)
    const alt = new AltesGeraet(server)
    alt.edit(() => ({ name: 'Ich', workouts: [workout('x', 'Alt')] }) as never)
    await alt.sync()
    const andere = await Geraet.neu(server)
    await andere.sync()
    alt.edit((a) => ({ workouts: [...a.workouts, workout('y', 'Neu')] }))
    let gelesen = false
    let fertig = false
    alt.vor = async (method, url) => {
      if (fertig || !url.includes('athlete_series')) return
      if (method === 'GET' && !gelesen) { gelesen = true; return }
      fertig = true
      andere.edit('athlete-1', (a) => ({ workouts: [...a.workouts.map((w) => (w.id === 'x' ? { ...w, title: 'Dort', updatedAt: new Date(Date.now() + 1000).toISOString() } : w)), workout('z', 'Dort neu')] }))
      await andere.sync()
    }
    expect(await alt.sync()).toMatchObject({ ok: true })
    alt.vor = null
    await alt.sync()
    await alt.sync()
    expect(fertig, 'Ausgangslage: die Änderung kam mitten im Lauf').toBe(true)
    expect([titel(alt.ich, 'x'), titel(alt.ich, 'z')], 'Ausgangslage: die alte App erfährt nie davon').toEqual(['Alt', undefined])
    expect([imKonto(server, 'x'), imKonto(server, 'z')]).toEqual([['Dort'], ['Dort neu']])
    if (spaeter) alt.edit((a) => ({ workouts: a.workouts.map((w) => (w.id === 'x' ? { ...w, title: 'Hier', updatedAt: new Date(Date.now() + 5000).toISOString() } : w)) }))
    const neu = await alt.aktualisiert()
    await neu.sync()
    await neu.sync()
    expect(titel(neu.athlete('athlete-1')!, 'z')).toBe('Dort neu')
    expect(imKonto(server, 'x'), 'ohne Antwort bleibt es im Konto').toEqual(['Dort'])
    expect(spaeter ? neu.conflicts.map((c) => c.id) : [], 'haben beide geändert, wird gefragt').toEqual(spaeter ? ['x'] : [])
  })

test('ausgeliefert, 1100 Personen im Konto: es sieht höchstens 1000', async () => {
  const server = new KernServer()
  server.consentOf(USER, true)
  const quelle = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich'), person('u-0000', 'P0')))
  await quelle.sync()
  // Weitere Personen gleich im Konto angelegt: Einzeln gesendet wären es über tausend Anfragen.
  const vorlage = server.documents.find((d) => d.athlete_id === 'u-0000')!
  for (let i = 1; i < 1099; i++) {
    const id = `u-${String(i).padStart(4, '0')}`
    server.documents.push({ ...structuredClone(vorlage), athlete_id: id, document: { ...(vorlage.document as object), id, name: `P${i}` }, revision: (vorlage.revision as number) + i })
  }
  vonAlterFassung(server)
  const alt = new AltesGeraet(server)
  // Eine fällt aus: Die Antwort ist auf 1000 begrenzt, und die alte App liest nicht weiter.
  for (let i = 0; i < 2; i++) expect(await alt.sync()).toMatchObject({ ok: true })
  expect(alt.personen).toHaveLength(1000)
})

/** Ein Bestand, wie ihn jemand nach einem halben Jahr hat: 200 Einträge aller vier Arten. */
const tag = (i: number, w: Partial<StoredAthlete['diary'][number]> = {}) => ({ id: `d-${i}`, day: new Date(Date.UTC(2026, 5, 1 + i)).toISOString().slice(0, 10), weightKg: 70 + (i % 5), sleepHours: 7, sleepQuality: null, energy: 3, stress: null, soreness: null, steps: 5000 + i, adherence: null, sessions: [], note: '', createdAt: '2026-06-01T08:00:00.000Z', updatedAt: '2026-06-01T08:00:00.000Z', ...w })
const jetzt = (plus = 0) => new Date(Date.now() + plus).toISOString()
const bestand = (von: number, bis: number): Partial<StoredAthlete> => ({ diary: Array.from({ length: bis - von }, (_, i) => tag(von + i)), workouts: Array.from({ length: bis - von }, (_, i) => workout(`t-${von + i}`, `Training ${von + i}`)) }) as never
const dazu = (x: Partial<StoredAthlete>) => (a: StoredAthlete) => ({ name: 'Ich', diary: [...a.diary, ...(x.diary ?? [])], workouts: [...a.workouts, ...(x.workouts ?? [])] }) as never
const einTag = (id: string, w: Record<string, unknown>) => (a: StoredAthlete) => ({ diary: a.diary.map((e) => (e.id === id ? { ...e, ...w, updatedAt: jetzt(5000) } : e)) }) as never

test('ausgeliefert, dann aktualisiert: 200 Einträge, ein Gerät, seit dem letzten Abgleich vier geändert: keine einzige Frage, alles gilt', async () => {
  const server = new KernServer()
  server.consentOf(USER, true)
  const alt = new AltesGeraet(server)
  alt.edit(dazu(bestand(0, 100)))
  for (let i = 0; i < 2; i++) expect(await alt.sync()).toMatchObject({ ok: true })
  expect(server.series.filter((r) => !r.deleted_at)).toHaveLength(200)
  alt.edit(einTag('d-1', { weightKg: 60 }))
  alt.edit(einTag('d-2', { weightKg: null }))
  alt.edit(einTag('d-3', { note: 'neu' }))
  alt.edit((a) => ({ workouts: a.workouts.map((w) => (w.id === 't-4' ? { ...w, title: 'Umbenannt', updatedAt: jetzt(5000) } : w)) }))
  const neu = await alt.aktualisiert()
  expect(await neu.sync()).toMatchObject({ ok: true, conflicts: [] })
  const dort = new Map(server.series.map((r) => [r.entry_id, r.payload as Record<string, unknown>]))
  expect([dort.get('d-1')!.weightKg, dort.get('d-2')!.weightKg, dort.get('d-3')!.note, dort.get('t-4')!.title]).toEqual([60, null, 'neu', 'Umbenannt'])
})

test('ausgeliefert, dann aktualisiert: zwei Geräte mit zusammen 200 Einträgen, beide abgeglichen: auf beiden keine Frage', async () => {
  const server = new KernServer()
  server.consentOf(USER, true)
  const a = new AltesGeraet(server)
  const b = new AltesGeraet(server)
  a.edit(dazu(bestand(0, 50)))
  await a.sync()
  await b.sync()
  b.edit(dazu(bestand(50, 100)))
  for (const d of [b, a, b]) await d.sync()
  // Danach trägt B an zehn Tagen etwas nach, das A noch nicht geholt hat: für A neu, nichts zu fragen.
  for (let i = 0; i < 10; i++) b.edit(einTag(`d-${i}`, { note: 'nachgetragen' }))
  await b.sync()
  for (const d of [a, b]) {
    const neu = await d.aktualisiert()
    expect(await neu.sync()).toMatchObject({ ok: true, conflicts: [] })
    expect(neu.athlete('athlete-1')!.diary.filter((e) => e.note === 'nachgetragen')).toHaveLength(10)
  }
  expect(server.series.filter((r) => !r.deleted_at)).toHaveLength(200)
})

/**
 * Seit dem letzten Abgleich hier an einem Tag geändert, den zuletzt das andere Gerät schrieb. Ob dieses Gerät dessen Stand
 * kannte, hat die alte App nicht hinterlassen. Still zurückkommen darf das Geleerte nicht, still verschwinden auch nichts.
 */
for (const [was, hier, feld, erwartet] of [
  ['geleert', { weightKg: null }, 'weightKg', null],
  ['geändert', { weightKg: 60 }, 'weightKg', 60],
  ['ergänzt', { note: 'hier' }, 'note', 'hier'],
] as const)
  for (const dortNeu of [false, true])
    test(`ausgeliefert, dann aktualisiert: hier an einem fremden Tag ein Feld ${was}${dortNeu ? ', dort seither ein anderes ergänzt' : ''}: was strittig ist, wird gefragt, und «hier» gilt`, async () => {
      const server = new KernServer()
      server.consentOf(USER, true)
      const andere = new AltesGeraet(server)
      andere.edit(dazu({ diary: [tag(1), tag(2)] } as never))
      await andere.sync()
      const alt = new AltesGeraet(server)
      for (let i = 0; i < 2; i++) await alt.sync()
      expect(alt.ich.diary).toHaveLength(2)
      if (dortNeu) {
        andere.edit(einTag('d-1', { soreness: 2 }))
        await andere.sync()
      }
      alt.edit(einTag('d-1', hier))
      const neu = await alt.aktualisiert()
      await neu.sync()
      const lies = () => neu.athlete('athlete-1')!.diary.find((e) => e.id === 'd-1') as unknown as Record<string, unknown>
      expect(lies()[feld] || null, 'die eigene Eingabe steht noch hier').toBe(erwartet)
      // Ob hier jemand auch das dort Ergänzte geleert hatte, ist nicht bekannt: Es steht mit in der Frage.
      // Wo dort nichts steht und nichts geleert wurde, ist an der eigenen Eingabe nichts strittig.
      const strittig = [...(was === 'ergänzt' ? [] : [feld]), ...(dortNeu ? ['soreness'] : [])].sort()
      expect(neu.conflicts.map((c) => [c.id, [...c.fields].sort()])).toEqual(strittig.length > 0 ? [['d-1', strittig]] : [])
      if (strittig.length > 0) await neu.decide(neu.conflicts[0], 'mine')
      expect(await neu.sync()).toMatchObject({ ok: true, conflicts: [] })
      const dort = server.series.find((r) => r.entry_id === 'd-1')!.payload as Record<string, unknown>
      expect([dort[feld] || null, dort.soreness]).toEqual([erwartet, null])
    })

test('ausgeliefert, dann aktualisiert: drüben geleert, hier nie gesehen und unberührt: es wird gefragt, statt es still zurückzuholen', async () => {
  const server = new KernServer()
  server.consentOf(USER, true)
  const andere = new AltesGeraet(server)
  andere.edit(dazu({ diary: [tag(1), tag(2)] } as never))
  await andere.sync()
  const alt = new AltesGeraet(server)
  for (let i = 0; i < 2; i++) await alt.sync()
  andere.edit(einTag('d-1', { weightKg: null }))
  await andere.sync()
  const neu = await alt.aktualisiert()
  await neu.sync()
  expect(neu.conflicts.map((c) => [c.id, c.fields])).toEqual([['d-1', ['weightKg']]])
  const listen = (server.series.find((r) => r.entry_id === 'd-1')!.payload as { felder: Record<string, { live: { v: unknown }[] }> }).felder
  expect(listen.weightKg.live.some((e) => e.v === null), 'das Geleerte gilt weiter, neben dem Hiesigen').toBe(true)
})

/** Zur Kenntnis, kein Fehler der neuen App: Die alte sendet das Löschen nie und vermerkt es nicht. */
test('ausgeliefert, dort gelöscht, dann aktualisiert: der Eintrag ist wieder da, denn nichts belegt, dass er gelöscht wurde', async () => {
  const server = new KernServer()
  server.consentOf(USER, true)
  const alt = new AltesGeraet(server)
  alt.edit(dazu(bestand(0, 3)))
  await alt.sync()
  alt.edit((a) => ({ workouts: a.workouts.filter((w) => w.id !== 't-1') }))
  for (let i = 0; i < 2; i++) await alt.sync()
  expect(alt.ich.workouts.map((w) => w.id)).toEqual(['t-0', 't-2'])
  expect(imKonto(server, 't-1'), 'im Konto steht er noch').toEqual(['Training 1'])
  const neu = await alt.aktualisiert()
  await neu.sync()
  expect(neu.athlete('athlete-1')!.workouts.map((w) => w.id).sort()).toEqual(['t-0', 't-1', 't-2'])
})

/** Bekannter Rest, nur am Server zu lösen: Die alte Fassung schreibt ohne Bedingung über alles, auch über Ungelesenes. */
test('ausgeliefert, daneben die neue App: die alte überschreibt keine Zeile, deren neue Fassung sie nie geholt hat', async () => {
  test.fail()
  const server = new KernServer()
  server.consentOf(USER, true)
  const alt = new AltesGeraet(server)
  alt.edit(() => ({ name: 'Ich', workouts: [workout('x', 'Alt')] }) as never)
  await alt.sync()
  const neu = await Geraet.neu(server)
  await neu.sync()
  neu.edit('athlete-1', (a) => ({ workouts: a.workouts.map((w) => ({ ...w, title: 'Mit der neuen App geändert', updatedAt: new Date().toISOString() })) }))
  await neu.sync()
  expect(imKonto(server, 'x')).toEqual(['Mit der neuen App geändert'])
  // Ohne Netz im alten Gerät geändert: Es sendet, bevor es die andere Fassung kennt, oder nimmt sie nach der Uhr nicht an.
  alt.edit((a) => ({ workouts: a.workouts.map((w) => ({ ...w, title: 'Hier geändert', updatedAt: new Date(Date.now() + 60_000).toISOString() })) }))
  await alt.sync()
  for (let i = 0; i < 2; i++) await neu.sync()
  expect(titel(neu.athlete('athlete-1')!, 'x') === 'Mit der neuen App geändert' || neu.conflicts.length > 0, 'die Änderung der neuen App steht noch da oder in einer Frage').toBe(true)
})

/*
 * «Diesen Bestand hochladen» vermerkt den Zeitstempel des Servers als gesehen, ohne dessen Stand je geholt zu haben. Kommt das
 * Schreiben danach nicht an (Serverschutz Stufe A, oder kein Netz), hält der Vermerk trotzdem.
 */
const koerper = (bodyWeightKg: number, id = 'k1') => ({ id, measuredOn: '2026-12-01', bodyWeightKg, bodyFatPercent: null, restingHr: null, createdAt: '2026-12-01T10:00:00.000Z' })
const gewicht = (list: unknown) => (list as { id: string; bodyWeightKg: number }[]).find((b) => b.id === 'k1')?.bodyWeightKg
async function altUndNeu() {
  const server = new KernServer()
  server.consentOf(USER, true)
  const alt = new AltesGeraet(server)
  alt.edit(() => ({ name: 'Ich', biometrics: [koerper(80)] }) as never)
  for (let i = 0; i < 2; i++) expect(await alt.sync()).toMatchObject({ ok: true })
  const neu = await Geraet.neu(server)
  await neu.sync()
  neu.edit('athlete-1', (a) => ({ biometrics: a.biometrics.map((b) => ({ ...b, bodyWeightKg: 77 })) }))
  expect(await neu.sync()).toMatchObject({ ok: true })
  server.skipsStale = true
  const dort = () => gewicht((server.documents[0].document as { biometrics: unknown }).biometrics)
  expect(dort()).toBe(77)
  return { server, alt, neu, dort }
}

for (const lage of ['ohne Knopf', 'mit Knopf', 'dreimal Knopf', 'mit Knopf, dann kein Netz', 'mit Knopf, danach schreibt das andere Gerät'])
  test(`ausgeliefert, anderswo Gewicht 80 → 77, ${lage}, dann aktualisiert: 77 bleibt, und es wird gefragt`, async () => {
    const { server, alt, neu, dort } = await altUndNeu()
    alt.edit((a) => ({ biometrics: [...a.biometrics, koerper(81, 'k2')] }) as never)
    expect((await alt.sync()).conflicts).toEqual(['athlete-1'])
    if (lage.includes('kein Netz')) {
      alt.vor = (method) => { if (method === 'PATCH') throw new TypeError('fetch failed') }
      await alt.meinerGilt().catch(() => null)
      alt.vor = null
    } else if (lage !== 'ohne Knopf') for (let i = 0; i < (lage.startsWith('dreimal') ? 3 : 1); i++) expect((await alt.meinerGilt()).conflicts).toEqual(['athlete-1'])
    if (lage.includes('danach')) {
      neu.edit('athlete-1', () => ({ notes: 'später' }))
      await neu.sync()
    }
    const g = await alt.aktualisiert()
    for (const d of [g, neu, g, neu]) await d.sync()
    expect([dort(), gewicht(neu.athlete('athlete-1')!.biometrics)], 'der neuere Wert').toEqual([77, 77])
    expect(g.conflicts.map((c) => [c.area, c.id]), 'gefragt wird genau danach').toEqual([['biometrics', '2026-12-01']])
    expect(neu.athlete('athlete-1')!.biometrics.map((b) => b.id).sort(), 'die ungesendete Messung kommt an').toEqual(['k1', 'k2'])
    expect(server.documents).toHaveLength(1)
  })

test('ausgeliefert, zuletzt selbst geschrieben, dann ohne Netz geändert und aktualisiert: die Änderung gilt ohne Frage', async () => {
  const server = new KernServer()
  server.consentOf(USER, true)
  const alt = new AltesGeraet(server)
  // Eine eigene Kennung: Unter «athlete-1» steht auf einem frischen Gerät schon der leere Platzhalter.
  alt.edit(() => ({ id: 'p2', name: 'Ich', biometrics: [koerper(80)] }) as never)
  await alt.sync()
  // Ein zweites altes Gerät holt den Bestand nur: Auch seine spätere Änderung gilt.
  const zweites = new AltesGeraet(server)
  await zweites.sync()
  expect(zweites.personen).toContain('p2')
  zweites.edit(() => ({ biometrics: [koerper(79)] }) as never, 'p2')
  const g = await zweites.aktualisiert()
  expect(await g.sync()).toMatchObject({ ok: true, conflicts: [] })
  expect(gewicht((server.documents.find((d) => d.athlete_id === 'p2')!.document as { biometrics: unknown }).biometrics)).toBe(79)
})
