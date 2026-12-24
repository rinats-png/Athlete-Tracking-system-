import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { build } from 'vite'
import { openGuest } from './helpers'
import { emptyData, parseStoredData } from '../src/lib/store/schema'
import { joinDuration, readNumber } from '../src/domain/numberInput'

/**
 * Sofortkorrektur an der ausgelieferten Fassung: Kommazahlen und der
 * Gesundheitsabgleich mit einem Team-Bestand. Alle Angaben sind erfunden.
 */

const bestand = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{}'))

test.describe('Kommazahlen', () => {
  test('Lesen: Komma und Punkt, nichts wird gestrichen', () => {
    expect([readNumber('7,5'), readNumber('21.5'), readNumber('-5'), readNumber('7,'), readNumber('')]).toEqual([7.5, 21.5, -5, 7, null])
    for (const raw of ["1'5", '1:30', '100kg', '1.234,5', '-']) expect(readNumber(raw), raw).toBeNaN()
    expect(joinDuration(1.5, null)).toBe(90)
    expect(joinDuration(0, 600)).toBe(600)
  })

  async function trainer(page: Page) {
    await openGuest(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByRole('radio', { name: 'Trainer' }).click()
    await page.getByRole('textbox', { name: /^Name von/ }).first().fill('Athlet A')
  }

  test('21,5 °C am Testtag bleibt 21,5 und der Testtag bleibt nach dem Neuladen', async ({ page }) => {
    await trainer(page)
    await page.goto('/trainer/testtag', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Testtag anlegen' }).click()
    await page.getByLabel('Batterie').selectOption({ label: 'Allgemeine Fitness' })
    await page.getByRole('button', { name: 'Anlegen', exact: true }).click()
    await page.getByRole('link', { name: 'Öffnen' }).first().click()
    const temp = page.getByLabel('Temperatur')
    await temp.pressSequentially('21,5')
    await expect(temp).toHaveValue('21,5')
    expect((await bestand(page)).testDays[0].conditions.temperatureC).toBe(21.5)
    // Ausserhalb der Grenzen geht nichts in den Bestand.
    await temp.fill('215')
    await temp.blur()
    await expect(page.getByRole('alert').filter({ hasText: 'Höchstens 55' })).toBeVisible()
    expect((await bestand(page)).testDays[0].conditions.temperatureC).toBeNull()
    await page.reload({ waitUntil: 'domcontentloaded' })
    expect((await bestand(page)).testDays).toHaveLength(1)
  })

  test('ganze Zahlen: 7,5 wird gemeldet und nicht als 75 gespeichert', async ({ page }) => {
    await trainer(page)
    await page.goto('/trainer/testtag', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Testtag anlegen' }).click()
    const feld = page.getByRole('spinbutton').first()
    await feld.fill('7,5')
    await expect(feld).toHaveValue('7,5')
    await expect(page.getByRole('alert').filter({ hasText: 'Nur ganze Zahlen' })).toBeVisible()
  })
})

const tag = (temperatureC: number) => ({ id: 't1', title: 'Herbsttest', plannedOn: '2026-12-01', createdAt: '2026-12-01T08:00:00.000Z', conditions: { surface: '', temperatureC, equipment: '' } })

test.describe('Rettung beim Laden', () => {
  const beschaedigt = () => {
    const d = emptyData() as any
    d.testDays = [tag(215)]
    d.athletes[0].notes = 'bleibt'
    d.athletes[0].diaryFields = ['sleepQuality']
    d.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
    return d
  }

  test('nur die unmögliche Temperatur wird leer, alles andere bleibt', () => {
    const { data, report } = parseStoredData(beschaedigt())
    expect(data!.testDays[0].conditions.temperatureC).toBeNull()
    expect(data!.athletes[0].notes).toBe('bleibt')
    expect(data!.athletes[0].diaryFields).toEqual(['sleepQuality'])
    expect(report.rejected).toEqual([])
    expect(report.repaired).toEqual([{ where: 'Herbsttest', field: 'temperatureC', value: 215 }])
  })

  test('die App nennt es, und bis zur ersten Änderung bleibt der Rohwert gespeichert', async ({ page }) => {
    await openGuest(page)
    await page.evaluate((store) => localStorage.setItem('kydon.data.v1', JSON.stringify(store)), beschaedigt())
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('repaired-notice')).toContainText('Herbsttest · temperatureC: 215')
    expect((await bestand(page)).testDays[0].conditions.temperatureC).toBe(215)
  })
})

test.describe('Rettung: nur der betroffene Eintrag', () => {
  const at = '2026-12-01T08:00:00.000Z'
  const heil = () => {
    const d = emptyData() as any
    const a = d.athletes[0]
    d.testDays = [{ ...tag(20), id: 'heil' }]
    a.notes = 'bleibt'
    a.diary = [{ id: 'd1', day: '2026-12-01', createdAt: at, updatedAt: at }, { id: 'd2', day: '2026-12-02', createdAt: at, updatedAt: at }]
    a.health.symptoms = []
    a.health.trainingKcalPerDay = 500
    a.profile.onboardingCompletedAt = at
    expect(parseStoredData(d).report.rejected).toEqual([])
    return d
  }
  const rest = (data: any) => {
    expect(data.testDays.map((t: any) => t.id)).toContain('heil')
    expect(data.athletes[0].notes).toBe('bleibt')
    expect(data.athletes[0].diary.map((e: any) => e.id)).toContain('d1')
    expect(data.athletes[0].health.trainingKcalPerDay).toBe(500)
  }

  test('ein unlesbarer Tagebucheintrag geht beiseite, alles andere bleibt', () => {
    const d = heil()
    d.athletes[0].diary[1].day = 'gestern'
    const { data, report } = parseStoredData(d)
    rest(data)
    expect(data!.athletes[0].diary).toHaveLength(1)
    expect(report.setAside).toMatchObject([{ athleteId: 'athlete-1', path: 'athletes.0.diary.1', raw: { id: 'd2', day: 'gestern' } }])
    expect(report.rejected).toMatchObject([{ kind: 'entry', id: 'athlete-1/d2' }])
  })

  test('falscher Typ, zu langer Text, kaputter Testtag, fehlende Pflichtfelder', () => {
    const d = heil()
    d.testDays.push({ ...tag(20), plannedOn: 7 })
    d.athletes[0].workouts = 'kaputt'
    d.athletes[0].createdAt = 'nie'
    d.athletes[0].peakWeeks = [null]
    d.athletes[0].health.updatedAt = 'nie'
    d.athletes[0].audit = [{ unsinn: true }]
    d.athletes.push({ id: 'athlete-2', name: 'x'.repeat(130) })
    d.activeAthleteId = 5
    const { data, report } = parseStoredData(d)
    rest(data)
    expect(data!.athletes).toHaveLength(2)
    expect(data!.athletes[1].name).toHaveLength(120)
    expect(data!.testDays).toHaveLength(1)
    expect(data!.athletes[0].workouts).toEqual([])
    const raws = JSON.stringify(report.setAside)
    for (const raw of ['kaputt', 'nie', 'unsinn', 'x'.repeat(130), 'Herbsttest']) expect(raws, raw).toContain(raw)
  })

  test('die App legt es ab, auch über die nächste Änderung hinweg', async ({ page }) => {
    const d = heil()
    d.athletes[0].diary[1].day = 'gestern'
    await openGuest(page)
    await page.evaluate((store) => localStorage.setItem('kydon.data.v1', JSON.stringify(store)), d)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByText('Nichts davon ist gelöscht')).toBeVisible()
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByRole('radio', { name: 'Trainer' }).click()
    await expect.poll(async () => (await bestand(page)).athletes[0].diary.length).toBe(1)
    const beiseite = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.quarantine.v1') ?? '[]'))
    expect(beiseite).toHaveLength(1)
    expect(beiseite[0].raw.day).toBe('gestern')
  })
})

/** Der echte Abgleich, nur die Verbindung zum Server ist nachgestellt. */
async function abgleich() {
  const root = path.resolve(import.meta.dirname, '..')
  const outDir = mkdtempSync(path.join(tmpdir(), 'abgleich-'))
  await build({
    root, configFile: false, envFile: false, logLevel: 'error', publicDir: false,
    resolve: { alias: { '@': path.join(root, 'src') } },
    plugins: [{ name: 'server', enforce: 'pre', resolveId: (id) => (id === './client' ? '\0server' : null), load: (id) => (id === '\0server' ? 'export const isSupabaseConfigured = () => true; export const getSupabase = async () => globalThis.__server' : null) }],
    build: { outDir, emptyOutDir: true, minify: false, lib: { entry: path.join(root, 'src/lib/supabase/healthSync.ts'), formats: ['es'], fileName: () => 'abgleich.mjs' } },
  })
  return (await import(path.join(outDir, 'abgleich.mjs'))) as typeof import('../src/lib/supabase/healthSync')
}

test('Gesundheitsabgleich: mit einem Team-Bestand wird nichts gelesen und nichts geschrieben', async () => {
  const { syncHealthOnce } = await abgleich()
  let pool = 'ich'
  let zugriffe = 0
  const leer: any = new Proxy({}, { get: (_t, key) => (key === 'then' ? (done: (v: unknown) => void) => done({ data: null, error: null }) : () => leer) })
  const speicher = new Map<string, string>()
  Object.assign(globalThis, {
    localStorage: { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, v: string) => speicher.set(k, v), removeItem: (k: string) => speicher.delete(k) },
    __server: { auth: { getUser: async () => ({ data: { user: { id: 'ich' } } }) }, rpc: async (name: string) => ({ data: name === 'my_health_state' ? { withdrawals: [] } : pool, error: null }), from: () => (zugriffe++, leer) },
  })
  const lauf = () => syncHealthOnce({ ...emptyData(), athletes: [] }, {} as never, () => 0)

  pool = 'trainerin' // im Team
  expect(await lauf()).toMatchObject({ ok: false, reason: 'team' })
  pool = 'ich' // Stand unbekannt: abgemeldet oder nie abgeglichen
  expect(await lauf()).toMatchObject({ ok: false, reason: 'unknown_store' })
  pool = 'ich' // ausgetreten, der Team-Bestand liegt noch hier
  speicher.set('kydon.sync.v1', JSON.stringify({ pool: 'trainerin' }))
  expect(await lauf()).toMatchObject({ ok: false, reason: 'team' })
  speicher.delete('kydon.sync.v1') // abgemeldet, der Team-Bestand bleibt
  expect(await lauf()).toMatchObject({ ok: false, reason: 'team' })
  speicher.set('kydon.sync.v1', JSON.stringify({ pool: 'ich' })) // wieder abgeglichen, nichts ersetzt
  expect(await lauf()).toMatchObject({ ok: false, reason: 'team' })
  expect(zugriffe).toBe(0)
  speicher.delete('kydon.team.store') // Bestand ersetzt oder gelöscht
  speicher.set('kydon.sync.v1', JSON.stringify({ pool: 'ich' })) // eigener Bestand
  expect(await lauf()).toMatchObject({ ok: true })
  expect(zugriffe).toBeGreaterThan(0)
})
