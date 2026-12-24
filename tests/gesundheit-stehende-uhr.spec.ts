import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent } from '../src/domain/health'
import { deriveKey, newSalt } from '../src/lib/health/crypto'
import type { StoredLabEntry } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'

/**
 * Der Abgleich der Gesundheitsschicht erkennt eine Fassung an ihrer Zeit. Steht die Uhr des Geräts oder wird sie
 * zurückgestellt, ging die zweite Änderung still verloren (Fremdprüfung H2).
 */
const AT = '2026-12-01T08:00:00.000Z'
const ID = 'athlete-1'
for (const [name, zeiten] of [['steht', ['2026-12-02T08:00:00.000Z', '2026-12-02T08:00:00.000Z', '2026-12-02T08:00:00.000Z']], ['geht zurück', ['2026-12-02T08:00:00.000Z', '2026-12-01T08:00:00.000Z', '2026-11-30T08:00:00.000Z']]] as const)
  test(`die Uhr ${name}: jede Änderung kommt an`, async () => {
    const key = (await deriveKey('ABCD-EFGH-JKLM-NPQR-STUV-WXYZ', newSalt()))!
    const server = new KernServer()
    const ada = person(ID, 'Ada')
    const befund = { id: 'l1', day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: AT, updatedAt: AT } as StoredLabEntry
    const a = await Geraet.neu(server, storeOf({ ...ada, health: { ...grantConsent(ada.health, 'lab', AT), labs: [befund] } }))
    await a.syncHealth(key)
    const b = await Geraet.neu(server, storeOf(ada))
    await b.syncHealth(key)
    const wert = (g: Geraet) => g.athlete(ID)?.health.labs[0]?.value
    for (const [i, at] of zeiten.entries()) {
      a.edit(ID, (x) => ({ health: changeHealth(x.health, (h) => ({ ...h, labs: h.labs.map((l) => ({ ...l, value: 50 + i, updatedAt: at })) }), at) }))
      for (const g of [a, b, a]) expect((await g.syncHealth(key)).ok).toBe(true)
      expect([wert(a), wert(b)], `Änderung ${i + 1}`).toEqual([50 + i, 50 + i])
    }
  })
