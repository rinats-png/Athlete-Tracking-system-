import { expect, test } from '@playwright/test'
import { grantConsent, withdrawConsent } from '../src/domain/health'
import type { StoredData } from '../src/lib/store/localStore'
import { TRAINER, USER, type Row } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'

/**
 * Mehr Freigaben, als der Dienst auf einmal herausgibt (`lib/supabase/sharePages.ts`): der Widerruf wirkt trotzdem,
 * und bricht das Lesen ab, bleibt er vorgemerkt.
 *
 * Gegen den nachgestellten Server; am echten Dienst prüfen es L4, L5 und L8 in `tests/real/seiten.real.ts`.
 */

const AT = '2026-12-01T08:00:00.000Z'
const NACH = '2026-12-03T08:00:00.000Z'
const share = (athlete: string, extra: Row = {}): Row => ({ owner_id: USER, coach_id: TRAINER, athlete_id: athlete, category: 'lab', envelope: `x-${athlete}`, payload: 'v1.x', updated_at: '2026-12-02T08:00:00.000Z', ...extra })
const start = (): StoredData => {
  const a = person('athlete-1', 'Ada')
  return storeOf({ ...a, health: grantConsent(a.health, 'lab', AT) })
}

/** Neun fremde Freigaben, deren Kennungen vor der eigenen stehen, bei höchstens vier je Antwort. */
async function viele() {
  const server = new KernServer()
  server.maxRows = 4
  // Anführung, Komma und Klammer in der Kennung: sie steht in der Anfrage nach der nächsten Seite.
  server.shares = [...Array.from({ length: 8 }, (_, i) => share(`a-${i}`)), share('a-9 "x", (y) \\'), share('athlete-1'), share('athlete-1', { coach_id: 'zweiter' })]
  const a = await Geraet.neu(server, start())
  a.k.openTabFor(USER)
  a.k.claimStore(USER)
  return { server, a }
}
const widerrufen = (g: Geraet) => {
  g.edit('athlete-1', (a) => ({ health: { ...withdrawConsent(a.health, 'lab', NACH), updatedAt: NACH } }))
  g.k.nebenwege.noteRetraction('athlete-1', 'lab')
}
const zurueck = (g: Geraet) => g.k.nebenwege.retractShares(() => g.data)
const laufend = (server: KernServer) => server.shares.filter((s) => s.athlete_id === 'athlete-1').length

test('der Widerruf findet die Freigabe auch hinter der ersten Antwort des Dienstes', async () => {
  const { server, a } = await viele()
  widerrufen(a)
  expect(await zurueck(a)).toBe(true)
  expect(laufend(server)).toBe(0)
  expect(server.shares.length, 'alle anderen bleiben').toBe(9)
  expect(a.k.nebenwege.retractionPending('athlete-1', 'lab')).toBe(false)
})

for (const seite of [1, 2, 3])
  test(`bricht das Lesen auf Seite ${seite} ab, bleibt der Widerruf vorgemerkt, und der nächste Lauf holt ihn nach`, async () => {
    const { server, a } = await viele()
    widerrufen(a)
    let n = 0
    a.plan = (_, method, url) => (method === 'GET' && url.includes('/health_shares') && ++n === seite ? 500 : undefined)
    expect(await zurueck(a)).toBe(false)
    expect(a.k.nebenwege.retractionPending('athlete-1', 'lab')).toBe(true)
    a.plan = null
    expect(await zurueck(a)).toBe(true)
    expect(laufend(server)).toBe(0)
    expect(a.k.nebenwege.retractionPending('athlete-1', 'lab')).toBe(false)
  })

test('bricht das Lesen ab, ist das schon Gelesene trotzdem zurückgezogen', async () => {
  const { server, a } = await viele()
  server.shares.unshift(share('a-0', { coach_id: '00000000-0000-4000-8000-000000000000', athlete_id: 'athlete-1' }))
  widerrufen(a)
  let n = 0
  a.plan = (_, method, url) => (method === 'GET' && url.includes('/health_shares') && ++n === 2 ? 500 : undefined)
  expect(await zurueck(a)).toBe(false)
  expect(laufend(server)).toBe(2)
  expect(a.k.nebenwege.retractionPending('athlete-1', 'lab')).toBe(true)
})

test('verschwindet zwischen zwei Seiten eine Freigabe, fällt keine andere aus', async () => {
  const { server, a } = await viele()
  widerrufen(a)
  let n = 0
  a.vor = (method, url) => {
    if (method === 'GET' && url.includes('/health_shares') && ++n === 2) server.shares = server.shares.filter((s) => !['a-0', 'a-1', 'a-2'].includes(String(s.athlete_id)))
  }
  expect(await zurueck(a)).toBe(true)
  expect(laufend(server)).toBe(0)
})

test('die eigenen Freigaben und die erhaltenen kommen vollständig, je einmal', async () => {
  const { server, a } = await viele()
  const eigene = await a.k.nebenwege.ownShares()
  expect(eigene.map((s) => `${s.coachId} ${s.athleteId}`).sort()).toEqual(server.shares.map((s) => `${s.coach_id} ${s.athlete_id}`).sort())

  const t = await Geraet.neu(server, null, TRAINER)
  t.k.openTabFor(TRAINER)
  const paar = (await t.k.nebenwege.generateEnvelopeKeys())!
  const erhalten = await t.k.nebenwege.receivedShares(paar.privateKey)
  expect(erhalten.map((s) => s.athleteId).sort()).toEqual(server.shares.filter((s) => s.coach_id === TRAINER).map((s) => s.athlete_id).sort())
})
