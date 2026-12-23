import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { APP_LOCALES } from '../src/i18n/locales'
import { emptyData } from '../src/lib/store/schema'
import { resetState } from './helpers'
import { netz } from './ohneNetz'

/**
 * Unabhängige Abnahme: Das Leistungsprofil ist ohne Norm nie leer
 * (Betreiberentscheid 23.12.), geprüft mit keiner, einer, einer wertlosen und
 * einer Messung in zwei Tests, in 8 Sprachen bei 320 px.
 */
const mess = (slug: string, key: string, wert: number | null, tag: string) => ({
  id: `${slug}-${tag}`, testSlug: slug, performedAt: `${tag}T09:00:00.000Z`, createdAt: `${tag}T09:00:00.000Z`, values: wert == null ? {} : { [key]: wert }, metrics: {}, score: wert,
  bodyWeightKg: 70, ageYears: 30, sex: 'female', assessmentId: null, photo: null, notes: '', attempts: [], attemptSelection: null,
  protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] }, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' },
})
const FAELLE: Record<string, object[]> = {
  keine: [],
  eine: [mess('plank_hold', 'durationSeconds', 95, '2026-12-01')],
  'eine ohne Wert': [mess('plank_hold', 'durationSeconds', null, '2026-12-01')],
  'je eine in zwei Tests': [mess('plank_hold', 'durationSeconds', 95, '2026-12-01'), mess('pull_up_max_reps', 'reps', 7, '2026-12-02')],
}
async function lade(page: Page, results: object[], { locale = 'de', theme = 'dark', coach = false, person = {} } = {}) {
  await resetState(page)
  const d = emptyData()
  Object.assign(d.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'female', birthDate: '1996-03-01', disciplineId: 'judo', ...person })
  d.athletes[0].results = results as never
  if (coach) {
    d.role = 'coach'
    d.athletes.push({ ...d.athletes[0], id: 'zweiter', name: 'Beispiel Eins', isSelf: false })
    d.activeAthleteId = 'zweiter'
  }
  await page.evaluate(([x, l, t]) => { localStorage.setItem('kydon.data.v1', JSON.stringify(x)); localStorage.setItem('kydon.mode', 'guest'); localStorage.setItem('kydon.locale', l as string); localStorage.setItem('kydon.theme', t as string) }, [d, locale, theme] as const)
  await page.goto('/performance')
  await expect(page.getByTestId('bezugs-profil')).toBeVisible({ timeout: 15_000 })
}
/** Sichtbarer Inhalt mit Aussage und mindestens einem nächsten Schritt. */
async function gefuellt(page: Page, wo: string) {
  const panel = page.getByTestId('bezugs-profil')
  const s = await panel.innerText()
  expect(s.length, `${wo}: Text im Profil`).toBeGreaterThan(80)
  expect(s, `${wo}: Schlüsselname`).not.toMatch(/\b[a-z]+[A-Za-z]*\.[a-z]+[A-Za-z]*\.[A-Za-z]+|\{\{|undefined|NaN/)
  expect(await panel.locator('a[href]:visible, button:not([role=radio]):visible').count(), `${wo}: nächster Schritt`).toBeGreaterThan(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${wo}: Breite`).toBeLessThanOrEqual(0)
  return s
}

for (const [name, results] of Object.entries(FAELLE)) for (const theme of ['light', 'dark'])
  test(`${name}: gefüllt in 8 Sprachen bei 320 px, alle Ansichten, axe (${theme})`, async ({ page }) => {
    test.setTimeout(240_000)
    await page.setViewportSize({ width: 320, height: 720 })
    const texte = new Set<string>()
    for (const locale of APP_LOCALES) {
      await lade(page, results, { locale, theme })
      texte.add(await gefuellt(page, `${locale} Beginn`))
      // Der Einstieg selbst, nicht nur das leere Gerüst der Achsen.
      if (name === 'keine') await expect(page.getByTestId('bezug-einstieg')).toBeVisible()
      if (name === 'eine') await expect(page.getByTestId('bezug-erste-plank_hold')).toBeVisible()
      const wahl = page.getByTestId('bezugs-profil').getByRole('radio')
      for (let i = 0; i < await wahl.count(); i++) {
        await wahl.nth(i).click()
        const s = (await page.getByTestId('bezugs-profil').innerText()).replace(/\s+/g, ' ')
        expect(s.length, `${locale} Ansicht ${i}`).toBeGreaterThan(80)
      }
      const axe = await new AxeBuilder({ page }).include('main').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(axe.violations.map((v) => `${locale} ${v.id} ${v.nodes[0].target}`)).toEqual([])
    }
    expect(texte.size, 'jede Sprache eigener Text').toBe(APP_LOCALES.length)
  })

test('ohne Geburtsdatum, Geschlecht und Sportart ebenfalls gefüllt', async ({ page }) => {
  for (const r of [FAELLE.keine, FAELLE.eine]) {
    await lade(page, r, { person: { sex: null, birthDate: null, disciplineId: null } })
    await gefuellt(page, 'ohne Angaben')
  }
})
test('Trainer sieht bei einer Person ohne und mit einer Messung denselben Einstieg', async ({ page }) => {
  for (const r of [FAELLE.keine, FAELLE.eine]) {
    await lade(page, r, { coach: true })
    await gefuellt(page, 'Trainer')
  }
})
test('nach einer Messung nie «0 %», Rang, Stufe oder Schwäche', async ({ page }) => {
  await lade(page, FAELLE.eine)
  const s = await page.locator('main').innerText()
  expect(s).not.toMatch(/\b0 %|Perzentil \d|\bP\d|(?<![\p{L}])[Ss]chwächen?(?![\p{L}])|sehr gut|unterdurch/u)
})
test('Ziel und zweiter Termin lassen sich im Profil setzen, überstehen Neuladen ohne Netz und stehen danach unter «Ziele»', async ({ page, context }) => {
  await lade(page, FAELLE.eine)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  const erste = page.getByTestId('bezug-erste-plank_hold')
  await erste.getByRole('button', { name: 'Ziel setzen' }).click()
  const feld = erste.locator('input').first()
  const zahl = await erste.locator('input').count()
  await feld.fill(zahl > 1 ? '3' : '180')
  if (zahl > 1) await erste.locator('input').nth(1).fill('0')
  await erste.getByRole('button', { name: /Speichern|Übernehmen|Setzen/ }).first().click()
  const wochen = page.getByTestId('bezug-erste-plank_hold').locator('[data-testid^="retest-weeks-"]')
  await wochen.first().click()
  const gespeichert = () => page.evaluate(() => { const p = JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0]; return { ziel: p.profile.testGoals.plank_hold, abstand: p.profile.reminderIntervalDays.plank_hold, geplant: JSON.stringify(p).includes('"plank_hold"') } })
  await expect.poll(async () => (await gespeichert()).ziel).toBe(180)
  console.log(await gespeichert())
  await netz(context, false)
  try {
    await page.reload({ waitUntil: 'load' })
    const panel = page.getByTestId('bezugs-profil')
    await expect(panel).toBeVisible({ timeout: 15_000 })
    await panel.getByRole('radio', { name: 'Ziele' }).click()
    await expect(panel).toContainText(/3:00|180/)
    expect((await gespeichert()).ziel).toBe(180)
  } finally { await netz(context, true) }
})
