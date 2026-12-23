import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { TEST_FIT, TEST_TIMES } from '../src/data/testPreparation'
import { TEST_CATALOG, getTest } from '../src/data/testCatalog'
import { procedureFor } from '../src/data/testProcedure'
import { disciplineById } from '../src/data/sportProfiles'
import { suitabilityOf, timeNeeded } from '../src/domain/testPreparation'
import { openGuest, readDict } from './helpers'

/**
 * A08-4 und A08-12: Dauer und Eignung stehen vor dem Test nur, soweit die
 * eigene Anleitung sie hergibt; sonst fehlt die Zeile.
 */

type Row = { angabe: Record<string, unknown>; fundstellen: string[] }
const DOC = JSON.parse(readFileSync('docs/forschung/testvorbereitung.json', 'utf8')) as {
  dauer: Record<string, Row>; ohneDauer: string[]; eignung: Record<string, Row>
}

/** Alle deutschen Texte eines Tests aus Katalog und Vorschrift. */
function germanTexts(slug: string): string[] {
  const t = getTest(slug)!
  const out: string[] = []
  const walk = (o: unknown): void => {
    if (!o || typeof o !== 'object') return
    const de = (o as { de?: unknown }).de
    if (typeof de === 'string') out.push(de)
    else Object.values(o).forEach(walk)
  }
  walk([t.name, t.summary, t.instructions, t.equipment, procedureFor(t).procedure])
  return out
}

test('jede Angabe hat ihre Fundstelle in der Anleitung', () => {
  const wrong: string[] = []
  for (const [slug, row] of [...Object.entries(DOC.dauer), ...Object.entries(DOC.eignung)]) {
    if (!row.fundstellen.length) wrong.push(`${slug}: keine Fundstelle`)
    const texts = germanTexts(slug)
    for (const quote of row.fundstellen) if (!texts.some((t) => t.includes(quote))) wrong.push(`${slug}: «${quote}»`)
  }
  expect(wrong).toEqual([])
})

test('Tabelle und Code sagen dasselbe, jeder Test ist erfasst', () => {
  expect(Object.fromEntries(TEST_TIMES)).toEqual(Object.fromEntries(Object.entries(DOC.dauer).map(([s, r]) => [s, r.angabe])))
  expect(TEST_FIT).toEqual(Object.fromEntries(Object.entries(DOC.eignung).map(([s, r]) => [s, r.angabe])))
  expect([...Object.keys(DOC.dauer), ...DOC.ohneDauer].sort()).toEqual(TEST_CATALOG.map((t) => t.slug).sort())
  for (const fit of Object.values(TEST_FIT)) for (const id of fit.sports ?? []) expect(disciplineById(id), id).toBeTruthy()
})

test('die Uhr des Tests und die genannte Testzeit stimmen überein', () => {
  const wrong = TEST_CATALOG.filter((t) => t.protocol.durationSeconds != null)
    // Einmal läuft die Uhr über die 45 s Kniebeugen, sonst über den ganzen Test.
    .filter((t) => TEST_TIMES.get(t.slug)?.test !== t.protocol.durationSeconds)
    .map((t) => t.slug)
  expect(wrong).toEqual([])
})

test('Summen: gerechnet, gerundet, ohne erfundene Teile', () => {
  expect(timeNeeded('cooper_12min')!.total).toEqual({ lo: 27, hi: 27, unit: 'min' })
  expect(timeNeeded('sprint_10m')!.total).toEqual({ lo: 21, hi: 25, unit: 'min' })
  expect(timeNeeded('hand_release_push_up')!.total).toEqual({ lo: 2, hi: 2, unit: 'min' })
  expect(timeNeeded('clean_1rm')!.total).toEqual({ lo: null, hi: 25, unit: 'min' })
  expect(timeNeeded('snatch_1rm')!.total).toEqual({ lo: null, hi: 35, unit: 'min' })
  expect(timeNeeded('run_5k')).toMatchObject({ total: { lo: 10, hi: 15, unit: 'min' }, own: 'distance' })
  expect(timeNeeded('grip_hang_time')).toMatchObject({ total: null, own: 'hold', extra: ['warmup'] })
  expect(timeNeeded('five_bound_test')).toBeNull()
  expect(timeNeeded('hr_drift_test')).toMatchObject({ total: { lo: 60, hi: 60, unit: 'min' }, atLeast: true, noWarmup: false })
})

test('kein Aufwärmen in der Anleitung: bei maximalen Tests gesagt, nie ergänzt', () => {
  const ohne = TEST_CATALOG.filter((t) => timeNeeded(t.slug)?.noWarmup)
  expect(ohne.map((t) => t.slug)).toEqual(expect.arrayContaining(['special_judo_fitness_test', 'special_wrestling_fitness_test', 'punch_test_180s']))
  for (const t of ohne) {
    const texts = germanTexts(t.slug).filter((x) => /aufw[aä]rm/i.test(x))
    expect(texts, t.slug).toEqual([])
  }
})

test('Eignung: Leistungsgrenze, Labor und Zielgruppe', () => {
  expect(TEST_CATALOG.filter((t) => suitabilityOf(t)?.submaximal).map((t) => t.slug).sort())
    .toEqual(['hr_drift_test', 'submax_efficiency_bike', 'vt1_talk_test'])
  expect(suitabilityOf(getTest('wingate_30s')!)).toMatchObject({ lab: true, submaximal: false, notWhen: 'otherMax' })
  expect(suitabilityOf(getTest('strength_3rm')!)).toMatchObject({ only: 'experienced' })
  for (const slug of ['cooper_12min', 'back_squat_1rm', 'plank_hold']) expect(suitabilityOf(getTest(slug)!), slug).toBeNull()
})

const field = (page: Page, name: string) => page.getByTestId('preparation').locator(`[data-field="${name}"] dd`)
async function open(page: Page, slug: string, details = true) {
  await page.goto(`/tests/${slug}${details ? '/details' : ''}`, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('preparation').waitFor()
}

test('Bildschirm: Dauer als «etwa» und als Angabe von KYDON, Eignung nur mit Eigenem', async ({ page }) => {
  await openGuest(page)
  for (const details of [true, false]) {
    await open(page, 'run_5k', details)
    await expect(field(page, 'duration')).toContainText('Etwa 10–15 min + deine Zeit über die Strecke')
    await expect(field(page, 'duration')).toContainText('Angabe von KYDON')
    await expect(field(page, 'suitability')).toContainText('Nicht am selben Tag wie andere Ausdauertests')
    await expect(field(page, 'suitability')).not.toContainText('Fieber')
    // Beide allgemeinen Hinweise höchstens einmal je Seite; «Fieber» nur vor der Bestätigung.
    await expect(page.getByText('KYDON prüft nicht, ob dieser Test')).toHaveCount(1)
    await expect(page.getByText('Teste nicht mit Fieber')).toHaveCount(details ? 0 : 1)
  }
  await open(page, 'cooper_12min', false)
  await expect(field(page, 'suitability')).toHaveCount(0)
  await expect(page.getByText('KYDON prüft nicht, ob dieser Test')).toHaveCount(1)
  await expect(page.getByTestId('effort-gate')).toContainText('Teste nicht mit Fieber')
  await open(page, 'clean_1rm')
  await expect(field(page, 'duration')).toContainText('Bis zu 25 min + Aufwärmen + die Versuche selbst')
  await open(page, 'special_judo_fitness_test')
  await expect(field(page, 'suitability')).toContainText('Gedacht für: Judo')
  await open(page, 'hr_drift_test')
  await expect(field(page, 'duration')).toContainText('Mindestens 60 min')
  await open(page, 'special_judo_fitness_test')
  await expect(field(page, 'duration')).toContainText('Aufwärmen nicht eingerechnet: Die Anleitung nennt keins.')
  for (const slug of ['vt1_talk_test', 'hr_drift_test', 'submax_efficiency_bike']) for (const details of [true, false]) {
    await open(page, slug, details)
    await expect(field(page, 'suitability')).toContainText('nicht an die Leistungsgrenze')
    await expect(field(page, 'suitability')).toContainText('Teste nicht mit Fieber')
  }
})

test('Startseite jedes Tests: Schutzhinweis genau einmal, bei den zwei Reaktionstests nicht', async ({ page }) => {
  test.setTimeout(240_000)
  await openGuest(page)
  const wrong: string[] = []
  for (const t of TEST_CATALOG) {
    await page.goto(`/tests/${t.slug}`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1, name: t.name.de, exact: true })).toBeVisible()
    await page.getByTestId('preparation').waitFor()
    const n = await page.getByText('Teste nicht mit Fieber').count()
    if (n !== (t.slug.startsWith('reaction_') ? 0 : 1)) wrong.push(`${t.slug}: ${n}`)
  }
  expect(wrong).toEqual([])
})

test('Bildschirm: ohne ableitbare Dauer fehlt die Zeile, eine Zeitvorgabe der Vorschrift bleibt', async ({ page }) => {
  await openGuest(page)
  await open(page, 'five_bound_test')
  await expect(field(page, 'duration')).toHaveCount(0)
  await expect(page.getByTestId('preparation')).not.toContainText('nicht hinterlegt')
  await open(page, 'ckcuest')
  await expect(field(page, 'duration')).toHaveText('15 s je Versuch.')
})

for (const lang of ['de', 'en', 'da', 'es', 'fr', 'nb', 'nl', 'sv'] as const) {
  test(`320 px, ${lang}: vollständig, ohne Schlüssel und ohne Überlauf`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 })
    await openGuest(page)
    await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
    const prep = (readDict(lang) as unknown as { prep: { time: { note: string }; fit: { lab: string; otherMax: string } } }).prep
    for (const slug of ['wingate_30s', 'copenhagen_adductor_hold', 'grip_strength', 'casualty_drag_20m', 'clean_1rm']) {
      await open(page, slug)
      await expect(field(page, 'duration')).toContainText(prep.time.note)
      const text = await page.getByTestId('preparation').innerText()
      expect(text, slug).not.toMatch(/prep\.|\{\{|undefined|NaN/)
      if (slug === 'wingate_30s') for (const line of [prep.fit.lab, prep.fit.otherMax]) await expect(field(page, 'suitability')).toContainText(line)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), slug).toBeLessThanOrEqual(0)
    }
  })
}
