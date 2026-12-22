import { expect, test, type Page } from '@playwright/test'
import { setFormat, SET_FORMATS } from '../src/data/setFormats'
import { applyFormat, carryFormat, clearFormat, repTotal, shareOf, type FormatRow } from '../src/domain/setFormats'
import { customSession, type FreePick } from '../src/domain/freeSession'
import { rowsWithFields } from '../src/domain/setLog'
import { supersetGroups } from '../src/domain/superset'
import { openGuest } from './helpers'

/** Satzformen (docs/training/): ordnen, nicht urteilen. Kein Feld im Bestand. */
const open = (n: number, weightKg: number | null = null, reps: number | null = null): FormatRow[] => Array.from({ length: n }, () => ({ done: false, values: { weightKg, reps } }))
const steps = (id: string) => setFormat(id)!.steps
/** Satz `n` abhaken, wie der Player es tut: eintragen, Haken, weitergeben. */
const doSet = (rows: FormatRow[], n: number, values: Record<string, number>) => carryFormat(rows.map((r, k) => (k === n ? { ...r, done: true, edited: true, values: { ...r.values, ...values } } : r)), n)

test.describe('Fachlogik', () => {
  test('K-037: 8 × 10 und 2 × 3 sind 86 von 100, Last und Sätze bleiben', () => {
    let rows = applyFormat(open(3, 60), 'gvt_10x10', steps('gvt_10x10'))
    expect(rows).toHaveLength(10)
    expect(rows.every((r) => r.restS === 90 && r.goal === 10)).toBe(true)
    for (let i = 0; i < 8; i++) rows = doSet(rows, i, { reps: 10 })
    expect(repTotal(rows, null)).toEqual({ done: 80, plan: 100, open: 0 })
    rows = doSet(rows, 8, { reps: 3 })
    rows = doSet(rows, 9, { reps: 3 })
    expect(repTotal(rows, null)).toEqual({ done: 86, plan: 100, open: 0 })
    expect(rows.map((r) => r.values.weightKg)).toEqual(Array(10).fill(60))
    expect(rows.map((r) => r.values.reps)).toEqual([...Array(8).fill(10), 3, 3])
  })

  test('Erledigtes bleibt beim Wechsel der Satzform; Lösen lässt Zahlen stehen', () => {
    let rows = open(3, 80, 5)
    rows = doSet(rows, 0, { reps: 5 })
    const gvt = applyFormat(rows, 'volume_5x10', steps('volume_5x10'))
    expect(gvt[0]).toEqual(rows[0])
    expect(gvt).toHaveLength(5)
    const off = clearFormat(gvt)
    expect(off.some((r) => r.fmt || r.restS != null || r.goal != null)).toBe(false)
    expect(off.map((r) => r.values.weightKg)).toEqual(Array(5).fill(80))
    // Alles erledigt: eine offene Zeile kommt dazu, nichts verschwindet.
    const all = open(12, 50, 10).map((r) => ({ ...r, done: true }))
    expect(applyFormat(all, 'pyramid', steps('pyramid'))).toHaveLength(13)
  })

  test('Cluster: 20 s im Block, danach die Pause der Übung; die Last wandert, die Zahl nicht', () => {
    const rows = applyFormat(open(3, 100), 'cluster', steps('cluster'))
    expect(rows.map((r) => r.restS)).toEqual([20, 20, undefined, 20, 20, undefined, 20, 20, undefined])
    expect(rows.reduce((n, r) => n + (r.goal ?? 0), 0)).toBe(18)
    const pyr = doSet(applyFormat(open(3, 50), 'pyramid', steps('pyramid')), 0, { reps: 12, weightKg: 55 })
    expect(pyr.map((r) => r.values.reps)).toEqual([12, 10, 8])
    expect(pyr.map((r) => r.values.weightKg)).toEqual([55, 55, 55])
  })

  test('Reduktionssätze: ohne Pause, Anteil von der vollen Last, nie erfundene Wiederholungen', () => {
    let rows = applyFormat(open(3, 100), 'drop_sets', steps('drop_sets'))
    expect(rows.map((r) => r.values.weightKg)).toEqual([100, 80, 60])
    expect(rows.map((r) => r.kind)).toEqual([undefined, 'drop', 'drop'])
    expect(rows.slice(0, 2).map((r) => r.restS)).toEqual([0, 0])
    expect(rows.every((r) => r.values.reps === null)).toBe(true)
    rows = doSet(rows, 0, { reps: 8, weightKg: 90 })
    expect(rows.map((r) => r.values.weightKg)).toEqual([90, 70, 52.5])
    rows = doSet(rows, 1, { reps: 6 })
    expect(rows[2].values.weightKg).toBe(52.5)
    expect(repTotal(rows, null)).toEqual({ done: 14, plan: null, open: 0 })
    expect([shareOf(2, 0.8), shareOf(3, 0.8), shareOf(50, 0.8)]).toEqual([2, 2.5, 40])
  })

  test('Erledigt ohne Wiederholungen wird gezeigt; Aufwärmen zählt nicht', () => {
    const rows: FormatRow[] = [{ done: true, kind: 'warmup', values: { reps: 10 } }, { done: true, values: { reps: null } }, { done: false, values: { reps: 10 } }]
    expect(repTotal(rows, 10)).toEqual({ done: 0, plan: 20, open: 1 })
  })

  test('Jede Satzform: Quelle, ungeprüft, höchstens 20 Sätze', () => {
    for (const f of SET_FORMATS) {
      expect(f.source.url, f.id).toMatch(/^https:\/\/pubmed/)
      expect(f.status).toBe('unreviewed')
      expect(f.steps.length).toBeLessThanOrEqual(20)
    }
  })
})

test('Offene Ziele bleiben offen, wenn die Übungsdatenbank nachlädt', () => {
  const rows = applyFormat(open(3, 100, 8), 'rest_pause', steps('rest_pause'))
  expect(rowsWithFields(rows, open(3, null, 8)).map((r) => r.values.reps)).toEqual([null, null, null])
})

test('Kontrast: verbundene Übungen teilen einen Buchstaben, die erste kann keine davor haben', () => {
  const pick = (name: string, pair = false): FreePick => ({ exerciseId: '', name, sets: 3, reps: '5', pair })
  const groups = (picks: FreePick[]) => [...supersetGroups(customSession('f', 'T', picks).blocks)]
  expect(groups([pick('a', true), pick('b')])).toEqual([])
  expect(groups([pick('a'), pick('b', true), pick('c'), pick('d', true)])).toEqual([[0, 'A'], [1, 'A'], [2, 'B'], [3, 'B']])
  expect(groups([pick('a'), pick('b', true), pick('c', true)]).map(([, l]) => l)).toEqual(['A', 'A', 'A'])
})

test.describe('Im freien Training', () => {
  const start = async (page: Page, ids: string[], pair = false) => {
    await openGuest(page)
    await page.goto('/plan/frei/neu')
    for (const [query, id] of ids.map((x) => x.split('|'))) {
      await page.getByTestId('free-search').fill(query)
      await page.getByTestId(`free-add-${id}`).click()
    }
    if (pair) await page.getByTestId('free-pair-1').check()
    await page.getByTestId('free-build-start').click()
    await page.getByTestId('setlog-stage-close').click()
  }

  test('10 × 10: Sätze, Ziel, Summe ohne Urteil, Rückweg', async ({ page }) => {
    await start(page, ['goblet|EX_KB_082_GOBLET_SQUAT'])
    await page.getByTestId('setfmt-open-0').click()
    await page.getByTestId('setfmt-0-gvt_10x10').click()
    await expect(page.locator('[data-testid^="setlog-tick-0-"]')).toHaveCount(10)
    await expect(page.getByTestId('setfmt-about-0')).toContainText('unser Startwert')
    await expect(page.getByTestId('setfmt-source-0')).toContainText('ungeprüft')
    await page.getByTestId('setlog-0-0-weightKg').fill('24')
    await page.getByTestId('setlog-tick-0-0').click()
    await expect(page.getByTestId('setlog-0-9-weightKg')).toHaveValue('24')
    // 320 px: Auswahl und Summe ohne Querlauf.
    await page.setViewportSize({ width: 320, height: 640 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.getByTestId('setfmt-list-0').scrollIntoViewIfNeeded()
    await page.screenshot({ path: test.info().outputPath('satzform-320.png') })
    for (let i = 1; i < 8; i++) await page.getByTestId(`setlog-tick-0-${i}`).click()
    for (const i of [8, 9]) {
      await page.getByTestId(`setlog-0-${i}-reps`).fill('3')
      await page.getByTestId(`setlog-tick-0-${i}`).click()
    }
    await expect(page.getByTestId('setlog-total-0')).toHaveText('86 von 100 Wiederholungen')
    await expect(page.getByTestId('set-logger')).not.toContainText(/fehlgeschlagen|nicht geschafft/i)
    // Neu laden: die Form und die Zahlen stehen noch da.
    await page.reload()
    await expect(page.getByTestId('setlog-total-0')).toHaveText('86 von 100 Wiederholungen')
  })

  test('Eigene Übung: getipptes «8-10» wird 8, nicht 100', async ({ page }) => {
    await openGuest(page)
    await page.goto('/plan/frei/neu')
    for (const [i, name] of ['Zugschlitten', 'Sandsack'].entries()) {
      await page.getByTestId('free-search').fill(name)
      await page.getByTestId('free-add-own').click()
      await page.getByTestId(`free-reps-${i}`).pressSequentially('8-10')
    }
    // Verlassen wertet aus und zeigt, was gilt.
    await expect(page.getByTestId('free-reps-0')).toHaveValue('8')
    // Start, ohne dass das zweite Feld vorher verlassen wurde.
    await page.getByTestId('free-build-start').dispatchEvent('click')
    await page.getByTestId('setlog-stage-close').click()
    for (const i of [0, 1]) await expect(page.getByTestId(`setlog-${i}-0-reps`)).toHaveValue('8')
  })

  test('Cluster: im Block 20 s, nach dem Block die normale Pause', async ({ page }) => {
    await start(page, ['goblet|EX_KB_082_GOBLET_SQUAT'])
    await page.getByTestId('setfmt-open-0').click()
    await page.getByTestId('setfmt-0-cluster').click()
    await page.getByTestId('setlog-done-set').click()
    const ring = async () => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.workout.active.v1') ?? '{}').data?.logger?.restTotal ?? 0) as number)
    await expect.poll(ring).toBe(20)
  })

  test('Kontrast: der Fokus wechselt zur zweiten Übung, Satzformen gibt es dort nicht', async ({ page }) => {
    await start(page, ['kniebeuge (back|EX_STR_BAR_001_KNIEBEUGE', 'goblet|EX_KB_082_GOBLET_SQUAT'], true)
    await expect(page.getByTestId('setlog-superset-1')).toBeVisible()
    await expect(page.getByTestId('setfmt-open-0')).toHaveCount(0)
    const first = await page.getByTestId('setlog-focus-name').textContent()
    await page.getByTestId('setlog-done-set').click()
    await expect(page.getByTestId('setlog-focus-name')).not.toHaveText(first!)
  })
})
