import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'
import { haversineM, parseGpx } from '../src/domain/activityFiles'
import { replacedActivities } from '../src/domain/activityImport'

/**
 * Nachprüfung der Korrekturen an Tageseinträgen, Läufen und GPX, unabhängig vom Erbauer.
 * Bedingung: Speichern ändert nur, was jemand geändert hat. Eingaben gehen nie zu einer
 * anderen Person und verschwinden nicht, weil sich anderswo etwas im Bestand ändert.
 */
const tag = (zurueck = 0) => new Date(Date.now() - zurueck * 86_400_000).toLocaleDateString('sv')
type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any

async function start(page: Page, aendern: Any = {}) {
  await openGuest(page)
  await page.evaluate((patch) => {
    localStorage.setItem('kydon.billing.mode', patch.zweite ? 'off' : 'on')
    localStorage.setItem('kydon.billing.v1', JSON.stringify({ entitlements: [{ product: 'athlete_elite', status: 'active', currentPeriodEnd: null }], coachGrant: false, checkedAt: null }))
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const a = store.athletes[0]
    a.profile = { ...a.profile, birthDate: '1996-01-15', sex: 'male' }
    Object.assign(a, patch.athlet ?? {})
    if (patch.zweite) {
      store.role = 'coach'
      store.athletes.push({ ...structuredClone(a), id: 'berta', name: 'Berta Zweite', profile: { ...a.profile, name: 'Berta Zweite' }, biometrics: [], peakWeeks: [] })
    }
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, aendern)
}
const athlet = (page: Page, i = 0): Promise<Any> => page.evaluate((k) => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[k], i)
const einwilligen = async (page: Page, ...arten: string[]) => {
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  for (const a of arten) await page.getByTestId(`consent-${a}`).getByRole('button', { name: 'Einwilligen' }).click()
}
const andererBestand = (page: Page) => page.getByTestId('cycle-panel').getByRole('group').first().getByRole('button').first().click()
const messung = (measuredOn: string, bodyWeightKg: number, bodyFatPercent: number | null) => ({ id: `m-${measuredOn}`, measuredOn, bodyWeightKg, bodyFatPercent, restingHr: 48, createdAt: `${measuredOn}T06:00:00.000Z` })

test('Symptome: an einem früheren Tag bleibt Abgewähltes abgewählt, die übrigen Stufen bleiben stehen', async ({ page }) => {
  await start(page)
  await einwilligen(page, 'symptoms')
  const panel = page.getByTestId('symptom-panel')
  const form = page.getByTestId('symptom-form')
  const stufe = (zeile: number, v: number) => form.getByRole('group').nth(zeile).getByRole('button', { name: String(v), exact: true })
  await panel.getByRole('button', { name: 'Tag eintragen' }).click()
  await form.locator('input[type=date]').fill(tag(1))
  await stufe(0, 2).click()
  await stufe(1, 3).click()
  await form.getByRole('button', { name: 'Speichern' }).click()
  await panel.getByRole('button', { name: 'Tag eintragen' }).click()
  await form.locator('input[type=date]').fill(tag(1))
  await expect(stufe(0, 2)).toHaveAttribute('aria-pressed', 'true')
  await stufe(0, 2).click()
  await expect(stufe(0, 2)).toHaveAttribute('aria-pressed', 'false')
  await form.getByRole('button', { name: 'Speichern' }).click()
  const s = (await athlet(page)).health.symptoms
  expect(s).toHaveLength(1)
  expect(s[0].items.map((x: Any) => x.severity)).toEqual([3])
})

test('Peak Week: Änderung eines Feldes lässt alle übrigen Felder des Tages stehen', async ({ page }) => {
  const at = `${tag(1)}T06:00:00.000Z`
  const eintrag = { id: 'd1', day: tag(1), stage: 'mock', weightKg: 80.5, lookIndex: 7, giComfort: 2, posingMin: 25, note: 'ruhig', createdAt: at, updatedAt: at }
  await start(page, { athlet: { peakWeeks: [{ id: 'w1', name: 'Pokal', eventDate: tag(-5), days: [eintrag], note: '', createdAt: at, updatedAt: at }] } })
  await page.goto('/peakweek', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Tag eintragen' }).click()
  const form = page.getByTestId('peak-day-form')
  await form.locator('input[type=date]').fill(tag(1))
  await form.getByLabel(/Notiz/).fill('besser')
  await form.getByRole('button', { name: 'Speichern' }).click()
  const [d, ...rest] = (await athlet(page)).peakWeeks[0].days
  expect(rest).toEqual([])
  expect({ ...d, updatedAt: at }).toEqual({ ...eintrag, note: 'besser' })
})

test('Einrichtung wiederholen: das Körperfett von heute bleibt stehen', async ({ page }) => {
  await start(page, { athlet: { biometrics: [messung(tag(), 80, 15)] } })
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Einstieg erneut durchlaufen' }).click()
  await durchPerson(page)
  const b = (await athlet(page)).biometrics.filter((x: Any) => x.measuredOn === tag())
  expect(b.map((x: Any) => [x.bodyWeightKg, x.bodyFatPercent, x.restingHr])).toEqual([[80, 15, 48]])
})

test('Einrichtung wiederholen: ein altes Gewicht wird nicht zur Messung von heute', async ({ page }) => {
  await start(page, { athlet: { biometrics: [messung(tag(60), 80, 15)] } })
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Einstieg erneut durchlaufen' }).click()
  await durchPerson(page)
  expect((await athlet(page)).biometrics.map((x: Any) => x.measuredOn)).toEqual([tag(60)])
})

/** Von Schritt null bis hinter die Angaben zur Person, auf Wunsch mit neuem Gewicht. */
async function durchPerson(page: Page, gewicht?: string) {
  for (let i = 0; i < 6; i++) {
    const step = (await athlet(page)).profile.onboardingStep
    const vorher = await page.getByLabel(/Geburtsdatum/).count()
    if (vorher > 0 && gewicht != null) await page.getByRole('spinbutton', { name: /gewicht/i }).fill(gewicht)
    await page.getByRole('button', { name: /^(Weiter|Los geht|Starten)/ }).first().click()
    if (vorher > 0) {
      await expect.poll(async () => (await athlet(page)).profile.onboardingStep).toBeGreaterThan(step)
      return
    }
    await page.waitForTimeout(300)
  }
  throw new Error('Schritt zur Person nicht erreicht')
}

for (const [art, form, feld] of [['lab', 'lab', 'Wert'], ['meds', 'med', 'Name']] as const) {
  test(`${form}-form: Getipptes bleibt bei Änderungen im Bestand`, async ({ page }) => {
    await start(page)
    await einwilligen(page, art, 'cycle')
    await page.getByTestId(`${art}-panel`).getByRole('button', { name: /eintrag|wert/i }).first().click()
    const f = page.getByTestId(`${form}-form`).getByLabel(feld, { exact: true })
    await f.fill('45')
    await andererBestand(page)
    await expect(f).toHaveValue('45')
  })
}

test('Peak Week: angefangener Wettkampf geht beim Personenwechsel nicht mit', async ({ page }) => {
  await start(page, { zweite: true })
  await page.goto('/peakweek', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Neuer Wettkampf' }).click()
  await page.getByLabel('Name').fill('Pokal von Person eins')
  await page.locator('header button[aria-haspopup=listbox]').click()
  await page.getByRole('option', { name: /Berta Zweite/ }).click()
  await expect(page.locator('header button[aria-haspopup=listbox]')).toContainText('Berta')
  const speichern = page.getByRole('button', { name: 'Speichern' })
  if ((await speichern.count()) > 0) await speichern.click()
  expect((await athlet(page, 1)).peakWeeks.map((w: Any) => w.name)).not.toContain('Pokal von Person eins')
})

// --- GPX ---------------------------------------------------------------------
type P = [number, number]
const gpx = (spuren: P[][][]) => {
  let s = 0
  const pkt = ([la, lo]: P) => `<trkpt lat="${la}" lon="${lo}"><time>${new Date(Date.UTC(2026, 4, 1, 8, 0, 5 * s++)).toISOString()}</time></trkpt>`
  return `<?xml version="1.0"?><gpx version="1.1">${spuren.map((t) => `<trk><name>Lauf</name><type>running</type>${t.map((g) => `<trkseg>${g.map(pkt).join('\n')}</trkseg>`).join('')}</trk>`).join('')}</gpx>`
}
const lesen = (text: string) => {
  const r = parseGpx(text, 'Europe/Berlin', Date.UTC(2026, 5, 1)) as Any
  return (r.activity ?? r.activities?.[0]) as Any
}

test('GPX: Strecke ist die Summe je Abschnitt, auch über mehrere Spuren', () => {
  let seed = 9
  const r = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
  for (let n = 0; n < 200; n++) {
    let soll = 0
    const spuren = Array.from({ length: 1 + Math.floor(r() * 3) }, () =>
      Array.from({ length: 1 + Math.floor(r() * 4) }, () => {
        let p: P = [48 + r(), 11 + r()]
        return Array.from({ length: 2 + Math.floor(r() * 6) }, (_, i) => {
          if (i > 0) {
            const q: P = [p[0] + r() / 5000, p[1] + r() / 5000]
            soll += haversineM(...p, ...q)
            p = q
          }
          return p
        })
      }),
    )
    const a = lesen(gpx(spuren))
    expect(Math.abs(a.distanceM - soll)).toBeLessThanOrEqual(0.51)
  }
})

test('GPX: dieselbe Datei nach der Korrektur ersetzt die alte Fassung, eine andere Aufzeichnung nicht', () => {
  const datei = gpx([[[[48, 11], [48.001, 11]], [[48.2, 11], [48.201, 11]]]])
  const neu = lesen(datei)
  const alt = { ...neu, id: 'alt', distanceM: neu.distanceM + 22_000 }
  expect(replacedActivities([alt], [neu]).map((a: Any) => a.id)).toEqual(['alt'])
  expect(replacedActivities([{ ...alt, startedAt: '2026-05-01T09:00:00.000Z' }], [neu])).toEqual([])
})

test('Einstieg erneut durchlaufen: ein geändertes Gewicht zählt für heute, das Körperfett von heute bleibt', async ({ page }) => {
  await start(page, { athlet: { biometrics: [messung(tag(), 80, 15), messung(tag(60), 82, 18)] } })
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Einstieg erneut durchlaufen' }).click()
  await durchPerson(page, '78')
  expect((await athlet(page)).biometrics.map((b: Any) => [b.measuredOn, b.bodyWeightKg, b.bodyFatPercent, b.restingHr])).toEqual([
    [tag(), 78, 15, 48],
    [tag(60), 82, 18, 48],
  ])
})

test('Einstieg erneut durchlaufen: ein geleertes Gewicht löscht nichts und legt nichts an', async ({ page }) => {
  await start(page, { athlet: { biometrics: [messung(tag(), 80, 15), messung(tag(60), 82, 18)] } })
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Einstieg erneut durchlaufen' }).click()
  await durchPerson(page, '')
  expect((await athlet(page)).biometrics.map((b: Any) => [b.measuredOn, b.bodyWeightKg, b.bodyFatPercent])).toEqual([
    [tag(), 80, 15],
    [tag(60), 82, 18],
  ])
})
