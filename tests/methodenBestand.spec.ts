import { expect, test, type Page } from '@playwright/test'
import { openGuest, PLAN_ON, PLAN_OFF_REASON, querBlickDannHochkant } from './helpers'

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
  await expect(page.getByTestId('clock-run')).toBeVisible()
  await querBlickDannHochkant(page, ['clock-pause'])
  await page.getByTestId('clock-pause').click()
  await page.getByTestId('clock-finish').click()
  await page.getByTestId('finish-rounds').fill('8')
  await page.getByTestId('finish-rpe-8').click()
  await page.getByTestId('finish-save').click()
  await expect(page).toHaveURL(/fertig/)
  const sessions = (await athlete(page)).diary.flatMap((e: { sessions: unknown[] }) => e.sessions)
  expect(sessions).toEqual([expect.objectContaining({ kind: 'endurance', rounds: 8, rpe: 8 })])
})

/** Ein fester Montag; die Uhr im Browser wird darauf gestellt. */
const MONDAY = '2027-01-11'
const on = (weekday: number) => `2027-01-${10 + weekday}`

/** Eigenen Plan über die Oberfläche anlegen; je Einheit: Titel, Schwerpunkt, Wochentag. */
async function ownPlan(page: Page, sessions: [string, string, number][]) {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  await openGuest(page)
  await page.clock.setSystemTime(new Date(`${MONDAY}T09:00:00`))
  await page.goto('/plan/eigen')
  await page.getByTestId('own-name').fill('Woche')
  await page.getByTestId('own-weeks').fill('4')
  await page.getByTestId('own-start').fill(MONDAY)
  await page.getByTestId('own-create-button').click()
  for (const [title, intent, day] of sessions) {
    await page.getByTestId('own-title').fill(title)
    await page.getByTestId('own-intent').selectOption(intent)
    await page.getByTestId('own-day').selectOption(String(day))
    await page.getByTestId('own-minutes').fill('45')
    await page.getByTestId('own-add-button').click()
    await expect(page.getByTestId('own-list')).toContainText(title)
  }
}
async function complete(page: Page, title: string, weekday: number, rpe: number) {
  await page.clock.setSystemTime(new Date(`${on(weekday)}T09:00:00`))
  await page.goto('/plan/heute')
  await expect(page.getByTestId('session-player')).toContainText(title)
  await page.getByTestId('player-minutes').fill('45')
  await page.getByTestId(`player-rpe-${rpe}`).click()
  await page.getByTestId('player-done').click()
  await expect(page).toHaveURL(/fertig/)
}
type Day = { day: string; sessions: { kind: string; durationMin: number; rpe: number }[] }
const diaryOf = async (page: Page) => ((await athlete(page)).diary as Day[]).flatMap((e) => e.sessions.map((s) => [e.day, s.kind, s.durationMin, s.rpe])).sort()

test('Nr. 31 Laufen mit Kraft als Ergänzung: beides im selben Plan erledigt, Last gemeinsam im Tagebuch', async ({ page }) => {
  await ownPlan(page, [['Dauerlauf', 'AEROBIC_BASE', 1], ['Kraft für Läufer', 'MAX_STRENGTH', 3]])
  await complete(page, 'Dauerlauf', 1, 4)
  await complete(page, 'Kraft für Läufer', 3, 7)
  expect(await diaryOf(page)).toEqual([[on(1), 'endurance', 45, 4], [on(3), 'strength', 45, 7]])
  expect((await athlete(page)).trainingBlocks[0].completions).toHaveLength(2)
})

test('Nr. 34 Kraft und Ausdauer kombinieren: getrennte Tage, ein belegter Tag nimmt keine zweite Einheit', async ({ page }) => {
  await ownPlan(page, [['Kniebeuge schwer', 'MAX_STRENGTH', 2], ['Intervalle', 'VO2MAX', 4]])
  await page.getByTestId('own-title').fill('Noch eine')
  await page.getByTestId('own-day').selectOption('4')
  await page.getByTestId('own-add-button').click()
  await expect(page.getByTestId('own-message')).toContainText('schon eine Einheit')
  await page.goto('/plan/kalender')
  await expect(page.getByTestId('cal-day-2')).toContainText('Kniebeuge schwer')
  await expect(page.getByTestId('cal-day-4')).toContainText('Intervalle')
  await complete(page, 'Kniebeuge schwer', 2, 8)
  await complete(page, 'Intervalle', 4, 9)
  expect(await diaryOf(page)).toEqual([[on(2), 'strength', 45, 8], [on(4), 'endurance', 45, 9]])
})

test('Nr. 35 Taper vor Wettkampf: Vorlage auf den Termin gelegt und eine Einheit daraus erledigt', async ({ page }) => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  await openGuest(page)
  await page.clock.setSystemTime(new Date(`${MONDAY}T09:00:00`))
  await page.goto('/plan/vorlagen/grappling_taper/anpassen')
  await page.getByTestId('fit-event').fill('2027-01-25')
  await expect(page.getByTestId('fit-tooshort')).toHaveCount(0)
  await page.getByTestId('fit-adopt').click()
  await expect(page).toHaveURL(/plan\/block/)
  const block = (await athlete(page)).trainingBlocks[0]
  expect(block).toMatchObject({ phase: 'TAPER', weeks: 2, startDay: MONDAY, eventDay: '2027-01-25' })
  const first = [...block.sessions].filter((s: { weekFrom: number }) => s.weekFrom === 1).sort((a: { day: number }, b: { day: number }) => a.day - b.day)[0]
  await complete(page, '', first.day, 5)
  const after = (await athlete(page)).trainingBlocks[0]
  expect(after.completions).toEqual([expect.objectContaining({ sessionId: first.id, day: on(first.day), rpe: 5 })])
})

test('Nr. 36 Belastung über Dauer und Empfinden: zwei Einheiten eintragen, die Tageslast ist die Summe', async ({ page }) => {
  await openGuest(page)
  await page.goto('/tagebuch')
  for (const rpe of [7, 4]) {
    await page.getByRole('button', { name: 'Einheit hinzufügen' }).click()
    await page.getByRole('radio', { name: `Anstrengung (RPE 1–10): ${rpe}` }).click()
    await page.getByRole('button', { name: 'Einheit eintragen' }).click()
  }
  await expect(page.getByText('Tageslast 660 AU')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Tageslast 660 AU')).toBeVisible()
})

test('Nr. 46 Kraft, Technik und Kondition trennen: drei Einheiten an drei Tagen, einzeln erledigt', async ({ page }) => {
  const week: [string, string, number][] = [['Kraft', 'MAX_STRENGTH', 1], ['Technik', 'COMBAT_ROUNDS', 3], ['Kondition', 'VO2MAX', 5]]
  await ownPlan(page, week)
  for (const [title, , day] of week) await complete(page, title, day, 5)
  const block = (await athlete(page)).trainingBlocks[0]
  expect(block.completions.map((c: { sessionId: string }) => block.sessions.find((s: { id: string }) => s.id === c.sessionId).title)).toEqual(['Kraft', 'Technik', 'Kondition'])
  expect((await diaryOf(page)).map(([day]) => day)).toEqual([on(1), on(3), on(5)])
})
