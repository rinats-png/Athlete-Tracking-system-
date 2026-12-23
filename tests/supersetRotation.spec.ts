import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import { nextPart, restAfter, supersetGroups, toggleSupersetWithPrevious } from '../src/domain/superset'
import { missedOccurrences, occurrences } from '../src/domain/blockDays'
import { addExercise, addOwnSession, createOwnBlock, findOpenOccurrence, moveOccurrence, openToDo, setRotation, weekChecks } from '../src/domain/trainingBlock'
import { CURRENT_SCHEMA_VERSION, emptyData, parseStoredData } from '../src/lib/store/schema'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'

/** Supersätze und Rotation statt Wochentage (Vorbild openGym, eigene Umsetzung; Schema 44). */

const NOW = '2026-10-27T10:00:00.000Z'
const own = (): StoredTrainingBlock => {
  let b = createOwnBlock({ id: 'b', name: 'Mein Plan', family: null, disciplineId: null, phase: 'BUILD', weeks: 4, startDay: '2026-10-26', now: NOW })
  for (const [id, day] of [['s-a', 1], ['s-b', 3], ['s-c', 5]] as const) {
    const r = addOwnSession(b, { id, day, intent: 'MAX_STRENGTH', title: id, note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, NOW)
    if (!r.ok) throw new Error(r.error)
    b = r.block
  }
  for (const name of ['Bankdrücken', 'Rudern', 'Kniebeuge']) {
    const r = addExercise(b, 's-a', { exerciseKey: null, name, sets: 3, reps: 8, load: '' }, NOW)
    if (!r.ok) throw new Error(r.error)
    b = r.block
  }
  return b
}
const done = (sessionId: string, day: string) => ({ sessionId, day, durationMin: 50, rpe: 7, diarySessionId: null, avgHr: null, maxHr: null, feedback: null, pain: false, planDay: null, sets: [], swaps: [] })

test.describe('Supersatz: Fachlogik', () => {
  test('verbinden, Buchstabe, lösen; ein einzelner Buchstabe gilt nicht', () => {
    let b = own()
    const r = toggleSupersetWithPrevious(b, 's-a', 1, NOW)
    expect(r.ok).toBe(true)
    b = (r as { block: StoredTrainingBlock }).block
    const s = b.sessions.find((x) => x.id === 's-a')!
    expect([...supersetGroups(s.blocks).entries()]).toEqual([[0, 'A'], [1, 'A']])
    // Dritte Übung dazu: gleiche Gruppe.
    b = (toggleSupersetWithPrevious(b, 's-a', 2, NOW) as { block: StoredTrainingBlock }).block
    expect([...supersetGroups(b.sessions.find((x) => x.id === 's-a')!.blocks).values()]).toEqual(['A', 'A', 'A'])
    // Lösen der dritten.
    b = (toggleSupersetWithPrevious(b, 's-a', 2, NOW) as { block: StoredTrainingBlock }).block
    expect([...supersetGroups(b.sessions.find((x) => x.id === 's-a')!.blocks).keys()]).toEqual([0, 1])
    // Lösen der zweiten: die erste bleibt allein und verliert den Buchstaben.
    b = (toggleSupersetWithPrevious(b, 's-a', 1, NOW) as { block: StoredTrainingBlock }).block
    expect(supersetGroups(b.sessions.find((x) => x.id === 's-a')!.blocks).size).toBe(0)
    expect(toggleSupersetWithPrevious(b, 's-a', 0, NOW)).toEqual({ ok: false, error: 'not_linkable' })
  })

  test('abwechseln und Pause erst nach der Runde', () => {
    const groups = new Map([[0, 'A' as const], [1, 'A' as const]])
    const order = [0, 1, 2]
    // Beide offen, nichts erledigt: erst 0.
    expect(nextPart(order, groups, { 0: 3, 1: 3, 2: 3 }, { 0: 0, 1: 0, 2: 0 })).toBe(0)
    // 0 hat einen Satz: dann 1.
    expect(nextPart(order, groups, { 0: 2, 1: 3, 2: 3 }, { 0: 1, 1: 0, 2: 0 })).toBe(1)
    expect(restAfter(0, groups, { 0: 2, 1: 3, 2: 3 }, { 0: 1, 1: 0, 2: 0 })).toBe(false)
    // Runde voll: Pause.
    expect(restAfter(1, groups, { 0: 2, 1: 2, 2: 3 }, { 0: 1, 1: 1, 2: 0 })).toBe(true)
    // Gruppe fertig: weiter mit 2, normale Pause.
    expect(nextPart(order, groups, { 0: 0, 1: 0, 2: 3 }, { 0: 3, 1: 3, 2: 0 })).toBe(2)
    expect(restAfter(2, groups, {}, {})).toBe(true)
  })
})

test.describe('Supersatz: gelöste Mitte und Verbinden nach oben', () => {
  const at = (b: StoredTrainingBlock) => b.sessions.find((x) => x.id === 's-a')!.blocks
  const toggle = (b: StoredTrainingBlock, i: number) => (toggleSupersetWithPrevious(b, 's-a', i, NOW) as { block: StoredTrainingBlock }).block

  test('Aufwärmsätze beider Partner kommen vor den Runden dran', () => {
    const groups = new Map([[0, 'A' as const], [1, 'A' as const]])
    const kinds: Record<number, boolean[]> = { 0: [true, false, false], 1: [true, false, false] }
    const did: Record<number, number> = { 0: 0, 1: 0 }
    const left = () => ({ 0: kinds[0].length, 1: kinds[1].length })
    const warm = () => ({ 0: kinds[0][0] === true, 1: kinds[1][0] === true })
    const seen: string[] = []
    for (let i = nextPart([0, 1], groups, left(), did, warm()); i != null; i = nextPart([0, 1], groups, left(), did, warm())) {
      const w = kinds[i].shift()
      if (!w) did[i]++
      seen.push(`${i}${w ? 'u' : ''}`)
    }
    expect(seen).toEqual(['0u', '1u', '0', '1', '0', '1'])
  })

  test('M-E02: mittlere von drei gelöst, das Paar aussen wird bis zur letzten Runde fertig', () => {
    const groups = supersetGroups(at(toggle(toggle(toggle(own(), 1), 2), 1)))
    expect([...groups.keys()]).toEqual([0, 2])
    const open: Record<number, number> = { 0: 3, 1: 3, 2: 3 }
    const did: Record<number, number> = { 0: 0, 1: 0, 2: 0 }
    const seen: string[] = []
    for (let next = nextPart([0, 1, 2], groups, open, did); next != null; next = nextPart([0, 1, 2], groups, open, did)) {
      open[next]--
      did[next]++
      seen.push(`${next}${restAfter(next, groups, open, did) ? ' Pause' : ''}`)
    }
    expect(seen).toEqual(['0', '2 Pause', '0', '2 Pause', '0', '2 Pause', '1 Pause', '1 Pause', '1 Pause'])
  })

  test('M-E01: Verbinden nach oben nimmt den bestehenden Partner darunter mit', () => {
    const b = toggle(toggle(own(), 2), 1)
    expect([...supersetGroups(at(b)).entries()]).toEqual([[0, 'A'], [1, 'A'], [2, 'A']])
  })

  test('Ein übrig gebliebener einzelner Buchstabe rutscht in keine neue Gruppe', () => {
    const b = own()
    const blocks = at(b).map((p, i) => (i === 2 ? { ...p, superset: 'A' } : p)) as ReturnType<typeof at>
    const lone = { ...b, sessions: b.sessions.map((x) => (x.id === 's-a' ? { ...x, blocks } : x)) }
    expect([...supersetGroups(at(toggle(lone, 1))).keys()]).toEqual([0, 1])
  })
})

test.describe('Rotation: Fachlogik', () => {
  test('Reihe statt Wochentage: nächste Einheit ab heute, nichts verpasst, nichts zu verschieben', () => {
    const b = setRotation(own(), true, NOW)
    expect(b.rotation).toBe(true)
    const today = '2026-11-02'
    const occ = occurrences(b, today)
    expect(occ).toHaveLength(12)
    // Ohne Training ist die erste Einheit der Reihe heute dran, die nächsten verteilt.
    expect(occ[0]).toMatchObject({ date: today, done: false })
    expect(occ[0].session.id).toBe('s-a')
    expect(occ[1].session.id).toBe('s-b')
    expect(missedOccurrences(b, today)).toEqual([])
    expect(openToDo(b, today).today.map((o) => o.session.id)).toEqual(['s-a'])
    expect(moveOccurrence(b, 's-a', today, '2026-11-03', today, NOW)).toEqual({ ok: false, error: 'unknown_occurrence' })
  })

  test('Training an beliebigen Tagen schiebt die Reihe weiter', () => {
    let b = setRotation(own(), true, NOW)
    b = { ...b, completions: [done('s-a', '2026-10-26'), done('s-b', '2026-10-27')] }
    const occ = occurrences(b, '2026-10-30')
    expect(occ.filter((o) => o.done).map((o) => [o.session.id, o.date])).toEqual([['s-a', '2026-10-26'], ['s-b', '2026-10-27']])
    const next = occ.find((o) => !o.done)!
    expect(next.session.id).toBe('s-c')
    expect(next.date).toBe('2026-10-30')
    // Der Player findet die Einheit über ihre Art, nicht über ein festes Datum.
    expect(findOpenOccurrence(b, 's-c', '2026-10-30')?.session.id).toBe('s-c')
    expect(weekChecks(b, '2026-10-30')[0]).toEqual({ week: 1, planned: 3, done: 2 })
  })

  test('ausschalten stellt die Wochentage wieder her', () => {
    const b = setRotation(setRotation(own(), true, NOW), false, NOW)
    expect(b.rotation).toBeUndefined()
    expect(occurrences(b)[0].date).toBe('2026-10-26')
  })

  test('Schema 44: Bestand aus 43 lädt; Supersatz und Rotation sind gültig', () => {
    const old = { ...emptyData(), version: 43 } as never
    const r = parseStoredData(old)
    expect(r.report.migratedFrom).toBe(43)
    expect(r.data?.version).toBe(CURRENT_SCHEMA_VERSION)
    let b = setRotation(own(), true, NOW)
    b = (toggleSupersetWithPrevious(b, 's-a', 1, NOW) as { block: StoredTrainingBlock }).block
    const data = emptyData() as never as { athletes: { trainingBlocks: StoredTrainingBlock[] }[] }
    data.athletes[0].trainingBlocks = [b]
    const parsed = parseStoredData(data)
    expect(parsed.data?.athletes[0].trainingBlocks[0].rotation).toBe(true)
    expect((parsed.data?.athletes[0].trainingBlocks[0].sessions[0].blocks[1] as { superset?: string }).superset).toBe('A')
  })
})

test.describe('Supersatz und Rotation: Bildschirm', () => {
  test.skip(!['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? ''), 'Trainingsbereich in diesem Bau aus')

  test('eigener Plan: Rotation an, Supersatz verbinden; im Player wechseln die Übungen ab', async ({ page }) => {
    await openDemo(page)
    const today = new Date().toISOString().slice(0, 10)
    let b = own()
    b = { ...b, startDay: today }
    await page.evaluate((block) => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes[0].trainingBlocks = [block]
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, b)
    await page.goto('/plan/eigen', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('own-rotation').check()
    await expect(page.getByTestId('own-session-s-a')).toContainText('Einheit A')
    await page.getByTestId('own-link-s-a-1').click()
    await expect(page.getByTestId('own-superset-s-a-0')).toHaveText('Supersatz A')
    await expect(page.getByTestId('own-superset-s-a-1')).toHaveText('Supersatz A')

    await page.goto('/plan/heute', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('setlog-focus-name')).toHaveText('Bankdrücken')
    await expect(page.getByTestId('setlog-focus-superset')).toHaveText('Supersatz A')
    await page.getByTestId('setlog-done-set').click()
    // Kein Pausenring zwischen den Übungen der Runde, und die zweite ist dran.
    await expect(page.getByTestId('setlog-focus-name')).toHaveText('Rudern')
    await expect(page.getByTestId('setlog-rest')).toHaveCount(0)
    await page.getByTestId('setlog-done-set').click()
    await expect(page.getByTestId('setlog-focus-name')).toHaveText('Bankdrücken')
  })
})
