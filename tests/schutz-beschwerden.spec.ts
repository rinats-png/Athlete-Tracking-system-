import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { painRecently } from '../src/domain/adaptation'
import { progressionBlockers } from '../src/domain/progression'
import { askState, lockingReports, type PendingReport } from '../src/domain/pendingReport'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'
import { openGuest } from './helpers'

/**
 * Betreiberentscheidungen 23.12., Abschnitt D, 31 und 32: Eine unbeantwortete
 * Nachfrage schliesst nach 14 Tagen als «nicht beantwortet» (nie als
 * beschwerdefrei); Beschwerden einer nur angesehenen Einheit werden keiner
 * Einheit zugeordnet, lassen sich aber festhalten. Dazu zwei Reste am selben
 * Weg: zurückgespielte Sicherung und «Verwerfen» bei abwesender Person.
 */
type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
const REPORTS = 'kydon.workout.reports.v1'
const ACTIVE = 'kydon.workout.active.v1'
const STORE = 'kydon.data.v1'
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)

const report = (ago: number, extra: Partial<PendingReport> = {}): PendingReport => ({
  id: 'r', athleteId: 'athlete-1', owner: null, sessionId: 's-a', blockId: 'b-eigen', slot: day(-ago), day: day(-ago), title: 'Krafttag',
  pain: true, feedback: null, minutes: 20, sets: [], swaps: [], workoutId: null, ask: true, ...extra,
})

/** Eigener Plan mit zwei heute fälligen Einheiten. */
function plan(): StoredTrainingBlock {
  const now = `${day(-20)}T08:00:00.000Z`
  const weekday = new Date(`${day(0)}T12:00:00Z`).getUTCDay() || 7
  const block = createOwnBlock({ id: 'b-eigen', name: 'Eigenplan', family: null, disciplineId: null, phase: 'BUILD', weeks: 6, startDay: day(-14), now })
  const r = addOwnSession(block, { id: 's-a', day: weekday, intent: 'MAX_STRENGTH', title: 'Krafttag', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, now)
  if (!r.ok) throw new Error(r.error)
  const first = { ...r.block.sessions[0], blocks: [{ type: 'exercise' as const, exerciseKey: null, name: 'Kreuzheben', sets: 3, reps: 5, load: '100 kg' }] }
  // Derselbe Wochentag doppelt geht über die Oberfläche nicht; verschoben kommt es vor.
  return { ...r.block, sessions: [first, { ...first, id: 's-b', title: 'Zugtag' }] }
}

const put = (page: Page, key: string, value: unknown) => page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(value)] as const)
const read = (page: Page, key: string): Promise<Any> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key)
const athlete = async (page: Page): Promise<Any> => {
  const s = await read(page, STORE)
  return s.athletes.find((a: Any) => a.id === s.activeAthleteId)
}
async function seed(page: Page, reports: (a: Any) => PendingReport[] = () => []) {
  await openGuest(page)
  const s = await read(page, STORE)
  const a = s.athletes.find((x: Any) => x.id === s.activeAthleteId)
  a.trainingBlocks = [plan()]
  await put(page, STORE, s)
  const user = (await read(page, 'kydon.auth'))?.user?.id ?? null
  const list = reports(a).map((r) => ({ ...r, athleteId: a.id, owner: user }))
  if (list.length) await put(page, REPORTS, list)
  await page.evaluate(() => localStorage.setItem('kydon.sensitive.consent.v1', JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' })))
}
const blocked = async (page: Page, yes: boolean) => {
  await page.goto('/plan/block')
  await page.getByTestId('own-adjust-10').click()
  await expect(page.getByTestId('own-adjust-preview')).toBeVisible()
  await expect(page.getByTestId('own-adjust-blocked')).toHaveCount(yes ? 1 : 0)
}
const axe = async (page: Page, within: string) => {
  const r = await new AxeBuilder({ page }).include(within).analyze()
  expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([])
}

test.describe('31 Regel: nicht beantwortet ist ein eigener Zustand', () => {
  test('Tag 14 offen und sperrt, Tag 15 nicht beantwortet; die Sperre geht durch das Schliessen nicht früher auf', () => {
    expect(askState(report(14), day(0))).toBe('open')
    expect(askState(report(15), day(0))).toBe('unanswered')
    expect(askState(report(30, { ask: false }), day(0))).toBe('none')
    for (const ago of [0, 13, 14, 15, 16, 40]) {
      const block = { completions: [{ pain: true, day: day(-ago) }] } as unknown as StoredTrainingBlock
      // Geschlossen wird erst, wenn die Sperre ohnehin abgelaufen ist.
      expect(askState(report(ago), day(0)) === 'unanswered', `Tag ${ago}`).toBe(!painRecently([block], day(0)))
    }
  })

  test('Eine nicht beantwortete Meldung wird nie zur Erledigung (auch nicht «ohne Beschwerden»)', () => {
    const list = [report(14, { id: 'offen' }), report(15, { id: 'zu', pain: false, feedback: 4 }), report(15, { id: 'ohne-einheit', ask: false })]
    expect(lockingReports(list, day(0)).map((r) => r.id)).toEqual(['offen', 'ohne-einheit'])
  })
})

test('B14: auch eine Meldung mit Datum in der Zukunft (Uhr zurück) sperrt die Lasthinweise', () => {
  const blocks = [{ ...plan(), completions: [{ pain: true, day: day(3) }] } as unknown as StoredTrainingBlock]
  expect(progressionBlockers({ today: day(0), session: { id: 'frei', note: '' } as never, blocks: blocks.map((b) => ({ ...b, status: 'closed' as const })), recent: [] })).toContain('pain')
})

test.describe('31 Am Bildschirm', () => {
  test('Nach 14 Tagen: keine Frage mehr, sichtbarer Hinweis, nichts als erledigt oder beschwerdefrei gespeichert', async ({ page }) => {
    await seed(page, () => [report(15)])
    await page.goto('/')
    const note = page.getByTestId('report-unanswered')
    await expect(note).toContainText('Nicht beantwortet')
    await expect(note).toContainText('Krafttag')
    await expect(note).toContainText('nicht als beschwerdefrei')
    await expect(note).toContainText('angekreuzt')
    await expect(page.getByTestId('report-ask')).toHaveCount(0)
    await axe(page, '[data-testid="report-unanswered"]')
    // Bleibt, bis er bestätigt ist.
    await page.reload()
    await page.getByTestId('report-unanswered-ok').click()
    await expect(note).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect(note).toHaveCount(0)
    // Die Meldung bleibt als «nicht beantwortet» erhalten; im Plan steht nichts.
    expect((await read(page, REPORTS)).map((r: Any) => [r.ask, r.pain, r.noticed])).toEqual([[true, true, true]])
    expect((await athlete(page)).trainingBlocks[0].completions).toEqual([])
  })

  test('Ohne Haken bei den Beschwerden sagt der Hinweis nicht, es habe keine gegeben', async ({ page }) => {
    await seed(page, () => [report(15, { pain: false, feedback: 4 })])
    await page.goto('/')
    await expect(page.getByTestId('report-unanswered')).toContainText('heisst nicht, dass es keine gab')
  })

  test('Am 14. Tag wird weiter gefragt und gesperrt', async ({ page }) => {
    await seed(page, () => [report(14)])
    await page.goto('/')
    await expect(page.getByTestId('report-ask')).toBeVisible()
    await expect(page.getByTestId('report-unanswered')).toHaveCount(0)
    await blocked(page, true)
  })

  test('Gleiche Kennung, andere Person: kein Hinweis', async ({ page }) => {
    await seed(page, () => [report(15, { athleteCreatedAt: '2020-01-01T00:00:00.000Z' })])
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await page.waitForTimeout(500)
    await expect(page.getByTestId('report-unanswered')).toHaveCount(0)
  })
})

test.describe('32 Beschwerden einer nur angesehenen Einheit', () => {
  const tickAndSwitch = async (page: Page) => {
    await seed(page)
    await page.goto('/plan/heute')
    await page.getByTestId('player-pain').check()
    await page.getByRole('group').getByRole('button', { name: 'Zugtag' }).click()
    await expect(page.getByTestId('player-pain')).not.toBeChecked()
  }
  const save = async (page: Page) => {
    await page.getByTestId('player-rpe-6').click()
    await page.getByTestId('player-done').click()
    await expect.poll(async () => (await athlete(page)).trainingBlocks[0].completions.length).toBe(1)
    return (await athlete(page)).trainingBlocks[0].completions[0]
  }

  test('Der Bildschirm sagt es; ohne Zutun wird nichts zugeordnet', async ({ page }) => {
    await tickAndSwitch(page)
    const note = page.getByTestId('player-viewed-pain')
    await expect(note).toContainText('Krafttag')
    await expect(note).toContainText('nicht in die gezeigte Einheit')
    // B13: was beim Speichern geschieht, steht vorher da.
    await expect(note).toContainText('14 Tage')
    await axe(page, '[data-testid="player-viewed-pain"]')
    const c = await save(page)
    expect([c.sessionId, c.pain]).toEqual(['s-b', false])
    // Nicht verloren: beim Sichern der anderen Einheit ohne Einheit gemerkt, mit Sperre.
    expect((await read(page, REPORTS)).map((r: Any) => [r.sessionId, r.pain, r.ask])).toEqual([['', true, false]])
    await blocked(page, true)
  })

  test('Verlassene Einheit mit Dauer: beim Sichern der anderen gehören die Beschwerden zu ihr, mit Nachfrage', async ({ page }) => {
    await seed(page)
    await page.goto('/plan/heute')
    await page.getByTestId('player-minutes').fill('40')
    await page.getByTestId('player-pain').check()
    await page.getByRole('group').getByRole('button', { name: 'Zugtag' }).click()
    await expect(page.getByTestId('player-viewed-pain')).toBeVisible()
    await expect(page.getByTestId('player-viewed-pain-keep')).toHaveCount(0)
    await save(page)
    expect((await read(page, REPORTS)).map((r: Any) => [r.sessionId, r.minutes, r.pain, r.ask])).toEqual([['s-a', 40, true, true]])
  })

  test('«Trotzdem festhalten»: ohne Einheit gemerkt, sperrt, und die gespeicherte Einheit bleibt ohne Haken', async ({ page }) => {
    await tickAndSwitch(page)
    await page.getByTestId('player-viewed-pain-keep').click()
    await expect(page.getByTestId('player-viewed-pain')).toHaveCount(0)
    await expect(page.getByTestId('player-viewed-pain-kept')).toContainText('14 Tage')
    await axe(page, '[data-testid="player-viewed-pain-kept"]')
    expect((await read(page, REPORTS)).map((r: Any) => [r.sessionId, r.blockId, r.pain, r.ask])).toEqual([['', null, true, false]])
    // Zurück bei der ersten Einheit ist der Haken weg: nicht zweimal, nicht ihr zugeordnet.
    await page.getByRole('group').getByRole('button', { name: 'Krafttag' }).click()
    await expect(page.getByTestId('player-pain')).not.toBeChecked()
    await blocked(page, true)
    expect((await athlete(page)).trainingBlocks[0].completions).toEqual([])
  })

  test('Nach dem Neuladen steht der Satz noch da', async ({ page }) => {
    await tickAndSwitch(page)
    await expect.poll(() => read(page, ACTIVE).then((w: Any) => Object.keys(w?.data?.units ?? {}).length)).toBeGreaterThan(0)
    await page.reload()
    await expect(page.getByTestId('player-viewed-pain')).toBeVisible()
  })
})

test.describe('32 Sichern über die Adresse der Einheit (der Player startet schon beim Öffnen)', () => {
  /** Vor vier Stunden kurz (unter einer Minute) geöffnet, nichts abgehakt, nicht bewertet, keine Uhr: nur der Haken bei den Beschwerden. */
  const viewedUnit = (athlete: Any, extra: Any = {}) => {
    const at = Date.now() - 4 * 3_600_000
    return { v: 1, kind: 'plan', title: 'Krafttag', path: `/plan/heute?s=s-a&d=${day(0)}`, startedAt: at - 20_000, lastActiveAt: at, pausedAt: null, pausedMs: 0, restEnd: null, athleteId: athlete.id, athleteCreatedAt: athlete.createdAt, data: { finish: { rpe: null, minutes: null, feedback: null, pain: true }, ...extra } }
  }

  test('Nur angesehen: keiner Einheit zugeordnet, keine Nachfrage, die Sperre greift', async ({ page }) => {
    await seed(page)
    await put(page, ACTIVE, viewedUnit(await athlete(page)))
    await page.goto('/')
    await expect(page.getByTestId('forgotten-notice')).toContainText('gehören zu keiner')
    await expect(page.getByTestId('report-ask')).toHaveCount(0)
    expect((await read(page, REPORTS)).map((r: Any) => [r.sessionId, r.blockId, r.pain, r.ask])).toEqual([['', null, true, false]])
    expect((await athlete(page)).trainingBlocks[0].completions).toEqual([])
    await axe(page, '[data-testid="forgotten-notice"]')
    await blocked(page, true)
  })

  test('Zeit vergangen und nur der Haken: eine Einheit, sie steht im Log und wird nachgefragt', async ({ page }) => {
    await seed(page)
    const w = viewedUnit(await athlete(page))
    await put(page, ACTIVE, { ...w, startedAt: w.lastActiveAt - 45 * 60_000 })
    await page.goto('/')
    await expect(page.getByTestId('report-ask')).toBeVisible()
    expect((await athlete(page)).workouts.map((x: Any) => x.durationMin)).toEqual([45])
  })

  test('Mit abgehaktem Satz bleibt es bei der Nachfrage zu dieser Einheit', async ({ page }) => {
    await seed(page)
    await put(page, ACTIVE, viewedUnit(await athlete(page), { sets: [{ part: 0, exerciseId: null, name: 'Kreuzheben', set: 1, reps: 5, weightKg: 100, rir: 2 }] }))
    await page.goto('/')
    await expect(page.getByTestId('report-ask')).toBeVisible()
    expect((await read(page, REPORTS)).map((r: Any) => r.sessionId)).toEqual(['s-a'])
  })
})

test.describe('B12: Hinweis nach dem Sichern widerspricht sich nicht', () => {
  const drafts = (a: Any, finish: Any) => {
    const at = Date.now() - 4 * 3_600_000
    return { v: 1, kind: 'plan', title: 'Zugtag', path: `/plan/heute?s=s-b&d=${day(0)}`, startedAt: at - 45 * 60_000, lastActiveAt: at, pausedAt: null, pausedMs: 0, restEnd: null, athleteId: a.id, athleteCreatedAt: a.createdAt, data: { units: { [`s-a|${day(0)}`]: { logger: null, finish: { rpe: null, minutes: null, feedback: null, pain: true, ...finish } } } } }
  }
  test('Gezeigte Einheit gesichert, Haken der verlassenen ohne Einheit: der Satz sagt, wozu die Beschwerden nicht gehören', async ({ page }) => {
    await seed(page)
    await put(page, ACTIVE, drafts(await athlete(page), {}))
    await page.goto('/')
    await expect(page.getByTestId('forgotten-report')).toContainText('Die angekreuzten Beschwerden gehören zu keiner')
  })
  test('Nichts ins Log gesichert: die Überschrift behauptet kein Sichern', async ({ page }) => {
    await seed(page)
    const w = drafts(await athlete(page), { minutes: 50 })
    await put(page, ACTIVE, { ...w, startedAt: w.lastActiveAt - 20_000 })
    await page.goto('/')
    const note = page.getByTestId('forgotten-notice')
    await expect(note).toContainText('Geöffnete Einheit beendet')
    await expect(note).not.toContainText('gesichert:')
  })
})

test.describe('Sperre und Verwerfen: Reste in denselben Dateien', () => {
  test('Zurückgespielte Sicherung mit anderem Anlagezeitpunkt: die Meldung derselben Person sperrt weiter', async ({ page }) => {
    await openGuest(page)
    const blank = await read(page, STORE)
    await seed(page)
    await page.goto('/profil')
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportieren' }).first().click()])
    const chunks: Buffer[] = []
    for await (const c of await dl.createReadStream()) chunks.push(c as Buffer)
    const older = '2020-01-01T00:00:00.000Z'
    const exported = (await athlete(page)).createdAt
    const file = Buffer.concat(chunks).toString('utf8').split(exported).join(older)
    // Frisch angefangen (leere Person, eigener Anlagezeitpunkt), Beschwerden gemerkt, dann die Sicherung zurück.
    const person = blank.athletes[0]
    await put(page, STORE, blank)
    const user = (await read(page, 'kydon.auth'))?.user?.id ?? null
    await put(page, REPORTS, [report(1, { athleteId: person.id, athleteCreatedAt: person.createdAt, owner: user, blockId: null, ask: false })])
    await page.reload()
    await page.getByLabel('Importieren').setInputFiles({ name: 'sicherung.json', mimeType: 'application/json', buffer: Buffer.from(file) })
    await page.getByTestId('restore-apply').click()
    await expect.poll(async () => (await athlete(page)).createdAt).toBe(older)
    await blocked(page, true)
  })

  test('Konflikt mit der Einheit einer Person, die hier nicht vorliegt: der Hinweis sagt, was «Verwerfen» löscht', async ({ page }) => {
    await seed(page)
    const at = Date.now() - 60_000
    await put(page, ACTIVE, { v: 1, kind: 'plan', title: 'Fremde Einheit', path: `/plan/heute?s=s-x&d=${day(0)}`, startedAt: at, lastActiveAt: at, pausedAt: null, pausedMs: 0, restEnd: null, athleteId: 'athlete-1', athleteCreatedAt: '2020-01-01T00:00:00.000Z', data: { finish: { rpe: null, minutes: null, feedback: null, pain: true } } })
    await page.goto('/plan/heute')
    await expect(page.getByTestId('workout-conflict-absent')).toContainText('nicht vorliegt')
    await axe(page, '[data-testid="workout-conflict"]')
  })
})
