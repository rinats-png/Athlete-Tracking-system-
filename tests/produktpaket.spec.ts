import { expect, test, type Page } from '@playwright/test'
import { paceHint, paceLimit } from '../src/domain/paceGuide'
import { openDemo, openGuest } from './helpers'

/**
 * Ergänzungspaket Produktverbesserung: je Abnahmefall ein Prüffall gegen die
 * App (Zuordnung und Stand: docs/sprint/PRODUKTPAKET.md).
 */

test.describe('K04: Zielart und Richtungsansage (Fachlogik)', () => {
  test('Obergrenze fordert nie zum Beschleunigen auf; ohne Signal oder Zielart keine Ansage', () => {
    const cap = paceLimit('cap', 360)
    expect(paceHint(cap, 390, true)).toBeNull()
    expect(paceHint(cap, 330, true)).toBe('slower')
    expect(paceHint(cap, 359, true)).toBeNull()
    expect(paceHint(cap, 330, false)).toBeNull()
    expect(paceHint(cap, null, true)).toBeNull()
    expect(paceHint(paceLimit(undefined, 360), 330, true)).toBeNull()
    expect(paceHint(paceLimit('floor', 360), 390, true)).toBe('faster')
    expect(paceHint(paceLimit('floor', 360), 330, true)).toBeNull()
    expect(paceHint(paceLimit('range', 330, 390), 300, true)).toBe('slower')
    expect(paceHint(paceLimit('range', 330, 390), 420, true)).toBe('faster')
    expect(paceHint(paceLimit('range', 330, 390), 360, true)).toBeNull()
    expect(paceLimit('range', 360, 330)).toBeNull()
  })
})

/** Freie Krafteinheit mit einer Übung, Karte offen. `restS`: Satzpause des Geräts. */
async function freeStrength(page: Page, restS?: number) {
  await openDemo(page)
  if (restS != null) await page.evaluate((s) => localStorage.setItem('kydon.workout.restS', String(s)), restS)
  await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('free-name')).not.toHaveValue('')
  await page.getByTestId('free-search').fill('Goblet')
  await page.getByTestId('free-add-EX_KB_082_GOBLET_SQUAT').click()
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-stage-close').click()
  await page.getByTestId('setlog-focus-reps').fill('8')
}

const workouts = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0].workouts ?? []).length as number)

test.describe('K02: Wiederaufnahme und Pausenuhr', () => {
  test('K02.1: 90 s Pause, 40 s gesperrt → etwa 50 s übrig, auch nach Neuladen', async ({ page }) => {
    await page.clock.install()
    await freeStrength(page)
    await page.getByTestId('setlog-done-set').click()
    await expect(page.getByTestId('rest-clock')).toBeVisible()
    await page.clock.fastForward(40_000)
    await expect(page.getByTestId('rest-clock')).toHaveText(/^0:(50|49|48)$/)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('rest-clock')).toHaveText(/^0:(50|49|48|47|46)$/)
  })

  test('K02.2: nach Ablauf zurück → Ring weg, sichtbarer Hinweis, kein zweites Mal', async ({ page }) => {
    await page.clock.install()
    await freeStrength(page)
    await page.getByTestId('setlog-done-set').click()
    await expect(page.getByTestId('setlog-rest')).toBeVisible()
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await page.clock.fastForward(300_000)
    await page.getByTestId('active-workout-back').click()
    await expect(page.getByTestId('setlog-rest-over')).toBeVisible()
    await expect(page.getByTestId('setlog-rest')).toHaveCount(0)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('free-player')).toBeVisible()
    await expect(page.getByTestId('setlog-rest-over')).toHaveCount(0)
    await expect(page.getByTestId('setlog-rest')).toHaveCount(0)
  })

  test('K02.3: zweiter Tab schreibt erst nach Übernahme; genau ein Abschluss', async ({ page, context }) => {
    await freeStrength(page, 0)
    await page.getByTestId('setlog-done-set').click()
    await expect(page.getByTestId('setlog-count')).toContainText('1')
    const before = await workouts(page)
    const second = await context.newPage()
    await second.goto('/plan/frei', { waitUntil: 'domcontentloaded' })
    await expect(second.getByTestId('other-window')).toBeVisible()
    await expect(second.getByTestId('free-player')).toHaveCount(0)
    await second.getByTestId('other-window-take').click()
    await expect(second.getByTestId('setlog-count')).toContainText('1')
    await expect(page.getByTestId('other-window')).toBeVisible()
    await expect(page.getByTestId('free-player')).toHaveCount(0)
    await second.getByTestId('free-rpe-7').click()
    await second.getByTestId('free-save').click()
    await expect(second).toHaveURL(/\/plan\/fertig$/)
    // Das verdrängte Fenster bietet nichts zum Speichern an und beginnt keine neue Einheit.
    await expect(page.getByTestId('other-window')).toBeVisible()
    await expect(page.getByTestId('other-window-take')).toHaveCount(0)
    await expect.poll(() => workouts(second)).toBe(before + 1)
    expect(await second.evaluate(() => localStorage.getItem('kydon.workout.active.v1'))).toBeNull()
  })
})

test.describe('K03: schnelles Protokoll', () => {
  // K03.1 (einmal tippen, Pause beginnt): tests/workout.spec.ts «Kraft frei».
  test('K03.2: Doppeltipp bucht ohne Pause nur einen Satz', async ({ page }) => {
    await freeStrength(page, 0)
    await page.getByTestId('setlog-done-set').dblclick()
    await expect(page.getByTestId('setlog-count')).toHaveText('1')
  })

  test('K03.2: Doppeltipp überspringt die Pause nicht', async ({ page }) => {
    await freeStrength(page)
    await page.getByTestId('setlog-done-set').dblclick()
    await expect(page.getByTestId('setlog-rest')).toBeVisible()
  })

  test('K03.2: zweimal Berühren kurz hintereinander bucht nur einen Satz', async ({ page }) => {
    await freeStrength(page, 0)
    const box = await page.getByTestId('setlog-done-set').boundingBox()
    if (!box) throw new Error('Taste nicht sichtbar')
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await expect(page.getByTestId('setlog-count')).toHaveText('1')
  })

  test('K03.3: getippte Werte bleiben über Bildschirmwechsel und Neuladen', async ({ page }) => {
    await freeStrength(page)
    await page.getByTestId('setlog-focus-weightKg').fill('37,5')
    await page.getByTestId('setlog-focus-reps').fill('11')
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('active-workout-back').click()
    await expect(page.getByTestId('setlog-focus-weightKg')).toHaveValue('37,5')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('setlog-focus-reps')).toHaveValue('11')
  })
})

/** Freien Lauf starten und `seconds` später 210 m weiter nördlich melden. */
async function runAt(page: Page, query: string, seconds: number) {
  const context = page.context()
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 48.1, longitude: 11.5, accuracy: 5 })
  await page.clock.install()
  await openDemo(page)
  await page.goto(`/plan/lauf${query}`, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('run-start').click()
  await expect(page.getByTestId('run-gps')).toContainText(/gut/i)
  await page.clock.fastForward(seconds * 1000)
  await context.setGeolocation({ latitude: 48.1 + 210 / 111_195, longitude: 11.5, accuracy: 5 })
  await expect(page.getByTestId('run-distance').or(page.getByTestId('run-pace'))).toBeVisible()
  await page.clock.runFor(1000)
}

test.describe('K04: Ansage im Lauf', () => {
  test('K04.1: höchstens 6:00/km, Ist 6:30 → keine Aufforderung', async ({ page }) => {
    await runAt(page, '?pace=360&paceKind=cap', 82)
    await expect(page.getByTestId('run-pace')).toHaveText(/6:[23]\d/)
    await expect(page.getByTestId('run-pace-hint')).toHaveCount(0)
  })

  test('K04.2: Ist 5:30 → langsamer', async ({ page }) => {
    await runAt(page, '?pace=360&paceKind=cap', 69)
    await expect(page.getByTestId('run-pace')).toHaveText(/5:[23]\d/)
    await expect(page.getByTestId('run-pace-hint')).toContainText('Langsamer')
  })

  test('K04.3: Pace ohne Zielart (älterer Stand) → keine Richtungsansage', async ({ page }) => {
    await runAt(page, '?pace=360', 69)
    await expect(page.getByTestId('run-pace')).toHaveText(/5:[23]\d/)
    await expect(page.getByTestId('run-pace-hint')).toHaveCount(0)
  })
})

test.describe('K05: Zugang', () => {
  test('K05.1: die Planvorschau nennt vor der Einrichtung, wie viele Wochen ohne Kauf sind', async ({ page }) => {
    test.skip(!['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? ''), 'Trainingsbereich in diesem Bau aus')
    await openDemo(page)
    await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      data.athletes[0].profile.disciplineId = 'judo'
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
      localStorage.setItem('kydon.billing.mode', 'on')
    })
    await page.goto('/plan/neu', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('plan-access')).toContainText(/Alle \d+ Wochen/)
    await expect(page.getByTestId('plan-access').getByRole('link')).toHaveAttribute('href', '/preise')
  })

  test('K05.2: ohne je gelesenen Tarif keine Gratiszusage', async ({ page }) => {
    await openGuest(page)
    await page.evaluate(() => localStorage.setItem('kydon.billing.mode', 'on'))
    await page.goto('/preise', { waitUntil: 'domcontentloaded' })
    const status = page.getByTestId('billing-status')
    await expect(status).toContainText('noch nicht bestätigt')
    await expect(status).not.toContainText('kostenlos')
  })

  test('K05.3: nach Ablauf bleiben Verlauf, Daten und Export', async ({ page }) => {
    await freeStrength(page, 0)
    await page.getByTestId('setlog-done-set').click()
    await page.getByTestId('free-rpe-7').click()
    await page.getByTestId('free-save').click()
    await expect(page).toHaveURL(/\/plan\/fertig$/)
    const before = await workouts(page)
    await page.evaluate(() => {
      localStorage.setItem('kydon.billing.mode', 'on')
      localStorage.setItem('kydon.billing.v1', JSON.stringify({ entitlements: [{ product: 'athlete_plus', status: 'canceled', currentPeriodEnd: '2020-01-01T00:00:00Z' }], coachGrant: false, checkedAt: '2020-01-02T00:00:00Z' }))
    })
    await page.goto('/training', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('gate-trainingLog')).toBeVisible()
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('gate-history')).toHaveCount(0)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: /Export/ }).first().click()
    const file = await (await download).createReadStream()
    const chunks: Buffer[] = []
    for await (const chunk of file) chunks.push(chunk as Buffer)
    expect(Buffer.concat(chunks).toString('utf-8')).toContain('Goblet Squat')
    expect(await workouts(page)).toBe(before)
  })
})
