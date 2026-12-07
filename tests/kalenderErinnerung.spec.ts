import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'
import { openDemo } from './helpers'

/**
 * Uhrzeit und Erinnerung (Bereich 19), Verschiebungen und Sätze beim Trainer
 * (Bereich 17), Ergebnis an der Plan-Erledigung — Schema 47.
 */

const mkSession = (id: string, day: number, over: Record<string, unknown> = {}) => ({ id, day, weekFrom: 1, weekTo: null, kind: 'open', title: '', note: '', ruleId: null, ruleVersion: null, primaryIntent: 'AEROBIC_BASE', evidenceStrength: null, evidenceSpecificity: null, plannedDurationMin: null, highIntensity: false, blocks: [], retestMetric: '', coachModified: false, coachModificationReason: null, removed: false, ...over })
const mk = (over: Record<string, unknown> = {}) =>
  ({ id: 'b', name: '', family: 'hybrid', disciplineId: null, phase: 'BUILD', startDay: '2026-10-05', weeks: 2, retestMetrics: [], templateId: null, assignmentId: null, eventDay: null, sessions: [mkSession('a', 1, { highIntensity: true }), mkSession('k', 3, { highIntensity: true }), mkSession('e', 5, { plannedDurationMin: 45 })], completions: [], libraryPlanId: null, libraryVersion: null, planVersion: 1, adjustments: [], moves: [], status: 'active', createdAt: '2026-10-01T00:00:00.000Z', updatedAt: '2026-10-01T00:00:00.000Z', ...over }) as unknown as StoredTrainingBlock
const doneOn = (sessionId: string, day: string, planDay: string | null = null, sets: unknown[] = []) => ({ sessionId, day, durationMin: 30, rpe: 6, diarySessionId: null, avgHr: null, maxHr: null, feedback: null, pain: false, planDay, sets, swaps: [] })

test.describe('Uhrzeit: Fachlogik', () => {
  test('Termine erben die Uhrzeit: Termin vor Einheit vor Block; ohne Angabe ganztägig; am Tag nach Uhrzeit sortiert', async () => {
    const { occurrences, setBlockTime, setSessionTime, moveOccurrence } = await import('../src/domain/trainingBlock')
    let b = mk()
    expect(occurrences(b).every((o) => o.time === null)).toBe(true)
    const bt = setBlockTime(b, '18:00', 'n')
    if (!bt.ok) throw new Error('block')
    b = bt.block
    expect(occurrences(b).find((o) => o.session.id === 'a')!.time).toBe('18:00')
    const st = setSessionTime(b, 'e', '07:15', 'n')
    if (!st.ok) throw new Error('session')
    b = st.block
    expect(occurrences(b).filter((o) => o.session.id === 'e').map((o) => o.time)).toEqual(['07:15', '07:15'])
    const mv = moveOccurrence(b, 'e', '2026-10-09', '2026-10-09', '2026-10-06', 'n', '19:30')
    if (!mv.ok) throw new Error(mv.error)
    b = mv.block
    expect(b.moves).toEqual([{ sessionId: 'e', from: '2026-10-09', to: '2026-10-09', at: 'n', time: '19:30' }])
    const w1 = occurrences(b).filter((o) => o.session.id === 'e')
    expect(w1.map((o) => [o.date, o.time, o.moved])).toEqual([['2026-10-09', '19:30', false], ['2026-10-16', '07:15', false]])
    // Zwei Einheiten an einem Tag: die frühere Uhrzeit zuerst.
    const two = mk({ sessions: [mkSession('x', 1, { time: '19:00' }), mkSession('y', 1, { time: '06:30' })] })
    expect(occurrences(two).slice(0, 2).map((o) => o.session.id)).toEqual(['y', 'x'])
    expect(setSessionTime(b, 'e', '25:00', 'n')).toEqual({ ok: false, error: 'bad_time' })
    expect(setSessionTime(b, 'zz', '10:00', 'n')).toEqual({ ok: false, error: 'unknown_session' })
    const cleared = setSessionTime(b, 'e', null, 'n')
    expect(cleared.ok && 'time' in cleared.block.sessions.find((s) => s.id === 'e')!).toBe(false)
  })

  test('Externe Zeitfenster warnen über Mitternacht und bleiben aus der Kontokopie heraus', async () => {
    const { moveWarnings, slotsOverlap } = await import('../src/domain/trainingBlock')
    const { ATHLETE_DOCUMENT_SCHEMA_VERSION, stripSeries } = await import('../src/lib/supabase/series')
    const { emptyData, parseStoredData } = await import('../src/lib/store/schema')
    const entry = { id: 'outside-1', title: 'Verein', date: '2026-10-08', time: '23:30', durationMin: 60, skipped: false }
    const block = mk()
    expect(moveWarnings(block, 'e', '2026-10-09', '2026-10-09', '00:20', [entry])).toContain('overlap')
    expect(moveWarnings(block, 'e', '2026-10-09', '2026-10-09', '00:30', [entry])).not.toContain('overlap')
    expect(slotsOverlap(entry, { date: '2026-10-09', time: '00:20', durationMin: null })).toBe(false)
    const store = emptyData()
    store.athletes[0].externalTraining = [entry]
    const saved = parseStoredData(JSON.parse(JSON.stringify(store))).data!.athletes[0]
    expect(saved.externalTraining).toEqual([entry])
    expect(ATHLETE_DOCUMENT_SCHEMA_VERSION).toBe(48)
    expect(stripSeries(saved)).not.toHaveProperty('externalTraining')
  })

  test('Verschieben mit Uhrzeit: nur die Uhrzeit ändern geht; gleich der geerbten wird nicht gespeichert; Vergangenheit und ungültige Zeit gesperrt', async () => {
    const { moveOccurrence, resetOccurrence, occurrences } = await import('../src/domain/trainingBlock')
    const b = mk({ defaultTime: '18:00' })
    expect(moveOccurrence(b, 'e', '2026-10-09', '2026-10-09', '2026-10-06', 'n')).toEqual({ ok: false, error: 'nothing_changed' })
    expect(moveOccurrence(b, 'e', '2026-10-09', '2026-10-09', '2026-10-06', 'n', '18:00')).toEqual({ ok: false, error: 'nothing_changed' })
    expect(moveOccurrence(b, 'e', '2026-10-09', '2026-10-09', '2026-10-06', 'n', '7:00')).toEqual({ ok: false, error: 'bad_time' })
    expect(moveOccurrence(b, 'a', '2026-10-05', '2026-10-05', '2026-10-06', 'n', '09:00')).toEqual({ ok: false, error: 'past' })
    // Tag und Uhrzeit zugleich; danach nur der Tag: die eigene Uhrzeit bleibt.
    const r = moveOccurrence(b, 'e', '2026-10-09', '2026-10-10', '2026-10-06', 'n', '10:00')
    if (!r.ok) throw new Error(r.error)
    const r2 = moveOccurrence(r.block, 'e', '2026-10-09', '2026-10-11', '2026-10-06', 'n')
    if (!r2.ok) throw new Error(r2.error)
    const o = occurrences(r2.block).find((x) => x.planned === '2026-10-09')!
    expect([o.date, o.time, o.moved]).toEqual(['2026-10-11', '10:00', true])
    // Uhrzeit zurück auf die geerbte und Tag zurück: kein Eintrag mehr.
    const r3 = moveOccurrence(r2.block, 'e', '2026-10-09', '2026-10-09', '2026-10-06', 'n', '18:00')
    expect(r3.ok && r3.block.moves).toEqual([])
    // Ganztägig an diesem Termin trotz Standard: `null` wird gespeichert.
    const r4 = moveOccurrence(b, 'e', '2026-10-09', '2026-10-09', '2026-10-06', 'n', null)
    expect(r4.ok && r4.block.moves[0].time).toBeNull()
    expect(resetOccurrence(r2.block, 'e', '2026-10-09', 'n').moves).toEqual([])
    // Nur die Uhrzeit einer Schlüsseleinheit ändern prüft keinen zweiten Schlüsseltermin.
    const key = mk({ moves: [{ sessionId: 'k', from: '2026-10-07', to: '2026-10-12', at: 'n' }] })
    expect(moveOccurrence(key, 'a', '2026-10-12', '2026-10-12', '2026-10-06', 'n', '08:00').ok).toBe(true)
  })

  test('Erinnerung: Vorlauf vor der Uhrzeit (auch über Mitternacht), ganztägig zur Tageszeit, nur offene künftige Termine', async () => {
    const { reminderFor, upcomingReminders } = await import('../src/domain/trainingReminder')
    const { setReminder } = await import('../src/domain/trainingBlock')
    expect(reminderFor({ date: '2026-10-09', time: '18:30' }, { leadMin: 60, dayAt: '08:00' })).toEqual({ day: '2026-10-09', at: '17:30' })
    expect(reminderFor({ date: '2026-10-09', time: '00:30' }, { leadMin: 120, dayAt: '08:00' })).toEqual({ day: '2026-10-08', at: '22:30' })
    expect(reminderFor({ date: '2026-10-09', time: null }, { leadMin: 60, dayAt: '07:45' })).toEqual({ day: '2026-10-09', at: '07:45' })
    const b = mk({ defaultTime: '18:00', completions: [doneOn('k', '2026-10-07')] })
    expect(upcomingReminders(b, '2026-10-06T12:00')).toEqual([])
    const r = setReminder(b, { leadMin: 30, dayAt: '08:00' }, 'n')
    if (!r.ok) throw new Error('rem')
    const up = upcomingReminders(r.block, '2026-10-07T17:40')
    expect(up[0]).toMatchObject({ sessionId: 'e', day: '2026-10-09', at: '17:30', time: '18:00' })
    expect(up.some((x) => x.sessionId === 'k' && x.date === '2026-10-07')).toBe(false)
    expect(up.every((x) => `${x.day}T${x.at}` > '2026-10-07T17:40')).toBe(true)
    expect(upcomingReminders(r.block, '2026-10-07T17:40', 14, 2)).toHaveLength(2)
    expect(setReminder(b, { leadMin: 30, dayAt: '8 Uhr' }, 'n')).toEqual({ ok: false, error: 'bad_time' })
    expect(upcomingReminders({ ...r.block, status: 'closed' }, '2026-10-06T00:00')).toEqual([])
  })

  test('Kalenderdatei: Uhrzeit als Wanduhrzeit mit TZID und VTIMEZONE, Dauer, Alarm vor der Uhrzeit; ganztägig mit Alarm zur Tageszeit', async () => {
    const { buildPlanIcs } = await import('../src/lib/export/ics')
    const ics = buildPlanIcs(
      [
        { uid: 'b-e-2026-10-09', date: '2026-10-09', title: 'Lauf', description: 'x', time: '18:30', durationMin: 45, alarm: { minutesBefore: 30, dayAt: '08:00' } },
        { uid: 'b-a-2026-10-12', date: '2026-10-12', title: 'Kraft', description: 'y', time: null, alarm: { minutesBefore: 30, dayAt: '07:45' } },
        { uid: 'b-k-2026-10-14', date: '2026-10-14', title: 'Ohne', description: 'z' },
        // Über die Umstellung: 01:30 Sommerzeit + 120 min = 02:30 Winterzeit (eine Stunde «doppelt»).
        { uid: 'b-n-2026-10-25', date: '2026-10-25', title: 'Nacht; spät', description: 'n', time: '01:30', durationMin: 120 },
      ],
      new Date('2026-10-01T00:00:00Z'),
      'Europe/Berlin',
    )
    expect(ics).toContain('X-WR-TIMEZONE:Europe/Berlin\r\n')
    expect(ics).toContain('DTSTART;TZID=Europe/Berlin:20261009T183000\r\nDTEND;TZID=Europe/Berlin:20261009T191500')
    expect(ics).toContain('DTSTART;TZID=Europe/Berlin:20261025T013000\r\nDTEND;TZID=Europe/Berlin:20261025T023000')
    expect(ics).not.toMatch(/DTSTART:\d{8}T\d{6}Z/)
    // VTIMEZONE (RFC 5545, 3.6.5): genau einer, vor den Terminen, mit beiden Umstellungen 2026.
    expect(ics.match(/BEGIN:VTIMEZONE/g)).toHaveLength(1)
    expect(ics.indexOf('BEGIN:VTIMEZONE')).toBeLessThan(ics.indexOf('BEGIN:VEVENT'))
    expect(ics).toContain('BEGIN:VTIMEZONE\r\nTZID:Europe/Berlin\r\n')
    expect(ics).toContain('BEGIN:DAYLIGHT\r\nDTSTART:20260329T020000\r\nTZOFFSETFROM:+0100\r\nTZOFFSETTO:+0200\r\nEND:DAYLIGHT')
    expect(ics).toContain('BEGIN:STANDARD\r\nDTSTART:20261025T030000\r\nTZOFFSETFROM:+0200\r\nTZOFFSETTO:+0100\r\nEND:STANDARD')
    // Ganztägig bleibt DATE.
    expect(ics).toContain('DTSTART;VALUE=DATE:20261012\r\nDTEND;VALUE=DATE:20261013')
    expect(ics).toContain('TRIGGER;RELATED=START:-PT30M')
    expect(ics).toContain('TRIGGER;RELATED=START:PT7H45M')
    expect(ics).toContain('SUMMARY:Nacht\\; spät')
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(2)
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(4)
    expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true)
  })

  test('Kalenderdatei: andere Zonen (Südhalbkugel, ohne Umstellung, halbe Stunden); ohne Uhrzeit kein VTIMEZONE; ohne Zone UTC', async () => {
    const { buildPlanIcs } = await import('../src/lib/export/ics')
    const ev = (date: string, time: string | null) => ({ uid: `u-${date}`, date, title: 'T', description: '', time, durationMin: 60 })
    const ny = buildPlanIcs([ev('2026-03-10', '07:00')], new Date('2026-01-01T00:00:00Z'), 'America/New_York')
    expect(ny).toContain('DTSTART;TZID=America/New_York:20260310T070000\r\nDTEND;TZID=America/New_York:20260310T080000')
    expect(ny).toContain('BEGIN:DAYLIGHT\r\nDTSTART:20260308T020000\r\nTZOFFSETFROM:-0500\r\nTZOFFSETTO:-0400')
    const syd = buildPlanIcs([ev('2026-04-04', '18:00')], new Date('2026-01-01T00:00:00Z'), 'Australia/Sydney')
    // Südhalbkugel: Januar ist Sommerzeit (+1100), im April wird auf +1000 (Standard) umgestellt.
    expect(syd).toContain('BEGIN:DAYLIGHT\r\nDTSTART:')
    expect(syd).toContain('TZOFFSETFROM:+1100\r\nTZOFFSETTO:+1000\r\nEND:STANDARD')
    const tokyo = buildPlanIcs([ev('2026-07-01', '06:00')], new Date('2026-01-01T00:00:00Z'), 'Asia/Tokyo')
    expect(tokyo.match(/BEGIN:(STANDARD|DAYLIGHT)/g)).toEqual(['BEGIN:STANDARD'])
    expect(tokyo).toContain('TZOFFSETFROM:+0900\r\nTZOFFSETTO:+0900')
    const india = buildPlanIcs([ev('2026-07-01', '06:00')], new Date('2026-01-01T00:00:00Z'), 'Asia/Kolkata')
    expect(india).toContain('TZOFFSETTO:+0530')
    expect(buildPlanIcs([ev('2026-07-01', null)], new Date(), 'Europe/Berlin')).not.toContain('VTIMEZONE')
    // Unbekannte Zone: Zeitpunkt in UTC aus der Ortszeit (wie vor der Umstellung).
    const none = buildPlanIcs([ev('2026-07-01', '06:00')], new Date('2026-01-01T00:00:00Z'), 'Mars/Olympus')
    expect(none).not.toContain('VTIMEZONE')
    expect(none).toMatch(/DTSTART:20260\d{3}T\d{6}Z/)
  })

  test('Schema 47: Uhrzeiten, Erinnerung und Ergebnis an der Erledigung bleiben; alter Stand wird angehoben; ungültige Uhrzeit wird abgewiesen', async () => {
    const { emptyData, parseStoredData, CURRENT_SCHEMA_VERSION } = await import('../src/lib/store/schema')
    expect(CURRENT_SCHEMA_VERSION).toBeGreaterThanOrEqual(47)
    const d = emptyData() as any
    const block = { ...mk({ defaultTime: '18:00', reminder: { leadMin: 60, dayAt: '08:00' }, moves: [{ sessionId: 'e', from: '2026-10-09', to: '2026-10-10', at: '2026-10-06T10:00:00.000Z', time: '07:00' }] }), completions: [{ ...doneOn('a', '2026-10-05'), rounds: 12, reps: 125, distanceM: 4200 }] } as any
    block.sessions[0].time = '06:30'
    d.athletes[0].trainingBlocks = [block]
    const { data, report } = parseStoredData(d)
    expect(report.rejected).toEqual([])
    const b = data!.athletes[0].trainingBlocks[0]
    expect(b).toMatchObject({ defaultTime: '18:00', reminder: { leadMin: 60, dayAt: '08:00' } })
    expect(b.moves[0].time).toBe('07:00')
    expect(b.sessions[0].time).toBe('06:30')
    expect(b.completions[0]).toMatchObject({ rounds: 12, reps: 125, distanceM: 4200 })
    const old = emptyData() as any
    old.version = 46
    old.athletes[0].trainingBlocks = [{ ...mk(), completions: [doneOn('a', '2026-10-05')] }]
    const up = parseStoredData(old)
    expect(up.report.migratedFrom).toBe(46)
    expect(up.report.rejected).toEqual([])
    expect(up.data!.version).toBe(CURRENT_SCHEMA_VERSION)
    const ub = up.data!.athletes[0].trainingBlocks[0]
    expect(ub.defaultTime).toBeUndefined()
    expect(ub.reminder).toBeUndefined()
    expect(ub.completions[0].rounds).toBeUndefined()
    const bad = emptyData() as any
    bad.athletes[0].trainingBlocks = [mk({ defaultTime: '25:00' })]
    expect(parseStoredData(bad).report.rejected.length).toBeGreaterThan(0)
  })

  test('Ergebnis an der Plan-Erledigung: Grenzen wie an der Tagebuch-Einheit, leer bleibt leer', async () => {
    const { completionResultFields } = await import('../src/domain/workoutResult')
    expect(completionResultFields({ rounds: 12.4, reps: '125', distanceM: 4200.5 })).toEqual({ rounds: 12, reps: 125, distanceM: 4200.5 })
    expect(completionResultFields({ rounds: 5000, reps: -3, distanceM: 2e7 })).toEqual({ rounds: 1000, reps: 0, distanceM: 1_000_000 })
    expect(completionResultFields({ rounds: '', reps: null, distanceM: 'x' })).toEqual({})
    expect(completionResultFields(null)).toEqual({})
  })
})

test('Externe Einheit anlegen, auf den Folgetag kopieren, auslassen und Löschung rückgängig machen', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-10-12T12:00:00Z'))
  await openDemo(page)
  await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('cal-external-new').click()
  const editor = page.getByTestId('cal-external-editor')
  await editor.getByTestId('external-training-title').fill('Vereinstraining')
  await editor.getByTestId('external-training-date').fill('2026-10-12')
  await editor.getByTestId('external-training-time').fill('23:30')
  await editor.getByTestId('external-training-duration').fill('60')
  await editor.getByRole('button', { name: 'Speichern' }).click()
  const monday = page.getByTestId('cal-day-1').getByTestId('cal-external-entry')
  await expect(monday).toContainText('23:30')
  await monday.click()
  await editor.getByRole('button', { name: 'Termin kopieren' }).click()
  await editor.getByTestId('external-training-title').fill('Zweiter Termin')
  await editor.getByTestId('external-training-date').fill('2026-10-13')
  await editor.getByTestId('external-training-time').fill('00:20')
  await expect(editor.getByTestId('external-training-conflict')).toContainText('Vereinstraining')
  await page.context().setOffline(true)
  await editor.getByRole('button', { name: 'Speichern' }).click()
  await page.context().setOffline(false)
  const tuesday = page.getByTestId('cal-day-2').getByTestId('cal-external-entry')
  await expect(tuesday).toContainText('Zweiter Termin')
  await tuesday.click()
  await editor.getByTestId('external-training-skip').check()
  await expect(editor.getByTestId('external-training-conflict')).toHaveCount(0)
  await editor.getByRole('button', { name: 'Speichern' }).click()
  await expect(tuesday).toContainText('Ausgelassen')
  await tuesday.click()
  await editor.getByRole('button', { name: 'Löschen' }).click()
  await expect(tuesday).toHaveCount(0)
  await page.getByTestId('cal-external-undo').getByRole('button', { name: 'Rückgängig' }).click()
  await expect(tuesday).toContainText('Ausgelassen')
  await page.getByTestId('cal-view-month').click()
  await expect(page.getByTestId('cal-mday-2026-10-13')).toHaveAccessibleName(/Externe Einheit/)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(monday).toContainText('Vereinstraining')
  await expect(tuesday).toContainText('Ausgelassen')
})

test.describe('Verschiebungen und Sätze an den Trainer: Fachlogik', () => {
  test('Sätze knapp und ohne Gerätekennungen; Verschiebungen mit Uhrzeit; Rotation meldet keine; Anzeige gruppiert je Übung', async () => {
    const { reportedSets, reportedMoves, setsByExercise, parseReportedSets } = await import('../src/domain/assignmentReport')
    const sets = [
      { part: 0, exerciseId: 'EX_1', name: 'Kniebeuge', set: 1, reps: 5, weightKg: 100, rir: 2, rpe: null, durationS: null, distanceM: null },
      { part: 0, exerciseId: 'EX_1', name: 'Kniebeuge', set: 2, reps: 5, weightKg: 100, rir: null, rpe: null, durationS: null, distanceM: null, kind: 'drop' as const },
      { part: 1, exerciseId: null, name: 'Plank', set: 1, reps: null, weightKg: null, rir: null, rpe: null, durationS: 45, distanceM: null },
    ]
    const r = reportedSets(sets)
    expect(r[0]).toEqual({ name: 'Kniebeuge', set: 1, reps: 5, weightKg: 100, durationS: null, distanceM: null, rpe: null, rir: 2, kind: null })
    expect(JSON.stringify(r)).not.toContain('EX_1')
    expect(r[1].kind).toBe('drop')
    expect(setsByExercise(r).map((g) => [g.name, g.sets.length])).toEqual([['Kniebeuge', 2], ['Plank', 1]])
    expect(parseReportedSets([{ name: 'X', set: 1, reps: '5' }, { foo: 1 }, null])).toEqual([{ name: 'X', set: 1, reps: null, weightKg: null, durationS: null, distanceM: null, rpe: null, rir: null, kind: null }])
    expect(parseReportedSets('kaputt')).toEqual([])
    const b = mk({ moves: [{ sessionId: 'e', from: '2026-10-09', to: '2026-10-10', at: 'n', time: '07:00' }, { sessionId: 'a', from: '2026-10-12', to: '2026-10-13', at: 'n' }] })
    expect(reportedMoves(b)).toEqual([{ key: 'e', from: '2026-10-09', to: '2026-10-10', time: '07:00' }, { key: 'a', from: '2026-10-12', to: '2026-10-13', time: null }])
    expect(reportedMoves({ ...b, rotation: true })).toEqual([])
  })
})

const SQL = readFileSync('supabase/migrations/20261027100000_plan_assignment_details.sql', 'utf8')
const PUSH_SQL = readFileSync('supabase/migrations/20261027110000_push_training.sql', 'utf8')
const body = (sql: string, fn: string) => {
  const i = sql.indexOf(`function public.${fn}(`)
  return sql.slice(i, sql.indexOf('$$;', i))
}

test.describe('Server-Migrationen (statische Prüfung)', () => {
  test('Zuweisung: neue Tabelle mit RLS, nur Lesen für den Athleten, keine Schreibrichtlinie; Freigabe für Bestehende aus, für Neue an', () => {
    expect(SQL).toMatch(/alter table public\.plan_assignment_moves enable row level security/)
    expect(SQL).toMatch(/create policy plan_moves_select_athlete on public\.plan_assignment_moves\s+for select to authenticated/)
    expect(SQL).not.toMatch(/create policy[^;]*for (insert|update|delete|all)\b/i)
    expect(SQL).toMatch(/revoke insert, update, delete, truncate on table public\.plan_assignment_moves from authenticated/)
    expect(SQL).toMatch(/add column if not exists share_details boolean not null default false/)
    expect(SQL).toMatch(/alter column share_details set default true/)
  })
  test('jede Funktion: security definer, fester search_path, nur für Angemeldete; der Trainer liest nur bei aktiver Verknüpfung und Freigabe', () => {
    const fns = [...SQL.matchAll(/create or replace function public\.(\w+)\(/g)].map((m) => m[1])
    expect(fns).toEqual(expect.arrayContaining(['set_plan_assignment_details', 'set_plan_assignment_share', 'withdraw_plan_assignment', 'report_plan_completion', 'report_plan_moves', 'coach_plan_progress', 'coach_plan_moves', 'plan_assignments_purge']))
    for (const f of fns) {
      const head = SQL.slice(SQL.indexOf(`function public.${f}(`)).slice(0, 700)
      expect(head, f).toMatch(/security definer/)
      expect(head, f).toMatch(/set search_path/)
      expect(SQL, f).toMatch(new RegExp(`revoke all on function public\\.${f}\\(`))
    }
    expect(SQL).not.toMatch(/grant execute[^;]*to (anon|public)/i)
    const moves = body(SQL, 'coach_plan_moves')
    for (const m of [/p\.coach_id = \(select auth\.uid\(\)\)/, /p\.share_done/, /p\.share_details/, /l\.status = 'active'/]) expect(moves).toMatch(m)
    const progress = body(SQL, 'coach_plan_progress')
    expect(progress).toMatch(/case when p\.share_details then r\.sets end/)
    expect(progress).toMatch(/case when p\.share_details then r\.planned_day end/)
    expect(progress).toMatch(/l\.status = 'active'/)
  })
  test('nur der Athlet schreibt, nur mit Freigabe; Ausschalten löscht; «erledigt» aus und Zurückziehen nehmen die Verschiebungen mit', () => {
    const report = body(SQL, 'report_plan_moves')
    expect(report).toMatch(/a\.user_id = \(select auth\.uid\(\)\)/)
    expect(report).toMatch(/p\.share_done and p\.share_details/)
    expect(report).toMatch(/jsonb_array_length\(p_moves\) > 400/)
    const completion = body(SQL, 'report_plan_completion')
    expect(completion).toMatch(/case when v_p\.share_details then p_planned end/)
    expect(completion).toMatch(/if v_p\.share_details and p_sets is not null/)
    const details = body(SQL, 'set_plan_assignment_details')
    expect(details).toMatch(/delete from public\.plan_assignment_moves where assignment_id = p_id/)
    expect(details).toMatch(/set planned_day = null, sets = null/)
    expect(body(SQL, 'set_plan_assignment_share')).toMatch(/delete from public\.plan_assignment_moves/)
    expect(body(SQL, 'withdraw_plan_assignment')).toMatch(/delete from public\.plan_assignment_moves/)
    expect(SQL).toMatch(/drop function if exists public\.report_plan_completion\(uuid, text, date, integer, integer, integer, integer\)/)
    expect(SQL).toMatch(/p_planned date default null, p_sets jsonb default null/)
  })
  test('Push-Erinnerung: eigene Zeilen mit RLS und WITH CHECK, anon ausgeschlossen, höchstens 20, Zeitplan ohne Geheimnis in der Datei', () => {
    expect(PUSH_SQL).toMatch(/alter table public\.push_training enable row level security/)
    expect(PUSH_SQL).toMatch(/using \(user_id = \(select auth\.uid\(\)\)\)\s+with check \(user_id = \(select auth\.uid\(\)\)/)
    expect(PUSH_SQL).toMatch(/revoke all on table public\.push_training from anon/)
    expect(PUSH_SQL).toMatch(/on delete cascade/)
    expect(PUSH_SQL).toMatch(/>= 20 then/)
    expect(PUSH_SQL).toMatch(/vault\.decrypted_secrets where name='push_cron_secret'/)
    expect(PUSH_SQL).not.toMatch(/x-cron-secret','[A-Za-z0-9]{12,}/)
  })
  test('Prüfung der Zugriffsregeln bleibt ohne blockierende Befunde', async () => {
    // @ts-expect-error — reines JS-Modul ohne Typen.
    const { auditPolicies } = await import('../scripts/auditPolicies.mjs')
    const blocking = (auditPolicies() as { severity: string; where: string }[]).filter((f) => f.severity === 'CRITICAL' || f.severity === 'HIGH')
    expect(blocking).toEqual([])
  })
})

test.describe('Push-Text der Trainingserinnerung', () => {
  test('arm in jeder Sprache: kein Name, keine Uhrzeit, keine Zahl; nur erreichte und höchstens zwei Stunden alte Zeitpunkte', async () => {
    const { trainingPayload, dueTraining } = await import('../supabase/functions/_shared/push')
    for (const l of ['de', 'en', 'fr', 'es', 'nl', 'sv', 'da', 'nb', 'xx']) {
      const p = trainingPayload(l)
      expect(p.title.length, l).toBeGreaterThan(3)
      expect(p.body, l).not.toMatch(/\d/)
      expect(p.url).toBe('/plan/heute')
    }
    const now = new Date('2026-10-09T16:00:00Z')
    const rows = [
      { user_id: 'u1', due_at: '2026-10-09T15:55:00Z' },
      { user_id: 'u1', due_at: '2026-10-09T15:58:00Z' },
      { user_id: 'u2', due_at: '2026-10-09T12:00:00Z' },
      { user_id: 'u3', due_at: '2026-10-09T16:30:00Z' },
    ]
    expect(dueTraining(rows, now)).toEqual(['u1'])
  })
})

/* ---------- Bildschirme ---------- */

const todayUtc = () => new Date().toISOString().slice(0, 10)
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
const mondayOf = (d: string) => addDays(d, -((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7))

/** Block mit einer offenen Einheit jeden Tag dieser Woche (eine je Wochentag), damit «heute» immer etwas hat. */
function weekBlock(over: Record<string, unknown> = {}) {
  const now = new Date().toISOString()
  return { id: 'bt', name: 'Zeitplan', family: 'hybrid', disciplineId: null, phase: 'BUILD', startDay: mondayOf(todayUtc()), weeks: 2, retestMetrics: [], templateId: null, assignmentId: null, eventDay: null, sessions: [1, 2, 3, 4, 5, 6, 7].map((d) => mkSession(`s${d}`, d, { plannedDurationMin: 40 })), completions: [], libraryPlanId: null, libraryVersion: null, planVersion: 1, adjustments: [], moves: [], status: 'active', createdAt: now, updatedAt: now, ...over }
}
async function seed(page: Page, block: Record<string, unknown>) {
  await page.evaluate((b) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    d.athletes[0].trainingBlocks = [b]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, block)
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0].trainingBlocks[0])

test.describe('Kalender in Ortszeit', () => {
  test.use({ timezoneId: 'Pacific/Auckland' })

  test('zeigt nach lokaler Mitternacht den richtigen Tag und die Zeitzone', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-10-11T12:15:00Z'))
    await openDemo(page)
    await page.goto('/plan/kalender')
    await expect(page.getByTestId('cal-time-zone')).toContainText('Pacific/Auckland')
    await expect(page.locator('[aria-current="date"]')).toHaveAttribute('data-date', '2026-10-12')
  })

  test('zeigt bei einer geplanten Uhrzeit die Überschneidung vor dem Speichern', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-10-11T12:15:00Z'))
    await openDemo(page)
    await seed(page, weekBlock({ startDay: '2026-10-12', sessions: [
      mkSession('late', 1, { time: '23:30', plannedDurationMin: 60 }),
      mkSession('next', 2, { time: '01:00', plannedDurationMin: 20 }),
    ] }))
    await page.goto('/plan/kalender')
    await expect(page.getByTestId('cal-session-next').first()).toBeVisible()
    await page.getByTestId('cal-session-next').first().click()
    await page.getByTestId('cal-time-input').fill('00:20')
    await expect(page.getByTestId('cal-warnings')).toContainText('überschneidet sich')
    expect((await stored(page)).moves).toEqual([])
    await page.getByTestId('cal-time-input').fill('00:30')
    await expect(page.getByTestId('cal-warnings')).toHaveCount(0)
  })
})

test.describe('Uhrzeit: Bildschirme', () => {
  test('Block: Standard-Uhrzeit, Uhrzeit einer Einheit, Erinnerung mit Vorlauf und ehrlichem Hinweis; Heute und Kalender zeigen die Uhrzeit', async ({ page }) => {
    await openDemo(page)
    await seed(page, weekBlock())
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('time-reminder')).toBeVisible()
    await page.getByTestId('block-default-time').fill('18:30')
    await expect.poll(async () => (await stored(page)).defaultTime).toBe('18:30')
    const wd = ((new Date(`${todayUtc()}T00:00:00Z`).getUTCDay() + 6) % 7) + 1
    await expect(page.getByTestId(`block-time-s${wd}`)).toContainText('18:30')
    await page.getByTestId(`block-session-time-s${wd}`).fill('07:15')
    await expect.poll(async () => (await stored(page)).sessions.find((s: { id: string }) => s.id === `s${wd}`).time).toBe('07:15')
    await page.getByTestId('reminder-toggle').check()
    await expect.poll(async () => (await stored(page)).reminder).toEqual({ leadMin: 60, dayAt: '08:00' })
    await page.getByTestId('reminder-lead-30').click()
    await expect.poll(async () => (await stored(page)).reminder.leadMin).toBe(30)
    // Ohne Push: offen gesagt, dass nur bei offener App erinnert wird (oder warum gar nicht).
    await expect(page.getByTestId('reminder-way')).toContainText(/nur, solange KYDON geöffnet ist|gesperrt|nicht benachrichtigen/)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('today-time')).toContainText('07:15 Uhr')
    await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId(`cal-time-s${wd}`)).toHaveText('07:15')
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(over).toBeLessThanOrEqual(0)
  })

  test('Kalender: nur die Uhrzeit eines Termins ändern, verschieben mit Uhrzeit, zurücksetzen; Export mit Uhrzeit und Alarm', async ({ page }) => {
    await openDemo(page)
    const today = todayUtc()
    const wd = ((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7) + 1
    await seed(page, weekBlock({ reminder: { leadMin: 15, dayAt: '08:00' } }))
    await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
    await page.getByTestId(`cal-session-s${wd}`).click()
    await page.getByTestId('cal-time-input').fill('06:45')
    await page.getByTestId('cal-confirm').click()
    await expect(page.getByTestId(`cal-time-s${wd}`)).toHaveText('06:45')
    let b = await stored(page)
    expect(b.moves).toEqual([expect.objectContaining({ sessionId: `s${wd}`, from: today, to: today, time: '06:45' })])
    // Reset: zurück auf den Plan, ganztägig.
    await page.getByTestId(`cal-session-s${wd}`).click()
    await page.getByTestId('cal-unmove').click()
    await expect(page.getByTestId(`cal-time-s${wd}`)).toHaveCount(0)
    b = await stored(page)
    expect(b.moves).toEqual([])
    // Export: der Termin mit Uhrzeit steht als Zeitpunkt da, mit Alarm.
    await page.getByTestId(`cal-session-s${wd}`).click()
    await page.getByTestId('cal-time-input').fill('20:00')
    await page.getByTestId('cal-confirm').click()
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('cal-ics').click()])
    const text = readFileSync((await download.path()) as string, 'utf8')
    const zone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)
    expect(text).toContain(`DTSTART;TZID=${zone}:${today.replace(/-/g, '')}T200000`)
    expect(text).toContain(`BEGIN:VTIMEZONE\r\nTZID:${zone}\r\n`)
    expect(text).toContain('TRIGGER;RELATED=START:-PT15M')
    expect(text).toContain('TRIGGER;RELATED=START:PT8H0M')
  })
})

/* ---------- Zuweisung: Verschiebungen und Sätze ---------- */

const AID = '11111111-2222-4333-8444-555555555555'
const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test' }
const PAYLOAD = { format: 'kydon-plan', version: 1, name: 'Vom Trainer', weeks: 4, phase: 'BUILD', sessions: [{ day: 2, intent: 'MAX_STRENGTH', title: 'Beine', note: '', minutes: 60, ruleId: null, exercises: [] }] }
const row = (over = {}) => ({ id: AID, athlete_id: 'ath-1', name: 'Vom Trainer', status: 'accepted', share_done: true, share_results: true, share_hr: false, share_details: true, created_at: '2026-10-05T08:00:00Z', payload: PAYLOAD, ...over })

async function signedIn(page: Page, h: { offers?: unknown[]; coachRows?: unknown[]; links?: unknown[]; progress?: unknown[]; moves?: unknown[] }) {
  const calls: { url: string; body: string | null }[] = []
  await page.addInitScript((u) => {
    localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'stub', user: u }))
  }, USER)
  await page.route('**/*.supabase.co/**', async (route) => {
    const url = route.request().url()
    const json = (b: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) })
    calls.push({ url, body: route.request().postData() })
    if (url.includes('/auth/v1/user')) return json(USER)
    if (/\/rpc\/(respond_plan_assignment|set_plan_assignment_share|set_plan_assignment_details|report_plan_completion|report_plan_moves|withdraw_plan_assignment)/.test(url)) return json(true)
    if (url.includes('/rpc/coach_plan_progress')) return json(h.progress ?? [])
    if (url.includes('/rpc/coach_plan_moves')) return json(h.moves ?? [])
    if (url.includes('/rest/v1/coach_athlete_links')) return json(h.links ?? [])
    if (url.includes('/rest/v1/plan_assignments')) return json(url.includes('status=in.') ? h.offers ?? [] : h.coachRows ?? [])
    return json([])
  })
  return calls
}

test.describe('Zuweisung: Verschiebungen und Sätze — Bildschirme', () => {
  test('Athlet: Schalter am Plan mit Hinweis; Ausschalten ruft den Server; Verschieben im Kalender meldet die Verschiebung', async ({ page }) => {
    const calls = await signedIn(page, { offers: [row()] })
    await openDemo(page)
    await seed(page, weekBlock({ assignmentId: AID }))
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('share-details')).toBeChecked()
    await expect(page.getByTestId('share-details-note')).toContainText('löscht')
    // Verschieben im Kalender → Meldung an den Server.
    await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
    const today = todayUtc()
    const wd = ((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7) + 1
    await expect(page.getByTestId(`cal-session-s${wd}`)).toBeVisible()
    const sentBefore = calls.filter((c) => c.url.includes('/rpc/report_plan_moves')).length
    await page.getByTestId(`cal-session-s${wd}`).click()
    await page.getByTestId('cal-time-input').fill('17:00')
    await page.getByTestId('cal-confirm').click()
    const sentMoves = () => calls.filter((c) => c.url.includes('/rpc/report_plan_moves')).map((c) => JSON.parse(c.body!))
    await expect.poll(() => sentMoves().length).toBeGreaterThan(sentBefore)
    await expect.poll(() => sentMoves().some((m) => m.p_moves.length > 0)).toBe(true)
    expect(sentMoves().find((m) => m.p_moves.length > 0)).toEqual({ p_id: AID, p_moves: [{ key: `s${wd}`, from: today, to: today, time: '17:00' }] })
    // Ausschalten.
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('share-details').click()
    await expect(page.getByTestId('share-details')).not.toBeChecked()
    const rpc = calls.filter((c) => c.url.includes('/rpc/set_plan_assignment_details')).pop()!
    expect(JSON.parse(rpc.body!)).toEqual({ p_id: AID, p_on: false })
  })

  test('Athlet: ohne Freigabe gehen keine Sätze und keine Verschiebungen raus', async ({ page }) => {
    const calls = await signedIn(page, { offers: [row({ share_details: false })] })
    await openDemo(page)
    await seed(page, weekBlock({ assignmentId: AID, moves: [{ sessionId: 's1', from: mondayOf(todayUtc()), to: addDays(mondayOf(todayUtc()), 1), at: new Date().toISOString() }], completions: [doneOn('s1', mondayOf(todayUtc()), null, [{ part: 0, exerciseId: null, name: 'Kniebeuge', set: 1, reps: 5, weightKg: 80, rir: null, rpe: null, durationS: null, distanceM: null }])] }))
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('share-details')).not.toBeChecked()
    await expect.poll(() => calls.filter((c) => c.url.includes('/rpc/report_plan_completion')).length).toBeGreaterThan(0)
    const body = JSON.parse(calls.find((c) => c.url.includes('/rpc/report_plan_completion'))!.body!)
    expect(body).not.toHaveProperty('p_sets')
    expect(body).not.toHaveProperty('p_planned')
    expect(calls.some((c) => c.url.includes('/rpc/report_plan_moves'))).toBe(false)
  })

  test('Athlet: mit Freigabe meldet der Block Sätze und geplanten Tag', async ({ page }) => {
    const calls = await signedIn(page, { offers: [row()] })
    await openDemo(page)
    const mon = mondayOf(todayUtc())
    await seed(page, weekBlock({ assignmentId: AID, completions: [doneOn('s1', addDays(mon, 1), mon, [{ part: 0, exerciseId: 'EX_X', name: 'Kniebeuge', set: 1, reps: 5, weightKg: 80, rir: null, rpe: null, durationS: null, distanceM: null }])] }))
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => calls.filter((c) => c.url.includes('/rpc/report_plan_completion')).length).toBeGreaterThan(0)
    const body = JSON.parse(calls.find((c) => c.url.includes('/rpc/report_plan_completion'))!.body!)
    expect(body).toMatchObject({ p_id: AID, p_key: 's1', p_planned: mon, p_sets: [{ name: 'Kniebeuge', set: 1, reps: 5, weightKg: 80 }] })
    expect(JSON.stringify(body.p_sets)).not.toContain('EX_X')
  })

  test('Angebot: «Verschiebungen und Sätze» mit «erledigt» vorausgewählt; abgewählt wird es nach dem Annehmen ausgeschaltet', async ({ page }) => {
    const calls = await signedIn(page, { offers: [row({ status: 'offered', share_done: false, share_results: false })] })
    await openDemo(page)
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      d.athletes[0].trainingBlocks = []
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    })
    await page.goto('/plan', { waitUntil: 'domcontentloaded' })
    await page.getByTestId(`offer-open-${AID}`).click()
    await expect(page.getByTestId('offer-share-details')).toBeDisabled()
    await page.getByTestId('offer-share-done').check()
    await expect(page.getByTestId('offer-share-details')).toBeChecked()
    await expect(page.getByTestId('offer-details-note')).toBeVisible()
    await page.getByTestId('offer-share-details').uncheck()
    await page.getByTestId(`offer-accept-${AID}`).click()
    await expect(page.getByTestId(`offer-${AID}`)).toHaveCount(0)
    await expect.poll(() => calls.filter((c) => c.url.includes('/rpc/set_plan_assignment_details')).length).toBe(1)
    expect(JSON.parse(calls.find((c) => c.url.includes('/rpc/set_plan_assignment_details'))!.body!)).toEqual({ p_id: AID, p_on: false })
  })

  test('Trainer: Fortschritt mit geplantem Tag und Sätzen, verschobene Termine mit Uhrzeit; ohne Freigabe keine Abfrage', async ({ page }) => {
    const other = '33333333-2222-4333-8444-555555555555'
    const calls = await signedIn(page, {
      links: [{ athlete_id: 'ath-1', athletes: { first_name: 'Liam', last_name: 'K', user_id: 'u1' } }],
      coachRows: [row({ payload: undefined }), row({ id: other, share_details: false, payload: undefined })],
      progress: [{ session_key: '11111111-0', day: '2026-10-07', duration_min: 55, rpe: 7, avg_hr: null, max_hr: null, planned_day: '2026-10-06', sets: [{ name: 'Kniebeuge', set: 1, reps: 5, weightKg: 100 }, { name: 'Kniebeuge', set: 2, reps: 5, weightKg: 100 }, { name: 'Plank', set: 1, durationS: 45 }] }],
      moves: [{ session_key: '11111111-1', from_day: '2026-10-09', to_day: '2026-10-10', time: '18:30' }],
    })
    await openDemo(page)
    await page.goto('/plan/zuweisen', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId(`assignment-shares-${AID}`)).toContainText('Verschiebungen und Sätze ja')
    await expect(page.getByTestId(`assignment-shares-${other}`)).toContainText('Verschiebungen und Sätze nein')
    await page.getByTestId(`assignment-progress-${AID}`).click()
    await expect(page.getByTestId('progress-planned-11111111-0')).toContainText('geplant 06.10.')
    await expect(page.getByTestId('progress-sets-11111111-0')).toContainText('Kniebeuge: 5 × 100 kg · 5 × 100 kg')
    await expect(page.getByTestId('progress-sets-11111111-0')).toContainText('Plank: 45 s')
    await expect(page.getByTestId(`moves-${AID}`)).toContainText('Einheit 2: 09.10. → 10.10. · 18:30 Uhr')
    const before = calls.filter((c) => c.url.includes('/rpc/coach_plan_moves')).length
    await page.getByTestId(`assignment-progress-${other}`).click()
    await expect(page.getByTestId(`progress-${other}`)).toBeVisible()
    expect(calls.filter((c) => c.url.includes('/rpc/coach_plan_moves')).length).toBe(before)
    await expect(page.getByTestId(`moves-${other}`)).toHaveCount(0)
  })
})
