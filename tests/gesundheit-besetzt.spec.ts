import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent } from '../src/domain/health'
import { deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredLabEntry } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'

/**
 * Der Server antwortet 409 mit `hint: retry`, wenn die Person gerade von anderswo geändert wird (SRV-1): Es ist nichts
 * geschehen, und gleich noch einmal geht es. Die App wiederholt das still. Nachgestellter Server, synthetische Daten.
 */
const AT = '2026-12-01T08:00:00.000Z'
const lab = (value: number): StoredLabEntry => ({ id: 'l1', day: '2026-12-01', marker: 'ferritin', value, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: AT, updatedAt: AT })

/** Antwortet auf Änderungen der Gesundheitszeilen so oft «besetzt», wie `mal` sagt. */
class Besetzt extends KernServer {
  mal = 0
  gefragt = 0
  hinweis: string | null = 'retry'
  async request(user: string, input: string | { url: string }, init: RequestInit = {}): Promise<Response> {
    const url = typeof input === 'string' ? input : input.url
    if (url.includes('/health_entries') && init.method === 'PATCH') {
      this.gefragt += 1
      if (this.mal-- > 0) return new Response(JSON.stringify({ code: this.hinweis ? 'PT409' : '23505', message: 'x', details: 'health', hint: this.hinweis }), { status: 409, headers: { 'content-type': 'application/json' } })
    }
    return super.request(user, input, init)
  }
}
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))! })

async function zweiGeraete() {
  const server = new Besetzt()
  const p = person('athlete-1', 'Ada')
  const a = await Geraet.neu(server, storeOf({ ...p, health: { ...grantConsent(p.health, 'lab', AT), labs: [lab(48)], updatedAt: AT } }))
  const lauf = async (g: Geraet) => (await g.sync(), g.syncHealth(key))
  expect(await lauf(a)).toMatchObject({ ok: true })
  const b = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
  expect(await lauf(b)).toMatchObject({ ok: true })
  const wert = (g: Geraet) => g.athlete('athlete-1')!.health.labs[0]?.value
  server.gefragt = 0
  return { server, a, b, lauf, wert }
}
const aendern = (g: Geraet) => {
  const jetzt = new Date().toISOString()
  g.edit('athlete-1', (x) => ({ health: changeHealth(x.health, (h) => ({ ...h, labs: [{ ...lab(52), updatedAt: jetzt }] }), jetzt) }))
}

test('dreimal besetzt, dann frei: ein Lauf genügt, niemand erfährt davon', async () => {
  const { server, a, b, lauf, wert } = await zweiGeraete()
  aendern(a)
  server.mal = 3
  expect(await lauf(a)).toMatchObject({ ok: true, reason: null })
  expect(await lauf(b)).toMatchObject({ ok: true })
  expect(wert(b)).toBe(52)
})

test('eine zurückgeholte Person lebt wieder auf, auch wenn der Server zuerst «besetzt» sagt', async () => {
  const { server, a, lauf } = await zweiGeraete()
  const wann = new Date().toISOString()
  for (const r of server.health) r.deleted_at = wann
  for (const r of server.health) server.stamp(r)
  server.mal = 2
  expect(await lauf(a)).toMatchObject({ ok: true })
  expect(server.health.filter((r) => r.deleted_at)).toEqual([])
})

test('immer besetzt: der Lauf endet, meldet es und behält die Änderung für das nächste Mal', async () => {
  const { server, a, b, lauf, wert } = await zweiGeraete()
  aendern(a)
  server.mal = Infinity
  expect(await lauf(a)).toMatchObject({ ok: false, reason: 'failed' })
  expect(server.gefragt).toBeGreaterThan(1)
  expect(server.gefragt).toBeLessThan(10)
  expect(wert(a)).toBe(52)
  server.mal = 0
  expect(await lauf(a)).toMatchObject({ ok: true })
  await lauf(b)
  expect(wert(b)).toBe(52)
})

test('ein anderer 409 wird nicht wiederholt', async () => {
  const { server, a, lauf } = await zweiGeraete()
  aendern(a)
  server.hinweis = null
  server.mal = Infinity
  expect(await lauf(a)).toMatchObject({ ok: false })
  expect(server.gefragt).toBe(1)
})
