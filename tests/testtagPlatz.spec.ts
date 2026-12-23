import { expect, test, type Page } from '@playwright/test'
import type { StoredData, StoredTestDay } from '../src/lib/store/localStore'
import { openStore, trainerDemo } from './trainerDemo'

/**
 * REGEL: Eine Eingabe wechselt ihren Platz (Station, Datum, Testtag oder «ohne Testtag»)
 * nur durch eine ausdrückliche Wahl eines Menschen. Keine Zahl verschwindet, keine wechselt
 * Person, Gerät, Belag oder Testtag ohne Tastendruck.
 */

const TODAY = new Date().toISOString().slice(0, 10)
const EARLIER = '2026-03-01'
const SLUG = 'countermovement_jump'
const BASE = `${SLUG}|${TODAY}`

const day = (id: string, title: string, surface: string, plannedOn = TODAY): StoredTestDay => ({
  id, title, plannedOn, batterySlug: null, testSlugs: [SLUG], athleteIds: ['kader-tim', 'kader-ole', 'kader-mira'], absentIds: [], skipped: [],
  stationMinutes: 20, startTime: null, breakMinutes: 0,
  conditions: { surface, temperatureC: null, equipment: '' }, createdAt: '2026-01-01T00:00:00.000Z', completedAt: null,
})
const d1 = day('d1', 'Halle', 'Halle')
const d2 = day('d2', 'Rasenplatz', 'Rasen')
const store = (testDays: StoredTestDay[] = [d1, d2]): StoredData => ({ ...trainerDemo(), testDays })
const at = (place?: string, tag = TODAY) => `/trainer/gruppentest?test=${SLUG}&tag=${tag}${place ? `&testtag=${place}` : ''}`
const go = (page: Page, url: string) => page.goto(url, { waitUntil: 'domcontentloaded' })
const method = (page: Page) => page.getByTestId('method-field').locator('select')
const lost = (page: Page) => page.getByTestId('testday-lost')
const note = (page: Page) => page.getByRole('status').filter({ hasText: 'ungespeicherte' })
const mira = (page: Page) => page.getByLabel('Mira Kaya')
const results = (page: Page) =>
  page.evaluate((slug) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!) as { athletes: { id: string; results: { testSlug: string; values: Record<string, number>; context?: { surface?: string }; protocol?: { method?: string | null } }[] }[] }
    return data.athletes.flatMap((a) => a.results.filter((r) => r.testSlug === slug && [33, 44].includes(Object.values(r.values)[0])).map((r) => `${a.id}:${Object.values(r.values)[0]}:${r.protocol?.method}:${r.context?.surface ?? ''}`)).sort()
  }, SLUG)
/** Alle Entwürfe dieser Sitzung: wo liegt welche Zahl, mit welchem Gerät. */
const drafts = (page: Page) =>
  page.evaluate(() =>
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith('kydon.draft.group.') && !k.endsWith('#meta'))
      .map((k) => {
        const meta = JSON.parse(sessionStorage.getItem(`${k}#meta`) ?? '{}') as { method?: string | null }
        const rest = k.slice('kydon.draft.group.'.length)
        // Ohne das Konto davor.
        return `${/^[^|]*\|\d{4}-/.test(rest) ? rest : rest.slice(rest.indexOf('|') + 1)} ${sessionStorage.getItem(k)} ${meta.method ?? '-'}`
      })
      .sort(),
  )

/** Ein zweites Fenster ändert den Bestand. */
async function elsewhere(page: Page, change: (data: StoredData) => StoredData) {
  const other = await page.context().newPage()
  await go(other, '/trainer')
  const data = await other.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!) as StoredData)
  await other.evaluate((next) => localStorage.setItem('kydon.data.v1', next), JSON.stringify(change(data)))
  await other.close()
}
const days = (change: (days: StoredTestDay[]) => StoredTestDay[]) => (data: StoredData) => ({ ...data, testDays: change(data.testDays ?? []) })
const patch = (id: string, fields: Partial<StoredTestDay>) => days((all) => all.map((d) => (d.id === id ? { ...d, ...fields } : d)))

type Source = 'd1' | 'd2' | 'ohne'
type Trigger = 'Wahl' | 'Datum' | 'Löschen' | 'Verlegen' | 'Station gestrichen' | 'Person entfernt'
const keyOf = (s: Source) => (s === 'ohne' ? BASE : `${BASE}|${s}`)

async function act(page: Page, source: Source, trigger: Trigger) {
  const target = source === 'ohne' ? 'd1' : source
  const other = source === 'd1' ? 'd2' : 'd1'
  if (trigger === 'Wahl') {
    // Ein anderer Platz, ausdrücklich geöffnet (und bei Testtagen auch in der Auswahl).
    await go(page, at(other))
    await page.getByTestId('testday-select').selectOption(source === 'ohne' ? 'd2' : other)
  } else if (trigger === 'Datum') {
    await page.locator('input[type="date"]').fill(EARLIER)
    await page.locator('input[type="date"]').fill(TODAY)
  } else if (trigger === 'Löschen') await elsewhere(page, days((all) => all.filter((d) => d.id !== target)))
  else if (trigger === 'Verlegen') {
    if (source === 'ohne') await elsewhere(page, days((all) => [...all, day('d9', 'Verlegt', 'Asphalt')]))
    else await elsewhere(page, patch(target, { plannedOn: EARLIER }))
  } else if (trigger === 'Station gestrichen') await elsewhere(page, patch(target, { testSlugs: ['grip_strength'] }))
  else if (source === 'ohne') await elsewhere(page, (data) => ({ ...data, athletes: data.athletes.map((a) => (a.id === 'kader-mira' ? { ...a, archived: true } : a)) }))
  else await elsewhere(page, patch(target, { athleteIds: ['kader-tim', 'kader-ole'] }))
}

for (const source of ['d1', 'd2', 'ohne'] as const)
  for (const trigger of ['Wahl', 'Datum', 'Löschen', 'Verlegen', 'Station gestrichen', 'Person entfernt'] as const)
    test(`Platz: getippt in ${source}, dann ${trigger}: die Zahl bleibt, wo sie getippt wurde`, async ({ page }) => {
      // «Verlegen» auf eine Eingabe ohne Testtag: an dem Datum gibt es anfangs keinen.
      const start = source === 'ohne' && trigger === 'Verlegen' ? store([]) : store()
      await openStore(page, start)
      await go(page, at(source === 'ohne' && start.testDays!.length === 0 ? undefined : source))
      await method(page).selectOption('force_plate')
      await mira(page).fill('44')
      const expected = [`${keyOf(source)} {"kader-mira":44} force_plate`]
      expect(await drafts(page)).toEqual(expected)

      await act(page, source, trigger)

      // Sichtbar bleibt sie immer: im Feld (nur am eigenen Platz), in der Meldung oder in der Hinweiszeile.
      const atSource = () => expect.poll(() => new URL(page.url()).searchParams.get('testtag')).toBe(source)
      if (trigger === 'Wahl') {
        await expect(mira(page)).toHaveValue('')
        await expect(note(page)).toBeVisible()
      } else if (trigger === 'Person entfernt') {
        await atSource()
        await expect(mira(page)).toHaveValue('44')
        await expect(page.getByTestId('group-stray')).toHaveText(source === 'ohne' ? 'archiviert' : 'Nicht mehr in diesem Testtag')
      } else if (source !== 'ohne' && trigger !== 'Datum') {
        await expect(lost(page)).toContainText('Mira Kaya')
        await expect(lost(page)).toContainText('44')
      } else if (source === 'ohne' || trigger === 'Datum') {
        // Nichts springt: derselbe Platz, oder (Datum hin und zurück) der Hinweis darauf.
        if (trigger === 'Datum' && source !== 'd1') await expect(note(page)).toBeVisible()
        else {
          await atSource()
          await expect(mira(page)).toHaveValue('44')
        }
      }
      expect(await drafts(page)).toEqual(expected)
      expect(await results(page)).toEqual([])
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await drafts(page)).toEqual(expected)
      expect(await results(page)).toEqual([])
    })

test('gelöschter Testtag, ohne Testtag übernommen: ein anderer zieht nichts an sich', async ({ page }) => {
  await openStore(page, store([d1, { ...d2, athleteIds: ['kader-tim', 'kader-ole'] }]))
  await go(page, at('d1'))
  await method(page).selectOption('force_plate')
  await page.getByLabel('Tim Berger').fill('33')
  await mira(page).fill('44')
  await elsewhere(page, days((all) => all.filter((d) => d.id !== 'd1')))
  await lost(page).getByRole('button', { name: 'Ohne Testtag übernehmen' }).click()
  await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toMatch(/INPUT|H2/)
  const plain = [`${BASE} {"kader-tim":33,"kader-mira":44} force_plate`]
  expect(await drafts(page)).toEqual(plain)
  await go(page, at('d2'))
  await expect(page.getByLabel('Tim Berger')).toHaveValue('')
  await expect(note(page)).toContainText('«Ohne Testtag»')
  expect(await drafts(page)).toEqual(plain)

  // Erst die Rückfrage nennt Personen, Werte, Gerät und Belag; Abbrechen ändert nichts.
  let asked = ''
  page.once('dialog', (d) => { asked = d.message(); void d.dismiss() })
  await page.getByTestId('group-take-here').click()
  expect(asked).toContain('Tim Berger 33')
  expect(asked).not.toContain('Mira')
  expect(asked).toContain('Kraftmessplatte')
  expect(asked).toContain('Rasen')
  expect(await drafts(page)).toEqual(plain)
  page.once('dialog', (d) => void d.accept())
  await page.getByTestId('group-take-here').click()
  // Mira ist nicht in diesem Testtag: ihr Wert bleibt liegen und wird weiter genannt.
  await expect(page.getByLabel('Tim Berger')).toHaveValue('33')
  await expect(note(page)).toContainText('1')
  expect(await drafts(page)).toEqual([`${BASE} {"kader-mira":44} force_plate`, `${BASE}|d2 {"kader-tim":33} force_plate`])
  await page.getByTestId('group-save-card').getByRole('button', { name: /speichern/i }).click()
  await expect.poll(() => results(page)).toEqual(['kader-tim:33:force_plate:Rasen'])
})

test('anderes Gerät gewählt: kein «hierher übernehmen», nur «dorthin»', async ({ page }) => {
  await openStore(page, store())
  await go(page, at('d1'))
  await method(page).selectOption('force_plate')
  await mira(page).fill('44')
  await page.getByTestId('testday-select').selectOption('d2')
  await method(page).selectOption('contact_mat')
  await expect(note(page)).toBeVisible()
  await expect(page.getByTestId('group-take-here')).toHaveCount(0)
})

test('Entwurf ohne Kennung zählt als «ohne Testtag»; gelöschter Testtag heisst so', async ({ page }) => {
  await openStore(page, store())
  await go(page, '/trainer')
  await page.evaluate((base) => {
    sessionStorage.setItem(`kydon.draft.group.${base}`, '{"kader-mira":44}')
    sessionStorage.setItem(`kydon.draft.group.${base}|weg`, '{"kader-tim":33}')
  }, BASE)
  await go(page, at('d2'))
  await expect(mira(page)).toHaveValue('')
  await expect(note(page)).toContainText('«Ohne Testtag»')
  // Weg ist er erst, wenn er auch im Konto fehlt (dorthin wird er beim Lesen übernommen).
  await page.evaluate((base) => Object.keys(sessionStorage).filter((k) => k.endsWith(base)).forEach((k) => sessionStorage.removeItem(k)), BASE)
  await go(page, at('d2'))
  await expect(note(page)).toContainText('gelöschter Testtag')
})

test('Kiosk: Person im zweiten Fenster aus dem Testtag genommen: Karte und Zahl bleiben', async ({ page }) => {
  await openStore(page, store())
  await go(page, `/trainer/kiosk?test=${SLUG}&tag=${TODAY}&testtag=d1`)
  await method(page).selectOption('force_plate')
  await page.getByTestId('kiosk-athlete-kader-mira').click()
  await page.getByTestId('kiosk-input-1').fill('44')
  await elsewhere(page, patch('d1', { athleteIds: ['kader-tim', 'kader-ole'] }))
  await expect(page.getByTestId('kiosk-stray')).toHaveText('Nicht mehr in diesem Testtag')
  await expect(page.getByTestId('kiosk-input-1')).toHaveValue('44')
  await expect(page.getByTestId('kiosk-athlete-name')).toContainText('Mira')
  await expect(page.getByTestId('kiosk-skip')).toHaveCount(0)
  await page.getByTestId('kiosk-save').click()
  await expect.poll(() => results(page)).toEqual(['kader-mira:44:force_plate:Halle'])
})

test('Testtag-Seite: offene Eingabe ohne Testtag steht an der Station, mit denselben Tasten', async ({ page }) => {
  await openStore(page, store())
  await go(page, at('ohne'))
  await method(page).selectOption('force_plate')
  await mira(page).fill('44')
  await go(page, '/trainer/testtag/d1')
  const card = page.getByTestId('station-card')
  await expect(card.getByRole('status')).toContainText('«Ohne Testtag»')
  // «Dorthin»: an den eigenen Platz, nichts wandert.
  await card.getByRole('button', { name: 'Zu «Ohne Testtag»' }).click()
  await expect(page.getByTestId('group-save-card')).toBeVisible()
  await expect(mira(page)).toHaveValue('44')
  await go(page, '/trainer/testtag/d1')
  expect(await drafts(page)).toEqual([`${BASE} {"kader-mira":44} force_plate`])
  let asked = ''
  page.once('dialog', (d) => { asked = d.message(); void d.accept() })
  await card.getByTestId('group-take-here').click()
  expect(asked).toContain('Mira Kaya 44')
  expect(asked).toContain('Kraftmessplatte')
  expect(asked).toContain('Halle')
  await expect(card.getByRole('status')).toHaveCount(0)
  expect(await drafts(page)).toEqual([`${BASE}|d1 {"kader-mira":44} force_plate`])
  expect(await results(page)).toEqual([])
  const row = page.getByTestId('station-entry')
  if (!(await row.getByTestId('station-entry-name').textContent())?.includes('Mira')) await page.getByRole('button', { name: /Erfassen/ }).last().click()
  await expect(row.getByTestId('station-entry-name')).toContainText('Mira')
  await expect(row.getByRole('spinbutton')).toHaveValue('44')
  await page.getByTestId('station-entry-save').click()
  await expect.poll(() => results(page)).toEqual(['kader-mira:44:force_plate:Halle'])
})

const archive = (data: StoredData) => ({ ...data, athletes: data.athletes.map((a) => (a.id === 'kader-mira' ? { ...a, archived: true } : a)) })
const entry = (page: Page) => page.getByTestId('station-entry')
/** Die Karte auf der Testtagseite auf Mira stellen. */
async function enterMira(page: Page) {
  await go(page, `/trainer/testtag/d1?station=${SLUG}&person=kader-mira`)
  await expect(entry(page).getByTestId('station-entry-name')).toContainText('Mira')
}

for (const how of ['herausgenommen', 'abwesend'] as const)
  test(`Testtag-Seite: Person beim Tippen im zweiten Fenster ${how}: die Karte bleibt`, async ({ page }) => {
    await openStore(page, store())
    await enterMira(page)
    await entry(page).getByRole('spinbutton').fill('44')
    await elsewhere(page, patch('d1', { athleteIds: ['kader-tim', 'kader-ole'], absentIds: how === 'abwesend' ? ['kader-mira'] : [] }))
    await expect(page.getByTestId('station-entry-stray')).toHaveText('Nicht mehr in diesem Testtag')
    await expect(entry(page).getByTestId('station-entry-name')).toContainText('Mira')
    await expect(entry(page).getByRole('spinbutton')).toHaveValue('44')
    await expect(page.getByTestId('station-entry-absent')).toHaveCount(0)
    // Geleert bleibt die Karte stehen, bis jemand wählt.
    await entry(page).getByRole('spinbutton').fill('')
    await expect(entry(page).getByTestId('station-entry-name')).toContainText('Mira')
    await entry(page).getByRole('spinbutton').fill('44')
    await page.getByTestId('station-entry-save').click()
    await expect.poll(() => results(page)).toEqual(['kader-mira:44:null:Halle'])
    await expect(page.getByTestId('station-entry-stray')).toHaveCount(0)
  })

test('gelöschter Testtag: die Testtag-Seite nennt die offenen Werte und führt zum Gruppentest', async ({ page }) => {
  await openStore(page, store())
  await enterMira(page)
  await entry(page).getByRole('spinbutton').fill('44')
  await elsewhere(page, days((all) => all.filter((d) => d.id !== 'd1')))
  const open = page.getByTestId('testday-drafts')
  await expect(open).toContainText('Mira Kaya')
  await expect(open).toContainText('44')
  await open.getByRole('link', { name: /Gruppentest/ }).click()
  await expect(lost(page)).toContainText('Mira Kaya')
  await expect(lost(page)).toContainText('44')
  expect(await drafts(page)).toEqual([`${BASE}|d1 {"kader-mira":44} -`])
})

test('Kiosk: Feld leeren bei herausgenommener Person lässt die Karte stehen', async ({ page }) => {
  await openStore(page, store())
  await go(page, `/trainer/kiosk?test=${SLUG}&tag=${TODAY}&testtag=d1`)
  await page.getByTestId('kiosk-athlete-kader-mira').click()
  await page.getByTestId('kiosk-input-1').fill('44')
  await elsewhere(page, patch('d1', { athleteIds: ['kader-tim', 'kader-ole'] }))
  await expect(page.getByTestId('kiosk-stray')).toBeVisible()
  await page.getByTestId('kiosk-input-1').fill('')
  await expect(page.getByTestId('kiosk-athlete-name')).toContainText('Mira')
  await page.getByTestId('kiosk-back').click()
  await expect(page.getByTestId('kiosk-athlete-name')).toHaveCount(0)
})

test('Archivierte heissen «archiviert», nicht «nicht mehr im Testtag»', async ({ page }) => {
  await openStore(page, store())
  await go(page, at('d1'))
  await mira(page).fill('44')
  await elsewhere(page, archive)
  await expect(page.getByTestId('group-stray')).toHaveText('archiviert')
  await go(page, `/trainer/kiosk?test=${SLUG}&tag=${TODAY}&testtag=d2`)
  await elsewhere(page, (data) => ({ ...data, athletes: data.athletes.map((a) => ({ ...a, archived: false })) }))
  await page.getByTestId('kiosk-athlete-kader-mira').click()
  await page.getByTestId('kiosk-input-1').fill('44')
  await elsewhere(page, archive)
  await expect(page.getByTestId('kiosk-stray')).toHaveText('archiviert')
})

const withoutMira = (data: StoredData) => ({ ...data, athletes: data.athletes.filter((a) => a.id !== 'kader-mira'), testDays: (data.testDays ?? []).map((d) => ({ ...d, athleteIds: d.athleteIds.filter((id) => id !== 'kader-mira') })) })

test('ganz gelöschte Person: die Gruppentestzeile behält den Wert', async ({ page }) => {
  await openStore(page, store())
  await go(page, at('d1'))
  await mira(page).fill('44')
  await elsewhere(page, withoutMira)
  await expect(mira(page)).toHaveValue('44')
})

test('ganz gelöschte Person: die Kiosk-Karte behält den Wert', async ({ page }) => {
  await openStore(page, store())
  await go(page, `/trainer/kiosk?test=${SLUG}&tag=${TODAY}&testtag=d2`)
  await page.getByTestId('kiosk-athlete-kader-mira').click()
  await page.getByTestId('kiosk-input-1').fill('44')
  await elsewhere(page, withoutMira)
  await expect(page.getByTestId('kiosk-athlete-name')).toContainText('Mira')
  await expect(page.getByTestId('kiosk-input-1')).toHaveValue('44')
})
