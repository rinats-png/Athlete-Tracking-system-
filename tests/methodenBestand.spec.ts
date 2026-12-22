import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'

/**
 * Methoden, die als vorhanden zählen (docs/training/METHODENSTAND.md): ein
 * Athlet führt sie durch, und danach stehen sie im Trainingslog oder Tagebuch.
 */
const athlete = (page: Page) => page.evaluate(() => {
  const raw = Object.values(localStorage).map((v) => { try { return JSON.parse(v) } catch { return null } }).find((v) => Array.isArray(v?.athletes))
  return raw?.athletes.find((a: { id: string }) => a.id === raw.activeAthleteId)
})

const CASES: [string, string, string, 'reps' | 'durationS'][] = [
  ['Nr. 9 isometrisch halten', 'unterarm', 'EX_CORE_107_UNTERARMSTUTZ', 'durationS'],
  ['Nr. 41 Rumpf gegen Rotation', 'pallof', 'EX_CORE_109_PALLOF_PRESS', 'reps'],
  ['Nr. 43 Nordic', 'nordic', 'EX_BW_042_NORDIC_HAMSTRING_CURL', 'reps'],
  ['Nr. 75 tiefe Hocke halten', 'tiefe hock', 'EX_MOB_098_TIEFE_HOCKEN_HALTEPOSITION', 'durationS'],
]
for (const [name, query, id, field] of CASES) {
  test(`${name}: Satz eintragen und speichern`, async ({ page }) => {
    await openGuest(page)
    await page.goto('/plan/frei/neu')
    await page.getByTestId('free-search').fill(query)
    await page.getByTestId(`free-add-${id}`).click()
    // Zeit statt Wiederholungen gibt es, sobald die Dauer so eingetragen ist.
    if (field === 'durationS') await page.getByTestId('free-reps-0').fill('30 s')
    await page.getByTestId('free-build-start').click()
    await page.getByTestId('setlog-stage-close').click()
    await page.getByTestId(`setlog-0-0-${field}`).fill('12')
    await page.getByTestId('setlog-tick-0-0').click()
    await page.getByTestId('free-minutes').fill('10')
    await page.getByTestId('free-rpe-6').click()
    await page.getByTestId('free-save').click()
    await expect(page).toHaveURL(/fertig/)
    const a = await athlete(page)
    expect(JSON.stringify(a.workouts)).toContain('"' + field + '":12')
    expect(a.diary.flatMap((e: { sessions: unknown[] }) => e.sessions)).toHaveLength(1)
  })
}

test('Nr. 23 Tabata: durchgeführt und im Tagebuch', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/uhr')
  await page.getByTestId('clock-preset-tabata').click()
  await page.getByTestId('clock-start').click()
  await page.getByTestId('clock-pause').click()
  await page.getByTestId('clock-finish').click()
  await page.getByTestId('finish-rounds').fill('8')
  await page.getByTestId('finish-rpe-8').click()
  await page.getByTestId('finish-save').click()
  await expect(page).toHaveURL(/fertig/)
  const sessions = (await athlete(page)).diary.flatMap((e: { sessions: unknown[] }) => e.sessions)
  expect(sessions).toEqual([expect.objectContaining({ kind: 'endurance', rounds: 8, rpe: 8 })])
})
