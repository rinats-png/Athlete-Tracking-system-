import { expect, test } from '@playwright/test'
import { buildDemoData } from '../src/data/demoSeed'
import { openDemo } from './helpers'

/** Die Beispieldaten wandern mit dem Kalender: Abstände und Werte bleiben. */

const DAY = 86_400_000
const days = (a: string, b: string) => Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / DAY)
const RealDate = Date
const at = <T>(iso: string, run: () => T): T => {
  const fixed = RealDate.parse(iso)
  globalThis.Date = class extends RealDate {
    constructor(...args: unknown[]) {
      super(...((args.length ? args : [fixed]) as [number]))
    }
    static now() {
      return fixed
    }
  } as DateConstructor
  try {
    return run()
  } finally {
    globalThis.Date = RealDate
  }
}

const shape = (now: string) =>
  at(now, () => {
    const a = buildDemoData().athletes[0]
    const sessions = a.assessments.map((x) => x.performedOn!).sort()
    const last = sessions.at(-1)!
    return {
      lastAge: days(last, now),
      gaps: sessions.map((s) => days(s, last)),
      focus: a.focuses.map((f) => [days(last, f.reviewAt!), days(f.createdAt, last)]),
      onboarding: days(a.profile.onboardingCompletedAt!, last),
      biometrics: a.biometrics.map((b) => days(b.measuredOn, last)),
      values: a.results.map((r) => [r.testSlug, days(r.performedAt, last), r.values]),
    }
  })

test('heute, in 200 Tagen und über die Zeitumstellung: derselbe Satz, nur verschoben', () => {
  const zone = process.env.TZ
  process.env.TZ = 'Europe/Zurich'
  const today = shape(new RealDate().toISOString())
  expect(today.lastAge).toBe(14)
  expect(today.gaps).toEqual([298, 147, 0])
  for (const now of [new RealDate(RealDate.now() + 200 * DAY).toISOString(), '2027-03-28T01:30:00.000Z', '2027-04-11T12:00:00.000Z', '2027-10-31T01:30:00.000Z', '2027-11-14T12:00:00.000Z'])
    expect(shape(now), now).toEqual(today)
  process.env.TZ = zone
})

test('in 200 Tagen geladen: die letzte Messung ist zwei Wochen alt', async ({ page }) => {
  const now = new Date(Date.now() + 200 * DAY)
  await page.clock.setFixedTime(now)
  await openDemo(page)
  const newest = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results.map((r: { performedAt: string }) => r.performedAt).sort().at(-1) as string)
  expect(days(newest, now.toISOString())).toBeGreaterThanOrEqual(14)
  expect(days(newest, now.toISOString())).toBeLessThanOrEqual(17)
})
