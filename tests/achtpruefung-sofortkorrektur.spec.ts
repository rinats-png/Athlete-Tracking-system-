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
 * Achte Fremdprüfung (ed208b39): Gegenfälle zu S1 und S2.
 * `test.fail` steht für bestätigte Mängel, siehe docs/cloud/FREMDPRUEFUNG-SOFORTKORREKTUR.md.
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
      let ordnen = (z: Zeile[]) => z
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
        order: (k: string, wie?: { ascending?: boolean }) => {
          const richtung = wie?.ascending === false ? -1 : 1
          ordnen = (z) => [...z].sort((x, y) => (x[k] === y[k] ? 0 : x[k] > y[k] ? richtung : -richtung))
          return q
        },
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
          const r = ordnen(tun()).slice(0, grenze)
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
  const dir = mkdtempSync(path.join(tmpdir(), 'acht-'))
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

/** Person A und Person B, beide «athlete-1», jede auf ihrem Gerät. Dokument und Zweitschrift sind von A. */
async function zweiMenschen() {
  const { s, g: eins, key } = await abgeglichen()
  for (const t of ['athlete_documents', 'athlete_series', 'health_entries']) s.tabellen[t].forEach((z) => (z.athlete_id = 'athlete-1'))
  eins.d.athletes[0].id = eins.d.activeAthleteId = 'athlete-1'
  const speicherEins = speicher
  speicherEins.set('kydon.sync.v1', speicherEins.get('kydon.sync.v1')!.replaceAll('person-a', 'athlete-1'))
  neuesGeraet()
  speicher.set('kydon.device', 'zweites')
  const zwei = { d: bestand() as any }
  const b = zwei.d.athletes[0]
  b.name = 'Person B'
  b.createdAt = '2026-12-20T08:00:00.000Z'
  b.health.symptoms = [beschwerde('s-b')]
  return { s, key, eins, zwei, speicherEins, speicherZwei: speicher }
}

test('S1: Solange die Rückfrage offen ist, bleibt alles von Person A stehen', async () => {
  const { s, key, zwei } = await zweiMenschen()
  const vorher = lebend(s, 'health_entries')
  expect((await dokumente(zwei)).conflicts).toEqual(['athlete-1'])
  widerrufe(zwei)
  for (let i = 0; i < 3; i++) await gesundheit(zwei, key)
  expect([lebend(s, 'health_entries'), modul.countDeletions() > 0]).toEqual([vorher, true])
})

test('S1: Der angehaltene Widerruf trifft Person A auch nicht, nachdem die Rückfrage beantwortet ist', async () => {
  const { s, key, zwei } = await zweiMenschen()
  const vorher = lebend(s, 'health_entries')
  await dokumente(zwei)
  widerrufe(zwei)
  await gesundheit(zwei, key)
  // Der Hinweis rät genau dazu; der einzige Knopf heisst «Diesen Bestand hochladen».
  await modul.resolveWithLocal('athlete-1')
  await dokumente(zwei)
  await gesundheit(zwei, key)
  expect(lebend(s, 'health_entries')).toBe(vorher)
})

test('S1: Ohne Widerruf: Nach der Antwort bekommt Person B nicht die Gesundheitsangaben von Person A', async () => {
  const { key, zwei } = await zweiMenschen()
  await dokumente(zwei)
  await modul.resolveWithLocal('athlete-1')
  await dokumente(zwei)
  await gesundheit(zwei, key)
  expect(zwei.d.athletes[0].health.symptoms.map((x: any) => x.id)).toEqual(['s-b'])
})

test('S2: Ein Widerruf aus der ausgelieferten Fassung steht nur im Bestand und übersteht «Alle Daten löschen»', async () => {
  const { g, key } = await abgeglichen()
  // Die ausgelieferte Fassung vermerkt den Widerruf nur am Bestand.
  g.d.athletes[0].health = withdrawConsent(g.d.athletes[0].health, 'symptoms', jetzt())
  // Dort liegt er auch: Ohne gespeicherten Bestand wüsste niemand von dem Widerruf.
  modul.saveData(g.d)
  expect(modul.countDeletions()).toBe(0)
  modul.clearData()
  await modul.noteCleared()
  g.d = emptyData()
  await dokumente(g)
  await gesundheit(g, key)
  const a = g.d.athletes[0]
  expect([hasConsent(a.health, 'symptoms'), a.health.symptoms.length]).toEqual([false, 0])
})

test('S2: Widerruf, geleert, unter einem anderen Konto angemeldet: Er wirkt nie dort und bleibt für A offen', async () => {
  const { s, g } = await abgeglichen()
  widerrufe(g)
  modul.clearData()
  s.ich = 'b'
  const fremd = await schluessel('B')
  s.tabellen.health_entries.push({ owner_id: 'b', athlete_id: 'person-a', entry_id: 'x', payload: await modul.encryptJson(fremd, { e: 'symptom:x', d: {} }), device_id: 'y', updated_at: jetzt() })
  await modul.noteCleared()
  const vorher = lebend(s, 'health_entries')
  await gesundheit({ d: emptyData() }, fremd)
  expect([lebend(s, 'health_entries'), modul.countDeletions() > 0]).toEqual([vorher, true])
})

test('S1: Hat die ausgelieferte Fassung den Einwilligungsstand geschrieben, trifft es Person A nach der Antwort auch nicht', async () => {
  const { s, key, zwei } = await zweiMenschen()
  const meta = await modul.opaqueId(key, 'meta')
  const zeile = s.tabellen.health_entries.find((z) => z.entry_id === meta)!
  const inhalt: any = await modul.decryptJson(key, zeile.payload)
  delete inhalt.d.who
  zeile.payload = await modul.encryptJson(key, inhalt)
  const vorher = lebend(s, 'health_entries')
  await dokumente(zwei)
  widerrufe(zwei)
  await modul.resolveWithLocal('athlete-1')
  await dokumente(zwei)
  await gesundheit(zwei, key)
  expect(lebend(s, 'health_entries')).toBe(vorher)
})

test('S1: Nach der Antwort löscht «Person löschen» am zweiten Gerät nicht die Gesundheitszeilen von Person A', async () => {
  const { s, zwei } = await zweiMenschen()
  const vorher = lebend(s, 'health_entries')
  await dokumente(zwei)
  await modul.resolveWithLocal('athlete-1')
  await dokumente(zwei)
  handeln(zwei, (d) => { d.athletes = emptyData().athletes })
  // Eine andere Person rückt nach: Die gelöschte steht nur noch im Vermerk.
  zwei.d.athletes[0].id = zwei.d.activeAthleteId = 'jemand'
  modul.settleDeletions([])
  speicher.set('kydon.deletions.v1', JSON.stringify([{ o: 'a', a: 'athlete-1', c: '2026-12-20T08:00:00.000Z', k: 'person' }]))
  await dokumente(zwei)
  expect([lebend(s, 'health_entries'), s.tabellen.athlete_documents.filter((z) => z.athlete_id === 'athlete-1' && !z.deleted_at).length]).toEqual([vorher, 0])
})

test('S1: Solange die Rückfrage offen ist, wandert kein Tagebuch zwischen den beiden Personen; danach fehlt nichts', async () => {
  const { s, zwei } = await zweiMenschen()
  zwei.d.athletes[0].diary = [{ ...tagebuch('b1'), day: '2026-12-02' }]
  await dokumente(zwei)
  await dokumente(zwei)
  expect([zwei.d.athletes[0].diary.map((x: any) => x.id), s.tabellen.athlete_series.map((z) => z.entry_id).sort()]).toEqual([['b1'], ['d1', 'd2']])
  // «Es ist dieselbe Person»: Jetzt gehen beide Seiten zusammen.
  await modul.resolveWithLocal('athlete-1')
  await dokumente(zwei)
  expect([zwei.d.athletes[0].diary.map((x: any) => x.id).sort(), s.tabellen.athlete_series.map((z) => z.entry_id).sort()]).toEqual([['b1', 'd1', 'd2'], ['b1', 'd1', 'd2']])
})

test('Frisches Gerät ohne Dokumente: Nach dem ersten Holen bleibt es dieselbe Person, auch für das erste Gerät', async () => {
  const s = server('a')
  stelle(s)
  neuesGeraet()
  const key = await schluessel('A')
  const eins = { d: bestand() as any }
  await gesundheit(eins, key)
  const speicherEins = speicher
  neuesGeraet()
  speicher.set('kydon.device', 'zweites')
  const zwei = { d: emptyData() as any }
  zwei.d.athletes[0].createdAt = '2026-12-20T08:00:00.000Z'
  await gesundheit(zwei, key)
  widerrufe(zwei)
  const r = await gesundheit(zwei, key)
  expect([r.apart, lebend(s, 'health_entries')]).toEqual([[], 1])
  speicher = speicherEins
  expect((await gesundheit(eins, key)).apart).toEqual([])
  expect(eins.d.athletes[0].health.symptoms).toEqual([])
})

test('Der Einwilligungsstand der ausgelieferten Fassung wird beim ersten Abgleich des eigenen Geräts benannt', async () => {
  const s = server('a')
  stelle(s)
  neuesGeraet()
  const key = await schluessel('A')
  const g = { d: bestand() as any }
  await gesundheit(g, key)
  const meta = await modul.opaqueId(key, 'meta')
  const zeile = () => s.tabellen.health_entries.find((z) => z.entry_id === meta)!
  const inhalt: any = await modul.decryptJson(key, zeile().payload)
  delete inhalt.d.who
  zeile().payload = await modul.encryptJson(key, inhalt)
  await gesundheit(g, key)
  expect(((await modul.decryptJson(key, zeile().payload)) as any).d.who.n).toBe('Person A')
})

test('S2: Auch das Einlesen einer Datei nimmt den alten Widerruf nicht zurück', async () => {
  const { g, key } = await abgeglichen()
  const datei = JSON.stringify(g.d)
  g.d.athletes[0].health = withdrawConsent(g.d.athletes[0].health, 'symptoms', jetzt())
  modul.saveData(g.d)
  g.d = modul.importData(datei).data
  expect(modul.countDeletions()).toBe(1)
  modul.markOwner('a', true)
  await gesundheit(g, key)
  const a = g.d.athletes[0]
  expect([hasConsent(a.health, 'symptoms'), a.health.symptoms.length]).toEqual([false, 0])
})

test('S2: Ein schon vollzogener Widerruf wird beim Laden nicht wieder als offen vermerkt', async () => {
  const { g, key } = await abgeglichen()
  widerrufe(g)
  await gesundheit(g, key)
  modul.saveData(g.d)
  modul.loadData()
  expect(modul.countDeletions()).toBe(0)
})

/**
 * Zehnte Fremdprüfung (a1664c47), B1 und B2: Der Mensch handelt, während ein Lauf unterwegs ist,
 * beim n-ten Zugriff auf eine Tabelle. Der Bestand wird gespeichert wie in der App. Danach drei ruhige Läufe.
 */
async function waehrendDesLaufs(erster: boolean, tabelle: string, nr: number, tat: (d: any) => void) {
  const s = server('a')
  stelle(s)
  neuesGeraet()
  const d = bestand() as any
  d.athletes[0].id = d.activeAthleteId = 'person-a'
  d.athletes[0].diary = [tagebuch('d1'), tagebuch('d2')]
  const g = { d }
  modul.saveData(g.d)
  const lauf = async () => {
    await dokumente(g)
    modul.saveData(g.d)
  }
  if (!erster) await lauf()
  const at = jetzt()
  handeln(g, (x) => x.athletes[0].diary.push({ ...tagebuch('d3'), day: '2026-12-03', createdAt: at, updatedAt: at }))
  modul.saveData(g.d)
  await warten()
  const echt = s.from.bind(s)
  let n = 0
  let getan = false
  s.from = ((name: string) => {
    if (name === tabelle && ++n === nr) {
      getan = true
      handeln(g, tat)
      modul.saveData(g.d)
    }
    return echt(name)
  }) as typeof s.from
  await lauf()
  s.from = echt
  expect(getan, 'die Handlung fiel in den Lauf').toBe(true)
  for (let i = 0; i < 3; i++) await lauf()
  const oben = s.tabellen.athlete_series.filter((z) => !z.deleted_at).map((z) => z.entry_id).sort()
  return { oben, hier: (g.d.athletes[0]?.diary ?? []).map((x: any) => x.id).sort(), s }
}

for (const erster of [true, false]) {
  const welcher = erster ? 'erster Lauf' : 'späterer Lauf'
  for (const [wann, tabelle, nr] of [['vor den Löschvermerken', 'athlete_documents', 1], ['beim Holen der Einträge', 'athlete_series', 1], ['beim Schreiben der Einträge', 'athlete_series', 2]] as const) {
    test(`B1, ${welcher}: ${wann} gelöscht, bleibt der Eintrag gelöscht`, async () => {
      for (const id of ['d1', 'd3']) {
        const r = await waehrendDesLaufs(erster, tabelle, nr, (d) => { d.athletes[0].diary = d.athletes[0].diary.filter((x: any) => x.id !== id) })
        const soll = ['d1', 'd2', 'd3'].filter((x) => x !== id)
        expect([r.oben, r.hier], id).toEqual([soll, soll])
      }
    })

    test(`B2, ${welcher}: ${wann} erfasst, kommt der Eintrag hinauf`, async () => {
      const at = () => new Date().toISOString()
      const r = await waehrendDesLaufs(erster, tabelle, nr, (d) => d.athletes[0].diary.push({ ...tagebuch('d4'), day: '2026-12-04', createdAt: at(), updatedAt: at() }))
      expect([r.oben, r.hier]).toEqual([['d1', 'd2', 'd3', 'd4'], ['d1', 'd2', 'd3', 'd4']])
    })
  }

  test(`B1, ${welcher}: Eine währenddessen gelöschte Person kommt nicht zurück`, async () => {
    const r = await waehrendDesLaufs(erster, 'athlete_documents', 1, (d) => {
      const neu = structuredClone(bestand().athletes[0]) as any
      d.athletes = [{ ...neu, id: 'neu-1', name: 'Person N', createdAt: AT.replace('08', '09') }]
      d.activeAthleteId = 'neu-1'
    })
    expect(r.s.tabellen.athlete_documents.filter((z) => !z.deleted_at).map((z) => z.athlete_id)).toEqual(['neu-1'])
    expect(r.oben).toEqual([])
  })
}

test('B2: Kurz vor dem Lauf erfasst, vom Lauf aber noch nicht gesehen: kommt beim nächsten Mal hinauf', async () => {
  const { s, g } = await abgeglichen()
  const frueher = jetzt()
  handeln(g, (d) => d.athletes[0].diary.push({ ...tagebuch('d8'), day: '2026-12-08', createdAt: frueher, updatedAt: frueher }))
  await warten()
  const at = jetzt()
  await warten()
  // Der Lauf beginnt mit dem Stand vor d9 und bringt selbst etwas hinauf.
  await dokumente(g)
  handeln(g, (d) => d.athletes[0].diary.push({ ...tagebuch('d9'), day: '2026-12-09', createdAt: at, updatedAt: at }))
  await dokumente(g)
  expect(s.tabellen.athlete_series.map((z) => z.entry_id).sort()).toEqual(['d1', 'd2', 'd8', 'd9'])
})

/** Dasselbe im Gesundheitsabgleich; der n-te Zugriff zählt über alle Tabellen. */
async function waehrendDerGesundheit(nr: number, tat: (d: any) => void) {
  const { s, g, key } = await abgeglichen()
  const at = jetzt()
  handeln(g, (d) => d.athletes[0].health.symptoms.push({ ...beschwerde('s3'), createdAt: at, updatedAt: at }))
  modul.saveData(g.d)
  await warten()
  const echt = s.from.bind(s)
  let n = 0
  s.from = ((name: string) => {
    if (++n === nr) {
      handeln(g, tat)
      modul.saveData(g.d)
    }
    return echt(name)
  }) as typeof s.from
  await gesundheit(g, key)
  s.from = echt
  modul.saveData(g.d)
  for (let i = 0; i < 3; i++) await gesundheit(g, key)
  return { fiel: n >= nr, oben: lebend(s, 'health_entries'), hier: g.d.athletes[0].health.symptoms.map((x: any) => x.id).sort() }
}

test('B1, Gesundheit: Zu jedem Zeitpunkt eines Laufs gelöscht, bleibt die Angabe gelöscht', async () => {
  let faelle = 0
  for (let nr = 1; nr < 20; nr++) {
    const r = await waehrendDerGesundheit(nr, (d) => { d.athletes[0].health.symptoms = d.athletes[0].health.symptoms.filter((x: any) => x.id !== 's3') })
    if (!r.fiel) break
    faelle += 1
    // Der Einwilligungsstand und zwei Angaben.
    expect([r.oben, r.hier], `Zugriff ${nr}`).toEqual([3, ['s1', 's2']])
  }
  expect(faelle).toBeGreaterThan(3)
})

test('B2, Gesundheit: Zu jedem Zeitpunkt eines Laufs erfasst, kommt die Angabe hinauf', async () => {
  let faelle = 0
  for (let nr = 1; nr < 20; nr++) {
    const r = await waehrendDerGesundheit(nr, (d) => { const at = jetzt(); d.athletes[0].health.symptoms.push({ ...beschwerde('s4'), createdAt: at, updatedAt: at }) })
    if (!r.fiel) break
    faelle += 1
    expect([r.oben, r.hier], `Zugriff ${nr}`).toEqual([5, ['s1', 's2', 's3', 's4']])
  }
  expect(faelle).toBeGreaterThan(3)
})
