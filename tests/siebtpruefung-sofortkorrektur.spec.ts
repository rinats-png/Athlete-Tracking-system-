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
 * Siebte Fremdprüfung (52cc0896): Löschung, Widerruf und geführter Erstabgleich.
 * Die sieben als `test.fail` markierten Mängel sind behoben, siehe docs/sprint/SOFORTKORREKTUR.md (0g).
 * Der Server ist nachgestellt. Alle Angaben sind erfunden.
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
  const dir = mkdtempSync(path.join(tmpdir(), 'siebt-'))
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

const jetzt = () => new Date().toISOString()
const widerrufe = (g: { d: any }) => handeln(g, (d) => { d.athletes[0].health = withdrawConsent(d.athletes[0].health, 'symptoms', jetzt()) })

test('Widerruf einer Person trifft nie eine andere, die auf dem Server gleich heisst', async () => {
  const { s, g, key } = await abgeglichen()
  // Auf dem Server heisst Person A wie überall die erste Person.
  for (const t of ['athlete_documents', 'athlete_series', 'health_entries']) s.tabellen[t].forEach((z) => (z.athlete_id = 'athlete-1'))
  s.tabellen.athlete_documents[0].document.id = 'athlete-1'
  const vorher = lebend(s, 'health_entries')
  neuesGeraet()
  speicher.set('kydon.device', 'zweites')
  const d = bestand() as any
  d.athletes[0].name = 'Person B'
  d.athletes[0].createdAt = '2026-12-20T08:00:00.000Z'
  const zwei = { d }
  expect((await dokumente(zwei)).conflicts).toEqual(['athlete-1'])
  widerrufe(zwei)
  await gesundheit(zwei, key)
  expect(g.d.athletes[0].name).toBe('Person A')
  expect(lebend(s, 'health_entries')).toBe(vorher)
})

test('geleerter namenloser Athlet: «Stand vom Server übernehmen» löst die Rückfrage auf', async () => {
  const { s, g } = await abgeglichen()
  handeln(g, (d) => { const a = d.athletes[0]; a.name = ''; a.notes = ''; a.diary = []; a.health.symptoms = [] })
  // Das andere Gerät hat inzwischen einen Namen eingetragen.
  Object.assign(s.tabellen.athlete_documents[0].document, { name: 'Neuer Name' })
  s.tabellen.athlete_documents[0].updated_at = jetzt()
  expect((await dokumente(g)).conflicts).toEqual(['person-a'])
  const r = await dokumente(g, 'person-a')
  expect([r.conflicts, g.d.athletes[0].name]).toEqual([[], 'Neuer Name'])
  expect(s.tabellen.athlete_documents[0].document.name).toBe('Neuer Name')
})

test('Widerruf ohne Verbindung, danach «Alle Daten löschen»: Er gilt weiter', async () => {
  const { s, g, key } = await abgeglichen()
  const zwei = { d: structuredClone(g.d) }
  const hier = speicher
  speicher = new Map(speicher).set('kydon.device', 'zweites')
  handeln(zwei, (d) => d.athletes[0].health.symptoms.push({ ...beschwerde('nur-dort'), updatedAt: jetzt() }))
  await gesundheit(zwei, key)
  speicher = hier
  s.ohneNetz = true
  widerrufe(g)
  expect((await gesundheit(g, key)).ok).toBe(false)
  s.ohneNetz = false
  modul.clearData()
  g.d = emptyData()
  await dokumente(g)
  await gesundheit(g, key)
  await gesundheit(g, key)
  const a = g.d.athletes.find((x: any) => x.id === 'person-a')
  expect([hasConsent(a.health, 'symptoms'), a.health.symptoms.map((x: any) => x.id)]).toEqual([false, []])
})

test('Widerruf auf einem Server ohne die Funktion: Der Trainer sieht die Abschrift nicht länger', async () => {
  const { s, g, key } = await abgeglichen()
  s.tabellen.health_shares.push(abschrift('symptoms'))
  s.ohneFunktionen = true
  widerrufe(g)
  await gesundheit(g, key)
  expect(s.tabellen.health_shares).toEqual([])
})

test('Kontowechsel: Vermerke und «Zweitschrift löschen» des ersten Kontos wirken nie im zweiten', async () => {
  const { s, g, key } = await abgeglichen()
  handeln(g, (d) => { d.athletes[0].diary.shift(); d.athletes[0].health.symptoms.shift() })
  s.ohneNetz = true
  await modul.dropHealthOnServer(g.d)
  s.ohneNetz = false
  for (const t of ['athlete_documents', 'athlete_series', 'health_entries']) s.tabellen[t].push(...structuredClone(s.tabellen[t]).map((z) => ({ ...z, owner_id: 'b' })))
  const vonB = () => JSON.stringify(['athlete_documents', 'athlete_series', 'health_entries'].map((t) => s.tabellen[t].filter((z) => z.owner_id === 'b')))
  const vorher = vonB()
  s.ich = 'b'
  await modul.eraseHealthNow(g.d)
  expect((await dokumente(g)).reason).toBe('foreign')
  expect((await gesundheit(g, key)).reason).toBe('foreign')
  expect(vonB()).toBe(vorher)
  // B leert das Gerät und gleicht ab: bekommt nur Eigenes, ganz.
  modul.clearData()
  await modul.noteCleared()
  g.d = emptyData()
  expect((await dokumente(g)).reason).toBe(null)
  expect(g.d.athletes[0].diary).toHaveLength(2)
  // Neu geschrieben werden darf die eigene Zeile, gelöscht nichts.
  expect(['athlete_documents', 'athlete_series', 'health_entries'].map((t) => s.tabellen[t].filter((z) => z.owner_id === 'b' && !z.deleted_at).length)).toEqual([1, 2, 3])
})

test('auf einem Gerät gelöscht, auf dem zweiten älter vorhanden: kommt nicht zurück, auch nach Abmelden dort', async () => {
  const { s, g, key } = await abgeglichen()
  const hier = speicher
  const zwei = { d: structuredClone(g.d) }
  const dort = new Map(speicher).set('kydon.device', 'zweites')
  handeln(g, (d) => { d.athletes[0].diary.shift(); d.athletes[0].health.symptoms.shift() })
  await dokumente(g)
  await gesundheit(g, key)
  speicher = dort
  modul.clearSyncState()
  await dokumente(zwei)
  await gesundheit(zwei, key)
  await dokumente(zwei)
  expect([zwei.d.athletes[0].diary.map((x: any) => x.id), zwei.d.athletes[0].health.symptoms.map((x: any) => x.id)]).toEqual([['d2'], ['s2']])
  expect([lebend(s, 'athlete_series'), lebend(s, 'health_entries')]).toEqual([1, 2])
  speicher = hier
})

test('Abbruch mitten in der Personenlöschung: Der nächste Lauf vollendet sie', async () => {
  const { s, g } = await abgeglichen()
  handeln(g, (d) => { d.athletes.push({ ...structuredClone(d.athletes[0]), id: 'person-b', name: 'Person B', diary: [] }); d.athletes = d.athletes.filter((a: any) => a.id !== 'person-a') })
  const echt = s.rpc
  let n = 0
  s.rpc = ((name?: string, w?: Zeile) => (name === 'delete_health_entries' && n++ === 0 ? Promise.resolve({ data: null, error: { message: 'Abbruch' } }) : echt(name, w))) as never
  expect((await dokumente(g)).ok).toBe(false)
  expect(s.tabellen.athlete_documents).toHaveLength(1)
  expect(modul.countDeletions()).toBeGreaterThan(0)
  await dokumente(g)
  // Von der Person bleibt der Grabstein ohne Inhalt (loeschung-widerruf.spec.ts, «eine Person»).
  expect(s.tabellen.athlete_documents.filter((z) => !z.deleted_at).map((z) => z.athlete_id)).toEqual(['person-b'])
  expect(s.tabellen.health_entries.filter((z) => !z.deleted_at)).toEqual([])
})

test('Erstabgleich: ohne belegten Bestand kein eigener Weg, auch nicht durch Bestätigen', async () => {
  const s = server('a')
  stelle(s)
  neuesGeraet(null)
  const d = bestand()
  expect(await modul.checkStore(d)).toMatchObject({ verdict: 'unknown', claimable: false })
  expect(await modul.claimStore(d)).toBe(false)
  expect((await dokumente({ d })).reason).toBe('unknown_store')
  expect(s.tabellen.athlete_documents).toEqual([])
})

test('Erstabgleich nach einem Teambeitritt: Was die Karte verspricht, geschieht', async () => {
  const s = server('a')
  stelle(s)
  neuesGeraet()
  const g = { d: bestand() as any }
  g.d.athletes[0].id = g.d.activeAthleteId = 'person-a'
  s.pool = 'inhaber'
  // Die Karte erscheint nur bei «own» und sagt: «Beide Seiten werden zusammengeführt.»
  expect((await modul.checkStore(g.d))?.verdict).toBe('own')
  await dokumente(g)
  expect(g.d.athletes.map((a: any) => a.name)).toContain('Person A')
})

test('«Serverstand löschen» nimmt auch die geteilten Check-ins mit', async () => {
  const { s, g } = await abgeglichen()
  s.tabellen.shared_checkins.push({ owner_id: 'a', day: '2026-12-01', energy: 3 })
  expect(await modul.dropDocumentsOnServer(g.d)).toBe('ok')
  expect(s.tabellen.shared_checkins).toEqual([])
})

for (const abbruch of [false, true]) test(`Beitritt mit eigenem Bestand${abbruch ? ', erster Abgleich mittendrin abgebrochen' : ''}: Arbeit im Team landet beim Inhaber`, async () => {
  const { s } = await abgeglichen()
  // Der Bestand oben gehört dem Inhaber; der Trainer kommt mit eigenem, abgeglichenem Bestand.
  s.ich = 'trainer'
  neuesGeraet('trainer')
  speicher.set('kydon.device', 'trainergeraet')
  const g = { d: bestand() as any }
  g.d.athletes[0].id = g.d.activeAthleteId = 'eigen-t'
  g.d.athletes[0].name = 'Eigener Athlet'
  await dokumente(g)
  s.pool = 'a'
  if (abbruch) {
    // Seite zu, kaum dass die Dokumente da sind.
    const echt = s.from
    s.from = (name: string) => { if (name === 'athlete_series') throw new Error('Seite geschlossen'); return echt(name) }
    await expect(dokumente(g)).rejects.toThrow('Seite geschlossen')
    s.from = echt
  } else await dokumente(g)
  expect(g.d.athletes.map((a: any) => a.name)).toEqual(['Person A'])
  handeln(g, (d) => { d.athletes[0].notes = 'vom Trainer' })
  const r = await dokumente(g)
  expect([r.reason, r.conflicts, r.gone]).toEqual([null, [], []])
  expect(s.tabellen.athlete_documents.find((z) => z.owner_id === 'a')!.document.notes).toBe('vom Trainer')
  s.pool = null
  await dokumente(g)
  expect(g.d.athletes.map((a: any) => a.name)).toEqual(['Eigener Athlet'])
})

test('Zwei Personen gleicher Kennung ohne Dokumente auf dem Server: verschiedene Namen halten an, danach geht nichts verloren', async () => {
  const s = server('a')
  stelle(s)
  neuesGeraet()
  const key = await schluessel('A')
  const eins = { d: bestand() as any }
  await gesundheit(eins, key)
  const vorher = lebend(s, 'health_entries')
  neuesGeraet()
  speicher.set('kydon.device', 'zweites')
  const zwei = { d: bestand() as any }
  zwei.d.athletes[0].name = 'Person B'
  zwei.d.athletes[0].createdAt = '2026-12-20T08:00:00.000Z'
  zwei.d.athletes[0].health.symptoms = [beschwerde('s-b')]
  widerrufe(zwei)
  const r = await gesundheit(zwei, key)
  expect([r.apart, lebend(s, 'health_entries'), modul.countDeletions() > 0]).toEqual([['athlete-1'], vorher, true])
})

test('Ohne Dokumente, nach «Alle Daten löschen»: der offene Widerruf trifft keine andere Person gleicher Kennung', async () => {
  const s = server('a')
  stelle(s)
  neuesGeraet()
  const key = await schluessel('A')
  await gesundheit({ d: bestand() as any }, key)
  const vorher = lebend(s, 'health_entries')
  neuesGeraet()
  speicher.set('kydon.device', 'zweites')
  const zwei = { d: bestand() as any }
  zwei.d.athletes[0].name = 'Person B'
  zwei.d.athletes[0].createdAt = '2026-12-20T08:00:00.000Z'
  widerrufe(zwei)
  zwei.d = emptyData() // «Alle Daten löschen»: nur der Vermerk bleibt
  await gesundheit(zwei, key)
  expect([lebend(s, 'health_entries'), modul.countDeletions() > 0]).toEqual([vorher, true])
})

test('Ohne Dokumente, Einwilligungsstand der ausgelieferten Fassung ohne Person: unklar, also angehalten', async () => {
  const s = server('a')
  stelle(s)
  neuesGeraet()
  const key = await schluessel('A')
  await gesundheit({ d: bestand() as any }, key)
  const meta = await modul.opaqueId(key, 'meta')
  const zeile = s.tabellen.health_entries.find((z) => z.entry_id === meta)!
  const inhalt: any = await modul.decryptJson(key, zeile.payload)
  delete inhalt.d.who
  zeile.payload = await modul.encryptJson(key, inhalt)
  const vorher = lebend(s, 'health_entries')
  neuesGeraet()
  speicher.set('kydon.device', 'zweites')
  const zwei = { d: bestand() as any }
  zwei.d.athletes[0].name = 'Person B'
  zwei.d.athletes[0].createdAt = '2026-12-20T08:00:00.000Z'
  widerrufe(zwei)
  const r = await gesundheit(zwei, key)
  expect([r.apart, lebend(s, 'health_entries'), modul.countDeletions() > 0]).toEqual([['athlete-1'], vorher, true])
})

test('Weist der Server eine Person ab, gehen die übrigen trotzdem hinauf, und die Änderung bleibt hier', async () => {
  const s = server('a')
  stelle(s)
  neuesGeraet()
  const g = { d: bestand() as any }
  g.d.athletes.push({ ...structuredClone(g.d.athletes[0]), id: 'zweite', name: 'Person Z' })
  await dokumente(g)
  await dokumente(g)
  handeln(g, (d) => { for (const a of d.athletes) a.notes = 'neu' })
  const von = s.from
  s.from = (name: string) => {
    const q = von(name)
    const update = q.update
    let ab = false
    const eq = q.eq
    const weiter = q.then
    let schreibt = false
    q.update = (z: Zeile) => ((schreibt = true), update(z))
    q.eq = (k: string, v: unknown) => { if (schreibt && v === 'athlete-1') ab = true; return eq(k, v) }
    q.then = (fertig: (v: unknown) => void) => (ab && name === 'athlete_documents' ? fertig({ data: null, error: { message: 'abgewiesen' }, status: 403 }) : weiter(fertig))
    return q
  }
  const r = await dokumente(g)
  const dort = (id: string) => s.tabellen.athlete_documents.find((z) => z.athlete_id === id)!.document.notes
  expect([r.reason, r.refused, dort('athlete-1'), dort('zweite'), g.d.athletes[0].notes]).toEqual([null, ['athlete-1'], 'Notiz A', 'neu', 'neu'])
})
