import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { build } from 'vite'
import { openGuest } from './helpers'
import { emptyData, parseStoredData } from '../src/lib/store/schema'
import { HEALTH_CONSENT_VERSION } from '../src/lib/store/schema'
import { buildDemoData } from '../src/data/demoSeed'
import { consentStatus } from '../src/domain/consent'
import { hasConsent } from '../src/domain/health'

/**
 * Unabhängige Prüfung der Sofortkorrektur (docs/sprint/FREMDPRUEFUNG-SOFORTKORREKTUR.md).
 * Alle Angaben sind erfunden, der Server ist nachgestellt.
 *
 * `test.fail` heisst hier: Der Fall beschreibt, was gelten MUSS, und das
 * Produkt erfüllt es heute nicht. Wird der Mangel behoben, meldet sich der
 * Fall, und die Markierung fällt weg.
 */

const AT = '2026-12-01T08:00:00.000Z'
const beschwerde = (id: string) => ({ id, day: '2026-12-01', items: [], note: 'erfunden', createdAt: AT, updatedAt: AT })
const erlaubnis = (category: string) => ({ category, grantedAt: AT, withdrawnAt: null, version: HEALTH_CONSENT_VERSION })

type Zeile = Record<string, any>

/** Tabellen im Speicher mit genau den Abfragen, die der Abgleich stellt. */
function server(ich: string) {
  const tabellen: Record<string, Zeile[]> = { athlete_documents: [], athlete_series: [], health_entries: [], accounts: [{ id: ich }] }
  const zugriffe: string[] = []
  const schluessel: Record<string, string[]> = { athlete_documents: ['owner_id', 'athlete_id'], athlete_series: ['owner_id', 'athlete_id', 'kind', 'entry_id'], health_entries: ['owner_id', 'athlete_id', 'entry_id'], accounts: ['id'] }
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

type Module = typeof import('../src/lib/supabase/healthSync') & typeof import('../src/lib/supabase/sync') & typeof import('../src/lib/health/crypto') & typeof import('../src/lib/store/localStore') & typeof import('../src/lib/store/quarantine')

let modul: Module
let speicher: Map<string, string>

/** Der echte Code aus src; nur ./client ist ersetzt. */
test.beforeAll(async () => {
  const root = path.resolve(import.meta.dirname, '..')
  const dir = mkdtempSync(path.join(tmpdir(), 'abnahme-'))
  const eingang = path.join(dir, 'eingang.ts')
  const aus = (p: string) => `export * from ${JSON.stringify(path.join(root, 'src/lib', p))}\n`
  writeFileSync(eingang, ['supabase/healthSync.ts', 'supabase/sync.ts', 'health/crypto.ts', 'store/localStore.ts', 'store/quarantine.ts'].map(aus).join(''))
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
    expect(new Set(s.zugriffe)).toEqual(new Set(['health_entries']))
    expect(JSON.stringify(s.tabellen.health_entries)).not.toContain('erfunden')
  })

  test('gemeinsames Gerät: nach dem Kontowechsel gehen die Gesundheitsangaben von A nicht ins Konto von B', async () => {
    test.fail()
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
  })

  test('neue Phrase ohne bekannten Bestand löscht die Zweitschrift nicht ersatzlos', async () => {
    test.fail()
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
    test.fail()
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
    test.fail()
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
    test.fail()
    const s = server('a')
    stelle(s)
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
    test.fail()
    const roh = bestand() as any
    const dataUrl = `data:image/jpeg;base64,${'A'.repeat(200_000)}`
    roh.athletes[0].health.photos = [{ id: 'f1', day: '2026-12-01', pose: 'other', dataUrl, note: '', createdAt: AT, updatedAt: AT }]
    const { data } = parseStoredData(roh)
    for (const foto of data!.athletes[0].health.photos) expect(foto.dataUrl.length).toBe(dataUrl.length)
  })

  test('passt das Beiseitegelegte nicht mehr in den Speicher, lässt sich weiter speichern', () => {
    test.fail()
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
    test.fail()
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
    await page.getByRole('button', { name: 'Widerrufen und löschen' }).click()
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].health.consents[0].withdrawnAt)).not.toBeNull()
    expect(await page.evaluate(() => localStorage.getItem('kydon.quarantine.v1') ?? '')).not.toContain('s-a')
  })

  test('Tagebuch: ein Gewicht ausserhalb der Grenzen geht nicht in den Bestand', async ({ page }) => {
    test.fail()
    await openGuest(page)
    await page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
    const feld = page.getByRole('spinbutton', { name: /gewicht/i }).first()
    await feld.fill('824')
    await feld.blur()
    const gewicht = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].diary[0]?.weightKg ?? null)
    expect(gewicht).toBeNull()
  })
})
