import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { build } from 'vite'
import { eingewilligt, rpc } from './gesundheitsserver'
import { emptyAthlete, emptyData } from '../src/lib/store/schema'
import { HEALTH_CONSENT_VERSION } from '../src/lib/store/schema'
import { hasConsent, withdrawConsent } from '../src/domain/health'

/** Fünfte Prüfung (docs/sprint/FREMDPRUEFUNG-SOFORTKORREKTUR.md). Alle Angaben sind erfunden, der Server ist nachgestellt. `test.fail`: So sollte es sein, so ist es heute nicht. */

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

type Module = typeof import('../src/lib/supabase/healthSync') & typeof import('../src/lib/supabase/sync') & typeof import('../src/lib/health/crypto') & typeof import('../src/lib/store/localStore') & typeof import('../src/lib/store/quarantine') & typeof import('../src/lib/store/storeOwner') & typeof import('../src/lib/store/teamOrigin') & typeof import('../src/lib/supabase/checkinShare') & typeof import('../src/lib/supabase/storeClaim') & typeof import('../src/lib/store/deletions')

let modul: Module
let speicher: Map<string, string>

/** Der echte Code aus src; nur ./client ist ersetzt. */
test.beforeAll(async () => {
  const root = path.resolve(import.meta.dirname, '..')
  const dir = mkdtempSync(path.join(tmpdir(), 'drittpruefung-'))
  const eingang = path.join(dir, 'eingang.ts')
  const aus = (p: string) => `export * from ${JSON.stringify(path.join(root, 'src/lib', p))}\n`
  writeFileSync(eingang, ['supabase/healthSync.ts', 'supabase/sync.ts', 'health/crypto.ts', 'store/localStore.ts', 'store/quarantine.ts', 'store/storeOwner.ts', 'store/teamOrigin.ts', 'supabase/checkinShare.ts', 'supabase/storeClaim.ts', 'store/deletions.ts'].map(aus).join(''))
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

const MIN = 60_000
const uhr = (versatzMin: number) => new Date(Date.now() + versatzMin * MIN).toISOString()
const warten = () => new Promise((r) => setTimeout(r, 5))

const uebernehmer = async () => (await import('../src/lib/store/adopt')).adoptAthletes
/** Wie der Bildschirm: übernimmt, was `syncOnce` holt. */
async function dokumente(g: { d: any }) {
  const uebernehmen = await uebernehmer()
  const r = await modul.syncOnce(g.d, (rein: any[]) => {
    const n = uebernehmen(g.d, rein)
    g.d = n.store
    return n.refused
  })
  await warten()
  return r
}
/** Der Gesundheitsabgleich über alle Athleten des Bestands. */
async function gesundheit(g: { d: any }, key: any) {
  const { mergeHealth } = await import('../src/lib/health/sync')
  const r = await modul.syncHealthOnce(g.d, key, (id: string, rein: any[]) => {
    let n = 0
    g.d = { ...g.d, athletes: g.d.athletes.map((a: any) => {
      if (a.id !== id) return a
      const m = mergeHealth(a, rein)
      n += m.changed
      return m.athlete
    }) }
    return n
  })
  await warten()
  return r
}
const neuesGeraet = (owner: string | null = 'a') => void (speicher = new Map(owner ? [['kydon.store.owner', JSON.stringify({ id: owner, proven: true })]] : []))
async function aufDemServer(d: any = bestand()) {
  const s = server('a')
  stelle(s)
  neuesGeraet()
  await dokumente({ d })
  neuesGeraet()
  return s
}
const leer = () => ({ d: emptyData() as any })

test.describe('W1: der Platzhalter', () => {
  const profile: Record<string, any> = {
    'Vorname einer anderen Person': { firstName: 'Person B' },
    'Wettkampf und Zielwerte': { competition: { name: 'erfunden', on: '2027-03-01' }, testGoals: { cmj: 40 } },
    'Ziel und Einschränkungen in eigenen Worten': { goal: 'erfundenes Ziel', constraints: 'erfundene Einschränkung' },
  }
  for (const [was, profil] of Object.entries(profile)) {
    test(`Selbst Eingetragenes im Profil wird nicht ohne Rückfrage ersetzt: ${was}`, async () => {
      await aufDemServer()
      const g = leer()
      Object.assign(g.d.athletes[0].profile, profil)
      const r = await dokumente(g)
      expect(r.conflicts.length > 0 || g.d.athletes.some((a: any) => Object.entries(profil).every(([k, v]) => JSON.stringify(a.profile[k]) === JSON.stringify(v)))).toBe(true)
    })
  }

  for (const [liste, eintrag] of Object.entries({ results: {}, assessments: {}, biometrics: {}, observations: {}, diary: {}, workouts: {}, decisions: {}, meals: {}, activities: {}, trainingBlocks: {}, planTemplates: {}, customExercises: {}, focuses: {} })) {
    test(`bleibt stehen, wenn er Daten trägt: ${liste}`, async () => {
      const uebernehmen = await uebernehmer()
      const d = emptyData() as any
      d.athletes[0][liste] = [eintrag]
      const n = uebernehmen(d, [{ ...emptyAthlete('athlete-1'), name: 'Server' }] as any)
      expect([n.store, n.refused]).toEqual([d, ['athlete-1']])
    })
  }

  test('holt nichts in den Bestand einer anderen oder unbekannten Person', async () => {
    for (const owner of ['b', null]) {
      const s = await aufDemServer()
      neuesGeraet(owner)
      const g = leer()
      g.d.athletes[0].health.symptoms = [beschwerde('von-b')]
      const vorher = JSON.stringify(g.d)
      s.zugriffe.length = 0
      const r = await dokumente(g)
      expect([r.reason, JSON.stringify(g.d) === vorher, s.zugriffe.filter((z) => z !== 'accounts')]).toEqual([owner ? 'foreign' : 'unknown_store', true, []])
    }
  })

  test('auf einem Gerät, das schon unter der früheren Fassung geleert wurde, überschreibt ein neuer Name den Serverstand nicht stumm', async () => {
    const s = await aufDemServer()
    const stand = s.tabellen.athlete_documents[0].updated_at
    // Die frühere Fassung liess beim Löschen den Abgleichstand stehen.
    speicher.set('kydon.sync.v1', JSON.stringify({ seen: { 'athlete-1': stand }, pool: 'a', lastSyncedAt: stand, seriesSyncedAt: stand, conflicts: [] }))
    const g = leer()
    await dokumente(g)
    if (!g.d.athletes[0].name) g.d.athletes[0].name = 'neu getippt'
    await dokumente(g)
    expect(s.tabellen.athlete_documents[0].document.notes).toBe('Notiz A')
  })
})

test.describe('W2: ohne Erlaubnis', () => {
  /** Alte Zeilen ohne Kennung; das Gerät hat den Stand schon vorgerückt. */
  async function altbestand(consents: any[]) {
    const s = server('a')
    stelle(s)
    const key = await schluessel('A')
    neuesGeraet()
    const erstes = { d: bestand() as any }
    await gesundheit(erstes, key)
    for (const z of s.tabellen.health_entries) z.device_id = ''
    neuesGeraet()
    speicher.set('kydon.health.sync.v1', JSON.stringify({ at: new Date().toISOString() }))
    const g = { d: bestand() as any }
    g.d.athletes[0].health.consents = consents
    g.d.athletes[0].health.symptoms = []
    return { s, key, g }
  }

  test('Nachholen bringt nichts in eine hier widerrufene Kategorie, und nichts Hiesiges geht ohne Erlaubnis hinaus', async () => {
    const { s, key, g } = await altbestand([{ ...erlaubnis('symptoms'), withdrawnAt: '2026-12-02T08:00:00.000Z' }])
    g.d.athletes[0].health.labs = [{ id: 'labor', day: '2026-12-01', values: [], note: '', createdAt: AT, updatedAt: uhr(1) }]
    const vorher = s.tabellen.health_entries.length
    const r = await gesundheit(g, key)
    expect([hasConsent(g.d.athletes[0].health, 'symptoms'), g.d.athletes[0].health.symptoms, r.withheld]).toEqual([false, [], 1])
    expect(s.tabellen.health_entries).toHaveLength(vorher)
  })

  test('ein Widerruf nur auf dem Server sperrt das Nachholen', async () => {
    const { s, key, g } = await altbestand([])
    const widerrufend = { d: bestand() as any }
    widerrufend.d.athletes[0].health = { ...withdrawConsent(widerrufend.d.athletes[0].health, 'symptoms', new Date().toISOString()) }
    const hier = speicher
    neuesGeraet()
    await gesundheit(widerrufend, key)
    speicher = hier
    await gesundheit(g, key)
    expect([hasConsent(g.d.athletes[0].health, 'symptoms'), g.d.athletes[0].health.symptoms]).toEqual([false, []])
    expect(s.tabellen.health_entries.length).toBeGreaterThan(0)
  })

  test('nachgeholt wird genau einmal', async () => {
    const { key, g } = await altbestand([])
    await gesundheit(g, key)
    expect(g.d.athletes[0].health.symptoms).toHaveLength(1)
    g.d.athletes[0].health = { ...g.d.athletes[0].health, symptoms: [] }
    await gesundheit(g, key)
    expect(g.d.athletes[0].health.symptoms).toEqual([])
  })

  test('zweiter Athlet: Gesundheit vor den Dokumenten abgeglichen, die Angaben kommen trotzdem an', async () => {
    const d = bestand() as any
    d.athletes.push({ ...structuredClone(d.athletes[0]), id: 'athlet-zwei', name: 'Person C' })
    await aufDemServer(d)
    const key = await schluessel('A')
    await gesundheit({ d }, key)
    neuesGeraet()
    const g = leer()
    await gesundheit(g, key)
    await dokumente(g)
    await gesundheit(g, key)
    expect(g.d.athletes.map((a: any) => [a.name, a.health.symptoms.length])).toEqual([['Person A', 1], ['Person C', 1]])
  })
})

test.describe('«Alle Daten löschen», ohne sich abzumelden', () => {
  const abgeglichen = async (symptome: any[] = [beschwerde('s-a')]) => {
    const s = server('a')
    stelle(s)
    const key = await schluessel('A')
    neuesGeraet()
    const g = { d: bestand() as any }
    g.d.athletes[0].health.symptoms = symptome
    await dokumente(g)
    await gesundheit(g, key)
    return { s, key, g }
  }
  const loeschen = (g: { d: any }) => {
    modul.clearData()
    g.d = emptyData()
  }

  test('danach arbeitet der Gesundheitsabgleich im eigenen Konto weiter', async () => {
    const { key, g } = await abgeglichen()
    loeschen(g)
    expect((await gesundheit(g, key)).reason).toBe(null)
  })

  test('danach neu Eingetragenes geht ins eigene Konto', async () => {
    const { g } = await abgeglichen()
    loeschen(g)
    Object.assign(g.d.athletes[0], { id: 'neu', name: 'neu getippt' })
    g.d.activeAthleteId = 'neu'
    expect((await dokumente(g)).reason).toBe(null)
  })

  test('nach dem Dokumentenabgleich kommt alles wieder, ein abgeglichener Widerruf gilt weiter', async () => {
    const { key, g } = await abgeglichen()
    g.d.athletes[0].health = withdrawConsent(g.d.athletes[0].health, 'symptoms', new Date().toISOString())
    await gesundheit(g, key)
    loeschen(g)
    await dokumente(g)
    expect((await gesundheit(g, key)).reason).toBe(null)
    expect([g.d.athletes[0].name, hasConsent(g.d.athletes[0].health, 'symptoms'), g.d.athletes[0].health.symptoms]).toEqual(['Person A', false, []])
  })

  test('einzeln Gelöschtes kommt danach nicht zurück', async () => {
    const { key, g } = await abgeglichen([beschwerde('bleibt'), beschwerde('geloescht')])
    const vorher = g.d
    g.d = { ...vorher, athletes: [{ ...vorher.athletes[0], health: { ...vorher.athletes[0].health, symptoms: [beschwerde('bleibt')] } }] }
    // Wie die App (`commitStore`): Eine Löschung hinterlässt einen Vermerk. Fehlen allein löscht nichts.
    modul.noteDeletions(vorher, g.d)
    await gesundheit(g, key)
    loeschen(g)
    await dokumente(g)
    expect((await gesundheit(g, key)).reason).toBe(null)
    expect(g.d.athletes[0].health.symptoms.map((x: any) => x.id)).toEqual(['bleibt'])
  })

  test('danach meldet sich eine andere Person an: Sie holt nichts von der ersten', async () => {
    const s = await aufDemServer()
    const g = leer()
    await dokumente(g)
    modul.clearData()
    g.d = emptyData()
    s.ich = 'b'
    await modul.noteSignedIn('b', modul.readSyncState().pool)
    await dokumente(g)
    expect([g.d.athletes[0].name, s.tabellen.athlete_documents.every((z) => z.owner_id === 'a')]).toEqual(['', true])
  })
})

test('der Speicher der App reicht Abgelehntes an den Abgleich weiter', async () => {
  // Der frühere Quelltextvergleich sah den Provider an; der Verhaltenstest sieht nur `adoptAthletes`.
  const { readFileSync } = await import('node:fs')
  const code = readFileSync('src/lib/store/AppDataProvider.tsx', 'utf8')
  expect(code).toMatch(/adoptSaved\(storeRef\.current, incoming, adopt,[\s\S]{0,300}return refused/)
})
