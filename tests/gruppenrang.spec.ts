import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'
import { compareOnTest, coverageOnTest } from '../src/domain/groupCompare'
import type { StoredAthlete, StoredResult } from '../src/lib/store/localStore'

// GR-1: Gruppenrang ohne Altersgrenze, mit Datum und Aktualität je Person und wählbarem Zeitraum;
// R5-1/R5-2: die Ergebnisansicht nennt dieselben Gründe wie der Athletenvergleich. Fiktive Daten.

const HEUTE = new Date('2026-12-23T12:00:00.000Z')

const sled = (id: string, day: string, values: Record<string, number>) =>
  ({
    id, testSlug: 'sled_push', performedAt: `${day}T11:00:00.000Z`, createdAt: `${day}T11:00:00.000Z`, values,
    metrics: {}, score: values.durationSeconds, ageYears: 30, sex: 'male', attempts: [],
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
  }) as unknown as StoredResult
const last = (id: string, day: string, s: number, loadKg = 100) => sled(id, day, { durationSeconds: s, loadKg })
const ohne = (id: string, day: string, s = 18) => sled(id, day, { durationSeconds: s })
const person = (id: string, ...results: StoredResult[]) =>
  ({ id, name: id, profile: { fullName: id, birthDate: null }, results, biometrics: [], assessments: [] }) as unknown as StoredAthlete

const team = () => [
  person('Ada', last('a1', '2019-07-22', 19)),
  person('Ben', last('b1', '2026-12-01', 21)),
  person('Cem', last('c1', '2026-06-01', 22), ohne('c2', '2026-12-10')),
]

test('ohne Zeitraum: keine Altersgrenze, je Person Alter in Tagen und Hinweis auf nicht zählende neuere Messung', () => {
  const c = compareOnTest('sled_push', team(), undefined, { asOf: HEUTE })!
  expect(c.entries.map((e) => [e.athleteId, e.ageDays, e.newerNotCounted])).toEqual([['Ada', 2711, false], ['Ben', 22, false], ['Cem', 205, true]])
})

test('mit Zeitraum: nur Messungen darin zählen, wer keine hat, wird als ausserhalb genannt', () => {
  const zeitraum = { asOf: HEUTE, sinceDays: 90 }
  expect(compareOnTest('sled_push', team(), undefined, zeitraum)?.entries.map((e) => e.athleteId)).toEqual(['Ben'])
  // Cem hat im Zeitraum gemessen, aber ohne Vorgabe: Grund statt «ausserhalb».
  expect(coverageOnTest('sled_push', team(), undefined, zeitraum)).toMatchObject({ outside: 1, excluded: { incomparable: 1, method: 0 } })
})

async function trainer(page: Page, athletes: StoredAthlete[], aktiv = athletes[0].id) {
  await openGuest(page)
  await page.evaluate(({ list, aktiv }) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const vorlage = s.athletes[0]
    s.role = 'coach'
    s.athletes = [vorlage, ...list.map((a) => ({ ...vorlage, id: a.id, name: a.id, isSelf: false, archived: false, results: a.results }))]
    s.activeAthleteId = aktiv
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  }, { list: athletes, aktiv })
  await page.reload({ waitUntil: 'domcontentloaded' })
}

const rang = (page: Page) => page.getByTestId('group-standing')

test('R5-1: die Ergebnisansicht nennt «Vorgabe fehlt» und «anders gemessen» getrennt, jede Person einmal', async ({ page }) => {
  await trainer(page, [
    person('Ada', last('a1', '2026-12-01', 19)),
    person('Ben', last('b1', '2026-12-01', 21)),
    person('Cem', ohne('c1', '2026-12-01')),
    person('Dea', last('d1', '2026-12-01', 25, 50)),
  ])
  await page.goto('/ergebnis/a1', { waitUntil: 'domcontentloaded' })
  await expect(rang(page)).toContainText('Rang 1 von 2')
  await expect(rang(page)).toContainText('1 nicht vergleichbar: Vorgabe fehlt')
  await expect(rang(page)).toContainText('gemessen: 1.')
  await expect(rang(page)).not.toContainText('gemessen: 2.')
})

test('R5-2: ältere Messung im Rang steht mit Person, Datum und Hinweis da', async ({ page }) => {
  await trainer(page, [person('Ada', last('a1', '2019-07-22', 19), ohne('a2', '2026-12-01')), person('Ben', last('b1', '2026-12-01', 21))], 'Ben')
  await page.goto('/ergebnis/b1', { waitUntil: 'domcontentloaded' })
  const ada = rang(page).getByRole('listitem').filter({ hasText: 'Ada' })
  await expect(ada).toContainText('22. Juli 2019')
  await expect(ada).toContainText('historisch')
  await expect(ada).toContainText('neuere Messung zählt nicht')
  await expect(rang(page).getByRole('listitem').filter({ hasText: 'Ben' })).toContainText('aktuell')
})

test('historische Messung angesehen: der Rang sagt, welche Messung er nimmt', async ({ page }) => {
  await trainer(page, [person('Ada', last('a1', '2025-01-10', 24), last('a2', '2026-12-01', 19)), person('Ben', last('b1', '2026-12-01', 21))])
  await page.goto('/ergebnis/a1', { waitUntil: 'domcontentloaded' })
  await expect(rang(page)).toContainText('Im Rang steht die Messung vom 01. Dez. 2026')
})

test('Athletenvergleich: Zeitraum wählbar, ausserhalb Liegende werden gezählt', async ({ page }) => {
  await trainer(page, [person('Ada', last('a1', '2019-07-22', 19)), person('Ben', last('b1', '2026-12-01', 21))])
  await page.goto('/trainer/vergleich', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('row').filter({ hasText: 'Ada' }).last()).toContainText('historisch')
  await page.getByLabel('Zeitraum').selectOption('365')
  await expect(page.getByText('ohne Messung im Zeitraum').first()).toBeVisible()
  await expect(page.getByText('22. Juli 2019')).toHaveCount(0)
})
