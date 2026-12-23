import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'
import { bestE1rmInWorkout, exerciseSummary } from '../src/domain/training'
import { workoutFromSets } from '../src/domain/setLog'
import { parseWorkoutExport } from '../src/domain/workoutImport'
import { summarizeSession } from '../src/domain/workoutSummary'
import { parseActivityExport, replacedActivities } from '../src/domain/activityImport'
import { CURRENT_SCHEMA_VERSION, parseStoredData } from '../src/lib/store/schema'
import { emptyData } from '../src/lib/store/localStore'

/** Unabhängige Abnahme: Reserve (RIR), «mehr als 5 in Reserve», Bestand ab 51, zweiter Lauf am selben Tag. */
type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any

const KOPF = '"Date","Workout Name","Duration","Exercise Name","Set Order","Weight","Reps","Distance","Seconds","Notes","Workout Notes","RPE"'
const zeile = (n: number, rpe: string, tag = '2026-12-01') => `"${tag} 10:00:00","Beine","1h","Squat (Barbell)","${n}","100","5","0","0","","","${rpe}"`
const saetze = (rpe: string[]) => parseWorkoutExport([KOPF, ...rpe.map((r, i) => zeile(i + 1, r))].join('\n'))!.workouts[0].exercises[0].sets

test('Import: jede RPE-Stufe wird die richtige Reserve, leer und Unsinn bleiben «nicht angegeben»', () => {
  const got = saetze(['10', '9', '8', '7', '6', '5', '4.5', '4', '1', '', '0', '11']).map((s: Any) => (s.rirOver5 ? '>5' : s.rir))
  expect(got).toEqual([0, 1, 2, 3, 4, 5, '>5', '>5', '>5', null, null, null])
})

test('«Mehr als 5» ergibt nirgends einen e1RM: Bestwert, Übungsliste, Vergleich nach der Einheit', () => {
  const einheit = (id: string, day: string, sets: Any[]): Any => ({ id, day, title: '', createdAt: `${day}T10:00:00Z`, exercises: [{ id: 'e', exerciseKey: 'back_squat', customName: '', sets }] })
  const leicht = einheit('a', '2026-12-01', [{ id: '1', weightKg: 140, reps: 5, rir: null, rirOver5: true }])
  const echt = einheit('b', '2026-12-02', [{ id: '2', weightKg: 100, reps: 5, rir: 1 }])
  expect(bestE1rmInWorkout(leicht, 'back_squat')).toBeNull()
  expect(exerciseSummary([leicht])).toEqual([])
  // Der schwere, leichte Satz darf den Bestwert nicht heben: 100 × (1 + 6/30) = 120.
  expect(exerciseSummary([leicht, echt])[0].best).toBeCloseTo(120, 6)
  const heute: Any[] = [{ part: 0, exerciseId: 'x', name: 'Kniebeuge', set: 1, weightKg: 100, reps: 5, rir: 1, rpe: null }]
  const s = summarizeSession(heute, [leicht], () => 'back_squat')
  expect(s.exercises[0].previous).toBeNull()
})

test('Geführte Einheit: Reserve 6 bis 10 wird «mehr als 5», 5 bleibt 5, leer bleibt leer', () => {
  let n = 0
  const w: Any = workoutFromSets([null, 0, 5, 6, 10].map((rir, i) => ({ part: 0, exerciseId: 'x', name: 'Kniebeuge', set: i + 1, weightKg: 100, reps: 5, rir, rpe: null })) as Any, { id: 'w', day: '2026-12-01', title: '', now: '2026-12-01T10:00:00Z', diarySessionId: null, newId: () => `n${n++}`, legacyOf: () => 'back_squat' } as Any)
  expect(w.exercises.flatMap((e: Any) => e.sets).map((s: Any) => [s.rir, s.rirOver5 ?? false])).toEqual([[null, false], [0, false], [5, false], [null, true], [null, true]])
})

test('Bestand ab 51: nichts geht verloren, die Marke übersteht Speichern und erneutes Lesen', () => {
  const alt: Any = { ...emptyData(), version: 51 }
  const satz = (id: string, extra: Any) => ({ id, weightKg: 100, reps: 5, rir: null, ...extra })
  alt.athletes[0].workouts = [{ id: 'w', day: '2026-12-01', title: 'A', exercises: [{ id: 'e', exerciseKey: 'back_squat', customName: '', sets: [satz('a', { rir: 0 }), satz('b', { rir: 5 }), satz('c', {}), satz('d', { rirOver5: true }), satz('e', { rirOver5: 'ja' })] }], durationMin: 40, rpe: 6, diarySessionId: null, note: 'n', createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z' }]
  const neu: Any = parseStoredData(alt)
  expect(neu.data.version).toBe(CURRENT_SCHEMA_VERSION)
  const lies = (d: Any) => d.athletes[0].workouts[0].exercises[0].sets.map((s: Any) => [s.id, s.rir, s.rirOver5 ?? null])
  const soll = [['a', 0, null], ['b', 5, null], ['c', null, null], ['d', null, true], ['e', null, null]]
  expect(lies(neu.data)).toEqual(soll)
  expect(lies((parseStoredData(JSON.parse(JSON.stringify(neu.data))) as Any).data)).toEqual(soll)
  expect(neu.data.athletes[0].workouts[0]).toMatchObject({ durationMin: 40, rpe: 6, note: 'n' })
})

const LAUF = 'Activity Date,Activity Name,Activity Type,Elapsed Time,Distance'
const lauf = (zeit: string, name: string, sek: number, km: string) => `"${zeit}",${name},Run,${sek},${km}`
const lies = (...z: string[]) => parseActivityExport([LAUF, ...z].join('\n'), 'Europe/Berlin')!.activities

test('Zweiter Lauf am selben Tag ersetzt den ersten nie', () => {
  const frueh = lauf('Dec 1, 2026, 6:00:00 AM', 'Lauf', 1800, '5.20')
  const alt = lies(frueh)
  expect(alt).toHaveLength(1)
  // gleicher Name, gleiche Dauer, andere Uhrzeit
  expect(replacedActivities(alt, lies(lauf('Dec 1, 2026, 5:00:00 PM', 'Lauf', 1800, '5.20')))).toEqual([])
  // Datei mit beiden Läufen
  const beide = lies(frueh, lauf('Dec 1, 2026, 5:00:00 PM', 'Lauf', 1800, '8.10'))
  expect(beide).toHaveLength(2)
  expect(replacedActivities(alt, beide)).toEqual([])
  expect(new Set(beide.map((a) => a.id)).size).toBe(2)
})

test('Nur Datum ohne Uhrzeit: zwei Läufe am selben Tag bleiben zwei', () => {
  const eins = lies(lauf('2026-12-01', 'Lauf', 1800, '5.20'))
  const zwei = lies(lauf('2026-12-01', 'Lauf', 1800, '8.10'))
  expect(replacedActivities(eins, zwei)).toEqual([])
  expect(lies(lauf('2026-12-01', 'Lauf', 1800, '5.20'), lauf('2026-12-01', 'Lauf', 1800, '8.10'))).toHaveLength(2)
})

async function einlesen(page: Page, csv: string) {
  await page.goto('/training', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('workout-import-file').setInputFiles({ name: 's.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) })
  await expect(page.getByTestId('workout-import-preview')).toBeVisible()
  await page.getByTestId('workout-import-apply').click()
}
const gespeichert = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].workouts)

test('Oberfläche: Import, zweiter Import, Neuladen, Bearbeiten: die Marke bleibt und zeigt keinen e1RM', async ({ page }) => {
  await openGuest(page)
  const csv = [KOPF, zeile(1, '3'), zeile(2, '8'), zeile(3, '')].join('\n')
  await einlesen(page, csv)
  await expect.poll(async () => (await gespeichert(page)).length).toBe(1)
  await einlesen(page, csv)
  await page.waitForTimeout(400)
  const w = await gespeichert(page)
  expect(w).toHaveLength(1)
  expect(w[0].exercises[0].sets.map((s: Any) => [s.rir, s.rirOver5 ?? false])).toEqual([[null, true], [2, false], [null, false]])
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('main').getByRole('button', { name: /Bearbeiten/ }).first().click()
  const zeilen = page.getByTestId('set-e1rm')
  await expect(zeilen).toHaveCount(3)
  await expect(zeilen.nth(0)).toHaveText('Mehr als 5 in Reserve: keine e1RM-Schätzung')
  await expect(zeilen.nth(1)).toContainText('123,3')
  await expect(zeilen.nth(1)).not.toContainText('Reserve nicht angegeben')
  await expect(zeilen.nth(2)).toContainText('Reserve nicht angegeben')
})
