import { expect, test, type Page } from '@playwright/test'
import { emptyData } from '../src/lib/store/schema'
import { resetState } from './helpers'
test.use({ serviceWorkers: 'block' })
const vor = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString()
const css = (id: string, n: number, values: Record<string, number>, pace: number) => ({ id, testSlug: 'swim_css_test', performedAt: vor(n), createdAt: vor(n), values, metrics: { css_pace_s_100m: pace }, score: pace, bodyWeightKg: 80, ageYears: 30, sex: 'male', assessmentId: null, photo: null, notes: '', attempts: [], attemptSelection: null, protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] }, context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' } })
const ENTFALLEN = css('a', 5, { time400S: 300, time200S: 160 }, 70)
const OHNE = css('b', 5, { time400S: 340 }, 70)
async function lade(page: Page, results: object[], coach = false, locale = 'de') {
  await resetState(page)
  const d = emptyData()
  Object.assign(d.athletes[0].profile, { onboardingCompletedAt: '2026-01-01T00:00:00.000Z', sex: 'male', birthDate: '1996-01-10', disciplineId: 'pool_swimming' })
  d.athletes[0].results = results as never
  if (coach) { d.role = 'coach'; d.athletes.push({ ...d.athletes[0], id: 'zweiter', name: 'Beispiel Eins', isSelf: false }); d.activeAthleteId = 'zweiter' }
  await page.evaluate(([x, l]) => { localStorage.setItem('kydon.data.v1', JSON.stringify(x)); localStorage.setItem('kydon.mode', 'guest'); localStorage.setItem('kydon.locale', l as string) }, [d, locale] as const)
}
async function text(page: Page, pfad: string) {
  await page.goto(pfad, { waitUntil: 'load' })
  await expect(page.locator('main').first()).toHaveText(/\S{3}/, { timeout: 15_000 })
  await page.waitForTimeout(300)
  return page.locator('main').first().innerText()
}
/**
 * Gegenprüfung R3-4 bis R3-7: Eine gespeicherte Messung, deren Wert entfallen
 * ist oder der eine Pflichtangabe fehlt, darf nirgends als «nie gemessen» gelten.
 */
const NIE = /(es liegt|liegt) (noch )?keine Messung|noch keine Messung vor|Noch kein Verlauf|Noch keine (Ergebnisse|Messung)/
for (const [name, r, id] of [['entfallen', ENTFALLEN, 'a'], ['ohne Pflichtangabe', OHNE, 'b']] as const) {
  test(`${name}: Verlauf, Testseite, Heute und Ergebnis nennen sie, die Speicherung bleibt`, async ({ page }) => {
    test.setTimeout(90_000)
    await lade(page, [r])
    for (const p of ['/', '/heute', '/verlauf', '/verlauf/werte', '/tests/swim_css_test', '/tests/swim_css_test/details', `/ergebnis/${id}`]) expect(await text(page, p), p).not.toMatch(NIE)
    await page.goto('/verlauf')
    // Ohne Wert als Zeile mit Grund, mit Wert als Wert samt Vorbehalt.
    if (r === ENTFALLEN) await expect(page.locator('a[href="/ergebnis/a"]').first()).toBeVisible()
    else await expect(page.locator('main')).toContainText('Eine Pflichtangabe fehlt')
    const v = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results[0].values)
    expect(v).toEqual(r.values)
  })
  test(`${name}: kein Bildschirm nennt ihre Fähigkeit «nicht gemessen»`, async ({ page }) => {
    test.fail(true, 'Mangel K3-1: Übersicht, Analyse, Bericht oder Hinweise sagen «Ausdauer ist noch nicht gemessen» beziehungsweise «Zu dieser Achse gibt es noch keine Messung», obwohl eine Messung gespeichert ist')
    test.setTimeout(90_000)
    await lade(page, [r])
    const treffer: string[] = []
    for (const p of ['/uebersicht', '/analyse', '/bericht', '/hinweise']) for (const z of (await text(page, p)).split('\n')) if (/Ausdauer ist noch nicht gemessen|[Nn](och n)?icht gemessen[^.]*: [^.]*Ausdauer/.test(z)) treffer.push(`${p}: ${z.slice(0, 120)}`)
    expect(treffer).toEqual([])
  })
  test(`${name}: der Gruppenbericht behauptet nicht, es liege keine Messung vor`, async ({ page }) => {
    test.fail(true, 'Mangel K3-1: «Für diese Achse liegt in der Gruppe keine Messung vor» bei gespeicherter Messung ohne Wert oder ohne Vergleich')
    await lade(page, [r], true)
    const zeile = (await text(page, '/trainer/gruppenbericht')).split('\n').find((z) => /^Ausdauer\t/.test(z))!
    expect(zeile).not.toContain('keine Messung')
  })
}
test('Zeitraumfilter: gemischter Bestand, ausserhalb und innerhalb', async ({ page }) => {
  await lade(page, [css('c', 120, { time400S: 340, time200S: 160 }, 90), css('d', 90, { time400S: 330, time200S: 158 }, 86), ENTFALLEN, css('e', 3, { time400S: 341 }, 70)])
  const ganz = await text(page, '/verlauf')
  expect(ganz).toMatch(/1 Messung hat nach heutiger Regel keinen Wert/)
  expect(ganz).toMatch(/Eine Pflichtangabe fehlt/)
  await page.getByRole('radio', { name: /^1 M/ }).or(page.getByRole('button', { name: /^1 M/ })).first().click()
  const karte = page.getByTestId('history-trend')
  await expect(karte.locator('a[href="/ergebnis/a"]')).toBeVisible()
  await expect(karte.locator('a[href="/ergebnis/e"]')).toBeVisible()
  await expect(karte.locator('a[href="/ergebnis/c"]')).toHaveCount(0)
})
test('wirklich nie gemessen: dort steht weiter, dass keine Messung vorliegt', async ({ page }) => {
  await lade(page, [])
  expect(await text(page, '/tests/swim_css_test/details')).toMatch(/keine Messung/)
})
