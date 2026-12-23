import { expect, test } from '@playwright/test'
import { acuteChronic, documentedRestDays, hasCore, isEmptyEntry, knownDayLoad, loadDiary, restDays, trainingDayState } from '../src/domain/diary'
import { dailyFuelNeed } from '../src/domain/fueling'
import { decide, sharedOf } from '../src/domain/syncMerge'
import { reconcileSeries } from '../src/domain/syncSeries'
import { CURRENT_SCHEMA_VERSION, emptyAthlete, emptyData, parseStoredData } from '../src/lib/store/schema'
import type { StoredDiaryEntry } from '../src/lib/store/localStore'

/** Ruhetag mit einem Fingertipp (Betreiberentscheidung 23.12., Nr. 5). */

const at = '2026-12-01T08:00:00.000Z'
const tag = (i: number) => new Date(Date.UTC(2026, 11, 23 - i)).toISOString().slice(0, 10)
const eintrag = (day: string, patch: Partial<StoredDiaryEntry> = {}): StoredDiaryEntry => ({
  id: `d-${day}`, day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: at, updatedAt: at, ...patch,
})
const einheit = { id: 's1', kind: 'strength' as const, durationMin: 60, rpe: 5, note: '' }
const HEUTE = tag(0)

test('ein erklärter Ruhetag ist eine belegte Null, auch ohne frühere Einheit', () => {
  const d = [eintrag(tag(1), { restDay: true })]
  expect([...documentedRestDays(d)]).toEqual([tag(1)])
  expect(knownDayLoad(loadDiary(d)[0])).toBe(0)
  expect(isEmptyEntry(d[0])).toBe(false)
  expect(hasCore(d[0])).toBe(true)
})

test('zurückgenommen ist wie nie erklärt', () => {
  expect(isEmptyEntry(eintrag(tag(1), { restDay: false }))).toBe(true)
  expect([...documentedRestDays([eintrag(tag(1), { restDay: false })])]).toEqual([])
})

test('vier Wochen aus Training und erklärten Ruhetagen ergeben ein Verhältnis, ein fehlender Tag nicht', () => {
  // Einheit nur an jedem zweiten Tag, dazwischen erklärte Ruhetage; der älteste Tag ist ein Ruhetag.
  const d = Array.from({ length: 28 }, (_, i) => eintrag(tag(i + 1), i % 2 === 0 ? { sessions: [einheit] } : { restDay: true }))
  expect(acuteChronic(d, HEUTE)).not.toBeNull()
  expect(acuteChronic(d.filter((e) => e.day !== tag(10)), HEUTE)).toBeNull()
})

test('heute als Ruhetag erklärt: der Tag ist abgeschlossen', () => {
  const d = [eintrag(tag(1), { sessions: [einheit] }), eintrag(HEUTE, { restDay: true })]
  expect(restDays(d, HEUTE)).toContain(HEUTE)
  // Und für die Verpflegung zählt er als Tag ohne Training.
  expect(dailyFuelNeed(d, HEUTE, 70)!.minutesPerDay).toBe(30)
})

test('Training am selben Tag hebt den Ruhetag auf; Aktivität ohne Einheit bleibt unbekannt', () => {
  const beides = eintrag(tag(1), { restDay: true, sessions: [einheit] })
  expect(trainingDayState([beides], tag(1))).toBe('restOverridden')
  expect(knownDayLoad(loadDiary([beides])[0])).toBe(300)
  const nur = eintrag(tag(1), { restDay: true })
  expect(trainingDayState([nur], tag(1), new Set([tag(1)]))).toBe('restOverridden')
  expect([...documentedRestDays([nur], new Set([tag(1)]))]).toEqual([])
})

test('die Zustände eines Tages sind unterscheidbar', () => {
  const d = [eintrag(tag(3), { sessions: [einheit] }), eintrag(tag(2), { sleepHours: 7 }), eintrag(tag(1), { restDay: true }), eintrag(HEUTE, { sleepHours: 7 })]
  expect([3, 2, 1, 0, 9].map((i) => trainingDayState(d, tag(i)))).toEqual(['trained', 'undocumented', 'rest', 'undocumented', 'undocumented'])
})

/*
 * Das Tagebuch hat nie nach «kein Training» gefragt: ein alter Eintrag ohne
 * Einheit ist deshalb eine fehlende Angabe, keine Null und kein Ruhetag.
 */
test('ein alter Eintrag ohne Einheit ist weder Ruhetag noch Null', () => {
  const alt = [eintrag(tag(2), { sessions: [einheit] }), eintrag(tag(1), { sleepHours: 7 })]
  expect([...documentedRestDays(alt)]).toEqual([])
  expect(loadDiary(alt).map((e) => e.day)).toEqual([tag(2)])
  expect(restDays(alt, HEUTE)).toEqual([])
  const wochen = Array.from({ length: 28 }, (_, i) => eintrag(tag(i + 1), i % 2 === 0 ? { sessions: [einheit] } : { sleepHours: 7 }))
  expect(acuteChronic(wochen, HEUTE)).toBeNull()
  expect(dailyFuelNeed([eintrag(tag(1), { sleepHours: 7 })], HEUTE, 70)).toBeNull()
})

test('Verpflegung: Ruhetag neben einer Aktivität ohne Einheit ist keine Null', () => {
  const d = [eintrag(tag(1), { restDay: true })]
  expect(dailyFuelNeed(d, HEUTE, 70)!.minutesPerDay).toBe(0)
  expect(dailyFuelNeed(d, HEUTE, 70, false, new Set([tag(1)]))).toBeNull()
})

test('Ruhetag und Training in jeder Reihenfolge: das Training hebt ihn auf', () => {
  const erst = eintrag(tag(1), { restDay: true })
  // Spätere Einheit (auch die fertige Planeinheit ist eine), Einheit vor dem Ruhetag, importierter Lauf davor oder danach.
  expect(trainingDayState([{ ...erst, sessions: [einheit] }], tag(1))).toBe('restOverridden')
  expect(trainingDayState([{ ...eintrag(tag(1), { sessions: [einheit] }), restDay: true }], tag(1))).toBe('restOverridden')
  expect(trainingDayState([erst], tag(1), new Set([tag(1)]))).toBe('restOverridden')
})

test('eine ältere Fassung ohne das Feld nimmt den Ruhetag beim Zusammenführen nicht mit', () => {
  const base = eintrag(tag(1), { restDay: true, sleepHours: 7 })
  const alt = eintrag(tag(1), { sleepHours: 8 })
  const v = zusammen(base, alt, base)
  expect((v.local as unknown as StoredDiaryEntry).restDay).toBe(true)
})

test('Bestand 52 wird auf 55 gehoben, ohne einen Ruhetag zu erfinden', () => {
  const data = emptyData()
  const alt = { ...data, version: 52, athletes: [{ ...data.athletes[0], diary: [eintrag(tag(1), { sleepHours: 7 })] }] }
  const { data: neu } = parseStoredData(JSON.parse(JSON.stringify(alt)))
  expect(CURRENT_SCHEMA_VERSION).toBe(55)
  expect(neu!.version).toBe(55)
  expect(neu!.athletes[0].diary[0].restDay ?? null).toBeNull()
})

// --- Abgleich -----------------------------------------------------------------

const zusammen = (mine: StoredDiaryEntry, theirs: StoredDiaryEntry, base?: StoredDiaryEntry) =>
  decide('diary', mine as never, theirs as never, base ? sharedOf('diary', base as never) : undefined)

test('Konflikt: Ruhetag hier, Training dort — beides bleibt, sichtbar als aufgehoben', () => {
  const base = eintrag(tag(1), { sleepHours: 7 })
  const v = zusammen({ ...base, restDay: true }, { ...base, sessions: [einheit] }, base)
  expect(v.conflict).toBeNull()
  for (const seite of [v.local, v.server] as unknown as StoredDiaryEntry[]) {
    expect(seite.restDay).toBe(true)
    expect(seite.sessions).toHaveLength(1)
    expect(trainingDayState([seite], tag(1))).toBe('restOverridden')
  }
})

test('derselbe Tag auf zwei Geräten neu angelegt: Ruhetag und Einheit landen in einem Eintrag', () => {
  const hier = { ...emptyAthlete(), diary: [eintrag(tag(1), { id: 'a', restDay: true })] }
  const dort = eintrag(tag(1), { id: 'b', sessions: [einheit] })
  const plan = reconcileSeries(hier, [{ area: 'diary', id: 'b', revision: 3, value: dort as never, own: false }], {}, [], { full: true, purgedThrough: 0 })
  expect(plan.local.diary).toHaveLength(1)
  expect(plan.local.diary[0]).toMatchObject({ restDay: true, sessions: [{ id: 's1' }] })
})

test('das Zurücknehmen läuft zum anderen Gerät mit und wird nicht zurückgeholt', () => {
  const base = eintrag(tag(1), { sleepHours: 7, restDay: true })
  const v = zusammen({ ...base, restDay: false }, base, base)
  expect((v.server as unknown as StoredDiaryEntry).restDay).toBe(false)
  const andersherum = zusammen(base, { ...base, restDay: false }, base)
  expect((andersherum.local as unknown as StoredDiaryEntry).restDay).toBe(false)
})
