import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import { calendarEvents, type CalendarEventSources } from '../src/domain/calendarEvents'

/** Anlässe im Plankalender: Wettkampf, Testtage, Diagnostiktermine, fällige Nachmessungen. */

const TODAY = '2026-10-27'
const base: CalendarEventSources = {
  competition: null,
  testDays: [],
  assessments: [],
  results: [],
  settings: { remindersEnabled: true, reminderIntervalDays: {} },
}
const result = (testSlug: string, day: string) => ({ id: `r-${testSlug}`, testSlug, performedAt: `${day}T10:00:00.000Z`, score: 10 }) as never

test.describe('Anlässe: Fachlogik', () => {
  test('Wettkampf aus dem Profil, aber nicht doppelt zum Wettkampf des Blocks', () => {
    const src = { ...base, competition: { name: 'Landesmeisterschaft', on: '2027-01-05' } }
    expect(calendarEvents(src, '2027-01-01', '2027-01-31', TODAY).get('2027-01-05')?.[0]).toMatchObject({ kind: 'competition', label: 'Landesmeisterschaft' })
    expect(calendarEvents(src, '2027-01-01', '2027-01-31', TODAY, '2027-01-05').size).toBe(0)
  })

  test('Testtage und offene Diagnostiktermine; abgeschlossene nur über den gesetzten nächsten Termin', () => {
    const src: CalendarEventSources = {
      ...base,
      testDays: [{ id: 'td1', title: 'Saisonstart', plannedOn: '2026-11-03' }],
      assessments: [
        { id: 'a1', title: null, performedOn: '2026-11-10', status: 'planned', nextAssessmentOn: null, completedAt: null },
        { id: 'a2', title: 'Alt', performedOn: '2026-09-01', status: 'completed', nextAssessmentOn: '2026-12-01', completedAt: '2026-09-01T10:00:00Z' },
      ],
    }
    const ev = calendarEvents(src, '2026-10-27', '2026-12-31', TODAY)
    expect(ev.get('2026-11-03')?.[0]).toMatchObject({ kind: 'test_day', ref: 'td1', label: 'Saisonstart' })
    expect(ev.get('2026-11-10')?.[0]).toMatchObject({ kind: 'assessment', ref: 'a1' })
    expect(ev.get('2026-12-01')?.[0]).toMatchObject({ kind: 'assessment', ref: 'a2' })
    expect(ev.get('2026-09-01')).toBeUndefined()
  })

  test('Nachmessungen: nur mit Erinnerungen; überfällige gesammelt auf heute', () => {
    const results = [result('flying_sprint_20m', '2026-07-01'), result('grip_strength', '2026-07-02'), result('drop_jump_rsi', '2026-10-20')]
    const on = calendarEvents({ ...base, results }, '2026-10-27', '2026-10-27', TODAY).get(TODAY)
    expect(on?.[0]).toMatchObject({ kind: 'retest', overdue: true })
    expect(on?.[0].count).toBeGreaterThanOrEqual(2)
    expect(calendarEvents({ ...base, results, settings: { remindersEnabled: false, reminderIntervalDays: {} } }, '2026-10-27', '2026-10-27', TODAY).size).toBe(0)
  })

  test('nichts außerhalb des gefragten Zeitraums', () => {
    const src = { ...base, testDays: [{ id: 'td1', title: '', plannedOn: '2026-11-03' }] }
    expect(calendarEvents(src, '2026-11-04', '2026-11-10', TODAY).size).toBe(0)
  })
})

test.describe('Anlässe: Bildschirm', () => {
  test.skip(!['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? ''), 'Trainingsbereich in diesem Bau aus')

  test('Testtag erscheint in Woche und Monat und führt zum Testtag', async ({ page }) => {
    const { createOwnBlock, addOwnSession } = await import('../src/domain/trainingBlock')
    const now = new Date().toISOString()
    const today = now.slice(0, 10)
    let b = createOwnBlock({ id: 'b', name: 'Plan', family: null, disciplineId: null, phase: 'BUILD', weeks: 4, startDay: today, now })
    const r = addOwnSession(b, { id: 's', day: 1, intent: 'MAX_STRENGTH', title: 'A', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, now)
    if (r.ok) b = r.block
    b = { ...b, startDay: today }
    await openDemo(page)
    await page.evaluate(([block, day]) => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes[0].trainingBlocks = [block]
      d.athletes[0].profile.competition = { name: 'Meisterschaft', on: day }
      d.testDays = [{ id: 'td-1', title: 'Saisonstart', plannedOn: day, batterySlug: null, testSlugs: [], athleteIds: [], stationMinutes: 20, startTime: null, breakMinutes: 0, createdAt: day + 'T08:00:00.000Z', updatedAt: day + 'T08:00:00.000Z' }]
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, [b, today] as [unknown, string])
    await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId(`cal-events-${today}`)).toBeVisible()
    await expect(page.getByTestId('cal-ev-competition')).toContainText('Meisterschaft')
    await expect(page.getByTestId('cal-ev-test_day')).toContainText('Saisonstart')
    await page.getByTestId('cal-view-month').click()
    await expect(page.getByTestId(`cal-mev-${today}`)).toBeVisible()
  })

  test('Wettkampf und Testtag erscheinen auch ohne laufenden Trainingsblock', async ({ page }) => {
    await openDemo(page)
    const today = await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      const stamp = new Date().toISOString()
      const today = stamp.slice(0, 10)
      d.athletes[0].trainingBlocks = []
      d.athletes[0].profile.competition = { name: 'Meisterschaft', on: today }
      d.testDays = [{ id: 'td-1', title: 'Saisonstart', plannedOn: today, batterySlug: null, testSlugs: [], athleteIds: [], stationMinutes: 20, startTime: null, breakMinutes: 0, createdAt: stamp, updatedAt: stamp }]
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
      return today
    })
    await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('cal-no-block')).toBeVisible()
    await expect(page.getByTestId('cal-ev-competition')).toContainText('Meisterschaft')
    await expect(page.getByTestId('cal-ev-test_day')).toContainText('Saisonstart')
    await expect(page.getByTestId('cal-view-phase')).toHaveCount(0)
    await page.getByTestId('cal-view-month').click()
    await expect(page.getByTestId(`cal-mev-${today}`)).toBeVisible()
  })
})

test.describe('Blockansicht: Termine mit Datum', () => {
  test.skip(!['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? ''), 'Trainingsbereich in diesem Bau aus')

  test('verschobene Einheit zeigt ihr Datum und «verschoben vom»; Reihenfolge-Plan zeigt «Einheit A»', async ({ page }) => {
    const { createOwnBlock, addOwnSession, moveOccurrence, occurrences, setRotation } = await import('../src/domain/trainingBlock')
    const now = new Date().toISOString()
    const today = now.slice(0, 10)
    let b = createOwnBlock({ id: 'b', name: 'Plan', family: null, disciplineId: null, phase: 'BUILD', weeks: 4, startDay: today, now })
    for (const [id, day, title] of [['s1', 1, 'Push'], ['s2', 2, 'Pull']] as const) {
      const r = addOwnSession(b, { id, day, intent: 'MAX_STRENGTH', title, note: '', minutes: 60, weekFrom: 1, weekTo: 1, highIntensity: false }, now)
      if (r.ok) b = r.block
    }
    b = { ...b, startDay: today }
    const o = occurrences(b, today).find((x) => x.session.id === 's2')!
    const target = new Date(Date.parse(`${o.planned}T00:00:00Z`) + 3 * 86_400_000).toISOString().slice(0, 10)
    const moved = moveOccurrence(b, 's2', o.planned, target, today, now)
    if (!moved.ok) throw new Error(moved.error)
    await openDemo(page)
    await page.evaluate((block) => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes[0].trainingBlocks = [block]
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, moved.block)
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('block-date-s2')).toContainText('verschoben vom')
    await expect(page.getByTestId('block-moved-s2')).toBeVisible()
    await expect(page.getByTestId('block-moved-s1')).toHaveCount(0)

    await page.evaluate((block) => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes[0].trainingBlocks = [block]
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, setRotation(b, true, now))
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('block-session-s1')).toContainText('Einheit A')
  })
})
