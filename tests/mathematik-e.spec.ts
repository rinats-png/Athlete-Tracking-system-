import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { applyFormat, carryFormat, clearFormat, copyRow, repTotal, shareOf, type FormatRow } from '../src/domain/setFormats'
import { SET_FORMATS, setFormat } from '../src/data/setFormats'
import { nextPart, restAfter, supersetGroups, toggleSupersetWithPrevious } from '../src/domain/superset'
import { countAction, fightNote, parseFight, sideInRound } from '../src/domain/fightLog'
import { applyReaction, taskState, RETURN_TASKS, type ReturnPlan } from '../src/domain/returnToTraining'
import { clockPrefill, clockRoundsDone } from '../src/domain/clockResult'
import { clockAt, clockPhases, countsUp, normalizeClock, parseSteps, plannedRestS, plannedWorkS, tapProgress, totalRounds, type ClockSpec } from '../src/domain/workoutClock'
import { totalReps } from '../src/domain/workoutResult'
import { CLOCK_FORMATS, clockFormat } from '../src/data/clockFormats'
import { METHOD_NOTES, notesFor, ROM_KIND } from '../src/data/mobility'
import { customSession, removePick, type FreePick } from '../src/domain/freeSession'
import { mislabelledEnduranceIds, parseActiveWorkout, planNote, shownNote, startWorkout } from '../src/domain/activeWorkout'
import { catchUpOccurrences, putBlock } from '../src/domain/trainingBlock'
import { LIST_OF, withdrawnLists } from '../src/domain/healthConsent'
import { withAttendance } from '../src/domain/testDay'
import { rowsWithFields } from '../src/domain/setLog'

/*
 * Mathematikprüfung Teil E: Rechenwege des neuesten Integrationsstands.
 * Sollwerte entstehen hier aus Definition, Regel in docs/ oder eigener Simulation.
 */

function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s >>>= 0
    s ^= s >>> 17
    s ^= s << 5
    s >>>= 0
    return s / 4294967296
  }
}
const int = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1))
const sum = (a: number[]) => a.reduce((s, x) => s + x, 0)

// --- Satzformen --------------------------------------------------------------

/** Ganzzahlig: grösste Stufe zu 2,5 kg unter dem Anteil, mindestens 2,5 kg, höchstens die volle Last. */
function ownShare(kg: number, pct: number): number {
  const centi = Math.round(kg * 100) * pct // in 1/10000 kg
  const steps = Math.floor(centi / 25000)
  return Math.min(kg, Math.max(1, steps) * 2.5)
}

test('E-01 Last des Reduktionssatzes in 2,5-kg-Stufen', () => {
  for (let q = 0; q <= 1600; q++) {
    const kg = q / 4
    for (const pct of [80, 60]) expect(shareOf(kg, pct / 100), `${kg} kg · ${pct} %`).toBe(ownShare(kg, pct))
  }
  expect([shareOf(100, 0.8), shareOf(22.5, 0.8), shareOf(2, 0.6), shareOf(0, 0.8)]).toEqual([80, 17.5, 2, 0])
})

test('E-02 Satzformen: Sätze, Wiederholungen, Pausen, Anteile', () => {
  const shape = (id: string) => setFormat(id)!.steps.map((s) => [s.reps, s.restS ?? null, s.share ?? null])
  const same = (n: number, row: unknown[]) => Array.from({ length: n }, () => row)
  expect(shape('gvt_10x10')).toEqual(same(10, [10, 90, null]))
  expect(shape('volume_5x10')).toEqual(same(5, [10, 90, null]))
  expect(shape('cluster')).toEqual([1, 2, 3].flatMap(() => [[2, 20, null], [2, 20, null], [2, null, null]]))
  expect(shape('rest_pause')).toEqual([[null, 20, null], [null, 20, null], [null, null, null]])
  expect(shape('drop_sets')).toEqual([[null, 0, null], [null, 0, 0.8], [null, null, 0.6]])
  expect(shape('pyramid')).toEqual([[12, null, null], [10, null, null], [8, null, null]])
  expect(shape('reverse_pyramid')).toEqual([[8, null, null], [10, null, null], [12, null, null]])
  expect(SET_FORMATS.map((f) => sum(f.steps.map((s) => s.reps ?? 0)))).toEqual([100, 50, 18, 0, 0, 30, 30])
})

const open = (kg: number | null, o: Partial<FormatRow> = {}): FormatRow => ({ done: false, values: { weightKg: kg, reps: 8 }, ...o })

test('E-03 Satzform anwenden: Erledigtes bleibt, Rest der Form, höchstens 20 Sätze', () => {
  const r = rng(3)
  for (let n = 0; n < 600; n++) {
    const f = SET_FORMATS[int(r, 0, SET_FORMATS.length - 1)]
    const kg = int(r, 4, 80) * 2.5
    const warm = int(r, 0, 2)
    const did = int(r, 0, 14)
    const rows: FormatRow[] = [
      ...Array.from({ length: warm }, () => open(20, { kind: 'warmup' })),
      ...Array.from({ length: did }, () => open(kg, { done: true, fmt: f.id })),
      open(kg),
    ]
    const out = applyFormat(rows, f.id, f.steps)
    const rest = f.steps.slice(did % f.steps.length)
    // Ganz oder gar nicht: passt der Rest der Form nicht unter 20 Zeilen, bleibt alles stehen.
    if (warm + did + rest.length > 20) {
      expect(out, `${f.id} ${did}`).toBe(rows)
      continue
    }
    expect(out.length, `${f.id} ${did}`).toBe(warm + did + rest.length)
    out.slice(0, warm + did).forEach((row, i) => expect(row).toBe(rows[i]))
    out.slice(warm + did).forEach((row, i) => {
      const s = rest[i]
      expect([row.done, row.fmt, row.goal, row.restS, row.share, row.kind]).toEqual([false, f.id, s.reps, s.restS, s.share, s.share != null ? 'drop' : undefined])
      expect([row.values.reps, row.values.weightKg]).toEqual([s.reps, s.share != null ? ownShare(kg, Math.round(s.share * 100)) : kg])
    })
  }
  const gvt = setFormat('gvt_10x10')!
  const running = applyFormat([open(100)], gvt.id, gvt.steps)
  expect(applyFormat(running, gvt.id, gvt.steps)).toBe(running)
  expect(copyRow({ ...running[0], done: true, edited: true })).toMatchObject({ done: false, fmt: gvt.id, goal: 10, restS: 90 })
})

test('E-04 Satzform lösen und Last weitergeben', () => {
  const drop = setFormat('drop_sets')!
  const py = setFormat('pyramid')!
  const r = rng(4)
  for (let n = 0; n < 300; n++) {
    const kg = int(r, 4, 80) * 2.5
    const next = int(r, 4, 80) * 2.5
    const d = applyFormat([open(kg)], drop.id, drop.steps)
    const cleared = clearFormat(d)
    expect(cleared.map((x) => [x.values.weightKg, x.fmt, x.kind, x.restS, x.share])).toEqual([1, 2, 3].map(() => [kg, undefined, undefined, undefined, undefined]))
    // erster Satz mit neuer Last erledigt: die folgenden rechnen von dieser
    const done = d.map((x, i) => (i === 0 ? { ...x, done: true, values: { ...x.values, weightKg: next, reps: 9 } } : x))
    const c = carryFormat(done, 0)
    expect(c.slice(1).map((x) => [x.values.weightKg, x.values.reps])).toEqual([[ownShare(next, 80), null], [ownShare(next, 60), null]])
    const p = applyFormat([open(kg)], py.id, py.steps).map((x, i) => (i === 0 ? { ...x, done: true, values: { ...x.values, weightKg: next, reps: 11 } } : x))
    expect(carryFormat(p, 0).slice(1).map((x) => [x.values.weightKg, x.values.reps])).toEqual([[next, 10], [next, 8]])
    // von einem Reduktionssatz geht nichts weiter
    const second = c.map((x, i) => (i === 1 ? { ...x, done: true } : x))
    expect(carryFormat(second, 1)).toBe(second)
  }
})

test('E-05 Summe der Wiederholungen', () => {
  const r = rng(5)
  for (let n = 0; n < 1000; n++) {
    const goal = r() < 0.2 ? null : int(r, 1, 12)
    const rows: FormatRow[] = Array.from({ length: int(r, 0, 12) }, () => ({
      done: r() < 0.6,
      ...(r() < 0.2 ? { kind: 'warmup' as const } : {}),
      ...(r() < 0.3 ? { goal: r() < 0.2 ? null : int(r, 1, 12) } : {}),
      values: { reps: r() < 0.15 ? null : int(r, 0, 15) },
    }))
    let done = 0
    let plan: number | null = 0
    let missing = 0
    let count = 0
    for (const row of rows) {
      if (row.kind === 'warmup') continue
      count++
      const g = 'goal' in row ? row.goal! : goal
      plan = g == null || plan == null ? null : plan + g
      if (row.done && row.values.reps == null) missing++
      if (row.done) done += row.values.reps ?? 0
    }
    expect(repTotal(rows, goal)).toEqual({ done, plan: count ? plan : null, open: missing })
  }
})

// --- Supersatz ---------------------------------------------------------------

const ex = (name: string, superset?: string) => ({ type: 'exercise', exerciseKey: null, name, sets: 3, reps: 5, load: '', ...(superset ? { superset } : {}) }) as never

/** Eigener Ablauf: eine Gruppe läuft als Runden an der Stelle ihres ersten Mitglieds. */
function ownFlow(parts: { letter?: string; sets: number }[]): [number, boolean][] {
  const grouped = (i: number) => !!parts[i].letter && parts.filter((p) => p.letter === parts[i].letter).length >= 2
  const own: [number, boolean][] = []
  const seen = new Set<string>()
  parts.forEach((p, i) => {
    if (!grouped(i)) {
      for (let k = 0; k < p.sets; k++) own.push([i, true])
      return
    }
    if (seen.has(p.letter!)) return
    seen.add(p.letter!)
    const members = parts.map((_, j) => j).filter((j) => parts[j].letter === p.letter)
    for (let round = 1; round <= 5; round++) {
      const now = members.filter((j) => parts[j].sets >= round)
      now.forEach((j, k) => own.push([j, k === now.length - 1]))
    }
  })
  return own
}
/** Die App Satz für Satz abarbeiten: [Übung, Pause danach?]. */
function appFlow(parts: { letter?: string; sets: number }[]): [number, boolean][] {
  const groups = supersetGroups(parts.map((p, i) => ex(`e${i}`, p.letter)))
  const openSets = Object.fromEntries(parts.map((p, i) => [i, p.sets]))
  const done = Object.fromEntries(parts.map((_, i) => [i, 0]))
  const got: [number, boolean][] = []
  for (;;) {
    const next = nextPart(parts.map((_, i) => i), groups, openSets, done)
    if (next == null) return got
    openSets[next]--
    done[next]++
    got.push([next, restAfter(next, groups, openSets, done)])
  }
}

test('E-06 Reihenfolge und Pause im Supersatz gegen eigenen Rundenlauf', () => {
  const r = rng(6)
  for (let n = 0; n < 1500; n++) {
    // zusammenstehende Gruppen aus 1–3 Übungen
    const parts: { letter?: string; sets: number }[] = []
    for (let g = 0; g < int(r, 1, 4); g++) {
      const size = int(r, 1, 3)
      for (let k = 0; k < size; k++) parts.push({ letter: size > 1 ? 'ABCD'[g] : undefined, sets: int(r, 1, 5) })
    }
    const groups = supersetGroups(parts.map((p, i) => ex(`e${i}`, p.letter)))
    parts.forEach((p, i) => expect(groups.get(i)).toBe(p.letter))
    expect(appFlow(parts), JSON.stringify(parts)).toEqual(ownFlow(parts))
  }
})

test('E-22 Supersatz nach dem Lösen der mittleren Übung (M-E02)', () => {
  // drei verbundene Übungen, die mittlere gelöst: 0 und 2 bleiben ein Paar (A, –, A), je 3 Sätze
  const res = toggleSupersetWithPrevious(blockOf(['A', 'A', 'A']), 's', 1, 'now')
  expect(res.ok).toBe(true)
  if (!res.ok) return
  const letters = (res.block as unknown as { sessions: { blocks: { superset?: string }[] }[] }).sessions[0].blocks.map((b) => b.superset)
  const parts = letters.map((letter) => ({ letter, sets: 3 }))
  const show = (f: [number, boolean][]) => f.map(([i, rest]) => `${i}${rest ? '|' : ''}`).join(' ')
  // eigen: 0 2| 0 2| 0 2| 1| 1| 1|
  expect(show(appFlow(parts))).toBe(show(ownFlow(parts)))
})

const blockOf = (letters: (string | undefined)[]) => ({ updatedAt: '', sessions: [{ id: 's', blocks: letters.map((l, i) => ex(`e${i}`, l)) }] }) as never
/** Welche Positionen gehören zusammen? */
const together = (block: unknown) => {
  const parts = (block as { sessions: { blocks: never[] }[] }).sessions[0].blocks
  const g = supersetGroups(parts)
  return [...new Set(g.values())].map((l) => [...g.entries()].filter(([, x]) => x === l).map(([i]) => i).join('+')).sort()
}

test('E-07 Verbinden und Lösen', () => {
  const link = (letters: (string | undefined)[], i: number) => {
    const res = toggleSupersetWithPrevious(blockOf(letters), 's', i, 'now')
    expect(res.ok).toBe(true)
    return res.ok ? together(res.block) : []
  }
  expect(link([undefined, undefined], 1)).toEqual(['0+1'])
  expect(link(['A', 'A', undefined], 2)).toEqual(['0+1+2'])
  expect(link(['A', 'A'], 1)).toEqual([])
  expect(link(['A', 'A', 'A'], 2)).toEqual(['0+1'])
  expect(link(['A', 'A', undefined, undefined], 3)).toEqual(['0+1', '2+3'])
  expect(toggleSupersetWithPrevious(blockOf([undefined]), 's', 0, 'n')).toEqual({ ok: false, error: 'not_linkable' })
  expect(toggleSupersetWithPrevious(blockOf([undefined]), 'x', 0, 'n')).toEqual({ ok: false, error: 'unknown_session' })
})

test('E-08 Verbinden nach oben behält den Partner darunter (M-E01)', () => {
  // Übungen 1 und 2 sind verbunden; Übung 1 wird zusätzlich mit Übung 0 verbunden
  const res = toggleSupersetWithPrevious(blockOf([undefined, 'A', 'A']), 's', 1, 'now')
  expect(res.ok).toBe(true)
  if (res.ok) expect(together(res.block)).toEqual(['0+1+2'])
})

test('E-09 Freies Training: verbundene Übungen, Entfernen (alle Muster bis 8)', () => {
  let cases = 0
  for (let n = 1; n <= 8; n++) {
    for (let mask = 0; mask < 1 << n; mask++) {
      const picks: FreePick[] = Array.from({ length: n }, (_, i) => ({ exerciseId: i % 2 ? `EX${i}` : '', name: `n${i}`, sets: 3, reps: '5', pair: (mask >> i & 1) === 1 }))
      // eigene Gruppen: zusammenhängende Ketten, die erste Übung kann nicht an eine davor
      const ids = picks.map(() => 0)
      picks.forEach((p, i) => (ids[i] = i === 0 ? 0 : p.pair ? ids[i - 1] : ids[i - 1] + 1))
      const groupsOf = (list: number[]) => [...new Set(list)].map((g) => list.map((x, i) => (x === g ? i : -1)).filter((i) => i >= 0).join('+')).filter((s) => s.includes('+')).sort()
      const got = (list: FreePick[]) => together({ sessions: [customSession('i', 't', list)] })
      expect(got(picks)).toEqual(groupsOf(ids))
      for (let del = 0; del < n; del++) {
        expect(got(removePick(picks, del)), `n=${n} mask=${mask} del=${del}`).toEqual(groupsOf(ids.filter((_, i) => i !== del)))
        cases++
      }
    }
  }
  expect(cases).toBeGreaterThan(3000)
})

// --- Kampfsport ----------------------------------------------------------------

test('E-10 Runde: Seite, gezählte Aktionen, Notiz', () => {
  for (let round = 1; round <= 40; round++) expect(sideInRound('alternate', round)).toBe(['right', 'left'][round % 2])
  expect([sideInRound('alternate', 0), sideInRound('left', 3), sideInRound(null, 3)]).toEqual([null, 'left', null])
  const r = rng(10)
  const text = { side: (s: string) => s, opponent: (o: string, kg: number | null) => `${o}:${kg}`, actions: (t: number, p: string) => `${t}|${p}` }
  for (let n = 0; n < 500; n++) {
    let actions: number[] = []
    const own: number[] = []
    for (let k = 0; k < int(r, 0, 60); k++) {
      const round = int(r, 1, 15)
      const delta = r() < 0.7 ? 1 : -1
      while (own.length < round) own.push(0)
      own[round - 1] = Math.max(0, own[round - 1] + delta)
      actions = countAction(actions, round, delta)
    }
    expect(actions).toEqual(own)
    const total = sum(own)
    expect(fightNote(parseFight({}), actions, text)).toBe(total ? `${total}|${own.length > 1 && own.length <= 12 ? own.join('/') : ''}` : '')
  }
  for (const [kg, ownKg] of [[5, 5], [4.9, null], [250, 250], [250.1, null], [72.46, 72.5], ['80', null]] as const) expect(parseFight({ opponent: 'partner', massKg: kg }).massKg).toBe(ownKg)
  expect(parseFight({ massKg: 80 }).massKg).toBeNull()
  expect(parseFight(null)).toEqual({ side: null, opponent: null, massKg: null, count: false })
  expect(fightNote(parseFight({ side: 'left', opponent: 'dummy', massKg: 40 }), [], text)).toBe('left · dummy:40')
})

// --- Wiedereinstieg --------------------------------------------------------------

test('E-11 Freigabestand nach den sechs Regeln (ENTWURF-WIEDEREINSTIEG.md)', () => {
  const r = rng(11)
  const day = () => `2026-12-${String(int(r, 1, 9)).padStart(2, '0')}`
  for (let n = 0; n < 5000; n++) {
    const plan: ReturnPlan = {
      releases: Array.from({ length: int(r, 0, 6) }, (_, i) => ({ task: RETURN_TASKS[int(r, 0, 2)], scope: r() < 0.1 ? ' ' : `s${i}`, day: day(), by: r() < 0.1 ? '' : 'Ärztin' })),
      haltedOn: r() < 0.3 ? day() : null,
      concussionOn: r() < 0.2 ? day() : null,
      warningOn: r() < 0.2 ? day() : null,
    }
    const today = day()
    const task = RETURN_TASKS[int(r, 0, 2)]
    const valid = plan.releases.filter((x) => x.task === task && x.day <= today && x.by !== '' && x.scope.trim() !== '')
    // jüngster Tag; am selben Tag der zuletzt eingetragene
    const latest = [...valid].sort((a, b) => a.day.localeCompare(b.day)).at(-1)
    const newer = (stop: string | null) => stop == null || (latest != null && latest.day > stop)
    const own = !newer(plan.concussionOn)
      ? { released: false, reason: 'concussion' }
      : !newer(plan.warningOn)
        ? { released: false, reason: 'warning' }
        : !latest
          ? { released: false, reason: 'not_released' }
          : !newer(plan.haltedOn)
            ? { released: false, reason: 'halted' }
            : { released: true, release: latest }
    expect(taskState(plan, task, today), JSON.stringify({ plan, task, today })).toEqual(own)
  }
})

test('E-12 Reaktionen halten nur an', () => {
  const base: ReturnPlan = { releases: [], haltedOn: '2026-12-05', concussionOn: null, warningOn: null }
  for (let m = 0; m < 8; m++) {
    const reaction = { worse: !!(m & 1), concussionSuspected: !!(m & 2), warningSign: !!(m & 4) }
    for (const d of ['2026-12-01', '2026-12-09']) {
      const later = d > '2026-12-05' ? d : '2026-12-05'
      expect(applyReaction(base, reaction, d)).toEqual(m === 0 ? base : { releases: [], haltedOn: later, concussionOn: m & 2 ? d : null, warningOn: m & 4 ? d : null })
    }
  }
})

// --- Uhr -------------------------------------------------------------------------

function ownTimeline(s: ClockSpec) {
  const seq: { kind: string; round: number; left: number }[] = []
  const push = (kind: string, round: number, len: number) => {
    for (let i = 0; i < len; i++) seq.push({ kind, round, left: len - i })
  }
  const blocks = s.blocks ?? 1
  push('prep', 0, s.prepS)
  for (let b = 0; b < blocks; b++) {
    for (let i = 1; i <= s.rounds; i++) {
      const round = b * s.rounds + i
      push('work', round, s.workS)
      if (i < s.rounds) push('rest', round, s.restS)
      else if (b < blocks - 1) push('rest', round, blocks > 1 ? (s.blockRestS ?? 0) : s.restS)
    }
  }
  push('cooldown', blocks * s.rounds, s.cooldownS ?? 0)
  return seq
}
const randomSpec = (r: () => number): ClockSpec => ({
  kind: (['rounds', 'tabata', 'intervals'] as const)[int(r, 0, 2)],
  workS: int(r, 5, 25), restS: int(r, 0, 15), rounds: int(r, 1, 5), warnS: 0, prepS: int(r, 0, 10),
  blocks: int(r, 1, 4), blockRestS: int(r, 0, 30), cooldownS: r() < 0.5 ? 0 : int(r, 1, 30),
})

test('E-13 Blöcke, Blockpause, Auslaufen: jede Sekunde', () => {
  const r = rng(13)
  for (let n = 0; n < 150; n++) {
    const s = randomSpec(r)
    const seq = ownTimeline(s)
    const blocks = s.blocks!
    expect(totalRounds(normalizeClock(s))).toBe(blocks * s.rounds)
    expect(plannedWorkS(s)).toBe(blocks * s.rounds * s.workS)
    expect(plannedRestS(s)).toBe(blocks * (s.rounds - 1) * s.restS + (blocks - 1) * (blocks > 1 ? s.blockRestS! : 0))
    expect(sum(clockPhases(s).map((p) => p.durationS))).toBe(seq.length)
    seq.forEach((x, t) => {
      const st = clockAt(s, t)
      expect([st.phase!.kind, st.round, st.remainingS, st.done], `t=${t} ${JSON.stringify(s)}`).toEqual([x.kind, x.round, x.left, false])
    })
    expect(clockAt(s, seq.length).done).toBe(true)
  }
})

test('E-14 Grenzen der neuen Felder, Stufen lesen', () => {
  const n = normalizeClock({ kind: 'intervals', workS: 1, restS: 0, rounds: 3, warnS: 9, prepS: 0, blocks: 99, blockRestS: 9999, cooldownS: 9999, metres: 99999, openWork: true, steps: [3] })
  expect(n).toEqual({ kind: 'intervals', workS: 2, restS: 0, rounds: 3, warnS: 1, prepS: 0, blocks: 10, blockRestS: 900, cooldownS: 1800, openWork: true, metres: 10000 })
  const l = normalizeClock({ kind: 'ladder', workS: 600, restS: 30, rounds: 5, warnS: 0, prepS: 0, blocks: 3, openWork: true, steps: [0, 2, 1000, NaN], sides: 'each' })
  expect(l).toEqual({ kind: 'ladder', workS: 600, restS: 0, rounds: 1, warnS: 0, prepS: 0, steps: [1, 2, 999], sides: 'each' })
  expect(normalizeClock({ kind: 'emom', workS: 60, restS: 9, rounds: 4, warnS: 0, prepS: 0, blocks: 3 }).blocks).toBeUndefined()
  expect(parseSteps('2, 4/6-8 und 6 4 2')).toEqual([2, 4, 6, 8, 6, 4, 2])
  expect(parseSteps('')).toEqual([])
  expect(parseSteps(Array(30).fill(5).join(' '))).toHaveLength(20)
  expect([countsUp(l), countsUp(n), countsUp(normalizeClock({ kind: 'rounds', workS: 60, restS: 0, rounds: 1, warnS: 0, prepS: 0 }))]).toEqual([true, true, false])
})

/** Tipp für Tipp mitzählen. */
function ownTaps(kind: 'amrap' | 'forTime' | 'ladder', steps: number[], rounds: number, taps: number) {
  let done = 0
  let station = 0
  let full = 0
  let reps = 0
  const n = steps.length || 1
  const limit = kind === 'ladder' ? steps.length : kind === 'forTime' ? rounds * n : Infinity
  for (let i = 0; i < taps && done < limit; i++) {
    reps += steps[station] ?? 0
    done++
    station++
    if (station === n) {
      station = 0
      full++
    }
  }
  return { done, station, full, reps, finished: done >= limit }
}

test('E-15 Angetippte Schritte: AMRAP, auf Zeit, Leiter, je Seite', () => {
  const r = rng(15)
  for (let n = 0; n < 3000; n++) {
    const kind = (['amrap', 'forTime', 'ladder'] as const)[n % 3]
    const steps = kind !== 'ladder' && r() < 0.25 ? [] : Array.from({ length: int(r, 1, 8) }, () => int(r, 1, 50))
    const sides = r() < 0.5 ? ('each' as const) : ('total' as const)
    const spec: ClockSpec = { kind, workS: 600, restS: 0, rounds: int(r, 1, 6), warnS: 0, prepS: 0, steps, sides }
    const taps = int(r, 0, 60)
    const own = ownTaps(kind, steps, spec.rounds, taps)
    const k = steps.length && sides === 'each' ? 2 : 1
    const p = tapProgress(spec, taps)
    expect(p).toEqual({
      rounds: kind === 'ladder' ? own.done : own.full,
      station: own.station,
      stepReps: steps.length && !own.finished ? steps[own.station] : null,
      reps: steps.length ? own.reps * k : null,
      repsPerSide: steps.length && sides === 'each' ? own.reps : null,
      finished: own.finished,
    })
    // Abschluss: die Summe entspricht den angetippten Stationen
    const pre = clockPrefill(spec, clockAt(spec, 10), { taps })
    expect(pre.rounds).toBe(p.rounds)
    expect(totalReps(pre), JSON.stringify({ spec, taps })).toBe(steps.length ? own.reps * k : null)
    expect(pre.distanceM).toBeNull()
  }
})

test('E-16 Geschaffte Runden: abgelaufen, übersprungen, abgehakt, Strecke', () => {
  const r = rng(16)
  for (let n = 0; n < 1500; n++) {
    const emom = n % 3 === 1
    const sprint = n % 3 === 2
    const spec: ClockSpec = emom
      ? { kind: 'emom', workS: 60, restS: 0, rounds: int(r, 1, 12), warnS: 0, prepS: int(r, 0, 10) }
      : { ...randomSpec(r), ...(sprint ? { openWork: true, metres: int(r, 10, 60) } : {}) }
    const seq = ownTimeline(spec)
    const t = int(r, 0, seq.length + 5)
    const total = (spec.blocks ?? 1) * spec.rounds
    // fertig ist eine Runde, wenn ihre letzte Arbeitssekunde vorbei ist
    const finished = Array.from({ length: total }, (_, i) => i + 1).filter((round) => seq.map((x, k) => (x.kind === 'work' && x.round === round ? k : -1)).reduce((a, b) => Math.max(a, b)) < t).length
    const skipped = Array.from({ length: int(r, 0, 3) }, () => int(r, 1, total))
    const confirmed: Record<string, number> = {}
    if (r() < 0.5) for (let k = 0; k < int(r, 1, total); k++) confirmed[int(r, 1, total)] = 20
    const ticks = Object.keys(confirmed).length
    const own = sprint || (emom && ticks) ? ticks : finished - new Set(skipped.filter((x) => x <= finished)).size
    const state = clockAt(spec, t)
    expect(clockRoundsDone(spec, state, 0, { skipped, confirmed }), JSON.stringify({ spec, t, skipped, confirmed })).toBe(own)
    const pre = clockPrefill(spec, state, { skipped, confirmed })
    expect(pre.distanceM).toBe(sprint && own ? own * spec.metres! : null)
    const openMinutes = emom && ticks ? Array.from({ length: finished }, (_, i) => i + 1).filter((x) => !(x in confirmed)) : []
    expect(pre.open).toEqual(openMinutes)
  }
  expect(clockRoundsDone({ kind: 'rounds', workS: 60, restS: 0, rounds: 3, warnS: 0, prepS: 0 }, null, 0)).toBe(0)
})

test('E-17 Uhrformate: Zahlen und Gesamtzeit (docs/training)', () => {
  // [Runden, Arbeit, Pause, Blöcke, Blockpause, Vorlauf]; Gesamtzeit von Hand
  const own: Record<string, [number, number, number, number, number, number]> = {
    steady_60_60: [10, 60, 60, 1, 0, 1150], max_60_60: [10, 60, 60, 1, 0, 1150], four_by_four: [4, 240, 180, 1, 0, 1510],
    sit_30_240: [4, 30, 240, 1, 0, 850], blocks_30_15: [10, 30, 15, 1, 0, 445], sprints_30m: [6, 30, 20, 1, 0, 290],
    boxing_olympic: [3, 180, 60, 1, 0, 670], wrestling: [3, 180, 60, 1, 0, 670], judo: [3, 180, 60, 1, 0, 670], bjj: [3, 180, 60, 1, 0, 670],
    taekwondo: [3, 180, 60, 1, 0, 670], karate: [3, 180, 60, 1, 0, 670], muay_thai: [3, 180, 60, 1, 0, 670], kickboxing: [3, 120, 60, 1, 0, 490],
    box_bursts: [10, 5, 15, 1, 0, 195], kick_bursts: [10, 6, 10, 3, 180, 820],
  }
  for (const [id, [rounds, work, rest, blocks, blockRest, total]] of Object.entries(own)) {
    const n = normalizeClock(clockFormat(id)!.spec)
    expect([n.rounds, n.workS, n.restS, n.blocks ?? 1, n.blockRestS ?? 0], id).toEqual([rounds, work, rest, blocks, blockRest])
    expect(sum(clockPhases(n).map((p) => p.durationS)), id).toBe(total)
  }
  expect([clockFormat('sprints_30m')!.spec.metres, clockFormat('sprints_30m')!.spec.openWork]).toEqual([30, true])
  expect(clockFormat('for_time')!.spec).toMatchObject({ kind: 'forTime', workS: 1200, rounds: 3 })
  expect(clockFormat('run_station')!.spec).toMatchObject({ kind: 'forTime', workS: 1800, rounds: 3, legs: true, metres: 400 })
  expect(clockFormat('ladder')!.spec.steps).toEqual([2, 4, 6, 8, 6, 4, 2])
  expect(CLOCK_FORMATS.map((f) => f.id).sort()).toEqual([...Object.keys(own), 'for_time', 'run_station', 'ladder'].sort())
  for (const f of CLOCK_FORMATS) if (f.sources.every((s) => s.background)) expect(f.evidence, f.id).toBe('NONE')
})

// --- Beweglichkeit, laufende Einheit, Kalender, Kleinteile -------------------------

test('E-18 Beweglichkeit: Einteilung und Hinweise', () => {
  const registry = JSON.parse(readFileSync('src/data/library/exerciseRegistry.json', 'utf8')) as { id: string; patterns: string[] }[]
  for (const id of Object.keys(ROM_KIND)) expect(registry.find((e) => e.id === id)?.patterns, id).toContain('MOBILITY_ROM')
  expect(registry.filter((e) => e.patterns.includes('MOBILITY_ROM') && !(e.id in ROM_KIND)).map((e) => e.id)).toEqual([])
  const profiles = ['src/data/sportProfiles.ts', 'src/data/sportProfilesAdditions.ts'].map((f) => readFileSync(f, 'utf8')).join('')
  for (const n of METHOD_NOTES) for (const d of n.disciplines ?? []) expect(profiles, d).toContain(`'${d}'`)
  const ids = (p: string | null, d: string | null) => notesFor(p, d).map((n) => n.id)
  expect(ids('MOBILITY_ROM', null)).toEqual(['warmup'])
  expect(ids('MOBILITY_ROM', 'handball')).toEqual(['warmup', 'handball'])
  expect(ids('ANTI_ROTATION', 'wrestling')).toEqual(['wrestling'])
  expect(ids('ANTI_EXTENSION_STABILITY', 'marathon')).toEqual(['running'])
  expect([ids('ANTI_ROTATION', null), ids(null, 'handball'), ids('PUSH', 'handball')]).toEqual([[], [], []])
})

test('E-19 Athlet der Einheit, Plan-Notiz', () => {
  const w = startWorkout({ kind: 'free', title: 't', path: '/plan/x', now: 1, athleteId: 'a'.repeat(120) })
  expect(parseActiveWorkout(JSON.parse(JSON.stringify(w)))!.athleteId).toBe('a'.repeat(80))
  expect('athleteId' in startWorkout({ kind: 'free', title: 't', path: '/p', now: 1 })).toBe(false)
  expect([planNote('s1'), planNote('s1', '  '), planNote('s1', ' 3 Runden ')]).toEqual(['plan:s1', 'plan:s1', 'plan:s1 · 3 Runden'])
  expect(planNote('s1', 'x'.repeat(300))).toHaveLength(200)
  expect([shownNote('plan:s1'), shownNote('plan:s1 · a · b'), shownNote('frei: locker'), shownNote('Notiz')]).toEqual(['', 'a · b', 'locker', 'Notiz'])
  const athlete = {
    trainingBlocks: [{ sessions: [{ id: 's1', primaryIntent: 'AEROBIC_BASE', blocks: [] }], completions: [{ sessionId: 's1', diarySessionId: 'd1' }, { sessionId: 's1', diarySessionId: 'd2' }, { sessionId: 's1', diarySessionId: 'd3' }] }],
    diary: [{ sessions: [{ id: 'd1', kind: 'strength', note: 'plan:s1' }, { id: 'd2', kind: 'strength', note: 'plan:s1 · Uhr' }, { id: 'd3', kind: 'strength', note: 'plan:s10' }] }],
  }
  // «plan:s10» gehört nicht zu s1
  expect(mislabelledEnduranceIds(athlete as never)).toEqual(['d1', 'd2'])
})

test('E-20 Nachholen bis 14 Tage nach Blockende, neuer Block löst den laufenden ab', () => {
  const dayStr = (n: number) => new Date(Date.UTC(2026, 0, 5) + n * 86_400_000).toISOString().slice(0, 10)
  const block = { id: 'b', startDay: '2026-01-05', weeks: 2, status: 'active', rotation: false, sessions: [{ id: 's', day: 1, weekFrom: 1, weekTo: null, blocks: [] }], completions: [], moves: [], adjustments: [], eventDay: null }
  for (let k = 0; k <= 45; k++) {
    const got = catchUpOccurrences(block as never, dayStr(k))
    // Blockende: Tag 13; Kulanz 14 Tage → bis Tag 27. Montage bei 0 und 7.
    const own = k > 27 ? 0 : [0, 7].filter((d) => d < k).length
    expect(got.length, `Tag ${k}`).toBe(own)
  }
  const a = { id: 'a', status: 'active', updatedAt: '1' }
  const c = { id: 'c', status: 'closed', updatedAt: '1' }
  const out = putBlock([a, c] as never, { id: 'n', status: 'active', updatedAt: '' } as never, '2')
  expect(out.map((x) => [x.id, x.status])).toEqual([['a', 'paused'], ['c', 'closed'], ['n', 'active']])
  const edit = putBlock([a, { id: 'p', status: 'paused', updatedAt: '1' }] as never, { id: 'p', status: 'active', updatedAt: '' } as never, '3')
  expect(edit.map((x) => x.status)).toEqual(['active', 'active'])
})

test('E-21 Widerruf, Testtag-Grenze, Satzfelder', () => {
  expect(Object.values(LIST_OF).sort()).toEqual(['cycle', 'labs', 'meds', 'photos', 'selfImage', 'symptoms'])
  const health = { consents: [{ category: 'lab', withdrawnAt: 'x' }, { category: 'cycle', withdrawnAt: null }] }
  expect([...withdrawnLists(health as never)]).toEqual(['labs'])
  const full = { athleteIds: Array.from({ length: 250 }, (_, i) => `a${i}`), absentIds: ['z'] }
  expect(withAttendance(full as never, 'z', 'present')).toBe(full)
  expect(withAttendance(full as never, 'a3', 'present').athleteIds).toHaveLength(250)
  expect(withAttendance({ athleteIds: full.athleteIds.slice(1), absentIds: ['z'] } as never, 'z', 'present').athleteIds).toHaveLength(250)
  const fresh = [{ done: false, values: { weightKg: 50, reps: 8 } }]
  const rows = [{ done: false, fmt: 'x', values: { reps: null } }, { done: false, values: { reps: null, durationS: 30 } }]
  expect(rowsWithFields(rows as never, fresh as never).map((x) => x.values)).toEqual([{ weightKg: 50, reps: null }, { weightKg: 50, reps: 8 }])
})
