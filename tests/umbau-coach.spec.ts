import { expect, test, type Page } from '@playwright/test'
import { athleteNames, teamRoster } from '../src/domain/athleteName'
import { athleteRows } from '../src/domain/coach'
import { groupHeatmap } from '../src/domain/groupHeatmap'
import { groupStats } from '../src/domain/groupStats'
import { isRepeatSave } from '../src/domain/kiosk'
import { progressOf } from '../src/domain/testDay'
import { emptyAthlete, emptyData, parseStoredData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredResult, StoredTestDay } from '../src/lib/store/localStore'
import { openGuest } from './helpers'

/** Coach und Speicherung: eindeutige Namen, Teamkreis ohne Eigenprofil, einmaliges Speichern. */

const person = (id: string, name: string): StoredAthlete => ({ ...emptyAthlete(id), name })
const team = (n: number) => Array.from({ length: n }, (_, i) => person(`p-${String(i).padStart(4, '0')}`, `Person ${i}`))

test.describe('Fachlogik', () => {
  test('gleiche Namen tragen eine Kennung, nie die rohe ID; einmalige bleiben unverändert', () => {
    const names = athleteNames([person('x-aaaa-1111', 'Max Muster'), person('x-bbbb-2222', 'max muster'), person('x-3', 'Ida'), person('id-4-zzzz', ''), person('id-5-yyyy', '')], 'Ohne Namen')
    expect(names.get('x-aaaa-1111')).toBe('Max Muster #1111')
    expect(names.get('x-bbbb-2222')).toBe('max muster #2222')
    expect(names.get('x-3')).toBe('Ida')
    expect(names.get('id-4-zzzz')).toBe('Ohne Namen #ZZZZ')
    expect(names.get('id-5-yyyy')).toBe('Ohne Namen #YYYY')
    // Gleiches Ende der ID: die Kennung wird länger, bis sie unterscheidet.
    const clash = athleteNames([person('a1-9999', 'A'), person('b2-9999', 'A')])
    expect(new Set(clash.values()).size).toBe(2)
  })

  test('Eigenprofil und Archivierte zählen nicht zum Team; mit Namen zählt auch das erste Profil', () => {
    const own = emptyAthlete()
    const others = team(3)
    expect(teamRoster([own, ...others, { ...person('weg', 'Weg'), archived: true }])).toHaveLength(3)
    expect(athleteRows([own, ...others])).toHaveLength(3)
    expect(teamRoster([{ ...own, name: 'Trainer' }, ...others])).toHaveLength(4)
  })

  test('dieselbe Aktion kurz hintereinander ist eine Wiederholung; anderer Wert oder später nicht', () => {
    const now = Date.parse('2026-05-01T10:00:00.000Z')
    const next = { testSlug: 'grip_strength', performedAt: '2026-05-01T12:00:00.000Z', values: { gripKg: 40 }, attempts: [] }
    const stored = [{ ...next, createdAt: '2026-05-01T09:59:59.000Z' }] as unknown as StoredResult[]
    expect(isRepeatSave(stored, next, now)).toBe(true)
    expect(isRepeatSave(stored, { ...next, values: { gripKg: 41 } }, now)).toBe(false)
    expect(isRepeatSave(stored, next, now + 60_000)).toBe(false)
  })

  for (const size of [1, 60, 61, 250]) {
    test(`${size} Personen: speichern, laden, auswerten ohne Verlust`, () => {
      const athletes = team(size).map((a, i) => ({
        ...a,
        profile: { ...a.profile, disciplineId: i % 2 ? 'judo' : null },
        results: [{ id: `r-${i}`, testSlug: 'grip_strength', performedAt: '2026-05-01T12:00:00.000Z', values: { gripKg: 30 + (i % 20) }, metrics: {}, score: 30 + (i % 20), createdAt: '2026-05-01T12:00:00.000Z' }] as unknown as StoredResult[],
      }))
      const store = { ...emptyData(), role: 'coach' as const, athletes: [emptyAthlete(), ...athletes], activeAthleteId: 'athlete-1' }
      const loaded = parseStoredData(JSON.parse(JSON.stringify(store)))
      expect(loaded.report.rejected).toEqual([])
      expect(loaded.data!.athletes).toHaveLength(size + 1)
      const roster = teamRoster(loaded.data!.athletes)
      expect(roster).toHaveLength(size)
      expect(groupStats(roster, 'grip_strength', '2026-05-01')).toMatchObject({ measured: size, total: size })
      expect(groupHeatmap(loaded.data!.athletes).reduce((n, g) => n + g.athletes.length, 0)).toBe(size)
      // Der Testtag zählt nur, wer eingetragen ist: zwei abwesend, Nenner sinkt.
      const present = roster.slice(Math.min(2, size - 1)).map((a) => a.id)
      const day = { athleteIds: present, testSlugs: ['grip_strength'], plannedOn: '2026-05-01' } as unknown as StoredTestDay
      expect(progressOf(day, loaded.data!.athletes)[0]).toMatchObject({ measured: present.length, planned: present.length })
    })
  }
})

/** Coachbestand: Eigenprofil plus die genannten Personen. */
async function seed(page: Page, names: string[]) {
  await openGuest(page)
  await page.evaluate((list) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const own = store.athletes[0]
    store.role = 'coach'
    store.athletes = [own, ...list.map((name: string, i: number) => ({ ...own, id: `p-${String(i).padStart(4, '0')}`, name, results: [], audit: [] }))]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, names)
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const resultCounts = async (page: Page) => (await stored(page)).athletes.map((a: { results: unknown[] }) => a.results.length)

test.describe('Bildschirme', () => {
  test('zwei «Max Muster» sind im Gruppentest und im Kiosk unterscheidbar; das Eigenprofil fehlt', async ({ page }) => {
    await seed(page, ['Max Muster', 'Max Muster', 'Ida'])
    await page.goto('/trainer/gruppentest?test=grip_strength', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('0 von 3', { exact: false })).toBeVisible()
    await expect(page.getByLabel('Max Muster #0000')).toBeVisible()
    await expect(page.getByLabel('Max Muster #0001')).toBeVisible()
    await page.goto('/trainer/kiosk?test=standing_broad_jump', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('kiosk-list').getByRole('button')).toHaveText(['Max Muster #0000', 'Max Muster #0001', 'Ida'])
  })

  test('doppeltes Speichern im Kiosk legt ein Ergebnis an, ein Neuversuch ein zweites', async ({ page }) => {
    await seed(page, ['Ida'])
    await page.goto('/trainer/kiosk?test=standing_broad_jump', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('kiosk-athlete-p-0000').click()
    await page.getByTestId('kiosk-input-1').fill('2,1')
    await page.getByTestId('kiosk-save').dblclick()
    expect(await resultCounts(page)).toEqual([0, 1])
    await page.getByTestId('kiosk-athlete-p-0000').click()
    await page.getByTestId('kiosk-input-1').fill('2,2')
    await page.getByTestId('kiosk-save').click()
    expect(await resultCounts(page)).toEqual([0, 2])
  })

  test('nach dem Speichern sind die Felder des Gruppentests leer', async ({ page }) => {
    await seed(page, ['Ida'])
    await page.goto('/trainer/gruppentest?test=grip_strength', { waitUntil: 'domcontentloaded' })
    await page.getByLabel('Ida').fill('40')
    await page.getByRole('button', { name: /Werte? speichern/ }).dblclick()
    await page.getByRole('button', { name: 'Nächste Station' }).click()
    await expect(page.getByLabel('Ida')).toHaveValue('')
    await expect(page.getByRole('button', { name: /Werte? speichern/ })).toBeDisabled()
    expect(await resultCounts(page)).toEqual([0, 1])
  })

  test('250 Personen: Gruppentest speichert alle und zählt ohne Eigenprofil', async ({ page }) => {
    await seed(page, Array.from({ length: 250 }, (_, i) => `Person ${i}`))
    await page.goto('/trainer/gruppentest?test=grip_strength', { waitUntil: 'domcontentloaded' })
    await page.getByLabel('Person 0', { exact: true }).fill('40')
    await page.getByLabel('Person 249', { exact: true }).fill('41')
    await page.getByRole('button', { name: /Werte? speichern/ }).click()
    await expect(page.getByText('2 von 250')).toBeVisible()
    const counts = await resultCounts(page)
    expect([counts.length, counts[1], counts[250]]).toEqual([251, 1, 1])
  })

  test('Testtag: Abwesende abwählen senkt den Nenner und nimmt sie aus der Erfassung', async ({ page }) => {
    await seed(page, ['Ida', 'Ben', 'Cem'])
    await page.evaluate(() => {
      const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      store.testDays = [{ id: 'd1', title: 'Halle', plannedOn: '2026-05-01', testSlugs: ['grip_strength'], athleteIds: ['p-0000', 'p-0001', 'p-0002'], createdAt: '2026-04-01T00:00:00.000Z' }]
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    })
    await page.goto('/trainer/testtag/d1', { waitUntil: 'domcontentloaded' })
    await page.getByRole('checkbox', { name: 'Ben' }).uncheck()
    await expect(page.getByTestId('testday-present')).toHaveText('2 von 3 nehmen teil')
    await page.goto('/trainer/gruppentest?test=grip_strength&tag=2026-05-01', { waitUntil: 'domcontentloaded' })
    await expect(page.getByText('0 von 2', { exact: false })).toBeVisible()
    await expect(page.getByLabel('Ben', { exact: true })).toHaveCount(0)
  })

  test('Bearbeiten lässt Alter und Geschlecht der Messung stehen', async ({ page }) => {
    await openGuest(page)
    await page.evaluate(() => {
      const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      store.athletes[0].profile.birthDate = '2000-06-15'
      store.athletes[0].profile.sex = 'female'
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    })
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('2400')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')
    const url = page.url()
    await page.evaluate(() => {
      const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      store.athletes[0].profile.birthDate = '1970-06-15'
      store.athletes[0].profile.sex = 'male'
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    })
    const before = (await stored(page)).athletes[0].results[0]
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Wert korrigieren' }).click()
    await page.getByLabel(/^Distanz/).fill('2500')
    await page.getByRole('button', { name: 'Korrektur speichern' }).click()
    await expect.poll(async () => (await stored(page)).athletes[0].results[0].values.distanceM).toBe(2500)
    const after = (await stored(page)).athletes[0].results[0]
    expect([after.ageYears, after.sex]).toEqual([before.ageYears, 'female'])
  })
})
