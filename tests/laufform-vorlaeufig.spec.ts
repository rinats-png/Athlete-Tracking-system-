import { expect, test, type Page } from '@playwright/test'
import { computeRunMetrics } from '../src/domain/runMetrics'
import { findFinding } from '../src/domain/runFinding'
import type { StoredActivity } from '../src/lib/store/localStore'
import { openGuest } from './helpers'

/** Laufform: Der Startwert wirkt nach. Von Tag 28 bis 84 steht «vorläufig» dabei. Fiktive Läufe, einer je Tag. */
const tag = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
const laeufe = (tage: number, letzte7S = 3600) =>
  Array.from({ length: tage }, (_, i) => ({
    id: `l${i}`, source: 'strava', day: tag(i), startedAt: `${tag(i)}T08:00:00Z`, hour: 8, sport: 'run', name: 'Lauf', distanceM: 10_000,
    movingS: i < 7 ? letzte7S : 3600, elapsedS: i < 7 ? letzte7S : 3600, avgHr: 140, maxHr: 180, elevM: 0, gear: null, calories: null, cadence: null,
  })) as unknown as StoredActivity[]

async function mit(page: Page, list: StoredActivity[], sprache = 'de') {
  await openGuest(page)
  await page.evaluate(([a, l]) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    s.athletes[0].activities = a
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    localStorage.setItem('kydon.locale', l as string)
  }, [list, sprache] as const)
  await page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
}

test('Grenzen: 27 Tage keine Form, 28 und 84 vorläufig, 85 nicht mehr', () => {
  const form = (n: number) => computeRunMetrics(laeufe(n), { now: tag(0) })!.form
  expect(form(27)).toBeNull()
  expect(form(28)!.earlyDay).toBe(28)
  expect(form(84)!.earlyDay).toBe(84)
  expect(form(85)!.earlyDay).toBeNull()
  // Anteil des Startwerts an der Fitness, von Hand: (41/42)^n.
  expect((41 / 42) ** 28).toBeCloseTo(0.51, 2)
  expect((41 / 42) ** 84).toBeCloseTo(0.13, 2)
})

test('Anzeige am Tag 84 mit Hinweis, am Tag 85 ohne', async ({ page }) => {
  await mit(page, laeufe(84))
  await expect(page.getByTestId('runs-form')).toContainText('· vorläufig')
  await expect(page.getByTestId('runs-form').getByTestId('form-early')).toContainText('Tag 84; ab Tag 85')
  await mit(page, laeufe(85))
  await expect(page.getByTestId('runs-form')).toBeVisible()
  await expect(page.getByTestId('form-early')).toHaveCount(0)
})

// Je Sprache eine frische Seite: beim Wechsel auf derselben schrieb i18next die vorige Sprache zurück.
for (const l of ['de', 'fr', 'sv'])
  test(`auch der Belastungsbefund, der auf der Form beruht, nennt es; kein Überlauf bei 320 px (${l})`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 })
    await mit(page, laeufe(40, 14_400), l)
    await expect(page.locator('[data-testid="runs-finding"][data-kind="overload"]').getByTestId('form-early')).toBeVisible()
    await expect(page.getByTestId('runs-form').getByTestId('form-early')).toContainText('40')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
    if (l === 'de' && process.env.BILD) await page.getByTestId('runs-form').screenshot({ path: process.env.BILD })
  })

/** 40 Tage; die jüngste abgeschlossene Woche und danach mit doppelter Strecke, Belastung ohne Überlast. */
const sprung = (tage: number) => {
  const wt = (new Date(`${tag(0)}T12:00:00Z`).getUTCDay() + 6) % 7
  return laeufe(tage).map((l, i) => ({ ...l, distanceM: i < wt + 7 ? 9_000 : 5_000, movingS: i < wt + 7 ? 3000 : 2400, elapsedS: 3600 })) as StoredActivity[]
}

test('Regel: jede Belegzahl aus dem Formmodell bringt den Vorbehalt mit, andere nicht', () => {
  const befund = (l: StoredActivity[]) => findFinding(computeRunMetrics(l, { now: tag(0) })!)
  expect(befund(laeufe(40, 14_400))).toMatchObject({ kind: 'overload', earlyDay: 40 })
  const v = befund(sprung(40))
  expect(v).toMatchObject({ kind: 'volume_jump', earlyDay: 40 })
  expect(v.numbers.map((n) => n.key)).toContain('ramp')
  expect(befund(sprung(85))).toMatchObject({ kind: 'volume_jump', earlyDay: null })
  expect(befund(laeufe(40))).toMatchObject({ kind: 'steady', earlyDay: null })
})

test('Umfangssprung am Tag 40: der Anstieg steht als vorläufig da, die gemessenen Zahlen nicht', async ({ page }) => {
  await mit(page, sprung(40))
  const b = page.locator('[data-testid="runs-finding"][data-kind="volume_jump"]')
  await expect(b.getByTestId('form-early')).toContainText('Tag 40')
  await expect(b.getByText('· vorläufig')).toHaveCount(1)
  // Der Umfang ist gemessen: die Aussage selbst trägt keinen Vorbehalt.
  await expect(b.locator('h2')).not.toContainText('vorläufig')
  await mit(page, sprung(85))
  await expect(b).toBeVisible()
  await expect(b).not.toContainText(/vorläufig/i)
})

test('Belastungsbefund: «vorläufig» steht in der Aussage und vor den Zahlen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  await mit(page, laeufe(40, 14_400))
  const b = page.locator('[data-testid="runs-finding"][data-kind="overload"]')
  await expect(b.locator('h2')).toContainText('stark belastet · vorläufig')
  const y = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!.y
  expect(await y(b.getByTestId('form-early'))).toBeLessThan(await y(b.locator('.readout').first()))
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  if (process.env.BILD2) await b.screenshot({ path: process.env.BILD2 })
})

/** Verlauf aus `sprung`, danach belegte Ruhetage bis gestern: die letzte Einheit liegt `ruhe` Tage vor gestern. */
const mitRuhe = (tage: number, ruhe: number) => ({
  list: laeufe(tage).map((l, i) => {
    const day = tag(i + ruhe + 1)
    const woche = (new Date(`${tag(0)}T12:00:00Z`).getUTCDay() + 6) % 7
    const jung = i + ruhe + 1 <= woche + 7
    return { ...l, day, startedAt: `${day}T08:00:00Z`, distanceM: jung ? 12_000 : 5_000, movingS: jung ? 3600 : 2400, elapsedS: 3600 }
  }) as StoredActivity[],
  ruhetage: Array.from({ length: ruhe }, (_, i) => tag(i + 1)),
})

test('Regel: Belegte Ruhe nach dem letzten Lauf: der Anstieg hat seinen eigenen Tag', () => {
  for (const [tage, ruhe] of [[26, 2], [27, 1], [27, 2], [82, 2]] as const) {
    const { list, ruhetage } = mitRuhe(tage, ruhe)
    const m = computeRunMetrics(list, { now: tag(0), restDays: new Set(ruhetage) })!
    expect(m.form == null, `${tage}+${ruhe}`).toBe(tage < 28)
    const f = findFinding(m)
    expect(f, `${tage}+${ruhe}`).toMatchObject({ kind: 'volume_jump', earlyDay: tage + ruhe })
    expect(f.numbers.map((n) => n.key)).toContain('ramp')
  }
  // Tag 84 der Form, Tag 86 der Zunahme: im Befund steht nur die Zunahme, also kein Vorbehalt mehr.
  const { list, ruhetage } = mitRuhe(84, 2)
  const m = computeRunMetrics(list, { now: tag(0), restDays: new Set(ruhetage) })!
  expect(m.form!.earlyDay).toBe(84)
  expect(findFinding(m)).toMatchObject({ kind: 'volume_jump', earlyDay: null })
})

test('27 Tage Verlauf und ein belegter Ruhetag: keine Form, aber der Anstieg steht als vorläufig da', async ({ page }) => {
  const { list, ruhetage } = mitRuhe(27, 1)
  await openGuest(page)
  await page.evaluate(([a, r]) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    s.athletes[0].activities = a
    // Ein Eintrag ohne Einheit gilt erst als Ruhe, wenn davor eine Einheit im Tagebuch steht: der erste Lauf, ohne Belastungsangabe.
    const eintrag = (day: string, sessions: unknown[]) => ({ id: `d${day}`, day, sessions, createdAt: `${day}T20:00:00.000Z`, updatedAt: `${day}T20:00:00.000Z` })
    const erster = (a as { day: string }[]).map((x) => x.day).sort()[0]
    s.athletes[0].diary = [eintrag(erster, [{ id: 's1', kind: 'endurance', durationMin: 40, rpe: null, rpeNotRecorded: true }]), ...(r as string[]).map((d) => eintrag(d, []))]
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  }, [list, ruhetage] as const)
  await page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
  const b = page.locator('[data-testid="runs-finding"][data-kind="volume_jump"]')
  await expect(b.getByText(/Anstieg/)).toBeVisible()
  await expect(page.getByTestId('form-missing')).toBeVisible()
  await expect(b.getByTestId('form-early')).toContainText('Tag 28')
  await expect(b.getByText('· vorläufig')).toHaveCount(1)
})
