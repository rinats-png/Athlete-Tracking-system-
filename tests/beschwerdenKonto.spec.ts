import { expect, test, type Page } from '@playwright/test'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'
import { openGuest, stubSession } from './helpers'

/**
 * Noch nicht gespeicherte Beschwerden (`lib/pendingReports.ts`) sind an Konto
 * und Athlet gebunden (Betreiberentscheidung 08, Punkt 1.2). Nur nachgebaute
 * Konten: dieselbe Ablage, andere gespeicherte Sitzung.
 */
const ACTIVE = 'kydon.workout.active.v1'
const STORE = 'kydon.data.v1'

type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)
const unitPath = `/plan/heute?s=s-heute&d=${day(0)}`

function block(foreign: boolean): StoredTrainingBlock {
  const now = `${day(-20)}T08:00:00.000Z`
  const weekday = new Date(`${day(0)}T12:00:00Z`).getUTCDay() || 7
  const r = addOwnSession(createOwnBlock({ id: foreign ? 'b-tpl' : 'b-eigen', name: foreign ? 'Vorlagenplan' : 'Eigenplan', family: null, disciplineId: null, phase: 'BUILD', weeks: 6, startDay: day(-14), now }), { id: 's-heute', day: weekday, intent: 'MAX_STRENGTH', title: 'Krafttag', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, now)
  if (!r.ok) throw new Error(r.error)
  const s = { ...r.block.sessions[0], blocks: [{ type: 'exercise' as const, exerciseKey: null, name: 'Kreuzheben', sets: 3, reps: 5, load: '100 kg' }] }
  return { ...r.block, templateId: foreign ? 'grappling_gpp' : null, sessions: [s] }
}
function runningUnit(extra: Record<string, unknown> = {}): Any {
  const at = Date.now() - 60_000
  const sets = [1, 2].map((set) => ({ part: 0, exerciseId: null, name: 'Kreuzheben', set, reps: 5, weightKg: 100, rir: 2 }))
  return { v: 1, kind: 'plan', title: 'Krafttag', path: unitPath, startedAt: at - 20 * 60_000, lastActiveAt: at, pausedAt: null, pausedMs: 0, restEnd: null, data: { sets, ...extra } }
}

const put = (page: Page, key: string, value: unknown) => page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(value)] as const)
const read = (page: Page, key: string): Promise<Any> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key)
const athlete = async (page: Page): Promise<Any> => {
  const s = await read(page, STORE)
  return s.athletes.find((a: Any) => a.id === s.activeAthleteId)
}
async function seed(page: Page, blocks: StoredTrainingBlock[], unit?: unknown) {
  await openGuest(page)
  const s = await read(page, STORE)
  s.athletes.find((a: Any) => a.id === s.activeAthleteId).trainingBlocks = blocks
  await put(page, STORE, s)
  await page.evaluate(() => localStorage.setItem('kydon.sensitive.consent.v1', JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' })))
  if (unit) await put(page, ACTIVE, unit)
}
test.describe('Beschwerden auf dem Gerät gehören einem Konto und einem Athleten', () => {
  const REPORTS = 'kydon.workout.reports.v1'
  const OTHER = '00000000-0000-4000-8000-0000000000b2'
  const stale = () => {
    const u = runningUnit({ finish: { rpe: null, minutes: null, feedback: 4, pain: true } })
    return { ...u, startedAt: u.startedAt - 4 * 3_600_000, lastActiveAt: u.lastActiveAt - 4 * 3_600_000 }
  }
  /** Abmelden und mit einem anderen (nachgebauten) Konto anmelden: dieselbe Ablage, andere Sitzung. */
  const signIn = async (page: Page, id?: string) => {
    await put(page, 'kydon.auth', stubSession(id ? 'zwei@baseline.test' : undefined, id))
    await page.goto('/')
  }
  const blocked = async (page: Page, yes: boolean) => {
    await page.goto('/plan/block')
    await page.getByTestId('own-adjust-10').click()
    await expect(page.getByTestId('own-adjust-preview')).toBeVisible()
    await expect(page.getByTestId('own-adjust-blocked')).toHaveCount(yes ? 1 : 0)
  }

  test('Anderes Konto: keine Frage, kein Hinweis, keine Sperre; beim ersten bleibt alles', async ({ page }) => {
    await seed(page, [block(false)], stale())
    await page.goto('/')
    await expect(page.getByTestId('report-ask')).toBeVisible()
    await signIn(page, OTHER)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect(page.getByTestId('report-ask')).toHaveCount(0)
    await expect(page.getByTestId('forgotten-notice')).toHaveCount(0)
    // Der Bestand gehört dem ersten Konto: Das andere hat seinen eigenen Platz und sieht den Plan gar nicht.
    await page.goto('/plan/block')
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect(page.getByText(/Eigenplan|Krafttag/)).toHaveCount(0)
    await expect(page.getByTestId('own-adjust-10')).toHaveCount(0)
    await signIn(page)
    await expect(page.getByTestId('report-ask')).toBeVisible()
    await blocked(page, true)
    await page.getByTestId('report-rpe-6').click()
    await expect.poll(async () => (await athlete(page)).trainingBlocks[0].completions.map((c: Any) => c.pain)).toEqual([true])
  })

  test('Von Konto A begonnen, unter Konto B automatisch gesichert: die Meldung bleibt bei A', async ({ page }) => {
    await seed(page, [block(false)], { ...stale(), user: '00000000-0000-4000-8000-000000000001' })
    await signIn(page, OTHER)
    await expect.poll(() => read(page, REPORTS).then((r: Any) => r?.length ?? 0)).toBe(1)
    await expect(page.getByTestId('report-ask')).toHaveCount(0)
    await expect(page.getByTestId('forgotten-notice')).toHaveCount(0)
    await blocked(page, false)
    // Der noch unbelegte Bestand gehört jetzt B; A bekommt beim Anmelden einen eigenen Platz. Die Meldung trägt weiter A und geht nicht an B über.
    const vonA = await read(page, REPORTS)
    expect(vonA.map((r: Any) => r.owner)).toEqual(['00000000-0000-4000-8000-000000000001'])
    await signIn(page)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    expect(await read(page, REPORTS)).toEqual(vonA)
    await signIn(page, OTHER)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect(page.getByTestId('report-ask')).toHaveCount(0)
  })

  test('Begonnen wird mit Konto: die laufende Einheit merkt sich, wer sie startete', async ({ page }) => {
    await seed(page, [block(false)])
    await page.goto('/plan/heute')
    await page.locator('[data-testid^="setlog-tick-"]').first().click()
    await expect.poll(() => read(page, ACTIVE).then((w: Any) => w?.user)).toBe('00000000-0000-4000-8000-000000000001')
  })

  test('Trainer wechselt den Athleten: nur beim betroffenen gefragt und gesperrt, auch wenn er gelöscht ist', async ({ page }) => {
    await seed(page, [block(false)], stale())
    await page.goto('/')
    await expect(page.getByTestId('report-ask')).toBeVisible()
    const s = await read(page, STORE)
    const first = s.activeAthleteId
    const second = { ...structuredClone(s.athletes[0]), id: 'a-zwei', name: 'Zweite Person', workouts: [], diary: [], trainingBlocks: [{ ...block(false), id: 'b-zwei', sessions: block(false).sessions.map((x) => ({ ...x, id: 's-zwei' })) }] }
    s.athletes.push(second)
    s.activeAthleteId = second.id
    await put(page, STORE, s)
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect(page.getByTestId('report-ask')).toHaveCount(0)
    await blocked(page, false)
    // Zurück beim ersten: alles noch da.
    const t = await read(page, STORE)
    t.activeAthleteId = first
    await put(page, STORE, t)
    await page.goto('/')
    await expect(page.getByTestId('report-ask')).toBeVisible()
    // Der erste wird gelöscht: die Meldung geht nicht auf die zweite Person über.
    const u = await read(page, STORE)
    u.athletes = u.athletes.filter((a: Any) => a.id !== first)
    u.activeAthleteId = second.id
    await put(page, STORE, u)
    await blocked(page, false)
    expect(await read(page, REPORTS)).toHaveLength(1)
  })
})
