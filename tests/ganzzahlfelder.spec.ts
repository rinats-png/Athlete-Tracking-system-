import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { ADVICE_OFF_REASON, ADVICE_ON, openDemo, openGuest } from './helpers'

/**
 * Zahlenfelder für ganze Zahlen. Mit type="number" fiel ein Komma je nach Browser still weg, aus «7,5» wurde 75.
 * Jetzt bleibt die Eingabe stehen, wird am Feld gemeldet, nicht gerundet und nicht gespeichert.
 * Getippt wird Taste für Taste, nie mit fill().
 */
const DATA = 'kydon.data.v1'
const WHOLE = 'Nur ganze Zahlen'
const PLAN_ON = ['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? '')

async function type(page: Page, testId: string, keys: string) {
  const field = page.getByTestId(testId).first()
  await field.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('Backspace')
  for (const key of keys) await page.keyboard.press(key)
  return field
}
const store = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), DATA)

test('nirgends steht wieder type="number"', () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.(tsx?|html)$/.test(e.name) ? [join(dir, e.name)] : []))
  const hits = [...files('src'), ...files('landing/src'), 'index.html', 'landing/index.html'].filter((f) => {
    const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    return /\btype\s*[=:]\s*\{?\s*["'`]number["'`]/.test(code) && /<input|<Input|InputHTML/.test(code)
  })
  expect(hits, 'Bitte CheckedNumberInput oder DecimalInput verwenden').toEqual([])
})

test('Uhr: «7,5» Runden bleibt stehen, wird gemeldet und startet nicht', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/uhr', { waitUntil: 'domcontentloaded' })
  const field = await type(page, 'clock-rounds', '7,5')
  await expect(field).toHaveValue('7,5')
  await expect(page.getByTestId('clock-setup').getByText(WHOLE)).toBeVisible()
  await expect(page.getByTestId('clock-start')).toBeDisabled()
  await type(page, 'clock-rounds', '')
  await expect(page.getByTestId('clock-setup').getByText('Pflichtfeld')).toBeVisible()
  await type(page, 'clock-rounds', '7')
  await expect(page.getByTestId('clock-start')).toBeEnabled()
})

test('Lauf: «7,5» Wiederholungen startet nicht, freier Lauf bleibt möglich', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/lauf', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('run-mode-intervals').click()
  const field = await type(page, 'run-reps', '7,5')
  await expect(field).toHaveValue('7,5')
  await expect(page.getByTestId('run-setup').getByText(WHOLE)).toBeVisible()
  await expect(page.getByTestId('run-start')).toBeDisabled()
  await page.getByTestId('run-mode-free').click()
  await expect(page.getByTestId('run-start')).toBeEnabled()
})

test('Trainingslog: Satz mit «7,5» Sekunden wird gemeldet und nicht gespeichert', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/start', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('start-log').click()
  const editor = page.getByTestId('workout-editor')
  await editor.waitFor()
  await page.getByRole('searchbox').first().fill('Plank')
  await page.getByRole('option').first().click()
  await page.getByTestId('set-mode-time').first().click()
  const save = editor.getByRole('button', { name: 'Speichern' })
  const field = await type(page, 'set-time', '7,5')
  await expect(field).toHaveValue('7,5')
  await expect(editor.getByText(WHOLE)).toBeVisible()
  await expect(save).toBeDisabled()
  // Leeren darf keine 1 einsetzen: aus 45 wurde sonst 145.
  await type(page, 'set-time', '45')
  await expect(field).toHaveValue('45')
  await save.click()
  await expect.poll(async () => (await store(page)).athletes[0].workouts[0]?.exercises[0].sets[0].durationS).toBe(45)
})

test('Testtag: Stationszeit «7,5» wird gemeldet, nicht als 75 übernommen', async ({ page }) => {
  await openDemo(page)
  await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)!); s.role = 'coach'; localStorage.setItem(k, JSON.stringify(s)) }, DATA)
  await page.goto('/trainer/testtag', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Testtag anlegen' }).click()
  await page.getByLabel('Batterie').selectOption({ label: 'Allgemeine Fitness' })
  const field = await type(page, 'testday-station-minutes', '7,5')
  await expect(field).toHaveValue('7,5')
  await expect(page.getByText(WHOLE)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Anlegen', exact: true })).toBeDisabled()
})

test('Testtag: unmögliche Temperatur wird gemeldet und kostet den Testtag beim Neuladen nicht', async ({ page }) => {
  await openDemo(page)
  await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)!); s.role = 'coach'; localStorage.setItem(k, JSON.stringify(s)) }, DATA)
  await page.goto('/trainer/testtag', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Testtag anlegen' }).click()
  await page.getByLabel('Batterie').selectOption({ label: 'Allgemeine Fitness' })
  await page.getByRole('button', { name: 'Anlegen', exact: true }).click()
  await page.getByRole('link', { name: 'Öffnen' }).first().click()
  const field = page.getByLabel(/Temperatur/)
  await field.focus()
  for (const key of '215') await page.keyboard.press(key)
  await page.keyboard.press('Tab')
  await expect(field).toHaveValue('215')
  await expect(page.getByText('Höchstens 55 °C')).toBeVisible()
  await expect.poll(async () => (await store(page)).testDays[0].conditions.temperatureC).toBe(null)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByLabel(/Temperatur/)).toBeVisible()
  expect((await store(page)).testDays).toHaveLength(1)
})

test('Profil: Einheiten pro Woche nehmen «2,5» wie die Einrichtung', async ({ page }) => {
  await openGuest(page)
  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const field = page.getByRole('spinbutton', { name: /Einheiten pro Woche/ })
  await field.focus()
  await page.keyboard.press('ControlOrMeta+a')
  for (const key of '2,5') await page.keyboard.press(key)
  await expect(field).toHaveValue('2,5')
  await expect.poll(async () => (await store(page)).athletes[0].profile.sessionsPerWeek).toBe(2.5)
})

test('Eigener Plan: Minuten, Wochen und Sätze mit Komma werden nicht übernommen', async ({ page }) => {
  test.skip(!PLAN_ON, 'Trainingsbereich in diesem Bau aus')
  await openGuest(page)
  await page.goto('/plan/eigen', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('own-name').fill('Mein Plan')
  await type(page, 'own-weeks', '1,5')
  await expect(page.getByText(WHOLE)).toBeVisible()
  await expect(page.getByTestId('own-create-button')).toBeDisabled()
  await type(page, 'own-weeks', '4')
  await page.getByTestId('own-create-button').click()
  const minutes = await type(page, 'own-minutes', '7,5')
  await expect(minutes).toHaveValue('7,5')
  await expect(page.getByTestId('own-add').getByText(WHOLE)).toBeVisible()
  await expect(page.getByTestId('own-add-button')).toBeDisabled()
  await type(page, 'own-minutes', '45')
  await page.getByTestId('own-add-button').click()
  await expect.poll(async () => (await store(page)).athletes[0].trainingBlocks[0].sessions.map((s: { plannedDurationMin: number }) => s.plannedDurationMin)).toEqual([45])
})

const seed = (page: Page) =>
  page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const now = new Date().toISOString()
    const today = new Date()
    const wd = ((today.getUTCDay() + 6) % 7) + 1
    const monday = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - (wd - 1))).toISOString().slice(0, 10)
    data.athletes[0].profile.maxHr = 190
    data.athletes[0].trainingBlocks = [{ id: 'b', name: '', family: 'combat_grappling', disciplineId: 'judo', phase: 'BUILD', startDay: monday, weeks: 6, retestMetrics: [], templateId: null, eventDay: null, completions: [], status: 'active', createdAt: now, updatedAt: now,
      sessions: [{ id: 's1', day: wd, weekFrom: 1, weekTo: null, kind: 'rule', title: '', note: '', ruleId: 'vo2_4x4', ruleVersion: '1.0.0', primaryIntent: 'VO2MAX', evidenceStrength: 'HIGH', evidenceSpecificity: 'EXTRAPOLATED', plannedDurationMin: 25, highIntensity: true, blocks: [{ type: 'interval', modality: 'mixed', repetitions: 4, workSeconds: 240, recoverySeconds: 180, intensity: { type: 'hr_percent_max', min: 90, max: 95 } }], retestMetric: 'countermovement_jump', coachModified: false, coachModificationReason: null, removed: false }] }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })

test('Player: Puls und Minuten mit Komma zählen nicht, auch nicht die gemessene Dauer an ihrer Stelle', async ({ page }) => {
  test.skip(!PLAN_ON, 'Trainingsbereich in diesem Bau aus')
  await openDemo(page)
  await seed(page)
  await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('player-toggle').click()
  await page.getByTestId('player-stage-close').click()
  const pulse = await type(page, 'hr-manual', '15,5')
  await expect(pulse).toHaveValue('15,5')
  await page.getByTestId('hr-manual-add').click()
  await expect(page.getByTestId('hr-error')).toBeVisible()
  await expect(page.getByTestId('hr-bpm')).toHaveText('–')
  for (const keys of ['7,5', '1.2.3']) {
    const minutes = await type(page, 'player-minutes', keys)
    await expect(minutes).toHaveValue(keys)
    await expect(page.getByTestId('player-minutes-problem')).toHaveText('Dauer in ganzen Minuten von 1 bis 600 eintragen.')
  }
  await type(page, 'player-minutes', '7')
  await expect(page.getByTestId('player-minutes-problem')).toHaveCount(0)
})

test('Höchstalter: «14,5» gilt nicht und bleibt gemeldet stehen', async ({ page }) => {
  test.skip(!ADVICE_ON, ADVICE_OFF_REASON)
  await openDemo(page)
  await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)!); s.athletes[0].profile.disciplineId = 'hyrox'; localStorage.setItem(k, JSON.stringify(s)); localStorage.removeItem('kydon.coachMaxAge.v1') }, DATA)
  await page.goto('/plan/pruefung', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('coach-maxage-open').click()
  await page.getByTestId('maxage-default-toggle').click()
  const field = await type(page, 'maxage-default-input', '14,5')
  await page.keyboard.press('Enter')
  await expect(field).toHaveValue('14,5')
  await expect(page.getByTestId('maxage-sheet').getByText(WHOLE)).toBeVisible()
  await expect(page.getByTestId('maxage-default-toggle')).toContainText('120 Tage')
})

// Fremde Zeichen fielen beim Tippen still weg: aus «1'5» wurde 15, aus «8x5» 85.
test('Trainingslog: Gewicht «8x5» wird gemeldet und hält das Speichern auf', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/start', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('start-log').click()
  const editor = page.getByTestId('workout-editor')
  await editor.waitFor()
  await page.getByRole('searchbox').first().fill('Kniebeuge')
  await page.getByRole('option').first().click()
  const field = editor.getByRole('spinbutton', { name: /Gewicht/ }).first()
  await field.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('8x5')
  await expect(field).toHaveValue('8x5')
  await expect(editor.getByRole('alert').filter({ hasText: 'Keine eindeutige Zahl' })).toBeVisible()
  await expect(editor.getByRole('button', { name: 'Speichern' })).toBeDisabled()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('85')
  await expect(editor.getByRole('button', { name: 'Speichern' })).toBeEnabled()
})

test('Einzeltest: Zugzahl «4o» geht nicht still verloren', async ({ page }) => {
  await openGuest(page)
  await page.goto('/tests/swim_100m_backstroke', { waitUntil: 'domcontentloaded' })
  const form = page.locator('#ergebnis-erfassen')
  await form.getByRole('spinbutton').nth(1).waitFor()
  await form.getByRole('spinbutton').nth(0).fill('1')
  await form.getByRole('spinbutton').nth(1).fill('20')
  await page.getByLabel(/Bahnlänge|Beckenlänge/).fill('25')
  const strokes = page.getByLabel('Zugzahl')
  await strokes.focus()
  await page.keyboard.type('4o')
  await expect(strokes).toHaveValue('4o')
  await expect(form.getByRole('alert').filter({ hasText: 'Keine eindeutige Zahl' })).toBeVisible()
  await page.getByRole('button', { name: /speichern/i }).last().click()
  await expect(strokes).toBeFocused()
  const count = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).athletes[0].results.length, DATA)
  expect(await count()).toBe(0)
  await strokes.fill('40')
  await page.getByRole('button', { name: /speichern/i }).last().click()
  await expect.poll(count).toBe(1)
})
