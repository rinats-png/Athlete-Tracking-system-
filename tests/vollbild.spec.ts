import { expect, test, type Locator, type Page } from '@playwright/test'
import { openDemo, uhr20zu10 } from './helpers'

/**
 * Vollbild-Workout (docs/vollbild-workout.md, Entscheidung 27.10.2026:
 * Ansatz A + C, mit Querformat und Sperre): die Uhr dominiert, Beenden nur
 * durch Gedrückthalten, danach «Ergebnis eintragen» mit Runden, Wdh, Strecke.
 */

const athlete = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0])

/**
 * Abläufe mit Bedienung laufen hochkant: im Querformat zeigt die Bühne
 * absichtlich nur Phase und Zahl (eigener Fall «Querformat» unten). Im
 * Querformat-Profil wird das Gerät daher für diese Abläufe gedreht.
 */
async function upright(page: Page) {
  const v = page.viewportSize()
  if (v && v.width > v.height) await page.setViewportSize({ width: v.height, height: v.width })
}

/** Die Bühne liegt direkt unter <body> und füllt den sichtbaren Bereich ganz. */
async function coversViewport(page: Page, testId: string) {
  const stage = page.getByTestId(testId)
  expect(await stage.evaluate((el) => el.parentElement === document.body)).toBe(true)
  const box = (await stage.boundingBox())!
  const v = page.viewportSize()!
  expect(box.x).toBe(0)
  expect(box.y).toBe(0)
  expect(Math.round(box.width)).toBe(v.width)
  expect(Math.round(box.height)).toBe(v.height)
}

/** Echtes Gedrückthalten mit der Maus (Zeiger runter, warten, los). */
async function hold(page: Page, target: Locator, ms = 1200) {
  const box = await target.boundingBox()
  if (!box) throw new Error('nicht sichtbar')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(ms)
  await page.mouse.up()
}

test.describe('Vollbild-Workout', () => {
  test('Rundenuhr: Kennzahlen, Sperre, +10 s, kurzer Tipp beendet nicht, Gedrückthalten schon → Ergebnis mit Runden und Wdh', async ({ page }) => {
    await upright(page)
    await openDemo(page)
    await page.goto('/plan/uhr', { waitUntil: 'domcontentloaded' })
    await uhr20zu10(page)
    await page.getByTestId('clock-start').click()
    await page.getByTestId('clock-skip').click()
    await expect(page.getByTestId('clock-run')).toHaveAttribute('data-phase', /work|warn/)
    await coversViewport(page, 'clock-run')
    await expect(page.getByTestId('clock-chip-round')).toContainText('1/8')
    await expect(page.getByTestId('clock-then')).toContainText('0:10')
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/vollbild-uhr.png` })

    // Sperre: der Pausenknopf ist nicht erreichbar, bis entsperrt ist.
    await page.getByTestId('stage-lock-btn').click()
    await expect(page.getByTestId('stage-lock')).toBeVisible()
    await page.getByTestId('clock-pause').click({ force: true, timeout: 2000 }).catch(() => {})
    await expect(page.getByTestId('clock-paused')).toHaveCount(0)
    await hold(page, page.getByTestId('stage-unlock'))
    await expect(page.getByTestId('stage-lock')).toHaveCount(0)

    // Ein kurzer Tipp auf «Beenden» tut nichts.
    await page.getByTestId('clock-finish-hold').click()
    await expect(page.getByTestId('finish-sheet')).toHaveCount(0)
    await page.getByTestId('clock-rewind').click()
    await hold(page, page.getByTestId('clock-finish-hold'))
    await expect(page.getByTestId('finish-sheet')).toBeVisible()
    await expect(page.getByTestId('finish-measured-rounds')).toBeVisible()
    await expect(page.getByTestId('finish-rounds')).toHaveValue('0')
    await page.getByTestId('finish-plus-rounds').click()
    // Die Vorlage «Tabata» fragt Wiederholungen je Runde ab.
    await page.getByTestId('finish-repsPerRound').fill('12')
    await page.getByTestId('finish-note').fill('Burpees')
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/vollbild-ergebnis.png` })
    await page.getByTestId('finish-rpe-8').click()
    await page.getByTestId('finish-save').click()
    await expect(page.getByTestId('summary-rounds')).toContainText('1')
    await expect(page.getByTestId('summary-reps')).toContainText('12')
    const a = await athlete(page)
    const today = new Date().toISOString().slice(0, 10)
    const session = a.diary.find((d: { day: string }) => d.day === today).sessions.at(-1)
    expect(session).toMatchObject({ rpe: 8, rounds: 1, reps: 12 })
    expect(session.note).toContain('Burpees')
  })

  test('Querformat: Phase, Zahl, verstrichene Zeit und die drei Tasten', async ({ page }) => {
    await openDemo(page)
    await page.goto('/plan/uhr', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('clock-start').click()
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(page.getByTestId('clock-time')).toBeVisible()
    await expect(page.getByTestId('clock-phase')).toBeVisible()
    // Entscheidung zur Nachprüfung 17B (102): Zeit, Pause, Weiter und Beenden bleiben auch quer erreichbar.
    for (const id of ['clock-elapsed-quer', 'clock-pause', 'clock-skip', 'clock-finish-hold']) await expect(page.getByTestId(id), id).toBeInViewport({ ratio: 1 })
    await expect(page.getByTestId('clock-rewind')).toBeHidden()
    await expect(page.getByTestId('clock-chip-round')).toBeHidden()
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/vollbild-quer.png` })
  })

  test('Kraft: Start → Vollbild, Satz fertig → Pause mit Laufzeit → nächster Satz im Vollbild, übersteht Neuladen, ✕ zurück zur Karte', async ({ page }) => {
    await upright(page)
    await openDemo(page)
    await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('free-search').fill('Goblet')
    await page.getByTestId('free-add-EX_KB_082_GOBLET_SQUAT').click()
    await page.getByTestId('free-build-start').click()
    // Kraft startet im Vollbild (docs/training-starten.md, A4); die Karte ist der Weg zum Bearbeiten.
    await expect(page.getByTestId('setlog-stage')).toBeVisible()
    await expect(page.getByTestId('setlog-stage-set')).toContainText('1')
    // Die Bühne hängt über ein Portal an <body> und deckt den ganzen Schirm:
    // kein Vorfahr (Glas, Panel, transform) verschiebt den Bezugsrahmen von position: fixed.
    await coversViewport(page, 'setlog-stage')
    // Ring nur mit echtem Anteil: vor dem ersten erledigten Satz kein Bogen.
    await expect(page.getByTestId('setlog-stage').locator('[data-arc]')).toHaveCount(0)
    await page.getByTestId('setlog-stage-plus-reps').click()
    await page.getByTestId('setlog-stage-plus-reps').click()
    await expect(page.getByTestId('setlog-stage-reps')).toContainText('2')
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/vollbild-kraft.png` })
    await page.getByTestId('setlog-stage-done').click()
    await expect(page.getByTestId('setlog-rest')).toBeVisible()
    await expect(page.getByTestId('rest-elapsed')).toBeVisible()
    await coversViewport(page, 'setlog-rest')
    // Pausenring: Bogen aus verbleibender / gesamter Pause.
    await expect(page.getByTestId('setlog-rest').locator('[data-arc]').first()).toBeAttached()
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/vollbild-pause.png` })
    await page.getByTestId('setlog-rest-skip').click()
    await expect(page.getByTestId('setlog-stage-set')).toContainText('2')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('setlog-stage')).toBeVisible()
    await page.getByTestId('setlog-stage-close').click()
    await expect(page.getByTestId('setlog-stage')).toHaveCount(0)
    await expect(page.getByTestId('setlog-focus')).toBeVisible()
    await expect(page.getByTestId('setlog-count')).toContainText('1')
  })

  test('Lauf: Vollbild, Gedrückthalten beendet, Strecke im Ergebnis', async ({ page }) => {
    await upright(page)
    await openDemo(page)
    await page.goto('/plan/lauf', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('run-start').click()
    await expect(page.getByTestId('run-active')).toBeVisible()
    await expect(page.getByTestId('run-time')).toBeVisible()
    await coversViewport(page, 'run-active')
    // Freier Lauf hat kein Ganzes: nur die Glasscheibe, kein Bogen, keine Spur.
    await expect(page.getByTestId('run-active').locator('[data-arc], [data-track]')).toHaveCount(0)
    await hold(page, page.getByTestId('run-finish-hold'))
    await expect(page.getByTestId('finish-sheet')).toBeVisible()
    await page.getByTestId('finish-distanceM').fill('3.5')
    await page.getByTestId('finish-rpe-6').click()
    await page.getByTestId('finish-save').click()
    await expect(page.getByTestId('summary-distance')).toContainText(/3[,.]50/)
    const a = await athlete(page)
    const today = new Date().toISOString().slice(0, 10)
    expect(a.diary.find((d: { day: string }) => d.day === today).sessions.at(-1)).toMatchObject({ rpe: 6, distanceM: 3500 })
  })
})
