import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { APP_LOCALES } from '../src/i18n/locales'
import { emptyData } from '../src/lib/store/schema'
import { resetState } from './helpers'

/** Unabhängige Abnahme A20, P1 bis P8 und P10: eine Darstellung, eine Bezugsgrösse. */
const mess = (slug: string, key: string, wert: number, tag: string, extra = {}) => ({
  id: `${slug}-${tag}`, testSlug: slug, performedAt: `${tag}T09:00:00.000Z`, createdAt: `${tag}T09:00:00.000Z`, values: { [key]: wert }, metrics: extra, score: wert,
  bodyWeightKg: 75, ageYears: 26, sex: 'male', assessmentId: null, photo: null, notes: '', attempts: [], attemptSelection: null,
  protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] }, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
})
const reihe = (slug: string, key: string, werte: number[]) => werte.map((w, i) => mess(slug, key, w, `2026-${String(6 + i).padStart(2, '0')}-10`))
/** Klimmzüge klar besser, Plank klar schlechter, je fünf Messungen: beide Urteile aus der eigenen Schwankung. */
const RAUF = reihe('pull_up_max_reps', 'reps', [8, 9, 8, 9, 19])
const RUNTER = reihe('plank_hold', 'durationSeconds', [150, 152, 149, 151, 70])
async function lade(page: Page, results: object[], { goals = {}, locale = 'de', theme = 'dark', disciplineId = 'judo', coach = false } = {}) {
  await resetState(page)
  const d = emptyData()
  Object.assign(d.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '2000-03-01', disciplineId, testGoals: goals })
  d.athletes[0].results = results as never
  if (coach) {
    d.role = 'coach'
    Object.assign(d.athletes[0], { name: 'Beispiel Eins', isSelf: false })
    d.athletes.push({ ...d.athletes[0], id: 'zwei', name: 'Beispiel Zwei', results: [] })
  }
  await page.evaluate(([x, l, t]) => { localStorage.setItem('kydon.data.v1', JSON.stringify(x)); localStorage.setItem('kydon.mode', 'guest'); localStorage.setItem('kydon.locale', l as string); localStorage.setItem('kydon.theme', t as string) }, [d, locale, theme] as const)
}
const panel = (page: Page) => page.getByTestId('bezugs-profil')
const waehle = (page: Page, name: string) => panel(page).getByRole('radio', { name, exact: true }).click()

test('P1, P2, P3: jede Ansicht nennt genau ihre Bezugsgrösse und zeigt nichts aus einer anderen', async ({ page }) => {
  await lade(page, [...RAUF, ...RUNTER], { goals: { pull_up_max_reps: 25 } })
  await page.goto('/performance')
  const GEGEN = { Vergleich: 'Gegen eine belegte Vergleichsgruppe', Entwicklung: 'Gegen deinen eigenen Ausgangswert', Ziele: 'Gegen deine eigenen Ziele' }
  for (const [name, satz] of Object.entries(GEGEN)) {
    await waehle(page, name)
    const s = await panel(page).innerText()
    expect(s).toContain(satz)
    for (const andere of Object.values(GEGEN)) if (andere !== satz) expect(s).not.toContain(andere)
    expect(/% des Wegs/.test(s), `${name}: Zielanteil`).toBe(name === 'Ziele')
    expect(/ → /.test(s), `${name}: von … zu`).toBe(name === 'Entwicklung')
    if (name !== 'Vergleich') expect(s).not.toMatch(/Perzentil|\bP\d/)
    expect(await panel(page).locator('svg[role=img]').count(), `${name}: höchstens ein Netz`).toBeLessThanOrEqual(1)
  }
  await waehle(page, 'Entwicklung')
  await expect(panel(page).locator('svg[role=img]')).toHaveAttribute('aria-label', /Ausgangswert/)
  await waehle(page, 'Ziele')
  await expect(panel(page).locator('svg[role=img]')).toHaveAttribute('aria-label', /eigenen Ziel/)
})

test('P3: Bericht auf Papier trennt Entwicklung und Ziele und nennt beide Bezugsgrössen', async ({ page }) => {
  await lade(page, [...RAUF, ...RUNTER], { goals: { pull_up_max_reps: 25 } })
  await page.goto('/bericht')
  await page.emulateMedia({ media: 'print' })
  const e = page.getByTestId('bericht-entwicklung')
  const z = page.getByTestId('bericht-ziele')
  await expect(e).toContainText('Gegen deinen eigenen Ausgangswert')
  await expect(e).not.toContainText('% des Wegs')
  await expect(z).toContainText('Gegen deine eigenen Ziele')
  await expect(z).toContainText('% des Wegs')
  expect(await z.innerText()).not.toMatch(/besser|schlechter/)
})

test('P6, P7: 0 bis 3 Achsen, nie eine Fläche; schlechter, ungemessen und ohne Urteil sind ohne Farbe verschieden', async ({ page }) => {
  for (const [anzahl, r] of [[1, RUNTER], [2, [...RUNTER, ...RAUF]], [3, [...RUNTER, ...RAUF, ...reihe('cooper_12min', 'distanceM', [2400, 2410, 2405, 2415, 2900])]]] as const) {
    await lade(page, r as object[], { disciplineId: 'hyrox' })
    await page.goto('/performance')
    const netz = panel(page).locator('svg[role=img]')
    await expect(netz).toBeVisible()
    // Schraffur ist die einzige Fläche und gehört zu ungemessenen Achsen; keine verbindet zwei Werte.
    const f = await netz.evaluate((svg) => ({ poly: svg.querySelectorAll('polygon, polyline').length, pfade: [...svg.querySelectorAll('path')].filter((p) => !p.closest('defs, pattern')).map((p) => p.closest('g')?.getAttribute('data-kind')) }))
    expect(f.poly, `${anzahl} Tests`).toBe(0)
    expect(f.pfade.every((k) => k === 'missing'), `${anzahl} Tests: ${f.pfade}`).toBe(true)
    expect(f.pfade.length).toBeGreaterThan(0)
  }
  const s = await panel(page).innerText()
  expect(s).toContain('nicht gemessen')
  expect(s).toMatch(/schlechter|besser/)
  // Zeichen am Strahl, nicht nur Länge.
  expect((await panel(page).locator('g[data-kind=value] text').allTextContents()).join('')).toMatch(/[−+±]/)
})

test('P8: ohne Gruppe keine «Schwäche»; ein Rückschritt nennt den Messfehler, ein Ziel den Weg', async ({ page }) => {
  await lade(page, [...RAUF, ...RUNTER], { goals: { pull_up_max_reps: 25 } })
  for (const p of ['/performance', '/uebersicht', '/analyse', '/bericht', '/einseiter']) {
    await page.goto(p)
    await expect(page.locator('main').first()).toHaveText(/\S{3}/)
    await page.waitForTimeout(500)
    const zeilen = (await page.locator('main').first().innerText()).split('\n').filter((z) => /(?<!\p{L})(Schwächen?|Schwachstellen?|Defizite?)(?!\p{L})/u.test(z) && !/\b(kein|keine|nicht|noch)\b/i.test(z))
    expect(zeilen, p).toEqual([])
  }
  await page.goto('/performance')
  await expect(page.locator('main')).toContainText('Rückschritt über dem Messfehler')
})

test('P10: der Trainer sieht je Person dieselben Aussagen in derselben Bezugsgrösse wie die Person selbst', async ({ page }) => {
  await lade(page, [...RAUF, ...RUNTER], { goals: { pull_up_max_reps: 25 } })
  await page.goto('/performance')
  const lies = async () => (await panel(page).locator('[data-testid^="bezug-achse-"] > p:first-child').allInnerTexts()).map((x) => x.replace(/^\d+\.\s*/, '').replace(/\s+/g, ' ').trim())
  await waehle(page, 'Entwicklung')
  const selbst = await lies()
  await lade(page, [...RAUF, ...RUNTER], { goals: { pull_up_max_reps: 25 }, coach: true })
  await page.goto('/trainer/heatmap')
  await page.getByTestId('gruppen-bezug').getByRole('radio', { name: 'Entwicklung', exact: true }).click()
  const person = page.getByTestId('gruppe-person').filter({ hasText: 'Beispiel Eins' })
  const trainer = (await person.locator('dl > div').evaluateAll((xs) => xs.map((x) => { const y = x.cloneNode(true) as HTMLElement; y.querySelectorAll('[aria-hidden]').forEach((h) => h.remove()); return `${y.querySelector('dt')!.textContent} ${y.querySelector('dd')!.textContent}`.replace(/\s+/g, ' ').trim() })))
  expect(selbst.length).toBeGreaterThan(2)
  // Achsen, die KYDON noch nicht misst, heissen beim Athleten anders; verglichen wird jede mit Messung.
  const mitMessung = selbst.filter((x) => /Test|besser|schlechter|Messfehler|eine Messung/.test(x))
  expect(mitMessung.length).toBeGreaterThan(0)
  for (const x of mitMessung) expect(trainer, x).toContain(x)
  await expect(page.locator('main')).not.toContainText('Gegen deinen eigenen Ausgangswert')
})

test('PR-6: «Anforderung» steht nie als Zahl auf der Perzentilskala ohne Herkunft', async ({ page }) => {
  test.fail(true, 'Mangel PR-6: Netz und Tabelle auf /analyse, /sport/… und im Bericht zeigen KYDONs eigene Gewichte mal 100 als «Anforderung 90» neben dem Perzentil, ohne den Satz «Festlegung von KYDON, ohne Studienquelle»')
  await lade(page, RAUF)
  const treffer: string[] = []
  for (const p of ['/analyse', '/sport/judo', '/bericht']) {
    await page.goto(p)
    await page.getByRole('button', { name: /Tabelle/ }).first().click()
    const tab = page.locator('table').filter({ hasText: 'Anforderung' }).first()
    if (await tab.count() === 0) continue
    const zahl = (await tab.innerText()).match(/\t(100|90|70)\t/)
    const umfeld = await tab.locator('xpath=ancestor::*[self::section or @data-testid or contains(@class,"panel")][1]').innerText().catch(() => '')
    if (zahl && !/ohne Studienquelle/.test(umfeld)) treffer.push(`${p}: ${zahl[1]}`)
  }
  if (treffer.length) test.info().annotations.push({ type: 'Fundstellen', description: treffer.join(' | ') })
  console.log(treffer.join(' | '))
  expect(treffer).toEqual([])
})

for (const theme of ['light', 'dark'])
  test(`P1: alle Ansichten in 8 Sprachen bei 320 px mit Zeitreihe und Ziel, axe (${theme})`, async ({ page }) => {
    test.setTimeout(240_000)
    await page.setViewportSize({ width: 320, height: 720 })
    for (const locale of APP_LOCALES) {
      await lade(page, [...RAUF, ...RUNTER], { goals: { pull_up_max_reps: 25 }, locale, theme })
      await page.goto('/performance')
      const wahl = panel(page).getByRole('radio')
      await expect(wahl).toHaveCount(4)
      for (let i = 0; i < 4; i++) {
        await wahl.nth(i).click()
        const s = await panel(page).innerText()
        expect(s, `${locale} ${i}`).not.toMatch(/\b[a-z]{2,}[A-Za-z]*\.[a-z]{2,}[A-Za-z]*(\.[A-Za-z]+)?|\{\{|undefined|NaN/)
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${locale} ${i}`).toBeLessThanOrEqual(0)
        const axe = await new AxeBuilder({ page }).include('[data-testid=bezugs-profil]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
        expect(axe.violations.map((v) => `${locale} ${i} ${v.id}`)).toEqual([])
      }
    }
  })
