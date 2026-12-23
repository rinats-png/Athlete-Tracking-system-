import { expect, test, type Page } from '@playwright/test'
import { parseNameList } from '../src/domain/coach'
import { ratingContextOf, referenceStampOf } from '../src/domain/referenceSelection'
import { clearSkipped, isComplete, progressOf, stationState, withAttendance, withSkipped } from '../src/domain/testDay'
import { emptyAthlete } from '../src/lib/store/schema'
import type { StoredAthlete, StoredResult, StoredTestDay } from '../src/lib/store/localStore'
import { openGuest } from './helpers'
import { doddsMitStufe, mitStufe } from './referenceFixture'

/** Coach-Reste: abwesend/ausgelassen, Testtag-Bericht, Korrektur, Mehrfachaufnahme, Import-Ziel, Art der Einheit. */

const DAY = '2024-05-01'
const person = (id: string): StoredAthlete => ({ ...emptyAthlete(id), name: id })
const testDay = (ids: string[]): StoredTestDay => ({
  id: 'd1', title: 'Halle', plannedOn: DAY, batterySlug: null, testSlugs: ['grip_strength'], athleteIds: ids, absentIds: [], skipped: [],
  stationMinutes: 20, startTime: null, breakMinutes: 0, conditions: { surface: '', temperatureC: null, equipment: '' }, createdAt: '2024-04-01T00:00:00.000Z', completedAt: null,
})
const measured = (a: StoredAthlete): StoredAthlete => ({ ...a, results: [{ testSlug: 'grip_strength', performedAt: `${DAY}T12:00:00.000Z` } as StoredResult] })

test.describe('Fachlogik', () => {
  test('Ausgelassene fallen aus dem Nenner, ein Messwert geht vor', () => {
    const [a, b, c] = ['a', 'b', 'c'].map(person)
    const day = withSkipped(withSkipped(testDay(['a', 'b', 'c']), 'b', 'grip_strength', true), 'a', 'grip_strength', true)
    const athletes = [measured(a), b, c]
    expect(progressOf(day, athletes)[0]).toMatchObject({ measured: 1, planned: 2, skipped: 1 })
    expect(stationState(day, athletes[0], 'grip_strength')).toBe('measured')
    expect(isComplete(day, athletes)).toBe(false)
    expect(isComplete(withSkipped(day, 'c', 'grip_strength', true), athletes)).toBe(true)
    // Alle ausgelassen: ebenfalls abgearbeitet; niemand eingetragen: nicht.
    expect(isComplete(withSkipped(testDay(['b']), 'b', 'grip_strength', true), athletes)).toBe(true)
    expect(isComplete(testDay([]), athletes)).toBe(false)
  })

  test('abwesend und anwesend schliessen sich aus; Messen hebt «ausgelassen» auf', () => {
    const away = withAttendance(testDay(['a', 'b']), 'b', 'absent')
    expect([away.athleteIds, away.absentIds]).toEqual([['a'], ['b']])
    const back = withAttendance(away, 'b', 'present')
    expect([back.athleteIds, back.absentIds]).toEqual([['a', 'b'], []])
    const days = [withSkipped(back, 'b', 'grip_strength', true), { ...testDay(['b']), id: 'd2', plannedOn: '2024-06-01' }]
    const cleared = clearSkipped(days, new Set(['b']), 'grip_strength', DAY)
    expect(cleared[0].skipped).toEqual([])
    expect(cleared[1]).toBe(days[1])
  })

  test('ein Name je Zeile: Leerzeilen zählen nicht, die Grenze wird gemeldet', () => {
    expect(parseNameList(' Ida \r\n\n  Ben\n')).toEqual({ names: ['Ida', 'Ben'], dropped: 0 })
    const many = parseNameList(Array.from({ length: 253 }, (_, i) => `P${i}`).join('\n'))
    expect([many.names.length, many.dropped]).toEqual([250, 3])
  })
})

/** Coachbestand: Eigenprofil plus die genannten Personen (männlich, am Messtag 19, heute über 20). */
async function seed(page: Page, names: string[], withDay = true) {
  await openGuest(page)
  await page.evaluate(({ list, day }) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const own = store.athletes[0]
    store.role = 'coach'
    store.athletes = [own, ...list.map((name: string, i: number) => ({ ...own, id: `p-${i}`, name, isSelf: false, profile: { ...own.profile, sex: 'male', birthDate: '2004-06-15' }, results: [], audit: [] }))]
    if (day) store.testDays = [{ ...day, athleteIds: list.map((_: string, i: number) => `p-${i}`) }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, { list: names, day: withDay ? testDay([]) : null })
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
const go = (page: Page, url: string) => page.goto(url, { waitUntil: 'domcontentloaded' })

test.describe('Bildschirme', () => {
  test('Testtag: abwesend und ausgelassen stehen getrennt im Bericht', async ({ page }) => {
    await seed(page, ['Ida', 'Ben', 'Cem'])
    await go(page, '/trainer/testtag/d1')
    await page.getByRole('button', { name: 'Ben abwesend' }).click()
    await expect(page.getByTestId('testday-present')).toHaveText('2 von 3 nehmen teil')
    await expect(page.getByTestId('testday-absent')).toContainText('Abwesend: 1')
    await page.getByTestId('station-toggle-grip_strength').click()
    const list = page.getByTestId('station-results-grip_strength')
    await list.getByRole('listitem').filter({ hasText: 'Cem' }).getByRole('button', { name: 'Station auslassen' }).click()
    await expect(page.getByText('0 von 1 · Ausgelassen: 1')).toBeVisible()
    await page.getByTestId('testday-report').click()
    await expect(page.getByTestId('report-attendance')).toContainText('Teilnehmend: 2')
    await expect(page.getByTestId('report-attendance')).toContainText('Abwesend: 1: Ben')
    const row = page.getByTestId('report-station-grip_strength')
    await expect(row).toContainText('0 von 1')
    await expect(row).toContainText('1: Cem')
    await expect(row).toContainText('1: Ida')
  })

  test('Kiosk: auslassen, messen, Alter zum Messdatum und Stempel; Korrektur vom Testtag aus', async ({ page }) => {
    // Griffkraft: am Messtag 15, sitzend, mit einer Referenz, die hier eine Stufe und damit einen Stempel trägt.
    const zurueck = mitStufe('grip-dodds-male-15')
    const geprueft = await doddsMitStufe(page)
    await seed(page, ['Ida', 'Ben'])
    geprueft()
    await page.evaluate(() => {
      const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      store.athletes[2].profile.birthDate = store.athletes[1].profile.birthDate = '2008-06-15'
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    })
    await go(page, `/trainer/kiosk?test=standing_broad_jump&tag=${DAY}`)
    // Die Station gehört nicht zum Testtag: kein Auslassen.
    await page.getByTestId('kiosk-athlete-p-0').click()
    await expect(page.getByTestId('kiosk-skip')).toHaveCount(0)

    await go(page, `/trainer/kiosk?test=grip_strength&tag=${DAY}`)
    await page.getByTestId('variant-posture').selectOption('1')
    await page.getByTestId('kiosk-athlete-p-1').click()
    await page.getByTestId('kiosk-skip').click()
    await expect(page.getByTestId('kiosk-progress')).toContainText('0 von 1')
    expect((await stored(page)).testDays[0].skipped).toEqual([{ athleteId: 'p-1', testSlug: 'grip_strength' }])
    await page.getByTestId('kiosk-input-1').fill('30')
    await page.getByTestId('kiosk-save').click()
    await expect(page.getByTestId('kiosk-all-done')).toBeVisible()

    const athlete = (await stored(page)).athletes[1]
    const result = athlete.results[0]
    expect(result.ageYears).toBe(15)
    expect(result.deriveVersion).toBeTruthy()
    const expected = referenceStampOf(result, ratingContextOf(athlete.profile))
    expect(expected).not.toBeNull()
    expect(result.reference).toEqual(expected)

    await go(page, '/trainer/testtag/d1')
    await page.getByTestId('station-toggle-grip_strength').click()
    await page.getByRole('button', { name: 'Ansehen und korrigieren' }).click()
    await page.waitForURL(`**/ergebnis/${result.id}`)
    await page.getByRole('button', { name: 'Wert korrigieren' }).click()
    await page.getByLabel(/^Griffkraft/).first().fill('33')
    await page.getByRole('button', { name: 'Korrektur speichern' }).click()
    await expect.poll(async () => (await stored(page)).athletes[1].results[0].values.gripKg).toBe(33)
    const after = await stored(page)
    expect(after.activeAthleteId).toBe('p-0')
    expect(after.athletes[1].results).toHaveLength(1)
    expect(after.athletes[1].results[0].reference).toEqual(referenceStampOf(after.athletes[1].results[0], ratingContextOf(athlete.profile)))
    zurueck()
  })

  test('Gruppentest: erfasste Werte ansehen', async ({ page }) => {
    await seed(page, ['Ida', 'Ben'], false)
    await go(page, `/trainer/gruppentest?test=grip_strength&tag=${DAY}`)
    await expect(page.getByTestId('group-values')).toHaveCount(0)
    await page.getByLabel('Ida').fill('40')
    await page.getByRole('button', { name: /Werte? speichern/ }).click()
    await page.getByTestId('group-values').click()
    await expect(page.getByRole('button', { name: 'Ansehen und korrigieren' })).toHaveCount(1)
  })

  test('Mehrfachaufnahme mit Vorschau; CSV landet bei der Zielperson', async ({ page }) => {
    await seed(page, ['Ida'], false)
    await go(page, '/profil')
    await page.getByTestId('bulk-toggle').click()
    await page.getByLabel('Ein Name je Zeile').fill('Ben\n\nIda\nCem')
    await expect(page.getByTestId('bulk-preview')).toContainText('Ben, Ida, Cem')
    await expect(page.getByTestId('bulk-preview')).toContainText('1 Name kommt mehrfach')
    expect((await stored(page)).athletes).toHaveLength(2)
    const active = (await stored(page)).activeAthleteId
    await page.getByRole('button', { name: '3 Athleten anlegen' }).dblclick()
    const after = await stored(page)
    expect(after.athletes.map((a: { name: string }) => a.name)).toEqual(['', 'Ida', 'Ben', 'Ida', 'Cem'])
    expect(after.activeAthleteId).toBe(active)

    await go(page, '/profil/import')
    const cem = after.athletes[4].id
    await page.getByTestId('import-target').selectOption(cem)
    await page.setInputFiles('input[type="file"]', { name: 'werte.csv', mimeType: 'text/csv', buffer: Buffer.from('Datum;Griffkraft\n05.01.2026;48\n', 'utf-8') })
    await page.getByRole('button', { name: 'Werte übernehmen' }).click()
    await expect(page.getByText('1 Werte übernommen.')).toBeVisible()
    expect((await stored(page)).athletes.map((a: { results: unknown[] }) => a.results.length)).toEqual([0, 0, 0, 0, 1])
  })

  test('CSV für ein Kind ohne Einwilligung bleibt gesperrt', async ({ page }) => {
    await seed(page, ['Mia'], false)
    await page.evaluate(() => {
      const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      store.athletes[1].profile.birthDate = '2018-01-01'
      store.activeAthleteId = 'p-0'
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    })
    await go(page, '/profil/import')
    await page.setInputFiles('input[type="file"]', { name: 'werte.csv', mimeType: 'text/csv', buffer: Buffer.from('Datum;Griffkraft\n05.01.2026;20\n', 'utf-8') })
    await expect(page.getByRole('button', { name: 'Werte übernehmen' })).toBeDisabled()
  })

  for (const [kind, expected] of [['run', 'endurance'], ['clock', 'endurance'], ['free', 'strength']] as const) {
    test(`vergessene Einheit «${kind}» steht als ${expected} im Tagebuch`, async ({ page }) => {
      await openGuest(page)
      const past = Date.now() - 4 * 3_600_000
      await page.evaluate((w) => localStorage.setItem('kydon.workout.active.v1', JSON.stringify(w)), { v: 1, kind, title: 'Einheit', path: '/plan/uhr', startedAt: past, lastActiveAt: past + 2_400_000, pausedMs: 0, pausedAt: null, restEnd: null, data: null })
      await go(page, '/verlauf')
      await expect(page.getByTestId('forgotten-notice')).toBeVisible()
      expect((await stored(page)).athletes[0].diary.flatMap((e: { sessions: { kind: string }[] }) => e.sessions.map((s) => s.kind))).toEqual([expected])
    })
  }

  test('breite Trainertabellen sind per Tastatur erreichbar', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 })
    await seed(page, ['Ida'])
    await go(page, '/trainer/gruppenbericht?testtag=d1')
    const region = page.getByRole('group', { name: 'Stationen' })
    // Auf dem Telefon steht der Bericht untereinander: nichts, wohin man rollen müsste.
    await expect(region).toBeVisible()
    expect(await region.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    // Ab 640 px ist es wieder eine breite Tabelle.
    await page.setViewportSize({ width: 640, height: 700 })
    await region.focus()
    await expect(region).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
  })
})
