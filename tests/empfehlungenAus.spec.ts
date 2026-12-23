import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { adviceModeOf } from '../src/domain/planMode'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'
import { openDemo, openGuest } from './helpers'

/**
 * Betreiberentscheidung 08, Nr. 10: Ungeprüfte Trainingsregeln erzeugen keine
 * automatischen, auf die Person bezogenen Empfehlungen. Gespeicherte Pläne
 * und von Hand gewählte Methoden bleiben bedienbar.
 */
const day = (off: number) => new Date(Date.now() + off * 86_400_000).toISOString().slice(0, 10)
const NOW = `${day(-10)}T08:00:00.000Z`
const go = (page: Page, path: string) => page.goto(path, { waitUntil: 'domcontentloaded' })

/** Gespeicherter Bibliotheksplan mit zwei Rückmeldungen «zu leicht». */
function libraryBlock(weeks = 6, startDay = day(-10)): StoredTrainingBlock {
  const r = addOwnSession(
    createOwnBlock({ id: 'b-lib', name: 'Bibliotheksplan', family: null, disciplineId: null, phase: 'BUILD', weeks, startDay, now: NOW }),
    { id: 's-a', day: 2, intent: 'MAX_STRENGTH', title: 'Beine', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, NOW)
  if (!r.ok) throw new Error(r.error)
  const done = (n: number) => ({ sessionId: 's-a', day: day(n), diarySessionId: null, rpe: 7, durationMin: 60, sets: [], feedback: 1, pain: false, avgHr: null, maxHr: null, planDay: null, swaps: [] })
  return {
    ...r.block,
    libraryPlanId: 'PLN_STR_BASE_8W',
    libraryVersion: '4',
    sessions: r.block.sessions.map((s) => ({ ...s, kind: 'library' as const, ruleId: 'MR_TS19', blocks: [{ type: 'library_exercise' as const, exerciseId: 'EX_KB_082_GOBLET_SQUAT', name: 'Goblet Squat', sets: 3, reps: '6–8', rpe: 8, restS: 120, intensity: null, intent: 'MAX_STRENGTH', role: 'primary' as const, ruleId: 'MR_TS19', note: '' }] })),
    completions: [done(-6), done(-3)],
  }
}

async function seed(page: Page, blocks: StoredTrainingBlock[]) {
  await openGuest(page)
  await page.evaluate((list) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    s.athletes.find((x: { id: string }) => x.id === s.activeAthleteId).trainingBlocks = list
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
    localStorage.setItem('kydon.sensitive.consent.v1', JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-10-13T09:00:00.000Z', version: '2026-10-13' }))
  }, blocks as unknown as Record<string, unknown>[])
}

test('Schalter: Vorschau allein empfiehlt nichts, auch wenn die Variable fehlt', () => {
  for (const advice of [undefined, '', 'off', 'on', 'true']) expect(adviceModeOf('preview', advice)).toBe('off')
  expect(adviceModeOf('preview', 'preview')).toBe('preview')
  // `live` lässt ohnehin nur geprüfte Regeln zu; der Schalter öffnet den Bereich nie allein.
  expect(adviceModeOf('on', undefined)).toBe('live')
  for (const plan of [undefined, 'off']) expect(adviceModeOf(plan, 'preview')).toBe('off')
})

test('die Auslieferung schaltet automatische Empfehlungen nicht ein', () => {
  const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8')
  // Jede Nennung ausserhalb eines Kommentars, gleich in welcher Schreibweise.
  expect(toml.replace(/^\s*#.*$/gm, '')).not.toContain('VITE_PLAN_ADVICE')
})

test.describe('Bau wie die Auslieferung: Vorschau ohne automatische Empfehlungen', () => {
  test.skip(process.env.VITE_TRAINING_PLAN !== 'preview' || process.env.VITE_PLAN_ADVICE === 'preview', 'Bau mit automatischen Empfehlungen oder ohne Vorschau')

  test('kein berechneter Plan und keine Planempfehlung', async ({ page }) => {
    await openDemo(page)
    // Alte Verweise und Lesezeichen landen bei der Wahl des Weges, nicht in einer Sackgasse.
    for (const path of ['/plan/pruefung', '/plan/neu?phase=SPECIFIC', '/plan/waehlen']) {
      await go(page, path)
      await expect(page).toHaveURL(/\/plan\/waehlen$/)
      await expect(page.getByTestId('way-library')).toHaveAttribute('href', '/plan/programme')
      await expect(page.getByTestId('way-own')).toHaveAttribute('href', '/plan/eigen')
      for (const id of ['way-computed', 'coach-rec', 'gate-compute', 'gate-preview', 'plan-preview']) await expect(page.getByTestId(id)).toHaveCount(0)
    }
  })

  test('gespeicherter Bibliotheksplan bleibt offen, ohne Vorschlag aus Rückmeldungen', async ({ page }) => {
    await seed(page, [libraryBlock()])
    await go(page, '/plan/block')
    await expect(page.getByTestId('adjust-panel')).toBeVisible()
    await expect(page.getByTestId('adjust-suggested')).toHaveCount(0)
    // Der eigene Wunsch bleibt.
    await page.getByTestId('adjust--10').click()
    await expect(page.getByTestId('adjust-preview')).toBeVisible()
    await go(page, '/plan')
    await expect(page.getByTestId('hub-block')).toBeVisible()
  })

  test('nach dem Blockende keine vorgeschlagene Phase', async ({ page }) => {
    await seed(page, [libraryBlock(1, day(-21))])
    await go(page, '/plan/block')
    await expect(page.getByTestId('block-report')).toBeVisible()
    await expect(page.getByTestId('block-next')).toHaveCount(0)
  })

  test('Reduktionssätze: von Hand wählbar, die leichtere Last trägt der Mensch ein', async ({ page }) => {
    await openGuest(page)
    await go(page, '/plan/frei/neu')
    await page.getByTestId('free-search').fill('goblet')
    await page.getByTestId('free-add-EX_KB_082_GOBLET_SQUAT').click()
    await page.getByTestId('free-build-start').click()
    await page.getByTestId('setlog-stage-close').click()
    await page.getByTestId('setfmt-open-0').click()
    await page.getByTestId('setfmt-0-drop_sets').click()
    await page.getByTestId('setlog-0-0-weightKg').fill('100')
    await page.getByTestId('setlog-0-0-reps').fill('5')
    await page.getByTestId('setlog-tick-0-0').click()
    await expect(page.getByTestId('setlog-0-1-weightKg')).toHaveValue('')
    await page.getByTestId('setlog-0-1-weightKg').fill('70')
    await expect(page.getByTestId('setlog-0-1-weightKg')).toHaveValue('70')
  })
})

/** Läuft in beiden Bauten: mit Schalter steht das Tempo aus dem Test da, ohne ihn nicht. */
test('Zieltempo aus dem Laufzeittest nur mit dem Schalter', async ({ page }) => {
  test.skip(process.env.VITE_TRAINING_PLAN !== 'preview', 'nur im Vorschaubau')
  const today = day(0)
  const weekday = ((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7) + 1
  const b = libraryBlock()
  const run = { ...b, completions: [], startDay: day(1 - weekday), sessions: b.sessions.map((s) => ({ ...s, day: weekday, highIntensity: false, blocks: [{ type: 'library_conditioning' as const, modality: 'LAUFEN', description: '5 × 2000 m', durationMin: null, distance: null, zone: null, note: '' }] })) } as StoredTrainingBlock
  await openDemo(page)
  await page.evaluate(([bl, on]) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const a = d.athletes[0]
    a.trainingBlocks = [bl]
    a.results = [{ ...a.results[0], id: 'r-lauf', testSlug: 'run_5k', performedAt: `${on}T08:00:00.000Z`, values: { durationSeconds: 1500 } }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, [run, day(-5)] as const)
  await go(page, `/plan/heute?s=s-a&d=${today}&auto=1`)
  await expect(page.getByTestId('start-sheet')).toBeVisible()
  await expect(page.getByTestId('start-sheet-pace-test')).toHaveCount(process.env.VITE_PLAN_ADVICE === 'preview' ? 1 : 0)
})
