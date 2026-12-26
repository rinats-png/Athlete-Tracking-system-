import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { build } from 'vite'
import { eingewilligt, rpc } from './gesundheitsserver'
import { emptyData } from '../src/lib/store/schema'
import { HEALTH_CONSENT_VERSION } from '../src/lib/store/schema'
import { mergeSeries } from '../src/lib/supabase/series'
import { grantConsent, hasConsent, withdrawConsent } from '../src/domain/health'

/** Alle Angaben sind erfunden, der Server ist nachgestellt (wie in drittpruefung-sofortkorrektur.spec.ts). */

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

type Module = typeof import('../src/lib/supabase/healthSync') & typeof import('../src/lib/supabase/sync') & typeof import('../src/lib/health/crypto') & typeof import('../src/lib/store/localStore') & typeof import('../src/lib/store/quarantine') & typeof import('../src/lib/store/storeOwner') & typeof import('../src/lib/store/teamOrigin') & typeof import('../src/lib/supabase/checkinShare') & typeof import('../src/lib/supabase/storeClaim') & typeof import('../src/lib/store/replacedCopy')

let modul: Module
let speicher: Map<string, string>

/** Der echte Code aus src; nur ./client ist ersetzt. */
test.beforeAll(async () => {
  const root = path.resolve(import.meta.dirname, '..')
  const dir = mkdtempSync(path.join(tmpdir(), 'drittpruefung-'))
  const eingang = path.join(dir, 'eingang.ts')
  const aus = (p: string) => `export * from ${JSON.stringify(path.join(root, 'src/lib', p))}\n`
  writeFileSync(eingang, ['supabase/healthSync.ts', 'supabase/sync.ts', 'health/crypto.ts', 'store/localStore.ts', 'store/quarantine.ts', 'store/storeOwner.ts', 'store/teamOrigin.ts', 'supabase/checkinShare.ts', 'supabase/storeClaim.ts', 'store/replacedCopy.ts'].map(aus).join(''))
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

/** Ein Gerät mit eigenem Speicher, eigenem Bestand und eigener Uhr. */
async function geraet(name: string, key: any, versatz = 0) {
  const { mergeHealth } = await import('../src/lib/health/sync')
  const eigen = new Map([...(name ? [['kydon.device', name] as [string, string]] : []), ['kydon.store.owner', JSON.stringify({ id: 'a', proven: true })]])
  const g = {
    d: bestand(),
    get health() { return g.d.athletes[0].health },
    set health(h) { g.d = { ...g.d, athletes: [{ ...g.d.athletes[0], health: h }] } },
    erteilen: (k: any) => { g.health = { ...grantConsent(g.health, k, uhr(versatz)), updatedAt: uhr(versatz) } },
    widerrufen: (k: any) => { g.health = { ...withdrawConsent(g.health, k, uhr(versatz)), updatedAt: uhr(versatz) } },
    stand: async (wert: string) => void eigen.set('kydon.health.sync.v1', wert),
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
/** Durchgang am echten Stapel, W1 und W2 (docs/sprint/FREMDPRUEFUNG-SOFORTKORREKTUR.md). Hier nachgestellt. */
test.describe('Frisches Gerät', () => {
  const adopt = async () => (await import('../src/lib/store/adopt')).adoptAthletes
  /** Wie der Bildschirm: übernimmt, was `syncOnce` holt. */
  const dokumente = async (g: { d: any }, holen?: string) => {
    const uebernehmen = await adopt()
    const ablegen = (await import('../src/lib/store/adopt')).adoptSaved
    const reihen = (zeilen: any[]) => {
      g.d = { ...g.d, athletes: g.d.athletes.map((a: any) => mergeSeries(a, zeilen).athlete) }
      modul.saveData(g.d)
      return zeilen.length
    }
    const r = await modul.syncOnce(g.d, (rein: any[], adopt: any = uebernehmen) => {
      const n = ablegen(g.d, rein, adopt, modul.saveData)
      g.d = n.store
      return n.refused
    }, reihen, () => g.d, holen)
    await warten()
    return r
  }
  const neuesGeraet = () => void (speicher = new Map([['kydon.store.owner', JSON.stringify({ id: 'a', proven: true })]]))
  async function aufDemServer() {
    const s = server('a')
    stelle(s)
    neuesGeraet()
    await dokumente({ d: bestand() })
    expect(s.tabellen.athlete_documents.map((z) => z.document.name)).toEqual(['Person A'])
    neuesGeraet()
    return s
  }

  /*
   * W1 (docs/sync/WIEDERHERSTELLUNG.md, Abschnitt 6): Auf jedem neuen Gerät läuft zuerst der Einstieg. Er schreibt
   * Profil und Körpergewicht, der Platzhalter ist danach nicht mehr leer – und «Diesen Bestand hochladen» ersetzte
   * das volle Dokument im Konto durch ein leeres.
   */
  const ergebnis = { id: 'e-1', testSlug: 'cmj', performedAt: AT, createdAt: AT, values: { height: 40 }, metrics: {}, score: null }
  const gewicht = (id: string, kg: number) => ({ id, measuredOn: '2026-12-01', bodyWeightKg: kg, bodyFatPercent: null, restingHr: null })
  async function vollesKonto() {
    const s = server('a')
    stelle(s)
    neuesGeraet()
    const d = bestand()
    d.athletes[0].createdAt = AT
    d.athletes[0].results = [ergebnis] as never
    await dokumente({ d })
    expect(s.tabellen.athlete_documents[0].document.results).toHaveLength(1)
    neuesGeraet()
    return s
  }
  function eingerichtet() {
    const g = { d: emptyData() as any }
    Object.assign(g.d.athletes[0].profile, { onboardingCompletedAt: AT, heightCm: 180, sex: 'male' })
    g.d.athletes[0].biometrics = [gewicht('g-neu', 80)]
    return g
  }
  const dokument = (s: ReturnType<typeof server>) => s.tabellen.athlete_documents[0].document

  test('neues Gerät nach dem Einstieg: «hochladen» ersetzt das volle Dokument nicht durch ein leeres', async () => {
    const s = await vollesKonto()
    const g = eingerichtet()
    expect((await dokumente(g)).conflicts).toEqual(['athlete-1'])
    // Wie der Knopf «Diesen Bestand hochladen», auch zweimal.
    for (let i = 0; i < 2; i++) {
      await modul.resolveWithLocal('athlete-1')
      expect((await dokumente(g)).conflicts).toEqual(['athlete-1'])
      expect([dokument(s).name, dokument(s).results.length]).toEqual(['Person A', 1])
    }
    // Wie der Knopf «Athleten vom Server holen».
    expect((await dokumente(g, 'athlete-1')).conflicts).toEqual([])
    expect(g.d.athletes.map((a: any) => [a.name, a.results.length])).toEqual([['Person A', 1]])
    expect((await dokumente(g)).conflicts).toEqual([])
    expect([dokument(s).name, dokument(s).results.length]).toEqual(['Person A', 1])
  })

  test('selbst geleert bleibt geleert: Auf dem abgeglichenen Gerät geht die Löschung hinauf', async () => {
    const s = await vollesKonto()
    const g = { d: emptyData() as any }
    await dokumente(g)
    g.d.athletes[0].results = []
    g.d.athletes[0].notes = ''
    expect((await dokumente(g)).conflicts).toEqual([])
    expect(dokument(s).results).toEqual([])
  })

  test('ohne Netz und im fremden Konto ändert sich am Server nichts', async () => {
    const s = await vollesKonto()
    const g = eingerichtet()
    await dokumente(g)
    Object.assign(globalThis, { __server: null })
    expect(await modul.resolveWithLocal('athlete-1')).toBe(false)
    expect((await dokumente(g, 'athlete-1')).reason).toBe('offline')
    stelle(s)
    s.ich = 'b'
    expect((await dokumente(g, 'athlete-1')).reason).toBe('foreign')
    expect(dokument(s).results).toHaveLength(1)
    expect(g.d.athletes[0].results).toEqual([])
  })

  /* Wer am neuen Gerät schon etwas eingetragen hat, darf hochladen – aber nichts geht ohne Kopie verloren. */
  const KOPIE = 'kydon.sync.replaced.v1'
  const EIGENES: [string, (a: any) => void][] = [
    ['ein Ergebnis aus dem Einstieg', (a) => (a.results = [{ ...ergebnis, id: 'e-neu' }])],
    ['ein Check-in', (a) => (a.diary = [{ id: 'd-neu', day: '2026-12-02', energy: 3, createdAt: AT, updatedAt: AT }])],
    ['ein zweites Gewicht', (a) => a.biometrics.push(gewicht('g-zwei', 81))],
    ['ein Name', (a) => (a.name = 'Person neu')],
  ]
  async function neuMit(eintragen: (a: any) => void) {
    const s = await vollesKonto()
    const g = eingerichtet()
    eintragen(g.d.athletes[0])
    expect((await dokumente(g)).conflicts).toEqual(['athlete-1'])
    return { s, g }
  }
  const voll = () => {
    const laden = speicher.set.bind(speicher)
    globalThis.localStorage.setItem = (k: string, v: string) => {
      if (k === KOPIE) throw new Error('voll')
      laden(k, v)
    }
  }

  for (const [was, eintragen] of EIGENES) {
    test(`neues Gerät, ${was}: «hochladen» sichert zuerst den Serverstand`, async () => {
      const { g } = await neuMit(eintragen)
      await modul.resolveWithLocal('athlete-1')
      await dokumente(g)
      expect(speicher.get(KOPIE) ?? '').toContain('Person A')
      const [kopie] = modul.readReplaced()
      const datei = modul.importData(modul.replacedFile(kopie))
      expect(datei.data!.athletes.map((a) => [a.name, a.results.map((r) => r.id)])).toEqual([['Person A', ['e-1']]])
    })

    test(`neues Gerät, ${was}: «vom Server holen» sichert zuerst den Stand hier`, async () => {
      const { s, g } = await neuMit(eintragen)
      const vorher = structuredClone(g.d.athletes[0])
      expect(modul.keepBeforeTake(g.d.athletes[0])).toBe(true)
      expect((await dokumente(g, 'athlete-1')).conflicts).toEqual([])
      expect(g.d.athletes.map((a: any) => [a.name, a.results.map((r: any) => r.id)])).toEqual([['Person A', ['e-1']]])
      expect(dokument(s).results.map((r: any) => r.id)).toEqual(['e-1'])
      expect(modul.readReplaced().map((k) => [k.side, k.athlete])).toEqual([['local', vorher]])
    })
  }

  test('Speicher voll: weder hochladen noch ersetzen', async () => {
    const { s, g } = await neuMit(EIGENES[0][1])
    voll()
    expect(await modul.resolveWithLocal('athlete-1')).toBe('unsaved')
    expect(modul.keepBeforeTake(g.d.athletes[0])).toBe(false)
    expect((await dokumente(g, 'athlete-1')).conflicts).toEqual(['athlete-1'])
    expect(g.d.athletes[0].results.map((r: any) => r.id)).toEqual(['e-neu'])
    expect(dokument(s).results.map((r: any) => r.id)).toEqual(['e-1'])
  })

  test('im Team mit eigenen Gesundheitsangaben: «holen» wirkt, die Angaben liegen nur in der Kopie', async () => {
    const s = await aufDemServer()
    Object.assign(s.tabellen.athlete_documents[0], { owner_id: 'team' })
    s.pool = 'team'
    speicher.set('kydon.sync.v1', JSON.stringify({ pool: 'team' }))
    speicher.set('kydon.team.store', 'team')
    const g = eingerichtet()
    g.d.athletes[0].health.symptoms = [beschwerde('eigen')]
    expect((await dokumente(g)).conflicts).toEqual(['athlete-1'])
    expect(modul.keepBeforeTake(g.d.athletes[0])).toBe(true)
    expect((await dokumente(g, 'athlete-1')).conflicts).toEqual([])
    expect(g.d.athletes.map((a: any) => [a.name, a.health.symptoms.length])).toEqual([['Person A', 0]])
    expect(JSON.stringify(modul.readReplaced())).toContain('"eigen"')
    // Aus dem Team heraus geht nichts davon mit.
    s.pool = null
    await dokumente(g)
    expect(modul.readReplaced()).toEqual([])
  })

  /* Speicher knapp: Was nicht gespeichert ist, gilt nicht als gesehen – sonst ginge nach dem Neustart der alte Stand hinauf. */
  for (const wahl of ['vom Server holen', 'erster Abgleich'] as const) {
    test(`Speicher knapp bei «${wahl}»: alter Stand bleibt, die Frage bleibt offen, auch nach dem Neustart`, async () => {
      const s = await vollesKonto()
      const viele = Array.from({ length: 1200 }, (_, i) => ({ ...ergebnis, id: `e-${i}` }))
      s.tabellen.athlete_documents[0].document.results = viele
      s.tabellen.athlete_series.push({ owner_id: 'a', athlete_id: 'athlete-1', kind: 'diary', entry_id: 't1', day: '2026-12-01', payload: { id: 't1', day: '2026-12-01', energy: 3, createdAt: AT, updatedAt: AT }, device_id: 'alt', updated_at: AT, deleted_at: null })
      const g = wahl === 'erster Abgleich' ? { d: emptyData() as any } : eingerichtet()
      if (wahl === 'vom Server holen') g.d.athletes[0].results = [{ ...ergebnis, id: 'e-neu' }]
      modul.saveData(g.d)
      await dokumente(g)
      if (wahl === 'vom Server holen') expect(modul.keepBeforeTake(g.d.athletes[0])).toBe(true)
      else {
        // Noch einmal wie der allererste Lauf, jetzt mit knappem Speicher.
        neuesGeraet()
        g.d = emptyData()
        modul.saveData(g.d)
      }
      const laden = speicher.set.bind(speicher)
      globalThis.localStorage.setItem = (k: string, v: string) => {
        if (v.length > 100_000) throw new Error('voll')
        laden(k, v)
      }
      await dokumente(g, wahl === 'vom Server holen' ? 'athlete-1' : undefined)
      // Neustart: Es gilt, was auf dem Gerät liegt.
      g.d = modul.loadData().data
      const danach = await dokumente(g)
      expect(dokument(s).results).toHaveLength(1200)
      if (wahl === 'vom Server holen') {
        expect(g.d.athletes[0].results.map((r: any) => r.id)).toEqual(['e-neu'])
        expect(g.d.athletes[0].diary).toEqual([])
        expect(danach.conflicts).toEqual(['athlete-1'])
      }
      // Ist wieder Platz, kommt alles, auch die Zeitreihe.
      globalThis.localStorage.setItem = laden as never
      if (wahl === 'vom Server holen') modul.keepBeforeTake(g.d.athletes[0])
      await dokumente(g, wahl === 'vom Server holen' ? 'athlete-1' : undefined)
      expect([g.d.athletes[0].results.length, g.d.athletes[0].diary.length]).toEqual([1200, 1])
    })
  }

  test('zehn Kopien: Die elfte wird abgelehnt, keine wird verdrängt', async () => {
    const { s, g } = await neuMit(EIGENES[0][1])
    const alt = Array.from({ length: 10 }, (_, i) => ({ owner: 'a', pool: 'a', at: AT, side: 'local', athlete: { id: 'athlete-1', name: `alt ${i}` } }))
    speicher.set(KOPIE, JSON.stringify(alt))
    expect(await modul.resolveWithLocal('athlete-1')).toBe('unsaved')
    expect(modul.keepBeforeTake(g.d.athletes[0])).toBe(false)
    expect(modul.readReplaced()).toEqual(alt)
    expect(dokument(s).results.map((r: any) => r.id)).toEqual(['e-1'])
  })

  test('die Kopie geht beim Kontowechsel und mit «Alle Daten löschen»', async () => {
    const { g } = await neuMit(EIGENES[0][1])
    modul.keepBeforeTake(g.d.athletes[0])
    expect(KOPIE.startsWith('kydon.')).toBe(true)
    await modul.noteSignedIn('b', null)
    expect(modul.readReplaced()).toEqual([])
  })

  test('holt den ersten Athleten, obwohl der leere Platzhalter gleich heisst', async () => {
    const s = await aufDemServer()
    const g = { d: emptyData() as any }
    g.d.athletes[0].profile.onboardingCompletedAt = AT
    expect((await dokumente(g)).conflicts).toEqual([])
    expect(g.d.athletes.map((a: any) => [a.name, a.notes])).toEqual([['Person A', 'Notiz A']])
    expect(g.d.activeAthleteId).toBe(g.d.athletes[0].id)
    await dokumente(g)
    expect(s.tabellen.athlete_documents.map((z) => z.document.notes)).toEqual(['Notiz A'])
  })

  test('hier Eingetragenes wird nicht ersetzt: Gesundheit bleibt, Namentliches führt zur Rückfrage', async () => {
    const s = await aufDemServer()
    const g = { d: emptyData() as any }
    g.d.athletes[0].health.symptoms = [beschwerde('hier')]
    await dokumente(g)
    expect([g.d.athletes[0].name, g.d.athletes[0].health.symptoms.map((x: any) => x.id)]).toEqual(['Person A', ['hier']])
    for (const feld of [{ name: 'neu' }, { notes: 'nur hier' }]) {
      neuesGeraet()
      const h = { d: emptyData() as any }
      Object.assign(h.d.athletes[0], feld)
      await dokumente(h)
      expect(h.d.athletes).toHaveLength(1)
      expect(h.d.athletes[0]).toMatchObject(feld)
    }
    expect(s.tabellen.athlete_documents.map((z) => z.document.name)).toEqual(['Person A'])
  })

  test('selbst eingetragenes Profil: erst Rückfrage ohne Vermischung, dann holt die Wahl alles', async () => {
    const s = server('a')
    stelle(s)
    neuesGeraet()
    const d = bestand() as any
    d.athletes[0].diary = [{ id: 'd1', day: '2026-12-01', energy: 3, createdAt: AT, updatedAt: AT }]
    d.athletes[0].profile.birthDate = '1990-01-01'
    await dokumente({ d })
    neuesGeraet()
    const g = { d: emptyData() as any }
    Object.assign(g.d.athletes[0].profile, { birthDate: '1990-01-01', goal: 'erfundenes Ziel' })
    g.d.athletes[0].health.symptoms = [beschwerde('hier')]
    for (let i = 0; i < 2; i++) {
      expect((await dokumente(g)).conflicts).toEqual(['athlete-1'])
      expect(g.d.athletes.map((a: any) => [a.name, a.profile.goal, a.diary.length])).toEqual([['', 'erfundenes Ziel', 0]])
    }
    expect((await dokumente(g, 'athlete-1')).conflicts).toEqual([])
    expect(g.d.athletes.map((a: any) => [a.name, a.diary.length, a.health.symptoms.length])).toEqual([['Person A', 1, 1]])
    expect(s.tabellen.athlete_documents.map((z) => z.document.name)).toEqual(['Person A'])
  })

  test('gleiche Angaben im Profil sind kein Grund zur Rückfrage', async () => {
    const s = await aufDemServer()
    s.tabellen.athlete_documents[0].document.profile.birthDate = '1990-01-01'
    const g = { d: emptyData() as any }
    Object.assign(g.d.athletes[0].profile, { birthDate: '1990-01-01', onboardingCompletedAt: AT, locale: 'en' })
    expect((await dokumente(g)).conflicts).toEqual([])
    expect(g.d.athletes.map((a: any) => a.name)).toEqual(['Person A'])
  })

  test('nach dem Löschen ohne früheren Abgleich gehört Neues dem angemeldeten Konto, ohne Anmeldung niemandem', async () => {
    const s = server('a') as any
    stelle(s)
    for (const konto of ['a', null]) {
      speicher = new Map([['kydon.store.owner', JSON.stringify({ id: 'fremd', proven: false })]])
      s.auth.getSession = async () => ({ data: { session: konto && { user: { id: konto } } } })
      modul.clearData()
      await modul.noteCleared()
      const g = { d: emptyData() as any }
      g.d.athletes[0].name = 'neu getippt'
      expect((await dokumente(g)).reason).toBe(konto ? null : 'unknown_store')
    }
  })

  test('Eingabe während des Holens: nichts geht verloren, es wird gefragt', async () => {
    const s = await aufDemServer()
    const uebernehmen = await adopt()
    const d = emptyData() as any
    let spaeter = structuredClone(d)
    spaeter.athletes[0].name = 'gerade getippt'
    const r = await modul.syncOnce(d, (rein: any[]) => {
      const n = uebernehmen(spaeter, rein)
      spaeter = n.store
      return n.refused
    })
    expect([spaeter.athletes.map((a: any) => a.name), r.conflicts]).toEqual([['gerade getippt'], ['athlete-1']])
    expect(s.tabellen.athlete_documents[0].document.name).toBe('Person A')
  })

  test('eigene Gesundheitsangaben gehen nicht in ein Team mit', async () => {
    const uebernehmen = await adopt()
    const s = await aufDemServer()
    Object.assign(s.tabellen.athlete_documents[0], { owner_id: 'team' })
    s.pool = 'team'
    speicher.set('kydon.sync.v1', JSON.stringify({ pool: 'team' }))
    speicher.set('kydon.team.store', 'team')
    const d = emptyData() as any
    d.athletes[0].health.symptoms = [beschwerde('eigen')]
    let geholt = 0
    await modul.syncOnce(d, (rein: any[]) => ((geholt += rein.length), uebernehmen(d, rein).refused))
    expect(geholt).toBe(0)
  })

  test('nach «Alle Daten löschen» holt derselbe Abgleich den Athleten wieder', async () => {
    const s = await aufDemServer()
    const g = { d: emptyData() as any }
    await dokumente(g)
    modul.clearData()
    g.d = emptyData()
    await dokumente(g)
    expect(g.d.athletes.map((a: any) => a.name)).toEqual(['Person A'])
    expect(s.tabellen.athlete_documents).toHaveLength(1)
  })
})

test.describe('Gesundheitsangaben ohne Dokumentenabgleich', () => {
  const leeren = (g: any) => { g.health = { ...g.health, consents: [], symptoms: [] } }
  /** Wie `geraet`, aber ohne Gerätekennung, solange der Abgleich sie nicht anlegt. */
  const ohneKennung = (key: any) => geraet('', key)

  test('kommen auf dem zweiten Gerät an', async () => {
    const s = server('a')
    stelle(s)
    const key = await schluessel('A')
    const a = await ohneKennung(key)
    const b = await ohneKennung(key)
    leeren(b)
    await a.abgleich()
    await b.abgleich()
    expect(b.health.symptoms.map((x: any) => x.id)).toEqual(['s-a'])
    expect(s.tabellen.health_entries.every((z) => z.device_id !== '')).toBe(true)
  })

  test('Zeilen aus der früheren Fassung werden einmal nachgeholt, aber keine eigene Löschung rückgängig gemacht', async () => {
    const s = server('a')
    stelle(s)
    const key = await schluessel('A')
    const a = await ohneKennung(key)
    const b = await ohneKennung(key)
    leeren(b)
    await a.abgleich()
    for (const z of s.tabellen.health_entries) z.device_id = ''
    const alt = JSON.stringify({ at: new Date().toISOString() }) // die frühere Fassung hat den Stand vorgerückt
    await b.stand(alt)
    await b.abgleich()
    expect(b.health.symptoms.map((x: any) => x.id)).toEqual(['s-a'])

    a.health = { ...a.health, symptoms: [] } // auf Gerät eins gelöscht
    await a.stand(alt)
    await a.abgleich()
    expect(a.health.symptoms).toEqual([])
  })

  test('Widerrufenes kommt nicht vom Server zurück', async () => {
    const s = server('a')
    stelle(s)
    const key = await schluessel('A')
    const a = await ohneKennung(key)
    const b = await ohneKennung(key)
    await a.abgleich()
    b.widerrufen('symptoms')
    await b.abgleich()
    expect([hasConsent(b.health, 'symptoms'), b.health.symptoms]).toEqual([false, []])
  })
})
