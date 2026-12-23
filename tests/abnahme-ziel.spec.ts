import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { evaluateResult } from '../src/domain/evaluation'
import { goalProgress, goalVariantUnclear } from '../src/domain/testGoal'
import { APP_LOCALES } from '../src/i18n/locales'
import { formatGoalValue } from '../src/lib/resultView'
import type { StoredResult } from '../src/lib/store/localStore'
import { emptyData } from '../src/lib/store/schema'
import { resetState } from './helpers'
import { netz } from './ohneNetz'

/**
 * Unabhängige Abnahme A19: Entwicklung und Ziel (docs/sprint/ABNAHMEKRITERIEN-2312.md, D1 bis D10).
 * Erfundene Messungen, keine echten Personen.
 */
type Roh = Omit<Partial<StoredResult>, 'protocol'> & { protocol?: object }
const mess = (slug: string, score: number, tag: number, { protocol, ...o }: Roh = {}): StoredResult =>
  ({
    id: `z${tag}`, testSlug: slug, performedAt: new Date(Date.UTC(2026, 5, 1 + tag, 9)).toISOString(), createdAt: '2026-06-01T09:00:00.000Z',
    values: {}, metrics: {}, score, bodyWeightKg: 75, ageYears: null, sex: null, assessmentId: null, photo: null, attempts: [], attemptSelection: null,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [], ...protocol },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, ...o,
  }) as unknown as StoredResult
const reihe = (slug: string, werte: number[]) => werte.map((v, i) => mess(slug, v, i * 14))
const KG = 'grip_strength'
const ZEIT = 'sprint_10m'
const ziel = (rs: StoredResult[], goal: number, i = rs.length - 1) => {
  const g = evaluateResult(rs, rs[i], { context: { sex: null, birthDate: null, disciplineIds: [] }, goal }).goal
  if (!g.available) throw new Error(g.reason)
  return g
}

test('D5: jeder Test im Katalog, 15 Zufallsreihen je Test: Anteil, Rest und «erreicht» selbst gerechnet', () => {
  let saat = 11
  const zufall = () => (saat = (saat * 48271) % 2147483647) / 2147483647
  for (const t of TEST_CATALOG)
    for (let n = 0; n < 15; n++) {
      const [start, stand, goal] = [0, 0, 0].map(() => Math.round(zufall() * 40) / 2)
      const g = goalProgress([mess(t.slug, start, 0), mess(t.slug, stand, 14)], t.slug, goal)!
      const besser = (a: number, b: number) => (t.direction === 'lower_is_better' ? a <= b : a >= b)
      const wo = `${t.slug} ${start}→${stand}, Ziel ${goal}`
      expect(g.reached, wo).toBe(besser(stand, goal))
      expect(g.metAtStart, wo).toBe(besser(start, goal))
      expect(g.remaining, wo).toBeCloseTo(besser(stand, goal) ? 0 : Math.abs(stand - goal), 2)
      if (besser(start, goal)) expect(g.percent, wo).toBeNull()
      else {
        expect(g.percent, wo).not.toBeNull()
        const roh = ((stand - start) / (goal - start)) * 100
        if (besser(stand, goal)) expect(g.percent, wo).toBe(100)
        else expect(Math.abs(g.percent! - Math.min(99, Math.max(0, roh))), wo).toBeLessThanOrEqual(0.5)
      }
    }
})

test('D5: 100 % steht nie da, solange etwas fehlt, in beiden Richtungen', () => {
  expect(goalProgress(reihe(KG, [0, 49.99]), KG, 50)).toMatchObject({ reached: false, percent: 99 })
  expect(goalProgress(reihe(ZEIT, [10, 2.01]), ZEIT, 2)).toMatchObject({ reached: false, percent: 99 })
})

test('D1 und D6: Ziel knapp erreicht heisst nicht gesichert, erst jenseits der Grenze', () => {
  const basis = [40, 41, 40, 41]
  const knapp = ziel(reihe(KG, [...basis, 45.1]), 45)
  expect(knapp).toMatchObject({ certainty: 'within_noise', progress: { reached: true } })
  const grenze = knapp.detectable!
  expect(ziel(reihe(KG, [...basis, 45 + grenze + 0.2]), 45).certainty).toBe('clear')
  expect(ziel(reihe(KG, [40, 45.1]), 45).certainty).toBe('unknown')
  const zeit = ziel(reihe(ZEIT, [2.1, 2.12, 2.1, 2.12, 1.99]), 2.0)
  expect(zeit).toMatchObject({ certainty: 'within_noise', progress: { reached: true } })
})

test('D4: Nachtrag vor der ersten Messung wird Ausgangspunkt, Löschen macht ihn rückgängig, spätere zählen nicht mit', () => {
  const rs = reihe(KG, [40, 45, 48])
  const nachtrag = mess(KG, 30, -20)
  expect(goalProgress(rs, KG, 50)).toMatchObject({ start: 40, current: 48, percent: 80 })
  expect(goalProgress([...rs, nachtrag], KG, 50)).toMatchObject({ start: 30, current: 48, percent: 90 })
  expect(ziel(rs, 50, 1).progress).toMatchObject({ start: 40, current: 45, percent: 50 })
})

test('EN-1 (D3, D5): ein einziger alter Wert ohne Verfahren sperrt «erreicht» nicht für immer', () => {
  const lauf = { protocol: { method: 'dynamometer' } }
  const rs = [mess(KG, 40, 0), ...[41, 44, 47, 49, 52].map((v, i) => mess(KG, v, 14 + i * 14, lauf))]
  expect(ziel(rs, 50)).toMatchObject({ progress: { reached: true, count: 5 }, variantUnclear: false })
})

test('EN-1: auch eine vermerkte Abweichung oder ein Abbruch vor Jahren nimmt «erreicht» weg', () => {
  for (const protocol of [{ deviation: 'Wind' }, { abortReason: 'Krampf' }]) {
    const rs = [mess(ZEIT, 2.3, 0, { protocol }), ...[2.2, 2.1, 2.05, 1.9].map((v, i) => mess(ZEIT, v, 14 + i * 14))]
    expect(ziel(rs, 2)).toMatchObject({ progress: { reached: true }, variantUnclear: false })
  }
})

test('EN-1, Gegenseite: andere Last, Seite oder anderes Verfahren sperrt weiter, egal welche Messung angezeigt wird', () => {
  const last = (loadKg: number, tag: number, o: Roh = {}) => mess('farmers_carry', 30 - tag / 10, tag, { values: { loadKg, distanceM: 20 }, ...o })
  const paare: [string, StoredResult, StoredResult][] = [
    ['Last', last(24, 0), last(40, 14)],
    ['Strecke', last(24, 0), mess('farmers_carry', 20, 14, { values: { loadKg: 24, distanceM: 40 } })],
    ['Verfahren', mess(ZEIT, 2, 0, { protocol: { method: 'stopwatch' } }), mess(ZEIT, 1.9, 14, { protocol: { method: 'light_gate' } })],
    ['geschätztes 1RM', mess('back_squat_1rm', 100, 0, { values: { loadKg: 100, reps: 1 }, protocol: { method: 'direct_1rm' } }), mess('back_squat_1rm', 110, 14, { values: { loadKg: 90, reps: 5 } })],
  ]
  for (const [name, a, b] of paare) for (const r of [a, b]) {
    expect(goalVariantUnclear([a, b], r), name).toBe(true)
  }
  const abgebrochen = last(40, 0, { protocol: { abortReason: 'Krampf' } })
  expect(goalVariantUnclear([abgebrochen, last(24, 14)], last(24, 14))).toBe(false)
})

test('EN-3: jedes Ziel mit bis zu zwei Nachkommastellen steht genau da, in jedem Test', () => {
  for (const t of TEST_CATALOG) for (const v of [0.35, 1.05, 7.55, 9.99, 10.01, 42.25, 59.99, 100, 1234.5, 2810.55]) {
    const text = formatGoalValue(t.slug, v, v, 'en').replace(/,/g, '')
    const [, min, zahl, einheit] = /^(?:(\d+):)?([\d.]+)\s*(.*)$/.exec(text)!
    if (einheit.includes(':') || (text.match(/:/g) ?? []).length > 1) continue
    const wert = (Number(min ?? 0) * 60 + Number(zahl)) / (einheit === 'cm' && t.primaryUnit === 'm' ? 100 : 1)
    expect(wert, `${t.slug} ${v} → ${text}`).toBeCloseTo(v, 6)
  }
})

async function zeige(page: Page, rs: StoredResult[], goals: Record<string, number>, { locale = 'de', dunkel = false, id = rs[rs.length - 1].id } = {}) {
  await resetState(page)
  const data = emptyData()
  Object.assign(data.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1998-01-01', testGoals: goals })
  data.athletes[0].results = rs
  await page.evaluate(([store, l, d]) => {
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    localStorage.setItem('kydon.mode', 'guest')
    localStorage.setItem('kydon.locale', l as string)
    localStorage.setItem('kydon.theme', d ? 'dark' : 'light')
  }, [data, locale, dunkel] as const)
  await page.goto(`/ergebnis/${id}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('outlook')).toBeVisible()
}
const block = (page: Page) => page.getByTestId('goal-certainty').locator('..')

for (const [slug, werte, goal, erwartet, falsch] of [
  ['seated_med_ball_throw', [6.2, 6.8], 7.55, /7,55\s?m|755\s?cm/, null],
  ['cooper_12min', [2700, 2800], 2805, /noch 5(,00?)?\s?m\b/, /500\s?cm/],
  ['cooper_12min', [2700, 2800], 2810.5, /2[. ]?810,5/, null],
] as const)
  test(`EN-2 (D9): ${slug}, Ziel ${goal} steht wie eingegeben mit richtigem Rest`, async ({ page }) => {
    await zeige(page, reihe(slug, [...werte]), { [slug]: goal })
    const text = await block(page).innerText()
    expect(text).toMatch(erwartet)
    if (falsch) expect(text).not.toMatch(falsch)
  })

test('EN-3: nicht erreicht heisst nie «noch 0»', async ({ page }) => {
  await zeige(page, reihe(KG, [40, 49.96]), { [KG]: 50 })
  const text = await block(page).innerText()
  expect(text).not.toMatch(/noch 0(,0)?\s/)
})

for (const [i, locale] of APP_LOCALES.entries())
  test(`${locale}: Ziel, Sicherheit und «Wie es weitergeht» bei 320 px, ohne Vorhersage und Schlüsselnamen`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 })
    await zeige(page, reihe(KG, [40, 41, 40, 41, 45.1]), { [KG]: 45 }, { locale, dunkel: i % 2 === 1 })
    const texte = `${await block(page).innerText()} ${await page.getByTestId('outlook').innerText()}`
    expect(texte).not.toMatch(/outlook\.|goal\.|\{\{/)
    await expect(page.getByTestId('outlook-retest').locator('p').first()).toBeVisible()
    // Kein Abstand ohne eigene Angabe: im Terminabschnitt steht keine Zahl.
    expect(await page.getByTestId('outlook-retest').innerText()).not.toMatch(/\d/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    if (process.env.ABNAHME_BILDER) await page.screenshot({ path: `${process.env.ABNAHME_BILDER}/ziel-${locale}.png`, fullPage: true })
  })

test('EN-1 und EN-3 am Bildschirm: «erreicht» mit Hinweis auf die andere Messung, winziger Rest als Satz, 8 Sprachen', async ({ page }) => {
  test.setTimeout(150_000)
  await page.setViewportSize({ width: 320, height: 720 })
  const lauf = { protocol: { method: 'dynamometer' } }
  const rs = [mess(KG, 40, 0), ...[41, 44, 47, 49, 52].map((v, i) => mess(KG, v, 14 + i * 14, lauf))]
  const hinweise = new Set<string>()
  const knapp = new Set<string>()
  for (const locale of APP_LOCALES) {
    await zeige(page, rs, { [KG]: 50 }, { locale })
    await expect(page.getByTestId('goal-state')).toBeVisible()
    await expect(page.getByTestId('goal-variant')).toHaveCount(0)
    hinweise.add(await page.getByTestId('goal-other').innerText())
    await zeige(page, reihe(KG, [40, 49.996]), { [KG]: 50 }, { locale })
    knapp.add(await page.getByTestId('goal-state').innerText())
  }
  console.log([...hinweise, ...knapp].join(' | '))
  expect(hinweise.size).toBe(8)
  for (const satz of [...hinweise, ...knapp]) expect(satz).not.toMatch(/outlook|\{\{/)
  for (const satz of knapp) expect(satz).not.toMatch(/\d/)
})

test('Ziel setzen, ändern, entfernen: Dezimalsekunden bleiben, nach Neuladen ohne Netz da', async ({ page, context }) => {
  await zeige(page, reihe('swim_100m', [75, 71.4]), {})
  await page.getByRole('button', { name: 'Ziel setzen' }).click()
  await page.getByPlaceholder('min').fill('1')
  await page.getByPlaceholder('sek').fill('9,85')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(block(page)).toContainText('1:09,85')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await page.reload()
  await netz(context, false)
  await page.reload()
  await expect(block(page)).toContainText('1:09,85')
  await page.getByRole('button', { name: 'Ziel entfernen' }).click()
  await expect(page.getByRole('button', { name: 'Ziel setzen' })).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].profile.testGoals)).toEqual({})
  await netz(context, true)
})

test('axe: Zielblock und «Wie es weitergeht», hell und dunkel; Zielfeld mit Namen', async ({ page }) => {
  for (const dunkel of [false, true]) {
    await zeige(page, reihe('swim_100m', [75, 71.4]), { swim_100m: 70 }, { dunkel })
    await page.getByRole('button', { name: 'Ziel ändern' }).click()
    const funde = (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)
    expect(funde, dunkel ? 'dunkel' : 'hell').toEqual([])
  }
})

test('Breite bei doppelter Schrift: Ziel- und Ausblickblock ragen nicht heraus', async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 800 })
    await zeige(page, reihe(KG, [40, 41, 40, 41, 45.1]), { [KG]: 45 }, { locale: 'fr' })
    await page.addStyleTag({ content: 'html{font-size:200%!important}' })
    const breite = await page.evaluate(() => document.documentElement.scrollWidth)
    console.log(`BREITE ${width}: ${breite}`)
    const raus = await page.evaluate((w) => ['goal-certainty', 'outlook'].flatMap((id) => {
      const el = document.querySelector(`[data-testid="${id}"]`)
      return el ? [...el.parentElement!.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > w + 1).map((e) => e.outerHTML.slice(0, 90)) : ['fehlt']
    }), width)
    expect(raus).toEqual([])
  }
})
