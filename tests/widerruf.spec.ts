import { expect, test } from '@playwright/test'
import { grantConsent, hasConsent, withdrawConsent } from '../src/domain/health'
import { applyRestore, planRestore } from '../src/domain/restore'
import { decryptJson, deriveKey, encryptJson, newSalt, opaqueId, type HealthKeys } from '../src/lib/health/crypto'
import { healthRecords, mergeHealth } from '../src/lib/health/sync'
import { purgeWithdrawn, type HealthTable } from '../src/lib/health/withdrawn'
import { emptyAthlete, emptyData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData, StoredLabEntry, StoredSymptomEntry } from '../src/lib/store/localStore'

/**
 * K-046: Nach dem Widerruf holt nichts die Angaben zurück — weder eine alte
 * Sicherung noch ein anderes Gerät, und auf dem Server bleibt kein Inhalt.
 */
const T = (d: number) => `2026-12-${String(d).padStart(2, '0')}T08:00:00.000Z`
const lab = (id: string): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: T(1), updatedAt: T(1) })
const symptom = (id: string) => ({ id, day: '2026-12-01', symptom: 'injury', severity: 2, note: '', createdAt: T(1), updatedAt: T(1) }) as unknown as StoredSymptomEntry

/** Immer dieselbe Person: eine zweite Einwilligung wäre eine andere Zusage. */
const PERSON = ((): StoredAthlete => {
  const a = { ...emptyAthlete('p1'), name: 'Testperson' }
  const health = grantConsent(grantConsent(a.health, 'lab', T(1)), 'symptoms', T(1))
  return { ...a, health: { ...health, labs: [lab('l1')], symptoms: [symptom('s1')] } }
})()
const person = () => structuredClone(PERSON)
const withdrawn = (a: StoredAthlete, at = T(10)): StoredAthlete => ({ ...a, health: withdrawConsent(a.health, 'lab', at) })
const store = (a: StoredAthlete): StoredData => ({ ...emptyData(), athletes: [a], activeAthleteId: a.id })

test('Sicherung: die widerrufene Kategorie steht nicht zur Wahl, auch nicht ausdrücklich', () => {
  const backup = store(person())
  const now = store({ ...withdrawn(person()), health: { ...withdrawn(person()).health, symptoms: [] } })
  const plan = planRestore(now, backup, { createdAt: T(5) })
  expect(plan.items.filter((i) => i.area === 'labs')).toEqual([])
  // Die andere Einwilligung gilt weiter: ihre Angaben kommen zurück.
  expect(plan.items.some((i) => i.area === 'symptoms')).toBe(true)
  const { data } = applyRestore(now, backup, plan, new Set(plan.items.map((i) => i.key)), T(11))
  expect(data.athletes[0].health.labs).toEqual([])
  expect(data.athletes[0].health.symptoms).toHaveLength(1)
  expect(hasConsent(data.athletes[0].health, 'lab')).toBe(false)
})

test('Abgleich: ein altes Gerät bringt weder Eintrag noch Einwilligung zurück', () => {
  const old = person()
  const incoming = healthRecords({ ...old, health: { ...old.health, labs: [lab('l1'), lab('l9')] } }).map((r) => ({ entryId: r.entryId, deleted: false, data: r.data }))
  for (const rows of [incoming, [...incoming].reverse()]) {
    const { athlete } = mergeHealth(withdrawn(person()), rows)
    expect(athlete.health.labs).toEqual([])
    expect(hasConsent(athlete.health, 'lab')).toBe(false)
    expect(athlete.health.symptoms).toHaveLength(1)
  }
})

test('Abgleich: der Widerruf räumt auch auf dem anderen Gerät', () => {
  const meta = healthRecords(withdrawn(person()))[0]
  const { athlete, changed } = mergeHealth(person(), [{ entryId: 'meta', deleted: false, data: meta.data }])
  expect(changed).toBeGreaterThan(0)
  expect(athlete.health.labs).toEqual([])
  expect(athlete.health.symptoms).toHaveLength(1)
})

test('Eine spätere neue Einwilligung gilt wieder', () => {
  const again = withdrawn(person())
  // l2 ist nach der neuen Einwilligung erfasst, l9 davor (ein Gerät, das vom Widerruf noch nicht wusste).
  const later = { ...again, health: { ...grantConsent(again.health, 'lab', T(12)), labs: [{ ...lab('l2'), createdAt: T(13) }, lab('l9')] } }
  const { athlete } = mergeHealth(withdrawn(person()), healthRecords(later).map((r) => ({ entryId: r.entryId, deleted: false, data: r.data })))
  expect(hasConsent(athlete.health, 'lab')).toBe(true)
  expect(athlete.health.labs.map((l) => l.id)).toEqual(['l2'])
})

test.describe('Auf dem Server', () => {
  type Row = { payload: string; deleted: boolean }
  const table = (rows: Map<string, Row>): HealthTable => ({
    liveIds: async () => [...rows].filter(([, r]) => !r.deleted).map(([id]) => id),
    payloads: async (_a, ids) => ids.map((id) => ({ id, payload: rows.get(id)!.payload })),
    bury: async (_a, id, payload) => {
      rows.set(id, { payload, deleted: true })
      return true
    },
  })
  const upload = async (key: HealthKeys, a: StoredAthlete) => {
    const rows = new Map<string, Row>()
    for (const r of healthRecords(a)) rows.set((await opaqueId(key, r.entryId))!, { payload: (await encryptJson(key, { e: r.entryId, d: r.data }))!, deleted: false })
    return rows
  }

  test('der Widerruf löscht den Inhalt, auch von Zeilen aus früheren Abgleichen', async () => {
    const key = (await deriveKey('ABCD-EFGH-JKLM-NPQR-STUV-WXYZ', newSalt()))!
    const rows = await upload(key, person())
    const labId = (await opaqueId(key, 'lab:l1'))!
    expect(await purgeWithdrawn(withdrawn(person()), key, table(rows))).toBe(1)
    expect(rows.get(labId)!.deleted).toBe(true)
    // Die Zeile sagt anderen Geräten, was weg ist; der Befund steht nicht mehr darin.
    expect(await decryptJson(key, rows.get(labId)!.payload)).toEqual({ e: 'lab:l1', d: null })
    expect([...rows.values()].filter((r) => !r.deleted)).toHaveLength(2)
    expect(await purgeWithdrawn(withdrawn(person()), key, table(rows))).toBe(0)
  })

  test('ohne Widerruf wird nichts gelöscht, auch wenn lokal Einträge fehlen; Unlesbares bleibt', async () => {
    const key = (await deriveKey('ABCD-EFGH-JKLM-NPQR-STUV-WXYZ', newSalt()))!
    const rows = await upload(key, person())
    expect(await purgeWithdrawn({ ...emptyAthlete('p1') }, key, table(rows))).toBe(0)
    rows.set('fremd', { payload: 'v1.AAAA.BBBB', deleted: false })
    expect(await purgeWithdrawn(withdrawn(person()), key, table(rows))).toBe(1)
    expect(rows.get('fremd')!.deleted).toBe(false)
  })

  test('scheitert der Server, ist der Abgleich nicht fertig', async () => {
    const key = (await deriveKey('ABCD-EFGH-JKLM-NPQR-STUV-WXYZ', newSalt()))!
    const rows = await upload(key, person())
    expect(await purgeWithdrawn(withdrawn(person()), key, { ...table(rows), liveIds: async () => null })).toBeNull()
    expect(await purgeWithdrawn(withdrawn(person()), key, { ...table(rows), bury: async () => false })).toBeNull()
  })
})
