import { expect, test, type Page, type Route } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../src/domain/libraryTypes'
import { CURRENT_SCHEMA_VERSION, emptyData, parseStoredData } from '../src/lib/store/schema'
import { canonicalJson, documentAction, sameDocument } from '../src/lib/supabase/series'
import { openDemo, openGuest, stubAuth } from './helpers'

/**
 * R11.6 — Offline-Betrieb und Datenintegrität.
 *
 * Jeder Fall hier steht für einen Störfall aus dem Alltag: Neuladen mitten im
 * Satz, Browser zu, App im Hintergrund, Funkloch beim Abgleich, prellender
 * Finger, zwei offene Tabs, voller Speicher, kaputter Datensatz, alte
 * Datenstände, neue App-Fassung. Was vorher schiefging und warum, steht in
 * docs/r11/datenintegritaet.md. Gegen den Produktionsbau, mit gestubbtem
 * Netz — kein Fall spricht einen echten Dienst an.
 */

const DATA = 'kydon.data.v1'
/** Die laufende Einheit (Zwischenstand, `lib/activeWorkout.ts`). */
const ACTIVE = 'kydon.workout.active.v1'
const QUARANTINE = 'kydon.quarantine.v1'

// --- Gemeinsame Aufbauten ----------------------------------------------------

const dir = new URL('../src/data/library/', import.meta.url)
const exercises = JSON.parse(readFileSync(new URL('exerciseRegistry.json', dir), 'utf8')) as LibraryExercise[]
const index = JSON.parse(readFileSync(new URL('programIndex.json', dir), 'utf8')) as ProgramIndex
const weeksOf = (id: string) => JSON.parse(readFileSync(new URL(`plans/${id}.json`, dir), 'utf8')) as PlanWeek[]
/** Ortsdatum wie in der App (`localDay`), nicht UTC — sonst kippt der Lauf nach Mitternacht (F19). */
const today = () => new Date().toLocaleDateString('sv-SE')
const mondayOfToday = () => {
  const d = new Date(`${today()}T00:00:00Z`)
  const wd = ((d.getUTCDay() + 6) % 7) + 1
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (wd - 1))).toISOString().slice(0, 10)
}

/** Ein Krafttrainingsblock aus der Bibliothek, dessen erste Einheit heute ansteht. */
async function libraryBlockForToday() {
  const { materializePlan } = await import('../src/domain/library')
  const { moveOccurrence, occurrences } = await import('../src/domain/trainingBlock')
  const p = index.plans.find((x) => x.plan_id === 'PLN_STR_BASE_8W')!
  let block = materializePlan(p, weeksOf(p.plan_id), index, exercises, { id: 'b-lib', startDay: mondayOfToday(), now: new Date().toISOString(), disciplineId: null })
  const o = occurrences(block).find((x) => x.week === 1 && x.session.blocks[0]?.type === 'library_exercise')!
  if (o.date !== today()) {
    const r = moveOccurrence(block, o.session.id, o.planned, today(), today(), new Date().toISOString())
    if (!r.ok) throw new Error(r.error)
    block = r.block
  }
  return { block, sessionId: o.session.id, planned: o.planned }
}

async function openPlayer(page: Page) {
  const seeded = await libraryBlockForToday()
  await openDemo(page)
  await page.evaluate(([key, b]) => {
    const d = JSON.parse(localStorage.getItem(key) as string)
    d.athletes[0].trainingBlocks = [b]
    localStorage.setItem(key, JSON.stringify(d))
  }, [DATA, seeded.block] as const)
  await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('set-logger')).toBeVisible()
  return seeded
}

const storedAthlete = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) as string).athletes[0], DATA)

/** Einen Satz eintragen und abhaken, Anstrengung wählen. */
async function logFirstSet(page: Page, value = '8') {
  const field = page.locator('[data-testid^="setlog-0-0-"]').first()
  await field.fill(value)
  await page.getByTestId('setlog-tick-0-0').click()
  await expect(page.getByTestId('setlog-count')).toContainText('1')
  await page.getByTestId('player-rpe-6').click()
  return field
}

// =============================================================================

test.describe('Laufendes Training', () => {
  test('Neuladen mitten im Training: Satz, Eingabe und Anstrengung bleiben; Abschluss schreibt sie', async ({ page }) => {
    await openPlayer(page)
    const field = await logFirstSet(page, '7')
    const fieldId = (await field.getAttribute('data-testid')) as string

    await page.getByTestId('player-minutes').fill('52')
    await page.getByTestId('player-feedback-3').click()

    await page.reload({ waitUntil: 'domcontentloaded' })

    await expect(page.getByTestId('player-elapsed')).toBeVisible()
    await expect(page.getByTestId('setlog-tick-0-0')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId(fieldId)).toHaveValue('7')
    // Vorher (R11.6): Sätze kamen zurück, Anstrengung, Dauer und Rückmeldung nicht.
    await expect(page.getByTestId('player-rpe-6')).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByTestId('player-minutes')).toHaveValue('52')
    await expect(page.getByTestId('player-feedback-3')).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByTestId('setlog-count')).toContainText('1')

    await page.getByTestId('player-done').click()
    await expect(page).toHaveURL(/\/plan\/fertig/)
    const a = await storedAthlete(page)
    const completion = a.trainingBlocks[0].completions[0]
    expect(completion.sets).toHaveLength(1)
    expect(completion).toMatchObject({ rpe: 6, durationMin: 52, feedback: 3 })
    // Nach dem Abschluss ist der Zwischenstand weg — er gehört zu keiner Einheit mehr.
    expect(await page.evaluate((k) => localStorage.getItem(k), ACTIVE)).toBeNull()
  })

  test('Browser-Neustart (neuer Kontext, gleicher Speicher): die Einheit geht weiter', async ({ page, browser }) => {
    await openPlayer(page)
    await logFirstSet(page)
    const state = await page.context().storageState()

    const second = await browser.newContext({ storageState: state, viewport: { width: 412, height: 915 } })
    const again = await second.newPage()
    await again.route('**fonts.g**', (r) => r.abort())
    await again.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await expect(again.getByTestId('player-elapsed')).toBeVisible()
    await expect(again.getByTestId('setlog-tick-0-0')).toHaveAttribute('aria-pressed', 'true')
    await expect(again.getByTestId('player-rpe-6')).toHaveAttribute('aria-checked', 'true')
    await second.close()
  })

  test('vergessene Einheit (3 h ohne Aktivität): gesichert mit den erfassten Sätzen, nicht still fortgesetzt', async ({ page }) => {
    await openPlayer(page)
    await logFirstSet(page)
    const before = await storedAthlete(page)
    // Letzte Aktivität vor vier Stunden — Handy weggelegt, App nie geschlossen.
    await page.evaluate((k) => {
      const w = JSON.parse(localStorage.getItem(k) as string)
      const old = Date.now() - 4 * 3600_000
      w.startedAt = old
      w.lastActiveAt = old + 60_000
      localStorage.setItem(k, JSON.stringify(w))
    }, ACTIVE)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), ACTIVE)).toBeNull()
    const a = await storedAthlete(page)
    expect(a.workouts.length - before.workouts.length).toBe(1)
    const sets = a.workouts.flatMap((w: { exercises: { sets: unknown[] }[] }) => w.exercises.flatMap((e) => e.sets))
    expect(sets.length).toBeGreaterThanOrEqual(1)
  })

  test('Hintergrund und Rückkehr (visibilitychange) lassen die Einheit stehen', async ({ page }) => {
    await openPlayer(page)
    await logFirstSet(page)
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
      window.dispatchEvent(new Event('pagehide'))
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.waitForTimeout(300)
    await expect(page.getByTestId('setlog-tick-0-0')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('setlog-count')).toContainText('1')
  })

  test('doppeltes Tippen auf «Einheit eintragen»: genau eine Einheit, ein Workout, eine Last', async ({ page }) => {
    const { sessionId } = await openPlayer(page)
    await logFirstSet(page)
    const before = await storedAthlete(page)
    // Zwei Auslösungen in derselben Aufgabe — schneller als jedes Rendern.
    await page.evaluate(() => {
      const b = document.querySelector('[data-testid="player-done"]') as HTMLButtonElement
      b.click()
      b.click()
    })
    await expect(page).toHaveURL(/\/plan\/fertig/)
    const a = await storedAthlete(page)
    expect(a.trainingBlocks[0].completions).toHaveLength(1)
    expect(a.workouts.length - before.workouts.length).toBe(1)
    const loads = a.diary.flatMap((e: { sessions: { note: string }[] }) => e.sessions).filter((s: { note: string }) => s.note === `plan:${sessionId}`)
    expect(loads).toHaveLength(1)
  })

  test('Statistik und Rohdaten: Trainingslog, Satz-Log und Tagebuchlast stimmen überein', async ({ page }) => {
    await openPlayer(page)
    const fields = page.locator('[data-testid^="setlog-0-0-"]')
    const ids = await fields.evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')))
    const weightId = ids.find((id) => id?.endsWith('-weightKg'))
    const repsId = ids.find((id) => id?.endsWith('-reps'))
    test.skip(!weightId || !repsId, 'Übung ohne Gewicht × Wiederholungen')
    await page.getByTestId(weightId as string).fill('62.5')
    await page.getByTestId(repsId as string).fill('5')
    await page.getByTestId('setlog-tick-0-0').click()
    await page.getByTestId('player-rpe-7').click()
    await page.getByTestId('player-minutes').fill('45')
    await page.getByTestId('player-done').click()
    await expect(page).toHaveURL(/\/plan\/fertig/)
    const a = await storedAthlete(page)
    const c = a.trainingBlocks[0].completions[0]
    const w = a.workouts.find((x: { diarySessionId: string }) => x.diarySessionId === c.diarySessionId)
    expect(w, 'Workout trägt die Kennung der Tagebuch-Einheit').toBeTruthy()
    const logged = w.exercises.flatMap((e: { sets: { weightKg: number; reps: number }[] }) => e.sets)
    expect(logged).toEqual([expect.objectContaining({ weightKg: 62.5, reps: 5 })])
    expect(c.sets[0]).toMatchObject({ weightKg: 62.5, reps: 5 })
    const diary = a.diary.find((e: { day: string }) => e.day === today())
    const load = diary.sessions.find((s: { id: string }) => s.id === c.diarySessionId)
    expect(load).toMatchObject({ durationMin: 45, rpe: 7 })
    expect(c).toMatchObject({ durationMin: 45, rpe: 7 })
  })

  test('Training komplett offline: Neuladen ohne Netz, Sätze loggen, Einheit eintragen', async ({ page, context }) => {
    test.setTimeout(150_000)
    await openPlayer(page)
    // `waitForFunction` mit einer async-Funktion wartet nicht (die Zusage ist
    // sofort «wahr») — deshalb ausdrücklich abfragen.
    await expect
      .poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state ?? 'keiner'), { timeout: 90_000 })
      .toBe('activated')
    // Erst wenn der Service Worker die Seite kontrolliert, kommt sie ohne Netz.
    // Eine gewöhnliche Navigation, kein Neuladen: das umginge den Worker.
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller != null), { timeout: 30_000 }).toBe(true)
    await context.setOffline(true)
    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('set-logger')).toBeVisible({ timeout: 20_000 })
    await logFirstSet(page)
    await page.getByTestId('player-done').click()
    await expect(page).toHaveURL(/\/plan\/fertig/)
    const a = await storedAthlete(page)
    expect(a.trainingBlocks[0].completions).toHaveLength(1)
    await context.setOffline(false)
  })
})

// =============================================================================

test.describe('Gerätespeicher', () => {
  test('doppeltes Tippen auf «Ergebnis speichern»: genau ein Ergebnis', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('3150')
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.trim() === 'Ergebnis speichern') as HTMLButtonElement
      b.click()
      b.click()
    })
    await page.waitForURL('**/ergebnis/**')
    expect((await storedAthlete(page)).results).toHaveLength(1)
  })

  test('ein kaputter Satz kostet nicht Tagebuch, Trainingslog, Pläne und Testtage', () => {
    const store = emptyData() as any
    const a = store.athletes[0]
    const now = '2026-11-01T08:00:00.000Z'
    a.diary = [{ id: 'd1', day: '2026-11-01', weightKg: 80, sleepHours: 7, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: now, updatedAt: now }]
    const workout = (id: string, reps: unknown) => ({ id, day: '2026-11-01', title: 'Kraft', exercises: [{ id: `${id}-e`, exerciseKey: 'custom', customName: 'Kniebeuge', sets: [{ id: `${id}-s`, weightKg: 100, reps, rir: null }] }], durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: now, updatedAt: now })
    a.workouts = [workout('w-gut', 5), workout('w-kaputt', 'fünf')]
    a.notes = 'Knie links beobachten'
    // Vorher: ein Bestand, der so geladen wurde, verlor alles ausser
    // Profil, Körperwerten, Terminen und Ergebnissen.
    const { data, report } = parseStoredData(store)
    expect(data).not.toBeNull()
    const got = data!.athletes[0]
    expect(got.diary.map((d) => d.id)).toEqual(['d1'])
    expect(got.workouts.map((w) => w.id)).toEqual(['w-gut'])
    expect(got.notes).toBe('Knie links beobachten')
    expect(report.rejected).toEqual([expect.objectContaining({ kind: 'workouts', id: 'athlete-1/w-kaputt' })])
  })

  test('ein kaputtes Profilfeld fällt auf die Vorgabe, der Rest des Profils bleibt', () => {
    const store = emptyData() as any
    store.athletes[0].profile = { ...store.athletes[0].profile, firstName: 'Ada', birthDate: 12345 }
    const { data, report } = parseStoredData(store)
    expect(data!.athletes[0].profile.firstName).toBe('Ada')
    expect(report.rejected.length).toBeGreaterThan(0)
    expect(report.rejected[0].kind).toMatch(/^profile/)
  })

  test('beschädigter Datensatz im Browser: App startet, Rest bleibt, Original liegt zum Download bereit', async ({ page }) => {
    await openGuest(page)
    const raw = await page.evaluate((key) => {
      const d = JSON.parse(localStorage.getItem(key) as string)
      const now = new Date().toISOString()
      d.athletes[0].diary = [{ id: 'd1', day: '2026-11-01', weightKg: 80, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: 'bleibt', createdAt: now, updatedAt: now }]
      d.athletes[0].workouts = [{ id: 'w', day: '2026-11-01', title: '', exercises: [{ id: 'e', exerciseKey: 'custom', customName: 'x', sets: [{ id: 's', weightKg: 'schwer', reps: 5, rir: null }] }], durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: now, updatedAt: now }]
      const text = JSON.stringify(d)
      localStorage.setItem(key, text)
      return text
    }, DATA)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect(page.getByTestId('rejected-notice')).toBeVisible()
    await expect(page.getByTestId('rejected-notice').getByRole('button')).toBeVisible()
    // Der abgewiesene Satz liegt mit Rohwert in der Quarantäne.
    await expect
      .poll(() => page.evaluate((k) => localStorage.getItem(k) ?? '', QUARANTINE))
      .toContain('schwer')
    expect(raw).toContain('schwer')

    // Ein Schreibvorgang danach behält das Tagebuch.
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('3100')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')
    const a = await storedAthlete(page)
    expect(a.diary.map((d: { note: string }) => d.note)).toEqual(['bleibt'])
    expect(a.results).toHaveLength(1)
  })

  test('ungültiges JSON: keine weisse Seite, das Original wird zurückgelegt', async ({ page }) => {
    await openGuest(page)
    await page.evaluate((key) => localStorage.setItem(key, '{"version":42,"athletes":[{"id":"a"'), DATA)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect
      .poll(() => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '[]').map((e: { raw: unknown }) => e.raw), QUARANTINE))
      .toContain('{"version":42,"athletes":[{"id":"a"')
  })

  test('Speicher voll: Meldung erscheint, der bestätigte Stand bleibt, danach geht es weiter', async ({ page }) => {
    // Quote erschöpft, solange die Marke in der Sitzung steht: jeder
    // Schreibversuch auf den Bestand wirft, wie Safari und Chrome es tun.
    await page.addInitScript((key) => {
      const original = Storage.prototype.setItem
      ;(window as any).__restoreSetItem = () => {
        sessionStorage.removeItem('r11.quota')
        Storage.prototype.setItem = original
      }
      if (sessionStorage.getItem('r11.quota') !== 'voll') return
      Storage.prototype.setItem = function (k: string, v: string) {
        if (k === key) throw new DOMException('Speicher voll', 'QuotaExceededError')
        return original.call(this, k, v)
      }
    }, DATA)
    await openGuest(page)
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('3000')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')
    expect((await storedAthlete(page)).results).toHaveLength(1)

    await page.evaluate(() => sessionStorage.setItem('r11.quota', 'voll'))
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('3100')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')
    await expect(page.getByTestId('storage-blocked')).toBeVisible()
    // Der zuletzt bestätigte Stand ist unversehrt — kein halber Schreibvorgang.
    const during = await storedAthlete(page)
    expect(during.results.map((r: { values: { distanceM: number } }) => r.values.distanceM)).toEqual([3000])

    // Platz wieder da: der nächste Schreibvorgang (hier: ein Ziel setzen)
    // nimmt den Wert aus der Sitzung mit, und die Meldung verschwindet.
    await page.evaluate(() => (window as any).__restoreSetItem())
    await page.getByRole('button', { name: 'Ziel setzen' }).click()
    await page.getByLabel(/Zielwert/).fill('3300')
    await page.getByRole('button', { name: 'Speichern', exact: true }).click()
    await expect(page.getByTestId('storage-blocked')).toHaveCount(0)
    const after = await storedAthlete(page)
    expect(after.results.map((r: { values: { distanceM: number } }) => r.values.distanceM).sort()).toEqual([3000, 3100])
  })

  test('Stand aus einer neueren Fassung wird nicht überschrieben — auch nicht beim Messen', async ({ page }) => {
    await openGuest(page)
    const raw = await page.evaluate(([key, v]) => {
      const d = JSON.parse(localStorage.getItem(key) as string)
      d.version = v
      d.zukunftsfeld = { wichtig: true }
      const text = JSON.stringify(d)
      localStorage.setItem(key, text)
      return text
    }, [DATA, CURRENT_SCHEMA_VERSION + 1] as const)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('newer-version-notice')).toBeVisible()
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('3000')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForTimeout(1200)
    expect(await page.evaluate((k) => localStorage.getItem(k), DATA)).toBe(raw)
  })

  test('Versionswechsel: ein Bestand von Schema 1 wird im Browser verlustfrei angehoben', async ({ page }) => {
    await openGuest(page)
    const result = (id: string, distanceM: number) => ({ id, testSlug: 'cooper_12min', performedAt: '2026-05-01T09:00:00.000Z', values: { distanceM }, metrics: {}, score: null, bodyWeightKg: null, ageYears: null, sex: null, photo: null, createdAt: '2026-05-01T09:05:00.000Z' })
    await page.evaluate(([key, v1]) => localStorage.setItem(key, JSON.stringify(v1)), [DATA, { version: 1, profile: { firstName: 'Ada', locale: 'de', onboardingCompletedAt: '2026-01-01T00:00:00.000Z' }, biometrics: [], results: [result('r1', 2900), result('r2', 3050)] }] as const)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    // Ein Schreibvorgang legt den angehobenen Stand ab.
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('3100')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')
    const stored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) as string), DATA)
    expect(stored.version).toBe(CURRENT_SCHEMA_VERSION)
    expect(stored.athletes[0].profile.firstName).toBe('Ada')
    expect(stored.athletes[0].results.map((r: { id: string }) => r.id)).toEqual(expect.arrayContaining(['r1', 'r2']))
    expect(stored.athletes[0].results).toHaveLength(3)
  })

  test('Export → Import: die Rundreise ergibt denselben Bestand', async ({ page }) => {
    await openDemo(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const before = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) as string), DATA)
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportieren' }).click()])
    const text = readFileSync((await download.path()) as string, 'utf8')
    // Den Bestand verändern, dann die Datei zurückspielen.
    await page.evaluate((k) => {
      const d = JSON.parse(localStorage.getItem(k) as string)
      d.athletes[0].results = []
      localStorage.setItem(k, JSON.stringify(d))
    }, DATA)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByLabel('Importieren').setInputFiles({ name: 'export.json', mimeType: 'application/json', buffer: Buffer.from(text) })
    await expect.poll(async () => (await storedAthlete(page)).results.length).toBe(before.athletes[0].results.length)
    const after = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) as string), DATA)
    expect(after.athletes).toEqual(before.athletes)
    expect(after.testDays).toEqual(before.testDays)
  })
})

// =============================================================================

test.describe('Zwei Tabs', () => {
  test('beide messen gleichzeitig: kein Eintrag geht verloren', async ({ page, context }) => {
    await openGuest(page)
    const other = await context.newPage()
    await other.route('**fonts.g**', (r) => r.abort())
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await other.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })

    await page.getByLabel(/^Distanz/).fill('3200')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')

    // Der zweite Tab war die ganze Zeit offen und hat den ersten nie neu gelesen.
    await other.getByLabel(/^Distanz/).fill('2800')
    await other.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await other.waitForURL('**/ergebnis/**')

    const distances = (await storedAthlete(other)).results.map((r: { values: { distanceM: number } }) => r.values.distanceM).sort()
    expect(distances).toEqual([2800, 3200])
  })

  test('ein Tab ersetzt den Bestand (Import, Teamwechsel): der andere bringt nichts Altes zurück', async ({ page, context }) => {
    await openGuest(page)
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('3200')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')
    const other = await context.newPage()
    await other.route('**fonts.g**', (r) => r.abort())
    await other.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    // Im ersten Tab wird der Bestand ersetzt — ohne die alte Messung.
    await page.evaluate((k) => {
      const d = JSON.parse(localStorage.getItem(k) as string)
      d.athletes[0].results = []
      localStorage.setItem(k, JSON.stringify(d))
    }, DATA)
    await other.getByLabel(/^Distanz/).fill('2500')
    await other.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await other.waitForURL('**/ergebnis/**')
    const distances = (await storedAthlete(other)).results.map((r: { values: { distanceM: number } }) => r.values.distanceM)
    expect(distances).toEqual([2500])
  })

  test('ein Tab löscht alles: der andere hält keinen alten Stand mehr', async ({ page, context }) => {
    await openGuest(page)
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('3200')
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await page.waitForURL('**/ergebnis/**')
    const other = await context.newPage()
    await other.route('**fonts.g**', (r) => r.abort())
    await other.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await expect(other.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await page.evaluate((k) => localStorage.removeItem(k), DATA)
    // Der andere Tab übernimmt den leeren Stand: er zeigt wieder den Einstieg
    // und schreibt die alte Messung nicht zurück.
    await other.waitForTimeout(800)
    expect(await other.evaluate((k) => localStorage.getItem(k), DATA)).toBeNull()
    await expect(other.getByText('3.200 m')).toHaveCount(0)
  })

  test('ein Tab löscht alles: die zurückgehaltene Zweitschrift des anderen bringt nichts zurück', async ({ page, context }) => {
    // Uhr unter Kontrolle: so bleibt die zweite Sicherung von Tab 1
    // zurückgehalten (Drosselung 1,5 s), bis der andere Tab gelöscht hat.
    await page.clock.install({ time: new Date('2026-12-01T10:00:00') })
    await openGuest(page)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const other = await context.newPage()
    await other.route('**fonts.g**', (r) => r.abort())
    await other.goto('/favicon.svg')
    const name = page.getByLabel('Vorname')
    await expect(name).toBeVisible()
    await page.clock.pauseAt(new Date('2026-12-01T11:00:00'))
    // Erste Änderung: sofort gesichert. Zweite, in derselben (angehaltenen)
    // Sekunde: zurückgehalten, bis die Drosselung abläuft.
    await name.fill('Ada')
    await name.fill('Grace')
    expect(await page.evaluate((k) => localStorage.getItem(k), DATA)).toContain('Grace')
    await page.waitForTimeout(300)

    // Tab 2 löscht alles: Gerätespeicher und Zweitschrift (wie «alles löschen»).
    await other.evaluate(async (k) => {
      localStorage.removeItem(k)
      await new Promise<void>((res) => {
        const open = indexedDB.open('kydon')
        open.onsuccess = () => {
          try {
            const tx = open.result.transaction('snapshots', 'readwrite')
            tx.objectStore('snapshots').clear()
            tx.oncomplete = tx.onerror = () => res()
          } catch {
            res()
          }
        }
        open.onerror = () => res()
      })
    }, DATA)

    // Jetzt läuft die Drosselung in Tab 1 ab.
    await page.clock.runFor(5000)
    await page.waitForTimeout(300)
    const snapshot = await other.evaluate(
      () =>
        new Promise<string>((resolve) => {
          const open = indexedDB.open('kydon')
          open.onsuccess = () => {
            try {
              const get = open.result.transaction('snapshots', 'readonly').objectStore('snapshots').get('current')
              get.onsuccess = () => resolve(JSON.stringify(get.result ?? null))
              get.onerror = () => resolve('')
            } catch {
              resolve('')
            }
          }
          open.onerror = () => resolve('')
        }),
    )
    expect(snapshot, 'kein gelöschter Stand in der Zweitschrift').not.toContain('Grace')
  })
})

// =============================================================================

test.describe('Abgleich: Regeln ohne Netz', () => {
  test('jsonb ordnet Schlüssel um — inhaltsgleich bleibt inhaltsgleich', () => {
    const local = { id: 'a', profile: { firstName: 'Ada', sex: 'female' }, results: [{ id: 'r', values: { distanceM: 3000 } }] }
    const fromServer = { results: [{ values: { distanceM: 3000 }, id: 'r' }], id: 'a', profile: { sex: 'female', firstName: 'Ada' } }
    expect(JSON.stringify(local) === JSON.stringify(fromServer), 'der alte Vergleich').toBe(false)
    expect(sameDocument(local, fromServer)).toBe(true)
    expect(canonicalJson({ a: 1, b: undefined })).toBe(canonicalJson({ a: 1 }))
    expect(sameDocument(local, { ...fromServer, id: 'b' })).toBe(false)
  })

  test('Entscheidung je Dokument: unverändert, verlorene Antwort, fremder Stand, Änderung', () => {
    const doc = { id: 'a', name: 'Ada' }
    expect(documentAction(undefined, null, doc)).toBe('insert')
    expect(documentAction({ document: { name: 'Ada', id: 'a' }, updated_at: 'T1' }, 'T1', doc)).toBe('skip')
    // Eigener Schreibvorgang kam an, die Antwort nicht: kein Konflikt.
    expect(documentAction({ document: { name: 'Ada', id: 'a' }, updated_at: 'T2' }, 'T1', doc)).toBe('adopt')
    expect(documentAction({ document: { name: 'Ada', id: 'a' }, updated_at: 'T2' }, null, doc)).toBe('adopt')
    // Anderes Gerät hat anderes geschrieben: Konflikt, nichts überschreiben.
    expect(documentAction({ document: { name: 'Bea', id: 'a' }, updated_at: 'T2' }, 'T1', doc)).toBe('conflict')
    expect(documentAction({ document: { name: 'Bea', id: 'a' }, updated_at: 'T1' }, 'T1', doc)).toBe('update')
  })
})

// =============================================================================

/**
 * Ein Abgleichsserver im Prüflauf: PostgREST im Kleinen, mit Fehlern auf
 * Bestellung. Er ordnet die Schlüssel jedes Dokuments um, so wie jsonb es tut.
 */
function fakeServer(userId: string) {
  let clock = Date.parse('2026-12-01T00:00:00.000Z')
  const tick = () => new Date((clock += 1000)).toISOString()
  const docs = new Map<string, { athlete_id: string; schema_version: number; document: unknown; updated_at: string; device_id: string }>()
  const series = new Map<string, Record<string, unknown>>()
  const calls: { method: string; table: string }[] = []
  let failNext: null | { method: string; table: string; mode: '500' | 'lost' } = null
  const reorder = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(reorder)
    if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().reverse().map((k) => [k, reorder((v as Record<string, unknown>)[k])]))
    return v
  }
  const eq = (url: URL, field: string) => url.searchParams.get(field)?.replace(/^eq\./, '') ?? null

  async function handle(route: Route) {
    const req = route.request()
    const url = new URL(req.url())
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname.startsWith('/auth/v1/user')) return json(200, { id: userId, email: 'pruef@baseline.test', aud: 'authenticated', role: 'authenticated' })
    if (url.pathname.startsWith('/auth/v1/')) return json(200, {})
    if (url.pathname === '/rest/v1/rpc/my_pool_owner') return json(200, userId)
    const table = url.pathname.replace('/rest/v1/', '')
    const method = req.method()
    calls.push({ method, table })
    const failing = failNext && failNext.method === method && failNext.table === table ? failNext : null
    if (failing?.mode === '500') {
      failNext = null
      return json(500, { message: 'Serverfehler im Prüflauf', code: 'XX000' })
    }

    let response: unknown = []
    if (table === 'athlete_documents') {
      if (method === 'GET') response = [...docs.values()].map((d) => ({ ...d, document: reorder(d.document) }))
      else if (method === 'POST') {
        const body = req.postDataJSON()
        const row = { athlete_id: body.athlete_id, schema_version: body.schema_version, document: body.document, updated_at: tick(), device_id: body.device_id }
        if (docs.has(row.athlete_id)) return json(409, { code: '23505', message: 'duplicate key' })
        docs.set(row.athlete_id, row)
        response = [{ updated_at: row.updated_at }]
      } else if (method === 'PATCH') {
        const id = eq(url, 'athlete_id') as string
        const expected = eq(url, 'updated_at')
        const row = docs.get(id)
        if (row && row.updated_at === expected) {
          const body = req.postDataJSON()
          row.document = body.document
          row.updated_at = tick()
          response = [{ updated_at: row.updated_at }]
        }
      }
    } else if (table === 'athlete_series') {
      if (method === 'GET') {
        const gt = url.searchParams.get('updated_at')?.replace(/^gt\./, '')
        let rows = [...series.values()]
        if (gt) rows = rows.filter((r) => (r.updated_at as string) > gt)
        if (url.searchParams.get('order')) rows = rows.sort((a, b) => ((a.updated_at as string) < (b.updated_at as string) ? 1 : -1)).slice(0, 1)
        response = rows
      } else if (method === 'POST') {
        for (const r of req.postDataJSON() as Record<string, unknown>[]) series.set(`${r.athlete_id}|${r.kind}|${r.entry_id}`, { ...r, updated_at: tick() })
        response = []
      }
    }
    if (failing?.mode === 'lost') {
      // Der Server hat geschrieben — die Antwort kommt nie an.
      failNext = null
      return route.abort('connectionreset')
    }
    return json(method === 'POST' ? 201 : 200, response)
  }
  return {
    handle,
    docs,
    series,
    calls,
    fail: (method: string, table: string, mode: '500' | 'lost') => (failNext = { method, table, mode }),
  }
}

test.describe('Abgleich mit Störungen (gestubbter Server)', () => {
  test('verlorene Antwort und Serverfehler: kein falscher Konflikt, keine Doppelzeilen, unverändertes Dokument wird nicht neu geschrieben', async ({ page }) => {
    const userId = '00000000-0000-4000-8000-000000000001'
    const server = fakeServer(userId)
    await stubAuth(page)
    await page.route('**/*.supabase.co/**', (route) => server.handle(route))
    await openGuest(page)
    await page.evaluate(([key, uid]) => {
      const d = JSON.parse(localStorage.getItem(key) as string)
      const now = new Date().toISOString()
      d.athletes[0].name = 'Ada'
      d.athletes[0].diary = ['2026-11-01', '2026-11-02', '2026-11-03'].map((day, i) => ({ id: `d${i}`, day, weightKg: 80 + i, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: now, updatedAt: now }))
      localStorage.setItem(key, JSON.stringify(d))
      localStorage.setItem('kydon.sync.enabled', 'on')
      const user = { id: uid, email: 'pruef@baseline.test', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: now }
      localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'stub', user }))
    }, [DATA, userId] as const)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const syncNow = page.getByRole('button', { name: 'Jetzt abgleichen' })
    await expect(syncNow).toBeVisible()

    // 1. Das Dokument kommt an, die Antwort geht verloren.
    server.fail('POST', 'athlete_documents', 'lost')
    await syncNow.click()
    await expect(page.getByTestId('sync-failed')).toBeVisible()
    expect(server.docs.size).toBe(1)

    // 2. Erneut: kein Konflikt (gleicher Inhalt), Zeitreihen gehen hoch.
    await syncNow.click()
    await expect(page.getByText(/hochgeladen/)).toBeVisible()
    await expect(page.getByText('Abweichender Stand')).toHaveCount(0)
    expect(server.series.size).toBe(3)

    // 3. Serverfehler beim Schreiben der Zeitreihen, dann Wiederholung.
    await page.evaluate((key) => {
      const d = JSON.parse(localStorage.getItem(key) as string)
      d.athletes[0].diary[0].weightKg = 79
      d.athletes[0].diary[0].updatedAt = new Date(Date.now() + 60_000).toISOString()
      localStorage.setItem(key, JSON.stringify(d))
    }, DATA)
    await page.reload({ waitUntil: 'domcontentloaded' })
    server.fail('POST', 'athlete_series', '500')
    await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
    await expect(page.getByTestId('sync-failed')).toBeVisible()
    await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
    await expect(page.getByText(/hochgeladen/)).toBeVisible()
    expect(server.series.size, 'keine Doppelzeilen nach der Wiederholung').toBe(3)
    expect(server.docs.size).toBe(1)
    await expect(page.getByText('Abweichender Stand')).toHaveCount(0)

    // 4. Nichts geändert: das Dokument wird NICHT neu geschrieben, obwohl der
    //    Server die Schlüssel anders ordnet.
    const patchesBefore = server.calls.filter((c) => c.method === 'PATCH' && c.table === 'athlete_documents').length
    await page.getByRole('button', { name: 'Jetzt abgleichen' }).click()
    await expect(page.getByText(/hochgeladen/)).toBeVisible()
    await page.waitForTimeout(300)
    const patchesAfter = server.calls.filter((c) => c.method === 'PATCH' && c.table === 'athlete_documents').length
    expect(patchesAfter - patchesBefore).toBe(0)
  })
})

test.describe('Abgleich in zwei Tabs (gestubbter Server)', () => {
  test('nur ein Abgleich zugleich, und er liest den Bestand erst in der Sperre', async ({ page, context }) => {
    const userId = '00000000-0000-4000-8000-000000000001'
    const server = fakeServer(userId)
    await stubAuth(page)
    await page.route('**/*.supabase.co/**', (route) => server.handle(route))
    await openGuest(page)
    await page.evaluate(([key, uid]) => {
      const d = JSON.parse(localStorage.getItem(key) as string)
      const now = new Date().toISOString()
      d.athletes[0].name = 'Ada'
      localStorage.setItem(key, JSON.stringify(d))
      localStorage.setItem('kydon.sync.enabled', 'on')
      const user = { id: uid, email: 'pruef@baseline.test', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: now }
      localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'stub', user }))
    }, [DATA, userId] as const)
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const other = await context.newPage()
    await other.route('**/*.supabase.co/**', (route) => server.handle(route))
    await other.goto('/profil', { waitUntil: 'domcontentloaded' })
    await expect(other.getByRole('button', { name: 'Jetzt abgleichen' })).toBeVisible()
    // Die Abgleiche beim Öffnen sind durch: das Dokument liegt auf dem Server.
    await expect.poll(() => server.docs.size).toBe(1)
    await page.waitForTimeout(500)

    // Tab 1 hält die Sperre (wie ein laufender Abgleich).
    await page.evaluate(() => {
      void navigator.locks.request('kydon-sync', () => new Promise<void>((release) => ((window as unknown as { __release: () => void }).__release = release)))
    })
    // Erst wenn TAB 1 die Sperre hat (`__release` wird im Sperr-Rückruf
    // gesetzt), ist ein noch laufender Eröffnungsabgleich von Tab 2 sicher
    // durch. Nur «irgendwer hält die Sperre» zu prüfen, ließ unter Last dessen
    // letzte Lesezugriffe in die Zählung fallen (R12.0).
    await expect.poll(() => page.evaluate(() => typeof (window as unknown as { __release?: unknown }).__release === 'function')).toBe(true)
    await expect.poll(() => other.evaluate(async () => (await navigator.locks.query()).held?.length ?? 0)).toBe(1)
    const before = server.calls.length
    await other.getByRole('button', { name: 'Jetzt abgleichen' }).click()
    await other.waitForTimeout(800)
    expect(server.calls.length, `kein Zugriff auf den Server, solange ein anderer Abgleich läuft: ${JSON.stringify(server.calls.slice(before))}`).toBe(before)

    // Während Tab 2 wartet, ändert Tab 1 den Bestand.
    await page.evaluate((key) => {
      const d = JSON.parse(localStorage.getItem(key) as string)
      d.athletes[0].name = 'Grace'
      localStorage.setItem(key, JSON.stringify(d))
    }, DATA)
    await page.evaluate(() => (window as unknown as { __release: () => void }).__release())

    // Tab 2 gleicht mit dem Stand ab, der beim Eintritt in die Sperre galt —
    // nicht mit dem Schnappschuss vom Klick.
    await expect(other.getByText(/hochgeladen/)).toBeVisible()
    const doc = [...server.docs.values()][0].document as { name: string }
    expect(doc.name).toBe('Grace')
    await expect(other.getByText('Abweichender Stand')).toHaveCount(0)
  })
})

// =============================================================================

test.describe('Neue App-Fassung', () => {
  test('der Service Worker wartet und übernimmt erst auf Anfrage — kein Neuladen mitten in der Eingabe', () => {
    // Der geprüfte Bau, nicht ein zufällig liegengebliebenes `dist` (R12.0).
    const sw = readFileSync(`${process.env.KYDON_DIST ?? 'dist'}/sw.js`, 'utf8')
    // Übernahme nur auf Nachricht (beim nächsten Bildschirmwechsel) ...
    expect(sw).toMatch(/SKIP_WAITING/)
    // ... nicht sofort bei der Installation.
    expect(sw).not.toMatch(/clientsClaim\(\)/)
    const code = readFileSync('src/App.tsx', 'utf8')
    expect(code).toContain('applyPendingUpdate()')
  })

  test('Rückkehr zur App lädt die Seite nicht neu, Eingaben bleiben', async ({ page }) => {
    await openGuest(page)
    await page.goto('/tests/cooper_12min', { waitUntil: 'domcontentloaded' })
    await page.getByLabel(/^Distanz/).fill('3333')
    await page.evaluate(() => ((window as any).__marke = 'gleiche Seite'))
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.waitForTimeout(1500)
    expect(await page.evaluate(() => (window as any).__marke)).toBe('gleiche Seite')
    await expect(page.getByLabel(/^Distanz/)).toHaveValue('3333')
  })
})
