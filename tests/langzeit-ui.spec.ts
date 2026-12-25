import { expect, test, type Page } from '@playwright/test'
import { openDemo, openGuest, PLAN_LIVE, PLAN_ON, PLAN_OFF_REASON, SKIP_ADVICE, ADVICE_OFF_REASON, ADVICE_ON } from './helpers'
import { bestand, messen } from './r12-ablauf-helfer'
import { doddsMitStufe } from './referenceFixture'
import { occurrences } from '../src/domain/trainingBlock'

/**
 * Zwölf Wochen Nutzung über die Oberfläche: die Uhr wird mit `page.clock`
 * vorgestellt, alles andere tut der Prüffall wie ein Mensch (öffnen, abhaken,
 * speichern, verschieben, nachholen). Der Bestand wird nur gelesen.
 */

test.use({ timezoneId: 'Europe/Berlin' })

/** Montag der ersten Woche. */
const START = '2027-01-04'
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
/** Tag `wd` (1 = Montag) der Woche `w` (ab 1). */
const day = (w: number, wd: number) => addDays(START, (w - 1) * 7 + wd - 1)

/** Die Uhr auf einen Tag stellen (Ortszeit 07:00; der Versatz ist für den Prüfling gleichgültig). */
const clockTo = (page: Page, d: string, hour = 7) => page.clock.setSystemTime(new Date(`${d}T${String(hour).padStart(2, '0')}:00:00+01:00`))

const athlete = async (page: Page) => (await bestand(page)).athletes[0]
const block = async (page: Page) => (await athlete(page)).trainingBlocks.find((b: { status: string }) => b.status === 'active')

/** Die offene Einheit des Tages im Player abschliessen: ein Satz abgehakt, RPE, speichern. */
async function trainieren(page: Page, rpe = 7) {
  await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('session-player')).toBeVisible()
  // Erst wenn die Übungsdatenbank da ist, stehen die Sätze (sonst würde ohne Satz abgeschlossen).
  await expect(page.getByTestId('player-go')).toBeEnabled()
  const haken = page.getByTestId('setlog-tick-0-0')
  if (await haken.count()) await haken.click()
  await page.getByTestId(`player-rpe-${rpe}`).click()
  await page.getByTestId('player-done').click()
  await expect(page.getByTestId('workout-summary')).toBeVisible()
  await page.getByTestId('summary-done').click()
}

/** Wochenprüfung auf dem Block-Bildschirm lesen: «n von m». */
async function wochenpruefung(page: Page, w: number) {
  await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
  return page.getByTestId(`block-check-${w}`).innerText()
}

test.describe('Zwölf Wochen über die Oberfläche', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  test.describe.configure({ timeout: 300_000 })

  test('eigener Plan: trainieren, auslassen, verschieben, nachholen, Blockende, Nachmessung', async ({ page }) => {
    await page.clock.install({ time: new Date(`${START}T07:00:00+01:00`) })
    await openGuest(page)

    // Woche 1, Montag: erst messen, dann planen.
    await messen(page, 'countermovement_jump', [35, 36, 34])

    await page.goto('/plan/eigen', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('own-name').fill('Zwölf Wochen')
    await page.getByTestId('own-weeks').fill('12')
    await page.getByTestId('own-create-button').click()
    for (const wd of [1, 4]) {
      await page.getByTestId('own-day').selectOption(String(wd))
      await page.getByTestId('own-title').fill(wd === 1 ? 'Montag Beine' : 'Donnerstag Druck')
      await page.getByTestId('own-add-button').click()
      await expect(page.getByTestId('own-list')).toContainText(wd === 1 ? 'Montag Beine' : 'Donnerstag Druck')
    }
    let b = await block(page)
    const [mo, do_] = b.sessions.slice().sort((x: { day: number }, y: { day: number }) => x.day - y.day)
    for (const s of [mo, do_]) {
      await page.getByTestId(`own-ex-search-${s.id}`).fill('kniebeuge')
      await page.locator(`[data-testid^="own-ex-hit-"]`).first().click()
      await page.getByTestId(`own-ex-reps-${s.id}`).fill('5')
      await page.getByTestId(`own-ex-add-${s.id}`).click()
    }
    b = await block(page)
    expect(b.startDay, 'Beginn am Montag der ersten Woche').toBe(START)

    /** Erwartete erledigte Einheiten je Woche, aus dem, was hier getan wird. */
    const soll: Record<number, number> = {}
    const tue = async (w: number, wd: number) => {
      await clockTo(page, day(w, wd))
      await trainieren(page)
      soll[w] = (soll[w] ?? 0) + 1
    }

    for (let w = 1; w <= 12; w++) {
      if (w === 4) {
        // Ganze Woche ausgelassen (Urlaub).
        soll[w] = 0
        continue
      }
      if (w === 3) {
        await tue(w, 1)
        continue
      }
      if (w === 5) {
        // Donnerstag auf Samstag verschieben.
        await tue(w, 1)
        await clockTo(page, day(w, 2))
        await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
        await page.getByTestId(`cal-session-${do_.id}`).click()
        await page.getByTestId('cal-move-6').click()
        await page.getByTestId('cal-confirm').click()
        await expect(page.getByTestId(`cal-moved-${do_.id}`)).toBeVisible()
        // Am Donnerstag ist nichts offen.
        await clockTo(page, day(w, 4))
        await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
        await expect(page.getByTestId('session-player')).toHaveCount(0)
        await tue(w, 6)
        continue
      }
      if (w === 6) {
        // Montag verpasst, am Mittwoch nachgeholt.
        await clockTo(page, day(w, 3))
        await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
        await expect(page.getByTestId('cal-missed')).toBeVisible()
        await page.getByTestId(`cal-catchup-${mo.id}`).last().click()
        await trainieren(page)
        soll[w] = 1
        await tue(w, 4)
        continue
      }
      await tue(w, 1)
      await tue(w, 4)
    }

    // Wochenprüfung nach Woche 12 (Sonntag).
    await clockTo(page, day(12, 7), 20)
    for (let w = 1; w <= 12; w++) expect(await wochenpruefung(page, w), `Woche ${w}`).toContain(`${soll[w] ?? 0} von 2`)

    let a = await athlete(page)
    const done = Object.values(soll).reduce((x, y) => x + y, 0)
    expect(a.trainingBlocks[0].completions).toHaveLength(done)
    expect(a.workouts).toHaveLength(done)
    expect(a.diary.flatMap((e: { sessions: unknown[] }) => e.sessions)).toHaveLength(done)

    // Woche 13: Block zu Ende. Bericht, Nachmessung, Abschliessen.
    await clockTo(page, day(13, 1))
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('block-next')).toHaveCount(ADVICE_ON ? 1 : 0)
    await expect(page.getByTestId('block-report')).toContainText(`${done} von 24`)
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('session-player')).toHaveCount(0)
    await page.goto('/plan', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('hub-week')).toContainText(/.+/)

    await messen(page, 'countermovement_jump', [39, 40, 38])
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('block-close').click()
    await expect(page.getByTestId('block-closed')).toBeVisible()
    a = await athlete(page)
    expect(a.results.filter((r) => r.testSlug === 'countermovement_jump')).toHaveLength(2)

    // Neun Wochen später (nach der Zeitumstellung): die Nachmessung ist überfällig.
    await clockTo(page, day(22, 3))
    await page.goto('/verlauf/erinnerungen', { waitUntil: 'domcontentloaded' })
    await page.getByRole('checkbox').first().check()
    // Zweite Messung am 29.03., heute 02.06.: seit 9 Wochen.
    await expect(page.getByText(/seit 9 Wochen nicht mehr getestet/)).toBeVisible()
    await page.goto('/woche', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('week-review-due')).toBeVisible()
  })

  test('Bibliotheksplan: acht Wochen, Blockende, Planwechsel, noch vier Wochen', async ({ page }) => {
    test.skip(PLAN_LIVE, 'ungeprüfte Bibliothekspläne sind im Betrieb gesperrt')
    await page.clock.install({ time: new Date(`${START}T07:00:00+01:00`) })
    await openGuest(page)
    const uebernehmen = async (id: string) => {
      await page.goto(`/plan/programme/${id}`, { waitUntil: 'domcontentloaded' })
      await page.getByTestId('prog-adopt-button').click()
      const aktiv = async () => (await athlete(page)).trainingBlocks.filter((b: { status: string; libraryPlanId: string }) => b.status === 'active' && b.libraryPlanId === id).length
      if ((await aktiv()) === 0) await page.getByTestId('prog-adopt-button').click()
      await expect.poll(aktiv).toBe(1)
    }
    await uebernehmen('PLN_STR_BASE_8W')
    let n = 0
    const soll: Record<number, number> = {}
    /** Alle Termine der Blockwoche trainieren, ausser denen, die `skip` auslässt. */
    const woche = async (w: number, blockW: number, skip: number[] = []) => {
      await clockTo(page, day(w, 1))
      await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
      const b = await block(page)
      const tage = occurrences(b).filter((o) => o.week === blockW).map((o) => o.date)
      for (const [i, d] of tage.entries()) {
        if (skip.includes(i)) continue
        await clockTo(page, d)
        await trainieren(page)
        soll[blockW] = (soll[blockW] ?? 0) + 1
        n++
      }
      return tage.length
    }
    let geplant = 0
    for (let w = 1; w <= 8; w++) geplant = await woche(w, w, w === 3 ? [1] : w === 6 ? [0, 1, 2] : [])
    await clockTo(page, day(8, 7), 20)
    for (let w = 1; w <= 8; w++) expect(await wochenpruefung(page, w), `Woche ${w}`).toContain(`${soll[w] ?? 0} von ${geplant}`)

    await clockTo(page, day(9, 1))
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('block-next')).toHaveCount(ADVICE_ON ? 1 : 0)
    await uebernehmen('PLN_HYP_GK_8W')
    for (const k of Object.keys(soll)) delete soll[Number(k)]
    // Der neue Block beginnt am Montag der Woche 9 oder danach.
    const start = (await block(page)).startDay
    expect(start).toBe(day(9, 1))
    for (let w = 9; w <= 12; w++) geplant = await woche(w, w - 8)
    await clockTo(page, day(12, 7), 20)
    for (let w = 1; w <= 4; w++) expect(await wochenpruefung(page, w), `Woche ${w}`).toContain(`${soll[w] ?? 0} von ${geplant}`)

    const a = await athlete(page)
    expect(a.trainingBlocks).toHaveLength(2)
    expect(a.trainingBlocks.flatMap((b: { completions: unknown[] }) => b.completions)).toHaveLength(n)
    expect(a.diary.flatMap((e: { sessions: unknown[] }) => e.sessions)).toHaveLength(n)
  })
})

/** Eigener Zwölf-Wochen-Plan mit einer Einheit am Montag (Kniebeuge), heute Montag der ersten Woche. */
async function planMitEinerEinheit(page: Page) {
  await page.goto('/plan/eigen', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('own-name').fill('Kalt')
  await page.getByTestId('own-weeks').fill('12')
  await page.getByTestId('own-create-button').click()
  await page.getByTestId('own-day').selectOption('1')
  await page.getByTestId('own-title').fill('Montag Beine')
  await page.getByTestId('own-add-button').click()
  await expect(page.getByTestId('own-list')).toContainText('Montag Beine')
  const s = (await block(page)).sessions[0]
  await page.getByTestId(`own-ex-search-${s.id}`).fill('kniebeuge')
  await page.locator('[data-testid^="own-ex-hit-"]').first().click()
  await page.getByTestId(`own-ex-reps-${s.id}`).fill('5')
  await page.getByTestId(`own-ex-add-${s.id}`).click()
  await expect(page.getByTestId(`own-ex-${s.id}`)).toBeVisible()
}

/** Der Service Worker steuert die Seite und hat den Vorab-Zwischenspeicher gefüllt. */
async function serviceWorkerBereit(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await expect.poll(() => page.evaluate(async () => {
    let n = 0
    for (const name of (await caches.keys()).filter((x) => x.includes('precache'))) n += (await (await caches.open(name)).keys()).length
    return n
  }), { timeout: 60_000 }).toBeGreaterThan(50)
}

test.describe('Kaltstart ohne Netz', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  test.describe.configure({ timeout: 180_000 })

  test('App neu öffnen ohne Netz, sechs Wochen später: messen, trainieren, Bestand bleibt; Anmeldung abgelaufen', async ({ page, context }) => {
    await page.clock.install({ time: new Date(`${START}T07:00:00+01:00`) })
    await openGuest(page)
    await planMitEinerEinheit(page)
    await serviceWorkerBereit(page)
    await page.close()

    await context.setOffline(true)
    // Sechs Wochen später: die gespeicherte Sitzung ist abgelaufen, auffrischen geht nicht.
    const kalt = await context.newPage()
    const fehler: string[] = []
    kalt.on('pageerror', (e) => fehler.push(String(e)))
    await kalt.clock.setSystemTime(new Date(`${day(7, 1)}T07:00:00+01:00`))
    await kalt.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(kalt.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 })
    // Ein vorher nie geöffneter Test und der Player, beide aus dem Vorab-Zwischenspeicher.
    await messen(kalt, 'standing_broad_jump', ['2.31'])
    await trainieren(kalt)
    let a = await athlete(kalt)
    expect(a.results).toHaveLength(1)
    expect(a.trainingBlocks[0].completions).toHaveLength(1)
    expect(a.workouts).toHaveLength(1)
    // App schliessen und noch einmal ohne Netz öffnen.
    await kalt.close()
    const nochmal = await context.newPage()
    await nochmal.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await expect(nochmal.getByTestId('block-check-7')).toContainText('1 von 1', { timeout: 30_000 })
    a = await athlete(nochmal)
    expect(a.workouts).toHaveLength(1)
    expect(await nochmal.evaluate(() => localStorage.getItem('kydon.auth')), 'kein Netz heisst nicht abgemeldet').not.toBeNull()
    expect(fehler).toEqual([])
    await context.setOffline(false)
  })
})

test.describe('Wiederanmeldung', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)

  test('Dienst beendet die Sitzung mitten in der Einheit: neu anmelden, Sätze und Bestand bleiben', async ({ page }) => {
    await page.clock.install({ time: new Date(`${START}T07:00:00+01:00`) })
    await openGuest(page)
    await planMitEinerEinheit(page)
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('setlog-tick-0-0').click()
    await page.getByTestId('setlog-tick-0-1').click()
    const vorher = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!))
    // Der Dienst lehnt das Auffrischen ab: die Sitzung ist weg.
    await page.route('**/*.supabase.co/**', (route) => {
      const url = route.request().url()
      if (url.includes('/auth/v1/token') && url.includes('grant_type=refresh_token')) return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' }) })
      if (url.includes('/auth/v1/token')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: 'neu', token_type: 'bearer', expires_in: 3600, refresh_token: 'neu', user: { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test' } }) })
      if (url.includes('/auth/v1/user')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test' }) })
      if (url.includes('/rest/v1/athlete_documents')) return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
      return route.abort()
    })
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('kydon.auth')!)
      localStorage.setItem('kydon.auth', JSON.stringify({ ...s, expires_at: Math.floor(Date.now() / 1000) - 10 }))
      localStorage.removeItem('kydon.sync.enabled')
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('sync-attention')).toHaveAttribute('data-kind', 'signedOut', { timeout: 20_000 })
    await expect(page.getByTestId('setlog-count')).toContainText('2')

    await page.getByRole('button', { name: 'Neu anmelden' }).click()
    await expect(page.getByRole('tab', { name: 'Anmelden' })).toBeVisible({ timeout: 20_000 })
    await page.locator('[data-state="formed"]').waitFor({ state: 'attached' })
    await page.getByLabel('E-Mail').fill('pruef@baseline.test')
    await page.getByLabel('Passwort').fill('einLangesPasswort')
    await page.getByRole('button', { name: 'Anmelden' }).click()
    await expect(page.getByRole('tab', { name: 'Anmelden' })).toHaveCount(0, { timeout: 20_000 })

    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('setlog-count')).toContainText('2')
    await page.getByTestId('player-rpe-7').click()
    await page.getByTestId('player-done').click()
    await expect(page.getByTestId('workout-summary')).toBeVisible()
    const a = await athlete(page)
    expect(a.trainingBlocks[0].completions).toHaveLength(1)
    expect(a.trainingBlocks[0].completions[0].sets).toHaveLength(2)
    expect(a.id).toBe(vorher.athletes[0].id)
    await expect(page.getByTestId('sync-attention')).toHaveCount(0)
  })
})

test.describe('Trainer: die laufende Einheit gehört zu einem Athleten', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)

  /**
   * Trainerbestand: zwei Athleten mit demselben Plan (gleiche Einheiten-Kennungen). Aktiv ist der erste.
   * Im Betrieb sind ungeprüfte Bibliothekspläne gesperrt; dort ist es ein eigener Plan.
   */
  async function zweiMitDemselbenPlan(page: Page) {
    await page.clock.install({ time: new Date(`${START}T07:00:00+01:00`) })
    await openGuest(page)
    if (PLAN_LIVE) await planMitEinerEinheit(page)
    else {
      await page.goto('/plan/programme/PLN_STR_BASE_8W', { waitUntil: 'domcontentloaded' })
      await page.getByTestId('prog-adopt-button').click()
    }
    await expect.poll(async () => (await athlete(page)).trainingBlocks.length).toBe(1)
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      const a = d.athletes[0]
      a.name = 'Athlet Eins'
      const b = structuredClone(a)
      b.id = 'zweiter-athlet'
      b.name = 'Athlet Zwei'
      b.trainingBlocks[0].id = 'block-zwei'
      d.athletes.push(b)
      d.role = 'coach'
      d.activeAthleteId = a.id
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    })
  }
  const wechseln = async (page: Page, name: string) => {
    await page.getByRole('button', { name: /Athlet (Eins|Zwei)/ }).first().click()
    await page.getByRole('option', { name: new RegExp(name) }).click()
  }
  const zwei = async (page: Page) => {
    const d = await bestand(page)
    return { eins: d.athletes[0], zwei: d.athletes[1] }
  }

  test('Wechsel mitten in der Einheit: der andere sieht die Sätze nicht; «Weitermachen» führt zurück', async ({ page }) => {
    await zweiMitDemselbenPlan(page)
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('setlog-tick-0-0').click()
    await page.getByTestId('setlog-tick-0-1').click()
    await expect(page.getByTestId('setlog-count')).toContainText('2')

    await wechseln(page, 'Athlet Zwei')
    await expect(page.getByTestId('workout-conflict')).toBeVisible()
    await expect(page.getByTestId('workout-conflict')).toContainText('Athlet Eins')
    await expect(page.getByTestId('setlog-tick-0-0')).toHaveAttribute('aria-pressed', 'false')

    await page.getByTestId('workout-conflict').getByRole('link').click()
    await expect(page.getByTestId('workout-conflict')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /Athlet Eins/ }).first()).toBeVisible()
    await expect(page.getByTestId('setlog-count')).toContainText('2')
    await page.getByTestId('player-rpe-7').click()
    await page.getByTestId('player-done').click()
    await expect(page.getByTestId('workout-summary')).toBeVisible()
    const { eins, zwei: z } = await zwei(page)
    expect(eins.trainingBlocks[0].completions[0].sets).toHaveLength(2)
    expect(z.trainingBlocks[0].completions).toHaveLength(0)
    expect(z.workouts).toHaveLength(0)
  })

  test('Vergessene Einheit: sie wird beim richtigen Athleten gesichert', async ({ page }) => {
    await zweiMitDemselbenPlan(page)
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('setlog-tick-0-0').click()
    await wechseln(page, 'Athlet Zwei')
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await page.clock.setSystemTime(new Date(`${START}T12:00:00+01:00`))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect.poll(async () => { const d = await zwei(page); return d.eins.workouts.length + d.zwei.workouts.length }).toBe(1)
    const { eins, zwei: z } = await zwei(page)
    expect(eins.workouts).toHaveLength(1)
    expect(z.workouts).toHaveLength(0)
  })

  // Funde der Gegenprüfung
  const KEY = 'kydon.workout.active.v1'

  test('vergessen mit fremder ruhender Einheit: jeder bekommt seine Sätze', async ({ page }) => {
    await zweiMitDemselbenPlan(page)
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('setlog-tick-0-0').click()
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await page.evaluate((key) => {
      const eins = JSON.parse(localStorage.getItem(key)!)
      const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      const zweiId = data.athletes.find((a: { name: string }) => a.name === 'Athlet Zwei').id
      const satz = { ...eins.data.sets[0], weightKg: 55 }
      localStorage.setItem(key, JSON.stringify({ ...eins, athleteId: zweiId, data: { sets: [satz] }, parent: eins }))
    }, KEY)
    await page.clock.setSystemTime(new Date(`${START}T12:00:00+01:00`))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect.poll(async () => { const d = await zwei(page); return [d.eins.workouts.length, d.zwei.workouts.length] }).toEqual([1, 1])
  })

  // Eine Einheit gehört der Person, für die sie begonnen wurde: kennt der Bestand sie nicht mehr, liegt sie als Sicherung da.
  test('vergessen mit unbekannter Kennung: die Sätze gehen nicht verloren und an niemand anderen', async ({ page }) => {
    await zweiMitDemselbenPlan(page)
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('setlog-tick-0-0').click()
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await page.evaluate((key) => {
      // Altbestand ohne Anlagezeitpunkt. Mit ihm liegt die Person nicht vor, und die Einheit bleibt liegen (P3).
      const { athleteCreatedAt: _neu, ...alt } = JSON.parse(localStorage.getItem(key)!)
      localStorage.setItem(key, JSON.stringify({ ...alt, athleteId: 'gibt-es-nicht' }))
    }, KEY)
    await page.clock.setSystemTime(new Date(`${START}T12:00:00+01:00`))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('gone-refused')).toHaveAttribute('data-kept', 'yes', { timeout: 20_000 })
    const d = await zwei(page)
    expect([d.eins.workouts.length, d.zwei.workouts.length]).toEqual([0, 0])
  })

  for (const status of ['paused', 'closed']) test(`neuer Block während der Einheit (alter ${status}): «Zurück» führt wieder zu den abgehakten Sätzen`, async ({ page }) => {
    await zweiMitDemselbenPlan(page)
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('setlog-tick-0-0').click()
    await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).data.sets.length, KEY)).toBe(1)
    const path = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).path as string, KEY)
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    // Wie nach der Übernahme eines neuen Plans (putBlock): der alte ist pausiert, der neue hat andere Einheiten.
    await page.evaluate((status) => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      const a = data.athletes.find((x: { id: string }) => x.id === data.activeAthleteId)
      const alt = a.trainingBlocks.find((b: { status: string }) => b.status === 'active')
      alt.status = status
      a.trainingBlocks.push({ ...alt, id: 'neu', status: 'active', sessions: alt.sessions.map((s: { id: string }) => ({ ...s, id: `neu-${s.id}` })) })
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    }, status)
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('setlog-tick-0-0')).toHaveAttribute('aria-pressed', 'true')
  })

  test('abschliessen bucht im zuletzt abgelösten Plan, nicht in einem uralten mit denselben Einheiten', async ({ page }) => {
    await zweiMitDemselbenPlan(page)
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('setlog-tick-0-0').click()
    await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).data.sets.length, KEY)).toBe(1)
    const path = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).path as string, KEY)
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      const a = data.athletes.find((x: { id: string }) => x.id === data.activeAthleteId)
      const alt = a.trainingBlocks.find((b: { status: string }) => b.status === 'active')
      const uralt = { ...structuredClone(alt), id: 'uralt', status: 'closed', rotation: true }
      alt.status = 'closed'
      alt.rotation = true
      a.trainingBlocks = [uralt, alt, { ...alt, id: 'neu', status: 'active', sessions: alt.sessions.map((s: { id: string }) => ({ ...s, id: `neu-${s.id}` })) }]
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    })
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await page.getByTestId('player-rpe-7').click()
    await page.getByTestId('player-done').click()
    await expect(page.getByTestId('workout-summary')).toBeVisible()
    const gebucht = () => page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      const a = data.athletes.find((x: { id: string }) => x.id === data.activeAthleteId)
      return Object.fromEntries(a.trainingBlocks.map((b: { id: string; completions: unknown[] }) => [b.id === 'uralt' || b.id === 'neu' ? b.id : 'abgeloest', b.completions.length]))
    })
    await expect.poll(gebucht).toEqual({ uralt: 0, abgeloest: 1, neu: 0 })
  })
})

test.describe('Weit nach Blockende', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)

  test('nichts anbieten, was nicht mehr geht: nach der Nachholfrist kein «Heute nachholen»', async ({ page }) => {
    await page.clock.install({ time: new Date(`${START}T07:00:00+01:00`) })
    await openGuest(page)
    await planMitEinerEinheit(page)
    // Zwei Wochen nach Blockende geht Nachholen noch.
    await clockTo(page, day(14, 7))
    await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('cal-missed')).toBeVisible()
    // Einen Tag später lehnt das Verschieben ab: dann steht auch kein Knopf mehr da.
    await clockTo(page, day(15, 1))
    await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('cal-summary').or(page.locator('h1')).first()).toBeVisible()
    await expect(page.getByTestId('cal-missed')).toHaveCount(0)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('h1').first()).toBeVisible()
    await expect(page.getByTestId('tl-missed')).toHaveCount(0)
  })
})

test.describe('Berechneter Plan über zwölf Wochen', () => {
  test.skip(!PLAN_ON || PLAN_LIVE, 'braucht den Vorschauschalter (ungeprüfte Regeln)')
  test.describe.configure({ timeout: 300_000 })
  // Der Service Worker lieferte ab dem zweiten Laden das Paket ohne die im Test gesetzte Stufe.
  test.use({ serviceWorkers: 'block' })

  const SCHWACH: Record<string, string[]> = {
    grip_hang_time: ['durationSeconds'],
    pull_up_max_reps: ['reps'],
    deadlift_1rm: ['loadKg', 'one_rm_kg', 'relative_strength_bw'],
  }

  test('Prüftor, Plan, Einheiten bis Blockende, Folgeblock, Wochenbericht des Trainers', async ({ page }) => {
    test.skip(SKIP_ADVICE, ADVICE_OFF_REASON)
    await page.clock.install({ time: new Date(`${START}T07:00:00+01:00`) })
    // Im Bestand dient die Griffkraft nur der Orientierung; für den Ablauf trägt sie eine Stufe.
    const geprueft = await doddsMitStufe(page)
    await openDemo(page)
    geprueft()
    // Ringer mit offener Lücke, Messungen zehn Tage alt (wie planTorAblauf, mit der Uhr der Seite).
    await page.evaluate((schwach) => {
      const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      const a = data.athletes[0]
      a.profile.disciplineId = 'wrestling'
      // 15 Jahre, sitzend: das höchste Alter, für das die Quelle der Griffkraft Werte nennt.
      a.profile.birthDate = '2011-11-01'
      const latest = Math.max(...a.results.map((r: { performedAt: string }) => Date.parse(r.performedAt)))
      const shift = Date.now() - 10 * 86_400_000 - latest
      for (const r of a.results) {
        for (const k of schwach[r.testSlug] ?? []) {
          if (k in r.values) r.values[k] = Math.round(r.values[k] * 40) / 100
          if (k in r.metrics) r.metrics[k] = Math.round(r.metrics[k] * 40) / 100
        }
        if (schwach[r.testSlug]) r.score = Math.round(r.score * 40) / 100
        if (r.testSlug === 'grip_strength') { r.values.gripKg = 23; r.values.posture = 1; r.metrics.gripKg = 23; r.score = 23 }
        r.performedAt = new Date(Date.parse(r.performedAt) + shift).toISOString()
      }
      localStorage.setItem('kydon.data.v1', JSON.stringify(data))
    }, SCHWACH)

    const uebernehmen = async () => {
      // Orientierung aus Gruppenvergleich: Schwerpunkt und Häufigkeit setzt der Mensch.
      await expect(page.getByTestId('plan-adopt-button')).toBeVisible()
      const wahl = page.getByTestId('focus-chips').getByRole('button')
      for (let k = 0; k < (await wahl.count()); k++) if ((await wahl.nth(k).getAttribute('aria-pressed')) !== 'true') await wahl.nth(k).click()
      const haeufig = page.locator('[data-testid^="plan-frequency-"]')
      for (let k = 0; k < (await haeufig.count()); k++) await haeufig.nth(k).selectOption('2')
      await page.getByTestId('plan-adopt-button').click()
      const aktiv = async () => (await athlete(page)).trainingBlocks.filter((b: { status: string }) => b.status === 'active').length
      if ((await aktiv()) === 0) await page.getByTestId('plan-adopt-button').click()
      await expect.poll(aktiv).toBe(1)
    }
    await page.goto('/plan/pruefung', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('gate-compute').click()
    await uebernehmen()

    let gesamt = 0
    let woche = 0
    for (let runde = 1; woche < 12 && runde <= 4; runde++) {
      const b = (await athlete(page)).trainingBlocks.find((x: { status: string }) => x.status === 'active')
      const termine = occurrences(b)
      expect(termine.length, `Block ${runde} hat Termine`).toBeGreaterThan(0)
      const soll: Record<number, number> = {}
      for (const o of termine) {
        if (woche + o.week > 12) break
        await clockTo(page, o.date)
        await trainieren(page, 6)
        soll[o.week] = (soll[o.week] ?? 0) + 1
        gesamt++
      }
      const bis = Math.min(b.weeks, 12 - woche)
      woche += b.weeks
      await clockTo(page, addDays(b.startDay, b.weeks * 7 - 1), 20)
      for (let w = 1; w <= bis; w++) expect(await wochenpruefung(page, w), `Block ${runde}, Woche ${w}`).toContain(`${soll[w] ?? 0} von ${termine.filter((o) => o.week === w).length}`)
      if (woche >= 12) break
      // Blockende: der nächste Schritt führt zum Folgeblock.
      await clockTo(page, addDays(b.startDay, b.weeks * 7))
      await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('block-next')).toBeVisible()
      await page.getByTestId('block-next-plan').click()
      await expect(page).toHaveURL(/\/plan\/neu/)
      await uebernehmen()
    }
    const a = await athlete(page)
    expect(a.trainingBlocks.flatMap((b: { completions: unknown[] }) => b.completions)).toHaveLength(gesamt)
    expect(a.trainingBlocks.filter((b: { status: string }) => b.status === 'active'), 'es läuft genau ein Plan').toHaveLength(1)

    // Der Trainer: Wochenbericht über die letzte trainierte Woche.
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      d.role = 'coach'
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    })
    await page.goto('/trainer/wochenbericht', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('report-body')).toContainText(/Woche \d+ von \d+|Einheit/)
    await expect(page.getByTestId('report-copy')).toBeDisabled()
    await page.getByTestId('report-checked').check()
    await expect(page.getByTestId('report-copy')).toBeEnabled()
    console.log('BERICHT', await page.getByTestId('report-body').innerText())
  })
})
