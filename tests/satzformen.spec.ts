import { expect, test, type Page } from '@playwright/test'
import { setFormat, SET_FORMATS } from '../src/data/setFormats'
import { applyFormat, carryFormat, clearFormat, copyRow, currentFormat, formatShortfall, repTotal, shareOf, type FormatRow } from '../src/domain/setFormats'
import { customSession, removePick, type FreePick } from '../src/domain/freeSession'
import { MAX_SETS_PER_EXERCISE, MAX_SETS_PER_SESSION, maxRowsFor, rowsWithFields } from '../src/domain/setLog'
import { storedDataSchema } from '../src/lib/store/schema'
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
    expect(gvt).toHaveLength(6)
    const off = clearFormat(gvt)
    expect(off.some((r) => r.fmt || r.restS != null || r.goal != null)).toBe(false)
    expect(off.map((r) => r.values.weightKg)).toEqual(Array(6).fill(80))
    // Alles erledigt: die Form kommt ganz dazu, nichts verschwindet.
    const all = open(12, 50, 10).map((r) => ({ ...r, done: true }))
    expect(applyFormat(all, 'pyramid', steps('pyramid'))).toHaveLength(15)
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

  test('Reduktionssätze ohne Vorschlag (Anteil 0): leichtere Stufen leer, Eingetragenes bleibt', () => {
    const own = steps('drop_sets').map((s) => (s.share != null ? { ...s, share: 0 } : s))
    let rows = applyFormat(open(3, 100), 'drop_sets', own)
    expect(rows.map((r) => [r.values.weightKg, r.kind])).toEqual([[100, undefined], [null, 'drop'], [null, 'drop']])
    // Der erste Satz gibt seine Last nicht weiter nach unten.
    rows = doSet(rows, 0, { reps: 8, weightKg: 110 })
    expect(rows.map((r) => r.values.weightKg)).toEqual([110, null, null])
    // Lösen: leere Stufen sind wieder gewöhnliche Sätze mit voller Last, eine getippte Last bleibt.
    const typed = rows.map((r, k) => (k === 2 ? { ...r, edited: true, values: { ...r.values, weightKg: 55 } } : r))
    expect(clearFormat(typed).map((r) => r.values.weightKg)).toEqual([110, 110, 55])
    // Von Hand eingetragene Lasten offener Sätze überstehen das Anwenden der Form.
    const before = open(3, 100).map((r, k) => (k === 1 ? { ...r, edited: true, values: { ...r.values, weightKg: 70 } } : r))
    expect(applyFormat(before, 'drop_sets', own).map((r) => r.values.weightKg)).toEqual([100, 70, null])
    // Kopieren behält die leere Stufe als leichtere Stufe.
    expect(copyRow(rows[1])).toMatchObject({ share: 0, kind: 'drop', values: { weightKg: null } })
  })

  test('Erledigt ohne Wiederholungen wird gezeigt; Aufwärmen zählt nicht', () => {
    const rows: FormatRow[] = [{ done: true, kind: 'warmup', values: { reps: 10 } }, { done: true, values: { reps: null } }, { done: false, values: { reps: 10 } }]
    expect(repTotal(rows, 10)).toEqual({ done: 0, plan: 20, open: 1 })
  })

  test('Jede Satzform: Quelle, ungeprüft, höchstens 20 Sätze', () => {
    for (const f of SET_FORMATS) {
      expect(f.sources.length, f.id).toBeGreaterThan(0)
      for (const q of f.sources) expect(q.url, f.id).toMatch(/^https:\/\/(pubmed|doi\.org)/)
      expect(f.status).toBe('unreviewed')
      expect(f.steps.length).toBeLessThanOrEqual(20)
    }
  })
})

test.describe('Gegenprüfung', () => {
  const warm = (weightKg: number, done: boolean): FormatRow => ({ done, kind: 'warmup', values: { weightKg, reps: 8 } })
  const kg = (rows: FormatRow[]) => rows.map((r) => r.values.weightKg)

  test('Aufwärmsätze zählen nicht zur Satzform, erledigt oder offen', () => {
    const drop = applyFormat([warm(40, true), ...open(2, 100, 5)], 'drop_sets', steps('drop_sets'))
    expect(kg(drop)).toEqual([40, 100, 80, 60])
    expect(drop.map((r) => r.kind)).toEqual(['warmup', undefined, 'drop', 'drop'])
    const gvt = applyFormat([warm(20, true), warm(40, true), ...open(3, 60)], 'gvt_10x10', steps('gvt_10x10'))
    expect(gvt).toHaveLength(12)
    expect(repTotal(gvt, null).plan).toBe(100)
    const waiting = applyFormat([warm(40, false), ...open(3, 60)], 'volume_5x10', steps('volume_5x10'))
    expect(waiting[0]).toEqual(warm(40, false))
    expect(kg(waiting)).toEqual([40, 60, 60, 60, 60, 60])
  })

  test('Nur Sätze derselben Form zählen: nach drei normalen Sätzen beginnt die Reduktion mit der vollen Last', () => {
    const did = open(3, 100, 5).map((r) => ({ ...r, done: true }))
    expect(kg(applyFormat(did, 'drop_sets', steps('drop_sets')))).toEqual([100, 100, 100, 100, 80, 60])
    // Mitten in der Form noch einmal gewählt: es bleibt beim Rest.
    const half = doSet(applyFormat(open(3, 100), 'drop_sets', steps('drop_sets')), 0, { reps: 8 })
    expect(kg(applyFormat(half, 'drop_sets', steps('drop_sets')))).toEqual([100, 80, 60])
    // Von der Reduktion zu gleichen Sätzen: volle Last, nicht die verringerte.
    expect(kg(applyFormat(half, 'volume_5x10', steps('volume_5x10')))).toEqual([100, 100, 100, 100, 100, 100])
  })

  test('Rest-Pause und Cluster füllen keine gemachten Wiederholungen vor', () => {
    const rest = doSet(applyFormat(open(3, 80), 'rest_pause', steps('rest_pause')), 0, { reps: 12, weightKg: 70 })
    expect(rest.map((r) => r.values.reps)).toEqual([12, null, null])
    expect(kg(rest)).toEqual([70, 70, 70])
    const cl = doSet(applyFormat(open(3, 80), 'cluster', steps('cluster')), 0, { reps: 1 })
    expect(cl.slice(1).every((r) => r.values.reps === 2)).toBe(true)
  })

  test('Reduktion gelöst: offene Sätze stehen wieder auf der vollen Last, Eingetragenes bleibt', () => {
    const rows = applyFormat(open(3, 100), 'drop_sets', steps('drop_sets'))
    expect(kg(clearFormat(rows))).toEqual([100, 100, 100])
    rows[2] = { ...rows[2], edited: true, values: { ...rows[2].values, weightKg: 55 } }
    expect(kg(clearFormat(rows))).toEqual([100, 100, 55])
    // Nur Wiederholungen eingetragen: die Last war trotzdem ein Vorschlag.
    rows[1] = { ...rows[1], edited: true, values: { ...rows[1].values, reps: 6 } }
    expect(clearFormat(rows)[1].values).toEqual({ weightKg: 100, reps: 6 })
    // Volle Last geändert, noch nicht abgehakt: auch die Vorschläge folgen.
    const more = applyFormat(open(3, 100), 'drop_sets', steps('drop_sets'))
    more[0] = { ...more[0], edited: true, values: { ...more[0].values, weightKg: 120 } }
    expect(kg(clearFormat(more))).toEqual([120, 120, 120])
  })

  test('Alles erledigt: die Form lässt sich lösen, Zahlen und Satzart bleiben', () => {
    const rows = applyFormat(open(3, 100), 'drop_sets', steps('drop_sets')).map((r) => ({ ...r, done: true }))
    const off = clearFormat(rows)
    expect(currentFormat(rows)).toBe('drop_sets')
    expect(currentFormat(off)).toBeUndefined()
    expect(kg(off)).toEqual(kg(rows))
    expect(off.map((r) => [r.done, r.kind])).toEqual(rows.map((r) => [r.done, r.kind]))
  })

  test('Gelöst und wieder gewählt: Erledigtes zählt weiter an; fertig gelöst bleibt die Summe', () => {
    let rows = applyFormat(open(3, 60), 'gvt_10x10', steps('gvt_10x10'))
    for (let i = 0; i < 4; i++) rows = doSet(rows, i, { reps: 10 })
    const off = clearFormat(rows)
    expect(currentFormat(off)).toBeUndefined()
    expect(applyFormat(off, 'gvt_10x10', steps('gvt_10x10'))).toHaveLength(10)
    const all = clearFormat(rows.map((r) => ({ ...r, done: true, values: { ...r.values, reps: 10 } })))
    expect(currentFormat(all)).toBeUndefined()
    expect(repTotal(all, 8)).toEqual({ done: 100, plan: 100, open: 0 })
  })

  test('Gelöst, Rest ohne Form erledigt: die Form taucht nicht wieder auf', () => {
    const off = clearFormat(doSet(applyFormat(open(3, 60), 'gvt_10x10', steps('gvt_10x10')), 0, { reps: 10 }))
    expect(currentFormat(off)).toBeUndefined()
    expect(currentFormat(off.map((r) => ({ ...r, done: true })))).toBeUndefined()
  })

  test('Laufende Form noch einmal angetippt: Geändertes bleibt', () => {
    const rows = applyFormat(open(3, 100), 'gvt_10x10', steps('gvt_10x10'))
    rows[4] = { ...rows[4], edited: true, values: { weightKg: 110, reps: 8 } }
    expect(applyFormat(rows, 'gvt_10x10', steps('gvt_10x10'))).toEqual(rows)
  })

  test('Gewählte Form: gelöst oder nach einem Tausch steht der Knopf auf «Normale Sätze»', () => {
    const half = doSet(applyFormat(open(3, 60), 'gvt_10x10', steps('gvt_10x10')), 0, { reps: 10 })
    expect(currentFormat(half)).toBe('gvt_10x10')
    expect(currentFormat(half.map((r) => ({ ...r, done: true })))).toBe('gvt_10x10')
    expect(currentFormat(clearFormat(half))).toBeUndefined()
    expect(currentFormat([{ ...half[0], was: { id: 'x' } }, ...open(1, 40)])).toBeUndefined()
  })

  test('Kopierter Satz behält Pause, Anteil und Ziel, aber keinen Haken', () => {
    const rows = doSet(applyFormat(open(3, 100), 'drop_sets', steps('drop_sets')), 0, { reps: 8 })
    expect(copyRow(rows[1])).toEqual({ ...rows[1], done: false })
    const copy = copyRow({ ...rows[0], motion: {} } as FormatRow)
    expect(copy).toMatchObject({ done: false, fmt: 'drop_sets', restS: 0 })
    expect(Object.keys(copy)).not.toContain('edited')
    expect(Object.keys(copy)).not.toContain('motion')
  })

  test('Übung entfernt: wer mit ihr verbunden war, hängt nicht plötzlich an einer anderen', () => {
    const pick = (name: string, pair = false): FreePick => ({ exerciseId: '', name, sets: 3, reps: '5', pair })
    expect(removePick([pick('x'), pick('a'), pick('b', true)], 1).map((p) => p.pair)).toEqual([false, false])
    // Dreiergruppe: die übrigen beiden bleiben verbunden.
    expect(removePick([pick('x'), pick('a', true), pick('b', true)], 1).map((p) => p.pair)).toEqual([false, true])
    expect(removePick([pick('a'), pick('b', true)], 0).map((p) => p.pair)).toEqual([false])
    expect(removePick([pick('x'), pick('a')], 1).map((p) => p.name)).toEqual(['x'])
  })
})

test.describe('Satzgrenze: nie still kürzen', () => {
  const done = (n: number): FormatRow[] => open(n, 50, 10).map((r) => ({ ...r, done: true }))

  test('Passt die Form nicht vollständig, wird nichts angewendet und die Zahlen dazu stehen fest', () => {
    const rows = [...done(12), ...open(1, 50, 10)]
    expect(applyFormat(rows, 'gvt_10x10', steps('gvt_10x10'))).toBe(rows)
    expect(formatShortfall(rows, 'gvt_10x10', steps('gvt_10x10'))).toEqual({ need: 10, free: 8 })
    // Aufwärmsätze brauchen ihren Platz mit.
    const warm = [...Array.from({ length: 11 }, (): FormatRow => ({ done: false, kind: 'warmup', values: { reps: 8 } })), ...open(3, 60)]
    expect(applyFormat(warm, 'gvt_10x10', steps('gvt_10x10'))).toBe(warm)
    expect(formatShortfall(warm, 'gvt_10x10', steps('gvt_10x10'))).toEqual({ need: 10, free: 9 })
  })

  test('Genau bis zur Grenze passt die Form ganz', () => {
    const rows = applyFormat(done(10), 'gvt_10x10', steps('gvt_10x10'))
    expect(rows).toHaveLength(MAX_SETS_PER_EXERCISE)
    expect(formatShortfall(done(10), 'gvt_10x10', steps('gvt_10x10'))).toBeNull()
    // Die laufende Form noch einmal angetippt: kein Hinweis.
    expect(formatShortfall(rows, 'gvt_10x10', steps('gvt_10x10'))).toBeNull()
  })

  test('Grenze je Training: andere Übungen belegen Plätze', () => {
    const others = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i + 1, open(19)]))
    expect(maxRowsFor({ 0: open(3), ...others }, 0)).toBe(MAX_SETS_PER_SESSION - 152)
    expect(maxRowsFor({ 0: open(3) }, 0)).toBe(MAX_SETS_PER_EXERCISE)
    expect(applyFormat(open(3, 60), 'gvt_10x10', steps('gvt_10x10'), 8)).toEqual(open(3, 60))
    expect(formatShortfall(open(3, 60), 'gvt_10x10', steps('gvt_10x10'), 8)).toEqual({ need: 10, free: 8 })
  })

  test('Gespeichert: 20 Sätze bleiben ganz, der Bestand nimmt genau die gemeinsame Grenze', () => {
    const sets = (n: number) => Array.from({ length: n }, (_, i) => ({ part: 0, exerciseId: null, name: 'A', set: i + 1, reps: 10 }))
    const completion = (n: number) => ({ sessionId: 's', day: '2026-01-02', durationMin: 30, rpe: 5, sets: sets(n) })
    const shape = storedDataSchema.shape.athletes.element.shape.trainingBlocks
    const block = (n: number) => shape.safeParse([{ id: 'b', name: 'B', completions: [completion(n)] }])
    expect(block(MAX_SETS_PER_EXERCISE).error?.issues.filter((x) => x.path.includes('sets')) ?? []).toEqual([])
    expect(block(MAX_SETS_PER_EXERCISE + 1).error?.issues.some((x) => x.path.includes('set'))).toBe(true)
  })
})

test.describe('Gegenlesen: gelöste und fertige Satzformen', () => {
  const form = (id: string) => applyFormat(open(3, 100, 5), id, steps(id))

  test('Gelöst und offene Sätze gelöscht: die Form kommt nicht zurück, auch nicht durch eine Kopie', () => {
    const released = clearFormat(doSet(doSet(form('volume_5x10'), 0, { reps: 10 }), 1, { reps: 10 }))
    const done = released.filter((r) => r.done)
    expect(currentFormat(done)).toBeUndefined()
    const copy = copyRow(done[1])
    expect(copy).toMatchObject({ done: false, values: done[1].values })
    expect(copy.fmt ?? copy.goal ?? copy.restS).toBeUndefined()
    expect(currentFormat([...done, copy])).toBeUndefined()
    // Dieselbe Form noch einmal: sie geht dort weiter und gilt wieder als gewählt, auch ohne offene Sätze.
    const again = applyFormat(released, 'volume_5x10', steps('volume_5x10'))
    expect(again.filter((r) => !r.done)).toHaveLength(3)
    expect(currentFormat(again.filter((r) => r.done))).toBe('volume_5x10')
  })

  test('Form ganz fertig, ein Satz ergänzt und abgehakt: die Form bleibt stehen', () => {
    let rows: FormatRow[] = form('cluster').map((r) => ({ ...r, done: true }))
    rows = [...rows, { done: false, values: { ...rows.at(-1)!.values } }]
    expect(currentFormat(rows)).toBe('cluster')
    expect(currentFormat(doSet(rows, rows.length - 1, { reps: 2 }))).toBe('cluster')
  })
})

test('«Satz hinzufügen» in einem Aufwärmteil: nach einem von Hand gestellten Arbeitssatz kommt ein Arbeitssatz', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/frei/neu')
  await page.getByTestId('free-search').fill('goblet')
  await page.getByTestId('free-add-EX_KB_082_GOBLET_SQUAT').click()
  await page.getByTestId('free-build-start').click()
  await page.getByTestId('setlog-stage-close').click()
  // Den Teil zum Aufwärmteil machen. Der Knopf «Aufwärmen dazu» steht nur in der Vorschau (Regel 11),
  // ein gespeicherter Zwischenstand mit Aufwärmteil gilt aber in jedem Bau.
  await page.getByTestId('setlog-0-0-reps').fill('8')
  await page.waitForFunction(() => !!JSON.parse(localStorage.getItem('kydon.workout.active.v1') ?? '{}').data?.logger?.rows)
  // Erst weg vom Training, damit es den geänderten Stand nicht überschreibt.
  await page.goto('/plan')
  await page.evaluate(() => {
    const w = JSON.parse(localStorage.getItem('kydon.workout.active.v1')!)
    w.data.warmParts = [0]
    w.data.logger.rows[0] = [{ ...w.data.logger.rows[0][0], kind: 'warmup' }]
    localStorage.setItem('kydon.workout.active.v1', JSON.stringify(w))
  })
  await page.goto('/plan/frei')
  const last = () => page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.workout.active.v1')!).data.logger.rows[0] as { kind?: string }[]).map((r) => r.kind ?? 'work'))
  // Nach einem Aufwärmsatz kommt ein Aufwärmsatz.
  await page.getByTestId('setlog-add-0').click()
  await expect.poll(last).toEqual(['warmup', 'warmup'])
  for (const n of [0, 1]) {
    await page.getByTestId(`setlog-menu-0-${n}`).click()
    await page.getByTestId(`setlog-kind-0-${n}-work`).click()
  }
  await page.getByTestId('setlog-add-0').click()
  await expect.poll(last).toEqual(['work', 'work', 'work'])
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

  test('Grenze: zu lange Form wird nicht angewendet, «Satz hinzufügen» sagt warum', async ({ page }) => {
    await start(page, ['goblet|EX_KB_082_GOBLET_SQUAT'])
    const sets = page.locator('[data-testid^="setlog-tick-0-"]')
    for (let i = 3; i < 12; i++) await page.getByTestId('setlog-add-0').click()
    await expect(sets).toHaveCount(12)
    for (let i = 0; i < 12; i++) {
      await page.getByTestId(`setlog-0-${i}-reps`).fill('5')
      await page.getByTestId(`setlog-tick-0-${i}`).click()
    }
    await page.getByTestId('setfmt-open-0').click()
    await page.getByTestId('setfmt-0-gvt_10x10').click()
    await expect(sets).toHaveCount(12)
    await expect(page.getByTestId('setfmt-toolong-0')).toContainText('10 × 10')
    await expect(page.getByTestId('setfmt-toolong-0')).toContainText('Nötige Sätze: 10, noch frei: 8.')
    await page.getByTestId('setfmt-0-volume_5x10').click()
    await expect(sets).toHaveCount(17)
    await expect(page.getByTestId('setfmt-toolong-0')).toHaveCount(0)
    for (let i = 17; i < 20; i++) await page.getByTestId('setlog-add-0').click()
    await expect(sets).toHaveCount(20)
    await expect(page.getByTestId('setlog-add-0')).toBeDisabled()
    await expect(page.getByTestId('setlog-max-0')).toContainText('Höchstens 20 Sätze je Übung.')
    // Löschen, neu anlegen, Rückgängig: kein 21. Satz, der beim Speichern wegfiele.
    await page.getByTestId('setlog-menu-0-19').click()
    await page.getByTestId('setlog-delete-0-19').click()
    await page.getByTestId('setlog-add-0').click()
    await expect(page.getByTestId('setlog-undo-0').getByRole('button')).toBeDisabled()
    await expect(sets).toHaveCount(20)
    // Laufender Zwischenstand mit genau 20 Sätzen: nach dem Neuladen vollständig.
    await page.reload()
    await expect(sets).toHaveCount(20)
    await expect(page.getByTestId('setlog-max-0')).toBeVisible()
  })

  test('Grenze je Training: 180 geplante Sätze bleiben stehen, der 161. wird nicht abgehakt', async ({ page }) => {
    // 180 Sätze anlegen und 160 einzeln abhaken: rund 0,1 s je Klick.
    test.setTimeout(90_000)
    await openGuest(page)
    await page.goto('/plan/frei/neu')
    for (let i = 0; i < 9; i++) {
      await page.getByTestId('free-search').fill(`Gerät ${i}`)
      await page.getByTestId('free-add-own').click()
      await page.getByTestId(`free-reps-${i}`).fill('5')
      const more = page.getByTestId('free-picks').getByRole('listitem').nth(i).getByRole('group').getByRole('button').nth(1)
      while (await more.isEnabled()) await more.click()
      await expect(page.getByTestId(`free-sets-max-${i}`)).toContainText('Höchstens 20 Sätze je Übung.')
    }
    await page.getByTestId('free-build-start').click()
    await page.getByTestId('setlog-stage-close').click()
    await expect(page.locator('[data-testid^="setlog-tick-"]')).toHaveCount(180)
    await expect(page.getByTestId('setlog-max-session')).toContainText('Höchstens 160 Sätze je Training.')
    for (let i = 0; i < 160; i++) await page.getByTestId(`setlog-tick-${Math.floor(i / 20)}-${i % 20}`).click()
    await page.getByTestId('setlog-tick-8-0').click()
    await expect(page.getByTestId('setlog-tick-8-0')).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByTestId('setlog-count')).toContainText('160')
  })

  test('10 × 10: Sätze, Ziel, Summe ohne Urteil, Rückweg', async ({ page }) => {
    await start(page, ['goblet|EX_KB_082_GOBLET_SQUAT'])
    await page.getByTestId('setfmt-open-0').click()
    await page.getByTestId('setfmt-0-gvt_10x10').click()
    await expect(page.locator('[data-testid^="setlog-tick-0-"]')).toHaveCount(10)
    await expect(page.getByTestId('setfmt-about-0')).toContainText('Alles ist änderbar.')
    await page.getByTestId('setfmt-class-0-toggle').click()
    await expect(page.getByTestId('setfmt-class-0')).toContainText('Fachlich noch nicht freigegeben')
    await expect(page.getByTestId('setfmt-class-0-source')).toHaveCount(2)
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
    await page.getByTestId('setlog-focus-reps').fill('5')
    await page.getByTestId('setlog-done-set').click()
    await expect(page.getByTestId('setlog-focus-name')).not.toHaveText(first!)
  })
})
