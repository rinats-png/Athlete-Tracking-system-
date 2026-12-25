import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { build } from 'vite'
import { eingewilligt, rpc } from './gesundheitsserver'
import { emptyData, parseStoredData } from '../src/lib/store/schema'
import { HEALTH_CONSENT_VERSION } from '../src/lib/store/schema'
import { buildDemoData } from '../src/data/demoSeed'
import { grantConsent, hasConsent, withdrawConsent } from '../src/domain/health'

/**
 * Dritte Prüfung der Sofortkorrektur: falsch gehende Uhren, Gleichzeitigkeit, Umwege der Zugehörigkeit (docs/sprint/FREMDPRUEFUNG-SOFORTKORREKTUR.md).
 * Alle Angaben sind erfunden, der Server ist nachgestellt.
 *
 * `test.fail` heisst hier: Der Fall beschreibt, was gelten sollte, und das
 * Produkt erfüllt es heute nicht. Wird es behoben, fällt die Markierung weg.
 */

const AT = '2026-12-01T08:00:00.000Z'
const beschwerde = (id: string) => ({ id, day: '2026-12-01', items: [], note: 'erfunden', createdAt: AT, updatedAt: AT })
const erlaubnis = (category: string) => ({ category, grantedAt: AT, withdrawnAt: null, version: HEALTH_CONSENT_VERSION })

type Zeile = Record<string, any>

/** Tabellen im Speicher mit genau den Abfragen, die der Abgleich stellt. */
function server(ich: string) {
  const tabellen: Record<string, Zeile[]> = { athlete_documents: [], athlete_series: [], health_entries: [], health_shares: [], accounts: [{ id: ich }], sensitive_consents: eingewilligt(ich), shared_checkins: [] }
  const zugriffe: string[] = []
  const schluessel: Record<string, string[]> = { athlete_documents: ['owner_id', 'athlete_id'], athlete_series: ['owner_id', 'athlete_id', 'kind', 'entry_id'], health_entries: ['owner_id', 'athlete_id', 'entry_id'], accounts: ['id'], shared_checkins: ['owner_id', 'day'] }
  const s = {
    ich,
    pool: null as string | null,
    tabellen,
    zugriffe,
    auth: { getUser: async () => ({ data: { user: { id: s.ich } } }) },
    rpc: (name?: string, werte?: Zeile) => rpc(s as never, name, werte),
    from(name: string) {
      zugriffe.push(name)
      const filter: ((z: Zeile) => boolean)[] = []
      let tun: () => Zeile[] = () => tabellen[name].filter((z) => filter.every((f) => f(z)))
      let eine = false
      let grenze = Infinity
      const uhr = () => new Date().toISOString()
      const legen = (z: Zeile) => {
        const neu: Zeile = { ...z, updated_at: uhr() }
        const i = tabellen[name].findIndex((a) => schluessel[name].every((k) => a[k] === z[k]))
        if (i >= 0) tabellen[name][i] = { ...tabellen[name][i], ...neu }
        else tabellen[name].push(neu)
        return neu
      }
      const q: any = {
        select: () => q,
        eq: (k: string, v: unknown) => (filter.push((z) => z[k] === v), q),
        is: (k: string, v: unknown) => (filter.push((z) => (z[k] ?? null) === v), q),
        gt: (k: string, v: string) => (filter.push((z) => z[k] > v), q),
        order: () => q,
        limit: (n: number) => ((grenze = n), q),
        maybeSingle: () => ((eine = true), q),
        insert: (z: Zeile) => ((tun = () => [legen(z)]), q),
        upsert: (z: Zeile[]) => ((tun = () => z.map(legen)), q),
        update: (z: Zeile) => {
          tun = () => tabellen[name].filter((a) => filter.every((f) => f(a))).map((a) => Object.assign(a, z, { updated_at: uhr() }))
          return q
        },
        delete: () => {
          tun = () => ((tabellen[name] = tabellen[name].filter((a) => !filter.every((f) => f(a)))), [])
          return q
        },
        then: (fertig: (v: unknown) => void) => {
          const r = tun().slice(0, grenze)
          fertig({ data: eine ? (r[0] ?? null) : r, error: null })
        },
      }
      return q
    },
  }
  return s
}

type Module = typeof import('../src/lib/supabase/healthSync') & typeof import('../src/lib/supabase/sync') & typeof import('../src/lib/health/crypto') & typeof import('../src/lib/store/localStore') & typeof import('../src/lib/store/quarantine') & typeof import('../src/lib/store/storeOwner') & typeof import('../src/lib/store/teamOrigin') & typeof import('../src/lib/supabase/checkinShare') & typeof import('../src/lib/supabase/storeClaim')

let modul: Module
let speicher: Map<string, string>

/** Der echte Code aus src; nur ./client ist ersetzt. */
test.beforeAll(async () => {
  const root = path.resolve(import.meta.dirname, '..')
  const dir = mkdtempSync(path.join(tmpdir(), 'drittpruefung-'))
  const eingang = path.join(dir, 'eingang.ts')
  const aus = (p: string) => `export * from ${JSON.stringify(path.join(root, 'src/lib', p))}\n`
  writeFileSync(eingang, ['supabase/healthSync.ts', 'supabase/sync.ts', 'health/crypto.ts', 'store/localStore.ts', 'store/quarantine.ts', 'store/storeOwner.ts', 'store/teamOrigin.ts', 'supabase/checkinShare.ts', 'supabase/storeClaim.ts'].map(aus).join(''))
  await build({
    root, configFile: false, envFile: false, logLevel: 'error', publicDir: false,
    define: { __APP_VERSION__: '"pruefung"' },
    resolve: { alias: { '@': path.join(root, 'src') } },
    plugins: [{ name: 'server', enforce: 'pre', resolveId: (id) => (id === './client' ? '\0server' : null), load: (id) => (id === '\0server' ? 'export const isSupabaseConfigured = () => true; export const getSupabase = async () => globalThis.__server' : null) }],
    build: { outDir: path.join(dir, 'aus'), emptyOutDir: true, minify: false, lib: { entry: eingang, formats: ['es'], fileName: () => 'm.mjs' } },
  })
  modul = await import(path.join(dir, 'aus/m.mjs'))
})

test.beforeEach(() => {
  speicher = new Map([['kydon.device', 'dieses']])
  Object.assign(globalThis, {
    localStorage: { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, v: string) => void speicher.set(k, v), removeItem: (k: string) => void speicher.delete(k) },
  })
})

const stelle = (s: ReturnType<typeof server>) => Object.assign(globalThis, { __server: s })

function bestand() {
  const d = emptyData()
  const a = d.athletes[0]
  a.name = 'Person A'
  a.notes = 'Notiz A'
  a.profile.onboardingCompletedAt = AT
  a.health.consents = [erlaubnis('symptoms')] as never
  a.health.symptoms = [beschwerde('s-a')] as never
  a.health.updatedAt = AT
  return d
}
const schluessel = async (phrase: string) => (await modul.deriveKey(phrase, modul.newSalt()))!

const lege = (d: unknown) => speicher.set('kydon.data.v1', JSON.stringify(d))
/** Wie signOut und AccountPanel: Vermerk, dann Stand weg. */
const abmelden = (me: string) => {
  modul.noteSignedOut(me, modul.readSyncState().pool)
  modul.clearSyncState()
}
const anmelden = (me: string) => modul.noteSignedIn(me, modul.readSyncState().pool)

const MIN = 60_000
const uhr = (versatzMin: number) => new Date(Date.now() + versatzMin * MIN).toISOString()
const warten = () => new Promise((r) => setTimeout(r, 5))

/** Ein Gerät mit eigenem Speicher, eigenem Bestand und eigener Uhr. */
async function geraet(name: string, key: any, versatz = 0) {
  const { mergeHealth } = await import('../src/lib/health/sync')
  const eigen = new Map([['kydon.device', name], ['kydon.store.owner', JSON.stringify({ id: 'a', proven: true })]])
  const g = {
    d: bestand(),
    get health() { return g.d.athletes[0].health },
    set health(h) { g.d = { ...g.d, athletes: [{ ...g.d.athletes[0], health: h }] } },
    erteilen: (k: any) => { g.health = { ...grantConsent(g.health, k, uhr(versatz)), updatedAt: uhr(versatz) } },
    widerrufen: (k: any) => { g.health = { ...withdrawConsent(g.health, k, uhr(versatz)), updatedAt: uhr(versatz) } },
    abgleich: async () => {
      speicher = eigen
      const r = await modul.syncHealthOnce(g.d, key, (_id: string, rein: any[]) => {
        const m = mergeHealth(g.d.athletes[0], rein)
        g.d = { ...g.d, athletes: [m.athlete] }
        return m.changed
      })
      await warten()
      return r
    },
  }
  return g
}
const aufServer = async (s: ReturnType<typeof server>, key: any) => {
  const id = await modul.opaqueId(key, 'meta')
  return ((await modul.decryptJson(key, s.tabellen.health_entries.find((z) => z.entry_id === id)!.payload)) as any).d
}

test.describe('Falsch gehende Uhr', () => {
  for (const [eins, zwei] of [[60, 0], [-60, 0], [0, -60], [0, 60]]) {
    test(`Widerruf einer bekannten Erteilung hält: Uhr erteilend ${eins}, widerrufend ${zwei} min`, async () => {
      const s = server('a')
      stelle(s)
      const key = await schluessel('A')
      const a = await geraet('eins', key, eins)
      const b = await geraet('zwei', key, zwei)
      a.erteilen('lab')
      await a.abgleich()
      await b.abgleich()
      expect(hasConsent(b.health, 'lab')).toBe(true)
      b.widerrufen('lab')
      for (let i = 0; i < 2; i++) for (const g of [a, b]) await g.abgleich()
      expect([hasConsent(a.health, 'lab'), hasConsent(b.health, 'lab'), hasConsent(await aufServer(s, key), 'lab')]).toEqual([false, false, false])
    })
  }

  test('eine noch unbekannte Erteilung mit vorgehender Uhr hebt den späteren Widerruf nicht auf', async () => {
    const s = server('a')
    stelle(s)
    const key = await schluessel('A')
    const a = await geraet('eins', key, 60)
    const b = await geraet('zwei', key)
    a.erteilen('symptoms')
    await warten()
    b.widerrufen('symptoms')
    await b.abgleich()
    await a.abgleich()
    await b.abgleich()
    expect(hasConsent(b.health, 'symptoms')).toBe(false)
  })

  test('nach einem Widerruf mit vorgehender Uhr lässt sich wieder einwilligen', async () => {
    const s = server('a')
    stelle(s)
    const key = await schluessel('A')
    const a = await geraet('eins', key, 60 * 24 * 365)
    const b = await geraet('zwei', key)
    a.widerrufen('symptoms')
    await a.abgleich()
    await b.abgleich()
    expect(hasConsent(b.health, 'symptoms')).toBe(false)
    b.erteilen('symptoms')
    await b.abgleich()
    expect(hasConsent(b.health, 'symptoms')).toBe(true)
  })
})

test.describe('Gleichzeitig', () => {
  test('Widerruf während ein Abgleich läuft: bleibt hier und erreicht den Server beim nächsten', async () => {
    const s = server('a')
    stelle(s)
    const key = await schluessel('A')
    const a = await geraet('eins', key)
    await a.abgleich()
    a.erteilen('lab')
    const lauf = a.abgleich()
    a.widerrufen('symptoms')
    await lauf
    expect(hasConsent(a.health, 'symptoms')).toBe(false)
    await a.abgleich()
    expect(hasConsent(await aufServer(s, key), 'symptoms')).toBe(false)
    expect(hasConsent(await aufServer(s, key), 'lab')).toBe(true)
  })

  test('zwei Geräte lesen denselben Stand und schreiben nacheinander: beide Handlungen überleben, dann ist Ruhe', async () => {
    const s = server('a')
    stelle(s)
    const key = await schluessel('A')
    const a = await geraet('eins', key)
    const b = await geraet('zwei', key)
    await a.abgleich()
    await b.abgleich()
    a.widerrufen('symptoms')
    b.erteilen('lab')
    const vorher = structuredClone(s.tabellen.health_entries)
    await a.abgleich()
    // b hat vor dem Schreiben von a gelesen: Sein Stand überschreibt den Widerruf.
    const nachA = s.tabellen.health_entries
    s.tabellen.health_entries = vorher
    await b.abgleich()
    const id = await modul.opaqueId(key, 'meta')
    const metaB = s.tabellen.health_entries.find((z) => z.entry_id === id)
    s.tabellen.health_entries = nachA.map((z) => (z.entry_id === id ? metaB : z)) as never
    for (let i = 0; i < 2; i++) for (const g of [a, b]) await g.abgleich()
    for (const h of [a.health, b.health, await aufServer(s, key)]) expect([hasConsent(h, 'symptoms'), hasConsent(h, 'lab')]).toEqual([false, true])
    expect([await a.abgleich(), await b.abgleich()].map((r) => r.pushed)).toEqual([0, 0])
  })
})

test.describe('Umwege der Zugehörigkeit', () => {
  test('belegter Bestand von A: Export und Einlesen macht ihn nicht zum Bestand von B', async () => {
    test.fail()
    const s = server('b')
    stelle(s)
    lege(bestand())
    modul.markOwner('a', true)
    await anmelden('b')
    expect((await modul.checkStore(bestand()))?.verdict).toBe('foreign')
    modul.importData(modul.exportData(bestand()))
    expect(await modul.claimStore(bestand())).toBe(false)
  })

  test('der Weg Export, Einlesen, Bestätigen verändert den Bestand nicht', async () => {
    const s = server('a')
    stelle(s)
    const d = (parseStoredData(JSON.parse(JSON.stringify(buildDemoData()))).data!)
    lege(d)
    await anmelden('a')
    const r = modul.importData(modul.exportData(d))
    expect(r.data).toEqual(d)
    expect(await modul.claimStore(r.data!)).toBe(true)
    expect(await modul.syncOnce(r.data!, () => {})).toMatchObject({ ok: true, pushed: d.athletes.length })
    abmelden('a')
    await anmelden('a')
    // Keine Sperre; ein Dokumentkonflikt nach dem Abmelden ist wie auf main.
    expect(await modul.syncOnce(r.data!, () => {})).toMatchObject({ reason: null })
  })

  test('A nie abgeglichen, B dazwischen: B kann weder übertragen noch bestätigen, A ist nicht ausgesperrt', async () => {
    const s = server('a')
    stelle(s)
    lege(bestand())
    abmelden('a')
    s.ich = 'b'
    await anmelden('b')
    expect(await modul.syncOnce(bestand(), () => {})).toMatchObject({ ok: false })
    expect(await modul.claimStore(bestand())).toBe(false)
    abmelden('b')
    s.ich = 'a'
    await anmelden('a')
    expect((await modul.checkStore(bestand()))?.verdict).toBe('unknown')
    expect(s.zugriffe).toEqual([])
  })

  test('Bestand aus neuerer Fassung: auch der Abgleich von B nimmt A den Vermerk nicht', async () => {
    const s = server('b')
    stelle(s)
    modul.markOwner('a', true)
    lege({ ...bestand(), version: 9999 })
    await anmelden('b')
    await modul.syncOnce(modul.loadData().data, () => {})
    expect(modul.readOwner()).toEqual({ id: 'a', proven: true })
  })

  // Entschieden am 24.12. (docs/entscheidungen.md, Punkt 1): Wessen Bestand das ist, steht nicht fest. Dafür bleibt der Weg über
  // Export, Einlesen und Bestätigen. Vorher stand hier als Soll das Gegenteil (`test.fail`, `claimable: true`).
  test('angemeldet, nie abgeglichen und nicht zuordenbar: nur der geschützte Weg über den Export', async () => {
    const s = server('a')
    stelle(s)
    lege(bestand())
    expect(await modul.checkStore(bestand())).toMatchObject({ verdict: 'unknown', claimable: false })
  })

  test('Kontrolle: frisch registriert, eingetragen, abgemeldet, zurück: keine Rückfrage', async () => {
    const s = server('a')
    stelle(s)
    await anmelden('a')
    lege(bestand())
    abmelden('a')
    await anmelden('a')
    expect(await modul.syncOnce(bestand(), () => {})).toMatchObject({ ok: true })
  })
})
