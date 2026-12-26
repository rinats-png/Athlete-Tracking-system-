import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { build } from 'vite'
import { eingewilligt, rpc } from './gesundheitsserver'
import { emptyData, emptyAthlete } from '../src/lib/store/schema'
import { HEALTH_CONSENT_VERSION } from '../src/lib/store/schema'
import { grantConsent, hasConsent, mergeConsents, withdrawConsent } from '../src/domain/health'

/**
 * Nachprüfung der Sofortkorrektur, eigene Gegenbeispiele zur Zugehörigkeitsregel (docs/sprint/FREMDPRUEFUNG-SOFORTKORREKTUR.md).
 * Alle Angaben sind erfunden, der Server ist nachgestellt.
 *
 * Neun der ersten zehn Fälle standen bis zur Behebung als `test.fail` da. An
 * ihnen wurde nur die Markierung entfernt. Der letzte Abschnitt ist neu.
 */

const AT = '2026-12-01T08:00:00.000Z'
const beschwerde = (id: string) => ({ id, day: '2026-12-01', items: [], note: 'erfunden', createdAt: AT, updatedAt: AT })
const beschwerdeAm = (id: string, at: string) => ({ ...beschwerde(id), createdAt: at, updatedAt: at })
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
    const s = server('b')
    stelle(s)
    modul.markOwner('a', true)
    lege({ ...bestand(), version: 9999 })
    await anmelden('b')
    expect(modul.readOwner()).toEqual({ id: 'a', proven: true })
  })

  test('Trainer meldet sich am Gerät des Teaminhabers an: der Abgleich wirft dessen Bestand nicht weg', async () => {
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
    const s = server('b')
    stelle(s)
    lege(bestand())
    await anmelden('b')
    await modul.claimStore(bestand())
    await modul.syncOnce(bestand(), () => {})
    expect(s.tabellen.athlete_documents).toEqual([])
  })

  test('Import nach einem Abgleich: der fremde Inhalt geht nicht ungefragt hinaus', async () => {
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
    // Vor dem Abgleich des anderen Geräts gelesen: Dessen Widerruf überschreibt jetzt auch die Zeilen dieses Geräts.
    const seit = s.tabellen.health_entries.filter((z) => z.device_id === 'dieses').map((z) => z.updated_at).sort().pop()
    // Hier neuer Eintrag; das andere Gerät widerruft «symptoms» und gleicht zuerst ab.
    d.athletes[0].health.symptoms = [...d.athletes[0].health.symptoms, beschwerdeAm('s-neu', jetzt())] as never
    speicher.set('kydon.device', 'anderes')
    const anderes = structuredClone(d)
    anderes.athletes[0].health = { ...withdrawConsent(anderes.athletes[0].health, 'symptoms', jetzt()), updatedAt: jetzt() }
    await modul.syncHealthOnce(anderes, key, () => 0)
    speicher.set('kydon.device', 'dieses')
    // Eigener Stand dieses Geräts: vor dem Abgleich des anderen.
    speicher.set('kydon.health.sync.v1', JSON.stringify({ at: new Date(Date.now() - 12).toISOString() }))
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

test.describe('Behebung: Einwilligung', () => {
  const T = (min: number) => new Date(Date.parse(AT) + min * 60_000).toISOString()
  const zeile = (g: number | null, w: number | null) => ({ category: 'lab', grantedAt: g == null ? null : T(g), withdrawnAt: w == null ? null : T(w), version: HEALTH_CONSENT_VERSION }) as const

  test('die jüngere Handlung gilt, in jeder Reihenfolge; bei Gleichstand der Widerruf', () => {
    const erteilt = [zeile(0, null)]
    const widerrufen = [zeile(0, 5)]
    const neu = [zeile(9, null)]
    // Das widerrufende Gerät geht nach: gleiche Erteilung, Widerruf scheinbar davor.
    const uhrNach = [zeile(0, -3)]
    for (const [a, b, soll] of [[erteilt, widerrufen, widerrufen], [widerrufen, neu, neu], [erteilt, uhrNach, uhrNach]] as const) {
      expect(mergeConsents([...a], [...b])).toEqual(soll)
      expect(mergeConsents([...b], [...a])).toEqual(soll)
    }
    const stand = [...widerrufen]
    expect(mergeConsents(stand, erteilt)).toBe(stand)
    expect(mergeConsents(stand, [])).toBe(stand)
  })

  test('falsche Uhr: die bewusste neue Erteilung gilt, ein Widerruf ohne deren Kenntnis geht nicht verloren', () => {
    const now = Date.parse(AT)
    const verbinde = (...staende: any[][]) => staende.reduce((x, y) => mergeConsents(x, y, now))
    const gilt = (c: any[]) => c.length === 1 && c[0].withdrawnAt == null
    const start = grantConsent(emptyData().athletes[0].health, 'lab', T(-10))
    // Gerät 1 geht ein Jahr vor und widerruft; Gerät 2 erteilt danach neu, zur richtigen Zeit.
    const eins = withdrawConsent(start, 'lab', T(525_600))
    const zwei = grantConsent({ ...start, consents: mergeConsents(start.consents, eins.consents, now) }, 'lab', T(0))
    for (const c of [verbinde(eins.consents, zwei.consents), verbinde(zwei.consents, eins.consents)]) expect(gilt(c)).toBe(true)
    // Gerät 3 kannte weder das eine noch das andere und widerruft.
    const drei = withdrawConsent(start, 'lab', T(0))
    for (const c of [verbinde(zwei.consents, drei.consents), verbinde(drei.consents, zwei.consents)]) {
      expect(gilt(c)).toBe(false)
      expect(c[0].withdrawnAt).toBe(T(0)) // der wirkliche Zeitpunkt bleibt stehen
      // Auf Dauer, auch wenn die Zeit die falsche Uhr einholt, und gegen jeden der alten Stände.
      for (const alt of [zwei, eins, start]) for (const m of [mergeConsents(alt.consents, c, now * 2), mergeConsents(c, alt.consents, now * 2)]) expect(gilt(m)).toBe(false)
      // Und eine erneute Erteilung gilt wieder.
      const wieder = grantConsent({ ...start, consents: c }, 'lab', T(1))
      expect(gilt(verbinde(c, wieder.consents))).toBe(true)
    }
    // Mit richtigen Uhren bleibt der wirkliche Zeitpunkt.
    const normal = grantConsent(withdrawConsent(start, 'lab', T(-5)), 'lab', T(0))
    expect(normal.consents[0].grantedAt).toBe(T(0))
  })

  /** Ein Gerät mit eigenem Speicher und eigenem Bestand, wie die App ihn einarbeitet. */
  async function geraet(name: string, key: CryptoKey | any) {
    const { mergeHealth } = await import('../src/lib/health/sync')
    const eigen = new Map([['kydon.device', name], ['kydon.store.owner', JSON.stringify({ id: 'a', proven: true })]])
    const g = {
      d: bestand(),
      eigen,
      get health() { return g.d.athletes[0].health },
      set health(h) { g.d = { ...g.d, athletes: [{ ...g.d.athletes[0], health: h }] } },
      abgleich: () => {
        speicher = eigen
        return modul.syncHealthOnce(g.d, key, (_id: string, rein: any[]) => {
          const r = mergeHealth(g.d.athletes[0], rein)
          g.d = { ...g.d, athletes: [r.athlete] }
          return r.changed
        })
      },
    }
    return g
  }
  const jetzt = () => new Date().toISOString()
  const warten = () => new Promise((r) => setTimeout(r, 5))

  test('ein verpasster Widerruf kommt an, auch wenn der Zeitstand schon weiter ist, und der Server wird berichtigt', async () => {
    const s = server('a')
    stelle(s)
    const key = await schluessel('A')
    const eins = await geraet('eins', key)
    const zwei = await geraet('zwei', key)
    await eins.abgleich()
    await zwei.abgleich()
    await warten()
    zwei.health = { ...withdrawConsent(zwei.health, 'symptoms', jetzt()), updatedAt: jetzt() }
    await zwei.abgleich()
    // Zwischen Holen und Merken geschrieben: Gerät eins hält den Widerruf für bekannt.
    await warten()
    eins.eigen.set('kydon.health.sync.v1', JSON.stringify({ at: jetzt() }))
    await eins.abgleich()
    expect(hasConsent(eins.health, 'symptoms')).toBe(false)

    // Umgekehrt: Der Server trägt wieder den alten Stand; das Gerät mit dem Widerruf berichtigt ihn.
    // Seit S1 steht im Einwilligungsstand, wem er gehört. Ohne diese Angabe hält der Abgleich an (siebte Prüfung).
    const alt = await modul.encryptJson(key, { e: 'meta', d: { consents: [erlaubnis('symptoms')], trainingKcalPerDay: null, who: { c: bestand().athletes[0].createdAt, n: bestand().athletes[0].name } } })
    const meta = await modul.opaqueId(key, 'meta')
    Object.assign(s.tabellen.health_entries.find((z) => z.entry_id === meta)!, { payload: alt, device_id: 'eins', updated_at: jetzt() })
    await zwei.abgleich()
    expect(hasConsent(zwei.health, 'symptoms')).toBe(false)
    const danach: any = await modul.decryptJson(key, s.tabellen.health_entries.find((z) => z.entry_id === meta)!.payload)
    expect(danach.d.consents[0].withdrawnAt).not.toBeNull()
  })

  test('ein älterer Bestand auf demselben Gerät holt den Widerruf wieder vom Server', async () => {
    const s = server('a')
    stelle(s)
    const g = await geraet('eins', await schluessel('A'))
    await g.abgleich()
    await warten()
    g.health = { ...withdrawConsent(g.health, 'symptoms', jetzt()), updatedAt: jetzt() }
    await g.abgleich()
    g.d = bestand() // alter Export, eingelesen und bestätigt
    expect(await g.abgleich()).toMatchObject({ ok: true })
    expect(hasConsent(g.health, 'symptoms')).toBe(false)
  })

  test('ein unlesbarer Widerruf hier wird nicht durch die alte Erteilung des anderen Geräts zur Einwilligung', async () => {
    const s = server('a')
    stelle(s)
    const key = await schluessel('A')
    await (await geraet('zwei', key)).abgleich()
    const eins = await geraet('eins', key)
    speicher = eins.eigen
    modul.setAsideEntries([{ athleteId: 'athlete-1', path: 'athletes.0.health.consents.0', reason: '', raw: { ...erlaubnis('symptoms'), withdrawnAt: 'unlesbar' } }] as never)
    eins.health = { ...eins.health, consents: [] }
    expect(await eins.abgleich()).toMatchObject({ ok: true, withheld: 1 })
    expect(hasConsent(eins.health, 'symptoms')).toBe(false)
  })

  test('Zurückgehaltenes geht nach einer neuen Einwilligung hinaus, obwohl der Zeitstand vorgerückt ist', async () => {
    const s = server('a')
    stelle(s)
    const g = await geraet('eins', await schluessel('A'))
    g.health = { ...g.health, consents: [] }
    expect(await g.abgleich()).toMatchObject({ withheld: 1 })
    expect(JSON.parse(g.eigen.get('kydon.health.sync.v1')!).at).toBeTruthy()
    expect(await g.abgleich()).toMatchObject({ withheld: 1, pushed: 0 })
    await warten()
    g.health = { ...grantConsent(g.health, 'symptoms', jetzt()), updatedAt: jetzt() }
    expect(await g.abgleich()).toMatchObject({ withheld: 0, pushed: 2 })
    expect(await g.abgleich()).toMatchObject({ withheld: 0, pushed: 0 })
  })
})

test.describe('Behebung: Bestätigung', () => {
  test('kein Vermerk: niemand kann mit einem Klick bestätigen; nach Export und Import kann es, wer eingelesen hat', async () => {
    const s = server('b')
    stelle(s)
    lege(bestand())
    for (const wer of ['b', 'a']) {
      s.ich = wer
      await anmelden(wer)
      expect(await modul.checkStore(bestand())).toMatchObject({ verdict: 'unknown', claimable: false })
      expect(await modul.claimStore(bestand())).toBe(false)
      abmelden(wer)
    }
    await anmelden('a')
    expect(modul.importData(modul.exportData(bestand())).ok).toBe(true)
    expect(await modul.syncOnce(bestand(), () => {})).toMatchObject({ reason: 'unknown_store' })
    expect(await modul.checkStore(bestand())).toMatchObject({ claimable: true })
    // Ohne Bestätigung abgemeldet: B bekommt den Knopf nicht, A behält ihn.
    abmelden('a')
    s.ich = 'b'
    await anmelden('b')
    expect(await modul.checkStore(bestand())).toMatchObject({ verdict: 'unknown', claimable: false })
    abmelden('b')
    expect(s.zugriffe).toEqual([])
    s.ich = 'a'
    await anmelden('a')
    expect(await modul.claimStore(bestand())).toBe(true)
    expect(await modul.syncOnce(bestand(), () => {})).toMatchObject({ ok: true, pushed: 1 })
  })

  test('eingelesen und Sitzung abgelaufen: der alte Stand belegt nichts, ein anderes Konto kann nicht bestätigen', async () => {
    for (const wer of ['a', 'b']) {
      speicher.clear()
      const s = server(wer)
      stelle(s)
      lege(bestand())
      modul.markOwner('a', true)
      stand('a')
      modul.importData(JSON.stringify(bestand()))
      await anmelden(wer) // ohne Abmelden davor
      expect((await modul.syncOnce(bestand(), () => {})).ok).toBe(false)
      expect((await modul.checkStore(bestand()))?.claimable).toBe(wer === 'a')
      expect(s.zugriffe).toEqual([])
    }
  })

  test('im Team: auch keine Trainerfreigabe im eigenen Namen', async () => {
    const s = server('trainer')
    s.pool = 'inhaber'
    stelle(s)
    modul.markOwner('trainer', true)
    modul.markTeamStore('inhaber')
    for (const abgeglichen of [true, false]) {
      if (abgeglichen) stand('inhaber')
      else speicher.delete('kydon.sync.v1')
      expect(modul.isProvenOwn('trainer', modul.readSyncState().pool)).toBe(false)
    }
  })

  test('ein abgelehnter Import lässt das eigene Beiseitegelegte unverändert', () => {
    lege(bestand())
    modul.setAsideEntries([{ athleteId: 'athlete-1', path: 'athletes.0.diary.0', reason: '', raw: { id: 'eigen' } }] as never)
    const vorher = speicher.get('kydon.quarantine.v1')
    const fremd = bestand() as any
    fremd.athletes[0].health.symptoms = [{ ...beschwerde('fremd'), day: 'gestern' }]
    const setzen = (globalThis as any).localStorage.setItem
    ;(globalThis as any).localStorage.setItem = (k: string, v: string) => {
      if (k === 'kydon.data.v1') throw new Error('voll')
      setzen(k, v)
    }
    expect(modul.importData(JSON.stringify(fremd))).toMatchObject({ ok: false, error: 'storage_full' })
    expect(speicher.get('kydon.quarantine.v1')).toBe(vorher)
  })
})
