import { expect, test } from '@playwright/test'
import { openDemo, EXPERIMENTAL_ON } from './helpers'
import { readFileSync, readdirSync } from 'node:fs'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { DISCIPLINES } from '../src/data/sportProfiles'
import { EXTRA_TEST_FOCI, FOCI_OF_SESSION_TEMPLATE, GRIP_EXERCISES, TRAINING_FOCI } from '../src/data/searchFocus'
import { librarySession } from '../src/domain/library'
import {
  exerciseDocs,
  focusOfQuery,
  groupHits,
  normalizeSearch,
  planDocs,
  searchAll,
  sessionDocs,
  sportDocs,
  testDocs,
  type SearchDoc,
} from '../src/domain/search'

/**
 * Suche über Sportarten, Tests, Einheiten, Pläne und Übungen.
 *
 * Anlass: Das Norwegian 4×4 stand als Einheit im 10-km-Plan, war aber nur
 * über «Plan → Woche → Einheit» zu erreichen. Wer es trainieren wollte, fand
 * es nicht.
 */
const dir = new URL('../src/data/library/', import.meta.url)
const exercises = JSON.parse(readFileSync(new URL('exerciseRegistry.json', dir), 'utf8')) as LibraryExercise[]
const index = JSON.parse(readFileSync(new URL('programIndex.json', dir), 'utf8')) as ProgramIndex
const weeksByPlan: Record<string, PlanWeek[]> = Object.fromEntries(
  readdirSync(new URL('plans/', dir)).map((f) => [f.replace('.json', ''), JSON.parse(readFileSync(new URL(`plans/${f}`, dir), 'utf8')) as PlanWeek[]]),
)
const docs: SearchDoc[] = [
  ...sessionDocs(index.plans, weeksByPlan, exercises, DISCIPLINES),
  ...testDocs(TEST_CATALOG, DISCIPLINES),
  ...sportDocs(DISCIPLINES),
  ...planDocs(index.plans, weeksByPlan, DISCIPLINES),
  ...exerciseDocs(exercises),
]
const ids = (q: string, chips: Parameters<typeof searchAll>[2] = []) => searchAll(docs, q, chips).map((h) => `${h.doc.kind}:${h.doc.id}`)

test.describe('Suche: Fachlogik', () => {
  test('Schreibweisen: 4×4, 4 x 4, VO₂max, Umlaute', () => {
    expect(normalizeSearch('Norwegian 4×4 (TS23)')).toBe('norwegian 4x4 ts23')
    expect(normalizeSearch('4 x 4')).toBe('4x4')
    expect(normalizeSearch('VO₂max')).toBe('vo2max')
    expect(normalizeSearch('VO2 max')).toBe('vo2max')
    expect(normalizeSearch('Griffkraft, Übung')).toBe('griffkraft ubung')
  })

  test('Norwegian 4×4 wird gefunden — unter jedem Namen, als Einheit zuerst', () => {
    for (const q of ['Norwegian 4x4', 'norwegian', '4x4', '4 × 4', 'Norwegian 4 x 4']) {
      const hits = searchAll(docs, q)
      expect(hits.length, q).toBeGreaterThan(0)
      expect(hits[0].doc.kind, q).toBe('session')
      expect(hits[0].doc.name, q).toMatch(/Norwegian 4×4/)
    }
    // Jede gefundene Einheit lässt sich für den Player bauen.
    const hit = searchAll(docs, 'norwegian 4x4')[0].doc
    const { planId, week, index: i } = hit.session!
    const plan = index.plans.find((p) => p.plan_id === planId)!
    const built = librarySession(plan, weeksByPlan[planId], week, i, index, exercises, 'free-x')
    expect(built?.title).toMatch(/Norwegian 4×4/)
    expect(built?.blocks.length).toBeGreaterThan(0)
  })

  test('Trainingsziel als Wort: Griffkraft, Kraftausdauer, VO2max, Kraft', () => {
    expect(focusOfQuery('Griffkraft')).toEqual(['grip'])
    expect(focusOfQuery('kraft')).toEqual(['max_strength'])
    expect(focusOfQuery('Kraftausdauer')).toEqual(['strength_endurance'])
    expect(focusOfQuery('VO2 max')).toEqual(['vo2max'])
    expect(focusOfQuery('max strength')).toEqual(['max_strength'])

    const grip = ids('Griffkraft')
    expect(grip[0]).toBe('test:grip_strength')
    expect(grip).toContain('test:gi_grip_hang')
    expect(grip).toContain('exercise:EX_KB_085_FARMERS_WALK')

    const se = ids('Kraftausdauer')
    expect(se).toContain('test:plank_hold')
    expect(se).not.toContain('test:back_squat_1rm')

    const vo2 = ids('VO2max')
    expect(vo2).toContain('test:vo2max_ergospirometry')
    expect(vo2).toContain('test:cooper_12min')
    expect(vo2.some((x) => x.startsWith('session:'))).toBe(true)
    expect(vo2).not.toContain('test:back_squat_1rm')
  })

  test('Trainingsziel als Chip: jedes Ziel findet etwas, nichts Fremdes', () => {
    for (const f of TRAINING_FOCI) expect(searchAll(docs, '', [f]).length, f).toBeGreaterThan(0)
    const vo2 = searchAll(docs, '', ['vo2max'])
    expect(vo2.every((h) => h.doc.focus.includes('vo2max'))).toBe(true)
    expect(vo2.some((h) => /Norwegian 4×4/.test(String(h.doc.name)))).toBe(true)
    // Chip und Eingabe zusammen: «Norwegian» unter Kraft gibt es nicht.
    expect(searchAll(docs, 'norwegian', ['max_strength'])).toHaveLength(0)
  })

  test('Sportart: Judo findet die Sportart, ihre Tests und den Plan dazu', () => {
    const judo = ids('Judo')
    expect(judo.filter((x) => x.startsWith('sport:'))[0]).toBe('sport:judo')
    expect(judo).toContain('test:special_judo_fitness_test')
    expect(judo).toContain('plan:PLN_COMBAT_GRAPPLING_BASE_8W')
    const groups = groupHits(searchAll(docs, 'Judo')).map((g) => g.kind)
    expect(groups).toEqual(['session', 'test', 'sport', 'plan'].filter((k) => groups.includes(k as never)))
  })

  test('Englische Namen: «deadlift», «military press», «bench press» finden die Übung', () => {
    expect(ids('deadlift')).toContain('exercise:EX_STR_BAR_003_KREUZHEBEN')
    expect(ids('military press')).toContain('exercise:EX_STR_BAR_007_UBERKOPFDRUCKEN')
    expect(ids('bench press').filter((x) => x.startsWith('exercise:'))[0]).toBe('exercise:EX_STR_BAR_005_BANKDRUCKEN')
  })

  test('Leere Eingabe ohne Ziel zeigt nichts; Unsinn findet nichts', () => {
    expect(searchAll(docs, '')).toHaveLength(0)
    expect(searchAll(docs, '   ')).toHaveLength(0)
    expect(searchAll(docs, 'qqqxyz')).toHaveLength(0)
  })

  test('Zuordnungstabellen zeigen nur auf Vorhandenes', () => {
    const slugs = new Set(TEST_CATALOG.map((t) => t.slug))
    for (const [focus, list] of Object.entries(EXTRA_TEST_FOCI)) for (const s of list ?? []) expect(slugs.has(s), `${focus}: ${s}`).toBe(true)
    const templates = new Set(Object.values(weeksByPlan).flatMap((w) => w.flatMap((x) => x.sessions.map((s) => s.session_template_id))))
    for (const t of templates) expect(FOCI_OF_SESSION_TEMPLATE[t], `Vorlage ohne Ziel: ${t}`).toBeDefined()
    for (const id of GRIP_EXERCISES) expect(exercises.some((e) => e.id === id), id).toBe(true)
  })
})

/**
 * Die Einheiten der Bibliothek erscheinen nur, wenn der Bau den
 * Trainingsbereich zeigt (`VITE_TRAINING_PLAN=preview`, wie in der
 * Auslieferung). Ohne Schalter findet die Suche Tests, Sportarten und Übungen und
 * zeigt keine Einheiten — auch das wird geprüft.
 */
const PLAN_ON = ['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? '')

/** Einheiten aus ungeprüften Plänen zeigt nur die Vorschau (Regel 11), der Bau `on` nicht. */
const PREVIEW = process.env.VITE_TRAINING_PLAN === 'preview'

test.describe('Suche: Bildschirm', () => {
  test('Uhrformate stehen in jedem Bau in der Suche und öffnen die Uhr mit diesem Format', async ({ page }) => {
    await openDemo(page)
    await page.goto('/suche?q=4x4', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('search-clock-four_by_four').click()
    await expect(page).toHaveURL(/\/plan\/uhr\?format=four_by_four/)
    await expect(page.getByTestId('clock-format-about')).toBeVisible()
    await expect(page.getByTestId('clock-class')).toBeVisible()
    await page.goto('/suche?q=EMOM', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('search-clock-emom')).toBeVisible()
    if (!PREVIEW) await expect(page.getByTestId('search-group-session')).toHaveCount(0)
  })

  test('verborgene Studienvorlagen: ausserhalb der Vorschau weder in der Suche noch über die Adresse', async ({ page }) => {
    await openDemo(page)
    await page.goto('/suche?q=60%2F60', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('search-clock-max_60_60')).toBeVisible()
    await expect(page.getByTestId('search-clock-steady_60_60')).toHaveCount(EXPERIMENTAL_ON ? 1 : 0)
    for (const id of ['steady_60_60', 'sprints_30m', 'kick_bursts']) {
      await page.goto(`/plan/uhr?format=${id}`, { waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('clock-class')).toBeVisible()
      await expect(page.getByTestId('clock-format-about')).toHaveCount(EXPERIMENTAL_ON ? 1 : 0)
    }
  })

  test('Lupe in der Kopfzeile → «norwegian 4x4» → Training starten', async ({ page }) => {
    test.skip(!PREVIEW, 'Katalogeinheiten sind ungeprüft und nur in der Vorschau startbar')
    await openDemo(page)
    await page.getByTestId('header-search').click()
    await expect(page).toHaveURL(/\/suche/)
    await expect(page.getByTestId('search-hint')).toBeVisible()
    await page.getByTestId('search-input').fill('norwegian 4x4')
    const sessions = page.getByTestId('search-group-session')
    await expect(sessions).toContainText('Norwegian 4×4')
    await expect(page.getByTestId('search-unreviewed')).toBeVisible()
    await sessions.locator('[data-testid^="search-start-"]').first().click()
    await expect(page.getByTestId('free-player')).toContainText('Norwegian 4×4')
  })

  test('Ziel als Chip: VO2max zeigt Trainings und Tests, Adresse merkt das Ziel', async ({ page }) => {
    await openDemo(page)
    await page.goto('/suche', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('search-focus-vo2max').click()
    await expect(page).toHaveURL(/ziel=vo2max/)
    await expect(page.getByTestId('search-focus-vo2max')).toHaveAttribute('aria-pressed', 'true')
    if (PREVIEW) await expect(page.getByTestId('search-group-session')).toContainText('Norwegian 4×4')
    else await expect(page.getByTestId('search-group-session')).toHaveCount(0)
    await expect(page.getByTestId('search-test-vo2max_ergospirometry')).toBeVisible()
    await expect(page.getByTestId('search-test-back_squat_1rm')).toHaveCount(0)
  })

  test('Sportart und Ziel als Wort: Judo, Griffkraft', async ({ page }) => {
    await openDemo(page)
    await page.goto('/suche?q=Judo', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('search-sport-judo')).toBeVisible()
    await expect(page.getByTestId('search-test-special_judo_fitness_test')).toBeVisible()
    await page.getByTestId('search-input').fill('Griffkraft')
    await expect(page.getByTestId('search-test-grip_strength')).toBeVisible()
    await page.getByTestId('search-input').fill('qqqxyz')
    await expect(page.getByTestId('search-none')).toBeVisible()
  })

  test('Einstiege: Training starten und Testkatalog führen zur Suche', async ({ page }) => {
    test.skip(!PLAN_ON, 'Trainingsbereich in diesem Bau aus')
    await openDemo(page)
    await page.goto('/plan/start', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('start-search').click()
    await expect(page).toHaveURL(/\/suche/)
    await page.goto('/tests', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('tests-search').click()
    await expect(page.getByTestId('search-input')).toBeVisible()
  })

  test('Ohne Plan-Schalter: Tests, Sportarten und Übungen ja, Einheiten nein', async ({ page }) => {
    test.skip(PLAN_ON, 'nur im Bau ohne Trainingsbereich')
    await openDemo(page)
    await page.goto('/suche?q=Cooper', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('search-test-cooper_12min')).toBeVisible()
    await page.getByTestId('search-input').fill('norwegian 4x4')
    await expect(page.getByTestId('search-group-session')).toHaveCount(0)
    await expect(page.getByTestId('search-none')).toBeVisible()
    await page.getByTestId('search-input').fill('Kniebeuge')
    await expect(page.getByTestId('search-group-exercise')).toBeVisible()
    await expect(page.getByTestId('search-group-plan')).toHaveCount(0)
  })

  // Abnahme A14-13: aus «Griffkraft» wurde auf langsamen Geräten etwa «Gt».
  test('Schnelles Tippen auf einem langsamen Gerät verliert keine Zeichen; Zurück zeigt dieselbe Suche', async ({ page }) => {
    await openDemo(page)
    await page.goto('/suche', { waitUntil: 'domcontentloaded' })
    const feld = page.getByTestId('search-input')
    await feld.click()
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await page.keyboard.type('Griffkraft', { delay: 100 })
    await expect(feld).toHaveValue('Griffkraft')
    await page.waitForTimeout(1500)
    await expect(feld, 'auch nach dem Nachziehen der Adresse').toHaveValue('Griffkraft')
    await expect(page).toHaveURL(/q=Griffkraft/)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    await page.locator('[data-testid^="search-test-"]').first().click()
    await expect(page).toHaveURL(/\/tests\//)
    await page.goBack()
    await expect(page.getByTestId('search-input')).toHaveValue('Griffkraft')
  })
})
