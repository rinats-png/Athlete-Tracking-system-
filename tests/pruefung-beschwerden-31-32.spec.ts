import { expect, test, type Page } from '@playwright/test'
import { painRecently } from '../src/domain/adaptation'
import { viewedOnly } from '../src/domain/forgottenWorkout'
import { askState, lockingReports, type PendingReport } from '../src/domain/pendingReport'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import type { StoredData, StoredTrainingBlock } from '../src/lib/store/localStore'
import { emptyAthlete } from '../src/lib/store/schema'
import { openGuest } from './helpers'

/**
 * Unabhängige Prüfung der Betreiberentscheidungen D 31 und D 32 samt P3 bis P5,
 * mit eigenen Fällen (Bericht: docs/training/PRUEFUNG-BESCHWERDEN-31-32.md).
 * Nur nachgebaute lokale Bestände. Die Befunde B1 bis B7 sind behoben, ihre
 * `test.fail`-Markierungen darum entfernt.
 */
type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
const REPORTS = 'kydon.workout.reports.v1'
const ACTIVE = 'kydon.workout.active.v1'
const STORE = 'kydon.data.v1'
const ME = '00000000-0000-4000-8000-000000000001'
const CONSENT = JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' })
const MIN = 60_000
const HOUR = 60 * MIN

const plus = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
const day = (n: number) => plus(new Date().toISOString().slice(0, 10), n)

/** Eigener Plan mit zwei am Tag `today` fälligen Einheiten: Kraft (Sätze) und lockere Ausdauer (nur Zeit). */
function plan(today = day(0)): StoredTrainingBlock {
  const now = `${plus(today, -20)}T08:00:00.000Z`
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay() || 7
  const block = createOwnBlock({ id: 'b-eigen', name: 'Eigenplan', family: null, disciplineId: null, phase: 'BUILD', weeks: 6, startDay: plus(today, -14), now })
  const r = addOwnSession(block, { id: 's-kraft', day: weekday, intent: 'MAX_STRENGTH', title: 'Krafttag', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, now)
  if (!r.ok) throw new Error(r.error)
  const base = r.block.sessions[0]
  const kraft = { ...base, blocks: [{ type: 'exercise' as const, exerciseKey: null, name: 'Kreuzheben', sets: 3, reps: 5, load: '100 kg' }] }
  return { ...r.block, sessions: [kraft, { ...base, id: 's-rad', title: 'Radtag', primaryIntent: 'AEROBIC_BASE' as Any, blocks: [] }] }
}
const report = (at: string, extra: Partial<PendingReport> = {}): PendingReport => ({
  id: 'r', athleteId: 'athlete-1', owner: ME, sessionId: 's-kraft', blockId: 'b-eigen', slot: at, day: at, title: 'Krafttag',
  pain: true, feedback: null, minutes: 20, sets: [], swaps: [], workoutId: null, ask: true, ...extra,
})
const put = (page: Page, key: string, value: unknown) => page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(value)] as const)
const read = (page: Page, key: string): Promise<Any> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key)
const athlete = async (page: Page): Promise<Any> => {
  const s = await read(page, STORE)
  return s.athletes.find((a: Any) => a.id === s.activeAthleteId)
}
async function seed(page: Page, today = day(0)) {
  await openGuest(page)
  const s = await read(page, STORE)
  s.athletes.find((a: Any) => a.id === s.activeAthleteId).trainingBlocks = [plan(today)]
  await put(page, STORE, s)
  await page.evaluate((c) => localStorage.setItem('kydon.sensitive.consent.v1', c), CONSENT)
}
const blocked = async (page: Page, yes: boolean) => {
  await page.goto('/plan/block')
  await page.getByTestId('own-adjust-10').click()
  await expect(page.getByTestId('own-adjust-preview')).toBeVisible()
  await expect(page.getByTestId('own-adjust-blocked')).toHaveCount(yes ? 1 : 0)
}
const home = async (page: Page) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
}
/** Laufende Einheit, vor `idle` Stunden zuletzt berührt, davor `min` Minuten gelaufen. */
const unit = (a: Any, min: number, extra: Any = {}, session = 's-rad', idle = 4) => {
  const last = Date.now() - idle * HOUR
  return { v: 1, kind: 'plan', title: session === 's-rad' ? 'Radtag' : 'Krafttag', path: `/plan/heute?s=${session}&d=${day(0)}`, startedAt: last - min * MIN, lastActiveAt: last, pausedAt: null, pausedMs: 0, restEnd: null, athleteId: a.id, athleteCreatedAt: a.createdAt, data: { finish: { rpe: null, minutes: null, feedback: null, pain: true }, ...extra } }
}

test.describe('31: Grenze, Zeitzone, Uhr', () => {
  test('Rein: Grenze gleich Sperrende, auch über beide Zeitumstellungen und den Jahreswechsel', () => {
    for (const start of ['2027-03-14', '2027-03-15', '2027-10-17', '2027-10-18', '2026-12-20', '2028-02-16']) {
      for (let n = -3; n <= 30; n++) {
        const today = plus(start, n)
        const r = report(start)
        const locks = painRecently([{ completions: [{ pain: true, day: start }] } as unknown as StoredTrainingBlock], today)
        expect([askState(r, today), lockingReports([r], today).length], `${start} + ${n}`).toEqual(n > 14 ? ['unanswered', 0] : ['open', 1])
        expect(locks, `${start} + ${n}`).toBe(n <= 14)
      }
    }
  })

  for (const [zone, start, before, after] of [
    ['Europe/Berlin', '2027-03-14', '2027-03-28T23:58:00+02:00', '2027-03-29T00:02:00+02:00'],
    ['Europe/Berlin', '2027-10-17', '2027-10-31T23:58:00+01:00', '2027-11-01T00:02:00+01:00'],
    ['Pacific/Auckland', '2027-03-21', '2027-04-04T23:58:00+12:00', '2027-04-05T00:02:00+12:00'],
    ['America/Los_Angeles', '2027-10-24', '2027-11-07T23:58:00-08:00', '2027-11-08T00:02:00-08:00'],
  ] as const) {
    test.describe(`Ortstag ${zone} ${start}`, () => {
      test.use({ timezoneId: zone })
      test('Zwei Minuten vor Mitternacht offen und gesperrt, zwei danach «nicht beantwortet»', async ({ page }) => {
        await page.clock.install({ time: new Date(before) })
        await seed(page, plus(start, 14))
        await put(page, REPORTS, [report(start)])
        await home(page)
        await expect(page.getByTestId('report-ask')).toBeVisible()
        await expect(page.getByTestId('report-unanswered')).toHaveCount(0)
        await blocked(page, true)
        await page.clock.setSystemTime(new Date(after))
        await home(page)
        await expect(page.getByTestId('report-unanswered')).toBeVisible()
        await expect(page.getByTestId('report-ask')).toHaveCount(0)
        await blocked(page, false)
      })
    })
  }

  for (const what of ['Sperre', 'Nachfrage'] as const) {
    test(`Uhr einen Monat vor, Hinweis bestätigt, Uhr zurück: die ${what} ist wieder da`, async ({ page }) => {
      await page.clock.install({ time: new Date() })
      await seed(page)
      await put(page, REPORTS, [report(day(-2))])
      await page.clock.setSystemTime(new Date(Date.now() + 40 * 24 * HOUR))
      await home(page)
      await page.getByTestId('report-unanswered-ok').click()
      await page.clock.setSystemTime(new Date())
      if (what === 'Sperre') return blocked(page, true)
      await home(page)
      await expect(page.getByTestId('report-ask')).toBeVisible()
    })
  }

  test('Uhr einen Monat vor und zurück: eine ohne Einheit festgehaltene Meldung sperrt danach weiter', async ({ page }) => {
    await page.clock.install({ time: new Date() })
    await seed(page)
    await put(page, REPORTS, [report(day(-2), { id: 'offen', pain: false, feedback: 4 }), report(day(-2), { id: 'lose', sessionId: '', blockId: null, ask: false })])
    await blocked(page, true)
    await page.clock.setSystemTime(new Date(Date.now() + 40 * 24 * HOUR))
    await home(page)
    await page.getByTestId('report-unanswered-ok').click()
    await page.clock.setSystemTime(new Date())
    await blocked(page, true)
  })

  test('Uhr zurückgestellt (Meldung liegt in der Zukunft): sperrt und fragt', async ({ page }) => {
    await seed(page)
    await put(page, REPORTS, [report(day(5))])
    await home(page)
    await expect(page.getByTestId('report-ask')).toBeVisible()
    await blocked(page, true)
  })
})

test.describe('31: geschlossen heisst nicht beantwortet', () => {
  test('Weder Heute, Plan, Verlauf, Training noch Fragen und Profil sagen «beschwerdefrei» oder «wieder belastbar»', async ({ page }) => {
    await seed(page)
    await put(page, REPORTS, [report(day(-15))])
    const claim = /wieder (voll )?belastbar|wieder freigegeben|(?<!nicht als |kein )beschwerdefrei|schmerzfrei|ohne Beschwerden|keine Beschwerden/i
    for (const path of ['/', '/plan', '/plan/block', '/plan/heute', '/verlauf', '/training', '/fragen', '/profil', '/bericht', '/einseiter', '/uebersicht']) {
      await page.goto(path)
      await expect(page.locator('main').first()).toBeVisible()
      await page.waitForTimeout(400)
      expect(await page.locator('body').innerText(), path).not.toMatch(claim)
    }
    const a = await athlete(page)
    expect([a.trainingBlocks[0].completions, a.workouts, (await read(page, REPORTS))[0].pain]).toEqual([[], [], true])
  })

  test('Zwei Tabs: im einen bestätigt, im anderen verschwindet der Hinweis; die Meldung bleibt', async ({ page }) => {
    await seed(page)
    await put(page, REPORTS, [report(day(-15))])
    await home(page)
    const other = await page.context().newPage()
    await home(other)
    await expect(other.getByTestId('report-unanswered')).toBeVisible()
    await page.getByTestId('report-unanswered-ok').click()
    await expect(other.getByTestId('report-unanswered')).toHaveCount(0)
    expect((await read(page, REPORTS)).map((r: Any) => [r.pain, r.ask, r.noticed])).toEqual([[true, true, true]])
  })
})

test.describe('32: eine echte Einheit gilt nicht als nur angesehen', () => {
  test('Rein: was als begonnen zählt', () => {
    const f = { rpe: null, minutes: null, feedback: null, pain: true }
    expect(viewedOnly({ finish: f })).toBe(true)
    expect(viewedOnly({ finish: f, logger: { swaps: [] }, sets: [] })).toBe(true)
    for (const d of [{ finish: { ...f, rpe: 1 } }, { finish: { ...f, minutes: 1 } }, { finish: { ...f, feedback: 1 } }, { finish: f, timer: { step: 0, remaining: 1, endAt: null } }, { finish: f, hr: { avg: 120, max: 140, n: 5 } }, { finish: f, sets: [{ part: 0, set: 1, name: 'x' }] }]) expect(viewedOnly(d), JSON.stringify(d)).toBe(false)
  })

  for (const pain of [false, true]) {
    test(`45 Minuten Radfahren im Zeit-Vollbild, beendet, ${pain ? 'nur die Beschwerden angekreuzt' : 'nichts angekreuzt'}, vergessen: die Dauer steht im Trainingslog`, async ({ page }) => {
      const t0 = Date.parse(`${day(0)}T08:00:00Z`)
      await page.clock.install({ time: new Date(t0) })
      await seed(page)
      await page.goto(`/plan/heute?s=s-rad&d=${day(0)}`)
      await page.getByTestId('player-go').click()
      const stage = page.getByTestId('time-stage-pause')
      await expect(stage).toBeVisible()
      await page.clock.setSystemTime(new Date(t0 + 45 * MIN))
      await stage.click()
      await expect.poll(async () => (await read(page, ACTIVE))?.pausedAt ?? null).not.toBeNull()
      // Vollbild schliessen, im Abschluss höchstens den Haken setzen, Handy weg.
      await page.goto(`/plan/heute?s=s-rad&d=${day(0)}`)
      if (pain) await page.getByTestId('player-pain').check()
      await page.waitForTimeout(300)
      await page.goto('about:blank')
      await page.clock.setSystemTime(new Date(t0 + 5 * HOUR))
      await page.goto('/')
      await expect.poll(() => read(page, ACTIVE)).toBeNull()
      const a = await athlete(page)
      expect(a.workouts.map((w: Any) => w.durationMin)).toEqual([45])
    })
  }

  test('Krafteinheit, 50 Minuten, Werte eingetragen, aber kein Satz abgehakt, Beschwerden: die Dauer bleibt', async ({ page }) => {
    await seed(page)
    await put(page, ACTIVE, unit(await athlete(page), 50, {}, 's-kraft'))
    await home(page)
    await expect.poll(() => read(page, ACTIVE)).toBeNull()
    expect((await athlete(page)).workouts.map((w: Any) => w.durationMin)).toEqual([50])
  })

  test('Kurz angesehen (30 Sekunden) mit Haken: nichts gebucht, Meldung sperrt', async ({ page }) => {
    await seed(page)
    await put(page, ACTIVE, unit(await athlete(page), 0.5))
    await home(page)
    await expect(page.getByTestId('forgotten-notice')).toBeVisible()
    const a = await athlete(page)
    expect([a.workouts, a.trainingBlocks[0].completions, a.diary]).toEqual([[], [], []])
    await blocked(page, true)
  })

  for (const [what, finish] of [['RPE 6', { rpe: 6 }], ['Dauer 50', { minutes: 50 }], ['Rückmeldung 3', { feedback: 3 }]] as const) {
    test(`Nur ${what} eingetragen: zählt als stattgefunden, nichts geht verloren`, async ({ page }) => {
      await seed(page)
      await put(page, ACTIVE, unit(await athlete(page), 40, { finish: { ...{ rpe: null, minutes: null, feedback: null, pain: true }, ...finish } }))
      await home(page)
      await expect.poll(() => read(page, ACTIVE)).toBeNull()
      const a = await athlete(page)
      const done = a.trainingBlocks[0].completions
      if ('rpe' in finish) expect(done.map((c: Any) => [c.sessionId, c.rpe, c.pain])).toEqual([['s-rad', 6, true]])
      else {
        expect(done).toEqual([])
        expect(a.workouts).toHaveLength(1)
        expect((await read(page, REPORTS)).map((r: Any) => [r.sessionId, r.ask])).toEqual([['s-rad', true]])
      }
      await blocked(page, true)
    })
  }

  test('Ausdrückliches Sichern einer angesehenen Einheit bucht weiter mit Beschwerden', async ({ page }) => {
    await seed(page)
    await put(page, ACTIVE, unit(await athlete(page), 1, {}, 's-kraft', 0.01))
    await page.goto(`/plan/heute?s=s-rad&d=${day(0)}`)
    await page.getByTestId('workout-conflict').getByTestId('unit-save').click()
    await page.getByTestId('unit-save-rpe-4').click()
    await expect.poll(async () => (await athlete(page)).trainingBlocks[0].completions.map((c: Any) => [c.sessionId, c.rpe, c.pain])).toEqual([['s-kraft', 4, true]])
  })
})

test.describe('32: Meldung geht nicht verloren', () => {
  const pick = (page: Page, name: string) => page.getByRole('group').getByRole('button', { name }).click()

  test('Angekreuzt, zur anderen Einheit gewechselt, App vergessen: automatisches Sichern hält die Beschwerden fest', async ({ page }) => {
    await page.clock.install({ time: new Date(`${day(0)}T08:00:00Z`) })
    await seed(page)
    await page.goto(`/plan/heute?s=s-kraft&d=${day(0)}`)
    await page.getByTestId('player-pain').check()
    await pick(page, 'Radtag')
    await expect(page.getByTestId('player-viewed-pain')).toBeVisible()
    await page.goto('about:blank')
    await page.clock.setSystemTime(new Date(`${day(0)}T13:00:00Z`))
    await home(page)
    await expect.poll(() => read(page, ACTIVE)).toBeNull()
    await blocked(page, true)
  })

  test('Angekreuzt, dann Lauf aus der Einheit gestartet: der Haken steht bei der Rückkehr noch da oder ist gemerkt', async ({ page }) => {
    await seed(page)
    await page.goto(`/plan/heute?s=s-rad&d=${day(0)}`)
    await page.getByTestId('player-pain').check()
    await page.waitForTimeout(200)
    await page.getByTestId('player-start-run').click()
    await expect(page).toHaveURL(/\/plan\/lauf/)
    await expect(page.getByTestId('session-player')).toHaveCount(0)
    await page.goBack()
    await expect(page.getByTestId('player-pain')).toBeVisible()
    const kept = ((await read(page, REPORTS)) ?? []).some((r: Any) => r.pain)
    expect(kept || (await page.getByTestId('player-pain').isChecked())).toBe(true)
  })

  test('Einheit mit RPE, Dauer und Beschwerden, dann gewechselt: sie heisst nicht «nur angesehen»', async ({ page }) => {
    await seed(page)
    await page.goto(`/plan/heute?s=s-rad&d=${day(0)}`)
    await page.getByTestId('player-minutes').fill('50')
    await page.getByTestId('player-rpe-8').click()
    await page.getByTestId('player-pain').check()
    await pick(page, 'Krafttag')
    await expect(page.getByTestId('player-pain')).not.toBeChecked()
    await expect(page.getByText('nur angesehen')).toHaveCount(0)
  })

  test('Ohne Netz: «Trotzdem festhalten» geht und sperrt', async ({ page, context }) => {
    await seed(page)
    await page.goto(`/plan/heute?s=s-kraft&d=${day(0)}`)
    await page.getByTestId('player-pain').check()
    await pick(page, 'Radtag')
    await expect(page.getByTestId('player-viewed-pain-keep')).toBeVisible()
    await context.setOffline(true)
    await page.getByTestId('player-viewed-pain-keep').click()
    await expect(page.getByTestId('player-viewed-pain-kept')).toBeVisible()
    expect((await read(page, REPORTS)).map((r: Any) => [r.sessionId, r.pain])).toEqual([['', true]])
    await context.setOffline(false)
    await blocked(page, true)
  })

  test('Zwei Tabs sichern dieselbe angesehene Einheit gleichzeitig: die Meldung geht nicht verloren', async ({ page }) => {
    await seed(page)
    const w = unit(await athlete(page), 2)
    const other = await page.context().newPage()
    await home(other)
    await put(page, ACTIVE, w)
    await Promise.all([page.goto('/'), other.reload()])
    await expect.poll(() => read(page, ACTIVE)).toBeNull()
    await page.waitForTimeout(800)
    // Selten zwei gleiche (B9): sperrt dasselbe, darum hier nur, dass keine fehlt.
    expect((await read(page, REPORTS)).map((r: Any) => r.pain)).toContain(true)
    await blocked(page, true)
  })

  test('Altbestand ohne athleteCreatedAt: Einheit mit Satz und Meldung bleiben erhalten und gelten', async ({ page }) => {
    await seed(page)
    const a = await athlete(page)
    const { athleteCreatedAt: _old, ...w } = unit(a, 30, { sets: [{ part: 0, exerciseId: null, name: 'Kreuzheben', set: 1, reps: 5, weightKg: 100, rir: 2 }] }, 's-kraft') as Any
    await put(page, REPORTS, [report(day(-3), { id: 'alt' })])
    await put(page, ACTIVE, w)
    await home(page)
    await expect.poll(async () => (await athlete(page)).workouts.length).toBe(1)
    expect((await read(page, REPORTS)).map((r: Any) => [r.id === 'alt', r.athleteId])).toEqual([[true, a.id], [false, a.id]])
    await blocked(page, true)
  })
})

test.describe('Sicherung zurückspielen und zurücknehmen', () => {
  const OWN = '2026-02-02T08:00:00.000Z'
  const THEIRS = '2026-03-03T08:00:00.000Z'
  /** Datei mit einer Person unter `athlete-1`. */
  const file = (createdAt: string, name: string, owner?: string, id = 'athlete-1') => {
    const blank = emptyAthlete(id)
    const a = { ...blank, createdAt, name, profile: { ...blank.profile, onboardingCompletedAt: OWN }, trainingBlocks: [plan()] }
    return (base: StoredData) => ({ name: 'sicherung.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ format: 'KYDON_DATA_EXPORT', schemaVersion: base.version, appVersion: 'x', createdAt: `${day(-1)}T08:00:00.000Z`, data: { ...base, athletes: [a], activeAthleteId: id, testDays: [] }, ...(owner ? { owner } : {}) })) })
  }
  async function setup(page: Page, own: 'leer' | 'gefüllt') {
    await seed(page)
    const s = await read(page, STORE)
    Object.assign(s.athletes[0], { id: 'athlete-1', createdAt: OWN, ...(own === 'leer' ? { trainingBlocks: [], name: '' } : { name: 'Eigene Person' }) })
    s.activeAthleteId = 'athlete-1'
    await put(page, STORE, s)
    await page.evaluate((me) => localStorage.setItem('kydon.sync.user', me), ME)
    await put(page, REPORTS, [report(day(-1), { id: 'mein', athleteCreatedAt: OWN, ask: false })])
    return s as StoredData
  }
  const restore = async (page: Page, f: { name: string; mimeType: string; buffer: Buffer }) => {
    await page.goto('/profil')
    await page.getByLabel('Importieren').setInputFiles(f)
    await expect(page.getByTestId('restore')).toBeVisible()
    const foreign = page.getByTestId('restore-foreign').getByRole('checkbox')
    if (await foreign.count()) await foreign.check()
    await page.getByTestId('restore-apply').click()
    await expect(page.getByTestId('restore')).toHaveCount(0)
  }
  const people = async (page: Page) => Object.fromEntries((await read(page, STORE)).athletes.map((a: Any) => [a.createdAt, a.id]))
  const holder = async (page: Page) => (await read(page, REPORTS))?.map((r: Any) => [r.id, r.athleteId, r.athleteCreatedAt])

  test('Fremde Datei, eigene Person hat Daten: die Meldung bleibt bei der eigenen', async ({ page }) => {
    const s = await setup(page, 'gefüllt')
    await restore(page, file(THEIRS, 'Fremde Person', 'anderes-konto')(s))
    const p = await people(page)
    expect(Object.keys(p).sort()).toEqual([OWN, THEIRS])
    expect(p[THEIRS]).not.toBe('athlete-1')
    expect(await holder(page)).toEqual([['mein', 'athlete-1', OWN]])
  })

  // Entscheidung der Koordination nach der Prüfung (B3): Ersetzt die Datei die leere eigene Person, ist die
  // Person aus der Datei die neue eigene. Meldung und Sperre gehen auf sie über; Zurücknehmen bringt beides zurück.
  const undo = async (page: Page) => {
    await page.goto('/profil')
    await page.getByTestId('restore-undo').click()
    const confirm = page.getByTestId('restore-undo-confirm')
    if (await confirm.count()) await confirm.click()
    await expect.poll(async () => Object.keys(await people(page))).toEqual([OWN])
  }
  for (const id of ['athlete-1', 'athlete-9']) {
    test(`Fremde Datei (${id}) ersetzt die leere eigene Person: die Meldung sperrt die neue, nach dem Zurücknehmen wieder die alte`, async ({ page }) => {
      const s = await setup(page, 'leer')
      await restore(page, file(THEIRS, 'Fremde Person', 'anderes-konto', id)(s))
      await expect.poll(async () => Object.keys(await people(page))).toEqual([THEIRS])
      await expect.poll(() => holder(page)).toEqual([['mein', id, THEIRS]])
      await blocked(page, true)
      await undo(page)
      expect(await holder(page)).toEqual([['mein', 'athlete-1', OWN]])
      // Die eigene Person war ohne Plan; mit einem Plan sperrt die Meldung dort wieder.
      const now = await read(page, STORE)
      now.athletes[0].trainingBlocks = [plan()]
      await put(page, STORE, now)
      await blocked(page, true)
    })
  }

  test('Eingespielte Person geändert, dann zurückgenommen: sie bleibt stehen, die Meldung mit ihr und sperrt', async ({ page }) => {
    const s = await setup(page, 'leer')
    await restore(page, file(THEIRS, 'Fremde Person', 'anderes-konto', 'athlete-9')(s))
    await expect.poll(() => holder(page)).toEqual([['mein', 'athlete-9', THEIRS]])
    const now = await read(page, STORE)
    now.athletes[0].name = 'Umbenannt'
    now.athletes[0].updatedAt = new Date().toISOString()
    await put(page, STORE, now)
    await page.goto('/profil')
    await page.getByTestId('restore-undo').click()
    const confirm = page.getByTestId('restore-undo-confirm')
    if (await confirm.count()) await confirm.click()
    await expect(page.getByTestId('restore-undo')).toHaveCount(0)
    expect(Object.keys(await people(page))).toEqual([THEIRS])
    expect(await holder(page)).toEqual([['mein', 'athlete-9', THEIRS]])
    await blocked(page, true)
  })

  test('Eigene Sicherung zurückspielen und zurücknehmen: die Meldung ist danach wieder bei derselben Person und sperrt', async ({ page }) => {
    const s = await setup(page, 'leer')
    await restore(page, file(THEIRS, 'Eigene Person')(s))
    await expect.poll(() => holder(page)).toEqual([['mein', 'athlete-1', THEIRS]])
    await blocked(page, true)
    await page.goto('/profil')
    await page.getByTestId('restore-undo').click()
    const confirm = page.getByTestId('restore-undo-confirm')
    if (await confirm.count()) await confirm.click()
    await expect.poll(async () => Object.keys(await people(page))).toEqual([OWN])
    expect(await holder(page)).toEqual([['mein', 'athlete-1', OWN]])
  })
})

test.describe('Nachprüfung: Zurückspielen mit mehreren Personen', () => {
  const OWN = '2026-02-02T08:00:00.000Z'
  const AT = '2026-03-03T08:00:00.000Z'
  /** Gefüllte eigene Person, dazu aus einer Sicherung zwei Athleten X und Y. */
  async function trainer(page: Page) {
    await seed(page)
    const s = await read(page, STORE)
    Object.assign(s.athletes[0], { id: 'athlete-1', createdAt: OWN, name: 'Trainer', isSelf: true })
    s.activeAthleteId = 'athlete-1'
    await put(page, STORE, s)
    const athletes = ['x', 'y'].map((n) => {
      const b = emptyAthlete(`athlete-${n}`)
      return { ...b, createdAt: AT, name: `Athlet ${n}`, isSelf: false, profile: { ...b.profile, onboardingCompletedAt: OWN }, trainingBlocks: [plan()] }
    })
    const file = { name: 's.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ format: 'KYDON_DATA_EXPORT', schemaVersion: s.version, appVersion: 'x', createdAt: `${day(-1)}T08:00:00.000Z`, data: { ...s, athletes, activeAthleteId: 'athlete-x', testDays: [] } })) }
    const restore = async () => {
      await page.goto('/profil')
      await page.getByLabel('Importieren').setInputFiles(file)
      await expect(page.getByTestId('restore')).toBeVisible()
      // Nach dem Zurücknehmen gelten sie als gelöscht und sind nicht vorgewählt.
      const deleted = page.getByTestId('restore-all-deleted')
      if (await deleted.count()) await deleted.check()
      await page.getByTestId('restore-apply').click()
      await expect(page.getByTestId('restore')).toHaveCount(0)
    }
    await restore()
    return restore
  }
  const undo = async (page: Page) => {
    await page.goto('/profil')
    await page.getByTestId('restore-undo').click()
    const confirm = page.getByTestId('restore-undo-confirm')
    if (await confirm.count()) await confirm.click()
    await expect.poll(async () => (await read(page, STORE)).athletes.map((a: Any) => a.id)).toEqual(['athlete-1'])
    await page.waitForTimeout(300)
  }
  const fromX = () => report(day(0), { id: 'vonX', athleteId: 'athlete-x', athleteCreatedAt: AT, sessionId: '', blockId: null, ask: false })

  test('Athlet X meldet, Zurückspielen zurückgenommen: die Meldung trifft nicht den Trainer', async ({ page }) => {
    test.fail(true, 'B10: followRestore bildet jede fehlende Person auf die eigene ab')
    await trainer(page)
    await put(page, REPORTS, [fromX()])
    await undo(page)
    expect((await read(page, REPORTS)).map((r: Any) => r.athleteId)).toEqual(['athlete-x'])
    await blocked(page, false)
  })

  test('Athlet X meldet, zurückgenommen, erneut eingespielt: X ist weiter gesperrt', async ({ page }) => {
    test.fail(true, 'B10: Die Meldung bleibt beim Trainer, X ist still entsperrt')
    const restore = await trainer(page)
    await put(page, REPORTS, [fromX()])
    await undo(page)
    await restore()
    const s = await read(page, STORE)
    expect(s.athletes.map((a: Any) => a.id)).toContain('athlete-x')
    await put(page, STORE, { ...s, activeAthleteId: 'athlete-x' })
    await blocked(page, true)
  })

  test('Laufende Einheit von X mit Satz, zurückgenommen: sie wird nicht zur Einheit des Trainers', async ({ page }) => {
    test.fail(true, 'B10: Auch die laufende Einheit samt Sätzen wechselt zum Trainer')
    await trainer(page)
    await put(page, ACTIVE, unit({ id: 'athlete-x', createdAt: AT }, 20, { sets: [{ part: 0, exerciseId: null, name: 'Kreuzheben', set: 1, reps: 5, weightKg: 100, rir: 2 }] }, 's-kraft', 0.01))
    await undo(page)
    expect((await read(page, ACTIVE)).athleteId).toBe('athlete-x')
  })
})

test.describe('Nachprüfung: Grenze «nur angesehen»', () => {
  const run = async (page: Page, w: Any) => {
    await put(page, ACTIVE, w)
    await home(page)
    await expect.poll(() => read(page, ACTIVE)).toBeNull()
    await page.waitForTimeout(300)
    return [(await athlete(page)).workouts.map((x: Any) => x.durationMin), (await read(page, REPORTS)).map((r: Any) => [r.sessionId, r.ask])]
  }
  for (const [s, log, rep] of [[59, [], [['', false]]], [60, [1], [['s-rad', true]]]] as const) {
    test(`${s} Sekunden mit Haken`, async ({ page }) => {
      await seed(page)
      expect(await run(page, unit(await athlete(page), s / 60))).toEqual([log, rep])
      await blocked(page, true)
    })
  }
  for (const [what, active, tick, log, rep] of [['30 Sekunden, dann Pause; Haken nach 45 Minuten Pause', 0.5, 45, [], [['', false]]], ['45 Minuten, dann Pause; Haken nach 15 Minuten Pause', 45, 60, [45], [['s-rad', true]]]] as const) {
    test(`${what}: die Pause zählt nicht`, async ({ page }) => {
      await seed(page)
      const start = Date.now() - 9 * HOUR
      expect(await run(page, { ...unit(await athlete(page), 1), startedAt: start, pausedAt: start + active * MIN, lastActiveAt: start + tick * MIN })).toEqual([log, rep])
    })
  }
  test('Vier Stunden geplant, 20 Sekunden angesehen, Haken: keiner Einheit zugeordnet', async ({ page }) => {
    test.fail(true, 'B11: Über drei Stunden geplant wird die Plandauer angenommen, darum gilt sie nie als nur angesehen')
    await seed(page)
    expect(await run(page, { ...unit(await athlete(page), 20 / 60, {}, 's-rad', 9), plannedMin: 240 })).toEqual([[], [['', false]]])
  })
  test('45 Minuten Uhr, Haken, mehrfach gewechselt, beide angekreuzt: jede Meldung genau einmal, die Zeit bleibt im Log', async ({ page }) => {
    await page.clock.install({ time: new Date(`${day(0)}T08:00:00Z`) })
    await seed(page)
    await page.goto(`/plan/heute?s=s-rad&d=${day(0)}`)
    await page.getByTestId('player-pain').check()
    await page.clock.setSystemTime(new Date(`${day(0)}T08:45:00Z`))
    for (const name of ['Krafttag', 'Radtag', 'Krafttag', 'Radtag', 'Krafttag']) {
      await page.getByRole('group').getByRole('button', { name }).click()
      await page.waitForTimeout(150)
    }
    await page.getByTestId('player-pain').check()
    await page.waitForTimeout(300)
    await page.goto('about:blank')
    await page.clock.setSystemTime(new Date(`${day(0)}T16:00:00Z`))
    await home(page)
    await expect.poll(() => read(page, ACTIVE)).toBeNull()
    expect((await athlete(page)).workouts.map((w: Any) => [w.title, w.durationMin])).toEqual([['Krafttag', 45]])
    expect((await read(page, REPORTS)).map((r: Any) => r.sessionId)).toEqual(['', 's-kraft'])
  })
})

test.describe('Unbekannte Kennung (langzeit-ui, «vergessen mit unbekannter Kennung»)', () => {
  const sets = [{ part: 0, exerciseId: null, name: 'Kreuzheben', set: 1, reps: 5, weightKg: 100, rir: 2 }]
  for (const old of [true, false]) {
    test(old ? 'Altbestand ohne Anlagezeitpunkt: beim gewählten Athleten gesichert wie bisher' : 'Mit Anlagezeitpunkt einer Person, die es hier nicht gibt: nicht gesichert, aber auch nicht gelöscht, und der Hinweis nennt sie', async ({ page }) => {
      await seed(page)
      const w = { ...unit(await athlete(page), 30, { sets, finish: undefined }, 's-kraft'), athleteId: 'gibt-es-nicht', ...(old ? { athleteCreatedAt: undefined } : {}) }
      await put(page, ACTIVE, w)
      await home(page)
      if (old) await expect.poll(async () => (await athlete(page)).workouts.length).toBe(1)
      else {
        await page.waitForTimeout(2_000)
        expect((await athlete(page)).workouts).toEqual([])
        expect((await read(page, ACTIVE)).data.sets).toHaveLength(1)
        await page.goto(`/plan/heute?s=s-rad&d=${day(0)}`)
        await expect(page.getByTestId('workout-conflict-absent')).toBeVisible()
        expect((await read(page, ACTIVE)).data.sets).toHaveLength(1)
      }
    })
  }
})

test.describe('Texte in acht Sprachen bei 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } })
  for (const lang of ['de', 'en', 'fr', 'es', 'nl', 'da', 'nb', 'sv']) {
    test(`${lang}: Hinweise passen, keine fehlenden Schlüssel, Knöpfe mindestens 44 px`, async ({ page }) => {
      test.setTimeout(90_000)
      await seed(page)
      const a = await athlete(page)
      await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
      const look = async (id: string) => {
        const el = page.getByTestId(id)
        await expect(el).toBeVisible()
        const m = await el.evaluate((e) => ({ over: e.scrollWidth - e.clientWidth, right: e.getBoundingClientRect().right, left: e.getBoundingClientRect().left, page: document.documentElement.scrollWidth, low: [...e.querySelectorAll('button,a')].map((b) => Math.min(b.getBoundingClientRect().height)).filter((h) => h < 44) }))
        expect(m.over, id).toBeLessThanOrEqual(0)
        expect(m.left, id).toBeGreaterThanOrEqual(0)
        expect(m.right, id).toBeLessThanOrEqual(320)
        expect(m.page, id).toBeLessThanOrEqual(320)
        expect(m.low, id).toEqual([])
        const text = await el.innerText()
        expect(text, id).not.toMatch(/workout\.|player\.|\{\{/)
      }
      await put(page, REPORTS, [report(day(-15), { title: 'Oberkörperkrafttagdonnerstag mit Zusatz' }), report(day(-16), { id: 'r2', pain: false, feedback: 3 })])
      await page.goto('/')
      await look('report-unanswered')
      // Getrennt geladen: gleichzeitig verpasst der Hinweis nach dem Sichern gelegentlich sein Ereignis (B8).
      await page.evaluate((k) => localStorage.removeItem(k), REPORTS)
      await put(page, ACTIVE, unit(a, 2))
      await page.goto('/')
      await look('forgotten-notice')
      await page.evaluate((k) => localStorage.removeItem(k), REPORTS)
      await page.goto(`/plan/heute?s=s-kraft&d=${day(0)}`)
      await page.getByTestId('player-pain').check()
      await page.getByRole('group').getByRole('button', { name: 'Radtag' }).click()
      await look('player-viewed-pain')
      await page.getByTestId('player-viewed-pain-keep').click()
      await look('player-viewed-pain-kept')
      await put(page, ACTIVE, { ...unit(a, 2, {}, 's-kraft', 0.01), athleteCreatedAt: '2020-01-01T00:00:00.000Z' })
      await page.goto('/plan/heute')
      await look('workout-conflict')
    })
  }
})
