import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { build } from 'vite'
import { emptyData, emptyAthlete } from '../src/lib/store/schema'
import { HEALTH_CONSENT_VERSION } from '../src/lib/store/schema'
import { grantConsent, hasConsent, withdrawConsent } from '../src/domain/health'

/**
 * Nachprüfung der Sofortkorrektur, eigene Gegenbeispiele zur Zugehörigkeitsregel (docs/sprint/FREMDPRUEFUNG-SOFORTKORREKTUR.md).
 * Alle Angaben sind erfunden, der Server ist nachgestellt.
 *
 * `test.fail` heisst hier: Der Fall beschreibt, was gelten MUSS, und das
 * Produkt erfüllt es heute nicht. Wird der Mangel behoben, meldet sich der
 * Fall, und die Markierung fällt weg.
 */

const AT = '2026-12-01T08:00:00.000Z'
const beschwerde = (id: string) => ({ id, day: '2026-12-01', items: [], note: 'erfunden', createdAt: AT, updatedAt: AT })
const beschwerdeAm = (id: string, at: string) => ({ ...beschwerde(id), createdAt: at, updatedAt: at })
const erlaubnis = (category: string) => ({ category, grantedAt: AT, withdrawnAt: null, version: HEALTH_CONSENT_VERSION })

type Zeile = Record<string, any>

/** Tabellen im Speicher mit genau den Abfragen, die der Abgleich stellt. */
function server(ich: string) {
  const tabellen: Record<string, Zeile[]> = { athlete_documents: [], athlete_series: [], health_entries: [], accounts: [{ id: ich }], shared_checkins: [] }
  const zugriffe: string[] = []
  const schluessel: Record<string, string[]> = { athlete_documents: ['owner_id', 'athlete_id'], athlete_series: ['owner_id', 'athlete_id', 'kind', 'entry_id'], health_entries: ['owner_id', 'athlete_id', 'entry_id'], accounts: ['id'], shared_checkins: ['owner_id', 'day'] }
  const s = {
    ich,
    pool: null as string | null,
    tabellen,
    zugriffe,
    auth: { getUser: async () => ({ data: { user: { id: s.ich } } }) },
    rpc: async () => ({ data: s.pool ?? s.ich, error: null }),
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
  const dir = mkdtempSync(path.join(tmpdir(), 'nachpruefung-'))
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
const stand = (pool: string) => speicher.set('kydon.sync.v1', JSON.stringify({ pool }))
/** Wie signOut und AccountPanel: Vermerk, dann Stand weg. */
const abmelden = (me: string) => {
  modul.noteSignedOut(me, modul.readSyncState().pool)
  modul.clearSyncState()
}
const anmelden = (me: string) => modul.noteSignedIn(me, modul.readSyncState().pool)

test.describe('Zugehörigkeit', () => {
  test('Kontrolle: A belegt, B gemeldet als fremd, B kann nicht bestätigen', async () => {
    const s = server('a')
    stelle(s)
    lege(emptyData())
    await anmelden('a')
    lege(bestand())
    abmelden('a')
    s.ich = 'b'
    await anmelden('b')
    expect(await modul.claimStore(bestand())).toBe(false)
    expect(await modul.syncOnce(bestand(), () => {})).toMatchObject({ ok: false, reason: 'foreign' })
    expect(s.zugriffe).toEqual([])
  })

  test('im Team: Check-ins der Teamathleten gehen nicht als eigene des Trainers hinaus', async () => {
    test.fail()
    const s = server('trainer')
    s.pool = 'inhaber'
    stelle(s)
    lege(bestand())
    modul.markOwner('trainer', true)
    modul.markTeamStore('inhaber')
    stand('inhaber')
    const heute = new Date().toISOString().slice(0, 10)
    await modul.publishCheckins([{ day: heute, energy: 1, soreness: 5, stress: 5 }] as never)
    expect(s.tabellen.shared_checkins).toEqual([])
  })

  test('gemeinsames Gerät: was B in den Bestand von A eingetragen hat, geht nicht ungefragt in das Konto von A', async () => {
    test.fail()
    const s = server('a')
    stelle(s)
    lege(emptyData())
    await anmelden('a')
    abmelden('a')
    // B arbeitet auf demselben Gerät; der Vermerk von A steht, weil dort schon etwas lag.
    lege(bestand())
    s.ich = 'b'
    await anmelden('b')
    const mitB = bestand()
    mitB.athletes.push({ ...emptyAthlete('von-b'), name: 'Person B', notes: 'Notiz B' })
    lege(mitB)
    abmelden('b')
    s.ich = 'a'
    await anmelden('a')
    await modul.syncOnce(mitB, () => {})
    expect(JSON.stringify(s.tabellen.athlete_documents)).not.toContain('Notiz B')
  })

  test('ein Bestand aus neuerer Fassung gilt nicht als leer: der Vermerk von A bleibt', async () => {
    test.fail()
    const s = server('b')
    stelle(s)
    modul.markOwner('a', true)
    lege({ ...bestand(), version: 9999 })
    await anmelden('b')
    expect(modul.readOwner()).toEqual({ id: 'a', proven: true })
  })

  test('Trainer meldet sich am Gerät des Teaminhabers an: der Abgleich wirft dessen Bestand nicht weg', async () => {
    test.fail()
    const s = server('trainer')
    s.pool = 'inhaber'
    stelle(s)
    const vomInhaber = bestand()
    lege(vomInhaber)
    modul.markOwner('inhaber', true)
    await anmelden('trainer')
    let ersetzt = 0
    await modul.syncOnce(vomInhaber, () => {}, undefined, () => (ersetzt++, emptyData()))
    expect(ersetzt).toBe(0)
  })

  test('nach dem Kontowechsel vor dem Update bekommt nicht der Falsche den Knopf und der Richtige keinen', async () => {
    test.fail()
    const s = server('b') // Bestand von A, alte Fassung: kein Vermerk
    stelle(s)
    lege(bestand())
    await anmelden('b')
    abmelden('b')
    s.ich = 'a'
    await anmelden('a')
    expect((await modul.checkStore(bestand()))?.verdict).not.toBe('foreign')
  })

  test('Bestand von A ohne Vermerk: B kann ihn nicht mit einem Klick in das eigene Konto holen', async () => {
    test.fail()
    const s = server('b')
    stelle(s)
    lege(bestand())
    await anmelden('b')
    await modul.claimStore(bestand())
    await modul.syncOnce(bestand(), () => {})
    expect(s.tabellen.athlete_documents).toEqual([])
  })

  test('Import nach einem Abgleich: der fremde Inhalt geht nicht ungefragt hinaus', async () => {
    test.fail()
    const s = server('a')
    stelle(s)
    lege(bestand())
    modul.markOwner('a', true)
    stand('a')
    const fremd = bestand()
    fremd.athletes[0].notes = 'aus fremder Datei'
    const rein = modul.importData(JSON.stringify(fremd))
    expect(rein.ok).toBe(true)
    await modul.syncOnce(rein.data!, () => {})
    expect(JSON.stringify(s.tabellen.athlete_documents)).not.toContain('aus fremder Datei')
  })
})

test.describe('Einwilligung über zwei Geräte', () => {
  test('ein Widerruf hier wird nicht durch den alten Stand des anderen Geräts aufgehoben', async () => {
    test.fail()
    const s = server('a')
    stelle(s)
    const key = await schluessel('A')
    const warten = () => new Promise((r) => setTimeout(r, 15))
    const jetzt = () => new Date().toISOString()
    modul.markOwner('a', true)
    let d = bestand()
    const einarbeiten = async () => {
      const { mergeHealth } = await import('../src/lib/health/sync')
      return (id: string, rein: any[]) => {
        const r = mergeHealth(d.athletes.find((a) => a.id === id)!, rein)
        d = { ...d, athletes: d.athletes.map((a) => (a.id === id ? r.athlete : a)) }
        return r.changed
      }
    }
    const merge = await einarbeiten()
    d.athletes[0].health = grantConsent(grantConsent(d.athletes[0].health, 'symptoms', AT), 'lab', AT)
    await modul.syncHealthOnce(d, key, merge)
    await warten()
    // Hier neuer Eintrag; das andere Gerät widerruft «symptoms» und gleicht zuerst ab.
    d.athletes[0].health.symptoms = [...d.athletes[0].health.symptoms, beschwerdeAm('s-neu', jetzt())] as never
    speicher.set('kydon.device', 'anderes')
    const anderes = structuredClone(d)
    anderes.athletes[0].health = { ...withdrawConsent(anderes.athletes[0].health, 'symptoms', jetzt()), updatedAt: jetzt() }
    await modul.syncHealthOnce(anderes, key, () => 0)
    speicher.set('kydon.device', 'dieses')
    // Eigener Stand dieses Geräts: vor dem Abgleich des anderen.
    speicher.set('kydon.health.sync.v1', JSON.stringify({ at: new Date(Date.now() - 12).toISOString() }))
    const seit = s.tabellen.health_entries.filter((z) => z.device_id === 'dieses').map((z) => z.updated_at).sort().pop()
    if (seit) speicher.set('kydon.health.sync.v1', JSON.stringify({ at: seit }))
    await warten()
    const erster = await modul.syncHealthOnce(d, key, merge)
    expect(hasConsent(d.athletes[0].health, 'symptoms')).toBe(false)
    expect(erster.withheld).toBeGreaterThan(0)
    await warten()
    // Jetzt widerruft der Mensch hier «lab».
    d.athletes[0].health = { ...withdrawConsent(d.athletes[0].health, 'lab', jetzt()), updatedAt: jetzt() }
    await modul.syncHealthOnce(d, key, merge)
    expect(hasConsent(d.athletes[0].health, 'lab')).toBe(false)
  })
})

test.describe('Datenkosten', () => {
  test('ein gescheiterter Import sperrt nicht jedes weitere Speichern', () => {
    test.fail()
    lege(bestand())
    const fremd = bestand() as any
    fremd.athletes[0].health.photos = [{ id: 'f1', day: 'gestern', pose: 'other', dataUrl: 'x'.repeat(150_000), note: '', createdAt: AT, updatedAt: AT }]
    ;(globalThis as any).localStorage.setItem = (k: string, v: string) => {
      const belegt = [...speicher].reduce((n, [a, b]) => n + (a === k ? 0 : a.length + b.length), 0)
      if (belegt + k.length + v.length > 100_000) throw new Error('voll')
      speicher.set(k, v)
    }
    expect(modul.importData(JSON.stringify(fremd)).ok).toBe(false)
    try {
      expect(modul.saveData({ ...bestand(), role: 'coach' })).toBe(true)
    } finally {
      modul.clearQuarantine()
    }
  })
})
