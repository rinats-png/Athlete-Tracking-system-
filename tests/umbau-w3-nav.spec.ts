import { expect, test, type Page } from '@playwright/test'
import { openDemo, openGuest, readDict } from './helpers'
import { dockItemsFor, dockKeyForPath, headerProfileFor, navKeyForPath, NAV_ITEMS } from '../src/features/dashboard/BottomNav'
import { diagnosticFocus } from '../src/domain/nextTest'
import { dueTests } from '../src/domain/reminders'
import { searchAll, searchSports, sportDocs, testDocs } from '../src/domain/search'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { DISCIPLINES } from '../src/data/sportProfiles'
import type { StoredAssessment, StoredResult } from '../src/lib/store/localStore'

/** Umbau W3-N: Navigation, Übersicht (Diagnostik zuerst), Suche. Akzeptanz 1–5. */

const LANGS = ['de', 'en', 'es', 'fr', 'nl', 'da', 'nb', 'sv'] as const
const WIDTHS = [320, 360, 375, 390, 412, 430, 768, 1280]
const TABS = ['athleteToday', 'athleteTest', 'athletePerformance', 'athletePlan']
const plain = (s: string) => s.replace(/­/g, '')

const DAY = 86_400_000
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString()

const result = (id: string, slug: string, performedAt: string): StoredResult =>
  ({
    id,
    testSlug: slug,
    performedAt,
    values: {},
    metrics: {},
    score: 50,
    bodyWeightKg: 80,
    ageYears: 28,
    sex: 'male',
    assessmentId: null,
    attempts: [],
    attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
    photo: null,
    createdAt: performedAt,
  }) as StoredResult

const openAssessment = (status: StoredAssessment['status']): StoredAssessment => ({
  id: 'a1',
  title: 'Eingangstest',
  batterySlug: null,
  performedOn: ago(1).slice(0, 10),
  status,
  plannedTestSlugs: ['grip_strength', 'plank_hold'],
  readiness: null,
  nextAssessmentOn: null,
  createdAt: ago(1),
  completedAt: null,
})

// ---------------------------------------------------------------------------
// (2) Deep Links: alt → neu
// ---------------------------------------------------------------------------

/** [Adresse, Reiter vor dem Umbau, Reiter jetzt] — Kopfzeile bzw. volle Liste. */
const HEADER_LINKS: [string, string, string][] = [
  ...['/', '/uebersicht', '/checkin', '/woche', '/suche'].map((p) => [p, 'athleteToday', 'athleteToday'] as [string, string, string]),
  ...['/diagnostik', '/diagnostik/neu', '/tests', '/tests/cooper_12min', '/tests/cooper_12min/details', '/sport/judo', '/batterie/x', '/ergebnis/1', '/beobachtung', '/hrv-messung'].map((p) => [p, 'athleteTest', 'athleteTest'] as [string, string, string]),
  ...['/performance', '/verlauf', '/verlauf/werte', '/analyse', '/analyse/laeufe', '/bericht', '/bericht/1', '/community', '/hinweise', '/einseiter'].map((p) => [p, 'athletePerformance', 'athletePerformance'] as [string, string, string]),
  ...['/plan', '/plan/heute', '/plan/frei/neu', '/training', '/training/laufanalyse'].map((p) => [p, 'athletePlan', 'athletePlan'] as [string, string, string]),
  // Ernährung liegt jetzt unter Mehr — die einzige Änderung.
  ['/fuel', 'fuel', 'athleteMore'],
  ['/ernaehrung', 'fuel', 'athleteMore'],
  ...['/mehr', '/profil', '/profil/import', '/tagebuch', '/cockpit', '/belastung', '/gesundheit', '/peakweek', '/sportmodul', '/sportanalyse', '/freigaben', '/team/beitreten', '/preise', '/impressum', '/datenschutz', '/nutzungsbedingungen', '/auftragsverarbeitung'].map((p) => [p, 'athleteMore', 'athleteMore'] as [string, string, string]),
]

test.describe('Navigation: Fachlogik', () => {
  test('Bereiche: Übersicht, Messen, Leistungsprofil, Entwickeln, Mehr — Adressen unverändert', () => {
    expect(NAV_ITEMS.map((i) => [i.key, i.path])).toEqual([
      ['athleteToday', '/'],
      ['athleteTest', '/diagnostik'],
      ['athletePerformance', '/performance'],
      ['athletePlan', '/plan'],
      ['athleteMore', '/mehr'],
    ])
    const names = readDict('de').nav
    expect(TABS.slice(0, 3).map((k) => names[k])).toEqual(['Übersicht', 'Messen', 'Leistungsprofil'])
    expect(names.athletePlan).toBe('Entwickeln')
  })

  test('Deep Links alt → neu: derselbe Reiter, nur Fuel/Ernährung liegen unter Mehr', () => {
    for (const [path, before, after] of HEADER_LINKS) {
      expect(navKeyForPath(path, 'solo', NAV_ITEMS), path).toBe(after)
      if (before !== 'fuel') expect(after, path).toBe(before)
    }
  })

  test('Dock auch ohne Plan-Schalter: «Entwickeln» an vierter Stelle, Profil in der Kopfzeile', () => {
    // Ohne Vite-Umfeld ist der Bau-Schalter aus.
    const dock = dockItemsFor('solo')
    expect(dock.map((i) => i.key)).toEqual(['athleteToday', 'athleteTest', 'athletePerformance', 'athletePlan'])
    for (const p of ['/profil', '/mehr', '/fuel', '/ernaehrung', '/tagebuch']) expect(dockKeyForPath(p, [headerProfileFor('solo')]), p).toBe('dockProfile')
    expect(dockItemsFor('coach').map((i) => i.key)).toEqual(['coachToday', 'coachAthletes', 'coachTest', 'coachTeam', 'dockProfile'])
  })

  test('Hauptkarte: offene Messung vor Wiederholung vor Stand vor erstem Test', () => {
    const settings = { remindersEnabled: false, reminderIntervalDays: {} }
    const old = [result('r1', 'grip_strength', ago(100))]
    const fresh = [result('r2', 'grip_strength', ago(3))]
    const focus = (a: StoredAssessment[], r: StoredResult[]) => diagnosticFocus(a, r, dueTests(r, settings))
    expect(focus([openAssessment('in_progress')], old).kind).toBe('resume')
    expect(focus([openAssessment('completed'), openAssessment('planned'), openAssessment('abandoned')], old).kind).toBe('retest')
    expect(focus([], fresh)).toMatchObject({ kind: 'state', result: { id: 'r2' } })
    expect(focus([], []).kind).toBe('first')
    // Selbst gesetzter Abstand entscheidet über die Fälligkeit.
    expect(diagnosticFocus([], fresh, dueTests(fresh, { ...settings, reminderIntervalDays: { grip_strength: 2 } })).kind).toBe('retest')
  })
})

// ---------------------------------------------------------------------------
// (5) Suchregression
// ---------------------------------------------------------------------------

test.describe('Suchregression', () => {
  const docs = [...testDocs(TEST_CATALOG, DISCIPLINES), ...sportDocs(DISCIPLINES)]
  const sports = (q: string) => searchSports(DISCIPLINES, q)
  const categoriesTop3 = (q: string) => sports(q).slice(0, 3).map((d) => d.categoryId)

  for (const [query, category] of [
    ['Lauf', 'running'], ['Laufen', 'running'], ['swim', 'swimming'], ['swimming', 'swimming'],
    ['Schwimmen', 'swimming'], ['Radsport', 'cycling'], ['cycling', 'cycling'],
  ] as const) {
    test(`«${query}»: Top 3 aus ${category}`, () => {
      expect(categoriesTop3(query)).toEqual([category, category, category])
      expect(searchAll(docs, query).slice(0, 3).map((h) => h.doc.kind)).toEqual(['sport', 'sport', 'sport'])
    })
  }

  test('5-km-Lauf, Freistil, ß und ss', () => {
    expect(sports('5-km-Lauf')[0].id).toBe('run_5k_discipline')
    expect(searchAll(docs, '5-km-Lauf').slice(0, 3).map((h) => h.doc.id)).toContain('run_5k')
    expect(sports('Freistil')[0].id).toBe('freestyle')
    for (const [a, b, hit] of [
      ['Fußball', 'Fussball', 'football'],
      ['Straßenrennen', 'Strassenrennen', 'road_race'],
      ['Reißen', 'Reissen', 'snatch_1rm'],
      ['Stoß', 'Stoss', 'clean_and_jerk_1rm'],
    ]) {
      const ids = (q: string) => searchAll(docs, q).map((h) => h.doc.id)
      expect(ids(a), a).toEqual(ids(b))
      expect(ids(a).slice(0, 3), a).toContain(hit)
    }
  })

  test('Freistilringen erscheint nie unter Schwimmen', () => {
    expect(sports('Freistilringen').map((d) => d.id)).toEqual(['wrestling'])
    expect(DISCIPLINES.find((d) => d.id === 'wrestling')!.categoryId).not.toBe('swimming')
    for (const q of ['swim', 'swimming', 'Schwimmen']) {
      expect(sports(q).map((d) => d.id), q).not.toContain('wrestling')
      expect(searchAll(docs, q).map((h) => h.doc.id), q).not.toContain('wrestling')
    }
  })
})

// ---------------------------------------------------------------------------
// Bildschirm
// ---------------------------------------------------------------------------

async function seed(page: Page, part: { results?: StoredResult[]; assessments?: StoredAssessment[] }) {
  await page.evaluate((p) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    Object.assign(store.athletes[0], p)
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, part)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.locator('h1').first().waitFor()
}

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('Bildschirm: Reiter', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'phone', 'Breiten setzt der Fall selbst'))

  for (const lang of LANGS) {
    test(`(1) ${lang}: Namen sichtbar, Ziele ≥ 44 px, 320–1280 px ohne Überlauf`, async ({ page }) => {
      test.setTimeout(120_000)
      await openDemo(page)
      await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.locator('h1').first().waitFor()
      const dict = readDict(lang).nav
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 800 })
        const wide = width >= 1024
        const bar = wide ? page.locator('header nav') : page.locator('nav:not(header nav)').filter({ has: page.getByTestId('nav-dock') })
        for (const key of TABS) {
          const name = plain(wide ? dict[key] : dict.short[key])
          const button = bar.getByRole('button', { name, exact: true })
          await expect(button, `${width}px ${key}`).toBeVisible()
          const box = (await button.boundingBox())!
          expect(box.width, `${width}px ${key} Breite`).toBeGreaterThanOrEqual(44)
          expect(box.height, `${width}px ${key} Höhe`).toBeGreaterThanOrEqual(44)
          expect(box.x + box.width, `${width}px ${key} im Bild`).toBeLessThanOrEqual(width)
          // Name weder abgeschnitten noch aus der Leiste herausgewachsen.
          const fits = await button.evaluate((el) => {
            const nav = el.closest('[data-testid="nav-dock"]') ?? el.closest('header')!
            const n = nav.getBoundingClientRect()
            return [el, ...el.querySelectorAll('span')].every((s) => {
              const r = s.getBoundingClientRect()
              return r.width === 0 || (r.top >= n.top - 0.5 && r.bottom <= n.bottom + 0.5 && s.scrollWidth <= Math.max(s.clientWidth, Math.ceil(r.width)) + 1)
            })
          })
          expect(fits, `${width}px ${key} passt`).toBe(true)
        }
        if (!wide) {
          // Nur die vier Bereiche (17B); die Schnellaktionen stehen im Kopf.
          await expect(bar.getByRole('button')).toHaveCount(4)
          const profile = page.getByTestId('header-profile')
          const box = (await profile.boundingBox())!
          expect(Math.min(box.width, box.height), `${width}px Profil`).toBeGreaterThanOrEqual(44)
        } else {
          await expect(bar.getByRole('button', { name: dict.athleteMore, exact: true })).toBeVisible()
          await expect(page.getByTestId('header-profile')).toBeVisible()
        }
        expect(await overflow(page), `${width}px Überlauf`).toBeLessThanOrEqual(0)
        if (process.env.KYDON_SHOTS && [320, 412, 1280].includes(width)) await page.screenshot({ path: `${process.env.KYDON_SHOTS}/${lang}-${width}.png` })
      }
    })
  }

  test('(2) im Bildschirm: Adresse markiert den Reiter; Fuel führt über Profil → Mehr', async ({ page }) => {
    test.setTimeout(90_000)
    await openDemo(page)
    const current = () => page.evaluate(() => [...document.querySelectorAll('[aria-current="page"][data-testid]')].filter((e) => e.checkVisibility()).map((e) => e.getAttribute('data-testid')))
    const profile = 'header-profile'
    for (const [path, tab] of [
      ['/', 'dock-athleteToday'],
      ['/diagnostik', 'dock-athleteTest'],
      ['/tests/grip_strength', 'dock-athleteTest'],
      ['/verlauf', 'dock-athletePerformance'],
      ['/bericht', 'dock-athletePerformance'],
      ['/plan', 'dock-athletePlan'],
      ['/training', 'dock-athletePlan'],
      ['/fuel', profile],
      ['/tagebuch', profile],
    ]) {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await expect.poll(current, { message: path }).toEqual([tab])
    }
    await page.getByTestId(profile).click()
    await expect(page).toHaveURL(/\/profil$/)
    await page.locator('main a[href="/mehr"]').click()
    await page.locator('main a[href="/fuel"]').click()
    await expect(page).toHaveURL(/\/fuel$/)
  })
})

test.describe('Bildschirm: Übersicht', () => {
  const card = (page: Page) => page.getByTestId('today-measure')
  /** Die Hauptkarte steht vor jeder Trainingsfläche. */
  const measureFirst = (page: Page) =>
    page.evaluate(() => {
      const first = document.querySelector('[data-testid="today-measure"]')!
      const training = [...document.querySelectorAll('[data-testid="today-session"], [data-testid="quick-starts"], [data-testid="today-week-link"], [data-testid="today-plan"]')]
      return training.every((el) => !!(first.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING))
    })

  test('(3) ohne Ergebnisse: «Finde heraus, wo du stehst», Training danach', async ({ page }) => {
    await openGuest(page)
    await expect(card(page)).toHaveAttribute('data-state', 'first')
    await expect(card(page)).toContainText('Finde heraus, wo du stehst.')
    await expect(page.getByTestId('first-step')).toContainText('Dein erster Test')
    await expect(page.getByTestId('quick-starts')).toBeVisible()
    expect(await measureFirst(page)).toBe(true)
    await expect(page.getByTestId('first-all')).toHaveAttribute('href', '/diagnostik')
    await page.getByTestId('today-measure-go').click()
    await expect(page).toHaveURL(/\/tests\/[a-z0-9_]+$/)
  })

  test('(3) offene Messung: Hauptkarte setzt sie fort — auch vor einer fälligen Wiederholung', async ({ page }) => {
    await openGuest(page)
    await seed(page, { results: [result('r1', 'grip_strength', ago(100))], assessments: [openAssessment('in_progress')] })
    await expect(card(page)).toHaveAttribute('data-state', 'resume')
    await expect(card(page)).toContainText('Messung fortsetzen')
    await expect(card(page)).toContainText('0 von 2 Tests erfasst')
    expect(await measureFirst(page)).toBe(true)
    await page.getByTestId('today-measure-go').click()
    await expect(page).toHaveURL(/\/diagnostik\/a1$/)
  })

  test('(3) offene Messung ohne ein einziges Ergebnis', async ({ page }) => {
    await openGuest(page)
    await seed(page, { assessments: [openAssessment('in_progress')] })
    await expect(card(page)).toHaveAttribute('data-state', 'resume')
    expect(await measureFirst(page)).toBe(true)
  })

  test('(3) fällige Wiederholung: Wiederholungskarte führt zum Test', async ({ page }) => {
    await openGuest(page)
    await seed(page, { results: [result('r0', 'grip_strength', ago(200)), result('r1', 'grip_strength', ago(100))] })
    await expect(card(page)).toHaveAttribute('data-state', 'retest')
    await expect(card(page)).toContainText('Wiederholung fällig')
    await expect(card(page)).toContainText('Abstand 42 Tage')
    expect(await measureFirst(page)).toBe(true)
    await page.getByTestId('today-measure-go').click()
    await expect(page).toHaveURL(/\/tests\/grip_strength$/)
  })

  test('(3) frisches Ergebnis: aktueller Stand führt zum Ergebnis', async ({ page }) => {
    await openGuest(page)
    await seed(page, { results: [result('r1', 'grip_strength', ago(20)), result('r2', 'grip_strength', ago(3))] })
    await expect(card(page)).toHaveAttribute('data-state', 'state')
    await expect(card(page)).toContainText('Dein aktueller Stand')
    expect(await measureFirst(page)).toBe(true)
    await page.getByTestId('today-measure-go').click()
    await expect(page).toHaveURL(/\/ergebnis\/r2$/)
  })

  test('(3) erste Messung: Ausgangswert, Weg zum Ergebnis und nächster Schritt', async ({ page }) => {
    await openGuest(page)
    await seed(page, { results: [result('r2', 'grip_strength', ago(3))] })
    await expect(card(page)).toHaveAttribute('data-state', 'baseline')
    await expect(card(page)).toContainText('Dein Ausgangswert')
    await expect(card(page).locator('a[href="/ergebnis/r2"]')).toBeVisible()
    expect(await measureFirst(page)).toBe(true)
    await page.getByTestId('today-measure-go').click()
    await expect(page).toHaveURL(/\/tests\/[a-z0-9_]+$/)
  })

  test('(4) keine tote Kachel: jedes Ziel der Übersicht öffnet eine Seite', async ({ page }) => {
    test.setTimeout(120_000)
    for (const state of ['leer', 'demo'] as const) {
      if (state === 'leer') await openGuest(page)
      else await openDemo(page)
      await expect(card(page)).toBeVisible()
      await expect(page.getByTestId('quick-starts')).toBeVisible()
      const hrefs = await page.evaluate(() => [...new Set([...document.querySelectorAll('main a[href^="/"]')].map((a) => a.getAttribute('href')!))])
      expect(hrefs.length).toBeGreaterThan(3)
      // Ab 1024 px steht die Navigation in der Kopfzeile statt in der Leiste unten.
      const breit = (page.viewportSize()?.width ?? 0) >= 1024
      await expect(breit ? page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: 'Entwickeln' }) : page.getByTestId('dock-athletePlan')).toBeVisible()
      for (const href of hrefs) {
        await page.goto(href, { waitUntil: 'domcontentloaded' })
        await expect(page.locator('main h1, main h2, [data-testid="free-player"]').first(), href).toBeVisible()
        expect(new URL(page.url()).pathname, `${href} leitet nicht um`).toBe(href.split('?')[0])
      }
    }
  })
})
