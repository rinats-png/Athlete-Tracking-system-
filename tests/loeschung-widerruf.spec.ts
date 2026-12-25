import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { build } from 'vite'
import { eingewilligt, rpc } from './gesundheitsserver'
import { emptyData } from '../src/lib/store/schema'
import { HEALTH_CONSENT_VERSION } from '../src/lib/store/schema'
import { hasConsent, withdrawConsent } from '../src/domain/health'

/**
 * Löschung und Widerruf wirken auf dem Server, jede für sich; geführter Erstabgleich ohne Dateien.
 * Der Server ist hier nachgestellt; dasselbe am echten Stapel: tests/real/sofortkorrektur/echte-app.mjs, Abschnitte 12 bis 14.
 * Alle Angaben sind erfunden.
 */

const AT = '2026-12-01T08:00:00.000Z'
const beschwerde = (id: string) => ({ id, day: '2026-12-01', items: [], note: 'erfunden', createdAt: AT, updatedAt: AT })
const erlaubnis = (category: string) => ({ category, grantedAt: AT, withdrawnAt: null, version: HEALTH_CONSENT_VERSION })

type Zeile = Record<string, any>

/** Tabellen im Speicher mit genau den Abfragen, die der Abgleich stellt. */
function server(ich: string) {
  const tabellen: Record<string, Zeile[]> = { athlete_documents: [], athlete_series: [], health_entries: [], accounts: [{ id: ich }], sensitive_consents: eingewilligt(ich), shared_checkins: [], health_shares: [], team_members: [] }
  const zugriffe: string[] = []
  const schluessel: Record<string, string[]> = { athlete_documents: ['owner_id', 'athlete_id'], athlete_series: ['owner_id', 'athlete_id', 'kind', 'entry_id'], health_entries: ['owner_id', 'athlete_id', 'entry_id'], accounts: ['id'], shared_checkins: ['owner_id', 'day'], health_shares: ['owner_id', 'coach_id', 'athlete_id', 'category'], team_members: ['user_id'] }
  const s = {
    ich,
    pool: null as string | null,
    tabellen,
    ohneFunktionen: false,
    ohneNetz: false,
    nachweis: [] as Zeile[],
    zugriffe,
    auth: { getUser: async () => ({ data: { user: { id: s.ich } } }), getSession: async () => ({ data: { session: { user: { id: s.ich } } } }) },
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
        // Wie der Auslöser `a_erased`: ausdrücklich Gelöschtes überschreibt niemand still, und es gibt keinen Fehler.
        if (i >= 0 && tabellen[name][i].erased) return null as never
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
        upsert: (z: Zeile[]) => ((tun = () => z.map(legen).filter(Boolean)), q),
        update: (z: Zeile) => {
          tun = () => tabellen[name].filter((a) => filter.every((f) => f(a))).map((a) => Object.assign(a, z, { updated_at: uhr() }))
          return q
        },
        delete: () => {
          tun = () => { const weg = tabellen[name].filter((a) => filter.every((f) => f(a))); tabellen[name] = tabellen[name].filter((a) => !weg.includes(a)); return weg }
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
  const dir = mkdtempSync(path.join(tmpdir(), 'loeschung-'))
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
    (weg: string[]) => void (g.d = { ...g.d, athletes: g.d.athletes.filter((a: any) => !weg.includes(a.id)) }),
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

/** Eine Handlung des Menschen in der App: ändert den Bestand und hinterlässt Vermerke, wie `commitStore`. */
const handeln = (g: { d: any }, fn: (d: any) => void) => {
  const nachher = structuredClone(g.d)
  fn(nachher)
  modul.noteDeletions(g.d, nachher)
  g.d = nachher
}
const tagebuch = (id: string) => ({ id, day: '2026-12-01', energy: 3, createdAt: AT, updatedAt: AT })
const abschrift = (category: string) => ({ owner_id: 'a', coach_id: 'trainer', athlete_id: 'person-a', category, payload: 'x' })

/** Ein Gerät mit Tagebuch und Gesundheitsangaben, alles auf dem Server. */
async function abgeglichen() {
  const s = server('a')
  stelle(s)
  neuesGeraet()
  const d = bestand() as any
  d.athletes[0].id = d.activeAthleteId = 'person-a'
  d.athletes[0].diary = [tagebuch('d1'), tagebuch('d2')]
  d.athletes[0].health.symptoms = [beschwerde('s1'), beschwerde('s2')]
  const g = { d }
  const key = await schluessel('A')
  await dokumente(g)
  await gesundheit(g, key)
  return { s, g, key }
}
const lebend = (s: ReturnType<typeof server>, t: string) => s.tabellen[t].filter((z) => !z.deleted_at).length
const inhalt = async (key: any, z: Zeile) => modul.decryptJson(key, z.payload)

test.describe('Löschung', () => {
  test('ein Tagebucheintrag: Auf dem Server bleibt ein Vermerk ohne Inhalt, das zweite Gerät entfernt ihn', async () => {
    const { s, g } = await abgeglichen()
    const zwei = { d: structuredClone(g.d) }
    const hier = speicher
    const dort = new Map(speicher).set('kydon.device', 'zweites')
    handeln(g, (d) => d.athletes[0].diary.shift())
    const r = await dokumente(g)
    expect([r.ok, r.erased]).toEqual([true, 1])
    const zeile = s.tabellen.athlete_series.find((z) => z.entry_id === 'd1')!
    expect([zeile.payload, zeile.day, Boolean(zeile.deleted_at), lebend(s, 'athlete_series')]).toEqual([{}, '1970-01-01', true, 1])
    expect(modul.countDeletions()).toBe(0)
    speicher = dort
    await dokumente(zwei)
    expect(zwei.d.athletes[0].diary.map((x: any) => x.id)).toEqual(['d2'])
    speicher = hier
  })

  test('was nur fehlt, ohne dass es jemand gelöscht hat, bleibt auf dem Server', async () => {
    const { s, g, key } = await abgeglichen()
    g.d.athletes[0].diary = []
    g.d.athletes[0].health = { ...g.d.athletes[0].health, symptoms: [] }
    await dokumente(g)
    await gesundheit(g, key)
    expect([lebend(s, 'athlete_series'), lebend(s, 'health_entries')]).toEqual([2, 3])
  })

  test('ein Gesundheitseintrag: Der Vermerk trägt nur die Kennung, die Abschrift für Trainer ist weg, die Einwilligung gilt weiter', async () => {
    const { s, g, key } = await abgeglichen()
    s.tabellen.health_shares.push(abschrift('symptoms'), abschrift('lab'))
    handeln(g, (d) => d.athletes[0].health.symptoms.shift())
    const r = await gesundheit(g, key)
    expect([r.reason, r.erased, r.shares]).toEqual([null, 1, 1])
    const weg = s.tabellen.health_entries.filter((z) => z.deleted_at)
    expect(weg).toHaveLength(1)
    expect(await inhalt(key, weg[0])).toEqual({ e: 'symptom:s1', d: null })
    expect(s.tabellen.health_shares.map((z) => z.category)).toEqual(['lab'])
    expect(hasConsent(g.d.athletes[0].health, 'symptoms')).toBe(true)
  })

  test('sie übersteht «Alle Daten löschen»: Gelöschtes kommt nicht zurück, das Übrige schon', async () => {
    const { g, key } = await abgeglichen()
    handeln(g, (d) => { d.athletes[0].diary.shift(); d.athletes[0].health.symptoms.shift() })
    modul.clearData()
    g.d = emptyData()
    await dokumente(g)
    await gesundheit(g, key)
    const a = g.d.athletes.find((x: any) => x.id === 'person-a')
    expect([a.diary.map((x: any) => x.id), a.health.symptoms.map((x: any) => x.id)]).toEqual([['d2'], ['s2']])
  })

  test('eine Person: Dokument, Zeitreihen, Gesundheit und Abschriften verschwinden, andere Personen bleiben', async () => {
    const { s, g } = await abgeglichen()
    handeln(g, (d) => d.athletes.push({ ...structuredClone(d.athletes[0]), id: 'person-b', name: 'Person B', diary: [{ ...tagebuch('b1'), updatedAt: new Date().toISOString() }] }))
    await dokumente(g)
    s.tabellen.health_shares.push(abschrift('symptoms'))
    handeln(g, (d) => { d.athletes = d.athletes.filter((a: any) => a.id !== 'person-a'); d.activeAthleteId = 'person-b' })
    const r = await dokumente(g)
    expect([r.ok, r.erased]).toEqual([true, 1])
    // Vom Dokument und den Zeitreihen bleibt der Grabstein, ohne Inhalt und ohne Tag: Fehlte die Zeile ganz,
    // lüde ein zweites Gerät mit der ausgelieferten Fassung die Person von selbst wieder hoch.
    const steine = [...s.tabellen.athlete_documents, ...s.tabellen.athlete_series].filter((z) => z.athlete_id === 'person-a')
    expect(steine.length).toBeGreaterThan(0)
    for (const z of steine) expect([z.deleted_at != null, z.document ?? z.payload, z.day ?? '1970-01-01']).toEqual([true, {}, '1970-01-01'])
    const uebrig = (t: string) => [...new Set(s.tabellen[t].filter((z) => !z.deleted_at || t.startsWith('health')).map((z) => z.athlete_id))]
    expect([uebrig('athlete_documents'), uebrig('athlete_series'), s.tabellen.health_entries.filter((z) => !z.deleted_at || z.payload !== 'v1.'), uebrig('health_shares')]).toEqual([['person-b'], ['person-b'], [], []])
    expect(g.d.athletes.map((a: any) => a.id)).toEqual(['person-b'])
  })

  test('eine Person, die auf dem Server jemand anderes ist, bleibt dort unangetastet', async () => {
    const { s, g } = await abgeglichen()
    handeln(g, (d) => d.athletes.push({ ...structuredClone(d.athletes[0]), id: 'person-b' }))
    s.tabellen.athlete_documents[0].document.createdAt = '2020-01-01T00:00:00.000Z'
    handeln(g, (d) => { d.athletes = d.athletes.filter((a: any) => a.id !== 'person-a') })
    await dokumente(g)
    expect(s.tabellen.athlete_documents.map((z) => z.athlete_id)).toContain('person-a')
  })

  test('auf einem anderen Gerät gelöscht: Dieses lädt sie nicht wieder hoch, sondern fragt', async () => {
    const { s, g } = await abgeglichen()
    for (const t of ['athlete_documents', 'athlete_series', 'health_entries']) s.tabellen[t] = []
    const r = await dokumente(g)
    expect([r.ok, r.gone, s.tabellen.athlete_documents, s.tabellen.athlete_series]).toEqual([false, ['person-a'], [], []])
    // Auch die Gesundheitsangaben nicht.
    await gesundheit(g, await schluessel('A'))
    expect(s.tabellen.health_entries).toEqual([])
    // Auch nach dem Abmelden, das den Abgleichstand vergisst.
    modul.clearSyncState()
    expect((await dokumente(g)).gone).toEqual(['person-a'])
    modul.keepGone('person-a')
    expect([(await dokumente(g)).ok, s.tabellen.athlete_documents.length, lebend(s, 'athlete_series')]).toEqual([true, 1, 2])
  })

  /** Die Person liegt auf zwei Geräten; das andere löscht sie. Zurück: dieses Gerät mit seinem Stand. */
  async function anderswoGeloescht() {
    const { s, g } = await abgeglichen()
    const hier = new Map(speicher)
    const zwei = { d: structuredClone(g.d) }
    speicher = new Map(speicher).set('kydon.device', 'anderes')
    handeln(zwei, (d) => { d.athletes.push({ ...structuredClone(d.athletes[0]), id: 'person-b', diary: [] }); d.athletes = d.athletes.filter((a: any) => a.id !== 'person-a'); d.activeAthleteId = 'person-b' })
    await dokumente(zwei)
    speicher = hier
    return { s, g }
  }

  test('Grabstein eines anderen Geräts, hier bekannt: Die Person fällt auch hier weg', async () => {
    const { s, g } = await anderswoGeloescht()
    const r = await dokumente(g)
    expect([r.ok, g.d.athletes.map((a: any) => a.id), modul.countDeletions()]).toEqual([true, ['person-b'], 0])
    expect(lebend(s, 'athlete_documents')).toBe(1)
  })

  test('Grabstein, aber dieses Gerät weiss nichts mehr vom Abgleich: Rückfrage; behalten lädt sie samt Tagebuch wieder hoch', async () => {
    const { s, g } = await anderswoGeloescht()
    modul.clearSyncState()
    speicher.delete('kydon.sync.known')
    for (let i = 0; i < 2; i++) {
      const r = await dokumente(g)
      expect([r.ok, r.gone, g.d.athletes.find((a: any) => a.id === 'person-a').diary.length]).toEqual([false, ['person-a'], 2])
      expect(lebend(s, 'athlete_documents')).toBe(1)
    }
    modul.keepGone('person-a')
    expect([(await dokumente(g)).ok, lebend(s, 'athlete_documents'), lebend(s, 'athlete_series')]).toEqual([true, 2, 2])
    expect((await dokumente(g)).gone).toEqual([])
    expect(g.d.athletes.find((a: any) => a.id === 'person-a').diary).toHaveLength(2)
  })

  test('unter der Kennung eines Grabsteins neu angelegt: Die neue Person bleibt hier und geht hinauf', async () => {
    const s = server('a')
    stelle(s)
    neuesGeraet()
    s.tabellen.athlete_documents.push({ owner_id: 'a', athlete_id: 'athlete-1', schema_version: 48, document: {}, device_id: 'anderes', deleted_at: '2026-12-01T00:00:00.000Z', updated_at: '2026-12-01T00:00:00.000Z' })
    const g = { d: bestand() as any }
    g.d.athletes[0].createdAt = '2026-12-20T00:00:00.000Z'
    const r = await dokumente(g)
    expect([r.ok, g.d.athletes[0].name, s.tabellen.athlete_documents[0].deleted_at, s.tabellen.athlete_documents[0].document.name]).toEqual([true, 'Person A', null, 'Person A'])
  })

  test('während eines Laufs gelöscht: Der ältere Stand des Laufs nimmt den Vermerk nicht zurück', async () => {
    const { s, g } = await abgeglichen()
    const beimStart = structuredClone(g.d)
    const id = `diary:${g.d.athletes[0].diary[0].id}`
    handeln(g, (d) => d.athletes[0].diary.shift())
    localStorage.setItem('kydon.data.v1', JSON.stringify(g.d))
    expect(modul.openDeletions('a', beimStart).map((m: any) => m.k)).toEqual([id])
    expect(modul.countDeletions()).toBe(1)
    const vorher = lebend(s, 'athlete_series')
    expect((await dokumente(g)).ok).toBe(true)
    expect(lebend(s, 'athlete_series')).toBe(vorher - 1)
    // Wirklich wieder da, etwa aus einer Datei: gilt nicht mehr als gelöscht.
    handeln(g, (d) => d.athletes[0].diary.shift())
    localStorage.setItem('kydon.data.v1', JSON.stringify(beimStart))
    expect(modul.openDeletions('a', beimStart)).toEqual([])
  })

  test('Vermerke eines Bestands gelten nie im Konto einer anderen Person', async () => {
    const { s, g } = await abgeglichen()
    handeln(g, (d) => d.athletes[0].diary.shift())
    s.ich = 'b'
    const vorher = JSON.stringify(s.tabellen)
    expect((await dokumente(g)).reason).toBe('foreign')
    expect(modul.openDeletions('b', g.d)).toEqual([])
    expect(JSON.stringify(s.tabellen)).toBe(vorher)
    expect(modul.countDeletions()).toBe(1)
  })
})

test.describe('Widerruf', () => {
  test('eine Kategorie verschwindet vom Server, auch Einträge, die dieses Gerät nie gesehen hat', async () => {
    const { s, g, key } = await abgeglichen()
    s.tabellen.health_shares.push(abschrift('symptoms'), abschrift('lab'))
    const hier = speicher
    const zwei = { d: structuredClone(g.d) }
    speicher = new Map(speicher).set('kydon.device', 'zweites')
    handeln(zwei, (d) => d.athletes[0].health.symptoms.push({ ...beschwerde('nur-dort'), updatedAt: new Date().toISOString() }))
    await gesundheit(zwei, key)
    const dort = speicher
    speicher = hier
    handeln(g, (d) => { d.athletes[0].health = withdrawConsent(d.athletes[0].health, 'symptoms', new Date().toISOString()) })
    s.tabellen.accounts[0] = { id: 'a', health_salt: 'salz', health_verifier: 'probe' }
    const r = await modul.eraseHealthNow(g.d)
    expect(r?.state).toBe('locked')
    // Ohne Phrase: Die Abschrift ist schon weg, das Übrige steht noch an und wird genannt.
    expect([s.tabellen.health_shares.map((z) => z.category), r!.pending > 0]).toEqual([['lab'], true])
    expect((await gesundheit(g, key)).erased).toBe(3)
    const uebrig = s.tabellen.health_entries.filter((z) => !z.deleted_at)
    expect((await Promise.all(uebrig.map((z) => inhalt(key, z)))).map((x: any) => x.e)).toEqual(['meta'])
    expect((await modul.eraseHealthNow(g.d))?.pending).toBe(0)
    speicher = dort
    await gesundheit(zwei, key)
    expect([hasConsent(zwei.d.athletes[0].health, 'symptoms'), zwei.d.athletes[0].health.symptoms]).toEqual([false, []])
  })

  test('er überträgt nichts Neues und lässt andere Kategorien stehen', async () => {
    const { s, g, key } = await abgeglichen()
    handeln(g, (d) => { d.athletes[0].health.consents.push(erlaubnis('cycle')); d.athletes[0].health.cycle = [{ id: 'c1', day: '2026-12-01', createdAt: AT, updatedAt: new Date().toISOString() }]; d.athletes[0].health.updatedAt = new Date().toISOString() })
    await gesundheit(g, key)
    handeln(g, (d) => { d.athletes[0].health = withdrawConsent(d.athletes[0].health, 'symptoms', new Date().toISOString()) })
    await gesundheit(g, key)
    const uebrig = await Promise.all(s.tabellen.health_entries.filter((z) => !z.deleted_at).map((z) => inhalt(key, z)))
    expect(uebrig.map((x: any) => x.e).sort()).toEqual(['cycle:c1', 'meta'])
  })

  test('die Synchronisierung ausschalten löscht nichts; «Serverstand löschen» löscht, das Gerät behält alles', async () => {
    const { s, g } = await abgeglichen()
    expect([lebend(s, 'athlete_documents'), lebend(s, 'athlete_series')]).toEqual([1, 2])
    expect(await modul.dropDocumentsOnServer(g.d)).toBe('ok')
    expect([s.tabellen.athlete_documents, s.tabellen.athlete_series, s.tabellen.health_entries.length]).toEqual([[], [], 3])
    expect(g.d.athletes[0].diary).toHaveLength(2)
    // Wieder einschalten: keine Rückfrage «anderswo gelöscht», alles geht neu hinauf.
    expect([(await dokumente(g)).ok, lebend(s, 'athlete_series')]).toEqual([true, 2])
  })

  test('«Serverstand löschen» nie mit fremdem Bestand auf dem Gerät und nie unter einem Team weg', async () => {
    const { s, g } = await abgeglichen()
    s.tabellen.team_members = [{ user_id: 'a' }, { user_id: 'trainer' }]
    expect(await modul.dropDocumentsOnServer(g.d)).toBe('team')
    s.tabellen.team_members = []
    s.ich = 'b'
    expect(await modul.dropDocumentsOnServer(g.d)).toBe('blocked')
    expect(lebend(s, 'athlete_documents')).toBe(1)
  })
})

test.describe('Der Server bestätigt, sonst bleibt es offen', () => {
  const loesche = (g: { d: any }) => handeln(g, (d) => d.athletes[0].health.symptoms.shift())

  test('Nachweis: Löschung und Widerruf stehen getrennt im Protokoll des Kontos', async () => {
    const { s, g, key } = await abgeglichen()
    loesche(g)
    await gesundheit(g, key)
    handeln(g, (d) => { d.athletes[0].health = withdrawConsent(d.athletes[0].health, 'symptoms', new Date().toISOString()) })
    await gesundheit(g, key)
    expect(s.nachweis.filter((n) => n.entries > 0).map((n) => [n.reason, n.entries])).toEqual([['deleted', 1], ['withdrawn', 1]])
  })

  test('ein Server ohne die Funktion: nichts gilt als gelöscht, es bleibt vorgemerkt und kommt nicht zurück; später wird es nachgeholt', async () => {
    const { s, g, key } = await abgeglichen()
    s.ohneFunktionen = true
    loesche(g)
    const r = await gesundheit(g, key)
    expect([r.reason, r.erased, modul.countDeletions(), lebend(s, 'health_entries')]).toEqual([null, 0, 1, 3])
    speicher.delete('kydon.health.sync.v1')
    s.tabellen.health_entries.forEach((z) => (z.device_id = 'anderes'))
    await gesundheit(g, key)
    expect(g.d.athletes[0].health.symptoms.map((x: any) => x.id)).toEqual(['s2'])
    s.ohneFunktionen = false
    expect((await gesundheit(g, key)).erased).toBe(1)
    expect([modul.countDeletions(), lebend(s, 'health_entries')]).toEqual([0, 2])
  })

  test('ohne Netz bleibt die Löschung stehen und wird wiederholt', async () => {
    const { s, g, key } = await abgeglichen()
    loesche(g)
    s.ohneNetz = true
    expect((await gesundheit(g, key)).ok).toBe(false)
    expect(modul.countDeletions()).toBe(1)
    s.ohneNetz = false
    expect((await gesundheit(g, key)).erased).toBe(1)
  })

  test('derselbe Eintrag nach dem Löschen neu erfasst: Er bleibt hier und geht wieder hinauf', async () => {
    const { s, g, key } = await abgeglichen()
    loesche(g)
    await gesundheit(g, key)
    handeln(g, (d) => { d.athletes[0].health.symptoms.push({ ...beschwerde('s1'), note: 'neu', updatedAt: new Date().toISOString() }) })
    expect((await gesundheit(g, key)).ok).toBe(true)
    expect(g.d.athletes[0].health.symptoms.map((x: any) => x.id).sort()).toEqual(['s1', 's2'])
    expect(lebend(s, 'health_entries')).toBe(3)
  })

  test('was der Server still überspringt, gilt nicht als hochgeladen', async () => {
    const { s, g, key } = await abgeglichen()
    handeln(g, (d) => { d.athletes[0].health.symptoms.push({ ...beschwerde('s9'), updatedAt: new Date().toISOString() }) })
    const id = await modul.opaqueId(key, 'symptom:s9')
    s.tabellen.health_entries.push({ owner_id: 'a', athlete_id: 'person-a', entry_id: id, payload: 'v1.', erased: true, deleted_at: null, updated_at: '2020-01-01T00:00:00.000Z' })
    const r = await gesundheit(g, key)
    expect([r.ok, r.reason]).toEqual([false, 'failed'])
  })

  test('«Zweitschrift löschen»: ohne Netz vorgemerkt; danach gesperrt, bis der Mensch wieder erlaubt', async () => {
    const { s, g, key } = await abgeglichen()
    s.tabellen.health_shares.push(abschrift('symptoms'))
    s.ohneNetz = true
    expect(await modul.dropHealthOnServer(g.d)).toBe(false)
    expect(await modul.eraseHealthNow(g.d)).toMatchObject({ pending: 1, state: 'offline' })
    expect(s.tabellen.health_entries).toHaveLength(3)
    s.ohneNetz = false
    expect(await modul.eraseHealthNow(g.d)).toMatchObject({ pending: 0, state: 'done' })
    expect([s.tabellen.health_entries, s.tabellen.health_shares]).toEqual([[], []])
    // Ein zweites Gerät mit dem Schlüssel lädt nichts wieder hoch und sagt, warum.
    const r = await gesundheit(g, key)
    expect([r.reason, r.locks.length, s.tabellen.health_entries.length, g.d.athletes[0].health.symptoms.length]).toEqual(['withdrawn', 1, 0, 2])
    // Nur mit dem Widerruf, den der Mensch gesehen hat.
    expect(await modul.allowHealthAgain([{ athleteId: '', at: '2020-01-01T00:00:00.000Z' }])).toBe(false)
    expect(await modul.allowHealthAgain(r.locks)).toBe(true)
    expect([(await gesundheit(g, key)).ok, lebend(s, 'health_entries')]).toEqual([true, 3])
  })
})

test.describe('Bestand der ausgelieferten Fassung (Schema 48)', () => {
  test('ihr Vermerk zählt: im selben Konto ohne Rückfrage weiter, in einem anderen nie', async () => {
    const s = server('a')
    stelle(s)
    speicher = new Map([['kydon.sync.user', 'a']])
    const g = { d: bestand() as any }
    expect(await dokumente(g)).toMatchObject({ ok: true, pushed: 1 })
    expect(modul.readOwner()).toEqual({ id: 'a', proven: true })
    speicher = new Map([['kydon.sync.user', 'a']])
    s.ich = 'b'
    expect((await dokumente(g)).reason).toBe('foreign')
    expect(s.tabellen.athlete_documents.map((z) => z.owner_id)).toEqual(['a'])
    expect(speicher.get('kydon.sync.user')).toBe('a')
  })

  test('ihre Vormerkung «gelöscht» wird noch zum Grabstein', async () => {
    const { s, g } = await abgeglichen()
    handeln(g, (d) => d.athletes.push({ ...structuredClone(d.athletes[0]), id: 'person-b', diary: [] }))
    await dokumente(g)
    g.d = { ...g.d, athletes: g.d.athletes.filter((a: any) => a.id !== 'person-a'), activeAthleteId: 'person-b' }
    speicher.set('kydon.sync.v1', JSON.stringify({ ...JSON.parse(speicher.get('kydon.sync.v1')!), deleted: { 'person-a': '2026-12-20T00:00:00.000Z' } }))
    await dokumente(g)
    expect(s.tabellen.athlete_documents.find((z) => z.athlete_id === 'person-a')!.deleted_at).toBeTruthy()
    expect(g.d.athletes.map((a: any) => a.id)).toEqual(['person-b'])
  })

  test('ihre Quarantäne bleibt lesbar; Widerruf und Löschen greifen auch dort', async () => {
    const alt = (kind: string, id: string, raw: unknown) => ({ kind, id, reason: 'alt', raw, savedAt: AT, schemaVersion: 48 })
    speicher.set('kydon.quarantine.v1', JSON.stringify([alt('health.symptoms', 'person-a/s9', { id: 's9' }), alt('diary', 'person-a/d9', { id: 'd9' }), alt('diary', 'person-b/d8', { id: 'd8' })]))
    expect([...modul.quarantinedIds('person-a')]).toEqual(['s9', 'd9'])
    modul.dropQuarantinedHealth('person-a', 'symptoms')
    expect([...modul.quarantinedIds('person-a')]).toEqual(['d9'])
    modul.dropQuarantine('person-a')
    expect(modul.readQuarantine().map((e) => e.id)).toEqual(['person-b/d8'])
    expect(JSON.parse(modul.exportQuarantine()).entries).toHaveLength(1)
  })
})
