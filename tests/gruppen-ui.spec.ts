import { expect, test, type Page } from '@playwright/test'
import { commonDiscipline, matchesRoster, NO_SPORT } from '../src/domain/rosterFilter'
import { testDayFor } from '../src/domain/testDay'
import { emptyAthlete, emptyData, parseStoredData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredTestDay } from '../src/lib/store/localStore'
import { openGuest } from './helpers'

/**
 * Trainer-, Gruppen- und Testtagsansichten mit gemischten Sportarten und
 * grossen Gruppen (AP-12, AP-18): Suche und Sportartfilter, Berichte je
 * Sportart, zwei Testtage am selben Datum.
 */

const DAY = '2026-05-01'

const person = (i: number, disciplineId: string | null, extra: string[] = []): StoredAthlete => {
  const a = emptyAthlete(`p-${String(i).padStart(4, '0')}`)
  return { ...a, isSelf: false, name: `Person ${i}`, profile: { ...a.profile, disciplineId, additionalDisciplineIds: extra, onboardingCompletedAt: '2026-01-01T00:00:00.000Z' } }
}

const testDay = (id: string, title: string, athleteIds: string[]) => ({ id, title, plannedOn: DAY, testSlugs: ['grip_strength'], athleteIds, createdAt: '2026-04-01T00:00:00.000Z' })

async function seed(page: Page, athletes: StoredAthlete[], testDays: unknown[] = []) {
  await openGuest(page)
  const own = emptyAthlete()
  own.profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  const parsed = parseStoredData(JSON.parse(JSON.stringify({ ...emptyData(), role: 'coach', athletes: [own, ...athletes], activeAthleteId: athletes[0].id, testDays })))
  expect(parsed.report.rejected).toEqual([])
  await page.evaluate((s) => localStorage.setItem('kydon.data.v1', s), JSON.stringify(parsed.data))
}
const go = (page: Page, path: string) => page.goto(path, { waitUntil: 'domcontentloaded' })
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth <= 1)

/** 250 Personen, reihum Judo, Marathon, ohne Sportart. */
const big = () => Array.from({ length: 250 }, (_, i) => person(i, [ 'judo', 'marathon', null ][i % 3]))

test.describe('Fachlogik', () => {
  test('Sportartfilter kennt weitere Sportarten; Suche ohne Gross/klein und Akzente', () => {
    const a = person(1, 'judo', ['marathon'])
    expect(matchesRoster(a, 'Zoë Muster', 'zoe mu', 'marathon')).toBe(true)
    expect(matchesRoster(a, 'Zoë Muster', '', 'wrestling')).toBe(false)
    expect(matchesRoster(a, 'Zoë Muster', '', NO_SPORT)).toBe(false)
    expect(matchesRoster(person(2, null), 'Ida', 'ida', NO_SPORT)).toBe(true)
    expect(commonDiscipline([person(1, 'judo'), person(2, 'judo')])).toBe('judo')
    expect(commonDiscipline([person(1, 'judo'), person(2, 'marathon')])).toBeNull()
  })

  test('zwei Testtage am selben Datum: die Kennung entscheidet, sonst der erste', () => {
    const days = [testDay('a', 'Früh', []), testDay('b', 'Spät', [])] as unknown as StoredTestDay[]
    expect(testDayFor(days, DAY, 'grip_strength', 'b')?.id).toBe('b')
    expect(testDayFor(days, DAY, 'grip_strength', 'weg')?.id).toBe('a')
    expect(testDayFor(days, DAY, 'cooper_12min')).toBeUndefined()
  })
})

test.describe('Bildschirme', () => {
  test('der zweite Testtag desselben Datums erfasst seine eigenen Teilnehmer', async ({ page }) => {
    await seed(page, [person(0, 'judo'), person(1, 'marathon')], [testDay('a', 'Früh', ['p-0000']), testDay('b', 'Spät', ['p-0001'])])
    await go(page, '/trainer/testtag/b')
    await page.getByRole('link', { name: 'Erfassen' }).click()
    await expect(page.getByLabel('Person 1', { exact: true })).toBeVisible()
    await expect(page.getByLabel('Person 0', { exact: true })).toHaveCount(0)
    await page.getByTestId('testday-select').selectOption('a')
    await expect(page.getByLabel('Person 0', { exact: true })).toBeVisible()
    await go(page, `/trainer/kiosk?test=grip_strength&tag=${DAY}&testtag=b`)
    await expect(page.getByTestId('kiosk-list').getByRole('button')).toHaveText(['Person 1'])
  })

  test('Gruppenbericht: je Sportart eine Tabelle, unabhängig vom aktiven Athleten', async ({ page }) => {
    await seed(page, [person(0, 'marathon'), person(1, 'judo'), person(2, 'judo')])
    await go(page, '/trainer/gruppenbericht')
    const judo = page.getByTestId('report-group-judo')
    await expect(judo).toContainText('2 Personen')
    const axes = await judo.getByRole('row').allInnerTexts()
    await expect(page.getByTestId('report-group-marathon')).toContainText('1 Person')
    // Ein anderer aktiver Athlet ändert die Achsen der Gruppe nicht.
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      s.activeAthleteId = 'p-0001'
      localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    })
    await go(page, '/trainer/gruppenbericht')
    await expect(page.getByTestId('report-group-judo')).toBeVisible()
    expect(await page.getByTestId('report-group-judo').getByRole('row').allInnerTexts()).toEqual(axes)
  })

  test('kleine Gruppe: kein Suchfeld, ein Athlet sieht die Liste wie bisher', async ({ page }) => {
    await seed(page, [person(0, 'judo')])
    for (const path of ['/trainer', '/trainer/gruppentest?test=grip_strength', '/trainer/kiosk?test=grip_strength']) {
      await go(page, path)
      await expect(page.getByText('Person 0').first()).toBeVisible()
      await expect(page.getByTestId('roster-filter')).toHaveCount(0)
    }
  })

  test('250: Gruppentest filtert, speichert auch ausgeblendete Eingaben', async ({ page }) => {
    await seed(page, big())
    await go(page, '/trainer/gruppentest?test=grip_strength')
    await page.getByLabel('Person 0', { exact: true }).fill('40')
    await page.getByTestId('roster-sport').selectOption('marathon')
    await expect(page.getByTestId('roster-count')).toHaveText('83 von 250 angezeigt')
    await page.getByTestId('roster-search').fill('Person 247')
    await page.getByLabel('Person 247', { exact: true }).fill('41')
    await page.getByRole('button', { name: /Werte speichern/ }).click()
    await expect.poll(async () => (await stored(page)).athletes.filter((a: { results: unknown[] }) => a.results.length).length).toBe(2)
    expect(await noOverflow(page)).toBe(true)
  })

  test('250: Kiosk findet eine Person, «nächste offene» bleibt in der Sportart', async ({ page }) => {
    await seed(page, big())
    await go(page, '/trainer/kiosk?test=grip_strength')
    await page.getByTestId('roster-search').fill('person 249')
    await expect(page.getByTestId('kiosk-list').getByRole('button')).toHaveText(['Person 249'])
    await page.getByTestId('roster-search').fill('')
    await page.getByTestId('roster-sport').selectOption('marathon')
    await page.getByTestId('kiosk-next-open').click()
    await expect(page.getByTestId('kiosk-athlete-name')).toHaveText('Person 1')
    await page.getByTestId('kiosk-input-1').fill('40')
    await page.getByTestId('kiosk-save').click()
    await expect(page.getByTestId('kiosk-athlete-name')).toHaveText('Person 4')
  })

  test('250: Listen blättern, Umbenennen mit Suche verliert die Zeile nicht', async ({ page }) => {
    await seed(page, big())
    await go(page, '/trainer')
    await expect(page.getByTestId('show-more').filter({ hasText: '200' })).toBeVisible()
    expect(await page.getByRole('row').count()).toBe(51)

    await go(page, '/profil')
    await page.getByTestId('roster-search').fill('Person 24')
    const field = page.getByRole('textbox', { name: 'Name von Person 249' })
    await field.fill('Umbenannt')
    await expect(page.getByRole('textbox', { name: 'Name von Umbenannt' })).toHaveValue('Umbenannt')
    expect(await noOverflow(page)).toBe(true)

    await page.setViewportSize({ width: 320, height: 700 })
    await go(page, '/trainer/vergleich')
    await expect(page.getByTestId('roster-filter')).toBeVisible()
    expect(await noOverflow(page)).toBe(true)
  })

  test('250: Testtag anlegen nimmt genau eine Sportart; Bericht und Laufplan bleiben lesbar', async ({ page }) => {
    await seed(page, big())
    await go(page, '/trainer/testtag')
    await page.getByRole('button', { name: 'Testtag anlegen' }).click()
    await page.getByTestId('roster-sport').selectOption('judo')
    await page.getByTestId('pick-shown').click()
    await page.getByRole('combobox', { name: 'Batterie' }).selectOption({ index: 1 })
    await page.getByRole('button', { name: 'Anlegen', exact: true }).click()
    const [day] = (await stored(page)).testDays
    expect(day.athleteIds).toHaveLength(84)

    await go(page, `/trainer/testtag/${day.id}`)
    await expect(page.getByTestId('plan-names')).toBeVisible()
    await expect(page.getByTestId('testday-present')).toHaveText('84 von 250 nehmen teil')
    expect(await noOverflow(page)).toBe(true)

    await go(page, `/trainer/gruppenbericht?testtag=${day.id}`)
    await page.getByTestId('roster-search').fill('Person 3')
    await expect(page.getByTestId('report-selection')).toContainText('angezeigt')
  })

  test('Mehrfachaufnahme gibt der Gruppe ihre Sportart mit', async ({ page }) => {
    await seed(page, [person(0, 'judo')])
    await go(page, '/profil')
    await page.getByTestId('bulk-toggle').click()
    await page.getByLabel('Ein Name je Zeile').fill('Ada\nBo')
    await page.getByTestId('bulk-sport').selectOption('marathon')
    await page.getByRole('button', { name: '2 Athleten anlegen' }).click()
    const added = (await stored(page)).athletes.slice(-2).map((a: { profile: { disciplineId: string; sportCategoryId: string } }) => [a.profile.disciplineId, a.profile.sportCategoryId])
    expect(added).toEqual([['marathon', 'running'], ['marathon', 'running']])
  })
})
