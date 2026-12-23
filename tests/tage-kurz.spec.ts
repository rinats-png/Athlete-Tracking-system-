import { expect, test } from '@playwright/test'
import { packAthletes, unpackAthletes } from '../src/domain/dayPack'
import { attempted, dayFields, enter, union, type DayLists } from '../src/domain/syncDay'
import { hashOf, type Entry } from '../src/domain/syncRecords'

/** Die kurze Schreibweise der Tageslisten (`domain/dayPack.ts`): Gelesen ist genau, was geschrieben wurde. */
const wuerfel = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const eintrag = (day: string, x: Entry): Entry => ({ id: `e-${day}`, day, weightKg: null, sleepHours: null, steps: null, note: '', sessions: [], createdAt: 'a', updatedAt: 'a', ...x })
const hinUndHer = (a: unknown) => unpackAthletes(JSON.parse(JSON.stringify(packAthletes(a))))

test('2000 zufällige Tage: hin und zurück bleibt jede Liste gleich', () => {
  let kurz = 0
  for (let n = 0; n < 2000; n++) {
    const r = wuerfel(n)
    const day = '2026-12-05'
    const e = eintrag(day, {
      weightKg: r() < 0.7 ? Math.floor(r() * 3) + 70 : null,
      sleepHours: r() < 0.5 ? 7.25 : null,
      note: r() < 0.3 ? 'x' : '',
      sessions: r() < 0.5 ? [{ id: 's1', kind: 'strength', durationMin: 60, rpe: 7, note: '', ...(r() < 0.5 ? { giScore: 2 } : {}) }] : [],
    })
    let lists: DayLists = {}
    for (const [key, v] of dayFields(e)) if (r() < 0.9) lists = enter(lists, key, v, [], r() < 0.85 ? 'A' : 'B')
    if (r() < 0.8) lists = attempted(lists)
    if (r() < 0.3) lists = enter(lists, 'weightKg', r() < 0.5 ? null : 75, r() < 0.5 ? ['A'] : [], 'C')
    if (r() < 0.2) lists = union(lists, { steps: { live: [{ id: 'D', v: 9000 }], over: [] } })
    const a = [{ id: 'x', diary: [e, ...(r() < 0.1 ? [{ ...e, id: 'zweiter' }] : [])], tage: { [day]: lists } }]
    const text = JSON.stringify(packAthletes(a))
    if (text.includes('"":')) kurz += 1
    expect(hashOf((hinUndHer(a) as typeof a)[0].tage), `Tag ${n}`).toBe(hashOf(a[0].tage))
  }
  expect(kurz).toBeGreaterThan(500)
})

test('schon Kurzes wird nicht noch einmal gekürzt; ohne Eintrag fehlt der Tag, statt leer zu gelten', () => {
  const e = eintrag('2026-12-05', { weightKg: 80 })
  const a = [{ id: 'x', diary: [e], tage: { '2026-12-05': attempted(enter({}, 'weightKg', 80, [], 'A')) } }]
  const kurz = JSON.parse(JSON.stringify(packAthletes(a)))
  expect(kurz[0].tage).toEqual({ '2026-12-05': { '': 'A' } })
  expect(packAthletes(kurz)).toEqual(kurz)
  expect(unpackAthletes([{ ...kurz[0], diary: [] }])).toEqual([{ id: 'x', diary: [], tage: {} }])
})
