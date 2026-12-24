import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import { bucketOf, coachToday, weekOf } from '../src/domain/coachToday'
import { coachCopilot } from '../src/domain/coachCopilot'
import { emptyData } from '../src/lib/store/schema'
import { COACH_NAV_ITEMS, NAV_ITEMS, navItemsFor, navKeyForPath } from '../src/features/dashboard/BottomNav'
import type { StoredAthlete, StoredResult, StoredTestDay } from '../src/lib/store/localStore'

/** Etappe 1 des Umbaus nach der Produktdoktrin: Trainer-Navigation und Heute-Seite. */

const asOf = new Date('2026-10-07T12:00:00.000Z') // Mittwoch

const athlete = (id: string, over: Partial<StoredAthlete> = {}): StoredAthlete => {
  const base = emptyData().athletes[0]
  return { ...base, id, name: id, ...over, results: over.results ?? [] }
}

test.describe('Fachlogik', () => {
  // «Heute» des Trainers lädt ohne Zusatzwörterbuch: Fehlt ein Text im Hauptwörterbuch, steht sein Schlüssel am Bildschirm.
  test('jeder Text der Trainer-Startseite steht im Hauptwörterbuch, 8 Sprachen', () => {
    const keys = [...readFileSync('src/features/coach/CoachToday.tsx', 'utf8').matchAll(/\bt\('([\w.]+)'/g)].map((m) => m[1])
    expect(keys.length).toBeGreaterThan(20)
    for (const l of ['de', 'da', 'en', 'es', 'fr', 'nb', 'nl', 'sv']) {
      const d = JSON.parse(readFileSync(`src/i18n/${l}.json`, 'utf8'))
      const has = (k: string) => k.split('.').reduce<unknown>((o, p) => (o as Record<string, unknown> | undefined)?.[p], d) !== undefined
      expect(keys.filter((k) => ![k, `${k}_one`, `${k}_other`].some(has)), l).toEqual([])
    }
  })

  test('Woche läuft von Montag bis Sonntag', () => {
    expect(weekOf(asOf)).toEqual({ from: '2026-10-05', to: '2026-10-11' })
    expect(weekOf(new Date('2026-10-11T08:00:00.000Z'))).toEqual({ from: '2026-10-05', to: '2026-10-11' })
    expect(weekOf(new Date('2026-10-05T00:30:00.000Z'))).toEqual({ from: '2026-10-05', to: '2026-10-11' })
  })

  test('drei Gruppen, keine davon ein Urteil: Überfällig, Zu prüfen, Aktuell', () => {
    expect(bucketOf({ attention: ['no_assessment'] })).toBe('overdue')
    expect(bucketOf({ attention: ['overdue', 'declining'] })).toBe('overdue')
    expect(bucketOf({ attention: ['declining'] })).toBe('review')
    expect(bucketOf({ attention: ['thin_data'] })).toBe('review')
    expect(bucketOf({ attention: [] })).toBe('current')
  })

  test('ohne Messungen sind alle überfällig, die Summe stimmt, höchstens drei werden vorn gezeigt', () => {
    const list = ['a', 'b', 'c', 'd', 'e'].map((id) => athlete(id))
    const r = coachToday(list, [], asOf)
    expect(r.status).toEqual({ current: 0, review: 0, overdue: 5, total: 5 })
    expect(r.priority).toHaveLength(3)
    expect(r.priority.every((p) => p.reason === 'no_assessment')).toBe(true)
    expect(r.matrix).toBeNull()
    expect(r.testDay).toBeNull()
  })

  test('die Zusammenfassung nennt alle Markierten, nicht nur die drei gezeigten', () => {
    const r = coachToday(['a', 'b', 'c', 'd', 'e'].map((id) => athlete(id)), [], asOf)
    expect(coachCopilot(r).summary.find((f) => f.key === 'priority')?.params.count).toBe(5)
  })

  test('archivierte Athleten zählen nicht mit', () => {
    const r = coachToday([athlete('a'), athlete('b', { archived: true } as Partial<StoredAthlete>)], [], asOf)
    expect(r.status.total).toBe(1)
  })

  test('der nächste Testtag ist der erste, der nicht in der Vergangenheit liegt', () => {
    const day = (id: string, plannedOn: string): StoredTestDay => ({ id, title: id, plannedOn, batterySlug: null, testSlugs: ['sprint_30m', 'run_5k'], athleteIds: ['a', 'b', 'c'], stationMinutes: 20 }) as StoredTestDay
    const r = coachToday([athlete('a')], [day('alt', '2026-10-01'), day('später', '2026-11-01'), day('bald', '2026-10-09')], asOf)
    expect(r.testDay).toMatchObject({ id: 'bald', athletes: 3, stations: 2, firstTestSlug: 'sprint_30m' })
  })
})

test.describe('Navigation nach Rolle', () => {
  test('Trainer haben in jedem Bau sechs Bereiche, Athleten fünf', () => {
    expect(COACH_NAV_ITEMS.map((i) => i.key)).toEqual(['coachToday', 'coachAthletes', 'coachPlan', 'coachTest', 'coachTeam', 'coachMore'])
    expect(NAV_ITEMS).toHaveLength(5)
    // «Plan» steht auch ohne Bau-Schalter (hier: kein Vite-Umfeld): eigene Pläne sind in jedem Bau offen.
    expect(navItemsFor('coach').map((i) => i.key)).toEqual(['coachToday', 'coachAthletes', 'coachPlan', 'coachTest', 'coachTeam', 'coachMore'])
    expect(navItemsFor('solo').map((i) => i.key)).toEqual(NAV_ITEMS.map((i) => i.key))
    expect(navKeyForPath('/plan/zuweisen', 'coach', COACH_NAV_ITEMS)).toBe('coachPlan')
  })
  test('die Pfade führen auf den richtigen Bereich', () => {
    expect(navKeyForPath('/', 'coach')).toBe('coachToday')
    expect(navKeyForPath('/trainer', 'coach')).toBe('coachAthletes')
    expect(navKeyForPath('/trainer/testtag/abc', 'coach')).toBe('coachTest')
    expect(navKeyForPath('/tests/sprint_30m', 'coach')).toBe('coachTest')
    expect(navKeyForPath('/trainer/heatmap', 'coach')).toBe('coachTeam')
    expect(navKeyForPath('/trainer/team', 'coach')).toBe('coachTeam')
    expect(navKeyForPath('/mehr', 'coach')).toBe('coachMore')
    expect(navKeyForPath('/datenschutz', 'coach')).toBe('coachMore')
    expect(navKeyForPath('/fuel', 'solo')).toBe('athleteMore')
  })
})

/**
 * TG-1: «Verlauf fällt über mehrere Tests» stand auch da, wenn nur ein Test
 * fiel. Aussage und Zahl müssen zusammenpassen; gezählt werden nur Tests,
 * deren Verlauf ausserhalb des Messfehlers fällt.
 */
const series = (testSlug: string, scores: number[]): StoredResult[] =>
  scores.map((score, i) => {
    const performedAt = `2026-0${i + 4}-02T09:00:00.000Z`
    return {
      id: `${testSlug}-${i}`, testSlug, performedAt, createdAt: performedAt, values: {}, metrics: {}, score, bodyWeightKg: 82, ageYears: 30, sex: 'male',
      assessmentId: null, attempts: [], attemptSelection: null, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    } as unknown as StoredResult
  })
const FALLS_SQUAT = series('back_squat_1rm', [172, 166, 161, 154, 149])
const FALLS_BENCH = series('bench_press_1rm', [120, 115, 111, 106, 101])
/** Liegt am Ende tiefer als am Anfang, aber innerhalb der eigenen Schwankung. */
const NOISY_COOPER = series('cooper_12min', [3000, 2900, 3020, 2890, 2980])

test.describe('fallender Verlauf: Aussage und Zahl (TG-1)', () => {
  const first = (results: StoredResult[]) => coachToday([athlete('a', { results })], [], asOf).priority[0]

  test('ein fallender Test wird genannt', () => {
    expect(first([...FALLS_SQUAT, ...NOISY_COOPER])).toMatchObject({ reason: 'declining', declining: ['back_squat_1rm'] })
  })

  test('zwei fallende Tests werden gezählt', () => {
    expect(first([...FALLS_SQUAT, ...FALLS_BENCH, ...NOISY_COOPER])).toMatchObject({ reason: 'declining', declining: ['back_squat_1rm', 'bench_press_1rm'] })
  })

  test('fällt kein Test ausserhalb des Messfehlers, gibt es keine solche Aussage', () => {
    const p = first(NOISY_COOPER)
    // Ohne Datenlage-Mischzahl kann die Vorrangliste hier auch leer sein.
    expect(p?.reason).not.toBe('declining')
    expect(p?.declining).toBeUndefined()
  })

  for (const [wann, results, text] of [
    ['einem', [...FALLS_SQUAT, ...NOISY_COOPER], /^Verlauf fällt: .*[Kk]niebeuge/],
    ['zwei', [...FALLS_SQUAT, ...FALLS_BENCH], /^Verlauf fällt in 2 Tests$/],
  ] as const) {
    test(`Bildschirm: bei ${wann} fallenden Test(s) stimmt der Satz`, async ({ page }) => {
      await openDemo(page)
      await page.evaluate((rs) => {
        const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
        store.athletes = [{ ...store.athletes[0], results: rs, assessments: [] }]
        store.role = 'coach'
        localStorage.setItem('kydon.data.v1', JSON.stringify(store))
      }, results)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('today-priority').getByText(text)).toBeVisible()
    })
  }
})

async function asCoach(page: import('@playwright/test').Page) {
  await openDemo(page)
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const base = store.athletes[0]
    for (const [i, name] of ['Liam', 'Noah', 'Ethan', 'Mason'].entries()) {
      const twin = JSON.parse(JSON.stringify(base))
      twin.id = `a-${i}`
      twin.name = name
      if (i >= 2) twin.results = []
      store.athletes.push(twin)
    }
    store.role = 'coach'
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('coach-today')).toBeVisible()
}

test('Bildschirm: Trainer sieht Heute mit Teamstatus, Priorität und sechs Bereichen (mit Trainingsbereich)', async ({ page }) => {
  await asCoach(page)
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  // Leiste (17B): fünf Bereiche mit Namen, alles Weitere über Profil → Mehr.
  // Die Schnellaktionen stehen auf jeder Breite in der Kopfzeile.
  if ((page.viewportSize()?.width ?? 0) < 1024) {
    await expect(nav.getByRole('button')).toHaveCount(5)
    for (const label of ['Heute', 'Athleten', 'Test', 'Team', 'Profil']) await expect(nav.getByRole('button', { name: label })).toBeVisible()
  } else {
    await expect(nav.getByRole('button', { name: 'Heute' })).toBeVisible()
  }
  await expect(page.getByRole('banner').getByRole('button', { name: 'Schnellaktionen öffnen' })).toBeVisible()
  // Messstand: drei Zähler in EINER Karte, je «Zahl Wort».
  const nums = (await page.getByTestId('today-status').locator('li').allInnerTexts()).map((s) => parseInt(s, 10))
  expect(nums.reduce((a, b) => a + b, 0)).toBe(5)
  await expect(page.getByTestId('today-priority')).toBeVisible()
  await expect(page.getByTestId('today-actions')).toBeVisible()
  // keine Rohschlüssel, kein Bereitschaftsurteil
  const text = await page.getByTestId('coach-today').innerText()
  expect(text).not.toMatch(/coachToday\.|nav\.short/)
  expect(text).not.toMatch(/\b(bereit|ready|Risiko|risk)\b/i)
})

test('Bildschirm: Team, Profil → Mehr, Testtag und Athleten sind über die Leiste erreichbar, der Testtag auch über die Schnellaktionen', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) >= 1024, 'die schwebende Leiste gibt es erst unter lg; darüber übernimmt die Kopfzeile')
  await asCoach(page)
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
  await nav.getByRole('button', { name: 'Team' }).click()
  await expect(page.getByTestId('team-hub')).toBeVisible()
  await nav.getByRole('button', { name: 'Test', exact: true }).click()
  await expect(page).toHaveURL(/\/trainer\/testtag$/)
  await nav.getByRole('button', { name: 'Team' }).click()
  await page.getByRole('button', { name: 'Schnellaktionen öffnen' }).click()
  await page.getByTestId('orb-testday').click()
  await expect(page).toHaveURL(/\/trainer\/testtag$/)
  await nav.getByRole('button', { name: 'Profil' }).click()
  await page.getByTestId('profile-more').getByRole('link').click()
  await expect(page.getByTestId('more-screen')).toBeVisible()
  await expect(page.getByTestId('more-measure')).toBeVisible()
  await nav.getByRole('button', { name: 'Athleten' }).click()
  await expect(page).toHaveURL(/\/trainer$/)
  await nav.getByRole('button', { name: 'Heute' }).click()
  await expect(page.getByTestId('coach-today')).toBeVisible()
})

test('Bildschirm: kein seitliches Überlaufen, hell und dunkel', async ({ page }) => {
  await asCoach(page)
  for (const theme of ['light', 'dark']) {
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
    for (const path of ['/', '/trainer/team', '/mehr']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
      await page.getByRole('heading', { level: 1 }).first().waitFor()
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(over, `${theme} ${path}`).toBeLessThanOrEqual(0)
    }
  }
})

test('Athleten sehen die vier Bereiche der Vorlage in der Leiste', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) >= 1024, 'die schwebende Leiste gibt es erst unter lg; darüber übernimmt die Kopfzeile')
  await openDemo(page)
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' }).filter({ visible: true }).getByRole('button')).toHaveCount(4)
})

/**
 * R7: Ersatz für den übersprungenen Leistenweg ab 1024 px. Dort führt die
 * Kopfzeile: Trainer (Athleten) → Testtag (Schnellaktion im Kopf) → Mehr →
 * Profil — jeder Schritt über ein sichtbares Bedienelement, nicht über die
 * Adresszeile.
 */
test('Bildschirm ab 1024 px: Trainer → Testtag → Mehr → Profil über die Kopfzeile', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1024, 'unter lg führt die schwebende Leiste (Prüffall oben)')
  await asCoach(page)
  const header = page.getByRole('banner')
  const nav = header.getByRole('navigation', { name: 'Hauptnavigation' })
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' }).filter({ visible: true })).toHaveCount(1)
  await nav.getByRole('button', { name: 'Athleten' }).click()
  await expect(page).toHaveURL(/\/trainer$/)
  await header.getByRole('button', { name: 'Schnellaktionen öffnen' }).click()
  await page.getByTestId('orb-testday').filter({ visible: true }).click()
  await expect(page).toHaveURL(/\/trainer\/testtag$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await nav.getByRole('button', { name: 'Mehr' }).click()
  await expect(page.getByTestId('more-screen')).toBeVisible()
  await page.locator('main a[href="/profil"]').first().click()
  await expect(page).toHaveURL(/\/profil$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})
