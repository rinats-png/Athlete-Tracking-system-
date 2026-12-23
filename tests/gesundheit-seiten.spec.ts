import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { deriveKey, encryptJson, newSalt, opaqueId, type HealthKeys } from '../src/lib/health/crypto'
import { metaData } from '../src/lib/health/sync'
import type { StoredLabEntry } from '../src/lib/store/localStore'
import { USER } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'

/**
 * Die Gesundheitszeilen kommen in mehreren Anfragen, und zwischen zwei Seiten
 * verschwindet eine schon gelesene Zeile (ein anderes Gerät löscht sie, oder der
 * Dienst räumt einen alten Löschvermerk). Nach Position gelesen rückte alles auf,
 * und die nächste Zeile fiel still aus. Synthetische Daten, nachgestellter Server.
 */
const AT = '2026-12-01T10:00:00.000Z'
const now = () => new Date().toISOString()
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))! })
test.beforeEach(() => { test.setTimeout(60_000) })

const lab = (id: string): StoredLabEntry => ({ id, day: '2026-03-02', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: id, createdAt: now(), updatedAt: now() })
const neu = async (server: KernServer) => {
  const g = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
  g.k.openTabFor(USER)
  g.k.claimStore(USER)
  g.fenster.__schluessel = key
  return g
}
const row = (athlete_id: string, entry_id: string, extra = {}) => ({ owner_id: USER, athlete_id, entry_id, payload: '', updated_at: AT, deleted_at: null, device_id: 'fremd', ...extra })
/** Vor der zweiten Seite einer Liste geschieht `was`, einmal. */
function vorSeiteZwei(g: Geraet, liste: RegExp, was: () => void) {
  let n = 0
  g.vor = (method, url) => { if (method === 'GET' && url.includes('/health_entries') && liste.test(decodeURIComponent(url)) && ++n === 2) was() }
  return () => n
}

test('Serverstand löschen: der Widerruf auf der zweiten Seite kommt ins Gedächtnis', async () => {
  const server = new KernServer()
  const g = await neu(server)
  const metaId = (await opaqueId(key, 'meta'))!
  const ids = Array.from({ length: 45 }, (_, i) => `p${String(i).padStart(2, '0')}`)
  const widerrufen = withdrawConsent(grantConsent(person('x', 'X').health, 'lab', AT), 'lab', '2026-12-02T10:00:00.000Z')
  for (const id of ids) server.health.push(row(id, metaId, { payload: await encryptJson(key, { e: 'meta', d: metaData(widerrufen) }) }))
  const seiten = vorSeiteZwei(g, /select=athlete_id,payload/, () => { server.health = server.health.filter((r) => r.athlete_id !== 'p00') })
  expect(await g.k.nebenwege.dropHealthOnServer()).toBe(true)
  expect(seiten()).toBeGreaterThan(1)
  const kennt = JSON.parse(g.speicher.getItem(`kydon.health.memory.v1:${USER}`) ?? '{}') as Record<string, unknown>
  expect(ids.filter((id) => !kennt[id]), 'niemandes Widerruf geht verloren').toEqual([])
})

test('eine Person löschen: der unbekannte Eintrag auf der zweiten Seite wird genannt', async () => {
  const server = new KernServer()
  server.maxRows = 3
  const g = await neu(server)
  for (let i = 0; i < 8; i++) server.health.push(row('athlete-1', `e${i}`, i === 3 ? { updated_at: '2026-12-09T10:00:00.000Z' } : {}))
  const seiten = vorSeiteZwei(g, /select=entry_id,updated_at/, () => { server.health = server.health.filter((r) => r.entry_id !== 'e0') })
  const seen = await g.k.healthSeen((await g.k.getSupabase())!, USER, 'athlete-1')
  expect(seiten()).toBeGreaterThan(1)
  expect(seen!.upTo, 'der jüngste Eintrag ist gesehen').toContain('2026-12-09')
})

test('Abgleich: räumt der Server dazwischen einen Löschvermerk, gilt kein anderer Eintrag als verloren', async () => {
  const server = new KernServer()
  const a = await neu(server)
  const change = (g: Geraet, fn: (h: ReturnType<typeof grantConsent>) => ReturnType<typeof grantConsent>) => g.edit('athlete-1', (x) => ({ health: changeHealth(x.health, fn, now()) }))
  const labs = Array.from({ length: 8 }, (_, i) => `l${i}`)
  change(a, (h) => grantConsent(h, 'lab', now()))
  change(a, (h) => ({ ...h, labs: labs.map(lab) }))
  const ok = async (g: Geraet) => expect((await g.syncHealth(key)).ok).toBe(true)
  await ok(a)
  const metaId = await opaqueId(key, 'meta')
  const kennung = new Map(await Promise.all(labs.map(async (id) => [(await opaqueId(key, `lab:${id}`))!, id] as const)))
  const ordnung = server.health.map((r) => String(r.entry_id)).sort((x, y) => x.localeCompare(y))
  const erste = ordnung.find((id) => id !== metaId)!
  await new Promise((r) => setTimeout(r, 5))
  change(a, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== kennung.get(erste)) }))
  await ok(a)
  expect(server.health.filter((r) => r.deleted_at).map((r) => r.entry_id)).toEqual([erste])
  server.maxRows = 2
  const seiten = vorSeiteZwei(a, /select=athlete_id,entry_id,updated_at/, () => { server.health = server.health.filter((r) => !r.deleted_at) })
  await ok(a)
  expect(seiten()).toBeGreaterThan(1)
  expect(a.k.gefragt('athlete-1').map((m) => m.entryId), 'keine falsche Frage').toEqual([])
  expect(a.athlete('athlete-1')!.health.labs).toHaveLength(7)
})
