import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { build } from 'vite'
import { emptyData } from '../src/lib/store/schema'
import { HEALTH_CONSENT_VERSION } from '../src/lib/store/schema'
import { hasConsent, withdrawConsent } from '../src/domain/health'

/** Sechste Prüfung (docs/sprint/FREMDPRUEFUNG-SOFORTKORREKTUR.md). Alle Angaben sind erfunden, der Server ist nachgestellt. `test.fail`: So sollte es sein, so ist es heute nicht. */

const AT = '2026-12-01T08:00:00.000Z'
const beschwerde = (id: string) => ({ id, day: '2026-12-01', items: [], note: 'erfunden', createdAt: AT, updatedAt: AT })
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

const warten = () => new Promise((r) => setTimeout(r, 5))

const uebernehmer = async () => (await import('../src/lib/store/adopt')).adoptAthletes
/** Wie der Bildschirm, samt Zeitreihen, Bestandswechsel und Wahl «Athleten vom Server holen». */
async function dokumente(g: { d: any }, holen?: string) {
  const uebernehmen = await uebernehmer()
  const { mergeSeries } = await import('../src/lib/supabase/series')
  const r = await (modul.syncOnce as any)(
    g.d,
    (rein: any[], adopt: any = uebernehmen) => {
      const n = adopt(g.d, rein)
      g.d = n.store
      return n.refused
    },
    (zeilen: any[]) => {
      g.d = { ...g.d, athletes: g.d.athletes.map((a: any) => mergeSeries(a, zeilen).athlete) }
      return zeilen.length
    },
    () => (g.d = emptyData()),
    holen,
  )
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

const eintrag = (id: string) => ({ id, day: '2026-12-01', energy: 3, createdAt: AT, updatedAt: AT })
const sitzung = (s: any, wer: string | null) => (s.auth.getSession = async () => ({ data: { session: wer && { user: { id: wer } } } }))

test.describe('Gemeinsames Gerät nach dem Löschen', () => {
  test('A löscht und meldet sich ab, B meldet sich an: B holt nichts von A und behält Eigenes', async () => {
    const s = await aufDemServer()
    const g = leer()
    await dokumente(g)
    sitzung(s, 'a')
    modul.clearData()
    await modul.noteCleared()
    g.d = emptyData()
    modul.noteSignedOut('a', modul.readSyncState().pool)
    modul.clearSyncState()
    s.ich = 'b'
    speicher.set('kydon.data.v1', JSON.stringify(g.d))
    await modul.noteSignedIn('b', modul.readSyncState().pool)
    g.d.athletes[0].name = 'Person B'
    expect((await dokumente(g)).reason).toBe(null)
    expect(g.d.athletes.map((a: any) => a.name)).toEqual(['Person B'])
    expect(s.tabellen.athlete_documents.map((z) => [z.owner_id, z.document.name])).toEqual([['a', 'Person A'], ['b', 'Person B']])
  })

  test('A löscht, trägt neu ein, meldet sich ab: B bekommt es nicht ins eigene Konto', async () => {
    const s = await aufDemServer()
    const g = leer()
    await dokumente(g)
    sitzung(s, 'a')
    modul.clearData()
    await modul.noteCleared()
    g.d = emptyData()
    g.d.athletes[0].name = 'neu von A'
    speicher.set('kydon.data.v1', JSON.stringify(g.d))
    modul.noteSignedOut('a', modul.readSyncState().pool)
    modul.clearSyncState()
    s.ich = 'b'
    await modul.noteSignedIn('b', null)
    expect((await dokumente(g)).reason).toBe('foreign')
    expect(s.tabellen.athlete_documents.every((z) => z.owner_id === 'a')).toBe(true)
  })

  test('As Sitzung ist abgelaufen, B meldet sich an und löscht: Bs neue Einträge bleiben', async () => {
    test.fail() // Der behaltene Stand gegen A wirkt hier weiter; auf main ebenso.
    const s = await aufDemServer()
    const g = leer()
    await dokumente(g) // Stand gegen A bleibt stehen, weil sich A nie abgemeldet hat.
    s.ich = 'b'
    sitzung(s, 'b')
    speicher.set('kydon.data.v1', JSON.stringify(g.d))
    await modul.noteSignedIn('b', modul.readSyncState().pool)
    modul.clearData()
    await modul.noteCleared()
    g.d = emptyData()
    g.d.athletes[0].name = 'Person B'
    await dokumente(g)
    expect(g.d.athletes.map((a: any) => a.name)).toEqual(['Person B'])
  })

  test('ohne Anmeldung gelöscht und neu eingetragen: As alter Stand macht es nicht zu As Daten', async () => {
    test.fail() // Der behaltene Stand gegen A wirkt hier weiter; auf main ebenso.
    const s = await aufDemServer()
    const g = leer()
    await dokumente(g)
    sitzung(s, null)
    modul.clearData()
    await modul.noteCleared()
    g.d = emptyData()
    g.d.athletes[0].name = 'jemand anderes'
    g.d.athletes[0].id = 'anders'
    g.d.activeAthleteId = 'anders'
    speicher.set('kydon.data.v1', JSON.stringify(g.d))
    await modul.noteSignedIn('a', modul.readSyncState().pool)
    await dokumente(g)
    expect(s.tabellen.athlete_documents.map((z) => z.document.name)).toEqual(['Person A'])
  })
})

test.describe('Namenloser Athlet mit eigenem Serverstand', () => {
  /** Solo trägt niemand einen Athletennamen: Der Einstieg füllt nur das Profil. */
  const namenlos = async (liste: 'results' | 'diary' | 'biometrics') => {
    const s = server('a')
    stelle(s)
    neuesGeraet()
    const g = leer()
    Object.assign(g.d.athletes[0].profile, { firstName: 'Person A', birthDate: '1990-01-01' })
    const d = { results: { id: 'x', testSlug: 'cmj', performedAt: AT, values: { height: 40 }, createdAt: AT }, diary: eintrag('x'), biometrics: { id: 'x', measuredOn: '2026-12-01', bodyWeightKg: 80, createdAt: AT } }[liste]
    g.d.athletes[0][liste] = [d]
    await dokumente(g)
    expect(s.tabellen.athlete_documents).toHaveLength(1)
    return { s, g }
  }
  for (const liste of ['diary', 'biometrics'] as const) {
    test(`der letzte Eintrag gelöscht: Er kommt beim Abgleich nicht zurück (${liste})`, async () => {
      test.fail() // Neu: Ein geleerter Athlet gilt als leerer Platzhalter und wird wieder geholt.
      const { g } = await namenlos(liste)
      g.d.athletes[0][liste] = []
      await dokumente(g)
      expect(g.d.athletes[0][liste]).toEqual([])
    })
  }
  test('mit Einträgen ändert sich nichts: kein Holen, keine Rückfrage, Löschung geht hinaus', async () => {
    const { s, g } = await namenlos('diary')
    g.d.athletes[0].diary = [{ ...eintrag('y'), updatedAt: new Date(Date.now() + 1000).toISOString() }]
    expect((await dokumente(g)).conflicts).toEqual([])
    expect(g.d.athletes[0].diary.map((x: any) => x.id)).toEqual(['y'])
    expect(s.tabellen.athlete_series.map((z) => z.entry_id).sort()).toEqual(['x', 'y'])
  })
})

test.describe('Rückfrage und Holen', () => {
  test('die Wahl ersetzt nie einen Athleten mit Namen oder Messwerten', async () => {
    const s = await aufDemServer()
    for (const feld of [{ name: 'hier' }, { diary: [eintrag('hier')] }]) {
      neuesGeraet()
      const g = leer()
      Object.assign(g.d.athletes[0], feld)
      const r = await dokumente(g, 'athlete-1')
      expect(r.conflicts).toEqual(['athlete-1'])
      expect(g.d.athletes[0]).toMatchObject(feld)
    }
    expect(s.tabellen.athlete_documents.map((z) => z.document.name)).toEqual(['Person A'])
  })
  test('die Wahl holt bei fremdem Bestand nichts', async () => {
    const s = await aufDemServer()
    neuesGeraet('b')
    const g = leer()
    g.d.athletes[0].profile.goal = 'erfunden'
    s.zugriffe.length = 0
    expect((await dokumente(g, 'athlete-1')).reason).toBe('foreign')
    expect(s.zugriffe).toEqual([])
  })
})

test.describe('Nachholen der Gesundheit', () => {
  const zwei = async () => {
    const d = bestand() as any
    d.athletes.push({ ...structuredClone(d.athletes[0]), id: 'athlet-zwei', name: 'Person C' })
    const s = await aufDemServer(d)
    const key = await schluessel('A')
    const g1 = { d }
    await gesundheit(g1, key)
    return { s, key, g1, erstes: speicher }
  }
  test('Widerruf auf dem anderen Gerät, bevor der Athlet hier ankommt: seine Angaben kommen nicht', async () => {
    const { key, g1, erstes } = await zwei()
    neuesGeraet()
    const zweites = speicher
    const g = leer()
    await gesundheit(g, key)
    speicher = erstes
    g1.d.athletes[1].health = withdrawConsent(g1.d.athletes[1].health, 'symptoms', new Date().toISOString())
    await gesundheit(g1, key)
    speicher = zweites
    await dokumente(g)
    await gesundheit(g, key)
    const c = g.d.athletes.find((a: any) => a.name === 'Person C')
    expect([hasConsent(c.health, 'symptoms'), c.health.symptoms]).toEqual([false, []])
  })
  test('nur einmal: danach Gelöschtes bleibt weg, und kein Eintrag wird dabei neu hinausgeschrieben', async () => {
    const { s, key } = await zwei()
    neuesGeraet()
    const g = leer()
    await gesundheit(g, key)
    await dokumente(g)
    // Der Einwilligungsstand darf neu geschrieben werden, der Eintrag nicht.
    const meta = await modul.opaqueId(key, 'meta')
    const eintraege = () => s.tabellen.health_entries.filter((z) => z.athlete_id === 'athlet-zwei' && z.entry_id !== meta).map((z) => [z.payload, z.deleted_at ?? null])
    const vorher = eintraege()
    await gesundheit(g, key)
    const c = () => g.d.athletes.find((a: any) => a.name === 'Person C')
    expect(c().health.symptoms).toHaveLength(1)
    expect(eintraege()).toEqual(vorher)
    c().health = { ...c().health, symptoms: [] }
    await gesundheit(g, key)
    expect(c().health.symptoms).toEqual([])
  })
})
