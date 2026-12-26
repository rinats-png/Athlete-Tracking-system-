import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { build } from 'vite'
import { eingewilligt, rpc } from './gesundheitsserver'
import { openGuest } from './helpers'
import { emptyData, parseStoredData } from '../src/lib/store/schema'
import { HEALTH_CONSENT_VERSION } from '../src/lib/store/schema'
import { buildDemoData } from '../src/data/demoSeed'
import { consentStatus } from '../src/domain/consent'
import { hasConsent } from '../src/domain/health'
import { judgeStore } from '../src/domain/storeOwner'
import { readNumber } from '../src/domain/numberInput'
import { MAX_PHOTO_CHARS } from '../src/lib/store/schema'

/**
 * Unabhängige Prüfung der Sofortkorrektur (docs/sprint/FREMDPRUEFUNG-SOFORTKORREKTUR.md).
 * Alle Angaben sind erfunden, der Server ist nachgestellt.
 *
 * Die Fälle standen bis zur Nachbesserung als `test.fail` da. Geändert wurde
 * daran nur zweierlei: Der Abgleich nach der Rettung sagt jetzt, dass der
 * Bestand dem Konto gehört (ohne Beleg geht nichts mehr hinaus), und der
 * Kontowechsel prüft zusätzlich die Dokumente. Der letzte Abschnitt ist neu.
 */

const AT = '2026-12-01T08:00:00.000Z'
const beschwerde = (id: string) => ({ id, day: '2026-12-01', items: [], note: 'erfunden', createdAt: AT, updatedAt: AT })
const erlaubnis = (category: string) => ({ category, grantedAt: AT, withdrawnAt: null, version: HEALTH_CONSENT_VERSION })

type Zeile = Record<string, any>

/** Tabellen im Speicher mit genau den Abfragen, die der Abgleich stellt. */
function server(ich: string) {
  const tabellen: Record<string, Zeile[]> = { athlete_documents: [], athlete_series: [], health_entries: [], accounts: [{ id: ich }], sensitive_consents: eingewilligt(ich), shared_checkins: [], health_shares: [] }
  const zugriffe: string[] = []
  const schluessel: Record<string, string[]> = { athlete_documents: ['owner_id', 'athlete_id'], athlete_series: ['owner_id', 'athlete_id', 'kind', 'entry_id'], health_entries: ['owner_id', 'athlete_id', 'entry_id'], accounts: ['id'], shared_checkins: ['owner_id', 'day'], health_shares: ['owner_id', 'category'] }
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

type Module = typeof import('../src/lib/supabase/healthSync') & typeof import('../src/lib/supabase/sync') & typeof import('../src/lib/health/crypto') & typeof import('../src/lib/store/localStore') & typeof import('../src/lib/store/quarantine') & typeof import('../src/lib/store/storeOwner') & typeof import('../src/lib/supabase/checkinShare') & typeof import('../src/lib/supabase/storeClaim') & typeof import('../src/lib/supabase/healthShare')

let modul: Module
let speicher: Map<string, string>

/** Der echte Code aus src; nur ./client ist ersetzt. */
test.beforeAll(async () => {
  const root = path.resolve(import.meta.dirname, '..')
  const dir = mkdtempSync(path.join(tmpdir(), 'abnahme-'))
  const eingang = path.join(dir, 'eingang.ts')
  const aus = (p: string) => `export * from ${JSON.stringify(path.join(root, 'src/lib', p))}\n`
  writeFileSync(eingang, ['supabase/healthSync.ts', 'supabase/sync.ts', 'health/crypto.ts', 'store/localStore.ts', 'store/quarantine.ts', 'store/storeOwner.ts', 'supabase/checkinShare.ts', 'supabase/storeClaim.ts', 'supabase/healthShare.ts'].map(aus).join(''))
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

test.describe('Gesundheitsabgleich: wessen Bestand', () => {
  test('ohne Stand: keine einzige Abfrage, auch keine an die Dokumente', async () => {
    const s = server('b')
    stelle(s)
    expect(await modul.syncHealthOnce(bestand(), await schluessel('B'), () => 0)).toMatchObject({ ok: false, reason: 'unknown_store' })
    expect(s.zugriffe).toEqual([])
  })

  test('mit Stand: nur health_entries, nie Dokumente oder Zeitreihen; bei abgeschalteter Synchronisierung ebenso', async () => {
    const s = server('a')
    stelle(s)
    speicher.set('kydon.sync.v1', JSON.stringify({ pool: 'a' }))
    expect(await modul.syncHealthOnce(bestand(), await schluessel('A'), () => 0)).toMatchObject({ ok: true })
    // Seit S1 (siebte Prüfung) wird das Dokument von «athlete-1» gelesen, um die Person zu erkennen. Geschrieben wird es nie.
    expect(new Set(s.zugriffe)).toEqual(new Set(['athlete_documents', 'health_entries']))
    expect(s.tabellen.athlete_documents).toEqual([])
    expect(JSON.stringify(s.tabellen.health_entries)).not.toContain('erfunden')
  })

  test('gemeinsames Gerät: nach dem Kontowechsel gehen die Gesundheitsangaben von A nicht ins Konto von B', async () => {
    const s = server('b') // A hat sich gewöhnlich abgemeldet: Stand weg, Bestand bleibt
    stelle(s)
    const vonA = bestand()
    const key = await schluessel('B')
    expect(await modul.syncHealthOnce(vonA, key, () => 0)).toMatchObject({ reason: 'unknown_store' })
    // Genau das, wozu die Meldung auffordert.
    await modul.syncOnce(vonA, () => {})
    const r = await modul.syncHealthOnce(vonA, key, () => 0)
    expect(r.ok).toBe(false)
    expect(s.tabellen.health_entries).toEqual([])
    expect(s.tabellen.athlete_documents).toEqual([])
  })

  test('neue Phrase ohne bekannten Bestand löscht die Zweitschrift nicht ersatzlos', async () => {
    const s = server('a')
    stelle(s)
    s.tabellen.health_entries.push({ owner_id: 'a', athlete_id: 'athlete-1', entry_id: 'x', payload: 'alt', updated_at: AT })
    const r = await modul.resetHealthKey('NEU')
    const danach = r.ok ? await modul.syncHealthOnce(bestand(), r.key, () => 0) : null
    expect(danach?.ok === true || s.tabellen.health_entries.length > 0).toBe(true)
  })
})

test.describe('Einwilligung nach der Rettung', () => {
  test('Gesundheitsangaben, deren Einwilligung nicht lesbar ist, gehen nicht hinaus', async () => {
    const roh = bestand() as any
    roh.athletes[0].health.consents[0].grantedAt = 'nie'
    const { data } = parseStoredData(roh)
    expect(hasConsent(data!.athletes[0].health, 'symptoms')).toBe(false)
    expect(data!.athletes[0].health.symptoms).toHaveLength(1)
    const s = server('a')
    stelle(s)
    speicher.set('kydon.sync.v1', JSON.stringify({ pool: 'a' }))
    const key = await schluessel('A')
    await modul.syncHealthOnce(data!, key, () => 0)
    const inhalt = await Promise.all(s.tabellen.health_entries.map((z) => modul.decryptJson(key, z.payload)))
    expect(JSON.stringify(inhalt)).not.toContain('s-a')
  })

  test('ein unlesbarer Widerruf wird nicht zur gültigen Einwilligung', () => {
    const roh = emptyData() as any
    roh.athletes[0].profile.birthDate = '2014-01-01'
    roh.athletes[0].consent = { grantedAt: AT, grantedBy: 'Elternteil', forMinor: true, withdrawnAt: 'unlesbar' }
    const { data } = parseStoredData(roh)
    expect(consentStatus(data!.athletes[0], new Date(AT)).state).not.toBe('granted')
  })
})

test.describe('Rettung', () => {
  test('jede Stelle des Demobestands mit elf falschen Werten: höchstens der betroffene Eintrag fehlt', () => {
    test.setTimeout(300_000)
    const roh = JSON.parse(JSON.stringify(buildDemoData())) as any
    roh.athletes[0].notes = 'bleibt'
    roh.athletes[0].health = { ...bestand().athletes[0].health, trainingKcalPerDay: 5 }
    roh.testDays = [{ id: 't1', title: 'Herbsttest', plannedOn: '2026-12-01', createdAt: AT, conditions: { surface: '', temperatureC: 20, equipment: '' } }]
    const heil = parseStoredData(roh).data as any
    const zaehlen = (d: any) => {
      const n: Record<string, number> = { testDays: d.testDays.length }
      d.athletes.forEach((a: any, i: number) => {
        for (const k in a) if (Array.isArray(a[k])) n[`athletes.${i}.${k}`] = a[k].length
        for (const k in a.health) if (Array.isArray(a.health[k])) n[`athletes.${i}.health.${k}`] = a.health[k].length
        n[`athletes.${i}.notes`] = a.notes ? 1 : 0
      })
      return n
    }
    const soll = zaehlen(heil)
    const stellen: (string | number)[][] = []
    const gesehen = new Set<string>()
    const gehen = (n: any, p: (string | number)[]) => {
      const form = p.map((x) => (typeof x === 'number' && x > 0 ? '*' : x)).join('.')
      if (p.length) {
        if (gesehen.has(form)) return
        gesehen.add(form)
        stellen.push(p)
      }
      if (n && typeof n === 'object') for (const k of Object.keys(n)) gehen(n[k], [...p, Array.isArray(n) ? Number(k) : k])
    }
    gehen(heil, [])
    expect(stellen.length).toBeGreaterThan(300)
    const verluste: string[] = []
    for (const p of stellen.filter((x) => x[0] !== 'version' && x.length > 2)) {
      for (const falsch of [null, -99999, 1e9, 3.7, 'kaputt', '', [], {}, true, 'x'.repeat(5000), [1, null]]) {
        const d = structuredClone(heil)
        let halter = d
        for (const s of p.slice(0, -1)) halter = halter[s]
        halter[p[p.length - 1]] = falsch
        const { data } = parseStoredData(d)
        const wo = p.join('.')
        if (!data) {
          verluste.push(`${wo}: nichts übrig`)
          continue
        }
        const ist = zaehlen(data)
        // Wer die ganze Liste ersetzt, verliert die Liste — sonst höchstens einen Eintrag.
        for (const k in soll) if (!(k === wo || k.startsWith(`${wo}.`)) && !(ist[k] >= soll[k] - 1)) verluste.push(`${wo} ← ${JSON.stringify(falsch)?.slice(0, 20)}: ${k}`)
      }
    }
    expect(verluste).toEqual([])
  })

  test('der Abgleich des geretteten Bestands nimmt dem Server den heilen Eintrag nicht weg', async () => {
    const s = server('a')
    stelle(s)
    speicher.set('kydon.store.owner', JSON.stringify({ id: 'a', proven: true }))
    const heil = bestand() as any
    heil.athletes[0].biometrics = [{ id: 'b1', measuredOn: '2026-12-01', bodyWeightKg: 80, createdAt: AT }]
    const geprueft = parseStoredData(heil).data!
    expect(geprueft.athletes[0].biometrics).toHaveLength(1)
    await modul.syncOnce(geprueft, () => {})
    const kaputt = structuredClone(geprueft) as any
    kaputt.athletes[0].biometrics[0].measuredOn = 'gestern'
    const { data, report } = parseStoredData(kaputt)
    modul.setAsideEntries(report.setAside)
    await modul.syncOnce(data!, () => {})
    expect(s.tabellen.athlete_documents[0].document.biometrics).toHaveLength(1)
  })

  test('ein zu grosses Bild wird nicht mitten in den Bilddaten abgeschnitten', () => {
    const roh = bestand() as any
    const dataUrl = `data:image/jpeg;base64,${'A'.repeat(200_000)}`
    roh.athletes[0].health.photos = [{ id: 'f1', day: '2026-12-01', pose: 'other', dataUrl, note: '', createdAt: AT, updatedAt: AT }]
    const { data } = parseStoredData(roh)
    for (const foto of data!.athletes[0].health.photos) expect(foto.dataUrl.length).toBe(dataUrl.length)
  })

  test('passt das Beiseitegelegte nicht mehr in den Speicher, lässt sich weiter speichern', () => {
    const roh = bestand() as any
    roh.athletes[0].health.photos = [{ id: 'f1', day: 'gestern', pose: 'other', dataUrl: 'x'.repeat(100_000), note: '', createdAt: AT, updatedAt: AT }]
    speicher.set('kydon.data.v1', JSON.stringify(roh))
    const grenze = 150_000
    ;(globalThis as any).localStorage.setItem = (k: string, v: string) => {
      const belegt = [...speicher].reduce((n, [a, b]) => n + (a === k ? 0 : a.length + b.length), 0)
      if (belegt + k.length + v.length > grenze) throw new Error('voll')
      speicher.set(k, v)
    }
    const { data } = modul.loadData()
    try {
      expect(modul.saveData({ ...data, role: 'coach' })).toBe(true)
    } finally {
      modul.dropQuarantine()
    }
  })
})

test.describe('In der App', () => {
  test('der Widerruf löscht auch beiseitegelegte Einträge der Kategorie', async ({ page }) => {
    const d = bestand() as any
    d.athletes[0].profile.birthDate = '1996-01-15'
    d.athletes[0].health.symptoms = [{ ...beschwerde('s-a'), day: 'gestern' }, beschwerde('s-b')]
    await openGuest(page)
    await page.evaluate((x) => {
      localStorage.setItem('kydon.billing.mode', 'on')
      localStorage.setItem('kydon.billing.v1', JSON.stringify({ entitlements: [{ product: 'athlete_elite', status: 'active', currentPeriodEnd: null }], coachGrant: false, checkedAt: null }))
      localStorage.setItem('kydon.data.v1', JSON.stringify(x))
    }, d)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.quarantine.v1') ?? '')).toContain('s-a')
    await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('consent-symptoms').getByRole('button', { name: 'Widerrufen' }).click()
    // Der Widerruf wirkt jetzt auch auf dem Server. Der Text sagt es, und dass es ohne Verbindung oder Phrase dauert.
    await expect(page.getByTestId('consent-symptoms').getByRole('alert')).toContainText(/auf diesem Gerät werden sofort gelöscht.*auf dem Server.*wird das nachgeholt/)
    await page.getByRole('button', { name: 'Widerrufen und löschen' }).click()
    await expect(page.getByTestId('consent-symptoms')).toContainText('weder gespeichert noch übertragen')
    await expect(page.getByTestId('consent-symptoms')).not.toContainText('wurden gelöscht')
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].health.consents[0].withdrawnAt)).not.toBeNull()
    expect(await page.evaluate(() => localStorage.getItem('kydon.quarantine.v1') ?? '')).not.toContain('s-a')
  })

  test('Tagebuch: ein Gewicht ausserhalb der Grenzen geht nicht in den Bestand', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
    const feld = page.getByRole('spinbutton', { name: /gewicht/i }).first()
    await feld.fill('824')
    await feld.blur()
    const gewicht = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].diary[0]?.weightKg ?? null)
    expect(gewicht).toBeNull()
  })
})

test.describe('Nachbesserung: Zugehörigkeit des Bestands', () => {
  test('die Regel: nur Belegtes ist erlaubt', () => {
    const leer = { me: 'b', target: 'b', synced: null, team: null, owner: null, blank: false }
    const a = { id: 'a', proven: true }
    const b = { id: 'b', proven: true }
    const faelle: [Partial<Parameters<typeof judgeStore>[0]>, string][] = [
      [{}, 'unknown'],
      [{ blank: true }, 'own'],
      [{ synced: 'b' }, 'own'],
      [{ owner: b }, 'own'],
      [{ owner: { id: 'b', proven: false } }, 'unknown'],
      [{ owner: a }, 'foreign'],
      [{ owner: { id: 'a', proven: false } }, 'foreign'],
      [{ owner: a, synced: 'b' }, 'foreign'],
      // Sitzung abgelaufen, der Stand von A steht noch da.
      [{ synced: 'a' }, 'foreign'],
      [{ synced: 'a', owner: a }, 'foreign'],
      // Team t: im Team, nach dem Austritt, abgemeldet im Team, Austritt danach.
      [{ target: 't', synced: 't', team: 't' }, 'own'],
      [{ synced: 't', team: 't', owner: b }, 'own'],
      [{ target: 't', team: 't' }, 'own'],
      [{ team: 't' }, 'team'],
      [{ team: 't', owner: b }, 'team'],
      [{ target: 't' }, 'unknown'],
      [{ target: 't', owner: a }, 'foreign'],
      [{ target: 't', owner: b }, 'own'],
    ]
    for (const [abweichung, soll] of faelle) expect(judgeStore({ ...leer, ...abweichung }), JSON.stringify(abweichung)).toBe(soll)
  })

  test('A meldet sich ab, B an: nichts geht hinaus, nichts verschwindet; A darf danach wieder', async () => {
    const vonA = bestand()
    speicher.set('kydon.data.v1', JSON.stringify(vonA))
    modul.noteSignedOut('a', 'a') // belegt: mit diesem Konto abgeglichen
    await modul.noteSignedIn('b', null)
    const s = server('b')
    stelle(s)
    const key = await schluessel('B')
    let ersetzt = 0
    const wechsel = () => (ersetzt++, emptyData())
    expect(await modul.syncOnce(vonA, () => {}, () => 0, wechsel)).toMatchObject({ ok: false, reason: 'foreign' })
    expect(await modul.syncHealthOnce(vonA, key, () => 0)).toMatchObject({ ok: false, reason: 'foreign' })
    expect(await modul.resetHealthKey('NEU')).toMatchObject({ ok: false, reason: 'foreign' })
    s.pool = 'team' // auch nicht über ein Team
    expect(await modul.syncOnce(vonA, () => {}, () => 0, wechsel)).toMatchObject({ ok: false, reason: 'foreign' })
    expect([s.tabellen.athlete_documents, s.tabellen.athlete_series, s.tabellen.health_entries, ersetzt]).toEqual([[], [], [], 0])
    expect(JSON.parse(speicher.get('kydon.data.v1')!).athletes[0].name).toBe('Person A')

    // Zurück bei A: B war hier angemeldet, also gefragt — und nach der Bestätigung erlaubt.
    s.ich = 'a'
    s.pool = null
    await modul.noteSignedIn('a', null)
    expect(await modul.syncOnce(vonA, () => {})).toMatchObject({ reason: 'unknown_store' })
    expect(await modul.claimStore(vonA)).toBe(true)
    expect(await modul.syncOnce(vonA, () => {})).toMatchObject({ ok: true, pushed: 1 })
  })

  test('frisches Gerät: Was nach der Anmeldung entsteht, braucht keine Rückfrage und keinen Dokumentenabgleich', async () => {
    speicher.set('kydon.data.v1', JSON.stringify(emptyData()))
    await modul.noteSignedIn('a', null)
    const s = server('a')
    stelle(s)
    expect(await modul.syncHealthOnce(bestand(), await schluessel('A'), () => 0)).toMatchObject({ ok: true, withheld: 0 })
    // Seit S1 (siebte Prüfung) wird das Dokument von «athlete-1» gelesen, um die Person zu erkennen. Geschrieben wird es nie.
    expect(new Set(s.zugriffe)).toEqual(new Set(['athlete_documents', 'health_entries']))
    expect(s.tabellen.athlete_documents).toEqual([])
    expect(s.tabellen.health_entries).toHaveLength(2)
  })

  test('Check-ins und Trainerfreigaben von A gehen nicht im Namen von B hinaus', async () => {
    const heute = new Date().toISOString().slice(0, 10)
    const checkins = [{ day: heute, energy: 4, soreness: 2, stress: 2 }]
    const health = bestand().athletes[0].health
    const s = server('b')
    stelle(s)
    for (const vermerk of [null, { id: 'a', proven: true }]) {
      if (vermerk) speicher.set('kydon.store.owner', JSON.stringify(vermerk))
      expect(await modul.publishCheckins(checkins)).toBe('not_own_store')
      expect(await modul.shareCategory('athlete-1', 'symptoms', health, 'trainer')).toEqual({ ok: false, reason: 'not_own_store' })
    }
    expect(s.zugriffe).toEqual([])
    modul.markOwner('b', true)
    expect(await modul.publishCheckins(checkins)).toBe('ok')
    expect(s.tabellen.shared_checkins).toHaveLength(1)
  })

  test('nach einem Import ist die Zugehörigkeit wieder offen', () => {
    modul.markOwner('a', true)
    expect(modul.importData(JSON.stringify(bestand())).ok).toBe(true)
    expect(modul.readOwner()).toBeNull()
  })

  test('Team verlassen: Beiseitegelegtes des Teams geht, Eigenes bleibt', async () => {
    const eigenes = { athleteId: 'athlete-1', path: 'athletes.0.diary.0', reason: '', raw: { id: 'eigen' } }
    modul.markOwner('b', true)
    modul.setAsideEntries([eigenes])
    // Der eigene Bestand liegt schon im Konto. Sonst hält der Wechsel seit S6 an, statt ihn zu ersetzen.
    speicher.set('kydon.sync.v1', JSON.stringify({ pool: 'b' }))
    const s = server('b')
    stelle(s)
    s.pool = 't'
    expect(await modul.syncOnce(bestand(), () => {}, () => 0, emptyData)).toMatchObject({ ok: true, poolSwitched: true })
    expect(modul.quarantinedIds('athlete-1').size).toBe(0)
    modul.setAsideEntries([{ ...eigenes, raw: { id: 'team' } }])
    s.pool = null
    expect(await modul.syncOnce(bestand(), () => {}, () => 0, emptyData)).toMatchObject({ ok: true, poolSwitched: true })
    expect([...modul.quarantinedIds('athlete-1')]).toEqual(['eigen'])
    expect(s.tabellen.athlete_documents).toEqual([])
  })
})

test.describe('Nachbesserung: Rettung und Einwilligung', () => {
  test('jeder unlesbare Teil einer Einwilligung macht sie ungültig, auch als Zahl', () => {
    for (const [feld, wert] of [['withdrawnAt', 5], ['withdrawnAt', 'x'], ['withdrawnAt', {}], ['forMinor', 'ja'], ['grantedAt', 7]] as const) {
      const roh = bestand() as any
      roh.athletes[0].consent = { grantedAt: AT, grantedBy: 'Elternteil', forMinor: true, withdrawnAt: null, [feld]: wert }
      if (feld !== 'forMinor') roh.athletes[0].health.consents[0][feld] = wert
      const { data, report } = parseStoredData(roh)
      expect(consentStatus(data!.athletes[0], new Date(AT)).state, `${feld} ${wert}`).toBe('missing')
      expect(hasConsent(data!.athletes[0].health, 'symptoms'), `${feld} ${wert}`).toBe(feld === 'forMinor')
      expect(JSON.stringify(report.setAside)).toContain('Elternteil')
    }
  })

  test('ein zu grosses Belegfoto kostet das Bild, nicht das Ergebnis', () => {
    const roh = JSON.parse(JSON.stringify(buildDemoData())) as any
    const vorher = roh.athletes[0].results.length
    const id = roh.athletes[0].results[0].id
    roh.athletes[0].results[0].photo = { dataUrl: 'x'.repeat(MAX_PHOTO_CHARS + 1), addedAt: AT }
    roh.branding = { ...roh.branding, logoDataUrl: 'y'.repeat(400_001) }
    const { data, report } = parseStoredData(roh)
    expect(data!.athletes[0].results).toHaveLength(vorher)
    expect(data!.athletes[0].results.find((r) => r.id === id)!.photo).toBeNull()
    expect(data!.branding.logoDataUrl).toBeNull()
    expect(report.setAside!.map((e) => JSON.stringify(e.raw).length > 100_000)).toEqual([true, true])
  })

  test('ohne Einwilligung bleibt der Eintrag hier und wird gezählt; der heile Stand auf dem Server bleibt', async () => {
    const s = server('a')
    stelle(s)
    modul.markOwner('a', true)
    const key = await schluessel('A')
    await modul.syncHealthOnce(bestand(), key, () => 0)
    const heil = structuredClone(s.tabellen.health_entries)
    expect(heil).toHaveLength(2)
    const roh = bestand() as any
    roh.athletes[0].health.consents[0].withdrawnAt = 'unlesbar'
    speicher.delete('kydon.health.sync.v1')
    const { data, report } = parseStoredData(roh)
    modul.setAsideEntries(report.setAside)
    expect(await modul.syncHealthOnce(data!, key, () => 0)).toMatchObject({ ok: true, pushed: 0, withheld: 1 })
    expect(s.tabellen.health_entries).toEqual(heil)
    // Nach einer neuen Einwilligung geht der zurückgehaltene Eintrag hinaus.
    data!.athletes[0].health.consents = [erlaubnis('symptoms')] as never
    expect(await modul.syncHealthOnce(data!, key, () => 0)).toMatchObject({ ok: true, pushed: 2, withheld: 0 })
  })

  test('was der Mensch nach der Rettung neu einträgt, gilt auch auf dem Server', async () => {
    const s = server('a')
    stelle(s)
    modul.markOwner('a', true)
    const heil = bestand() as any
    heil.athletes[0].profile.heightCm = 180
    heil.athletes[0].profile.restingHr = 50
    await modul.syncOnce(parseStoredData(heil).data!, () => {})
    heil.athletes[0].profile.heightCm = 1800
    heil.athletes[0].profile.restingHr = 5000
    const { data, report } = parseStoredData(heil)
    modul.setAsideEntries(report.setAside)
    data!.athletes[0].profile.restingHr = 55
    await modul.syncOnce(data!, () => {})
    expect(s.tabellen.athlete_documents[0].document.profile).toMatchObject({ heightCm: 180, restingHr: 55 })
  })

  test('«10.000» ist in Feldern ohne Nachkommastellen keine eindeutige Zahl', () => {
    for (const roh of ['10.000', '10,000', '1.234', '-5.000']) expect(readNumber(roh, true), roh).toBeNaN()
    expect([readNumber('10000', true), readNumber('7,5', true), readNumber('0.125', true)]).toEqual([10000, 7.5, 0.125])
    expect(readNumber('12.345')).toBe(12.345)
  })
})

test('Tagebuch: «10.000» Schritte werden gemeldet und nicht als 10 gespeichert', async ({ page }) => {
  await openGuest(page)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.athletes[0].diaryFields = ['steps']
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  })
  await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  const feld = page.getByRole('spinbutton', { name: /schritte/i }).first()
  await feld.fill('10.000')
  await expect(page.getByRole('alert').first()).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].diary[0]?.steps ?? null)).toBeNull()
  await feld.fill('10000')
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].diary[0]?.steps ?? null)).toBe(10000)
})

test('geteiltes Gerät in der App: B sieht, dass nichts übertragen wird; A bestätigt und gleicht ab', async ({ page }) => {
  test.setTimeout(90_000)
  let ich = 'a'
  const geschrieben: string[] = []
  await page.route('**/*.supabase.co/**', async (route) => {
    const url = route.request().url()
    const user = { id: ich, aud: 'authenticated', email: `${ich}@baseline.test` }
    const json = (body: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.includes('/auth/v1/token')) return json({ access_token: 'stub', token_type: 'bearer', expires_in: 3600, refresh_token: 'stub', user })
    if (url.includes('/auth/v1/user')) return json(user)
    if (url.includes('/auth/v1/')) return json({})
    if (url.includes('/rpc/my_pool_owner')) return json(ich)
    if (url.includes('/rest/v1/athlete_')) {
      if (route.request().method() !== 'GET') geschrieben.push(`${ich} ${route.request().postData()}`)
      return json([])
    }
    return route.abort()
  })
  await openGuest(page)
  const d = bestand() as any
  await page.evaluate((x) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(x))
    localStorage.setItem('kydon.sync.enabled', 'on')
    localStorage.removeItem('kydon.account.v1')
  }, d)
  await page.reload({ waitUntil: 'domcontentloaded' })

  const anmelden = async (wer: string) => {
    ich = wer
    await expect(page.locator('[data-state="formed"]')).toBeAttached({ timeout: 15_000 })
    await page.getByLabel('E-Mail').fill(`${wer}@baseline.test`)
    await page.locator('input[type="password"]').fill('ErfundenesWort-2026')
    await page.getByRole('button', { name: 'Anmelden' }).click()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('kydon.account.v1'))).toContain(`${wer}@baseline.test`)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  }
  const abmelden = async () => {
    await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
    // Das Tor steht erst nach dem Neuladen wieder da.
    await expect(page.getByLabel('Passwort')).toBeVisible({ timeout: 15_000 })
  }
  const hinweis = page.getByTestId('store-owner').first()

  // Bestand ohne Vermerk: A wird gewarnt, ein Klick allein genügt nicht.
  await anmelden('a')
  await expect(hinweis).toContainText('Person A')
  await expect(hinweis.getByRole('button')).toHaveCount(0)
  // Der beschriebene Weg: Datei aus dem Export wieder einlesen, dann bestätigen.
  await page.getByLabel('Importieren', { exact: true }).setInputFiles({ name: 'kydon.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(d)) })
  await hinweis.getByRole('button', { name: 'Ja, das sind meine Daten' }).click()
  await expect(hinweis).toHaveCount(0)
  await abmelden()
  expect(geschrieben).toEqual([]) // Das Bestätigen selbst überträgt nichts.
  await anmelden('b')
  await expect(hinweis).toContainText('gehören zu einem anderen Konto')
  await expect(hinweis.getByRole('button')).toHaveCount(0)
  await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect(page.getByText('Es wurde nichts übertragen.', { exact: true })).toBeVisible()
  expect(geschrieben).toEqual([])
  await abmelden()
  await anmelden('a')
  await hinweis.getByRole('button', { name: 'Ja, das sind meine Daten' }).click()
  await expect(hinweis).toHaveCount(0)
  await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
  await expect.poll(() => geschrieben.length).toBeGreaterThan(0)
  expect(geschrieben.every((x) => x.startsWith('a '))).toBe(true)
})
